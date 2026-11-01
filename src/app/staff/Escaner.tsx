"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatearRut } from "@/lib/rut";

type Alumno = { id: string; rut: string; nombre: string; curso: string; pagadas: number; entregadas: number; pendientes: number };
type Resultado = { estado: "ok" | "completo" | "sin_pago" | "no_encontrado" | "invalido"; mensaje: string; alumno?: Alumno };

function leer(k: string) {
  try { return localStorage.getItem(k) || ""; } catch { return ""; }
}
function guardar(k: string, v: string) {
  try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ }
}
function avisar(ok: boolean) {
  try { navigator.vibrate?.(ok ? 80 : [120, 80, 120]); } catch { /* */ }
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    o.frequency.value = ok ? 880 : 220;
    o.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (ok ? 0.12 : 0.35));
  } catch { /* */ }
}

export default function Escaner() {
  const [puesto, setPuesto] = useState("");
  const [res, setRes] = useState<Resultado | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");
  const [camara, setCamara] = useState<"apagada" | "activa" | "error">("apagada");
  const [rut, setRut] = useState("");
  const lector = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const ocupado = useRef(false);

  useEffect(() => setPuesto(leer("bingo_puesto")), []);

  const consultar = useCallback(async (body: { codigo?: string; rut?: string }) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setCargando(true); setError(""); setExito("");
    try {
      lector.current?.pause(true);
    } catch { /* */ }
    try {
      const r = await fetch("/api/staff/consultar", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (r.status === 401) { window.location.reload(); return; }
      const data = (await r.json()) as Resultado;
      setRes(data);
      setCantidad(data.alumno?.pendientes || 1);
      avisar(data.estado === "ok");
    } catch {
      setError("Sin conexión. Reintenta o usa la lista de respaldo.");
      avisar(false);
    } finally {
      setCargando(false);
    }
  }, []);

  async function iniciarCamara() {
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const l = new Html5Qrcode("lector", { verbose: false });
      lector.current = l;
      await l.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (texto) => consultar({ codigo: texto }),
        () => {},
      );
      setCamara("activa");
    } catch (e) {
      console.error(e);
      setCamara("error");
    }
  }

  function siguiente() {
    setRes(null); setError(""); setExito(""); setRut("");
    ocupado.current = false;
    try { lector.current?.resume(); } catch { /* */ }
  }

  async function entregar() {
    if (!res?.alumno) return;
    setCargando(true); setError("");
    try {
      const r = await fetch("/api/staff/entregar", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alumnoId: res.alumno.id, cantidad, puesto }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Error");
      setExito(`✅ Entregados ${cantidad} cartón(es). Total entregado: ${data.entregadas} de ${data.pagadas}.`);
      setRes({ ...res, estado: data.entregadas >= data.pagadas ? "completo" : "ok",
        alumno: { ...res.alumno, entregadas: data.entregadas, pendientes: data.pagadas - data.entregadas } });
      avisar(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error");
      avisar(false);
    } finally {
      setCargando(false);
    }
  }

  async function salir() {
    await fetch("/api/staff/logout", { method: "POST" });
    window.location.reload();
  }

  const a = res?.alumno;
  const clase = res?.estado === "ok" ? "ok" : res?.estado === "completo" ? "warn" : "bad";
  const titulo =
    res?.estado === "ok" ? "PAGADO ✅" : res?.estado === "completo" ? "YA RETIRADO ⚠️" : res?.estado === "sin_pago" ? "SIN PAGO ❌" : "NO VÁLIDO ❌";

  return (
    <main>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <h1>Entrada al bingo</h1>
        <button className="btn sec pequeno" onClick={salir}>Salir</button>
      </div>
      <label htmlFor="puesto">Nombre del puesto / persona</label>
      <input id="puesto" value={puesto} placeholder="Ej: Puerta 1 - Ana"
        onChange={(e) => { setPuesto(e.target.value); guardar("bingo_puesto", e.target.value); }} />

      <div className="card" style={{ padding: 12 }}>
        <div id="lector" />
        {camara !== "activa" && (
          <button className="btn" onClick={iniciarCamara}>
            {camara === "error" ? "Reintentar cámara 📷" : "Activar cámara 📷"}
          </button>
        )}
        {camara === "error" && <div className="error">No se pudo abrir la cámara. Revisa los permisos o busca por RUT.</div>}
      </div>

      {cargando && !res && <div className="aviso">Consultando…</div>}
      {error && <div className="error">{error}</div>}

      {res && (
        <div className={`resultado ${clase}`}>
          <div className="grande">{titulo}</div>
          {a ? (
            <>
              <div className="nombre">{a.nombre}</div>
              <div>{a.curso} · RUT {formatearRut(a.rut)}</div>
              <div style={{ marginTop: 10, fontSize: "1.1rem" }}>
                Pagadas: <strong>{a.pagadas}</strong> · Entregadas: <strong>{a.entregadas}</strong> · Por entregar:{" "}
                <strong>{a.pendientes}</strong>
              </div>
            </>
          ) : (
            <div>{res.mensaje}</div>
          )}

          {a && a.pendientes > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="contador" style={{ justifyContent: "center" }}>
                <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))}>−</button>
                <output>{cantidad}</output>
                <button type="button" onClick={() => setCantidad((c) => Math.min(a.pendientes, c + 1))}>+</button>
              </div>
              <button className="btn ok" onClick={entregar} disabled={cargando}>
                {cargando ? "Registrando…" : `Entregar ${cantidad} cartón(es)`}
              </button>
            </div>
          )}
          {exito && <div className="exito">{exito}</div>}
          <button className="btn sec" onClick={siguiente}>Siguiente persona ➡️</button>
        </div>
      )}

      <form className="card" onSubmit={(e) => { e.preventDefault(); if (rut) { ocupado.current = false; consultar({ rut }); } }}>
        <h2>Buscar por RUT del alumno</h2>
        <input value={rut} onChange={(e) => setRut(e.target.value)} placeholder="12.345.678-9" />
        <button className="btn sec" disabled={cargando}>Buscar</button>
      </form>
    </main>
  );
}
