"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

/** CAPTCHA de Cloudflare Turnstile: solo aparece si se configuró NEXT_PUBLIC_TURNSTILE_SITE_KEY. */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

type Turnstile = {
  render: (el: HTMLElement, opciones: Record<string, unknown>) => string;
  reset: (widget?: string) => void;
  remove: (widget: string) => void;
};

declare global {
  interface Window { turnstile?: Turnstile }
}

let widgetActual: string | undefined;

/** Pide un token nuevo (los tokens son de un solo uso: llamar tras cada envío fallido o exitoso). */
export function reiniciarCaptcha() {
  if (widgetActual) window.turnstile?.reset(widgetActual);
}

/**
 * Widget de Turnstile. Debe ir DENTRO del <form>: agrega el campo oculto "cf-turnstile-response".
 * Se renderiza de forma explícita para que funcione también al navegar entre páginas sin recargar.
 */
export default function Captcha() {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef<string | undefined>(undefined);

  function dibujar() {
    if (!ref.current || id.current || !window.turnstile) return;
    id.current = window.turnstile.render(ref.current, { sitekey: SITE_KEY, language: "es" });
    widgetActual = id.current;
  }

  useEffect(() => {
    dibujar();
    return () => {
      if (id.current) window.turnstile?.remove(id.current);
      if (widgetActual === id.current) widgetActual = undefined;
      id.current = undefined;
    };
  }, []);

  if (!SITE_KEY) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={dibujar}
      />
      <div ref={ref} style={{ marginTop: 16, display: "flex", justifyContent: "center" }} />
    </>
  );
}
