"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatearRut, normalizarRut } from "@/lib/rut";
import TerminalPoint from "./TerminalPoint";

type Medio = "point" | "efectivo" | "pos";

type Resultado = {
  duplicado?: boolean; monto: number; pagadas: number; entregadas: number;
  correo: "enviado" | "sin_correo" | "error" | "ya_registrada";
  alumno: { nombre: string; curso: string; rut: string } | null;
  medio: Medio; cantidad: number; entregar: boolean;
};

type Cobro = { compraId: string; monto: number; estado: string; aviso?: string };

const NOMBRE: Record<Medio, string> = { point: "POS Point", efectivo: "Efectivo", pos: "POS (manual)" };

function leer(k: string) { try { return localStorage.getItem(k) || ""; } catch { return ""; } }
function guardar(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* */ } }

export default function VentaPresencial({ precio }: { precio: number }) {
  const router = useRouter();
  const [id, setId] = useState(() => crypto.randomUUID());
  const [medio, setMedio] = useState<Medio>("point");
  const [terminal, setTerminal] = useState("");
  const [cantidad, setCantidad] = useState(1);
  const [entregar, setEntregar] = useState(true);
  const [rut, setRut] = useState("");
  const [nombre, setNombre] = useState("");
  const [curso, setCurso] = useState("");
  const [comprador, setComprador] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [referencia, setReferencia] = useState("");
  const [infoRut, setInfoRut] = useState("");
  const [puesto, setPuesto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);
  const [cobro, setCobro] = useState<Cobro | null>(null);
  const sondeo = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => setPuesto(leer("bingo_puesto")), []);
  useEffect(() => () => { if (sondeo.current) clearInterval(sondeo.current); }, []);

  async function buscarRut() {
    setInfoRut("");
    const n = normalizarRut(rut);
    if (!rut) return;
    if (!n) { setInfoRut("⚠️ RUT no válido"); return; }
    setRut(formatearRut(n));
    try {
      const r = await fetch("/api/staff/consultar", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rut: n }),
      });
      const d = await r.json();
      if (d.alumno) {
        if (!nombre) setNombre(d.alumno.nombre);
        if (!curso) setCurso(d.alumno.curso);
        setInfoRut(`Ya registrado: ${d.alumno.nombre} (${d.alumno.curso}) · ${d.alumno.pagadas} pagadas · ${d.alumno.entregadas} entregadas`);
      } else {
        setInfoRut("Alumno nuevo");
      }
    } catch { /* sin conexión: se puede seguir igual */ }
  }

  function datosBase() {
    return { id, rut, alumnoNombre: nombre, curso, cantidad, entregar, puesto, compradorNombre: comprador, email: email.trim(), telefono };
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!normalizarRut(rut)) { setError("El RUT del alumno no es válido."); return; }
    if (medio === "point" && !terminal) { setError("Elige el POS Point de esta caja."); return; }
    const total = cantidad * precio;

    if (medio === "point") {
      setEnviando(true);
      try {
        const r = await fetch("/api/admin/pos/cobrar", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...datosBase(), terminalId: terminal }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Error");
        setCobro({ compraId: d.compraId, monto: d.monto ?? total, estado: "esperando" });
        iniciarSondeo(d.compraId);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error inesperado");
        setId(crypto.randomUUID());
      } finally {
        setEnviando(false);
      }
      return;
    }

    const texto = `¿Registrar ${cantidad} entrada(s) por $${total.toLocaleString("es-CL")} en ${medio === "pos" ? "POS (manual)" : "EFECTIVO"}?` +
      (entregar ? `\nSe marcarán ${cantidad} cartón(es) como entregados.` : "");
    if (!confirm(texto)) return;
    setEnviando(true);
    try {
      const r = await fetch("/api/admin/venta-presencial", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...datosBase(), medio, referencia }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Error");
      setRes({ ...d, medio, cantidad, entregar });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado. Revisa la conexión y reintenta (no se duplicará).");
    } finally {
      setEnviando(false);
    }
  }

  function iniciarSondeo(compraId: string) {
    if (sondeo.current) clearInterval(sondeo.current);
    const t0 = Date.now();
    sondeo.current = setInterval(async () => {
      try {
        const r = await fetch(`/api/admin/pos/estado?compra=${compraId}`);
        const d = await r.json();
        if (d.estado === "pagado") {
          clearInterval(sondeo.current!);
          setCobro(null);
          setRes({ ...d, medio: "point" });
          router.refresh();
          return;
        }
        if (["rechazado", "cancelado", "expirado", "error_monto"].includes(d.estado)) {
          clearInterval(sondeo.current!);
        }
        setCobro((c) => c && { ...c, estado: d.estado, aviso: d.aviso });
      } catch {
        setCobro((c) => c && { ...c, aviso: "Sin conexión, reintentando…" });
      }
      if (Date.now() - t0 > 6 * 60_000) clearInterval(sondeo.current!);
    }, 3000);
  }

  async function cancelarCobro() {
    if (!cobro) return;
    try {
      const r = await fetch("/api/admin/pos/cancelar", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ compra: cobro.compraId }),
      });
      const d = await r.json();
      if (d.estado === "pagado") return; // el sondeo mostrará el éxito
      if (!r.ok) { setCobro({ ...cobro, aviso: d.error }); return; }
      setCobro({ ...cobro, estado: d.estado || "cancelado" });
    } catch {
      setCobro({ ...cobro, aviso: "No se pudo cancelar. Cancélalo en el POS." });
    }
  }

  function reintentar() {
    if (sondeo.current) clearInterval(sondeo.current);
    setCobro(null); setError(""); setId(crypto.randomUUID());
  }

  function nuevaVenta() {
    if (sondeo.current) clearInterval(sondeo.current);
    setId(crypto.randomUUID());
    setRut(""); setNombre(""); setCurso(""); setComprador(""); setEmail(""); setTelefono(""); setReferencia(""); setInfoRut("");
    setCantidad(1); setEntregar(true); setRes(null); setCobro(null); setError("");
  }

  if (res) {
    return (
      <div className="card">
        <div className="resultado ok">
          <div className="grande">{res.duplicado ? "YA REGISTRADA ⚠️" : "PAGO REGISTRADO ✅"}</div>
          {res.alumno && (
            <>
              <div className="nombre">{res.alumno.nombre}</div>
              <div>{res.alumno.curso} · RUT {formatearRut(res.alumno.rut)}</div>
            </>
          )}
          <div style={{ marginTop: 10, fontSize: "1.1rem" }}>
            {res.cantidad} entrada(s) · <strong>${res.monto.toLocaleString("es-CL")}</strong> · {NOMBRE[res.medio]}
          </div>
          <div style={{ marginTop: 6 }}>
            Total del alumno: <strong>{res.pagadas}</strong> pagadas · <strong>{res.entregadas}</strong> entregadas
          </div>
          {res.entregar && !res.duplicado && (
            <div className="exito" style={{ marginTop: 12 }}>🎟️ Entrega {res.cantidad} cartón(es) ahora</div>
          )}
          {res.correo === "enviado" && <div className="exito">📩 QR enviado por correo</div>}
          {res.correo === "error" && <div className="aviso">El correo aún no se envía. Se reintentará con “Conciliar”.</div>}
        </div>
        <button className="btn" onClick={nuevaVenta}>➕ Nueva venta</button>
      </div>
    );
  }

  if (cobro) {
    const fallido = ["rechazado", "cancelado", "expirado", "error_monto"].includes(cobro.estado);
    return (
      <div className="card">
        <div className={`resultado ${fallido ? "bad" : "warn"}`}>
          {!fallido ? (
            <>
              <div className="grande">💳 ${cobro.monto.toLocaleString("es-CL")}</div>
              <div className="nombre">
                {cobro.estado === "en_terminal" ? "Pase la tarjeta en el POS"
                  : cobro.estado === "accion_requerida" ? "El POS pide una confirmación: revísalo"
                  : cobro.estado === "cancelacion_solicitada" ? "Cancelación solicitada, esperando al POS…"
                  : "Enviando cobro al POS…"}
              </div>
              <div style={{ marginTop: 8 }}>{nombre} · {cantidad} entrada(s)</div>
              {cobro.estado === "esperando" && (
                <p style={{ marginTop: 10, marginBottom: 0 }}>Si el cobro no aparece en el POS, presiona <strong>Actualizar</strong> o el <strong>botón verde</strong> del terminal.</p>
              )}
              <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>Esta pantalla se actualiza sola cuando Mercado Pago confirma el pago.</p>
            </>
          ) : (
            <>
              <div className="grande">
                {cobro.estado === "rechazado" ? "PAGO RECHAZADO ❌" : cobro.estado === "error_monto" ? "MONTO DISTINTO ⚠️" : "COBRO CANCELADO"}
              </div>
              <div>
                {cobro.estado === "error_monto"
                  ? "El monto cobrado no coincide. Revisa el panel antes de entregar cartones."
                  : "No se registró ninguna venta. Puedes reintentar o elegir otro medio de pago."}
              </div>
            </>
          )}
          {cobro.aviso && <div className="aviso">{cobro.aviso}</div>}
        </div>
        {fallido ? (
          <>
            <button className="btn" onClick={reintentar}>🔁 Reintentar (mismos datos)</button>
            <button className="btn sec" onClick={nuevaVenta}>Nueva venta</button>
          </>
        ) : (
          <button className="btn sec" onClick={cancelarCobro} disabled={cobro.estado === "cancelacion_solicitada"}>Cancelar cobro</button>
        )}
      </div>
    );
  }

  return (
    <form className="card" onSubmit={enviar}>
      <h2>🧾 Venta presencial</h2>

      <label>Medio de pago</label>
      <div className="acciones">
        <button type="button" className={`btn pequeno ${medio === "point" ? "" : "sec"}`} onClick={() => setMedio("point")}>💳 POS Point</button>
        <button type="button" className={`btn pequeno ${medio === "efectivo" ? "" : "sec"}`} onClick={() => setMedio("efectivo")}>💵 Efectivo</button>
      </div>
      {medio === "point" && <TerminalPoint valor={terminal} onCambio={setTerminal} />}

      <label htmlFor="vp-rut">RUT del alumno</label>
      <input id="vp-rut" required value={rut} onChange={(e) => setRut(e.target.value)} onBlur={buscarRut} placeholder="12.345.678-9" autoComplete="off" />
      {infoRut && <p className="muted" style={{ marginTop: 6, marginBottom: 0 }}>{infoRut}</p>}

      <div className="fila">
        <div>
          <label htmlFor="vp-nombre">Nombre del alumno</label>
          <input id="vp-nombre" required minLength={3} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div>
          <label htmlFor="vp-curso">Curso</label>
          <input id="vp-curso" required maxLength={40} value={curso} onChange={(e) => setCurso(e.target.value)} placeholder="Ej: 3° Medio B" />
        </div>
      </div>

      <div className="fila">
        <div>
          <label htmlFor="vp-comprador">Nombre de quien paga (opcional)</label>
          <input id="vp-comprador" maxLength={100} value={comprador} onChange={(e) => setComprador(e.target.value)} />
        </div>
        <div>
          <label htmlFor="vp-email">Correo para enviar el QR (opcional)</label>
          <input id="vp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Si lo dejas vacío, no se envía correo" />
        </div>
      </div>

      <div className="fila">
        <div>
          <label htmlFor="vp-tel">Teléfono (opcional)</label>
          <input id="vp-tel" type="tel" maxLength={20} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        </div>
        {medio === "pos" && (
          <div>
            <label htmlFor="vp-ref">N° de comprobante POS (opcional)</label>
            <input id="vp-ref" maxLength={60} value={referencia} onChange={(e) => setReferencia(e.target.value)} />
          </div>
        )}
      </div>

      <label>Cantidad de entradas (cada entrada = 1 cartón para 2 personas)</label>
      <div className="contador">
        <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))}>−</button>
        <output>{cantidad}</output>
        <button type="button" onClick={() => setCantidad((c) => Math.min(50, c + 1))}>+</button>
        <span className="muted">{cantidad} {cantidad === 1 ? "cartón" : "cartones"} · {cantidad * 2} personas</span>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600, marginTop: 16 }}>
        <input type="checkbox" checked={entregar} onChange={(e) => setEntregar(e.target.checked)} style={{ width: 22, height: 22 }} />
        Entregar los cartones {medio === "point" ? "apenas se apruebe el pago" : "ahora"}
      </label>

      <label htmlFor="vp-puesto">Caja / persona que registra</label>
      <input id="vp-puesto" value={puesto} placeholder="Ej: Caja 1 - Ana" maxLength={30}
        onChange={(e) => { setPuesto(e.target.value); guardar("bingo_puesto", e.target.value); }} />

      <div className="total">
        <span>Total a cobrar</span>
        <strong>${(cantidad * precio).toLocaleString("es-CL")}</strong>
      </div>

      {error && <div className="error">{error}</div>}
      <button className="btn ok" type="submit" disabled={enviando}>
        {enviando
          ? "Enviando…"
          : medio === "point" ? "💳 Cobrar en POS" : medio === "pos" ? "Registrar pago POS (manual)" : "Registrar pago en efectivo"}
      </button>
      <p className="muted" style={{ fontSize: "0.85rem", marginTop: 10, marginBottom: 0 }}>
        {medio === "pos" ? (
          <button type="button" className="btn sec pequeno" onClick={() => setMedio("point")}>Volver al cobro automático</button>
        ) : (
          <>¿El POS no responde o se cobró por fuera de la app?{" "}
            <button type="button" className="btn sec pequeno" style={{ padding: "4px 8px" }} onClick={() => setMedio("pos")}>Registrar POS manualmente</button>
          </>
        )}
      </p>
    </form>
  );
}
