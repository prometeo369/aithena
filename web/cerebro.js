// cerebro.js: «Tu mapa de conexiones». Cada tema del grafo es un punto y cada prerrequisito, una conexión.
// La luz sale del modelo del alumno (modelo.js):
// - conectado: lo domina y lo recuerda; la neurona y sus fibras brillan fijo.
// - camino nuevo: sus prerrequisitos ya brillan y él todavía no (la frontera); un pulso de luz viaja por la
//   fibra hacia él.
// - se apaga: lo dominaba, pero pasó tanto tiempo que el recuerdo bajó de la mitad; brilla tenue.
// - por descubrir: todavía no hay camino encendido que llegue.
// No es un dibujo de un cerebro real ni dice qué parte del cerebro hace qué: es el mapa de lo que el alumno
// ya conectó. Columnas: español, los temas donde leer y calcular son la misma tarea, y matemáticas. Bandas:
// primaria, secundaria y preparatoria (28-nov, tarde). Al tocar un tema se resaltan lo que lo sostiene y lo que
// abre, y lo demás se atenúa.

import { DIA, EJE, FUERA_DE_ESCALA, GRAFO, pDominio, recuerdo } from "./modelo.js";
import { GENERADORES } from "./diagnostico.js";
import { NUEVOS } from "./generadores_nuevos.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

export const NOMBRE_EJE = { es: "Español", int: "Leer y calcular a la vez", ma: "Matemáticas" };
const ESTADO = {
  conectado: { nombre: "Conectado", texto: "Ya lo dominas y lo recuerdas: esta idea alumbra las que siguen." },
  frontera: { nombre: "Camino que estás trazando", texto: "Sus bases ya brillan. Es lo que toca practicar: cada acierto lleva la luz hasta aquí." },
  olvidando: { nombre: "Se está apagando", texto: "Lo dominabas, pero hace tiempo que no lo usas. Un repaso corto lo vuelve a encender." },
  apagado: { nombre: "Por descubrir", texto: "Todavía no llega luz: primero se encienden los temas que lo sostienen." },
};

const profundidad = (() => {
  const memo = {};
  const p = (k) => (memo[k] ??= GRAFO[k].pre.length ? 1 + Math.max(...GRAFO[k].pre.map(p)) : 0);
  return p;
})();

/** Niveles escolares del mapa: bandas horizontales por grado (primaria 3-6, secundaria 7-9, preparatoria 10-12). */
export const NIVELES = [
  { id: "pri", nombre: "Primaria", desde: 0, hasta: 6 },
  { id: "sec", nombre: "Secundaria", desde: 7, hasta: 9 },
  { id: "pre", nombre: "Preparatoria", desde: 10, hasta: 12 },
];
export const nivelDe = (k) => NIVELES.find((n) => GRAFO[k].grado >= n.desde && GRAFO[k].grado <= n.hasta).id;
const COL = { es: [40, 330], int: [355, 645], ma: [670, 960] };
const POR_FILA = 3, ALTO_FILA = 58, ALTO_TITULO = 34, Y0 = 96;

/**
 * Posición de cada tema: banda por nivel escolar, columna por eje y, dentro de cada celda, una rejilla de tres por
 * fila ordenada por profundidad. Con 60 temas, la altura ya no es la profundidad: eso encimaba las etiquetas.
 * También devuelve, sin enumerar, `bandas` con el rango vertical de cada nivel (lo usa el filtro).
 */
export function posiciones() {
  const pos = {};
  const bandas = {};
  let y = Y0;
  for (const nv of NIVELES) {
    const celdas = { es: [], int: [], ma: [] };
    for (const k of Object.keys(GRAFO)) if (nivelDe(k) === nv.id) celdas[EJE(k)].push(k);
    const filas = Math.max(1, ...Object.values(celdas).map((ks) => Math.ceil(ks.length / POR_FILA)));
    const y0 = y;
    for (const [eje, ks] of Object.entries(celdas)) {
      const [x0, x1] = COL[eje];
      ks.sort((a, b) => profundidad(a) - profundidad(b) || GRAFO[a].grado - GRAFO[b].grado || a.localeCompare(b, "es", { numeric: true }));
      ks.forEach((k, i) => {
        const col = i % POR_FILA, fila = Math.floor(i / POR_FILA);
        pos[k] = { x: Math.round(x0 + ((x1 - x0) * (col + 0.5)) / POR_FILA), y: Math.round(y0 + ALTO_TITULO + fila * ALTO_FILA + 14), col, fila };
      });
    }
    y = y0 + ALTO_TITULO + filas * ALTO_FILA + 10;
    bandas[nv.id] = { y0, y1: y };
  }
  Object.defineProperty(pos, "bandas", { value: { ...bandas, alto: y + 10 }, enumerable: false });
  return pos;
}

/** Antecedentes (todo lo que lo sostiene, hasta la raíz) y lo que abre (todo lo que depende de él). */
export function vecindad(k) {
  const anc = new Set(), desc = new Set();
  const subir = (x) => { for (const p of GRAFO[x].pre) if (!anc.has(p)) { anc.add(p); subir(p); } };
  const bajar = (x) => { for (const [h, v] of Object.entries(GRAFO)) if (v.pre.includes(x) && !desc.has(h)) { desc.add(h); bajar(h); } };
  subir(k); bajar(k);
  return { anc, desc };
}

/** Estado de cada tema con el modelo del alumno. Sin ninguna respuesta, solo las raíces son camino nuevo. */
export function estados(m, ahora = Date.now()) {
  const sinDatos = !m || !(m.respuestas > 0 || Object.keys(m.nodos ?? {}).length);
  const est = {};
  const brilla = (k) => est[k] === "conectado";
  const orden = Object.keys(GRAFO).sort((a, b) => profundidad(a) - profundidad(b));
  for (const k of orden) {
    const nk = m?.nodos?.[k];
    const visto = (nk?.n ?? 0) > 0;
    // Un tema fuera de la escala global solo brilla con respuestas propias: la habilidad en matemáticas no
    // enciende español (Gemini Neon XHigh, 28-nov).
    const domina = !sinDatos && pDominio(m, k) >= 0.8 && (visto || !FUERA_DE_ESCALA(k));
    if (domina && visto && recuerdo(nk, ahora) < 0.5) est[k] = "olvidando";
    else if (domina) est[k] = "conectado";
    else est[k] = GRAFO[k].pre.every(brilla) ? "frontera" : "apagado";
  }
  return est;
}

/** Cada fibra (prerrequisito → tema) con su luz: encendida, trazando (pulso) o apagada. */
export function fibras(est) {
  const out = [];
  for (const [k, n] of Object.entries(GRAFO)) {
    for (const p of n.pre) {
      const luz = est[p] === "conectado" && est[k] === "conectado" ? "encendida"
        : est[p] === "conectado" && est[k] === "frontera" ? "trazando"
          : est[p] === "olvidando" || est[k] === "olvidando" ? "tenue" : "apagada";
      out.push({ de: p, a: k, luz });
    }
  }
  return out;
}

/** Un alumno simulado para mostrar el mapa en una presentación: bases encendidas, dos temas olvidándose. */
export function modeloDeEjemplo(ahora = Date.now()) {
  const m = { version: 1, g: { theta: 0, n: 30 }, nodos: {}, cusum: { S: 0, n: 0, alarmas: 0, ancla: null }, respuestas: 60 };
  const pon = (k, theta, dias) => { m.nodos[k] = { theta, n: 6, aciertos: 5, errores: 1, ultimo: ahora - dias * DIA, ultimoAcierto: true }; };
  for (const k of ["M1", "M2", "M3", "M4", "M5", "M6", "M7", "M10", "M12", "M13", "M17", "L1", "L2", "L3", "L4", "E1", "E3", "E5", "E6"]) pon(k, 3, 2);
  for (const k of ["M8", "E2"]) pon(k, 3, 45);
  for (const k of ["M11", "M14", "E4", "L6"]) pon(k, -0.5, 1);
  return m;
}

const tieneGenerador = (k) => Boolean(GENERADORES[k] ?? NUEVOS[k]);

/**
 * El SVG del mapa. `seleccion`: el tema abierto en el panel; sus antecedentes y lo que abre se resaltan y lo demás
 * se atenúa. `nivel`: «todo» o el id de una banda; con una banda, el dibujo se acerca a ella (útil a 375 px).
 */
export function svgCerebro(est, { seleccion = null, nivel = "todo" } = {}) {
  const pos = posiciones();
  const { bandas } = pos;
  const vec = seleccion ? vecindad(seleccion) : null;
  const enRuta = (k) => !vec || k === seleccion || vec.anc.has(k) || vec.desc.has(k);
  const directo = (k) => seleccion && (GRAFO[seleccion].pre.includes(k) || GRAFO[k].pre.includes(seleccion));
  const curva = (a, b) => {
    const pa = pos[a], pb = pos[b];
    const my = (pa.y + pb.y) / 2;
    return `M${pa.x},${pa.y} C${pa.x},${my} ${pb.x},${my} ${pb.x},${pb.y}`;
  };
  const fs = fibras(est);
  const capaFibras = fs.map((f, i) => {
    const d = curva(f.de, f.a);
    const eje = EJE(f.a);
    let extra = "";
    if (vec) {
      const sube = (f.a === seleccion || vec.anc.has(f.a)) && vec.anc.has(f.de);
      const baja = (f.de === seleccion || vec.desc.has(f.de)) && vec.desc.has(f.a);
      extra = sube ? " ruta antecede" : baja ? " ruta abre" : " atenuado";
    }
    const pulso = f.luz === "trazando" && !extra.includes("atenuado") ? `<path d="${d}" class="pulso luz-${eje}" style="animation-delay:${(i % 7) * -0.37}s"/>` : "";
    return `<path d="${d}" class="fibra ${f.luz} luz-${eje}${extra}"/>${pulso}`;
  }).join("");
  const capaTemas = Object.keys(GRAFO).map((k) => {
    const { x, y } = pos[k];
    const eje = EJE(k);
    const e = est[k];
    const forma = eje === "es"
      ? `<rect x="${x - 11}" y="${y - 7}" width="22" height="14" rx="4" class="soma"/>`
      : eje === "ma" ? `<circle cx="${x}" cy="${y}" r="8" class="soma"/>`
        : `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="2" transform="rotate(45 ${x} ${y})" class="soma"/>`;
    const sel = k === seleccion ? " sel" : "";
    const marca = enRuta(k) ? (vec && k !== seleccion ? (vec.anc.has(k) ? " antecede" : " abre") : "") : " atenuado";
    // Etiqueta en lo que pide atención (camino nuevo, se apaga) o, con un tema abierto, en él y sus vecinos
    // directos: con 60 a la vez se encimaban en el proyector.
    const conEtiqueta = vec ? (k === seleccion || directo(k)) : (e === "frontera" || e === "olvidando");
    // La columna de en medio pone su etiqueta arriba (salvo en la primera fila, donde va el título de la banda) y
    // las de los lados abajo: así dos vecinos no se enciman.
    const etiqueta = conEtiqueta ? `<text x="${x}" y="${pos[k].col === 1 && pos[k].fila > 0 ? y - 15 : y + 24}" class="etiqueta-tema">${esc(corto(k))}</text>` : "";
    return `<g class="nodo ${e} luz-${eje}${sel}${marca}" data-c="tema" data-cv="${k}" tabindex="0" role="button" aria-label="${esc(GRAFO[k].nombre)}: ${ESTADO[e].nombre}"><circle cx="${x}" cy="${y}" r="22" class="toque"/>${forma}${etiqueta}</g>`;
  }).join("");
  const capaBandas = NIVELES.map((nv, i) => {
    const b = bandas[nv.id];
    return `<rect x="8" y="${b.y0}" width="984" height="${b.y1 - b.y0 - 4}" rx="12" class="banda b${i}"/><text x="24" y="${b.y0 + 22}" class="titulo-banda">${nv.nombre} · grados ${nv.desde || 3} a ${nv.hasta}</text>`;
  }).join("");
  const banda = nivel !== "todo" ? bandas[nivel] : null;
  const vb = banda ? `0 ${banda.y0 - 44} 1000 ${banda.y1 - banda.y0 + 48}` : `0 0 1000 ${bandas.alto}`;
  const yt = banda ? banda.y0 - 14 : 76;
  return `<svg class="cerebro-svg" viewBox="${vb}" role="img" aria-label="Mapa de conexiones entre temas de español y matemáticas, de primaria a preparatoria">
    <defs><filter id="brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <g class="capa-bandas">${capaBandas}</g>
    <text x="185" y="${yt}" class="titulo-eje">Español</text><text x="500" y="${yt}" class="titulo-eje">Leer y calcular</text><text x="815" y="${yt}" class="titulo-eje">Matemáticas</text>
    <g class="capa-fibras${vec ? " con-seleccion" : ""}">${capaFibras}</g><g class="capa-temas">${capaTemas}</g></svg>`;
}

/** Nombre corto para la etiqueta del mapa: lo que va antes de los dos puntos, en pocas palabras. */
export function corto(k) {
  const n = GRAFO[k].nombre.split(":")[0].replace(/^(El|La|Los|Las) /, "");
  const p = n.split(" ");
  return p.length > 3 ? `${p.slice(0, 3).join(" ")}…` : n;
}

export function resumen(est) {
  const cuenta = (x) => Object.values(est).filter((e) => e === x).length;
  return { total: Object.keys(est).length, conectado: cuenta("conectado"), frontera: cuenta("frontera"), olvidando: cuenta("olvidando"), apagado: cuenta("apagado") };
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------

let raiz = null;
let salir = null;
let practicar = null;
let C = null;
let montado = false;

export function cerrarCerebro() {
  if (C) C.activo = false;
}

/** Abre el mapa en `nodo` con el modelo de `modelo()` (el del alumno). */
export function abrirCerebro(nodo, { alSalir, alPracticar, modelo = () => null } = {}) {
  raiz = nodo;
  salir = alSalir ?? (() => {});
  practicar = alPracticar ?? null;
  C = { activo: true, ejemplo: false, seleccion: null, nivel: "todo", modelo };
  if (!montado) montar();
  pintar(true);
}

function modeloActual() {
  return C.ejemplo ? modeloDeEjemplo() : C.modelo();
}

function pintar(foco = false) {
  const m = modeloActual();
  const est = estados(m);
  const r = resumen(est);
  const k = C.seleccion;
  const panel = k ? panelTema(k, est) : `<p class="sub">Toca un tema para ver qué lo sostiene y qué abre.</p>`;
  raiz.innerHTML = `
    <div class="modulo cerebro">
      <p class="paso">${C.ejemplo ? "Alumno simulado, para mostrar cómo se ve" : "Con tus respuestas en este teléfono"}</p>
      <h1>Tu mapa de conexiones</h1>
      <p>Cada punto es un tema; cada conexión une un tema con lo que necesita antes. La luz muestra lo que ya conectaste y por dónde va tu siguiente camino.</p>
      <div class="cerebro-filtro" role="group" aria-label="Ver por nivel">
        ${[{ id: "todo", nombre: "Todo" }, ...NIVELES].map((n) => `<button type="button" class="chip${C.nivel === n.id ? " activo" : ""}" data-c="nivel" data-cv="${n.id}" aria-pressed="${C.nivel === n.id}">${n.nombre}</button>`).join("")}
      </div>
      <div class="cerebro-lienzo">${svgCerebro(est, { seleccion: k, nivel: C.nivel })}</div>
      ${C.nivel !== "todo" ? listaNivel(C.nivel, est) : ""}
      <ul class="cerebro-leyenda">
        <li><span class="muestra conectado"></span>Conectado <strong>${r.conectado}</strong></li>
        <li><span class="muestra frontera"></span>Camino que estás trazando <strong>${r.frontera}</strong></li>
        <li><span class="muestra olvidando"></span>Se está apagando <strong>${r.olvidando}</strong></li>
        <li><span class="muestra apagado"></span>Por descubrir <strong>${r.apagado}</strong></li>
      </ul>
      <div class="tarjeta cerebro-panel" aria-live="polite">${panel}</div>
      <p class="sub">No es un dibujo de tu cerebro ni dice qué parte del cerebro hace qué: es el mapa de ${r.total} temas de español y matemáticas, de primaria a preparatoria, encendido con lo que contestas en la app.</p>
      <div class="acciones">
        ${practicar ? '<button type="button" class="boton principal" data-c="practicar">Practicar lo que sigue</button>' : ""}
        <button type="button" class="boton" data-c="ejemplo">${C.ejemplo ? "Ver mi mapa" : "Ver un mapa de ejemplo"}</button>
        <button type="button" class="boton texto" data-c="salir">Volver al inicio</button>
      </div>
    </div>`;
  if (foco) raiz.focus?.();
}

/** Los temas de una banda como botones: en un teléfono es más fácil tocar un nombre que un punto. */
function listaNivel(nivel, est) {
  const ks = Object.keys(GRAFO).filter((k) => nivelDe(k) === nivel);
  return `<ul class="cerebro-lista">${ks.map((k) => `<li><button type="button" class="chip tema-chip ${est[k]} luz-${EJE(k)}${k === C.seleccion ? " activo" : ""}" data-c="tema" data-cv="${k}">${esc(GRAFO[k].nombre)}</button></li>`).join("")}</ul>`;
}

function panelTema(k, est) {
  const n = GRAFO[k];
  const e = est[k];
  const lista = (ks) => ks.length ? `<ul>${ks.map((p) => `<li><button type="button" class="enlace" data-c="tema" data-cv="${p}">${esc(GRAFO[p].nombre)}</button> <span class="sub">${ESTADO[est[p]].nombre.toLowerCase()}</span></li>`).join("")}</ul>` : '<p class="sub">Ninguno: aquí empieza un camino.</p>';
  const abre = Object.keys(GRAFO).filter((x) => GRAFO[x].pre.includes(k));
  const nv = NIVELES.find((x) => x.id === nivelDe(k)).nombre;
  return `<span class="etiqueta">${esc(NOMBRE_EJE[EJE(k)])} · ${nv} · grado ${n.grado}</span>
    <h2>${esc(n.nombre)}</h2>
    <p><strong>${ESTADO[e].nombre}.</strong> ${ESTADO[e].texto}</p>
    <h3>Lo sostienen</h3>${lista(n.pre)}
    <h3>Lo que abre</h3>${abre.length ? lista(abre) : '<p class="sub">Es una punta: junta lo anterior en una tarea completa.</p>'}
    ${tieneGenerador(k) && practicar ? `<div class="acciones"><button type="button" class="boton principal" data-c="practicar" data-cv="${k}">Practicar este tema</button></div>` : ""}`;
}

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!C?.activo) return;
    const b = ev.target.closest("[data-c]");
    if (!b) return;
    const accion = b.dataset.c;
    if (accion === "tema") { C.seleccion = b.dataset.cv; pintar(); document.querySelector(".cerebro-panel")?.scrollIntoView?.({ block: "nearest" }); }
    else if (accion === "ejemplo") { C.ejemplo = !C.ejemplo; C.seleccion = null; pintar(); }
    else if (accion === "nivel") { C.nivel = b.dataset.cv; if (C.seleccion && C.nivel !== "todo" && nivelDe(C.seleccion) !== C.nivel) C.seleccion = null; pintar(); }
    else if (accion === "practicar") { C.activo = false; practicar?.(b.dataset.cv || null); }
    else if (accion === "salir") { C.activo = false; salir(); }
  });
  raiz.addEventListener("keydown", (ev) => {
    if (!C?.activo || (ev.key !== "Enter" && ev.key !== " ")) return;
    const g = ev.target.closest?.('[data-c="tema"]');
    if (g) { ev.preventDefault(); C.seleccion = g.dataset.cv; pintar(); }
  });
}
