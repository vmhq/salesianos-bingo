import { NextResponse } from "next/server";
import { resumenPorRut, resumenPorToken, type ResumenAlumno } from "@/lib/db";
import { normalizarRut } from "@/lib/rut";
import { exigirRol } from "@/lib/sesion";

export const dynamic = "force-dynamic";

/** Extrae el token desde la URL del QR (…/entrada/<token>) o el texto directo */
function extraerToken(codigo: string): string {
  const m = codigo.match(/([a-f0-9]{32})\s*$/i);
  return m ? m[1].toLowerCase() : "";
}

function publico(a: ResumenAlumno) {
  return {
    id: a.id, rut: a.rut, nombre: a.nombre, curso: a.curso,
    pagadas: a.pagadas, entregadas: a.entregadas, pendientes: Math.max(0, a.pagadas - a.entregadas),
  };
}

export async function POST(req: Request) {
  if (!(await exigirRol("staff"))) return NextResponse.json({ error: "Sesión expirada" }, { status: 401 });
  const { codigo, rut } = (await req.json().catch(() => ({}))) as { codigo?: string; rut?: string };

  let alumno: ResumenAlumno | null = null;
  if (codigo) {
    const token = extraerToken(codigo);
    if (!token) return NextResponse.json({ estado: "invalido", mensaje: "QR no reconocido" });
    alumno = await resumenPorToken(token);
  } else if (rut) {
    const r = normalizarRut(rut);
    if (!r) return NextResponse.json({ estado: "invalido", mensaje: "RUT no válido" });
    alumno = await resumenPorRut(r);
  }

  if (!alumno) return NextResponse.json({ estado: "no_encontrado", mensaje: "No existe en el sistema" });
  if (alumno.pagadas < 1) return NextResponse.json({ estado: "sin_pago", mensaje: "Sin entradas pagadas", alumno: publico(alumno) });
  if (alumno.entregadas >= alumno.pagadas) {
    return NextResponse.json({ estado: "completo", mensaje: "Ya se entregaron todos los cartones", alumno: publico(alumno) });
  }
  return NextResponse.json({ estado: "ok", mensaje: "Pagado", alumno: publico(alumno) });
}
