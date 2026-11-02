"use client";

import { useState } from "react";
import Script from "next/script";
import { formatearRut, normalizarRut } from "@/lib/rut";
import SelectorCurso from "./SelectorCurso";

/** CAPTCHA de Cloudflare Turnstile: solo aparece si se configuró NEXT_PUBLIC_TURNSTILE_SITE_KEY. */
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

declare global {
  interface Window { turnstile?: { reset: (widget?: string) => void } }
}

export default function Formulario({ precio, maxPorCompra }: { precio: number; maxPorCompra: number }) {
  const max = maxPorCompra;
  const [cantidad, setCantidad] = useState(1);
  const [rut, setRut] = useState("");
  const [rutError, setRutError] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  function validarRut() {
    if (!rut) return;
    const n = normalizarRut(rut);
    if (!n) setRutError("RUT no válido. Revisa el dígito verificador.");
    else {
      setRutError("");
      setRut(formatearRut(n));
    }
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    if (!normalizarRut(String(f.get("rut")))) {
      setRutError("RUT no válido. Revisa el dígito verificador.");
      return;
    }
    if (String(f.get("email")).trim().toLowerCase() !== String(f.get("email2")).trim().toLowerCase()) {
      setError("Los correos no coinciden.");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rut: f.get("rut"),
          alumnoNombre: f.get("alumnoNombre"),
          curso: f.get("curso"),
          compradorNombre: f.get("compradorNombre"),
          email: f.get("email"),
          telefono: f.get("telefono") || "",
          cantidad,
          sitio: f.get("sitio") || undefined,
          captcha: f.get("cf-turnstile-response") || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "No se pudo iniciar el pago.");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado");
      setEnviando(false);
      window.turnstile?.reset(); // el token del CAPTCHA es de un solo uso
    }
  }

  return (
    <form className="card" onSubmit={enviar}>
      <h2>Datos del alumno 🎒</h2>
      <label htmlFor="rut">RUT del alumno</label>
      <input
        id="rut" name="rut" required inputMode="text" autoComplete="off" placeholder="12.345.678-9"
        value={rut} onChange={(e) => setRut(e.target.value)} onBlur={validarRut}
        aria-invalid={!!rutError}
      />
      {rutError && <div className="error">{rutError}</div>}
      <label htmlFor="alumnoNombre">Nombre completo del alumno</label>
      <input id="alumnoNombre" name="alumnoNombre" required minLength={3} maxLength={100} />
      <label htmlFor="curso">Curso</label>
      <SelectorCurso id="curso" name="curso" required />

      <h2 style={{ marginTop: 24 }}>Datos de quien compra 💳</h2>
      <label htmlFor="compradorNombre">Nombre</label>
      <input id="compradorNombre" name="compradorNombre" required minLength={3} maxLength={100} autoComplete="name" />
      <div className="fila">
        <div>
          <label htmlFor="email">Correo (aquí llega el QR)</label>
          <input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div>
          <label htmlFor="email2">Repite el correo</label>
          <input id="email2" name="email2" type="email" required autoComplete="off" />
        </div>
      </div>
      <label htmlFor="telefono">Teléfono (opcional)</label>
      <input id="telefono" name="telefono" type="tel" maxLength={20} autoComplete="tel" placeholder="+56 9 ..." />
      <input className="oculto" name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <label>Cantidad de entradas (cada entrada = 1 cartón para 2 personas)</label>
      <div className="contador">
        <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} aria-label="Quitar una">−</button>
        <output aria-live="polite">{cantidad}</output>
        <button type="button" onClick={() => setCantidad((c) => Math.min(max, c + 1))} aria-label="Agregar una">+</button>
        <span className="muted">{cantidad} {cantidad === 1 ? "cartón" : "cartones"} · {cantidad * 2} personas</span>
      </div>

      <div className="total">
        <span>Total</span>
        <strong>${(cantidad * precio).toLocaleString("es-CL")}</strong>
      </div>

      {TURNSTILE_SITE_KEY && (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
          <div className="cf-turnstile" data-sitekey={TURNSTILE_SITE_KEY} data-language="es" style={{ marginTop: 16 }} />
        </>
      )}

      {error && <div className="error">{error}</div>}
      <button className="btn" type="submit" disabled={enviando}>
        {enviando ? "Redirigiendo a Mercado Pago…" : "Pagar con Mercado Pago"}
      </button>
      <p className="muted" style={{ fontSize: "0.85rem", marginTop: 12, marginBottom: 0 }}>
        Tienes {30} minutos para completar el pago. Usamos tus datos solo para gestionar tu entrada.
      </p>
    </form>
  );
}
