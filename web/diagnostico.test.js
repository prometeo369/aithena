// Pruebas del modelo del alumno y del diagnóstico adaptativo, con alumnos simulados (nota 03, D1 a D8).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GRAFO, azar, dificultadSemilla, estimarMV, frontera, modeloNuevo, recuerdo, registrar, vidaMedia, DIA } from "./modelo.js";
import { GENERADORES, diagnosticoNuevo, esCorrecta, responder, resultado, siguienteReactivo } from "./diagnostico.js";

const normal = (rng) => Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());

test("cada generador da reactivos válidos en 300 semillas: opción correcta dentro de las opciones, sin valores rotos", () => {
  for (const [k, gen] of Object.entries(GENERADORES)) {
    for (let s = 1; s <= 300; s++) {
      const r = gen(azar(s * 31 + k.length));
      assert.equal(r.nodo, k);
      assert.ok(Number.isFinite(r.d));
      const todo = JSON.stringify(r);
      for (const malo of ["NaN", "undefined", "Infinity"]) assert.ok(!todo.includes(malo), `${k} ${s}`);
      if (r.tipo === "opcion") {
        assert.ok(r.opciones.length >= 3 && r.opciones.length <= 4, `${k}: ${r.opciones}`);
        assert.equal(new Set(r.opciones).size, r.opciones.length, `${k}: opciones repetidas ${r.opciones}`);
        assert.ok(r.correcta >= 0 && r.correcta < r.opciones.length);
        assert.equal(esCorrecta(r, r.correcta), true);
      } else {
        assert.equal(esCorrecta(r, String(r.correcta)), true);
        assert.equal(esCorrecta(r, String(r.correcta + 1)), false);
      }
    }
  }
});

test("respuestas abiertas se leen como las escribe un alumno", () => {
  const r = { tipo: "numero", correcta: -4 };
  assert.ok(esCorrecta(r, "−4") && esCorrecta(r, "-4 °C") && esCorrecta(r, " -4 "));
  assert.ok(esCorrecta({ tipo: "numero", correcta: 1020 }, "$1,020"));
  assert.ok(!esCorrecta(r, "cuatro"));
});

test("las cuentas de los generadores son correctas (muestras fijas)", () => {
  const m11 = GENERADORES.M11(azar(5), { conTexto: true });
  const [, precio, p] = m11.enunciado.match(/\$(\d+) tienen (\d+) %/).map(Number);
  assert.equal(m11.correcta, (precio * (100 - p)) / 100);
  const m13 = GENERADORES.M13(azar(9));
  const [, a, b, c] = m13.enunciado.match(/^(\d+) \+ (\d+) = □ \+ (\d+)/).map(Number);
  assert.equal(a + b, m13.correcta + c);
  const m8 = GENERADORES.M8(azar(3));
  const [, x1, y1, x2, y2] = m8.enunciado.match(/(\d+)\/(\d+) \+ (\d+)\/(\d+)/).map(Number);
  const [n, d] = m8.opciones[m8.correcta].split("/").map(Number);
  assert.ok(Math.abs(n / d - (x1 / y1 + x2 / y2)) < 1e-9);
});

test("simulación: 20 reactivos ubican al alumno con un error de alrededor de 0.6 logit (nota 03 midió 0.54-0.57)", (t) => {
  const rng = azar(2026);
  let se2 = 0;
  const N = 400;
  for (let i = 0; i < N; i++) {
    const real = 1.5 * normal(rng);
    const dg = diagnosticoNuevo(1000 + i);
    for (let r = siguienteReactivo(dg); r; r = siguienteReactivo(dg)) {
      const P = r.c + (1 - r.c) / (1 + Math.exp(-(real - r.d)));
      const y = rng() < P;
      responder(dg, r, r.tipo === "opcion" ? (y ? r.correcta : (r.correcta + 1) % r.opciones.length) : y ? String(r.correcta) : "x");
    }
    const res = resultado(dg);
    se2 += (res.theta - real) ** 2;
  }
  const rmse = Math.sqrt(se2 / N);
  t.diagnostic(`RMSE de θ con ${N} alumnos simulados (θ ~ N(0, 1.5)): ${rmse.toFixed(3)} logit`);
  // La escala de dificultades del banco va de −1.5 a 1.5: los alumnos de los extremos quedan peor medidos.
  assert.ok(rmse < 0.95, `RMSE ${rmse.toFixed(2)}`);
});

test("el diagnóstico para en 20, nunca repite el mismo nodo seguido fuera del par, y cierra amable tras 5 errores", () => {
  const dg = diagnosticoNuevo(77);
  const nodos = [];
  for (let r = siguienteReactivo(dg); r; r = siguienteReactivo(dg)) {
    nodos.push(r.nodo);
    responder(dg, r, r.tipo === "opcion" ? r.correcta : String(r.correcta));
  }
  assert.equal(nodos.length, 20);
  for (let i = 1; i < nodos.length; i++) assert.notEqual(nodos[i], nodos[i - 1], nodos.join(","));
  const malo = diagnosticoNuevo(78);
  let n = 0;
  for (let r = siguienteReactivo(malo); r; r = siguienteReactivo(malo)) { responder(malo, r, "x"); n++; }
  assert.equal(malo.cerrado, "cansancio");
  assert.equal(n, 5);
});

test("el par con y sin texto revela un hueco de lectura cuando el cálculo sale y el problema verbal no", () => {
  const dg = diagnosticoNuevo(91);
  for (let r = siguienteReactivo(dg); r; r = siguienteReactivo(dg)) {
    const bien = !(r.par === "texto");
    responder(dg, r, bien ? (r.tipo === "opcion" ? r.correcta : String(r.correcta)) : "x");
  }
  const res = resultado(dg);
  assert.ok(res.pares.length >= 1);
  assert.equal(res.huecoDeLectura, true);
});

test("vida media con raíces: más aciertos, más días; y el recuerdo baja con el tiempo", () => {
  assert.ok(Math.abs(vidaMedia({ aciertos: 0, errores: 0 }) - 1) < 1e-9);
  assert.ok(vidaMedia({ aciertos: 16, errores: 4 }) > vidaMedia({ aciertos: 9, errores: 9 }));
  assert.ok(vidaMedia({ aciertos: 400, errores: 0 }) <= 60);
  const nk = { aciertos: 9, errores: 1, ultimo: 0 };
  assert.ok(recuerdo(nk, 1 * DIA) > recuerdo(nk, 10 * DIA));
});

test("CUSUM: pocas falsas alarmas en un alumno estable y detecta una caída real (nota 03 midió 0.49 por 100 y 8 respuestas)", (tt) => {
  const rng = azar(7);
  let falsas = 0;
  let total = 0;
  for (let a = 0; a < 200; a++) {
    const m = modeloNuevo();
    m.g.theta = 0.5; m.g.n = 200;
    for (let t = 0; t < 100; t++) {
      const d = 0.5 - Math.log(0.75 / 0.25);       // meta de 75 % de acierto
      const P = 1 / (1 + Math.exp(-(0.5 - d)));
      const { alarma } = registrar(m, { nodo: "M5", d, y: rng() < P ? 1 : 0 });
      if (alarma) falsas++;
      total++;
    }
  }
  assert.ok((100 * falsas) / total < 1.5, `falsas por 100: ${(100 * falsas) / total}`);
  // Caída de 1.5 logits: la alarma llega pronto.
  const retrasos = [];
  for (let a = 0; a < 200; a++) {
    const m = modeloNuevo();
    m.g.theta = 0.5; m.g.n = 200;
    const d = 0.5 - Math.log(3);
    for (let t = 0; t < 20; t++) registrar(m, { nodo: "M5", d, y: rng() < 0.75 ? 1 : 0 });
    m.cusum.S = 0;
    for (let t = 1; t <= 60; t++) {
      const P = 1 / (1 + Math.exp(-(0.5 - 1.5 - d)));
      if (registrar(m, { nodo: "M5", d, y: rng() < P ? 1 : 0 }).alarma) { retrasos.push(t); break; }
    }
  }
  retrasos.sort((x, y) => x - y);
  const mediana = retrasos[Math.floor(retrasos.length / 2)];
  tt.diagnostic(`falsas alarmas por 100 respuestas: ${((100 * falsas) / total).toFixed(2)}; retraso mediano ante una caída de 1.5 logit: ${mediana} respuestas (${retrasos.length} de 200 detectadas en 60)`);
  assert.ok(mediana <= 14, `mediana ${mediana}`);
});

test("máxima verosimilitud: con todo bien sube, con todo mal baja, y respeta los topes", () => {
  const items = [-1, -0.5, 0, 0.5, 1].map((d) => ({ d }));
  assert.ok(estimarMV(items.map((x) => ({ ...x, y: 1 }))).theta > 2);
  assert.ok(estimarMV(items.map((x) => ({ ...x, y: 0 }))).theta < -2);
  const mitad = estimarMV([{ d: 0, y: 1 }, { d: 0, y: 0 }, { d: 0, y: 1 }, { d: 0, y: 0 }]);
  assert.ok(Math.abs(mitad.theta) < 1e-6);
});

test("la frontera empieza abajo: un alumno rezagado empieza por lo básico y uno fuerte ya no", () => {
  const m = modeloNuevo();
  m.g.theta = -2;
  assert.ok(frontera(m, { estricto: false }).includes("M1"));
  m.g.theta = 3;
  const f = frontera(m, { estricto: false });
  assert.ok(!f.includes("M1"));
  for (const k of f) assert.ok(GRAFO[k].pre.every((p) => 1 / (1 + Math.exp(-(3 - dificultadSemilla(GRAFO[p].grado)))) >= 0.8));
});
