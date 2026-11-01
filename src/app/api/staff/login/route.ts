import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { igualSeguro } from "@/lib/firma";
import { iniciarSesion } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  const p = String(password || "");
  // pequeña demora contra fuerza bruta
  await new Promise((r) => setTimeout(r, 400));
  if (p && igualSeguro(p, config.adminPassword())) {
    await iniciarSesion("admin");
    return NextResponse.json({ ok: true, rol: "admin" });
  }
  if (p && igualSeguro(p, config.staffPassword())) {
    await iniciarSesion("staff");
    return NextResponse.json({ ok: true, rol: "staff" });
  }
  return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
}
