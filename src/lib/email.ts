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
  /** true = reenvío del QR nuevo tras regenerarlo (sin datos de una compra puntual) */
  actualizado?: boolean;
}) {
  const { alumno } = opts;
  const actualizado = !!opts.actualizado;
  const link = urlEntrada(alumno.qr_token);
  const png = await qrPng(alumno.qr_token);
  const ev = config.evento;

  const logo = `${config.baseUrl}/logo-salesianos-160.png`;
  const personas = alumno.pagadas * 2 + alumno.presenciales;
  const html = `<!doctype html><html><head><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"></head>
<body style="margin:0;background:#f7f7f5;font-family:Inter,Arial,Helvetica,sans-serif;color:#111111">
<div style="max-width:520px;margin:0 auto;padding:24px 16px">
  <div style="text-align:center;margin:0 0 16px">
    <img src="${logo}" width="48" height="60" alt="Salesianos Alameda" style="display:inline-block"/>
  </div>
  <div style="background:#ffffff;border:1px solid #e8e8e6;border-radius:20px;padding:28px;text-align:center">
    <h1 style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:26px;letter-spacing:-0.5px">${esc(ev.nombre)}</h1>
    <p style="margin:0 0 20px;color:#6b6b6b">${actualizado
      ? "Este es tu QR actualizado. <strong>El QR anterior ya no sirve.</strong>"
      : `¡Gracias${opts.compradorNombre ? ` ${esc(opts.compradorNombre)}` : ""}! Tu pago fue confirmado.`}</p>
    <img src="cid:qr-entrada" width="240" height="240" alt="Código QR de entrada" style="display:block;margin:0 auto 16px;border:1px solid #e8e8e6;border-radius:16px;padding:8px;background:#ffffff"/>
    <p style="margin:0 0 2px;font-size:18px;font-weight:600">${esc(alumno.nombre)}</p>
    <p style="margin:0 0 18px;color:#6b6b6b">${esc(alumno.curso)} · RUT ${esc(formatearRut(alumno.rut))}</p>
    <table role="presentation" width="100%" style="border-collapse:collapse;margin:0 0 18px;text-align:left;font-size:14px">
      ${actualizado ? "" : `<tr><td style="padding:10px 0;border-top:1px solid #e8e8e6;color:#6b6b6b">Esta compra</td>
          <td style="padding:10px 0;border-top:1px solid #e8e8e6;text-align:right;font-weight:600">${opts.cantidadCompra} ${opts.tipo === "ingreso" ? "entrada(s) presencial(es) · sin cartón" : "entrada(s) con cartón"}</td></tr>`}
      ${alumno.pagadas > 0 ? `<tr><td style="padding:10px 0;border-top:1px solid #e8e8e6;color:#6b6b6b">Cartones</td><td style="padding:10px 0;border-top:1px solid #e8e8e6;text-align:right;font-weight:600">${alumno.pagadas} (1 cartón para 2 personas)</td></tr>` : ""}
      ${alumno.presenciales > 0 ? `<tr><td style="padding:10px 0;border-top:1px solid #e8e8e6;color:#6b6b6b">Entradas presenciales</td><td style="padding:10px 0;border-top:1px solid #e8e8e6;text-align:right;font-weight:600">${alumno.presenciales} (1 persona c/u)</td></tr>` : ""}
      <tr><td style="padding:10px 0;border-top:1px solid #e8e8e6;border-bottom:1px solid #e8e8e6;color:#6b6b6b">Pueden ingresar</td>
          <td style="padding:10px 0;border-top:1px solid #e8e8e6;border-bottom:1px solid #e8e8e6;text-align:right;font-weight:700">${personas} persona(s)</td></tr>
    </table>
    ${ev.fecha ? `<p style="margin:0 0 4px">📅 ${esc(ev.fecha)}</p>` : ""}
    ${ev.lugar ? `<p style="margin:0 0 16px">📍 ${esc(ev.lugar)}</p>` : ""}
    <p style="margin:0 0 20px;font-size:14px;color:#3f3f3f">Muestra este QR en la entrada para ingresar${alumno.pagadas > 0 ? " y retirar tus cartones" : ""}.<br/>Es el mismo QR para todas las entradas de este RUT.<br/>Si tu acompañante llega después, puede ingresar con este mismo QR.</p>
    <a href="${link}" style="display:inline-block;background:#0a0a0a;color:#ffffff;text-decoration:none;padding:13px 26px;border-radius:999px;font-weight:600">Ver mi entrada</a>
  </div>
  <p style="font-size:12px;color:#8a8a8a;text-align:center;margin:16px 0 4px">No compartas este QR: quien lo presente podrá ingresar${alumno.pagadas > 0 ? " y retirar los cartones" : ""}.</p>
  <p style="font-size:13px;color:#6b6b6b;text-align:center;margin:0"><strong style="color:#111111">Centro de Padres y Madres de Salesianos Alameda</strong></p>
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
      subject: `${actualizado ? "Tu QR actualizado" : "Tu entrada"} para ${ev.nombre} – ${alumno.nombre}`,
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
