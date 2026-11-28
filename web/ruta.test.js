// Pruebas de la ruta del día (ruta.js) y de la semana de práctica (racha.js). node --test web/ruta.test.js
import test from "node:test";
import assert from "node:assert/strict";

import { CUSUM, DIA, EJE, FUERA_DE_ESCALA, GRAFO, modeloNuevo } from "./modelo.js";
import { objetivosDe, respuestaCorrecta, responderItem, sesionNueva, siguienteItem } from "./practica.js";
import { diaLocal, diasDePracticas, marcarDia, semana, textoSemana, claveRacha, htmlSemana } from "./racha.js";
import { dominioPorEje, ejeDeHoy, planDeHoy, terminoDesde, textoEje } from "./ruta.js";

// Miércoles 25 de noviembre de 2026, 10:00 locales.
const MIE = new Date(2026, 10, 25, 10, 0, 0).getTime();
const dia = (d) => diaLocal(new Date(2026, 10, d, 12).getTime());

test("la ventana son los últimos 7 días, de hace 6 días a hoy", () => {
  const s = semana([], MIE);
  assert.deepEqual(s.dias.map((d) => d.letra), ["J", "V", "S", "D", "L", "M", "M"]);
  assert.equal(s.dias[0].fecha, "2026-11-19");
  assert.equal(s.dias[6].fecha, "2026-11-25");
  assert.equal(s.dias.findIndex((d) => d.hoy), 6);
});

test("faltar un día no borra nada: lunes y miércoles cuentan 2 de 7", () => {
  const s = semana([dia(23), dia(25)], MIE);
  assert.equal(s.cuenta, 2);
  assert.equal(s.hoyHecho, true);
  assert.equal(semana([dia(23)], MIE).cuenta, 1, "sin práctica el martes, el lunes sigue contando");
});

test("el lunes no hay reinicio a 0: lo del fin de semana sigue contando", () => {
  const LUN = new Date(2026, 10, 30, 9).getTime();
  assert.equal(semana([dia(28), dia(29)], LUN).cuenta, 2);
  // Lo de hace más de 6 días sale de la ventana; lo demás se queda.
  assert.equal(semana([dia(23), dia(24), dia(25), dia(29)], LUN).cuenta, 3);
});

test("las frases no castigan: nada de «perdiste», «racha» ni lo que faltó", () => {
  const frases = [0, 1, 2, 7].flatMap((cuenta) => [true, false].map((hoyHecho) => textoSemana({ cuenta, hoyHecho })));
  for (const f of frases) assert.doesNotMatch(f, /perd|racha|falt|rompi|sin práctica|0 de 7|!/i, f);
  assert.equal(textoSemana({ cuenta: 1, hoyHecho: true }), "Practicaste 1 día de los últimos 7, hoy incluido.");
  assert.equal(textoSemana({ cuenta: 4, hoyHecho: false }), "Practicaste 4 días de los últimos 7.");
});

test("marcar el día no duplica y guarda la ruta del día", () => {
  let r = marcarDia(null, MIE);
  r = marcarDia(r, MIE + 3600000, { ruta: true });
  assert.deepEqual(r.dias, ["2026-11-25"]);
  assert.equal(r.ruta, "2026-11-25");
});

test("la semana es de cada alumno: «05» es «5» y otro grupo no cuenta", () => {
  const practicas = [
    { fecha: MIE, grupo: "3B", lista: "5" },
    { fecha: MIE - DIA, grupo: "3b", lista: "05" },
    { fecha: MIE - 2 * DIA, grupo: "3A", lista: "5" },
  ];
  assert.deepEqual(diasDePracticas(practicas, "3B", "05").sort(), ["2026-11-24", "2026-11-25"]);
  assert.equal(claveRacha("3b", "05"), "aithena:racha:3B:5");
  assert.equal(terminoDesde(practicas, { grupo: "3B", lista: "5" }, MIE), true);
  assert.equal(terminoDesde(practicas, { grupo: "3A", lista: "5" }, MIE - DIA), false);
});

test("la semana en HTML: siete marcas, sin color de error y con texto para lector de pantalla", () => {
  const h = htmlSemana({ dias: [dia(23)] }, MIE);
  assert.equal((h.match(/class="dia/g) ?? []).length, 7);
  assert.match(h, /aria-label="Tus últimos 7 días: jueves sin práctica, .*lunes con práctica, martes sin práctica, hoy sin práctica"/);
  assert.doesNotMatch(h, /error/);
});

/** Una sesión completa de la ruta, contestando bien: cuántas preguntas alimentan el CUSUM (escala global). */
function correr(m, preferidos) {
  const s = sesionNueva(m, { semilla: 7, preferidos, ahora: MIE });
  let global = 0, total = 0;
  for (let it = siguienteItem(s, m, MIE); it && total < 30; it = siguienteItem(s, m, MIE)) {
    total += 1;
    if (!FUERA_DE_ESCALA(it.nodo)) global += 1;
    responderItem(s, m, it, it.tipo === "opcion" ? it.correcta : respuestaCorrecta(it), { ahora: MIE });
  }
  return { s, global, total };
}

test("el día de matemáticas: dos temas de la escala global y el CUSUM puede avisar", () => {
  const m = modeloNuevo();
  const plan = planDeHoy(m, MIE);
  assert.equal(plan.eje, "ma");
  assert.equal(EJE(plan.temas[0]), "ma", `primero matemáticas: ${plan.temas[0]}`);
  assert.ok(plan.temas.every((k) => !FUERA_DE_ESCALA(k)), plan.temas.join());
  assert.deepEqual(objetivosDe(m, plan.preferidos), plan.temas);
  const { global, total } = correr(m, plan.preferidos);
  assert.equal(total, 10);
  assert.ok(global >= CUSUM.nMin, `${global} preguntas de la escala global; el CUSUM pide ${CUSUM.nMin}`);
});

test("el día de español: dos temas de español o integración", () => {
  const m = modeloNuevo();
  const plan = planDeHoy(m, MIE, { eje: "es" });
  assert.ok(plan.temas.length >= 1 && plan.temas.every(FUERA_DE_ESCALA), plan.temas.join());
  assert.deepEqual(objetivosDe(m, plan.preferidos), plan.temas);
  assert.equal(correr(m, plan.preferidos).total, 10);
});

test("los ejes se alternan: la ruta siguiente toca el otro", () => {
  assert.equal(ejeDeHoy(null), "ma");
  assert.equal(ejeDeHoy({ eje: "ma" }), "es");
  assert.equal(ejeDeHoy({ eje: "es" }), "ma");
  assert.equal(marcarDia(null, MIE, { ruta: true, eje: "es" }).eje, "es");
});

test("la ruta incluye el repaso del tema que se está olvidando", () => {
  const m = modeloNuevo();
  // M1 acertado hace 20 días: su recuerdo bajó de 90 % y no es tema de hoy.
  m.nodos.M1 = { theta: 2, n: 6, aciertos: 5, errores: 1, ultimo: MIE - 20 * DIA, ultimoAcierto: true };
  const plan = planDeHoy(m, MIE);
  assert.equal(plan.repaso, "M1");
  assert.ok(!plan.preferidos.includes("M1"));
  const recien = modeloNuevo();
  recien.nodos.M1 = { theta: 2, n: 6, aciertos: 5, errores: 1, ultimo: MIE - 60000, ultimoAcierto: true };
  assert.equal(planDeHoy(recien, MIE).repaso, null, "lo recién practicado no se repasa");
});

test("el dominio por eje cubre los 42 temas y habla de lo que ya tiene", () => {
  const m = modeloNuevo();
  m.nodos.M1 = { theta: 3, n: 8, aciertos: 8, errores: 0, ultimo: MIE - 60000, ultimoAcierto: true };
  m.nodos.M2 = { theta: -1, n: 2, aciertos: 1, errores: 1, ultimo: MIE - 60000, ultimoAcierto: false };
  const d = dominioPorEje(m);
  assert.equal(d.reduce((a, x) => a + x.temas.length, 0), Object.keys(GRAFO).length);
  const ma = d.find((x) => x.eje === "ma");
  assert.equal(ma.temas.find((t) => t.k === "M1").estado, "dominado");
  assert.equal(ma.temas.find((t) => t.k === "M2").estado, "camino");
  assert.equal(textoEje(ma), "1 tema dominado, 1 en camino");
  assert.equal(textoEje({ dominados: 0, camino: 0 }), "por empezar");
  // Dominado no se apaga por olvido: 90 días después sigue dominado (vuelve como repaso, no como pérdida).
  m.nodos.M1.ultimo = MIE - 90 * DIA;
  assert.equal(dominioPorEje(m).find((x) => x.eje === "ma").temas.find((t) => t.k === "M1").estado, "dominado");
});
