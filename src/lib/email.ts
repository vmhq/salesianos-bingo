import "server-only";
import QRCode from "qrcode";
import { config } from "./config";
import { formatearRut } from "./rut";
import type { ResumenAlumno, TipoEntrada } from "./db";

export function urlEntrada(token: string) {
  return `${config.baseUrl}/entrada/${token}`;
}

export async function qrPng(token: string): Promise<Buffer> {
  return QRCode.toBuffer(urlEntrada(token), { type: "png", width: 480, margin: 2, errorCorrectionLevel: "M" });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Envía el correo con el QR. `idempotencia` evita duplicados si se reintenta. */
export async function enviarCorreoEntrada(opts: {
  para: string;
  compradorNombre: string;
  alumno: ResumenAlumno;
  cantidadCompra: number;
  tipo?: TipoEntrada;
  idempotencia: string;
}) {
  const { alumno } = opts;
  const link = urlEntrada(alumno.qr_token);
  const png = await qrPng(alumno.qr_token);
  const ev = config.evento;

  const html = `<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#1d1d1f">
<div style="max-width:520px;margin:0 auto;padding:24px">
  <div style="background:#ffffff;border-radius:16px;padding:28px;text-align:center">
    <h1 style="margin:0 0 8px;font-size:22px">${esc(ev.nombre)} 🎱</h1>
    <p style="margin:0 0 20px;color:#555">¡Gracias ${esc(opts.compradorNombre)}! Tu pago fue confirmado.</p>
    <img src="cid:qr-entrada" width="260" height="260" alt="Código QR de entrada" style="display:block;margin:0 auto 16px"/>
    <p style="margin:0 0 4px;font-size:18px"><strong>${esc(alumno.nombre)}</strong> · ${esc(alumno.curso)}</p>
    <p style="margin:0 0 16px;color:#555">RUT alumno: ${esc(formatearRut(alumno.rut))}</p>
    <div style="background:#f4f1ea;border-radius:12px;padding:14px;margin:0 0 16px">
      <div style="font-size:14px;color:#555">Esta compra: <strong>${opts.cantidadCompra}</strong> ${opts.tipo === "ingreso" ? "entrada(s) presencial(es), solo ingreso (1 persona c/u, sin cartón)" : "entrada(s) con cartón"}</div>
      ${alumno.pagadas > 0 ? `<div style="font-size:20px;margin-top:6px">Entradas con cartón: <strong>${alumno.pagadas}</strong> (1 cartón para 2 personas c/u)</div>` : ""}
      ${alumno.presenciales > 0 ? `<div style="font-size:16px;margin-top:6px">Entradas presenciales: <strong>${alumno.presenciales}</strong> (1 persona c/u)</div>` : ""}
      <div style="font-size:13px;color:#555;margin-top:6px">Personas que pueden ingresar con este QR: <strong>${alumno.pagadas * 2 + alumno.presenciales}</strong></div>
    </div>
    ${ev.fecha ? `<p style="margin:0 0 4px">📅 ${esc(ev.fecha)}</p>` : ""}
    ${ev.lugar ? `<p style="margin:0 0 16px">📍 ${esc(ev.lugar)}</p>` : ""}
    <p style="margin:0 0 16px;font-size:14px">Muestra este QR en la entrada para retirar tus cartones.<br/>Es el mismo QR para todas las entradas de este RUT.<br/>Si tu acompañante llega después, puede ingresar con este mismo QR.</p>
    <a href="${link}" style="display:inline-block;background:#1f4fd1;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px">Ver mi entrada</a>
  </div>
  <p style="font-size:12px;color:#777;text-align:center;margin-top:16px">No compartas este QR: quien lo presente podrá retirar los cartones.</p>
</div></body></html>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendKey()}`,
      "Content-Type": "application/json",
      "Idempotency-Key": opts.idempotencia,
    },
    body: JSON.stringify({
      from: config.emailFrom(),
      to: [opts.para],
      ...(config.emailReplyTo() ? { reply_to: config.emailReplyTo() } : {}),
      subject: `Tu entrada para ${ev.nombre} – ${alumno.nombre}`,
      html,
      text: `Pago confirmado. Alumno: ${alumno.nombre} (${formatearRut(alumno.rut)}). Entradas con cartón: ${alumno.pagadas}. Personas que pueden ingresar: ${alumno.pagadas * 2 + alumno.presenciales}. Tu QR: ${link}`,
      attachments: [{ filename: "entrada-qr.png", content: png.toString("base64"), content_id: "qr-entrada" }],
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const texto = await res.text().catch(() => "");
    throw new Error(`Resend ${res.status}: ${texto.slice(0, 300)}`);
  }
}
