import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { registrarEvento } from "@/lib/db";
import { validarFirmaMP } from "@/lib/firma";
import { procesarPaymentId } from "@/lib/pagos";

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

  if (tipo !== "payment" || !dataId) {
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
      await registrarEvento("webhook", dataId, "firma_invalida");
      return NextResponse.json({ error: "firma inválida" }, { status: 401 });
    }
  }

  try {
    const resultado = await procesarPaymentId(dataId, "webhook");
    return NextResponse.json({ ok: true, resultado });
  } catch (e) {
    console.error("webhook", dataId, e);
    await registrarEvento("webhook", dataId, "error", { mensaje: e instanceof Error ? e.message : String(e) });
    // 500 => Mercado Pago reintentará más tarde
    return NextResponse.json({ error: "error temporal" }, { status: 500 });
  }
}
