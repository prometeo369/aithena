// tlacuache_figuras.js: la parte pura del tutor de curiosidad (el Tlacuache). La usan el teléfono
// (web/tlacuache.js) y el servidor (servidor/tutor.mjs), así que no toca el DOM ni la red.
//
// - Claude nunca manda SVG ni HTML: manda una especificación acotada de figura (recta, función, barras o
//   geometría) que validarFigura revisa y svgFigura dibuja con números calculados aquí. Todo texto sale escapado.
// - validarTutor revisa la respuesta completa en los dos lados: si la figura no pasa, la respuesta se rechaza.
// - Los usos por día se cuentan por alumno (código de grupo y número de lista) con el día de la Ciudad de México.
// - CHISPAS: tres explicaciones escritas de antemano, con su figura, para cuando no hay red o no hay clave.
//   Las cuentas están comprobadas en web/tlacuache.test.js.

export const NOMBRE = "Tlacuatzin";
export const USOS_POR_DIA = 3;
export const MAX_PREGUNTA = 240;
export const MIN_PREGUNTA = 8;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const fin = (x) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 1e12;
const texto = (s, max) => typeof s === "string" && s.trim().length > 0 && s.trim().length <= max;
const textoOVacio = (s, max) => typeof s === "string" && s.trim().length <= max;
const ENLACE = /https?:\/\/|www\.|mailto:|wa\.me\/|t\.me\/|bit\.ly\/|\b[a-z0-9-]+\.(?:com|mx|net|org|io|gg|ly)\b/i;

/** El día del calendario en la Ciudad de México (AAAA-MM-DD): el límite se reinicia a medianoche de México. */
export function diaDeMexico(ahora = Date.now()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ahora));
}

/** La clave del alumno para el límite: grupo en mayúsculas y número de lista; sin ellos, null. */
export function claveAlumno(grupo, lista) {
  const g = String(grupo ?? "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 16);
  const l = String(lista ?? "").trim().replace(/\D/g, "").slice(0, 3);
  return g && l ? `${g}:${l}` : null;
}

/**
 * Límite diario en memoria (servidor local y cada instancia de la función de Netlify). admitir() cuenta el uso
 * antes de llamar a Claude, para que diez clics seguidos no pasen todos; devolver() lo regresa si la llamada falla.
 */
export function crearLimiteDiario({ porDia = USOS_POR_DIA, reloj = () => Date.now() } = {}) {
  const usos = new Map();
  const llave = (clave) => `${diaDeMexico(reloj())}|${clave}`;
  return {
    admitir(clave) {
      const k = llave(clave);
      const n = usos.get(k) ?? 0;
      if (n >= porDia) return false;
      usos.set(k, n + 1);
      return true;
    },
    devolver(clave) {
      const k = llave(clave);
      const n = usos.get(k) ?? 0;
      if (n > 0) usos.set(k, n - 1);
    },
    restantes(clave) {
      return Math.max(0, porDia - (usos.get(llave(clave)) ?? 0));
    },
  };
}

// ---------------------------------------------------------------------------
// Figuras: especificación acotada
// ---------------------------------------------------------------------------

export const TIPOS_FIGURA = ["recta", "funcion", "barras", "geometria", "ninguna"];
const ETQ = 28;

/** Revisa una figura. Devuelve { ok: true, figura } (normalizada) o { ok: false, motivo }. */
export function validarFigura(f) {
  const no = (motivo) => ({ ok: false, motivo });
  if (!f || typeof f !== "object" || !TIPOS_FIGURA.includes(f.tipo)) return no("tipo");
  if (f.tipo === "ninguna") return { ok: true, figura: { tipo: "ninguna" } };
  const titulo = typeof f.titulo === "string" ? f.titulo.trim().slice(0, 70) : "";
  if (f.tipo === "recta") {
    if (!fin(f.min) || !fin(f.max) || !(f.min < f.max)) return no("recta_rango");
    if (!Array.isArray(f.puntos) || f.puntos.length < 1 || f.puntos.length > 7) return no("recta_puntos");
    for (const p of f.puntos) {
      if (!fin(p?.valor) || p.valor < f.min || p.valor > f.max || !textoOVacio(p?.etiqueta, ETQ)) return no("recta_punto");
    }
    return { ok: true, figura: { tipo: "recta", titulo, min: f.min, max: f.max, puntos: f.puntos.map((p) => ({ valor: p.valor, etiqueta: p.etiqueta.trim() })) } };
  }
  if (f.tipo === "funcion") {
    if (!Array.isArray(f.puntos) || f.puntos.length < 2 || f.puntos.length > 41) return no("funcion_puntos");
    for (const p of f.puntos) if (!fin(p?.x) || !fin(p?.y)) return no("funcion_punto");
    if (!textoOVacio(f.eje_x, ETQ) || !textoOVacio(f.eje_y, ETQ)) return no("funcion_ejes");
    const puntos = f.puntos.map((p) => ({ x: p.x, y: p.y })).sort((a, b) => a.x - b.x);
    if (puntos[0].x === puntos[puntos.length - 1].x) return no("funcion_rango");
    return { ok: true, figura: { tipo: "funcion", titulo, eje_x: f.eje_x.trim(), eje_y: f.eje_y.trim(), puntos } };
  }
  if (f.tipo === "barras") {
    if (!Array.isArray(f.barras) || f.barras.length < 1 || f.barras.length > 8) return no("barras_n");
    for (const b of f.barras) if (!fin(b?.valor) || b.valor < 0 || !texto(b?.etiqueta, ETQ)) return no("barras_barra");
    if (!f.barras.some((b) => b.valor > 0)) return no("barras_ceros");
    if (!textoOVacio(f.unidad, 20)) return no("barras_unidad");
    return { ok: true, figura: { tipo: "barras", titulo, unidad: f.unidad.trim(), barras: f.barras.map((b) => ({ etiqueta: b.etiqueta.trim(), valor: b.valor })) } };
  }
  // geometria: puntos con coordenadas de 0 a 10, segmentos entre puntos y círculos con centro en un punto.
  if (!Array.isArray(f.puntos) || f.puntos.length < 2 || f.puntos.length > 10) return no("geo_puntos");
  const ids = new Set();
  for (const p of f.puntos) {
    if (!texto(p?.id, 3) || ids.has(p.id.trim()) || !fin(p?.x) || !fin(p?.y) || p.x < 0 || p.x > 10 || p.y < 0 || p.y > 10) return no("geo_punto");
    ids.add(p.id.trim());
  }
  const segmentos = Array.isArray(f.segmentos) ? f.segmentos : [];
  const circulos = Array.isArray(f.circulos) ? f.circulos : [];
  if (segmentos.length > 15 || circulos.length > 3) return no("geo_demasiados");
  for (const s of segmentos) if (!ids.has(String(s?.de ?? "").trim()) || !ids.has(String(s?.a ?? "").trim()) || !textoOVacio(s?.etiqueta, ETQ)) return no("geo_segmento");
  for (const c of circulos) if (!ids.has(String(c?.centro ?? "").trim()) || !fin(c?.radio) || c.radio <= 0 || c.radio > 10 || !textoOVacio(c?.etiqueta, ETQ)) return no("geo_circulo");
  if (!escalaCoherente(f.puntos, segmentos)) return no("geo_escala");
  return {
    ok: true,
    figura: {
      tipo: "geometria",
      titulo,
      puntos: f.puntos.map((p) => ({ id: p.id.trim(), x: p.x, y: p.y })),
      segmentos: segmentos.map((s) => ({ de: String(s.de).trim(), a: String(s.a).trim(), etiqueta: s.etiqueta.trim() })),
      circulos: circulos.map((c) => ({ centro: String(c.centro).trim(), radio: c.radio, etiqueta: c.etiqueta.trim() })),
    },
  };
}

/** El primer número de una etiqueta («210 m» -> 210, «21 000 km» -> 21000), o null. */
export function numeroDeEtiqueta(s) {
  // Una fracción («1/2») o un ángulo («60°») no es una longitud: no entra en la comprobación de escala.
  if (/[\/°^]|[a-zA-Z]\d/.test(String(s ?? ""))) return null;
  const m = String(s ?? "").replace(/(\d)[\s,](?=\d{3}(?!\d))/g, "$1").match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

/**
 * Las medidas escritas en los segmentos deben corresponder al dibujo: dentro de cada pieza conectada, largo
 * dibujado ÷ número de la etiqueta es el mismo (6 % de tolerancia). Así un «5» que en el dibujo mide 4.24 se
 * rechaza (prueba real del 28-nov, pregunta del GPS), y dos triángulos separados pueden ir a escalas distintas.
 */
export function escalaCoherente(puntos, segmentos) {
  const pt = Object.fromEntries(puntos.map((p) => [String(p.id).trim(), p]));
  const padre = Object.fromEntries(Object.keys(pt).map((k) => [k, k]));
  const raizDe = (k) => (padre[k] === k ? k : (padre[k] = raizDe(padre[k])));
  for (const sg of segmentos) padre[raizDe(String(sg.de).trim())] = raizDe(String(sg.a).trim());
  const escalas = {};
  for (const sg of segmentos) {
    const n = numeroDeEtiqueta(sg.etiqueta);
    if (!n) continue;
    const a = pt[String(sg.de).trim()], b = pt[String(sg.a).trim()];
    const largo = Math.hypot(a.x - b.x, a.y - b.y);
    if (largo === 0) return false;
    (escalas[raizDe(String(sg.de).trim())] ??= []).push(largo / n);
  }
  return Object.values(escalas).every((xs) => xs.every((x) => Math.abs(x / xs[0] - 1) <= 0.06));
}

/** Un número corto para una etiqueta: 12,500 / 0.25 / 4.4 × 10^11. */
export function numeroCorto(v) {
  if (!Number.isFinite(v)) return "";
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e7 || a < 0.001)) {
    const e = Math.floor(Math.log10(a));
    return `${(v / 10 ** e).toLocaleString("es-MX", { maximumFractionDigits: 1 })} × 10^${e}`;
  }
  return v.toLocaleString("es-MX", { maximumFractionDigits: a < 1 ? 3 : 2 });
}

const AN = 320;
const AL = 210;
const r1 = (x) => Math.round(x * 10) / 10;

/** Dibuja una figura ya validada como SVG. Devuelve "" si no hay figura. */
/**
 * Dibuja una figura ya validada como SVG. Devuelve "" si no hay figura. hasta (0 a 1): qué parte de la figura se
 * ve, para armarla paso a paso en una lección pausada; las escalas salen de la figura completa, así que lo ya
 * dibujado no se mueve al agregar lo siguiente.
 */
export function svgFigura(fig, { etiqueta = "Figura", hasta = 1 } = {}) {
  const v = validarFigura(fig);
  if (!v.ok || v.figura.tipo === "ninguna") return "";
  const f = v.figura;
  const partes = [];
  const cuantos = (n, minimo = 1) => Math.min(n, Math.max(minimo, Math.ceil(n * Math.min(1, Math.max(0, hasta)) - 1e-9)));
  const t = (x, y, s, clase = "tl-fig-texto", ancla = "middle") => partes.push(`<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}">${esc(s)}</text>`);
  if (f.tipo === "recta") {
    const x0 = 24, x1 = AN - 24, y = 120;
    const X = (val) => x0 + ((val - f.min) / (f.max - f.min)) * (x1 - x0);
    partes.push(`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="tl-fig-eje"/>`);
    for (const val of [f.min, f.max]) {
      partes.push(`<line x1="${r1(X(val))}" y1="${y - 6}" x2="${r1(X(val))}" y2="${y + 6}" class="tl-fig-eje"/>`);
      t(X(val), y + 22, numeroCorto(val));
    }
    f.puntos.slice(0, cuantos(f.puntos.length)).sort((a, b) => a.valor - b.valor).forEach((p, i) => {
      const x = X(p.valor);
      const alto = i % 2 === 0 ? 30 : 58;
      partes.push(`<line x1="${r1(x)}" y1="${y}" x2="${r1(x)}" y2="${y - alto + 8}" class="tl-fig-guia"/>`);
      partes.push(`<circle cx="${r1(x)}" cy="${y}" r="5" class="tl-fig-punto"/>`);
      t(x, y - alto, p.etiqueta || numeroCorto(p.valor));
    });
  } else if (f.tipo === "funcion" || f.tipo === "barras") {
    const izq = 46, der = AN - 12, arriba = 16, abajo = AL - 40;
    partes.push(`<line x1="${izq}" y1="${abajo}" x2="${der}" y2="${abajo}" class="tl-fig-eje"/>`, `<line x1="${izq}" y1="${arriba}" x2="${izq}" y2="${abajo}" class="tl-fig-eje"/>`);
    if (f.tipo === "funcion") {
      const xs = f.puntos.map((p) => p.x), ys = f.puntos.map((p) => p.y);
      const xmin = Math.min(...xs), xmax = Math.max(...xs);
      const ymin = Math.min(0, ...ys), ymax0 = Math.max(...ys);
      const ymax = ymax0 === ymin ? ymin + 1 : ymax0;
      const X = (x) => izq + ((x - xmin) / (xmax - xmin)) * (der - izq);
      const Y = (y) => abajo - ((y - ymin) / (ymax - ymin)) * (abajo - arriba);
      const vis = f.puntos.slice(0, cuantos(f.puntos.length, 2));
      partes.push(`<polyline points="${vis.map((p) => `${r1(X(p.x))},${r1(Y(p.y))}`).join(" ")}" class="tl-fig-linea"/>`);
      if (f.puntos.length <= 15) for (const p of vis) partes.push(`<circle cx="${r1(X(p.x))}" cy="${r1(Y(p.y))}" r="3" class="tl-fig-punto"/>`);
      t(izq, abajo + 16, numeroCorto(xmin));
      t(der, abajo + 16, numeroCorto(xmax), "tl-fig-texto", "end");
      t(izq - 5, abajo + 4, numeroCorto(ymin), "tl-fig-texto", "end");
      t(izq - 5, arriba + 8, numeroCorto(ymax), "tl-fig-texto", "end");
      if (f.eje_x) t((izq + der) / 2, AL - 6, f.eje_x, "tl-fig-texto tl-fig-eje-nombre");
      if (f.eje_y) t(izq + 6, arriba - 4, f.eje_y, "tl-fig-texto tl-fig-eje-nombre", "start");
    } else {
      const max = Math.max(...f.barras.map((b) => b.valor));
      const n = f.barras.length;
      const paso = (der - izq) / n;
      const ancho = Math.min(44, paso * 0.62);
      f.barras.slice(0, cuantos(n)).forEach((b, i) => {
        const h = (b.valor / max) * (abajo - arriba - 14);
        const x = izq + paso * i + (paso - ancho) / 2;
        partes.push(`<rect x="${r1(x)}" y="${r1(abajo - h)}" width="${r1(ancho)}" height="${r1(h)}" rx="3" class="tl-fig-barra"/>`);
        t(x + ancho / 2, abajo - h - 5, numeroCorto(b.valor));
        const cabe = Math.max(4, Math.floor(paso / 6.2));
        t(x + ancho / 2, abajo + 15, b.etiqueta.length > cabe ? `${b.etiqueta.slice(0, cabe - 1)}.` : b.etiqueta);
      });
      if (f.unidad) t(izq + 6, arriba - 4, f.unidad, "tl-fig-texto tl-fig-eje-nombre", "start");
    }
  } else {
    // Geometría: escala uniforme (los ángulos y las proporciones no se deforman).
    const xs = f.puntos.map((p) => p.x), ys = f.puntos.map((p) => p.y);
    let xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    for (const c of f.circulos) {
      const p = f.puntos.find((q) => q.id === c.centro);
      xmin = Math.min(xmin, p.x - c.radio); xmax = Math.max(xmax, p.x + c.radio);
      ymin = Math.min(ymin, p.y - c.radio); ymax = Math.max(ymax, p.y + c.radio);
    }
    // 55 px de margen a cada lado: las etiquetas de los lados verticales caben (la de 140 m se cortaba).
    const s = Math.min((AN - 110) / Math.max(xmax - xmin, 0.5), (AL - 50) / Math.max(ymax - ymin, 0.5));
    const ox = (AN - (xmax - xmin) * s) / 2, oy = (AL - (ymax - ymin) * s) / 2;
    const X = (x) => ox + (x - xmin) * s;
    const Y = (y) => AL - (oy + (y - ymin) * s);
    const pt = Object.fromEntries(f.puntos.map((p) => [p.id, p]));
    // Paso a paso: primero los círculos y los segmentos en su orden; se ven los puntos que ya usa algo visible.
    const nVis = cuantos(f.circulos.length + f.segmentos.length || 1);
    const circVis = f.circulos.slice(0, nVis);
    const segVis = f.segmentos.slice(0, Math.max(0, nVis - f.circulos.length));
    const usados = new Set([...circVis.map((c) => c.centro), ...segVis.flatMap((sg) => [sg.de, sg.a])]);
    const ptsVis = hasta >= 1 || !(f.circulos.length + f.segmentos.length) ? f.puntos : f.puntos.filter((p) => usados.has(p.id));
    for (const c of circVis) {
      const p = pt[c.centro];
      partes.push(`<circle cx="${r1(X(p.x))}" cy="${r1(Y(p.y))}" r="${r1(c.radio * s)}" class="tl-fig-circulo"/>`);
      if (c.etiqueta) t(X(p.x), Y(p.y) - c.radio * s - 6, c.etiqueta);
    }
    // El centro de cada pieza conectada (en pantalla): las etiquetas van hacia afuera de su propia pieza, no
    // del dibujo entero (con dos triángulos separados, las del chico caían sobre su hipotenusa).
    const padre = Object.fromEntries(f.puntos.map((p) => [p.id, p.id]));
    const raizDe = (k) => (padre[k] === k ? k : (padre[k] = raizDe(padre[k])));
    for (const sg of f.segmentos) padre[raizDe(sg.de)] = raizDe(sg.a);
    const centro = {};
    for (const p of f.puntos) {
      const c = (centro[raizDe(p.id)] ??= { x: 0, y: 0, n: 0 });
      c.x += X(p.x); c.y += Y(p.y); c.n += 1;
    }
    const centroDe = (id) => { const c = centro[raizDe(id)]; return { x: c.x / c.n, y: c.y / c.n }; };
    const ancla = (nx) => (nx > 0.35 ? "start" : nx < -0.35 ? "end" : "middle");
    for (const sg of segVis) {
      const a = pt[sg.de], b = pt[sg.a];
      const ax = X(a.x), ay = Y(a.y), bx = X(b.x), by = Y(b.y);
      partes.push(`<line x1="${r1(ax)}" y1="${r1(ay)}" x2="${r1(bx)}" y2="${r1(by)}" class="tl-fig-linea"/>`);
      if (sg.etiqueta) {
        // La etiqueta va del lado de afuera del segmento, sobre la perpendicular que se aleja del centro.
        const mx = (ax + bx) / 2, my = (ay + by) / 2, l = Math.hypot(bx - ax, by - ay) || 1;
        let nx = -(by - ay) / l, ny = (bx - ax) / l;
        const c = centroDe(sg.de);
        if (nx * (mx - c.x) + ny * (my - c.y) < 0) { nx = -nx; ny = -ny; }
        t(mx + nx * 8, my + ny * 8 + (ny > 0.35 ? 10 : ny < -0.35 ? -2 : 4), sg.etiqueta, "tl-fig-texto", ancla(nx));
      }
    }
    for (const p of ptsVis) {
      const px = X(p.x), py = Y(p.y), c = centroDe(p.id);
      partes.push(`<circle cx="${r1(px)}" cy="${r1(py)}" r="3.5" class="tl-fig-punto"/>`);
      const dx = px - c.x, dy = py - c.y, d = Math.hypot(dx, dy) || 1;
      t(px + (dx / d) * 11, py + (dy / d) * 11 + 4, p.id, "tl-fig-texto tl-fig-id", ancla(dx / d));
    }
  }
  const titulo = f.titulo ? esc(f.titulo) : esc(etiqueta);
  return `<svg class="tl-figura" viewBox="0 0 ${AN} ${AL}" role="img" aria-label="${titulo}">${partes.join("")}</svg>`;
}

// ---------------------------------------------------------------------------
// La respuesta completa del tutor
// ---------------------------------------------------------------------------

export const TIPOS_PREGUNTA = ["curiosa", "tarea", "personal", "fuera"];

// Línea de la Vida (CONASAMA, Secretaría de Salud): 800 911 2000, gratuita, las 24 horas; 911 para una
// emergencia. Comprobado en búsqueda web el 28-nov (sopitas.com, chilango.com, paho.org).
export const PERSONAL = {
  titulo: "Gracias por contarlo",
  pasos: [
    "Lo que cuentas es importante y merece que lo hables con un adulto de confianza: alguien de tu familia o tu docente.",
    "Si te sientes muy mal o en peligro, puedes llamar gratis a la Línea de la Vida, 800 911 2000, a cualquier hora. En una emergencia, al 911.",
    "Y aquí, cuando quieras, pregúntame algo que te dé curiosidad.",
  ],
};
export const FUERA = {
  titulo: "Mejor otra pregunta",
  pasos: ["Con eso no te puedo ayudar aquí. Pregúntame algo que quieras entender: de números, de textos, de cómo funciona algo."],
};

/**
 * Revisa la respuesta del tutor (del servidor o de Claude). temas: los ids que el alumno mandó (domina o está
 * aprendiendo); una conexión a otro tema se quita, no rechaza. Devuelve { ok, respuesta } o { ok: false, motivo }.
 */
export function validarTutor(d, { temas = [] } = {}) {
  const no = (motivo) => ({ ok: false, motivo });
  if (!d || typeof d !== "object") return no("forma");
  if (!TIPOS_PREGUNTA.includes(d.tipo_de_pregunta)) return no("tipo_de_pregunta");
  if (!texto(d.titulo, 90)) return no("titulo");
  if (!Array.isArray(d.pasos) || d.pasos.length < 1 || d.pasos.length > 4 || !d.pasos.every((p) => texto(p, 420))) return no("pasos");
  const personal = d.tipo_de_pregunta === "personal" || d.tipo_de_pregunta === "fuera";
  if (!personal) {
    if (!texto(d.idea, 260)) return no("idea");
    if (!texto(d.pregunta_para_pensar, 260) || !d.pregunta_para_pensar.trim().endsWith("?")) return no("pregunta_para_pensar");
  }
  const todo = [d.titulo, d.idea, ...d.pasos, d.pie, d.pregunta_para_pensar, d.conexion?.texto, JSON.stringify(d.figura ?? null)].filter((x) => typeof x === "string").join(" ");
  if (ENLACE.test(todo)) return no("enlace");
  const fig = validarFigura(personal ? { tipo: "ninguna" } : d.figura);
  if (!fig.ok) return no(`figura_${fig.motivo}`);
  const tema = typeof d.conexion?.tema === "string" && temas.includes(d.conexion.tema) ? d.conexion.tema : null;
  const conexion = tema && texto(d.conexion.texto, 260) ? { tema, texto: d.conexion.texto.trim() } : null;
  // Personal y fuera llevan un texto fijo revisado, no el del modelo (lectura de Gemini Neon XHigh, 28-nov).
  const fijo = d.tipo_de_pregunta === "personal" ? PERSONAL : d.tipo_de_pregunta === "fuera" ? FUERA : null;
  return {
    ok: true,
    respuesta: {
      tipo_de_pregunta: d.tipo_de_pregunta,
      titulo: fijo ? fijo.titulo : d.titulo.trim(),
      idea: personal ? "" : d.idea.trim(),
      pasos: fijo ? fijo.pasos : d.pasos.map((p) => p.trim()),
      figura: fig.figura,
      pie: personal || typeof d.pie !== "string" ? "" : d.pie.trim().slice(0, 180),
      conexion: personal ? null : conexion,
      pregunta_para_pensar: personal ? "" : d.pregunta_para_pensar.trim(),
    },
  };
}

// ---------------------------------------------------------------------------
// Preguntas sugeridas y chispas sin conexión
// ---------------------------------------------------------------------------

/** Preguntas para empezar. `desde`: temas del mapa que la hacen alcanzable; se ofrecen primero las del alumno. */
export const SUGERENCIAS = [
  { pregunta: "¿Por qué doblar una hoja 42 veces la llevaría hasta la Luna?", desde: ["M3", "M10", "M16"] },
  { pregunta: "¿Cuántas fracciones caben entre 0 y 1?", desde: ["M5", "M6", "M4"] },
  { pregunta: "¿Cómo se mide algo muy alto con un palo y su sombra?", desde: ["M10", "M11", "M17"] },
  { pregunta: "¿Por qué el interés de una deuda crece cada vez más rápido?", desde: ["M7", "M11", "I6"] },
  { pregunta: "¿Cómo saben cuántos peces hay en una laguna sin contarlos todos?", desde: ["M10", "M20", "M19"] },
  { pregunta: "¿Por qué una gráfica con el eje cortado puede engañar?", desde: ["L4", "I4", "M19"] },
  { pregunta: "¿Por qué un rumor llega a toda la escuela en un solo día?", desde: ["M16", "E6", "M3"] },
  { pregunta: "En un salón de 30, ¿por qué es probable que dos cumplan años el mismo día?", desde: ["M20", "M7", "I5"] },
  { pregunta: "¿Existen números más grandes que el infinito?", desde: ["M1", "M4", "M12"] },
];

/** Hasta `n` sugerencias, primero las que salen de lo que el alumno domina o está aprendiendo. */
export function sugerenciasPara(temas = [], n = 4) {
  const puntos = (s) => s.desde.filter((k) => temas.includes(k)).length;
  return [...SUGERENCIAS].map((s, i) => ({ s, i })).sort((a, b) => puntos(b.s) - puntos(a.s) || a.i - b.i).slice(0, n).map((x) => x.s.pregunta);
}

// Cuentas de las chispas (comprobadas en las pruebas): una hoja de 0.1 mm doblada 42 veces mide
// 0.1 × 2^42 mm = 439,804.65 km, más que la distancia media a la Luna (unos 384,400 km); un palo de 1 m con
// sombra de 1.5 m y una sombra de 210 m dan 210 ÷ 1.5 = 140 m.
export const CHISPAS = [
  {
    id: "hoja",
    pregunta: "¿Por qué doblar una hoja 42 veces la llevaría hasta la Luna?",
    respuesta: {
      tipo_de_pregunta: "curiosa",
      titulo: "Duplicar 42 veces: el crecimiento que se sale de la gráfica",
      idea: "Cuando algo se duplica una y otra vez, al principio casi no se nota y de pronto es enorme.",
      pasos: [
        "Una hoja de cuaderno mide cerca de 0.1 mm de grueso. Al doblarla una vez, tienes 2 capas: 0.2 mm.",
        "Cada doblez duplica las capas: 2, 4, 8, 16... Después de 10 dobleces hay 2 × 2 × ... × 2 = 1,024 capas, unos 10 cm de alto.",
        "Con 42 dobleces serían 2^42, más de 4 billones de capas: 0.1 mm × 2^42 da unos 440,000 km. La Luna está, en promedio, a unos 384,400 km.",
        "En la vida real no se puede doblar tantas veces (el papel no alcanza), pero la cuenta muestra algo real: multiplicar por 2 muchas veces crece mucho más rápido que sumar 2.",
      ],
      figura: {
        tipo: "funcion",
        titulo: "Grosor de la hoja según el número de dobleces",
        eje_x: "dobleces",
        eje_y: "grosor (mm)",
        puntos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((x) => ({ x, y: Math.round(0.1 * 2 ** x * 10) / 10 })),
      },
      pie: "De 0 a 10 dobleces: casi plano al principio, luego se dispara. Así se ve el crecimiento exponencial.",
      conexion: { tema: "M3", texto: "Cada doblez es «2 grupos de lo que ya tenías»: multiplicar, no sumar." },
      pregunta_para_pensar: "Si en lugar de doblar le sumaras una hoja cada vez, ¿cuántas hojas necesitarías para llegar a 10 cm?",
    },
  },
  {
    id: "fracciones",
    pregunta: "¿Cuántas fracciones caben entre 0 y 1?",
    respuesta: {
      tipo_de_pregunta: "curiosa",
      titulo: "Entre dos fracciones siempre cabe otra",
      idea: "No importa qué tan cerca estén dos fracciones: siempre puedes meter otra en medio.",
      pasos: [
        "Toma 0 y 1. A la mitad está 1/2.",
        "Entre 0 y 1/2, a la mitad, está 1/4. Entre 0 y 1/4 está 1/8. Puedes seguir partiendo a la mitad sin que se acabe.",
        "Una forma de encontrar una fracción entre dos: súmalas y divide entre 2. Entre 1/4 y 1/2: (1/4 + 1/2) ÷ 2 = 3/8.",
        "Por eso entre 0 y 1 hay infinitas fracciones. A esto los matemáticos le dicen que las fracciones son «densas»: no dejan huecos de ningún tamaño fijo.",
      ],
      figura: {
        tipo: "recta",
        titulo: "Fracciones partiendo a la mitad entre 0 y 1",
        min: 0,
        max: 1,
        // En el orden en que aparecen en los pasos: 1/2, luego 1/4 y 1/8, al final 3/8.
        puntos: [
          { valor: 0.5, etiqueta: "1/2" },
          { valor: 0.25, etiqueta: "1/4" },
          { valor: 0.125, etiqueta: "1/8" },
          { valor: 0.375, etiqueta: "3/8" },
        ],
      },
      pie: "Cada punto nuevo cae a la mitad de dos que ya estaban.",
      conexion: { tema: "M5", texto: "Cada fracción es un punto con su propio lugar, y entre dos puntos siempre queda espacio." },
      pregunta_para_pensar: "¿Qué fracción queda exactamente a la mitad entre 3/8 y 1/2?",
    },
  },
  {
    id: "sombra",
    pregunta: "¿Cómo se mide algo muy alto con un palo y su sombra?",
    respuesta: {
      tipo_de_pregunta: "curiosa",
      titulo: "Medir una pirámide con un palo",
      idea: "A la misma hora, el Sol hace sombras proporcionales: si sabes la de un palo, sabes la de cualquier cosa.",
      pasos: [
        "Clava un palo de 1 m derecho en el suelo. Supón que a esa hora su sombra mide 1.5 m.",
        "Los rayos del Sol llegan con la misma inclinación al palo y a la pirámide, así que se forman dos triángulos con la misma forma: uno chico y uno grande.",
        "En triángulos con la misma forma, la razón entre altura y sombra es igual: 1 ÷ 1.5. Si la sombra de la pirámide, medida desde su centro, es de 210 m, su altura es 210 ÷ 1.5 = 140 m.",
        "Una historia antigua cuenta que así midió Tales de Mileto una pirámide de Egipto. Es la idea de semejanza, que verás en geometría.",
      ],
      figura: {
        tipo: "geometria",
        titulo: "Dos triángulos semejantes: el palo y la pirámide",
        puntos: [
          { id: "A", x: 0, y: 0 },
          { id: "B", x: 4.5, y: 0 },
          { id: "C", x: 0, y: 3 },
          { id: "D", x: 6.5, y: 0 },
          { id: "E", x: 8, y: 0 },
          { id: "F", x: 6.5, y: 1 },
        ],
        // Primero el palo y su sombra, luego la pirámide: así se arma en los pasos.
        segmentos: [
          { de: "D", a: "F", etiqueta: "1 m" },
          { de: "D", a: "E", etiqueta: "1.5 m" },
          { de: "F", a: "E", etiqueta: "" },
          { de: "A", a: "B", etiqueta: "210 m" },
          { de: "C", a: "B", etiqueta: "" },
          { de: "A", a: "C", etiqueta: "140 m" },
        ],
        circulos: [],
      },
      pie: "Mismo ángulo del Sol, misma forma: altura ÷ sombra = 1 ÷ 1.5 en los dos triángulos (dibujo sin escala entre ellos).",
      conexion: { tema: "M10", texto: "La sombra crece 1.5 m por cada metro de altura, para el palo y para la pirámide." },
      pregunta_para_pensar: "Si a otra hora la sombra del palo de 1 m mide 2 m, ¿cuánto medirá la sombra de la pirámide de 140 m?",
    },
  },
];

// ---------------------------------------------------------------------------
// La mascota en pixel art (22 × 13), al estilo de las mascotas de las terminales de IA
// ---------------------------------------------------------------------------
//
// Tlacuache de perfil: cuerpo gris (g) con panza en sombra (s), cara blanca cónica (w), antifaz (a), ojo (k),
// orejas y patas negras (k), nariz (n), manos y cola pelona rosadas (p), base de la cola oscura (k) y una brasa
// de oro (o) con centro rojo (r). Cada letra es una clase de color de tlacuache.css. Se anima con pasos, sin
// interpolar: parpadeo, la cola que se mueve un pixel, la chispa que titila y la cabeza que habla.

const CUERPO = [
  "......................",
  "......................",
  "......................",
  "......................",
  "........ggggg.........",
  ".......ggggggg........",
  "......gggggggg........",
  "......gggggggg........",
  "..p...gggggggg........",
  "...p..gggggggg........",
  "....kkssssssss........",
  ".......k..k.k.k.......",
  ".......p..p.p.p.......",
];
const CABEZA = [
  "......................",
  "......................",
  "..............k.......",
  ".............kk.......",
  ".............kkww.....",
  "..............wwwww...",
  "..............wwa.ww..",
  "..............wwwwwwwn",
  "..............wwwww...",
  "..............ww......",
];
const OJO = [[17, 6]];
// La cola sube en dos cuadros (A en reposo, B un pixel a la derecha) con la brasa en la punta.
const COLA = {
  a: { p: [[2, 7], [2, 6], [3, 5], [4, 4]], o: [[4, 3], [3, 2], [5, 2], [4, 1]], r: [[4, 2]], chispas: [[4, 0], [3, 0]] },
  b: { p: [[2, 7], [3, 6], [4, 5], [5, 4]], o: [[5, 3], [4, 2], [6, 2], [5, 1]], r: [[5, 2]], chispas: [[5, 0], [6, 0]] },
};

/** Rectángulos de un mapa de letras: une los pixeles seguidos del mismo color en una sola fila. */
function rects(mapa) {
  const out = [];
  mapa.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const c = fila[x];
      if (c === ".") { x += 1; continue; }
      let fin = x;
      while (fila[fin + 1] === c) fin += 1;
      out.push(`<rect x="${x}" y="${y}" width="${fin - x + 1}" height="1" class="px-${c}"/>`);
      x = fin + 1;
    }
  });
  return out.join("");
}
const pixeles = (lista, c) => lista.map(([x, y]) => `<rect x="${x}" y="${y}" width="1" height="1" class="px-${c}"/>`).join("");

/**
 * El sprite de Tlacuatzin como SVG. escala: pixeles de pantalla por pixel del dibujo (4 da 88 × 52).
 * El SVG es nuestro, fijo: no lleva nada que venga del modelo ni del alumno.
 */
export function spriteTlacuatzin({ escala = 4, clase = "tl-sprite", titulo = `${NOMBRE}, un tlacuache con una brasa en la cola` } = {}) {
  // La brasa es el medidor de chispas del día (data-chispas en el contenedor): 3 llama con chispa, 2 llama,
  // 1 solo la brasa, 0 apagada y Tlacuatzin dormido (idea de Gemini Neon, 28-nov).
  const cola = (k) => `<g class="px-cola px-cola-${k}">${pixeles(COLA[k].p, "p")}<g class="px-llama">${pixeles(COLA[k].o, "o")}</g><g class="px-brasa">${pixeles(COLA[k].r, "r")}</g>`
    + `<g class="px-chispa px-chispa-1">${pixeles([COLA[k].chispas[0]], "o")}</g><g class="px-chispa px-chispa-2">${pixeles([COLA[k].chispas[1]], "o")}</g></g>`;
  return `<svg class="${clase}" viewBox="0 0 22 13" width="${22 * escala}" height="${13 * escala}" shape-rendering="crispEdges" role="img" aria-label="${esc(titulo)}">`
    + `${cola("a")}${cola("b")}<g class="px-cuerpo">${rects(CUERPO)}</g>`
    + `<g class="px-cabeza">${rects(CABEZA)}<g class="px-ojo">${pixeles(OJO, "k")}</g><g class="px-ojo-cerrado">${pixeles([[16, 6], [17, 6]], "a")}</g></g></svg>`;
}

// ---------------------------------------------------------------------------
// Lo que dice el compañero (globo de abajo)
// ---------------------------------------------------------------------------
//
// Frases cortas, de tú. Los datos salen de las chispas comprobadas (CHISPAS) o son invitaciones sin datos.
// `chispa`: tocar el globo abre esa chispa ya escrita (no gasta usos ni necesita red).

export const FRASES = {
  ganchos: [
    { texto: "En teoría, si doblaras una hoja 42 veces, llegaría más lejos que la Luna. ¿Vemos por qué?", chispa: "hoja" },
    { texto: "Entre 0 y 1 caben infinitas fracciones. ¿Cómo caben tantas en tan poquito?", chispa: "fracciones" },
    { texto: "Con un palo y su sombra se puede medir una pirámide. ¿Quieres ver cómo?", chispa: "sombra" },
    { texto: "Atajo: si las cifras de un número suman un múltiplo de 9, el número se divide exacto entre 9." },
    { texto: "Truco: «por qué» separado y con tilde pregunta; «porque» junto responde." },
  ],
  inicio: (quedan) => quedan >= 2
    ? [{ texto: `Traigo ${quedan} chispas hoy. Pregúntame algo que no venga en tu libro.` }]
    : quedan === 1
      ? [{ texto: "Te queda 1 chispa hoy. Guárdala para la pregunta que más te dé curiosidad." }]
      : [{ texto: "Se acabaron las chispas de hoy; mañana prendo otras 3. Las que ya escribí no se gastan." }],
  mapa: [{ texto: "Cada tema que conectas abre el camino al siguiente. Si quieres ver más allá, tócame." }],
};

/** La frase que toca: alterna entre la del lugar y un gancho, sin repetir la última. */
export function elegirFrase({ lugar = "otro", quedan = USOS_POR_DIA, vez = 0, ultima = null } = {}) {
  const propias = lugar === "inicio" ? FRASES.inicio(quedan) : lugar === "mapa" ? FRASES.mapa : [];
  const lista = vez % 2 === 0 && propias.length ? propias : FRASES.ganchos;
  const opciones = lista.filter((f) => f.texto !== ultima);
  return (opciones.length ? opciones : lista)[vez % (opciones.length || lista.length)];
}

// Dibujos en pixel art de las escenas (16 × 10), del mismo estilo que la mascota. Letras: k negro, w blanco,
// y madera, b agua, v verde, e arena, o oro, s y g grises. Fijos: nada viene del modelo.
export const DIBUJOS = {
  barco: [
    "......k.........",
    "......kw........",
    "......kww.......",
    "......kwww......",
    "......kwwww.....",
    "......kwwwww....",
    "..yyyyyyyyyyyy..",
    "...yyyyyyyyyy...",
    "bbbbbbbbbbbbbbbb",
    ".bb..bb..bb..bb.",
  ],
  aceitunas: [
    "................",
    "..vv........vv..",
    "...vvv....vvv...",
    ".....vvvvvv.....",
    "...kk..vv..kk...",
    "..kkkk.vv.kkkk..",
    "...kk..vv..kk...",
    "...yyyyyyyyyy...",
    "...yeeeeeeeey...",
    "...yyyyyyyyyy...",
  ],
  nilo: [
    "oo..............",
    "oo..............",
    "kyyykyyykyyykyyk",
    "vvvvvvvvvvvvvvvv",
    "vvvvvvvvvvvvvvvv",
    "vvvvvvvvvvvvvvvv",
    "eeeeeeeeeeeeeeee",
    "bbbbbbbbbbbbbbbb",
    "bbbbbbbbbbbbbbbb",
    ".bb..bb..bb..bb.",
  ],
  agua: [
    "................",
    ".......b........",
    "......bbb.......",
    ".....bbbbb......",
    "....bbwbbbb.....",
    "....bwbbbbb.....",
    "....bbbbbbb.....",
    ".....bbbbb......",
    "................",
    "bbbbbbbbbbbbbbbb",
  ],
  pozo: [
    "o.....o.....o...",
    "...o.......o....",
    "................",
    "...kkkkkkkkkk...",
    "...k........k...",
    "..ssssssssssss..",
    "..sggggggggggs..",
    "..sgg......ggs..",
    "..sgg..bb..ggs..",
    "..ssssssssssss..",
  ],
  pergamino: [
    "..yyyyyyyyyyyy..",
    "..yeeeeeeeeeey..",
    "..yekkkkkk.eey..",
    "..yeeeeeeeeeey..",
    "..yekkkk.kkeey..",
    "..yeeeeeeeeeey..",
    "..yekkkkkkkeey..",
    "..yeeeeeeeeeey..",
    "..yyyyyyyyyyyy..",
    "................",
  ],
  tablero: [
    "....wkwkwkwk....",
    "....kwkwkwkw....",
    "....wkwkwkwk....",
    "....kwkwkwkw....",
    "....wkwkwkwk....",
    "....kwkwkwkw....",
    "....wkwkwkwk....",
    "....ookwkwkw....",
    "....oowkwkwk....",
    "................",
  ],
  arena: [
    "................",
    "................",
    "................",
    "......e.........",
    ".....eee........",
    "....eeyee.......",
    "...eeeeeee......",
    "..eeyeeeyeee....",
    ".eeeeeeeeeeee...",
    "eeeyeeeeeyeeeee.",
  ],
};

/** Un dibujo de escena como SVG de pixeles (6 px por pixel), con su descripción para lectores de pantalla. */
export function svgDibujo(id, descripcion = "") {
  const mapa = DIBUJOS[id];
  if (!mapa) return "";
  return `<svg class="tl-dibujo" viewBox="0 0 16 10" width="96" height="60" shape-rendering="crispEdges" role="img" aria-label="${esc(descripcion || id)}">${rects(mapa)}</svg>`;
}

// ---------------------------------------------------------------------------
// Microlecciones de historia de las chispas escritas de antemano
// ---------------------------------------------------------------------------
//
// Pedido del dueño (28-nov, por la sesión de interfaz): «una microlección de historia, perfectamente narrada y
// construida ... desde que era comerciante hasta tratar de explicar cómo pensó y desarrolló su teoría». Y
// después, a esta sesión: «es demasiado texto junto ... quiero lecciones más pausadas, quizá con imágenes y
// figuras intermedias». Por eso cada historia va en escenas de 1 a 3 oraciones, una por pantalla, cada una con
// un dibujo o una figura. Cada dato lleva su fuente antigua en `fuentes`; lo que solo cuenta una tradición dice
// «cuentan» o «según». Las cifras están comprobadas en web/tlacuache.test.js.

const PIRAMIDE = CHISPAS.find((c) => c.id === "sombra").respuesta.figura;
const HOJA = CHISPAS.find((c) => c.id === "hoja").respuesta.figura;

export const HISTORIAS = {
  sombra: {
    titulo: "Tales de Mileto: el comerciante que, según se cuenta, midió una pirámide con su sombra",
    epoca: "Mileto, puerto griego en la costa de la actual Turquía, hacia el año 600 antes de nuestra era",
    escenas: [
      { dibujo: "barco", alt: "Un barco de vela sobre el mar", texto: "Mileto era un puerto lleno de barcos que iban a Egipto, a Fenicia y al mar Negro. Ahí vivió Tales. Plutarco recoge que, según se decía, Tales se dedicó al comercio, como otros sabios griegos." },
      { dibujo: "aceitunas", alt: "Una rama de olivo con aceitunas y una prensa", texto: "Aristóteles recoge una anécdota que se contaba de él: en pleno invierno previó una gran cosecha de aceitunas, apartó con pequeños depósitos todas las prensas de aceite de Mileto y de Quíos, y en la cosecha las alquiló al precio que quiso." },
      { dibujo: "nilo", alt: "Un campo junto al río medido con una cuerda con nudos", texto: "Los griegos decían que en Egipto aprendió geometría. Heródoto cuenta que ahí, cuando el río Nilo se llevaba parte de un terreno, los medidores del rey calculaban cuánto había perdido para bajarle el impuesto." },
      {
        figura: { tipo: "geometria", titulo: "Triángulo con dos lados iguales", puntos: [{ id: "A", x: 1, y: 1 }, { id: "B", x: 7, y: 1 }, { id: "C", x: 4, y: 7 }], segmentos: [{ de: "A", a: "C", etiqueta: "igual" }, { de: "B", a: "C", etiqueta: "igual" }, { de: "A", a: "B", etiqueta: "" }], circulos: [] },
        texto: "Lo nuevo fue preguntar por qué una regla funciona y que valga para cualquier figura. Proclo, siguiendo a un historiador más antiguo, dice que Tales fue el primero en notar que si un triángulo tiene dos lados iguales, los ángulos de su base también son iguales.",
      },
      { figura: PIRAMIDE, hasta: 0.5, texto: "Así se puede reconstruir cómo pensó lo de la pirámide. Primero, una observación: a una misma hora, los rayos del Sol llegan con la misma inclinación a todo, al palo y a la pirámide." },
      { figura: PIRAMIDE, texto: "Después, la regla: la altura y la sombra de cada cosa forman triángulos con la misma forma, y en ellos la altura entre la sombra da lo mismo. Lo que no se puede subir se mide desde el suelo." },
      {
        figura: { tipo: "geometria", titulo: "Cuando la sombra mide lo mismo que la altura", puntos: [{ id: "P", x: 0, y: 0 }, { id: "Q", x: 4, y: 0 }, { id: "R", x: 0, y: 4 }, { id: "S", x: 6, y: 0 }, { id: "T", x: 7, y: 0 }, { id: "U", x: 6, y: 1 }], segmentos: [{ de: "P", a: "R", etiqueta: "altura" }, { de: "P", a: "Q", etiqueta: "sombra" }, { de: "R", a: "Q", etiqueta: "" }, { de: "S", a: "U", etiqueta: "estatura" }, { de: "S", a: "T", etiqueta: "sombra" }, { de: "U", a: "T", etiqueta: "" }], circulos: [] },
        texto: "Jerónimo de Rodas, citado por Diógenes Laercio, dice que Tales esperó la hora en que la sombra de una persona mide lo mismo que su estatura. En ese momento, la sombra de la pirámide mide lo mismo que la pirámide.",
      },
      {
        figura: { tipo: "geometria", titulo: "La Luna tapa al Sol", puntos: [{ id: "S", x: 4, y: 4 }, { id: "L", x: 5, y: 4.4 }], segmentos: [], circulos: [{ centro: "S", radio: 3, etiqueta: "Sol" }, { centro: "L", radio: 2.9, etiqueta: "" }] },
        texto: "Heródoto cuenta que Tales anunció el año de un eclipse de Sol que ocurrió en plena batalla entre lidios y medos; hoy se fecha en el 585 antes de nuestra era. Los historiadores dudan de que pudiera predecirlo con lo que se sabía entonces.",
      },
      { dibujo: "agua", alt: "Una gota de agua", texto: "Buscaba un principio para explicar la naturaleza: Aristóteles dice que para Tales todo venía del agua, aunque también cuenta que decía que «todas las cosas están llenas de dioses»." },
      { dibujo: "pozo", alt: "Un pozo de piedra bajo un cielo con estrellas", texto: "Platón cuenta, en broma, que una vez cayó en un pozo por ir mirando las estrellas, y que una sirvienta se rió de que quisiera conocer el cielo sin ver lo que tenía a los pies." },
      { dibujo: "pergamino", alt: "Un pergamino", texto: "Una advertencia: no se conserva nada escrito por Tales. Lo sabemos por autores de uno o varios siglos después; por eso se dice «se le atribuye». Lo que nos dejó es una forma de pensar: una regla demostrada vale para todos los triángulos, también para uno que no puedes tocar." },
    ],
    fuentes: [
      "Heródoto, Historias, libro I, 74 (el eclipse) y libro II, 109 (la medición de tierras en Egipto)",
      "Platón, Teeteto, 174a (el pozo)",
      "Aristóteles, Política, libro I, 11 (las prensas de aceite); Metafísica, libro I, 3 (el agua); Acerca del alma, libro I, 5 (llenas de dioses)",
      "Plutarco, Vida de Solón, 2 (Tales y el comercio), y Banquete de los siete sabios, 2 (el bastón)",
      "Diógenes Laercio, Vidas de los filósofos, libro I, 27 (Jerónimo de Rodas y la sombra)",
      "Proclo, Comentario al primer libro de Euclides (Egipto y los teoremas atribuidos a Tales)",
    ],
  },
  fracciones: {
    titulo: "Zenón de Elea y el camino que nunca se acaba",
    epoca: "Elea, colonia griega en el sur de Italia, hacia el año 450 antes de nuestra era",
    escenas: [
      { dibujo: "pergamino", alt: "Un pergamino", texto: "Zenón era discípulo de Parménides, un filósofo que sostenía que la realidad es una sola y no cambia. Platón cuenta que, de joven, Zenón escribió argumentos para defenderlo; Aristóteles nos transmitió sus acertijos contra el movimiento." },
      { figura: { tipo: "recta", titulo: "Primero, la mitad del camino", min: 0, max: 1, puntos: [{ valor: 0.5, etiqueta: "mitad" }] }, texto: "El más famoso se llama la dicotomía, «cortar en dos». Para cruzar el salón, primero tienes que llegar a la mitad." },
      { figura: { tipo: "recta", titulo: "Luego, la mitad de lo que falta", min: 0, max: 1, puntos: [{ valor: 0.5, etiqueta: "1/2" }, { valor: 0.75, etiqueta: "3/4" }, { valor: 0.875, etiqueta: "7/8" }] }, texto: "Luego, a la mitad de lo que falta. Luego, a la mitad de lo que queda. Siempre falta un pedazo: nunca llegarías, decía Zenón. Lo conocemos porque Aristóteles lo cita en su Física." },
      { figura: { tipo: "barras", titulo: "Cada pedazo es la mitad del anterior", unidad: "del camino", barras: [{ etiqueta: "1.º", valor: 0.5 }, { etiqueta: "2.º", valor: 0.25 }, { etiqueta: "3.º", valor: 0.125 }, { etiqueta: "4.º", valor: 0.0625 }] }, texto: "Los pedazos miden 1/2, 1/4, 1/8, 1/16: las fracciones de esta chispa. Zenón vio algo cierto, que caben infinitos pasos, y sacó algo falso, que infinitos pasos no pueden terminar." },
      { figura: { tipo: "funcion", titulo: "Lo recorrido se acerca a 1", eje_x: "pasos", eje_y: "recorrido", puntos: [1, 2, 3, 4, 5, 6, 7, 8].map((x) => ({ x, y: 1 - 1 / 2 ** x })) }, texto: "Aristóteles respondió que el tiempo también se parte en mitades, y Arquímedes ya sumaba series infinitas en el siglo III antes de nuestra era. En 1821, Augustin Cauchy definió con rigor por qué 1/2 + 1/4 + 1/8 + ... llega a 1. Sí llegas a la puerta." },
    ],
    fuentes: [
      "Aristóteles, Física, libro VI, 2 y 9 (la dicotomía y su respuesta)",
      "Arquímedes, La cuadratura de la parábola (una suma infinita)",
      "Platón, Parménides, 127e-128d (Zenón y su maestro)",
      "Augustin-Louis Cauchy, Curso de análisis (1821)",
    ],
  },
  hoja: {
    titulo: "Arquímedes, los granos de arena y el tablero de ajedrez",
    epoca: "Siracusa, Sicilia, siglo III antes de nuestra era, y una fábula puesta por escrito en el siglo XIII",
    escenas: [
      { dibujo: "tablero", alt: "Un tablero de ajedrez con granos en las primeras casillas", texto: "Una fábula muy contada: el inventor del ajedrez pidió al rey un grano de trigo en la primera casilla, dos en la segunda, cuatro en la tercera, y así, duplicando, hasta la casilla 64. Al rey le pareció un premio pobre." },
      { figura: { tipo: "barras", titulo: "Granos en las primeras 8 casillas", unidad: "granos", barras: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ etiqueta: String(n), valor: 2 ** (n - 1) })) }, texto: "En la casilla 8 ya van 128 granos. En total serían 2^64 − 1 = 18,446,744,073,709,551,615. Es una fábula (el ajedrez no tuvo un solo inventor); la puso por escrito el historiador Ibn Jallikán en el siglo XIII. La cuenta, en cambio, es exacta." },
      { dibujo: "arena", alt: "Un montón de arena", texto: "Mucho antes, en Siracusa, Arquímedes escribió El arenario para el rey Gelón: cuántos granos de arena cabrían en todo el universo. Lo calculó con el universo de los astrónomos de su tiempo y con uno mucho más grande, el de Aristarco de Samos." },
      { dibujo: "pergamino", alt: "Un pergamino", texto: "El número más grande con nombre en griego era la miríada, 10,000. Arquímedes contó por pisos: una miríada de miríadas, 100,000,000, es la unidad del piso siguiente. Sus respuestas: menos de un 1 con 51 ceros y, en el universo de Aristarco, menos de un 1 con 63." },
      { figura: HOJA, texto: "Como con la hoja: multiplicar muchas veces por el mismo número lleva rápido a números enormes. Arquímedes notó que multiplicar potencias es sumar exponentes; en 1614, John Napier publicó los logaritmos, que cambian multiplicaciones por sumas." },
    ],
    fuentes: [
      "Arquímedes, El arenario (10^51 y, con Aristarco, 10^63 granos)",
      "Ibn Jallikán, Obituarios de los hombres eminentes (siglo XIII), la leyenda del ajedrez",
      "John Napier, Descripción del maravilloso canon de los logaritmos (1614)",
    ],
  },
};
