import { test } from "node:test";
import assert from "node:assert/strict";
import { correoVigente, enmascararCorreo } from "../src/lib/correo.ts";

test("enmascara el usuario y deja el dominio", () => {
  assert.equal(enmascararCorreo("vicente@gmail.com"), "v•••@gmail.com");
  assert.equal(enmascararCorreo("a@b.cl"), "a•••@b.cl");
});

test("no revela nada si el correo es raro", () => {
  assert.equal(enmascararCorreo("sin-arroba"), "•••");
  assert.equal(enmascararCorreo("@dominio.cl"), "•••");
});

test("un correo quitado o ausente deja de estar vigente", () => {
  assert.equal(correoVigente("a@b.cl", ["a@b.cl", "c@d.cl"]), true);
  assert.equal(correoVigente("A@B.cl", ["a@b.cl"]), true);
  assert.equal(correoVigente("a@b.cl", ["c@d.cl"]), false);
  assert.equal(correoVigente("a@b.cl", []), false);
  assert.equal(correoVigente(null, ["a@b.cl"]), false);
});
