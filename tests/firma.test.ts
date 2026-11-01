import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { firmarSesion, igualSeguro, validarFirmaMP, verificarSesion } from "../src/lib/firma.ts";

const secret = "secreto-de-prueba";
function firmar(id: string, req: string, ts: string) {
  return createHmac("sha256", secret).update(`id:${id};request-id:${req};ts:${ts};`).digest("hex");
}

test("acepta firma válida de Mercado Pago", () => {
  const v1 = firmar("123456", "req-1", "1704908010");
  assert.equal(validarFirmaMP({ xSignature: `ts=1704908010,v1=${v1}`, xRequestId: "req-1", dataId: "123456", secret }), true);
});

test("rechaza firma alterada o ausente", () => {
  const v1 = firmar("123456", "req-1", "1704908010");
  assert.equal(validarFirmaMP({ xSignature: `ts=1704908010,v1=${v1}`, xRequestId: "req-1", dataId: "999", secret }), false);
  assert.equal(validarFirmaMP({ xSignature: null, xRequestId: "req-1", dataId: "123456", secret }), false);
  assert.equal(validarFirmaMP({ xSignature: "basura", xRequestId: "req-1", dataId: "123456", secret }), false);
});

test("sesiones firmadas", () => {
  const ahora = 1_000_000;
  const c = firmarSesion("staff", ahora + 60, secret);
  assert.equal(verificarSesion(c, secret, ahora), "staff");
  assert.equal(verificarSesion(c, secret, ahora + 120), null);
  assert.equal(verificarSesion(c.replace("staff", "admin"), secret, ahora), null);
  assert.equal(verificarSesion(c, "otro", ahora), null);
});

test("comparación segura", () => {
  assert.equal(igualSeguro("abc", "abc"), true);
  assert.equal(igualSeguro("abc", "abd"), false);
});
