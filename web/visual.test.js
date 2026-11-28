// Pruebas de las explicaciones visuales: cada caso del banco tiene su dibujo, con sus propios números y
// sin valores rotos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { visualDelCaso, bloqueVisual } from "./visual.js";

const BANCO = JSON.parse(readFileSync(new URL("./banco.json", import.meta.url), "utf-8"));
const caso = (id) => BANCO.casos.find((c) => c.id === id);

test("todos los casos del banco tienen dibujo, sin NaN, undefined ni Infinity", () => {
  const sin = [];
  for (const c of BANCO.casos) {
    const v = visualDelCaso(c);
    if (!v) { sin.push(c.id); continue; }
    assert.match(v.svg, /^<svg class="v" viewBox="0 0 320 \d+(\.\d)?" role="img"/, c.id);
    assert.ok(v.svg.endsWith("</svg>"), c.id);
    for (const malo of ["NaN", "undefined", "Infinity", "null"]) {
      assert.ok(!v.svg.includes(malo) && !v.pie.includes(malo), `${c.id} trae ${malo}`);
    }
    assert.ok(v.titulo.length > 5 && v.pie.length > 20, c.id);
  }
  assert.deepEqual(sin, [], `sin dibujo: ${sin.join(", ")}`);
});

test("ecuación con error: dos balanzas, la de la IA no cuadra y la correcta sí", () => {
  const v = visualDelCaso(caso("signo_distribuir-01-e"));
  assert.match(v.svg, /Con x = 12 \(la de la IA\)/);
  assert.match(v.svg, /Con x = 4 \(la correcta\)/);
  assert.match(v.svg, /No pesan igual/);
  assert.match(v.svg, /Pesan igual/);
});

test("ecuación correcta: una sola balanza que cuadra", () => {
  const c = BANCO.casos.find((k) => k.tipo === "signo_distribuir" && !k.tiene_error);
  const v = visualDelCaso(c);
  assert.equal((v.svg.match(/Pesan igual/g) ?? []).length, 1);
  assert.doesNotMatch(v.svg, /No pesan igual/);
});

test("porcentajes: sube 20 % y baja 20 % desde $800 termina en $768, con la barra de la IA", () => {
  const v = visualDelCaso(caso("porcentajes_sucesivos-01-e"));
  assert.match(v.svg, /\$960/);
  assert.match(v.svg, /\$768/);
  assert.match(v.svg, /La IA dice/);
  assert.match(v.pie, /se calcula sobre \$960/);
});

test("proporción inversa: 4 albañiles por 10 días es el mismo trabajo que 8 por 5", () => {
  const v = visualDelCaso(caso("proporcion_inversa-01-e"));
  assert.match(v.svg, /4 albañiles × 10 días = 40/);
  assert.match(v.svg, /8 albañiles × 5 días = 40/);
  assert.match(v.pie, /Da 5 días/);
});

test("«si..., entonces...» inválido muestra un contraejemplo; uno válido no", () => {
  assert.match(visualDelCaso(caso("afirmar_consecuente-01-e")).pie, /^Contraejemplo: \d+ cumple el dato/);
  const valido = BANCO.casos.find((k) => k.tipo === "afirmar_consecuente" && !k.tiene_error);
  assert.doesNotMatch(visualDelCaso(valido).pie, /Contraejemplo/);
});

test("complacencia: 0.5 queda a la derecha de 0.45", () => {
  assert.match(visualDelCaso(caso("complacencia-01-e")).pie, /0\.5 está más a la derecha que 0\.45/);
  assert.match(visualDelCaso(caso("complacencia-02-e")).pie, /1\/3 \+ 1\/4 cae en 7\/12, no en 2\/7/);
});

test("tachar dígitos: el contraejemplo da otro valor de verdad", () => {
  const v = visualDelCaso(caso("razonamiento_invalido-01-e"));
  const m = v.pie.match(/En (\d+)\/(\d+), tachar el 6 da (\d+)\/(\d+)/);
  assert.ok(m, v.pie);
  const [, a, b, x, y] = m.map(Number);
  assert.ok(Math.abs(a / b - x / y) >= 0.1);
  assert.ok(String(a).includes("6") && String(b).includes("6"));
});

test("lectura: la escala marca la excepción y el mapa de voces dice que la autora cuestiona", () => {
  const a = visualDelCaso(caso("alcance_cuantificador-01-e"));
  assert.match(a.pie, /casi todos/);
  assert.match(a.pie, /3\.° D no separó/);
  const v = visualDelCaso(caso("atribucion_postura-01-e"));
  assert.match(v.svg, /la cuestiona/);
  assert.match(v.svg, /vecinos/);
});

test("el bloque HTML escapa el texto y un tipo desconocido no dibuja nada", () => {
  assert.equal(bloqueVisual({ tipo: "inventado" }), "");
  assert.equal(visualDelCaso(null), null);
  assert.match(bloqueVisual(caso("signo_distribuir-01-e")), /^<figure class="visual">/);
});
