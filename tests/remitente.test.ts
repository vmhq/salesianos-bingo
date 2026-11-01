import { test } from "node:test";
import assert from "node:assert/strict";
import { armarRemitente } from "../src/lib/remitente.ts";

test("usa el nombre de EMAIL_FROM_NOMBRE con la dirección de EMAIL_FROM", () => {
  assert.equal(armarRemitente("Centro de Padres Salesianos", "Bingo <bingo@vmhq.cl>"), "Centro de Padres Salesianos <bingo@vmhq.cl>");
  assert.equal(armarRemitente("Bingo Salesianos 2027", "bingo@vmhq.cl"), "Bingo Salesianos 2027 <bingo@vmhq.cl>");
});

test("sin nombre usa el de EMAIL_FROM o uno por defecto", () => {
  assert.equal(armarRemitente(undefined, "Mi Bingo <bingo@vmhq.cl>"), "Mi Bingo <bingo@vmhq.cl>");
  assert.equal(armarRemitente("", "bingo@vmhq.cl"), "Bingo Salesianos <bingo@vmhq.cl>");
});

test("pone comillas si el nombre tiene signos especiales y limpia caracteres peligrosos", () => {
  assert.equal(armarRemitente("Bingo, Salesianos", "bingo@vmhq.cl"), '"Bingo, Salesianos" <bingo@vmhq.cl>');
  assert.equal(armarRemitente('Bingo "<x>"', "bingo@vmhq.cl"), "Bingo x <bingo@vmhq.cl>");
});
