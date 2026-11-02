import { test } from "node:test";
import assert from "node:assert/strict";
import { enmascararCorreo } from "../src/lib/correo.ts";

test("enmascara el usuario y deja el dominio", () => {
  assert.equal(enmascararCorreo("vicente@gmail.com"), "v•••@gmail.com");
  assert.equal(enmascararCorreo("a@b.cl"), "a•••@b.cl");
});

test("no revela nada si el correo es raro", () => {
  assert.equal(enmascararCorreo("sin-arroba"), "•••");
  assert.equal(enmascararCorreo("@dominio.cl"), "•••");
});
