// practica.js: la práctica corta de todos los días sobre el modelo del alumno (nota 03, D7 y D8). Es lo que
// pone a trabajar al modelo después del diagnóstico:
//
// - Practica lo que sigue: los temas de la frontera (no dominados, con sus prerrequisitos dominados), con la
//   pregunta cuya probabilidad de acierto quede cerca de 70 %.
// - Lo que se olvida vuelve: cada tercera pregunta es un repaso del tema ya acertado que menos se recuerda
//   hoy (vida media por tema), si alguno bajó de 90 %.
// - Una racha mala no se vuelve etiqueta (nota 03, D8): si el detector de caídas (CUSUM) da alarma, siguen
//   tres preguntas de temas que ya domina (se perdona una falla). Si salen bien, es una confusión del tema: el tema conserva su baja,
//   el nivel global vuelve al de antes de la racha y lo que sigue llega con un ejemplo resuelto antes de cada
//   pregunta. Si no salen, es un cambio más amplio (olvido o un mal momento): el tema que falló pasa a
//   practicarse primero, se ofrece una pausa y el código para el docente lo lleva.
// - La pausa también se ofrece si la alarma llega al final de la sesión.
// - Ejemplo resuelto: después de un error se ve cómo se hace, y la siguiente pregunta de ese tema llega con
//   un ejemplo parecido ya resuelto.
//
// Sin etiquetas: el alumno ve qué sigue y cuándo repasar, nunca un puntaje ni un «tipo de alumno».

import { FUERA_DE_ESCALA, GRAFO, ancestros, deshacerCaida, dificultadSemilla, frontera, modeloNuevo, pDominio, probabilidad, recuerdo, registrar, vidaMedia, azar } from "./modelo.js";
import { GENERADORES as DEL_DIAGNOSTICO, esCorrecta } from "./diagnostico.js";
import { NUEVOS } from "./generadores_nuevos.js";
import { claveDeAlumno } from "./motor.js";

// Los generadores del diagnóstico (M1-M16, L1-L6) y los de los temas del 28-nov (M17-M20, E, I).
const GENERADORES = { ...DEL_DIAGNOSTICO, ...NUEVOS };

export const POR_SESION = 10;
/**
 * La comprobación tras una alarma: cuántas preguntas de lo que ya domina y cuántas fallas se perdonan. Medido
 * el 27-nov (600 sesiones por clase): con 2 y ninguna falla, «base» salía en 21 % de las comprobaciones de
 * alumnos estables y en 37 % de las de un tema confuso (falsos avisos al docente) y en 70 % de las caídas
 * amplias; con 3 y una falla, 9 %, 17 % y 50 %. La exactitud balanceada es la misma (66.5 %): se elige
 * mandar menos alumnos de vuelta a lo que ya dominan y menos avisos falsos al docente (nota 03, D8: 2 o 3).
 */
export const COMPROBACION = { preguntas: 3, fallasPermitidas: 1 };
const CON_GENERADOR = Object.keys(GENERADORES);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Dónde vive el modelo de un alumno en este teléfono (misma normalización que su perfil: «05» es «5»). */
export const claveModelo = (grupo, lista) => claveDeAlumno(grupo, lista).replace("aithena:perfil:", "aithena:modelo:");

/** El modelo que dejó un diagnóstico guardado. Los registros viejos, sin modelo, se reconstruyen del mapa. */
export function modeloDesdeDiagnostico(reg) {
  if (!reg) return modeloNuevo();
  if (reg.modelo?.g && reg.modelo?.nodos) {
    const m = modeloNuevo();
    m.g = { ...reg.modelo.g };
    for (const [k, v] of Object.entries(reg.modelo.nodos)) m.nodos[k] = { ...v };
    m.respuestas = reg.modelo.respuestas ?? 0;
    return m;
  }
  const m = modeloNuevo();
  m.g.theta = Number.isFinite(reg.theta) ? reg.theta : 0;
  for (const x of reg.mapa ?? []) {
    if (!GRAFO[x.nodo]) continue;
    const P = clamp(Number(x.P) || 0.5, 0.02, 0.98);
    const theta = clamp(Math.log(P / (1 - P)) - m.g.theta + dificultadSemilla(GRAFO[x.nodo].grado), -2, 2);
    m.nodos[x.nodo] = { theta, n: x.visto ? 1 : 0, aciertos: 0, errores: 0, ultimo: x.visto ? reg.fecha ?? null : null, ultimoAcierto: null };
  }
  return m;
}

/**
 * Un diagnóstico nuevo sobre un modelo que ya practicó: las habilidades salen del diagnóstico (es la
 * medida más reciente) y la historia de cada tema (aciertos, errores, última vez) se suma.
 */
export function fusionarDiagnostico(guardado, deDiagnostico) {
  if (!guardado) return deDiagnostico;
  const m = modeloNuevo();
  m.g = { theta: deDiagnostico.g.theta, n: (guardado.g?.n ?? 0) + deDiagnostico.g.n };
  m.respuestas = (guardado.respuestas ?? 0) + (deDiagnostico.respuestas ?? 0);
  const claves = new Set([...Object.keys(guardado.nodos ?? {}), ...Object.keys(deDiagnostico.nodos)]);
  for (const k of claves) {
    const a = guardado.nodos?.[k];
    const b = deDiagnostico.nodos[k];
    if (!b) { m.nodos[k] = { ...a }; continue; }
    if (!a) { m.nodos[k] = { ...b }; continue; }
    const ultimo = Math.max(a.ultimo ?? 0, b.ultimo ?? 0) || null;
    m.nodos[k] = {
      theta: b.theta, n: a.n + b.n, aciertos: a.aciertos + b.aciertos, errores: a.errores + b.errores,
      ultimo, ultimoAcierto: (b.ultimo ?? 0) >= (a.ultimo ?? 0) ? b.ultimoAcierto : a.ultimoAcierto,
    };
  }
  return m;
}

/**
 * Los temas que se practican hoy: la frontera con generador, primero los que se prefieran. Sin preferidos,
 * solo temas de la escala global (matemáticas y L1-L3): el CUSUM vigila ese eje. Español e integración entran
 * cuando se piden (la tarjeta «Practicar español» o un tema del mapa de conexiones).
 */
export function objetivosDe(m, preferidos = []) {
  const f = frontera(m, { estricto: false }).filter((k) => CON_GENERADOR.includes(k));
  const pref = preferidos.filter((k) => f.includes(k) || (FUERA_DE_ESCALA(k) && CON_GENERADOR.includes(k)));
  // Lo pedido marca el eje: si son temas de español o integración, se completa con otros del mismo eje (la
  // primera prueba en Chromium mezclaba una pregunta de matemáticas en «Practicar español», 28-nov).
  const delEje = pref.length > 0 && pref.every(FUERA_DE_ESCALA);
  const xs = [...pref, ...f.filter((k) => !pref.includes(k) && (delEje ? FUERA_DE_ESCALA(k) : !FUERA_DE_ESCALA(k)))].slice(0, 2);
  if (xs.length) return xs;
  // Todo lo medido está dominado: lo que sigue son los temas con menos dominio.
  return [...CON_GENERADOR].sort((a, b) => pDominio(m, a) - pDominio(m, b)).slice(0, 2);
}

/** Los dos temas de español o integración que siguen para este alumno (frontera fuera de la escala global). */
export function temasDeEspanol(m) {
  const f = frontera(m, { estricto: false }).filter((k) => CON_GENERADOR.includes(k) && FUERA_DE_ESCALA(k));
  return (f.length ? f : CON_GENERADOR.filter(FUERA_DE_ESCALA).sort((a, b) => pDominio(m, a) - pDominio(m, b))).slice(0, 2);
}

export function sesionNueva(m, { semilla = 1, preferidos = [], ahora = Date.now() } = {}) {
  // El detector de caídas busca cambios dentro de una sesión: lo que acumuló ayer no debe disparar una alarma
  // con la primera falla de hoy (el modelo guardado trae su CUSUM).
  m.cusum = { S: 0, n: 0, alarmas: m.cusum?.alarmas ?? 0, ancla: null };
  const objetivos = objetivosDe(m, preferidos);
  return {
    semilla: semilla >>> 0, inicio: ahora, objetivos, iniciales: [...objetivos],
    antes: Object.fromEntries(CON_GENERADOR.map((k) => [k, pDominio(m, k)])),
    respuestas: [], repasados: [], verif: null, modo: "normal", tema: [], base: [], alertas: [], cerrado: false,
  };
}

/** El tema ya acertado que menos se recuerda hoy, si bajó de 90 % (y no se practica ni se repasó hoy). */
export function repasoDe(m, s, ahora = Date.now()) {
  const xs = Object.entries(m.nodos)
    .filter(([k, nk]) => CON_GENERADOR.includes(k) && !s.objetivos.includes(k) && !s.repasados.includes(k) && nk.aciertos > 0 && nk.ultimo !== null)
    .map(([k, nk]) => [k, recuerdo(nk, ahora)])
    .filter(([, r]) => r < 0.9)
    .sort((a, b) => a[1] - b[1]);
  return xs[0]?.[0] ?? null;
}

/**
 * Dos temas que ya domina para comprobar tras una alarma: primero los prerrequisitos de lo que practicaba.
 * «Ya domina» se mide con el nivel de antes de la racha (el ancla): la racha misma ya bajó el nivel actual.
 */
function temasDeComprobacion(m, s, ancla) {
  const P = (k) => {
    if (!ancla) return pDominio(m, k);
    const t = ancla.nodos?.[k] ?? m.nodos[k]?.theta ?? 0;
    return 1 / (1 + Math.exp(-(ancla.g + t - dificultadSemilla(GRAFO[k].grado))));
  };
  const base = new Set(s.objetivos.flatMap((k) => ancestros(k)));
  const dominados = CON_GENERADOR.filter((k) => !s.objetivos.includes(k) && P(k) >= 0.8);
  const orden = [...dominados.filter((k) => base.has(k)), ...dominados.filter((k) => !base.has(k))];
  const n = COMPROBACION.preguntas;
  if (orden.length >= n) return orden.slice(0, n);
  const resto = CON_GENERADOR.filter((k) => !s.objetivos.includes(k) && !orden.includes(k)).sort((a, b) => P(b) - P(a));
  return [...orden, ...resto].slice(0, n);
}

function generar(s, k, clase, extra = 0) {
  const n = s.respuestas.length;
  const rng = azar((s.semilla + 7919 * (n + 1) + 104729 * extra) >>> 0);
  return { ...GENERADORES[k](rng), clase, numero: n + 1 };
}

/** La siguiente pregunta, o null si la práctica terminó. */
export function siguienteItem(s, m, ahora = Date.now()) {
  if (s.cerrado) return null;
  if (s.verif?.pendientes.length) return generar(s, s.verif.pendientes[0], "comprobacion");
  const n = s.respuestas.length;
  if (n >= POR_SESION) { s.cerrado = true; return null; }
  if (n % 3 === 2) {
    const k = repasoDe(m, s, ahora);
    if (k) return generar(s, k, "repaso");
  }
  // Los temas de hoy se intercalan: primero el que menos se ha practicado hoy y, a la par, el más cercano a
  // la meta de acierto. Elegir solo por cercanía a 70 % dejaba un tema con 9 de 10 preguntas y el otro sin
  // ninguna (recorrido del 27-nov).
  const tau = s.modo === "corto" ? 0.85 : 0.7;
  const usados = (k) => s.respuestas.filter((r) => r.nodo === k && r.clase === "practica").length;
  const k = [...s.objetivos].sort((a, b) => {
    const pa = probabilidad(m, a, dificultadSemilla(GRAFO[a].grado));
    const pb = probabilidad(m, b, dificultadSemilla(GRAFO[b].grado));
    return usados(a) - usados(b) || Math.abs(pa - tau) - Math.abs(pb - tau);
  })[0];
  const it = generar(s, k, "practica");
  // Ejemplo resuelto antes de la pregunta: en pasos cortos, o si la última de este tema no salió.
  const ultimaDelTema = [...s.respuestas].reverse().find((r) => r.nodo === k);
  if (s.modo === "corto" || ultimaDelTema?.y === 0) {
    const ej = generar(s, k, "ejemplo", 1);
    it.ejemplo = { enunciado: ej.enunciado, dibujo: ej.dibujoSolucion ?? ej.dibujo ?? null, solucion: ej.solucion };
  }
  return it;
}

/** La respuesta correcta en palabras, para mostrarla después de un error. */
export function respuestaCorrecta(it) {
  if (it.tipo === "opcion") return it.opciones[it.correcta];
  const v = it.correcta;
  const t = (v < 0 ? `−${Math.abs(v)}` : String(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return it.unidad ? `${t} ${it.unidad}` : t;
}

/**
 * Registra la respuesta en el modelo (sin propagar: ya no es el diagnóstico) y decide lo que sigue.
 * Devuelve { y, aviso, pausa, correcta, solucion }. `aviso`: "comprobar" (alarma: siguen tres de lo que ya
 * domina), "tema" (la comprobación salió: confusión del tema, ejemplos resueltos), "base" (la comprobación
 * falló: ese tema va primero y el docente lo sabe), "dominado" (un tema de hoy ya quedó; entra el siguiente)
 * o null. `pausa`: se ofrece una pausa.
 */
export function responderItem(s, m, it, valor, { ahora = Date.now(), segundos = null } = {}) {
  const y = esCorrecta(it, valor) ? 1 : 0;
  const { alarma, ancla } = registrar(m, { nodo: it.nodo, d: it.d, y, c: it.c, ahora });
  s.respuestas.push({ nodo: it.nodo, y, clase: it.clase, segundos });
  if (it.clase === "repaso") s.repasados.push(it.nodo);
  let aviso = null;
  let pausa = false;
  if (it.clase === "comprobacion" && s.verif) {
    s.verif.pendientes.shift();
    s.verif.resultados.push(y);
    if (!s.verif.pendientes.length) {
      // Después de la alarma, la meta de acierto sube a 85 % y cada pregunta llega con ejemplo (D8).
      s.modo = "corto";
      if (s.verif.resultados.filter((y) => !y).length <= COMPROBACION.fallasPermitidas) {
        // Lo básico está: es el tema. El tema conserva su baja; el nivel global no la absorbe.
        deshacerCaida(m, s.verif.ancla, { temas: false });
        s.tema.push(s.verif.de);
        aviso = "tema";
        pausa = s.respuestas.length >= 7;
      } else {
        const fallo = s.verif.nodos[s.verif.resultados.indexOf(0)];
        s.objetivos = [fallo, ...s.objetivos.filter((k) => k !== fallo)].slice(0, 2);
        s.base.push(fallo);
        s.alertas.push({ nodo: s.verif.de, base: fallo });
        aviso = "base";
        pausa = true;
      }
      s.verif = null;
    }
  } else if (alarma && !s.verif) {
    const nodos = temasDeComprobacion(m, s, ancla);
    s.verif = { nodos, pendientes: [...nodos], resultados: [], ancla, de: it.nodo };
    aviso = "comprobar";
  } else if (it.clase === "practica" && y && pDominio(m, it.nodo) >= 0.8) {
    const ultimas = s.respuestas.filter((r) => r.nodo === it.nodo).slice(-3);
    if (ultimas.length === 3 && ultimas.every((r) => r.y)) {
      const quedan = s.objetivos.filter((k) => k !== it.nodo);
      const nuevos = objetivosDe(m, quedan).filter((k) => k !== it.nodo);
      if (nuevos.length) { s.objetivos = nuevos; aviso = "dominado"; }
    }
  }
  return { y, aviso, pausa, correcta: respuestaCorrecta(it), solucion: y ? null : it.solucion ?? null };
}

/** Cuándo repasar un tema: el día en que su recuerdo baja a la mitad (una vida media). */
export function proximoRepaso(nk) {
  const h = vidaMedia(nk);
  return h < 1.5 ? "mañana" : `en ${Math.round(h)} días`;
}

/** Lo de hoy, para el alumno: por tema, cuántas salieron y cuándo repasar; y lo que sigue. */
export function resumenSesion(s, m) {
  const temas = [...new Set(s.respuestas.map((r) => r.nodo))].map((k) => {
    const rs = s.respuestas.filter((r) => r.nodo === k);
    const ahoraP = pDominio(m, k);
    return {
      nodo: k, nombre: GRAFO[k].nombre, bien: rs.filter((r) => r.y).length, total: rs.length,
      // «Ya te sale» pide también que hoy saliera al menos la mitad: con 1 de 4 el nivel puede seguir alto, y
      // decirle «ya te sale» contradice lo que acaba de vivir (recorrido del 27-nov).
      repaso: proximoRepaso(m.nodos[k]), subio: ahoraP - (s.antes[k] ?? ahoraP) > 0.05,
      domina: ahoraP >= 0.8 && 2 * rs.filter((r) => r.y).length >= rs.length,
    };
  });
  return { temas, siguiente: objetivosDe(m, s.objetivos), tema: s.tema, base: s.base, alertas: s.alertas };
}
