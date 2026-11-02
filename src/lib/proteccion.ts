import "server-only";
import { db } from "./db";

/** IP del cliente. En Vercel, x-real-ip / x-forwarded-for los fija la plataforma (no el cliente). */
export function ipCliente(req: Request): string {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0];
  return (ip || "desconocida").trim().slice(0, 64);
}

/**
 * Límite de peticiones por clave (atómico en la BD). Si la BD falla, deja pasar (no se bloquean
 * ventas por un error del limitador), pero queda en el log.
 */
export async function permitirPeticion(clave: string, max: number, ventanaMin: number): Promise<boolean> {
  const { data, error } = await db().rpc("permitir_peticion", { p_clave: clave, p_max: max, p_ventana_min: ventanaMin });
  if (error) {
    console.error("permitir_peticion", clave, error);
    return true;
  }
  return data === true;
}

/** CAPTCHA (Cloudflare Turnstile): activo solo si están TURNSTILE_SECRET_KEY y NEXT_PUBLIC_TURNSTILE_SITE_KEY. */
export function captchaActivo(): boolean {
  return !!(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verificarCaptcha(token: string | undefined, ip: string): Promise<boolean> {
  if (!captchaActivo()) return true;
  if (!token || token.length > 2048) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY!, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    const d = (await res.json()) as { success?: boolean };
    return d.success === true;
  } catch (e) {
    // Si Cloudflare no responde, se deja pasar: el límite por IP sigue protegiendo
    console.error("verificarCaptcha", e);
    return true;
  }
}
