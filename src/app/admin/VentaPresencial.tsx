"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatearRut, normalizarRut } from "@/lib/rut";

type Resultado = {
  duplicado: boolean; monto: number; pagadas: number; entregadas: number;
  correo: "enviado" | "sin_correo" | "error" | "ya_registrada";
  alumno: { nombre: string; curso: string; rut: string } | null;
  medio: "efectivo" | "pos"; cantidad: number; entregar: boolean;
};

function leer(k: string) { try { return localStorage.getItem(k) || ""; } catch { return ""; } }
function guardar(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* */ } }

export default function VentaPresencial({ precio }: { precio: number }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [id, setId] = useState(() => crypto.randomUUID());
  const [medio, setMedio] = useState<"efectivo" | "pos">("efectivo");
  const [cantidad, setCantidad] = useState(1);
  const [entregar, setEntregar] = useState(true);
  const [rut, setRut] = useState("");
  const [nombre, setNombre] = useState("");
  const [curso, setCurso] = useState("");
  const [infoRut, setInfoRut] = useState("");
  const [puesto, setPuesto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [res, setRes] = useState<Resultado | null>(null);

  useEffect(() => setPuesto(leer("bingo_puesto")), []);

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

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (!normalizarRut(rut)) { setError("El RUT del alumno no es válido."); return; }
    const f = new FormData(e.currentTarget);
    const total = cantidad * precio;
    const texto = `¿Registrar ${cantidad} entrada(s) por $${total.toLocaleString("es-CL")} en ${medio === "pos" ? "POS" : "EFECTIVO"}?` +
      (entregar ? `\nSe marcarán ${cantidad} cartón(es) como entregados.` : "");
    if (!confirm(texto)) return;

    setEnviando(true);
    try {
      const r = await fetch("/api/admin/venta-presencial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id, rut, alumnoNombre: nombre, curso, cantidad, medio, entregar, puesto,
          compradorNombre: f.get("compradorNombre") || "",
          email: String(f.get("email") || "").trim(),
          telefono: f.get("telefono") || "",
          referencia: f.get("referencia") || "",
        }),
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

  function nuevaVenta() {
    formRef.current?.reset();
    setId(crypto.randomUUID());
    setRut(""); setNombre(""); setCurso(""); setInfoRut("");
    setCantidad(1); setEntregar(true); setRes(null); setError("");
  }

  if (res) {
    return (
      <div className="card">
        <div className="resultado ok">
          <div className="grande">{res.duplicado ? "YA REGISTRADA ⚠️" : "VENTA REGISTRADA ✅"}</div>
          {res.alumno && (
            <>
              <div className="nombre">{res.alumno.nombre}</div>
              <div>{res.alumno.curso} · RUT {formatearRut(res.alumno.rut)}</div>
            </>
          )}
          <div style={{ marginTop: 10, fontSize: "1.1rem" }}>
            {res.cantidad} entrada(s) · <strong>${res.monto.toLocaleString("es-CL")}</strong> · {res.medio === "pos" ? "POS" : "Efectivo"}
          </div>
          <div style={{ marginTop: 6 }}>
            Total del alumno: <strong>{res.pagadas}</strong> pagadas · <strong>{res.entregadas}</strong> entregadas
          </div>
          {res.entregar && !res.duplicado && (
            <div className="exito" style={{ marginTop: 12 }}>🎟️ Entrega {res.cantidad} cartón(es) ahora</div>
          )}
          {res.correo === "enviado" && <div className="exito">📩 QR enviado por correo</div>}
          {res.correo === "error" && <div className="error">No se pudo enviar el correo. Se reintentará con “Conciliar”.</div>}
        </div>
        <button className="btn" onClick={nuevaVenta}>➕ Nueva venta</button>
      </div>
    );
  }

  return (
    <form ref={formRef} className="card" onSubmit={enviar}>
      <h2>🧾 Registrar venta presencial</h2>

      <label>Medio de pago</label>
      <div className="acciones">
        <button type="button" className={`btn pequeno ${medio === "efectivo" ? "" : "sec"}`} onClick={() => setMedio("efectivo")}>💵 Efectivo</button>
        <button type="button" className={`btn pequeno ${medio === "pos" ? "" : "sec"}`} onClick={() => setMedio("pos")}>💳 POS</button>
      </div>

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
          <input id="vp-comprador" name="compradorNombre" maxLength={100} />
        </div>
        <div>
          <label htmlFor="vp-email">Correo para enviar el QR (opcional)</label>
          <input id="vp-email" name="email" type="email" placeholder="Si lo dejas vacío, no se envía correo" />
        </div>
      </div>

      <div className="fila">
        <div>
          <label htmlFor="vp-tel">Teléfono (opcional)</label>
          <input id="vp-tel" name="telefono" type="tel" maxLength={20} />
        </div>
        {medio === "pos" && (
          <div>
            <label htmlFor="vp-ref">N° de comprobante POS (opcional)</label>
            <input id="vp-ref" name="referencia" maxLength={60} />
          </div>
        )}
      </div>

      <label>Cantidad de entradas (1 cartón = 2 personas)</label>
      <div className="contador">
        <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))}>−</button>
        <output>{cantidad}</output>
        <button type="button" onClick={() => setCantidad((c) => Math.min(50, c + 1))}>+</button>
        <span className="muted">{cantidad * 2} personas</span>
      </div>

      <label style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 600, marginTop: 16 }}>
        <input type="checkbox" checked={entregar} onChange={(e) => setEntregar(e.target.checked)} style={{ width: 22, height: 22 }} />
        Entregar los cartones ahora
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
        {enviando ? "Registrando…" : `Registrar pago en ${medio === "pos" ? "POS" : "efectivo"}`}
      </button>
    </form>
  );
}
