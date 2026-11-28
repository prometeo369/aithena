// El grafo de tres ejes, los generadores de los temas nuevos y el mapa de conexiones (28-nov).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EJE, FUERA_DE_ESCALA, GRAFO, azar, modeloNuevo, registrar } from "./modelo.js";
import { GENERADORES, esCorrecta } from "./diagnostico.js";
import { NUEVOS } from "./generadores_nuevos.js";
import { BANCO_LECTURA } from "./banco_lectura.js";
import { BANCO_PREPA } from "./banco_prepa.js";
import { NIVELES, estados, fibras, modeloDeEjemplo, nivelDe, posiciones, resumen, svgCerebro, vecindad } from "./cerebro.js";

test("el grafo: 60 temas en tres ejes, prerrequisitos que existen, sin ciclos, y cada tema con preguntas", () => {
  const ks = Object.keys(GRAFO);
  assert.equal(ks.length, 60);
  const ejes = { ma: 0, es: 0, int: 0 };
  for (const k of ks) ejes[EJE(k)] += 1;
  assert.deepEqual(ejes, { ma: 28, es: 12, int: 20 });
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
  // Ningún par de temas en el mismo lugar, un punto por tema en el dibujo y ninguna «neurona» en él.
  const pos = Object.values(posiciones()).map((p) => `${p.x},${p.y}`);
  assert.equal(new Set(pos).size, pos.length);
  const svg = svgCerebro(est);
  assert.equal((svg.match(/class="nodo /g) ?? []).length, 60);
  assert.ok(!/neurona/i.test(svg));
});

test("el mapa por niveles: tres bandas sin encimarse, cada tema dentro de la suya, y el resaltado de un tema", () => {
  const pos = posiciones();
  const { bandas } = pos;
  for (const k of Object.keys(GRAFO)) {
    const b = bandas[nivelDe(k)];
    assert.ok(pos[k].y > b.y0 && pos[k].y < b.y1, `${k} fuera de su banda`);
  }
  assert.ok(bandas.pri.y1 <= bandas.sec.y0 && bandas.sec.y1 <= bandas.pre.y0);
  assert.equal(NIVELES.length, 3);
  assert.equal(Object.keys(GRAFO).filter((k) => nivelDe(k) === "pre").length, 14);
  // Al tocar P7 se resaltan sus antecedentes (hasta M1) y se atenúa lo que no está en su ruta (E1).
  const { anc, desc } = vecindad("P7");
  assert.ok(anc.has("P1") && anc.has("M16") && anc.has("M1") && desc.size === 0);
  const svg = svgCerebro(estados(modeloNuevo()), { seleccion: "P7" });
  assert.match(svg, /class="nodo [a-z]+ luz-es atenuado" data-c="tema" data-cv="E1"/);
  assert.match(svg, /class="nodo [a-z]+ luz-ma antecede" data-c="tema" data-cv="M16"/);
  // El filtro acerca el dibujo a la banda: su viewBox empieza arriba de la banda de preparatoria.
  assert.match(svgCerebro(estados(modeloNuevo()), { nivel: "pre" }), new RegExp(`viewBox="0 ${bandas.pre.y0 - 44} `));
});

test("los temas nuevos (P, V, E11, E12): 4 reactivos cada uno, opciones distintas y la correcta en varias posiciones", () => {
  const nuevos = Object.keys(GRAFO).filter((k) => /^[PV]\d|^E1[12]$/.test(k));
  assert.equal(nuevos.length, 18);
  assert.deepEqual(Object.keys(BANCO_PREPA).sort(), nuevos.sort());
  const posicionesCorrecta = new Set();
  for (const k of nuevos) {
    assert.equal(BANCO_PREPA[k].length, 4, k);
    assert.ok(FUERA_DE_ESCALA(k), `${k} debe quedar fuera de la escala global`);
    for (const r of BANCO_PREPA[k]) {
      assert.equal(r.opciones.length, 4, k);
      assert.equal(new Set(r.opciones).size, 4, `${k}: opciones repetidas`);
      assert.ok(Number.isInteger(r.correcta) && r.correcta >= 0 && r.correcta < 4, k);
      assert.ok(r.texto && r.enunciado && r.solucion && r.grado === GRAFO[k].grado, k);
      assert.ok(!/neurona/i.test(JSON.stringify(r)), k);
      posicionesCorrecta.add(r.correcta);
    }
  }
  assert.equal(posicionesCorrecta.size, 4);
  // Lo que dice el texto como dato real (tarifa, tasa, CAT, inflación) va marcado como ejemplo.
  for (const k of ["V1", "V2", "V4", "V5"]) for (const r of BANCO_PREPA[k]) assert.match(r.texto, /hipotético|Supón|Un anuncio|Un noticiero/, k);
  for (const r of BANCO_PREPA.V8) assert.match(r.texto, /de ejemplo/);
  assert.equal(Object.values(BANCO_PREPA).reduce((s, x) => s + x.length, 0), 72);
});

test("los temas nuevos: la opción correcta es la cuenta, rehecha aquí", () => {
  const c = (k, i) => BANCO_PREPA[k][i].opciones[BANCO_PREPA[k][i].correcta];
  const mx = (n) => n.toLocaleString("en-US");
  assert.equal(c("P2", 0), `$${(130 - 70) / 2}`);
  const adultos = (2300 - 35 * 50) / (60 - 35);
  assert.equal(c("P2", 1), String(50 - adultos));
  assert.equal(c("P2", 2), String((145 - 5 * 20) / 5));
  assert.equal(c("P3", 0), `${10 * 10} m²`);
  assert.equal(c("P3", 2), `$${mx(90 * 4)}`);
  assert.equal(c("P4", 0), String(3 ** 4));
  assert.equal(c("P4", 2), mx(Math.round(10000 * 1.1 ** 2)));
  assert.equal(c("P5", 0), String(Math.round(Math.log2(6.4 / 0.1))));
  assert.equal(c("P5", 2), String(Math.log2(32)));
  assert.equal(c("P5", 3), `${Math.log2(8) * 5} años`);
  assert.equal(c("P6", 3), `${60 * 0.5} m`);
  assert.equal(c("P7", 0), `${(40 - 25) / 0.5} km/h`);
  assert.equal(c("V1", 0), `$${mx(Math.round(10000 * 1.05 ** 2))}`);
  assert.ok(c("V1", 1).includes(`$${mx(5000 + 5000 * 0.04 - 150)}`));
  assert.ok(Math.abs(1.06 ** 12 - 2) < 0.02);
  assert.ok(c("V2", 1).includes(mx(Math.round(10000 / 1.04 ** 2))));
  assert.equal(c("V2", 2), `${Math.round((23 - 20) / 20 * 100)} %`);
  assert.ok(c("V3", 2).includes(String(Math.round(70 * 60 * 24 * 365 / 1e6))));
  assert.equal(c("V3", 3), String(1000000 / 20 / 500));
  assert.ok(c("V4", 0).includes(`90 de ${100 * 0.9 + 9900 * 0.09}`) && Math.round(90 / 981 * 100) === 9);
  assert.ok(c("V4", 1).includes(`20 de ${20 + 1980 * 0.05}`));
  assert.ok(Math.round(99 / (99 + 999) * 100) === 9);
  assert.equal(c("V5", 1), String(Math.round(1 / (0.04 - 0.03))));
  assert.equal(c("V6", 0), `$${mx((24 - 10) * 299 * 0.5)}`);
  assert.ok(c("V6", 1).startsWith(`$${mx(40 * 100)}`));
  assert.equal(c("V7", 1), `$${mx(25 * 365)}`);
  assert.equal(c("V7", 2), `$${(3600 - 600) / 6}`);
  assert.equal(c("V8", 0), `${12590 - 12340} kWh`);
  assert.equal(c("V8", 1), `$${150 * 1 + 100 * 1.2 + 30 * 3.5}`);
  assert.equal(c("V8", 2), `${10 * 5 * 60 / 1000} kWh`);
  assert.ok(c("V8", 3).includes(String(Math.round(8 * 24 * 60 / 100) / 10)));
});

test("un tema de preparatoria no mueve la escala global ni enciende lo que no se contestó", () => {
  const m = modeloNuevo();
  for (let i = 0; i < 6; i++) registrar(m, { nodo: "P4", d: 2, y: 1 });
  assert.equal(m.g.theta, 0);
  assert.equal(m.g.n, 0);
  assert.notEqual(estados(m).P5, "conectado");
});
