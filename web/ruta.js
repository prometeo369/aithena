// ruta.js: «Tu práctica de hoy», una ruta corta y ya elegida de todas las habilidades (28-nov, pedido del
// dueño: «rutas predefinidas y práctica diaria de todas las habilidades, en lugar de dar a elegir»).
//
// La ruta del día, unos 10 minutos, en una sola práctica de practicar.js:
//   1. dos temas de la frontera de un eje: matemáticas una vez, español o integración la siguiente;
//   2. el repaso de lo que se está olvidando, de cualquier eje: practica.js ya lo mete en la sesión (repasoDe);
//   3. al terminar, si le quedan unos minutos, un caso de «Revisar a la IA», opcional.
// Un eje por sesión y no uno de cada uno (Gemini Neon y Carbon, H1, confirmado con una medición): con un tema
// de cada eje, 5 de las 10 preguntas son de la escala global y el detector de caídas (CUSUM, nMin = 6, se
// reinicia en cada sesión) nunca podía avisar. Alternando, el alumno practica todas las habilidades en dos
// días y el CUSUM sigue vivo en los días de matemáticas. Cambiar el eje de hoy es un toque.
// Se elige poco, pero no se quita la libertad: «Practicar otra cosa» vuelve al inicio, con todas las opciones.
// Al terminar dice «Listo por hoy» y no invita a seguir: sin puntos, sin confeti, sin sonidos.
//
// No reescribe la práctica: usa abrirPractica(raiz, { preferidos: [mat, esp] }), que ya mezcla un tema de
// cada eje, y sabe que se terminó porque practicar.js deja la sesión en aithena:practicas.

import { EJE, GRAFO, dominado, frontera, pDominio } from "./modelo.js";
import { objetivosDe, repasoDe, temasDeEspanol } from "./practica.js";
import { abrirPractica, cerrarPractica, modeloDelAlumno } from "./practicar.js";
import { claveDeAlumno } from "./motor.js";
import { guardarDia, htmlSemana, rachaDelAlumno, diaLocal } from "./racha.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const leer = (k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const nombre = (k) => GRAFO[k]?.nombre ?? k;
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export const EJES = [
  { eje: "ma", titulo: "Matemáticas" },
  { eje: "es", titulo: "Español" },
  // EJE() pone la lectura (L1-L6) con la integración: el nombre lo dice para que «Lectura» de la ruta cuadre.
  { eje: "int", titulo: "Lectura e integración" },
];

/** El eje de hoy: el contrario de la última ruta terminada; la primera vez, matemáticas. */
export const ejeDeHoy = (reg) => (reg?.eje === "ma" ? "es" : "ma");
export const NOMBRE_EJE = { ma: "matemáticas", es: "español" };

/** El título de un tema en la ruta: la lectura de la escala global (L1-L3) se llama lectura. */
export const tituloDe = (k) => (k[0] === "L" ? "Lectura" : EJE(k) === "ma" ? "Matemáticas" : EJE(k) === "es" ? "Español" : "Integración");

/**
 * El plan de hoy para un modelo y un eje: dos temas de la frontera de ese eje y, si hay, el tema ya acertado
 * que más se está olvidando (el mismo que practica.js meterá como repaso). Función pura.
 */
export function planDeHoy(m, ahora = Date.now(), { eje = "ma" } = {}) {
  let preferidos;
  if (eje === "es") {
    preferidos = temasDeEspanol(m);
  } else {
    // La frontera de la escala global mezcla matemáticas y lectura (L1-L3): primero un tema de matemáticas que
    // practica.js acepte (tiene generador); si todo está dominado, el de menos dominio. practica.js completa el
    // par con otro de la escala global, así que las 10 preguntas alimentan el CUSUM.
    const candidatos = frontera(m, { estricto: false }).filter((k) => EJE(k) === "ma");
    const mat = candidatos.find((k) => objetivosDe(m, [k]).includes(k))
      ?? Object.keys(GRAFO).filter((k) => EJE(k) === "ma").sort((a, b) => pDominio(m, a) - pDominio(m, b)).find((k) => objetivosDe(m, [k]).includes(k));
    preferidos = mat ? objetivosDe(m, [mat]) : objetivosDe(m, []);
  }
  // Los temas que de verdad abre practica.js con esos preferidos (en español puede ser uno solo al empezar).
  const temas = objetivosDe(m, preferidos);
  const repaso = repasoDe(m, { objetivos: temas, repasados: [] }, ahora);
  return { eje, temas, repaso, preferidos };
}

/**
 * Dominio por eje: cada tema dominado, en camino (ya practicado) o por empezar. Función pura. «Dominado» no
 * baja por olvido (ahora: null): lo olvidado vuelve como repaso, no como una marca que se apaga (Gemini Neon,
 * H3: un contador que baja es aversión a la pérdida encubierta).
 */
export function dominioPorEje(m) {
  return EJES.map(({ eje, titulo }) => {
    const temas = Object.keys(GRAFO).filter((k) => EJE(k) === eje).map((k) => {
      const estado = dominado(m, k, { ahora: null }) ? "dominado" : (m.nodos[k]?.n ?? 0) > 0 ? "camino" : "nuevo";
      return { k, nombre: nombre(k), estado };
    });
    return { eje, titulo, temas, dominados: temas.filter((t) => t.estado === "dominado").length, camino: temas.filter((t) => t.estado === "camino").length };
  });
}

/** ¿Este alumno terminó una práctica desde `inicio`? (practicar.js la guarda en aithena:practicas). */
export function terminoDesde(practicas, q, inicio) {
  const clave = claveDeAlumno(q?.grupo, q?.lista);
  return (practicas ?? []).some((p) => Number.isFinite(p?.fecha) && p.fecha >= inicio && claveDeAlumno(p.grupo, p.lista) === clave);
}

/** La frase de dominio de un eje: lo que ya tiene, nunca lo que le falta. */
export function textoEje(d) {
  if (d.dominados === 0 && d.camino === 0) return "por empezar";
  const partes = [];
  if (d.dominados) partes.push(d.dominados === 1 ? "1 tema dominado" : `${d.dominados} temas dominados`);
  if (d.camino) partes.push(`${d.camino} en camino`);
  return partes.join(", ");
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------

let raiz = null;
let opciones = {};
let R = null;
let montado = false;

const quien = () => leer("aithena:ultimo", {}) ?? {};

export function cerrarRuta() {
  // Quien sale a media práctica con «atrás» (la app cierra los módulos) no pierde el día: con 3 respuestas ya
  // cuenta (Gemini Neon, H2). La práctica terminada se marca en volver().
  if (R?.activo && R.pantalla === "practica" && (modeloDelAlumno(R.quien).respuestas ?? 0) - R.antes >= 3) guardarDia(R.quien);
  if (R) R.activo = false;
}

/** Abre «Tu práctica de hoy». `alSalir` vuelve al inicio; `alRevisar` abre un caso de «Revisar a la IA». */
export function abrirRuta(nodo, { alSalir, alRevisar } = {}) {
  raiz = nodo;
  opciones = { alSalir: alSalir ?? (() => {}), alRevisar: alRevisar ?? null };
  const reg = rachaDelAlumno(quien());
  R = { activo: true, pantalla: "plan", quien: quien(), aviso: null, eje: ejeDeHoy(reg) };
  if (reg.ruta === diaLocal()) { R.pantalla = "listo"; R.eje = reg.eje ?? "ma"; }
  if (!montado) {
    montado = true;
    raiz.addEventListener("click", alClic);
  }
  pintar();
}

function alClic(ev) {
  const b = ev.target.closest?.("[data-r]");
  if (!b || !R?.activo) return;
  switch (b.dataset.r) {
    case "empezar": empezar(); break;
    case "cambiar": R.eje = R.eje === "ma" ? "es" : "ma"; R.aviso = null; pintar(); break;
    case "revisar": R.activo = false; opciones.alRevisar?.(); break;
    case "salir": R.activo = false; opciones.alSalir(); break;
    case "otra": R.activo = false; opciones.alSalir(); break;
  }
}

function empezar() {
  const m = modeloDelAlumno(R.quien);
  const plan = planDeHoy(m, Date.now(), { eje: R.eje });
  R.inicio = Date.now();
  R.antes = m.respuestas ?? 0;
  R.plan = plan;
  R.pantalla = "practica";
  abrirPractica(raiz, { preferidos: plan.preferidos, alSalir: volver });
  // La pantalla de entrada de la práctica repite lo que la ruta ya explicó: se entra directo a la primera pregunta.
  raiz.querySelector('[data-p="empezar"]')?.click();
}

function volver() {
  if (!R?.activo) return;
  cerrarPractica();
  if (terminoDesde(leer("aithena:practicas", []), R.quien, R.inicio)) {
    guardarDia(R.quien, Date.now(), { ruta: true, eje: R.eje });
    R.pantalla = "listo";
  } else {
    // Quien sale a media práctica no pierde el día: con 3 respuestas ya cuenta (Gemini Neon, H2).
    if ((modeloDelAlumno(R.quien).respuestas ?? 0) - R.antes >= 3) guardarDia(R.quien);
    R.pantalla = "plan";
    R.aviso = "Lo que contestaste ya cuenta. Puedes seguir cuando quieras.";
  }
  pintar();
}

function htmlDominio(m) {
  const ejes = dominioPorEje(m);
  // Un alumno que todavía no practica nada no ve una lista de «por empezar»: la sección aparece con lo primero.
  if (ejes.every((d) => d.dominados === 0 && d.camino === 0)) return "";
  const filas = ejes.map((d) => {
    // Solo lo que ya tocó: sin la fila completa de temas pendientes que le recuerde todo lo que falta (H3).
    const marcas = d.temas.filter((t) => t.estado !== "nuevo").map((t) => `<span class="tema-marca ${t.estado}" title="${esc(t.nombre)}"></span>`).join("");
    return `<li><span class="dominio-eje">${d.titulo}</span><span class="dominio-texto">${textoEje(d)}</span><span class="dominio-marcas" aria-hidden="true">${marcas}</span></li>`;
  }).join("");
  return `<section class="ruta-dominio" aria-label="Tu avance por área">
      <h2>Tu avance</h2>
      <ul>${filas}</ul>
      <p class="sub">Cada marca es un tema que ya tocaste. Llena: dominado. Con borde: en camino.</p>
    </section>`;
}

function pintar() {
  if (!R?.activo || !raiz) return;
  const m = modeloDelAlumno(R.quien);
  const semana = htmlSemana(rachaDelAlumno(R.quien));
  if (R.pantalla === "listo") {
    raiz.innerHTML = `<div class="ruta">
      <span class="etiqueta">Tu práctica de hoy</span>
      <h1>Listo por hoy</h1>
      <p>Practicaste ${NOMBRE_EJE[R.eje]}${R.plan?.repaso ? ", con repaso de lo que se estaba olvidando" : ""}. Lo que viste vuelve cuando toque repasarlo; la próxima vez toca ${NOMBRE_EJE[R.eje === "ma" ? "es" : "ma"]}.</p>
      ${semana}
      ${opciones.alRevisar ? `<div class="tarjeta ruta-extra"><p><strong>Si te quedan unos minutos:</strong> revisa la respuesta de una IA y encuentra su error.</p>
        <button type="button" class="boton" data-r="revisar">Revisar a la IA</button></div>` : ""}
      ${htmlDominio(m)}
      <div class="acciones"><button type="button" class="boton principal" data-r="salir">Volver al inicio</button></div>
    </div>`;
  } else {
    const plan = planDeHoy(m, Date.now(), { eje: R.eje });
    const otro = R.eje === "ma" ? "es" : "ma";
    const pasos = [
      ...plan.temas.map((k, i) => `<li><strong>${tituloDe(k)}:</strong> ${esc(minus(nombre(k)))}${i === 0 ? '<span class="sub">lo que sigue para ti</span>' : ""}</li>`),
      plan.repaso && `<li><strong>Repaso:</strong> ${esc(minus(nombre(plan.repaso)))}<span class="sub">se te está olvidando; va mezclado</span></li>`,
    ].filter(Boolean).join("");
    raiz.innerHTML = `<div class="ruta">
      <span class="etiqueta">Tu práctica de hoy</span>
      <h1>Unos 10 minutos de ${NOMBRE_EJE[R.eje]}</h1>
      <p class="sub">Un día matemáticas y el siguiente español: así practicas todo en la semana.</p>
      ${R.aviso ? `<p class="aviso info" role="status">${esc(R.aviso)}</p>` : ""}
      <ol class="ruta-pasos">${pasos}</ol>
      <div class="acciones"><button type="button" class="boton principal ancho" data-r="empezar">Empezar</button>
        <button type="button" class="boton texto" data-r="cambiar">Hoy prefiero ${NOMBRE_EJE[otro]}</button></div>
      ${semana}
      ${htmlDominio(m)}
      <div class="acciones"><button type="button" class="boton texto" data-r="otra">Practicar otra cosa</button></div>
    </div>`;
  }
  raiz.querySelector("h1")?.focus?.();
  window.scrollTo?.(0, 0);
}

