import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { db, registrarEvento } from "@/lib/db";
import { validarFirmaMP } from "@/lib/firma";
import { procesarPaymentId } from "@/lib/pagos";
import { obtenerOrden, procesarOrden } from "@/lib/point";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const url = new URL(req.url);
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* algunos avisos vienen solo por query string */
  }

  const tipo = String(body.type || body.topic || url.searchParams.get("type") || url.searchParams.get("topic") || "");
  const dataId =
    url.searchParams.get("data.id") ||
    String((body.data as { id?: unknown } | undefined)?.id ?? "") ||
    (tipo === "payment" ? url.searchParams.get("id") : null) ||
    null;

  if ((tipo !== "payment" && tipo !== "order") || !dataId) {
    // merchant_order u otros: se ignoran, respondemos 200 para que MP no reintente
    return NextResponse.json({ ok: true, ignorado: tipo || "sin_tipo" });
  }

  const secret = config.mpWebhookSecret();
  if (secret) {
    const valida = validarFirmaMP({
      xSignature: req.headers.get("x-signature"),
      xRequestId: req.headers.get("x-request-id"),
      dataId: url.searchParams.get("data.id") || dataId,
      secret,
    });
    if (!valida) {
      // Si el pago ya está registrado, es un aviso duplicado: se responde 200 sin alarma.
      const { data: existente } = await db()
        .from("compras").select("id").eq("estado", "pagado")
        .or(tipo === "order" ? `mp_order_id.eq.${dataId.replace(/[^\w-]/g, "")}` : `mp_payment_id.eq.${dataId.replace(/[^\w-]/g, "")}`)
        .maybeSingle();
      if (existente) return NextResponse.json({ ok: true, resultado: "ya_registrado" });

      // Diagnóstico (sin datos secretos) para entender el origen del aviso
      await registrarEvento("webhook", dataId, "firma_invalida", {
        tiene_firma: !!req.headers.get("x-signature"),
        tiene_request_id: !!req.headers.get("x-request-id"),
        query: [...url.searchParams.keys()],
        tipo,
        user_agent: req.headers.get("user-agent")?.slice(0, 80) || null,
      });
      return NextResponse.json({ error: "firma inválida" }, { status: 401 });
    }
  }

  try {
    const resultado =
      tipo === "order"
        ? await procesarOrden(await obtenerOrden(dataId), "webhook")
        : await procesarPaymentId(dataId, "webhook");
    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error("webhook", dataId, e);
    await registrarEvento("webhook", dataId, "error", { mensaje: e instanceof Error ? e.message : String(e) });
    // 500 => Mercado Pago reintentará más tarde
    return NextResponse.json({ error: "error temporal" }, { status: 500 });
  }
}
