import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { enviarCorreoCompra } from "@/lib/pagos";
import { precioActual } from "@/lib/precio";
import { normalizarRut } from "@/lib/rut";
import { exigirRol } from "@/lib/sesion";

export const dynamic = "force-dynamic";

const Esquema = z.object({
  id: z.uuid(),
  rut: z.string().min(3).max(20),
  alumnoNombre: z.string().trim().min(3).max(100),
  curso: z.string().trim().min(1).max(40),
  compradorNombre: z.string().trim().max(100).optional().default(""),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().pipe(z.email())]).optional().default(""),
  telefono: z.string().trim().max(20).optional().default(""),
  cantidad: z.coerce.number().int().min(1).max(50),
  medio: z.enum(["efectivo", "pos"]),
  referencia: z.string().trim().max(60).optional().default(""),
  entregar: z.boolean(),
  puesto: z.string().trim().max(30).optional().default(""),
});

export async function POST(req: Request) {
  if (!(await exigirRol("admin"))) return NextResponse.json({ error: "Sesión expirada. Vuelve a entrar." }, { status: 401 });

  let d: z.infer<typeof Esquema>;
  try {
    d = Esquema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Revisa los datos del formulario (¿correo bien escrito?)." }, { status: 400 });
  }
  const rut = normalizarRut(d.rut);
  if (!rut) return NextResponse.json({ error: "El RUT del alumno no es válido." }, { status: 400 });

  const precio = await precioActual();
  const { data, error } = await db().rpc("registrar_venta_presencial", {
    p_compra_id: d.id,
    p_rut: rut,
    p_alumno_nombre: d.alumnoNombre,
    p_curso: d.curso,
    p_cantidad: d.cantidad,
    p_precio: precio,
    p_comprador_nombre: d.compradorNombre || d.alumnoNombre,
    p_email: d.email,
    p_telefono: d.telefono,
    p_medio: d.medio,
    p_referencia: d.referencia,
    p_staff: `admin${d.puesto ? `:${d.puesto}` : ""}`,
    p_entregar: d.entregar,
  });
  if (error) {
    console.error("registrar_venta_presencial", error);
    return NextResponse.json({ error: "No se pudo registrar la venta. Intenta de nuevo." }, { status: 500 });
  }
  const fila = (data as { resultado: string; compra_id: string; pagadas: number; entregadas: number }[])[0];

  let correo: "enviado" | "sin_correo" | "error" | "ya_registrada" = "sin_correo";
  if (fila.resultado === "duplicado") correo = "ya_registrada";
  else if (d.email) correo = (await enviarCorreoCompra(fila.compra_id)) ? "enviado" : "error";

  const { data: alumno } = await db().from("alumnos").select("nombre, curso").eq("rut", rut).single();
  return NextResponse.json({
    ok: true,
    duplicado: fila.resultado === "duplicado",
    monto: precio * d.cantidad,
    pagadas: fila.pagadas,
    entregadas: fila.entregadas,
    correo,
    alumno: alumno ? { ...alumno, rut } : null,
  });
}
