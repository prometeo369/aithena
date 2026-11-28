// cerebro.js: «Tu mapa de conexiones». Cada tema del grafo es una neurona y cada prerrequisito, una fibra.
// La luz sale del modelo del alumno (modelo.js):
// - conectado: lo domina y lo recuerda; la neurona y sus fibras brillan fijo.
// - camino nuevo: sus prerrequisitos ya brillan y él todavía no (la frontera); un pulso de luz viaja por la
//   fibra hacia él.
// - se apaga: lo dominaba, pero pasó tanto tiempo que el recuerdo bajó de la mitad; brilla tenue.
// - por descubrir: todavía no hay camino encendido que llegue.
// No es un dibujo de un cerebro real ni dice qué parte del cerebro hace qué: es el mapa de lo que el alumno
// ya conectó. Español a la izquierda, matemáticas a la derecha y, al centro, los temas donde leer y calcular
// son la misma tarea.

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

/** Posición de cada neurona: columna por eje (español, puente, matemáticas) y altura por profundidad. */
export function posiciones() {
  const COL = { es: [70, 330], int: [370, 630], ma: [670, 930] };
  const grupos = {};
  for (const k of Object.keys(GRAFO)) (grupos[`${EJE(k)}:${profundidad(k)}`] ??= []).push(k);
  const pos = {};
  // La altura se reparte entre la profundidad real del grafo: todo cabe dentro del contorno (y de 112 a 690).
  const maxD = Math.max(...Object.keys(GRAFO).map(profundidad));
  for (const [clave, ks] of Object.entries(grupos)) {
    const [eje, d] = clave.split(":");
    const [x0, x1] = COL[eje];
    ks.sort((a, b) => GRAFO[a].grado - GRAFO[b].grado || a.localeCompare(b, "es", { numeric: true }));
    ks.forEach((k, i) => {
      const x = ks.length === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * (i + 0.5)) / ks.length;
      // Un desfase pequeño por índice evita que dos etiquetas de la misma fila queden pegadas.
      pos[k] = { x: Math.round(x), y: Math.round(112 + (Number(d) * 560) / Math.max(1, maxD) + (i % 2) * 18) };
    });
  }
  return pos;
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

/** El SVG del mapa. `seleccion`: el tema abierto en el panel. */
export function svgCerebro(est, { seleccion = null } = {}) {
  const pos = posiciones();
  const curva = (a, b) => {
    const pa = pos[a], pb = pos[b];
    const my = (pa.y + pb.y) / 2;
    return `M${pa.x},${pa.y} C${pa.x},${my} ${pb.x},${my} ${pb.x},${pb.y}`;
  };
  const fs = fibras(est);
  const capaFibras = fs.map((f, i) => {
    const d = curva(f.de, f.a);
    const eje = EJE(f.a);
    const pulso = f.luz === "trazando" ? `<path d="${d}" class="pulso luz-${eje}" style="animation-delay:${(i % 7) * -0.37}s"/>` : "";
    return `<path d="${d}" class="fibra ${f.luz} luz-${eje}"/>${pulso}`;
  }).join("");
  const capaNeuronas = Object.keys(GRAFO).map((k) => {
    const { x, y } = pos[k];
    const eje = EJE(k);
    const e = est[k];
    const forma = eje === "es"
      ? `<rect x="${x - 11}" y="${y - 7}" width="22" height="14" rx="4" class="soma"/>`
      : eje === "ma" ? `<circle cx="${x}" cy="${y}" r="8" class="soma"/>`
        : `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="2" transform="rotate(45 ${x} ${y})" class="soma"/>`;
    const sel = k === seleccion ? " sel" : "";
    // Etiqueta solo en lo que pide atención (camino nuevo, se apaga) y en el tema abierto: con 42 a la vez
    // se encimaban en el proyector (Gemini Neon XHigh y captura a 1280×720, 28-nov).
    const etiqueta = (e === "frontera" || e === "olvidando" || k === seleccion) ? `<text x="${x}" y="${y + 24}" class="etiqueta-neurona">${esc(corto(k))}</text>` : "";
    return `<g class="neurona ${e} luz-${eje}${sel}" data-c="tema" data-cv="${k}" tabindex="0" role="button" aria-label="${esc(GRAFO[k].nombre)}: ${ESTADO[e].nombre}">${forma}${etiqueta}</g>`;
  }).join("");
  return `<svg class="cerebro-svg" viewBox="0 0 1000 780" role="img" aria-label="Mapa de conexiones entre temas de español y matemáticas">
    <defs><filter id="brillo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <path class="contorno" d="M500,48 C330,30 170,70 95,190 C30,300 40,470 110,580 C170,680 300,742 500,740 C700,742 830,680 890,580 C960,470 970,300 905,190 C830,70 670,30 500,48 Z"/>
    <line class="surco" x1="500" y1="60" x2="500" y2="728"/>
    <text x="200" y="76" class="titulo-eje">Lenguajes · Español</text><text x="500" y="76" class="titulo-eje">Integración</text><text x="800" y="76" class="titulo-eje">Saberes · Matemáticas</text>
    <g class="capa-fibras">${capaFibras}</g><g class="capa-neuronas">${capaNeuronas}</g></svg>`;
}

/** Nombre corto para la etiqueta del mapa: lo que va antes de los dos puntos, en pocas palabras. */
export function corto(k) {
  const n = GRAFO[k].nombre.split(":")[0].replace(/^(El|La|Los|Las) /, "");
  const p = n.split(" ");
  return p.length > 4 ? `${p.slice(0, 4).join(" ")}…` : n;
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
  C = { activo: true, ejemplo: false, seleccion: null, modelo };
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
  const panel = k ? panelTema(k, est) : `<p class="sub">Toca una neurona para ver qué tema es, qué lo sostiene y qué abre.</p>`;
  raiz.innerHTML = `
    <div class="modulo cerebro">
      <p class="paso">${C.ejemplo ? "Alumno simulado, para mostrar cómo se ve" : "Con tus respuestas en este teléfono"}</p>
      <h1>Tu mapa de conexiones</h1>
      <p>Cada punto es un tema; cada fibra une un tema con lo que necesita antes. La luz muestra lo que ya conectaste y por dónde va tu siguiente camino.</p>
      <div class="cerebro-lienzo">${svgCerebro(est, { seleccion: k })}</div>
      <ul class="cerebro-leyenda">
        <li><span class="muestra conectado"></span>Conectado <strong>${r.conectado}</strong></li>
        <li><span class="muestra frontera"></span>Camino que estás trazando <strong>${r.frontera}</strong></li>
        <li><span class="muestra olvidando"></span>Se está apagando <strong>${r.olvidando}</strong></li>
        <li><span class="muestra apagado"></span>Por descubrir <strong>${r.apagado}</strong></li>
      </ul>
      <div class="tarjeta cerebro-panel" aria-live="polite">${panel}</div>
      <p class="sub">No es un dibujo de tu cerebro real ni dice qué parte del cerebro hace qué: es el mapa de ${r.total} temas de español y matemáticas, encendido con lo que contestas en la app.</p>
      <div class="acciones">
        ${practicar ? '<button type="button" class="boton principal" data-c="practicar">Practicar lo que sigue</button>' : ""}
        <button type="button" class="boton" data-c="ejemplo">${C.ejemplo ? "Ver mi mapa" : "Ver un mapa de ejemplo"}</button>
        <button type="button" class="boton texto" data-c="salir">Volver al inicio</button>
      </div>
    </div>`;
  if (foco) raiz.focus?.();
}

function panelTema(k, est) {
  const n = GRAFO[k];
  const e = est[k];
  const lista = (ks) => ks.length ? `<ul>${ks.map((p) => `<li><button type="button" class="enlace" data-c="tema" data-cv="${p}">${esc(GRAFO[p].nombre)}</button> <span class="sub">${ESTADO[est[p]].nombre.toLowerCase()}</span></li>`).join("")}</ul>` : '<p class="sub">Ninguno: aquí empieza un camino.</p>';
  const abre = Object.keys(GRAFO).filter((x) => GRAFO[x].pre.includes(k));
  return `<span class="etiqueta">${esc(NOMBRE_EJE[EJE(k)])} · grado ${n.grado}</span>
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
    else if (accion === "practicar") { C.activo = false; practicar?.(b.dataset.cv || null); }
    else if (accion === "salir") { C.activo = false; salir(); }
  });
  raiz.addEventListener("keydown", (ev) => {
    if (!C?.activo || (ev.key !== "Enter" && ev.key !== " ")) return;
    const g = ev.target.closest?.('[data-c="tema"]');
    if (g) { ev.preventDefault(); C.seleccion = g.dataset.cv; pintar(); }
  });
}
