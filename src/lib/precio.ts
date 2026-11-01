import "server-only";
import { config } from "./config";
import { db } from "./db";

export const PRECIO_MIN = 100;
export const PRECIO_MAX = 1_000_000;

/** Precio vigente de la entrada (CLP). Se edita desde /admin; si falla la BD usa PRECIO_ENTRADA. */
export async function precioActual(): Promise<number> {
  const { data, error } = await db().from("configuracion").select("valor").eq("clave", "precio_entrada").maybeSingle();
  if (error) throw error;
  const v = Number(data?.valor);
  return Number.isInteger(v) && v >= PRECIO_MIN ? v : config.precio;
}

export async function guardarPrecio(precio: number, quien: string) {
  const { error } = await db().from("configuracion").upsert({
    clave: "precio_entrada", valor: precio, updated_at: new Date().toISOString(), updated_by: quien,
  });
  if (error) throw error;
}
