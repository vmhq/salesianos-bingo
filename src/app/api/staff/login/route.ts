import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { db } from "@/lib/db";
import { igualSeguro } from "@/lib/firma";
import { iniciarSesion } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** IP del cliente. En Vercel, x-real-ip / x-forwarded-for los fija la plataforma (no el cliente). */
function ipCliente(req: Request): string {
  const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0];
  return (ip || "desconocida").trim().slice(0, 64);
}

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const p = String(password || "");
  const ip = ipCliente(req);

  // Límite de intentos: se registra el intento ANTES de revisar la contraseña (atómico en la BD)
  const { data: permiso, error } = await db().rpc("intento_login", { p_ip: ip });
  if (error) {
    console.error("intento_login", error);
    return NextResponse.json({ error: "No se pudo verificar. Intenta de nuevo." }, { status: 503 });
  }
  if (permiso !== "ok") {
    return NextResponse.json(
      { error: "Demasiados intentos fallidos. Espera 15 minutos e inténtalo de nuevo." },
      { status: 429, headers: { "Retry-After": "900" } },
    );
  }

  // pequeña demora extra contra fuerza bruta
  await new Promise((r) => setTimeout(r, 400));
  const rol = p && igualSeguro(p, config.adminPassword()) ? "admin"
    : p && igualSeguro(p, config.staffPassword()) ? "staff" : null;
  if (!rol) return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });

  await db().rpc("login_exitoso", { p_ip: ip });
  await iniciarSesion(rol);
  return NextResponse.json({ ok: true, rol });
}
