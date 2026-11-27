import test from "node:test";
import assert from "node:assert/strict";
import { DIA, GRAFO, azar, deshacerCaida, dificultadSemilla, modeloNuevo, pDominio, registrar } from "./modelo.js";
import {
  POR_SESION, claveModelo, fusionarDiagnostico, modeloDesdeDiagnostico, objetivosDe, proximoRepaso,
  repasoDe, respuestaCorrecta, responderItem, resumenSesion, sesionNueva, siguienteItem,
} from "./practica.js";

const bien = (it) => (it.tipo === "opcion" ? it.correcta : String(it.correcta));
const mal = (it) => (it.tipo === "opcion" ? (it.correcta + 1) % it.opciones.length : String(it.correcta + 1));
const sigma = (z) => 1 / (1 + Math.exp(-z));

/** Un modelo como el que deja un diagnóstico: 20 respuestas, nivel global `theta`. */
function modeloCon(theta, ahora) {
  const m = modeloNuevo();
  m.g.theta = theta;
  m.g.n = 20;
  for (const k of ["M1", "M2", "M3", "M4", "L1", "L2", "L3"]) {
    m.nodos[k] = { theta: 0, n: 2, aciertos: 2, errores: 0, ultimo: ahora, ultimoAcierto: true };
  }
  return m;
}

test("la clave del modelo normaliza grupo y lista como el perfil", () => {
  assert.equal(claveModelo(" 2b ", "05"), "aithena:modelo:2B:5");
  assert.equal(claveModelo("", ""), "aithena:modelo:SIN-GRUPO:0");
});

test("los objetivos salen de la frontera y prefieren lo que dijo el diagnóstico", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const xs = objetivosDe(m);
  assert.equal(xs.length, 2);
  for (const k of xs) assert.ok(pDominio(m, k) < 0.8, `${k} no debería estar dominado`);
  const pref = objetivosDe(m, ["M8"]);
  assert.equal(pref[0], "M8");
});

test("la práctica normal: diez preguntas de los objetivos, y acertar sube el dominio", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(0.5, ahora);
  const s = sesionNueva(m, { semilla: 42, ahora });
  const antes = Object.fromEntries(s.objetivos.map((k) => [k, pDominio(m, k)]));
  let it;
  let n = 0;
  while ((it = siguienteItem(s, m, ahora))) {
    assert.ok(it.solucion, "cada pregunta trae su solución");
    responderItem(s, m, it, bien(it), { ahora });
    n += 1;
  }
  assert.equal(n, POR_SESION);
  const practicados = Object.keys(antes).filter((k) => s.respuestas.some((r) => r.nodo === k));
  assert.ok(practicados.length >= 1);
  for (const k of practicados) assert.ok(pDominio(m, k) > antes[k], `${k} debía subir`);
  const r = resumenSesion(s, m);
  assert.ok(r.temas.every((t) => t.bien === t.total));
});

test("después de un error, la siguiente pregunta del tema llega con un ejemplo resuelto", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(0.5, ahora);
  const s = sesionNueva(m, { semilla: 7, ahora });
  const it = siguienteItem(s, m, ahora);
  const r = responderItem(s, m, it, mal(it), { ahora });
  assert.equal(r.y, 0);
  assert.equal(r.correcta, respuestaCorrecta(it));
  assert.ok(r.solucion && r.solucion.length > 20);
  // La siguiente del mismo tema (puede tocar otro objetivo antes).
  let sig;
  for (let i = 0; i < 4; i++) {
    sig = siguienteItem(s, m, ahora);
    if (sig.nodo === it.nodo) break;
    responderItem(s, m, sig, bien(sig), { ahora });
  }
  assert.equal(sig.nodo, it.nodo);
  assert.ok(sig.ejemplo?.solucion, "debía traer ejemplo resuelto");
  assert.notEqual(sig.ejemplo.enunciado, sig.enunciado);
});

test("un mal día: alarma, comprobación con lo que ya domina y el nivel vuelve al de antes de la racha", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 3, ahora });
  const theta0 = m.g.theta;
  const avisos = [];
  let it;
  // Falla todo lo de práctica hasta la alarma; acierta la comprobación.
  for (let i = 0; i < 14 && (it = siguienteItem(s, m, ahora)); i++) {
    const r = responderItem(s, m, it, it.clase === "comprobacion" ? bien(it) : mal(it), { ahora });
    if (r.aviso) avisos.push([r.aviso, it.clase, it.nodo]);
    if (r.aviso === "dia") break;
  }
  const comprobar = avisos.find((a) => a[0] === "comprobar");
  assert.ok(comprobar, `debía dar alarma; avisos: ${JSON.stringify(avisos)}`);
  const comp = s.respuestas.filter((r) => r.clase === "comprobacion");
  assert.equal(comp.length, 2);
  for (const r of comp) assert.ok(!s.iniciales.includes(r.nodo), "la comprobación no es de lo que se practicaba");
  assert.ok(avisos.some((a) => a[0] === "dia"));
  assert.ok(m.g.theta >= theta0 - 1e-9, `el nivel global debía volver: ${m.g.theta} contra ${theta0}`);
  assert.equal(s.modo, "corto");
  const sig = siguienteItem(s, m, ahora);
  if (sig?.clase === "practica") assert.ok(sig.ejemplo, "en pasos cortos llega con ejemplo");
});

test("si la comprobación falla, ese tema pasa a practicarse primero", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 5, ahora });
  let it;
  let aviso = null;
  let fallado = null;
  for (let i = 0; i < 14 && (it = siguienteItem(s, m, ahora)); i++) {
    const r = responderItem(s, m, it, mal(it), { ahora });
    if (it.clase === "comprobacion" && !fallado) fallado = it.nodo;
    if (r.aviso === "base") { aviso = r.aviso; break; }
  }
  assert.equal(aviso, "base");
  assert.equal(s.objetivos[0], fallado);
  assert.ok(m.g.theta < 1, "sin comprobación aprobada la caída se queda");
});

test("lo que se olvida vuelve como repaso en la tercera pregunta", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  m.nodos.M6 = { theta: 0.5, n: 4, aciertos: 2, errores: 1, ultimo: ahora - 10 * DIA, ultimoAcierto: true };
  const s = sesionNueva(m, { semilla: 11, ahora });
  assert.ok(!s.objetivos.includes("M6"));
  assert.equal(repasoDe(m, s, ahora), "M6");
  const its = [];
  for (let i = 0; i < 3; i++) {
    const it = siguienteItem(s, m, ahora);
    its.push(it);
    responderItem(s, m, it, bien(it), { ahora });
  }
  assert.equal(its[2].clase, "repaso");
  assert.equal(its[2].nodo, "M6");
  assert.equal(repasoDe(m, s, ahora), null, "no se repasa dos veces el mismo día");
});

test("sin nada olvidado, la tercera pregunta sigue siendo práctica", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 13, ahora });
  for (let i = 0; i < 3; i++) {
    const it = siguienteItem(s, m, ahora);
    if (i === 2) assert.equal(it.clase, "practica");
    responderItem(s, m, it, bien(it), { ahora });
  }
});

test("el próximo repaso es una vida media: más aciertos, más días", () => {
  assert.equal(proximoRepaso({ aciertos: 1, errores: 1 }), "mañana");
  assert.equal(proximoRepaso({ aciertos: 9, errores: 0 }), "en 8 días");
});

test("el modelo se reconstruye de un diagnóstico viejo con su mapa", () => {
  const reg = { fecha: 1, theta: 0.4, mapa: [{ nodo: "M8", P: 0.35, visto: true }, { nodo: "M2", P: 0.9, visto: true }] };
  const m = modeloDesdeDiagnostico(reg);
  assert.ok(Math.abs(pDominio(m, "M8") - 0.35) < 0.01);
  assert.ok(Math.abs(pDominio(m, "M2") - 0.9) < 0.01);
  const con = modeloDesdeDiagnostico({ ...reg, modelo: { g: { theta: 0.4, n: 20 }, nodos: { M8: { theta: -1, n: 2, aciertos: 0, errores: 2, ultimo: 1, ultimoAcierto: false } } } });
  assert.equal(con.nodos.M8.errores, 2);
  assert.equal(con.g.n, 20);
});

test("un diagnóstico nuevo toma sus habilidades y suma la historia de práctica", () => {
  const viejo = modeloNuevo();
  viejo.nodos.M8 = { theta: 1, n: 6, aciertos: 5, errores: 1, ultimo: 100, ultimoAcierto: true };
  viejo.nodos.M12 = { theta: 0.3, n: 3, aciertos: 2, errores: 1, ultimo: 90, ultimoAcierto: true };
  const nuevo = modeloNuevo();
  nuevo.g.theta = -0.2;
  nuevo.nodos.M8 = { theta: -0.5, n: 1, aciertos: 0, errores: 1, ultimo: 200, ultimoAcierto: false };
  const f = fusionarDiagnostico(viejo, nuevo);
  assert.equal(f.g.theta, -0.2);
  assert.equal(f.nodos.M8.theta, -0.5);
  assert.equal(f.nodos.M8.aciertos, 5);
  assert.equal(f.nodos.M8.errores, 2);
  assert.equal(f.nodos.M8.ultimo, 200);
  assert.equal(f.nodos.M8.ultimoAcierto, false);
  assert.deepEqual(f.nodos.M12, viejo.nodos.M12);
});

test("deshacerCaida nunca baja el nivel", () => {
  const m = modeloNuevo();
  m.g.theta = 0.5;
  m.nodos.M8 = { theta: 0.2, n: 1, aciertos: 1, errores: 0, ultimo: 1, ultimoAcierto: true };
  deshacerCaida(m, { g: 0.1, nodos: { M8: 0.9 } });
  assert.equal(m.g.theta, 0.5);
  assert.equal(m.nodos.M8.theta, 0.9);
});

test("el ancla de CUSUM guarda el nivel de antes de la racha", () => {
  const m = modeloNuevo();
  m.g.theta = 1;
  m.g.n = 20;
  const ahora = 1;
  let res;
  for (let i = 0; i < 12; i++) {
    res = registrar(m, { nodo: "M8", d: dificultadSemilla(6), y: 0, ahora });
    if (res.alarma) break;
  }
  assert.equal(res.alarma, true);
  assert.equal(res.ancla.g, 1);
  assert.equal(res.ancla.nodos.M8, 0);
  assert.equal(m.cusum.ancla, null);
});

// Simulación: alumnos con nivel estable y alumnos con un mal día (sus probabilidades bajan 1.5 logit en
// toda la sesión, pero lo que sabe no cambia). Mide cuántas sesiones disparan la comprobación y, en las de mal
// día con comprobación aprobada, que el nivel global no termine abajo del inicial.
test("simulación: comprobaciones en alumnos estables y con mal día", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const correr = (caida, semilla) => {
    const rng = azar(semilla);
    const verdad = -1 + 2 * rng();
    const m = modeloCon(verdad, ahora);
    const s = sesionNueva(m, { semilla, ahora });
    const theta0 = m.g.theta;
    let it;
    let comprobo = false;
    let dia = false;
    while ((it = siguienteItem(s, m, ahora))) {
      const malDia = it.clase === "comprobacion" ? 0 : caida;
      const p = it.c + (1 - it.c) * sigma(verdad - malDia - it.d);
      const r = responderItem(s, m, it, rng() < p ? bien(it) : mal(it), { ahora });
      if (r.aviso === "comprobar") comprobo = true;
      if (r.aviso === "dia") dia = true;
    }
    return { comprobo, dia, baja: theta0 - m.g.theta };
  };
  const estables = Array.from({ length: 300 }, (_, i) => correr(0, 1000 + i));
  const malos = Array.from({ length: 300 }, (_, i) => correr(1.5, 5000 + i));
  const fEst = estables.filter((x) => x.comprobo).length / estables.length;
  const fMal = malos.filter((x) => x.comprobo).length / malos.length;
  const conDia = malos.filter((x) => x.dia);
  const bajaDia = conDia.reduce((a, x) => a + x.baja, 0) / Math.max(1, conDia.length);
  const sinDia = malos.filter((x) => !x.dia);
  const bajaSin = sinDia.reduce((a, x) => a + x.baja, 0) / Math.max(1, sinDia.length);
  console.log(`[simulación práctica] comprobación en estables ${(100 * fEst).toFixed(1)} %, en mal día ${(100 * fMal).toFixed(1)} %; ` +
    `mal día con comprobación aprobada ${conDia.length}/300, baja media del nivel ${bajaDia.toFixed(2)} logit (sin ella ${bajaSin.toFixed(2)})`);
  assert.ok(fMal > fEst, "la comprobación debe dispararse más con mal día");
  assert.ok(bajaDia < bajaSin, "con la comprobación aprobada el nivel debe bajar menos");
});
