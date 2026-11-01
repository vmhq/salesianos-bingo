import { NextResponse } from "next/server";
import { db, type Compra } from "@/lib/db";
import { cancelarOrden, ErrorMP, obtenerOrden, procesarOrden } from "@/lib/point";
import { exigirRol } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!(await exigirRol("admin"))) return NextResponse.json({ error: "Sesión expirada" }, { status: 401 });
  const { compra: id } = (await req.json().catch(() => ({}))) as { compra?: string };
  const { data: compra } = await db().from("compras").select("*").eq("id", id || "").maybeSingle<Compra>();
  if (!compra?.mp_order_id) return NextResponse.json({ error: "Cobro no encontrado" }, { status: 404 });
  if (compra.estado === "pagado") return NextResponse.json({ estado: "pagado" });

  try {
    await cancelarOrden(compra.mp_order_id);
  } catch (e) {
    // Si ya está en la pantalla del POS, MP exige cancelarlo en el propio terminal
    const estado = await procesarOrden(await obtenerOrden(compra.mp_order_id), "pos_cancelar").catch(() => "esperando");
    if (estado === "pagado") return NextResponse.json({ estado });
    const enTerminal = e instanceof ErrorMP && e.status === 409;
    return NextResponse.json(
      { error: enTerminal ? "El cobro ya está en la pantalla del POS: cancélalo directamente en el terminal." : "No se pudo cancelar. Cancélalo en el POS.", estado },
      { status: 409 },
    );
  }
  const estado = await procesarOrden(await obtenerOrden(compra.mp_order_id), "pos_cancelar");
  return NextResponse.json({ estado });
}
