// El grafo de tres ejes, los generadores de los temas nuevos y el mapa de conexiones (28-nov).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EJE, GRAFO, azar, modeloNuevo } from "./modelo.js";
import { GENERADORES, esCorrecta } from "./diagnostico.js";
import { NUEVOS } from "./generadores_nuevos.js";
import { BANCO_LECTURA } from "./banco_lectura.js";
import { estados, fibras, modeloDeEjemplo, posiciones, resumen, svgCerebro } from "./cerebro.js";

test("el grafo: 42 temas en tres ejes, prerrequisitos que existen, sin ciclos, y cada tema con preguntas", () => {
  const ks = Object.keys(GRAFO);
  assert.equal(ks.length, 42);
  const ejes = { ma: 0, es: 0, int: 0 };
  for (const k of ks) ejes[EJE(k)] += 1;
  assert.deepEqual(ejes, { ma: 20, es: 10, int: 12 });
  const visitando = new Set(), hecho = new Set();
  const visita = (k) => {
    assert.ok(!visitando.has(k), `ciclo en ${k}`);
    if (hecho.has(k)) return;
    visitando.add(k);
    for (const p of GRAFO[k].pre) { assert.ok(GRAFO[p], `${k} pide ${p}, que no existe`); visita(p); }
    visitando.delete(k);
    hecho.add(k);
  };
  ks.forEach(visita);
  const sinPreguntas = ks.filter((k) => !GENERADORES[k] && !NUEVOS[k]);
  assert.deepEqual(sinPreguntas, []);
});

test("los generadores nuevos dan preguntas válidas con 60 semillas cada uno", () => {
  for (const [k, gen] of Object.entries(NUEVOS)) {
    for (let s = 1; s <= 60; s++) {
      const r = gen(azar(s * 7919 + k.length));
      assert.equal(r.nodo, k);
      assert.equal(r.tipo, "opcion");
      assert.ok(r.opciones.length >= 3 && new Set(r.opciones).size === r.opciones.length, `${k}: opciones ${r.opciones}`);
      assert.ok(Number.isFinite(r.d) && r.enunciado && r.solucion, k);
      assert.ok(esCorrecta(r, r.correcta), k);
      assert.ok(!esCorrecta(r, (r.correcta + 1) % r.opciones.length), k);
    }
  }
  assert.equal(Object.values(BANCO_LECTURA).reduce((s, x) => s + x.length, 0), 63);
});

test("M17 a M20: la opción correcta es la cuenta", () => {
  for (let s = 1; s <= 40; s++) {
    const m18 = NUEVOS.M18(azar(s));
    const [l, a, h] = m18.dibujo.match(/Caja de (\d+) por (\d+) por (\d+)/).slice(1).map(Number);
    assert.equal(m18.opciones[m18.correcta], `${(l * a * h / 1000).toLocaleString("en-US")} litros`);
    const m17 = NUEVOS.M17(azar(s));
    const [x, y] = m17.dibujo.match(/Terreno de (\d+) por (\d+)/).slice(1).map(Number);
    assert.ok([`${2 * (x + y)} m`, `${x * y} m²`].includes(m17.opciones[m17.correcta]));
  }
});

test("el mapa: un alumno nuevo solo tiene raíces como camino; el de ejemplo enciende, traza y olvida", () => {
  const nuevo = estados(modeloNuevo());
  const raices = Object.keys(GRAFO).filter((k) => GRAFO[k].pre.length === 0);
  assert.deepEqual(Object.keys(nuevo).filter((k) => nuevo[k] === "frontera").sort(), raices.sort());
  assert.equal(resumen(nuevo).conectado, 0);
  const est = estados(modeloDeEjemplo());
  const r = resumen(est);
  assert.ok(r.conectado >= 15 && r.frontera >= 3 && r.olvidando === 2, JSON.stringify(r));
  for (const f of fibras(est)) {
    if (f.luz === "trazando") assert.ok(est[f.de] === "conectado" && est[f.a] === "frontera");
    if (f.luz === "encendida") assert.ok(est[f.de] === "conectado" && est[f.a] === "conectado");
  }
  // Ningún par de neuronas en el mismo lugar, y una neurona por tema en el dibujo.
  const pos = Object.values(posiciones()).map((p) => `${p.x},${p.y}`);
  assert.equal(new Set(pos).size, pos.length);
  assert.equal((svgCerebro(est).match(/class="neurona /g) ?? []).length, 42);
});
