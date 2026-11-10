import { test } from "node:test";
import assert from "node:assert/strict";
import { correoVigente, esPrimeraCompraPagada } from "../src/lib/correo.ts";

test("un correo quitado o ausente deja de estar vigente", () => {
  assert.equal(correoVigente("a@b.cl", ["a@b.cl", "c@d.cl"]), true);
  assert.equal(correoVigente("A@B.cl", ["a@b.cl"]), true);
  assert.equal(correoVigente("a@b.cl", ["c@d.cl"]), false);
  assert.equal(correoVigente("a@b.cl", []), false);
  assert.equal(correoVigente(null, ["a@b.cl"]), false);
});

test("solo la primera compra pagada del RUT muestra el QR en la página de retorno", () => {
  const a = { id: "a", pagado_at: "2027-01-01T10:00:00Z" };
  const b = { id: "b", pagado_at: "2027-01-02T10:00:00+00:00" };
  assert.equal(esPrimeraCompraPagada(a, [a]), true);
  assert.equal(esPrimeraCompraPagada(a, [a, b]), true);
  assert.equal(esPrimeraCompraPagada(b, [a, b]), false);
  // empate o fecha desconocida: no se muestra
  assert.equal(esPrimeraCompraPagada(b, [b, { id: "c", pagado_at: b.pagado_at }]), false);
  assert.equal(esPrimeraCompraPagada(b, [b, { id: "c", pagado_at: null }]), false);
  assert.equal(esPrimeraCompraPagada({ id: "a", pagado_at: null }, []), false);
});
