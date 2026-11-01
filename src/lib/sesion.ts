import "server-only";
import { cookies } from "next/headers";
import { config } from "./config";
import { firmarSesion, verificarSesion } from "./firma";

export type Rol = "staff" | "admin";
const COOKIE = "bingo_sesion";

export async function rolActual(): Promise<Rol | null> {
  const c = await cookies();
  const rol = verificarSesion(c.get(COOKIE)?.value, config.sessionSecret());
  return rol === "staff" || rol === "admin" ? rol : null;
}

/** admin también puede usar el escáner */
export async function exigirRol(rol: Rol): Promise<boolean> {
  const actual = await rolActual();
  if (!actual) return false;
  return rol === "staff" ? true : actual === "admin";
}

export async function iniciarSesion(rol: Rol) {
  const exp = Math.floor(Date.now() / 1000) + 16 * 3600;
  const c = await cookies();
  c.set(COOKIE, firmarSesion(rol, exp, config.sessionSecret()), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 16 * 3600,
  });
}

export async function cerrarSesion() {
  const c = await cookies();
  c.delete(COOKIE);
}
