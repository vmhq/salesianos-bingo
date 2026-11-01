import { test } from "node:test";
import assert from "node:assert/strict";
import { CURSOS, GRUPOS_CURSOS, esCursoValido } from "../src/lib/cursos.ts";

test("hay 44 cursos: 24 HC (con 7° y 8°) y 20 TP", () => {
  assert.equal(CURSOS.length, 44);
  assert.equal(GRUPOS_CURSOS[0].cursos.length, 24);
  assert.equal(GRUPOS_CURSOS[1].cursos.length, 20);
});

test("nombres con el formato acordado", () => {
  assert.equal(GRUPOS_CURSOS[0].cursos[0], "7° Básico A");
  assert.ok(esCursoValido("8° Básico D"));
  assert.ok(esCursoValido("1° Medio HC A"));
  assert.ok(esCursoValido("4° Medio HC D"));
  assert.ok(esCursoValido("2° Medio TP E"));
});

test("rechaza cursos fuera de la lista", () => {
  assert.equal(esCursoValido("7° Básico E"), false);
  assert.equal(esCursoValido("3° Medio HC E"), false);
  assert.equal(esCursoValido("7° Básico HC A"), false);
  assert.equal(esCursoValido("2° Medio B"), false);
  assert.equal(esCursoValido(""), false);
});
