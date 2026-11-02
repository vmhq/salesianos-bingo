import { test } from "node:test";
import assert from "node:assert/strict";
import { cuerpoResend, mensajeCloudflare, type Mensaje } from "../src/lib/proveedores-correo.ts";

const base: Mensaje = {
  de: "Bingo <bingo@vmhq.cl>",
  para: "familia@gmail.com",
  asunto: "Tu entrada",
  html: '<img src="cid:qr-entrada">',
  texto: "Tu QR",
  imagenes: [{ nombreArchivo: "entrada-qr.png", tipo: "image/png", contenidoBase64: "iVBOR", contentId: "qr-entrada" }],
};

test("Resend: QR incrustado con content_id y sin reply_to si no hay", () => {
  assert.deepEqual(cuerpoResend(base), {
    from: "Bingo <bingo@vmhq.cl>",
    to: ["familia@gmail.com"],
    subject: "Tu entrada",
    html: '<img src="cid:qr-entrada">',
    text: "Tu QR",
    attachments: [{ filename: "entrada-qr.png", content: "iVBOR", content_id: "qr-entrada" }],
  });
});

test("Cloudflare: QR incrustado con disposition inline y contentId", () => {
  assert.deepEqual(mensajeCloudflare({ ...base, responderA: "centro@vmhq.cl" }), {
    from: "Bingo <bingo@vmhq.cl>",
    to: "familia@gmail.com",
    replyTo: "centro@vmhq.cl",
    subject: "Tu entrada",
    html: '<img src="cid:qr-entrada">',
    text: "Tu QR",
    attachments: [{ filename: "entrada-qr.png", content: "iVBOR", type: "image/png", disposition: "inline", contentId: "qr-entrada" }],
  });
});

test("Resend usa reply_to y Cloudflare omite adjuntos si no hay imágenes", () => {
  assert.equal(cuerpoResend({ ...base, responderA: "centro@vmhq.cl" }).reply_to, "centro@vmhq.cl");
  assert.equal("attachments" in mensajeCloudflare({ ...base, imagenes: [] }), false);
});
