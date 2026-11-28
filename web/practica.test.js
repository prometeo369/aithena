import test from "node:test";
import assert from "node:assert/strict";
import { DIA, GRAFO, azar, deshacerCaida, dificultadSemilla, modeloNuevo, pDominio, registrar } from "./modelo.js";
import {
  COMPROBACION, POR_SESION, claveModelo, fusionarDiagnostico, modeloDesdeDiagnostico, objetivosDe, proximoRepaso,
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

test("confusión del tema: alarma, comprobación con lo que ya domina, ejemplo resuelto y el nivel global vuelve (D8)", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 3, ahora });
  const theta0 = m.g.theta;
  const avisos = [];
  let it;
  let tema = null;
  // Falla todo lo de práctica hasta la alarma; acierta la comprobación.
  for (let i = 0; i < 14 && (it = siguienteItem(s, m, ahora)); i++) {
    const r = responderItem(s, m, it, it.clase === "comprobacion" ? bien(it) : mal(it), { ahora });
    if (r.aviso) avisos.push([r.aviso, it.clase, it.nodo]);
    if (r.aviso === "comprobar") tema = it.nodo;
    if (r.aviso === "tema") break;
  }
  assert.ok(tema, `debía dar alarma; avisos: ${JSON.stringify(avisos)}`);
  const comp = s.respuestas.filter((r) => r.clase === "comprobacion");
  assert.equal(comp.length, COMPROBACION.preguntas);
  for (const r of comp) assert.ok(!s.iniciales.includes(r.nodo), "la comprobación no es de lo que se practicaba");
  assert.ok(avisos.some((a) => a[0] === "tema"));
  assert.deepEqual(s.tema, [tema]);
  assert.ok(m.g.theta >= theta0 - 1e-9, `el nivel global debía volver: ${m.g.theta} contra ${theta0}`);
  assert.ok(m.nodos[tema].theta < 0, "el tema conserva su baja");
  assert.equal(s.modo, "corto");
  assert.equal(s.alertas.length, 0);
  const sig = siguienteItem(s, m, ahora);
  if (sig?.clase === "practica") assert.ok(sig.ejemplo, "después de la alarma llega con ejemplo");
});

test("si la comprobación falla, esa base va primero, se ofrece pausa y queda la alerta para el docente (D8)", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 5, ahora });
  let it;
  let res = null;
  let fallado = null;
  for (let i = 0; i < 14 && (it = siguienteItem(s, m, ahora)); i++) {
    const r = responderItem(s, m, it, mal(it), { ahora });
    if (it.clase === "comprobacion" && !fallado) fallado = it.nodo;
    if (r.aviso === "base") { res = r; break; }
  }
  assert.equal(res?.aviso, "base");
  assert.equal(res.pausa, true);
  assert.equal(s.objetivos[0], fallado);
  assert.equal(s.alertas.length, 1);
  assert.equal(s.alertas[0].base, fallado);
  assert.ok(m.g.theta < 1, "sin comprobación aprobada la caída se queda");
  assert.deepEqual(resumenSesion(s, m).alertas, s.alertas);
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

// Simulación con tres clases de sesión: estable; un tema confuso (solo las preguntas de práctica son 1.5 logit
// más difíciles); y una caída amplia (todo, también la comprobación, 1.5 logit más difícil). Mide cuántas
// sesiones disparan la comprobación y qué decide: «tema» debería salir con el tema confuso y «base» con la
// caída amplia. En las de «tema», el nivel global no debería absorber la baja.
test("simulación: la comprobación separa un tema confuso de una caída amplia", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const correr = (clase, semilla) => {
    const rng = azar(semilla);
    const verdad = -1 + 2 * rng();
    const m = modeloCon(verdad, ahora);
    const s = sesionNueva(m, { semilla, ahora });
    const theta0 = m.g.theta;
    let it;
    const avisos = [];
    while ((it = siguienteItem(s, m, ahora))) {
      const caida = clase === "amplia" ? 1.5 : clase === "tema" && it.clase === "practica" ? 1.5 : 0;
      const p = it.c + (1 - it.c) * sigma(verdad - caida - it.d);
      const r = responderItem(s, m, it, rng() < p ? bien(it) : mal(it), { ahora });
      if (r.aviso) avisos.push(r.aviso);
    }
    return { comprobo: avisos.includes("comprobar"), tema: avisos.includes("tema"), base: avisos.includes("base"), baja: theta0 - m.g.theta };
  };
  const N = 300;
  const de = (clase, base) => Array.from({ length: N }, (_, i) => correr(clase, base + i));
  const est = de("estable", 1000);
  const tem = de("tema", 5000);
  const amp = de("amplia", 9000);
  const pct = (xs, f) => (100 * xs.filter(f).length) / xs.length;
  const entre = (xs, f) => { const c = xs.filter((x) => x.comprobo); return c.length ? (100 * c.filter(f).length) / c.length : 0; };
  const media = (xs) => xs.reduce((a, x) => a + x.baja, 0) / Math.max(1, xs.length);
  console.log(`[simulación práctica] comprobación: estables ${pct(est, (x) => x.comprobo).toFixed(1)} %, tema confuso ${pct(tem, (x) => x.comprobo).toFixed(1)} %, caída amplia ${pct(amp, (x) => x.comprobo).toFixed(1)} %. ` +
    `Decide «tema» en ${entre(tem, (x) => x.tema).toFixed(0)} % de las comprobaciones con tema confuso y en ${entre(amp, (x) => x.tema).toFixed(0)} % con caída amplia. ` +
    `Baja del nivel global con tema confuso: ${media(tem.filter((x) => x.tema)).toFixed(2)} logit si decidió «tema», ${media(tem.filter((x) => !x.comprobo)).toFixed(2)} sin comprobación.`);
  assert.ok(pct(tem, (x) => x.comprobo) > pct(est, (x) => x.comprobo));
  assert.ok(entre(tem, (x) => x.tema) > entre(amp, (x) => x.tema), "«tema» debe salir más con el tema confuso que con la caída amplia");
});

test("las soluciones de seis temas traen dibujo, sin valores rotos, y el ejemplo resuelto lo lleva", async () => {
  const { GENERADORES } = await import("./diagnostico.js");
  for (const k of ["M3", "M6", "M8", "M10", "M11", "M12"]) {
    for (let s = 1; s <= 200; s++) {
      const it = GENERADORES[k](azar(s * 53 + k.length));
      // Desde el 28-nov la solución puede ser una historia en cuadros (cuadros.js): un contenedor con sus dibujos.
      assert.ok(/^<(svg|div class="cuadros")/.test(it.dibujoSolucion ?? ""), `${k} sin dibujo`);
      assert.match(it.dibujoSolucion, /<svg/, `${k} historia sin dibujo`);
      assert.doesNotMatch(it.dibujoSolucion, /NaN|undefined|Infinity/, `${k} semilla ${s}`);
    }
  }
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  const s = sesionNueva(m, { semilla: 21, ahora, preferidos: ["M12"] });
  s.objetivos = ["M12"];
  const it = siguienteItem(s, m, ahora);
  responderItem(s, m, it, mal(it), { ahora });
  const sig = siguienteItem(s, m, ahora);
  assert.equal(sig.nodo, "M12");
  assert.match(sig.ejemplo.dibujo, /^<(svg|div class="cuadros")/);
  assert.match(sig.ejemplo.dibujo, /<svg/);
});

test("una sesión nueva arranca el detector de caídas en cero: lo de ayer no dispara alarma hoy", () => {
  const ahora = Date.UTC(2026, 10, 27);
  const m = modeloCon(1, ahora);
  m.cusum = { S: 4.9, n: 12, alarmas: 1, ancla: { g: 1.2, nodos: {} } };
  const s = sesionNueva(m, { semilla: 8, ahora });
  assert.deepEqual(m.cusum, { S: 0, n: 0, alarmas: 1, ancla: null });
  const it = siguienteItem(s, m, ahora);
  assert.notEqual(responderItem(s, m, it, mal(it), { ahora }).aviso, "comprobar");
});
