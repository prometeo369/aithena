// modelo.js: el modelo del alumno, en el teléfono y sin datos previos. Diseño: research_notes/
// final_2026-11-26/03, decisiones D1 a D8.
//
// - Elo jerárquico: una habilidad global θ_g y una por nodo θ_k, con incertidumbre U(n) = 1/(1 + 0.05 n).
// - Olvido: vida media por nodo, h = 2^(√aciertos − √errores) días, acotada a [0.5, 60]; recuerdo 2^(−Δ/h).
// - Cambio de estado: CUSUM hacia abajo sobre los residuos; una alarma solo activa una verificación
//   (prerrequisitos ya dominados), nunca una etiqueta ni una emoción. Si la verificación sale bien, el nivel
//   global vuelve al de antes de la racha (`deshacerCaida`). Quien lo usa: practica.js; el diagnóstico
//   inicial no corre CUSUM.
// - Diagnóstico inicial: al cerrar, θ_g se reestima por máxima verosimilitud.
//
// Lo que este modelo no hace: medir cada habilidad por separado con 20 reactivos (el error es de unos 0.55
// logit en la escala global), ni decir por qué un alumno bajó.

export const DIA = 86400000;

/** El grafo mínimo de habilidades (nota 03, D3). `grado` fija la dificultad semilla: d = 0.5 (grado − 6). */
export const GRAFO = {
  M1: { nombre: "Valor posicional y comparar enteros", grado: 3, pre: [] },
  M2: { nombre: "Suma y resta con sentido", grado: 3, pre: ["M1"] },
  M3: { nombre: "Multiplicar y dividir como grupos iguales", grado: 4, pre: ["M2"] },
  M4: { nombre: "Recta numérica con enteros y decimales", grado: 4, pre: ["M1"] },
  M5: { nombre: "La fracción como número en la recta", grado: 5, pre: ["M3", "M4"] },
  M6: { nombre: "Equivalencia y comparación de fracciones", grado: 5, pre: ["M5"] },
  M7: { nombre: "Decimal y porcentaje como fracción", grado: 6, pre: ["M4", "M5"] },
  M8: { nombre: "Suma y resta de fracciones", grado: 6, pre: ["M6"] },
  M9: { nombre: "Multiplicación y división de fracciones", grado: 6, pre: ["M3", "M6"] },
  M10: { nombre: "Razón y tasa", grado: 6, pre: ["M3", "M6"] },
  M11: { nombre: "Proporcionalidad y porcentaje en contexto", grado: 7, pre: ["M7", "M10"] },
  M12: { nombre: "Números con signo", grado: 7, pre: ["M4"] },
  M13: { nombre: "El signo igual como equilibrio", grado: 6, pre: ["M2"] },
  M14: { nombre: "Expresiones con variable", grado: 7, pre: ["M3", "M13"] },
  M15: { nombre: "Ecuaciones de uno y dos pasos", grado: 8, pre: ["M12", "M13", "M14"] },
  M16: { nombre: "Relación lineal: tabla, gráfica y expresión", grado: 9, pre: ["M11", "M15"] },
  L1: { nombre: "Vocabulario de las matemáticas cotidianas", grado: 4, pre: [] },
  L2: { nombre: "Encontrar datos en un texto, una tabla o un ticket", grado: 4, pre: [] },
  L3: { nombre: "Saber qué se pregunta y qué dato sobra", grado: 5, pre: ["L1", "L2"] },
  L4: { nombre: "Leer gráficas y tablas", grado: 6, pre: ["L2"] },
  L5: { nombre: "Pasar del texto a un modelo (barra, recta, ecuación)", grado: 7, pre: ["L3"] },
  L6: { nombre: "Explicar por escrito en pocas frases", grado: 6, pre: ["L3"] },
  // 28-nov: el grafo crece a tres ejes. Matemáticas sigue con medida, datos y azar; Español entra con lo que
  // pide Lengua en secundaria y más falla en lectura; la integración son los temas donde leer y calcular son
  // la misma tarea (los L de arriba y los I de abajo).
  M17: { nombre: "Área y perímetro en figuras y planos", grado: 6, pre: ["M3", "M4"] },
  M18: { nombre: "Volumen y capacidad", grado: 7, pre: ["M17", "M10"] },
  M19: { nombre: "Media, mediana y moda", grado: 7, pre: ["M3", "M4", "L4"] },
  M20: { nombre: "Probabilidad simple como frecuencia", grado: 7, pre: ["M7", "M10", "L4"] },
  E1: { nombre: "Idea principal y propósito del texto", grado: 5, pre: [] },
  E2: { nombre: "Puntuación que cambia el sentido", grado: 6, pre: ["E1"] },
  E3: { nombre: "Conectores de causa, contraste y consecuencia", grado: 6, pre: ["E1"] },
  E4: { nombre: "Inferencia a partir de pistas del texto", grado: 7, pre: ["E1", "E3"] },
  E5: { nombre: "Hecho u opinión", grado: 6, pre: ["E1", "L2"] },
  E6: { nombre: "Quién dice qué: fuentes y voces citadas", grado: 7, pre: ["E2", "E5"] },
  E7: { nombre: "Precisión: datos en vez de vaguedades", grado: 7, pre: ["E5", "L3"] },
  E8: { nombre: "Resumir sin perder lo importante", grado: 7, pre: ["E1", "E3", "L6"] },
  E9: { nombre: "Argumento: tesis, razones y contraargumento", grado: 8, pre: ["E4", "E6"] },
  E10: { nombre: "Escribir para un lector: registro y propósito", grado: 8, pre: ["E2", "E8"] },
  I1: { nombre: "Argumentar con datos", grado: 9, pre: ["E7", "E9", "L4", "M11", "M19"] },
  I2: { nombre: "Detectar el error en un razonamiento de una IA", grado: 8, pre: ["E4", "E7", "L5", "M11"] },
  I3: { nombre: "Estimar antes de calcular y comprobar", grado: 7, pre: ["E5", "L3", "M7", "M17"] },
  I4: { nombre: "Gráficas que engañan: escala y eje cortado", grado: 8, pre: ["E5", "L4", "M11"] },
  I5: { nombre: "Riesgo y probabilidad en un aviso oficial", grado: 8, pre: ["E6", "L2", "M11", "M20"] },
  I6: { nombre: "Decidir con costos y una cláusula", grado: 9, pre: ["E3", "L5", "M11", "M15"] },
  // 28-nov, tarde: el grafo llega a preparatoria (P, grados 10 a 12) y a lo que casi nadie enseña y se usa toda la
  // vida (V, y dos de Español: falacias y sesgos). Reactivos en banco_prepa.js.
  E11: { nombre: "Falacias al argumentar", grado: 9, pre: ["E9"] },
  E12: { nombre: "Sesgos: confirmación, anclaje y superviviente", grado: 10, pre: ["E11", "E4"] },
  P1: { nombre: "Función lineal: la pendiente como tasa", grado: 10, pre: ["M16"] },
  P2: { nombre: "Sistemas de dos ecuaciones", grado: 10, pre: ["M15", "M16"] },
  P3: { nombre: "Función cuadrática: áreas y trayectorias", grado: 10, pre: ["M16", "M17"] },
  P4: { nombre: "Crecimiento exponencial: multiplicar, no sumar", grado: 10, pre: ["M11", "M16"] },
  P5: { nombre: "Logaritmo: cuántas veces se multiplica", grado: 11, pre: ["P4"] },
  P6: { nombre: "Trigonometría en el triángulo rectángulo", grado: 10, pre: ["M10", "M15", "M17"] },
  P7: { nombre: "Tasa de cambio: la idea de la derivada", grado: 12, pre: ["P1", "P3"] },
  P8: { nombre: "Correlación no es causalidad", grado: 10, pre: ["M19", "E4"] },
  V1: { nombre: "Interés compuesto y deuda de tarjeta (CAT)", grado: 10, pre: ["M11", "P4"] },
  V2: { nombre: "Inflación y poder de compra", grado: 10, pre: ["M11"] },
  V3: { nombre: "Estimar órdenes de magnitud", grado: 9, pre: ["I3", "M3"] },
  V4: { nombre: "Falsos positivos y tasa base", grado: 11, pre: ["M20", "M11"] },
  V5: { nombre: "Riesgo relativo contra riesgo absoluto", grado: 10, pre: ["I5"] },
  V6: { nombre: "La letra chica de un contrato", grado: 10, pre: ["I6", "E6"] },
  V7: { nombre: "Presupuesto personal", grado: 9, pre: ["M11", "L4"] },
  V8: { nombre: "Leer un recibo de luz", grado: 9, pre: ["L2", "M11"] },
};
/** Eje de cada tema: «ma» (matemáticas), «es» (español) o «int» (donde leer y calcular son la misma tarea). */
export const EJE = (k) => (k[0] === "M" || k[0] === "P" ? "ma" : k[0] === "E" ? "es" : "int");
/**
 * Temas fuera de la escala global: español, integración y la lectura que el diagnóstico no mide (L4-L6). La
 * habilidad global θ_g se calibra con matemáticas; si un acierto de español la moviera, un alumno fuerte en
 * matemáticas vería español «dominado» sin haberlo contestado y el CUSUM mezclaría caídas de dos ejes
 * (Gemini Neon XHigh, 28-nov). Su respuesta mueve solo su propio θ_k, y su probabilidad no usa θ_g.
 */
// P y V también quedan fuera (28-nov, tarde): el diagnóstico no los mide, así que no calibran θ_g ni entran al
// CUSUM, y un alumno fuerte en secundaria no ve preparatoria encendida sin haberla contestado.
export const FUERA_DE_ESCALA = (k) => /^[EIPV]\d/.test(k) || k === "L4" || k === "L5" || k === "L6";

export const dificultadSemilla = (grado) => 0.5 * (grado - 6);
const sigma = (z) => 1 / (1 + Math.exp(-z));
export const U = (n) => 1 / (1 + 0.05 * n);
const GAMMA = 0.5;
/**
 * Parámetros del CUSUM hacia abajo: deriva k, umbral h y mínimo de respuestas. Barrido del 27-nov (5 semillas,
 * 4,000 respuestas estables y 400 caídas de 1.5 logit cada una): con h = 5, 0.86 falsas alarmas por 100
 * respuestas y 91 % de las caídas detectadas en 60 respuestas (53 % en 10); con h = 4, 1.49 y 94 %.
 */
export const CUSUM = { k: 0.5, h: 5, nMin: 6 };

export function modeloNuevo() {
  return { version: 1, g: { theta: 0, n: 0 }, nodos: {}, cusum: { S: 0, n: 0, alarmas: 0, ancla: null }, respuestas: 0 };
}

function nodo(m, k) {
  m.nodos[k] ??= { theta: 0, n: 0, aciertos: 0, errores: 0, ultimo: null, ultimoAcierto: null };
  return m.nodos[k];
}

/** P de acertar: c + (1 − c) σ(θ_g + θ_k − d). c = 1/opciones en opción múltiple, 0 en respuesta abierta. */
export function probabilidad(m, k, d, c = 0) {
  const t = m.nodos[k]?.theta ?? 0;
  const g = FUERA_DE_ESCALA(k) ? 0 : m.g.theta;
  return c + (1 - c) * sigma(g + t - d);
}

/** Descendientes de un nodo (los que lo tienen como prerrequisito, directo o no). */
export function descendientes(k) {
  const out = new Set();
  const pila = [k];
  while (pila.length) {
    const x = pila.pop();
    for (const [h, v] of Object.entries(GRAFO)) if (v.pre.includes(x) && !out.has(h)) { out.add(h); pila.push(h); }
  }
  return [...out];
}
export function ancestros(k) {
  const out = new Set();
  const pila = [...(GRAFO[k]?.pre ?? [])];
  while (pila.length) {
    const x = pila.pop();
    if (out.has(x)) continue;
    out.add(x);
    pila.push(...(GRAFO[x]?.pre ?? []));
  }
  return [...out];
}

/**
 * Registra una respuesta. y = 1 acierto, 0 error. Con `propagar` (diagnóstico), un acierto sube a los
 * ancestros y un error baja a los descendientes con medio paso (espacios de conocimiento, nota 03 D6).
 */
export function registrar(m, { nodo: k, d, y, c = 0, ahora = Date.now(), propagar = false }) {
  const nk = nodo(m, k);
  if (nk.ultimo !== null && ahora - nk.ultimo > 14 * DIA) nk.n = Math.min(nk.n, 5);   // regla de los 14 días
  const antesG = m.g.theta;
  const antesK = nk.theta;
  const P = probabilidad(m, k, d, c);
  const e = y - P;
  const fuera = FUERA_DE_ESCALA(k);
  if (!fuera) {
    m.g.theta += U(m.g.n) * e;
    m.g.n += 1;
  }
  nk.theta += GAMMA * U(nk.n) * e;
  nk.n += 1;
  if (y) nk.aciertos += 1; else nk.errores += 1;
  nk.ultimo = ahora;
  nk.ultimoAcierto = y === 1;
  if (propagar) {
    // Medio paso a ancestros (acierto) o descendientes (error), acotado a ±2 logit: sin tope, la suma de
    // muchos pasos inflaba las raíces y hundía las hojas (auditoría de Carbon F-10). Solo guía la elección
    // del siguiente reactivo; el mapa final se recalcula con los residuos de cada tema (diagnostico.js).
    const otros = y ? ancestros(k) : descendientes(k);
    for (const o of otros) {
      const no = nodo(m, o);
      no.theta = Math.max(-2, Math.min(2, no.theta + 0.5 * U(no.n) * e));
    }
  }
  m.respuestas += 1;
  // CUSUM hacia abajo (D8): r recortado a [−3, 3]; alarma si S > h con al menos nMin respuestas (CUSUM). No corre en
  // el diagnóstico inicial: ahí todavía no hay un nivel calibrado contra el cual medir caídas (F-14).
  if (propagar || fuera) return { P, alarma: false };
  // Durante una racha, el residuo se mide contra el nivel de antes de la racha (el ancla), no contra el de
  // Elo: Elo baja con cada error y se come la caída, y así S se quedaba cerca de 2 aun con 12 errores
  // seguidos (medido el 27-nov en practica.test.js). Un CUSUM vigila contra una base fija.
  const a = m.cusum.ancla;
  const Pref = a ? c + (1 - c) * sigma(a.g + (a.nodos[k] ?? antesK) - d) : P;
  const r = Math.max(-3, Math.min(3, (y - Pref) / Math.sqrt(Math.max(1e-6, Pref * (1 - Pref)))));
  const previo = m.cusum.S;
  m.cusum.S = Math.max(0, previo - r - CUSUM.k);
  m.cusum.n += 1;
  // El ancla guarda el nivel de antes de que empezara la racha: si la comprobación dice que lo básico está
  // (confusión del tema, nota 03 D8), `deshacerCaida` regresa ahí el nivel global.
  if (m.cusum.S > 0) {
    if (previo === 0 || !m.cusum.ancla) m.cusum.ancla = { g: antesG, nodos: {} };
    if (!(k in m.cusum.ancla.nodos)) m.cusum.ancla.nodos[k] = antesK;
  } else {
    m.cusum.ancla = null;
  }
  let alarma = false;
  let ancla = null;
  if (m.cusum.S > CUSUM.h && m.cusum.n >= CUSUM.nMin) {
    alarma = true;
    ancla = m.cusum.ancla;
    m.cusum.alarmas += 1;
    m.cusum.S = 0;
    m.cusum.n = 0;
    m.cusum.ancla = null;
  }
  return { P, alarma, ancla };
}

/**
 * Regresa al ancla lo que bajó durante la racha, nunca más abajo de donde está ahora. Con `temas: false`
 * solo el nivel global: es lo que hace la práctica cuando la comprobación sale bien (nota 03, D8: es una
 * confusión del tema, así que el tema conserva su baja y el nivel global no la absorbe). Los conteos de
 * aciertos y errores se quedan: son lo que pasó.
 */
export function deshacerCaida(m, ancla, { temas = true } = {}) {
  if (!ancla) return false;
  m.g.theta = Math.max(m.g.theta, ancla.g);
  if (temas) {
    for (const [k, t] of Object.entries(ancla.nodos ?? {})) {
      if (m.nodos[k]) m.nodos[k].theta = Math.max(m.nodos[k].theta, t);
    }
  }
  return true;
}

/** Vida media en días (D7). */
export function vidaMedia(nk) {
  const h = 2 ** (Math.sqrt(nk.aciertos) - Math.sqrt(nk.errores));
  return Math.max(0.5, Math.min(60, h));
}
/** Probabilidad de recordar hoy. */
export function recuerdo(nk, ahora = Date.now()) {
  if (nk?.ultimo === null || nk?.ultimo === undefined) return 0;
  return 2 ** (-((ahora - nk.ultimo) / DIA) / vidaMedia(nk));
}

/** Probabilidad de dominio del nodo con una dificultad de referencia (la semilla del nodo). */
export function pDominio(m, k) {
  return probabilidad(m, k, dificultadSemilla(GRAFO[k].grado));
}
/**
 * Dominado: P ≥ 0.80, al menos 5 respuestas, la última correcta y, con `ahora`, que todavía se recuerde
 * (recuerdo ≥ 0.5): un tema olvidado vuelve a la frontera (auditoría de Carbon F-13). En el diagnóstico
 * basta P ≥ 0.80.
 */
// `ahora` por omisión es el reloj: con null el olvido quedaba apagado en cualquier llamada que no lo pasara
// (auditoría de Carbon R-06). Las pruebas pasan su propia marca de tiempo.
export function dominado(m, k, { estricto = true, ahora = Date.now() } = {}) {
  const nk = m.nodos[k];
  if (pDominio(m, k) < 0.8) return false;
  if (!estricto) return true;
  if (!nk || nk.n < 5 || nk.ultimoAcierto !== true) return false;
  return ahora === null || recuerdo(nk, ahora) >= 0.5;
}
/** Nodos de la frontera: no dominados con todos sus prerrequisitos dominados, los menos profundos primero. */
export function frontera(m, opciones = {}) {
  const prof = (k) => (GRAFO[k].pre.length ? 1 + Math.max(...GRAFO[k].pre.map(prof)) : 0);
  return Object.keys(GRAFO)
    .filter((k) => !dominado(m, k, opciones) && GRAFO[k].pre.every((p) => dominado(m, p, opciones)))
    .sort((a, b) => prof(a) - prof(b) || GRAFO[a].grado - GRAFO[b].grado);
}

/**
 * Estimación MAP de θ_g con las respuestas del diagnóstico (D6): previa N(0, sdPrevia²) y hasta 12 pasos de
 * Newton sobre P = c + (1 − c) σ(θ − d), cada paso acotado a ±1.5 y θ a [−4, 4]. Devuelve { theta, se }.
 */
export function estimarMV(respuestas, inicio = 0, { sdPrevia = 2 } = {}) {
  // Con una previa normal N(0, sdPrevia²) (estimación MAP): con todo bien o todo mal ya no se va a los
  // topes ni deja vacío el mapa (auditoría de Carbon F-12). Paso acotado a ±1.5.
  const prec = 1 / (sdPrevia * sdPrevia);
  let t = inicio;
  for (let paso = 0; paso < 12; paso++) {
    let g = -t * prec;
    let h = prec;
    for (const { d, y, c = 0 } of respuestas) {
      const s = sigma(t - d);
      const P = c + (1 - c) * s;
      const dP = (1 - c) * s * (1 - s);
      g += ((y - P) / (P * (1 - P))) * dP;
      h += (dP * dP) / (P * (1 - P));
    }
    t = Math.max(-4, Math.min(4, t + Math.max(-1.5, Math.min(1.5, g / h))));
  }
  let info = prec;
  for (const { d, c = 0 } of respuestas) {
    const s = sigma(t - d);
    const P = c + (1 - c) * s;
    const dP = (1 - c) * s * (1 - s);
    info += (dP * dP) / (P * (1 - P));
  }
  return { theta: t, se: info > 0 ? 1 / Math.sqrt(info) : Infinity };
}

/** Recorre una semilla aleatoria reproducible (mulberry32) para las simulaciones de las pruebas. */
export function azar(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
