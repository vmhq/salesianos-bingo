import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { exigirRol, rolActual } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await exigirRol("staff"))) return NextResponse.json({ error: "Sesión expirada" }, { status: 401 });
  const { alumnoId, cantidad, puesto } = (await req.json().catch(() => ({}))) as {
    alumnoId?: string; cantidad?: number; puesto?: string;
  };
  const n = Number(cantidad);
  if (!alumnoId || !Number.isInteger(n) || n < 1) {
    return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  }
  const rol = await rolActual();
  const { data, error } = await db().rpc("registrar_entrega", {
    p_alumno_id: alumnoId, p_cantidad: n, p_staff: `${rol}${puesto ? `:${String(puesto).slice(0, 30)}` : ""}`,
  });
  if (error) {
    if (error.message?.includes("EXCEDE")) {
      return NextResponse.json({ error: "No se puede: supera las entradas pagadas (¿ya lo entregó otro puesto?)" }, { status: 409 });
    }
    console.error("registrar_entrega", error);
    return NextResponse.json({ error: "Error al registrar. Intenta de nuevo." }, { status: 500 });
  }
  const fila = (data as { pagadas: number; entregadas: number }[])[0];
  return NextResponse.json({ ok: true, ...fila });
}
