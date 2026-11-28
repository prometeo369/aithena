// docente.js: el puente del teléfono del alumno al del docente, sin internet ni servidor, y el tablero que
// dice a quién juntar y con qué.
//
// - El alumno muestra un QR con una dirección de la app y su resumen en el fragmento (#docente=...). El
//   fragmento nunca sale del teléfono hacia un servidor. El docente lo escanea con la cámara de su teléfono;
//   si ya abrió AIthena antes en ese teléfono, la app se abre desde su copia y guarda el resumen, sin red.
// - El resumen lleva grupo, número de lista, por dónde empezar y cómo le fue en los retos y en los casos.
//   Nunca lleva lo que el alumno escribió.
// - El tablero no ordena alumnos por puntaje (el Plan de Estudio 2022 critica clasificar): propone grupos
//   de trabajo para la siguiente clase, que es lo que la evidencia dice que hace útiles los datos (nota 06).

import { GRAFO, azar } from "./modelo.js";
import { RETOS } from "./retos.js";
import { qrSvg } from "./qr.js";
import { claveDeAlumno } from "./motor.js";
import { diagnosticoNuevo, responder, resultado, siguienteReactivo } from "./diagnostico.js";
import { temasDeHoy } from "./practicar.js";
import { htmlAlumnoEnLinea, htmlDocenteEnLinea, manejarEnLinea } from "./sincronizar.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const TABLERO = "aithena:tablero";
const leer = (k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const aB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

/** El resumen compacto del alumno guardado en este teléfono. */
export function resumenAlumno() {
  const quien = leer("aithena:ultimo", {});
  const g = String(quien.grupo ?? "").trim().toUpperCase().slice(0, 12);
  const l = String(quien.lista ?? "").trim().slice(0, 4);
  // Solo lo de este alumno: en un teléfono compartido, el código no lleva lo de otro (auditoría de Carbon
  // F-05). Los registros viejos, sin grupo ni lista, no se mandan.
  const esDeEl = (x) => String(x.grupo ?? "").trim().toUpperCase() === g && String(x.lista ?? "").trim() === l;
  const diag = leer("aithena:diagnosticos", []).filter(esDeEl).slice(-1)[0] ?? null;
  const retos = leer("aithena:retos", []).filter(esDeEl).slice(-3);
  // La misma clave que el perfil de la app: «05» y «5» son el mismo alumno.
  const clave = claveDeAlumno(g, l);
  const regs = leer(`${clave}:registros`, []);
  const casos = Array.isArray(regs) ? regs : [];
  // Por dónde empezar hoy: el modelo del alumno, que la práctica va moviendo; sin práctica, el diagnóstico.
  const hoy = diag ? temasDeHoy(quien) : null;
  const suyas = leer("aithena:practicas", []).filter(esDeEl);
  const practicas = suyas.length;
  // La última práctica en que la comprobación falló: la base que costó y el tema que se practicaba (nota 03,
  // D8: un cambio amplio se le avisa al docente).
  const alerta = suyas.filter((x) => x.alertas?.length).slice(-1)[0];
  return {
    v: 1, g, l, t: Math.floor(Date.now() / 60000),
    d: diag ? { e: (hoy?.length ? hoy : diag.empezar ?? []).slice(0, 2), h: diag.huecoDeLectura ? 1 : 0, c: diag.cierre === "cansancio" ? 1 : 0 } : null,
    p: practicas,
    x: alerta ? alerta.alertas.slice(0, 2).map((a) => [a.nodo, a.base]) : undefined,
    r: retos.map((x) => [x.reto, x.veredictoOk ? 1 : 0, x.cuentasOk, x.cuentasTotal, x.lecturaOk ? 1 : 0, x.numerosUsados, x.numerosClave]),
    a: casos.length ? [casos.length, casos.filter((x) => x.acierto).length, casos.filter((x) => x.forma === "acepto_error").length, casos.filter((x) => x.forma === "falsa_alarma").length] : null,
  };
}

/** La dirección que lleva el QR. */
export function urlParaDocente(resumen, base = `${location.origin}${location.pathname}`) {
  return `${base}#docente=${aB64(JSON.stringify(resumen))}`;
}

/** Lee un resumen de una dirección (o de su fragmento). Devuelve el resumen validado o null. */
export function leerResumen(texto) {
  const m = String(texto ?? "").match(/#docente=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const r = JSON.parse(deB64(m[1]));
    if (r?.v !== 1 || typeof r.g !== "string" || typeof r.l !== "string") return null;
    return r;
  } catch {
    return null;
  }
}

/** Guarda en el tablero de este teléfono el resumen de un alumno (el más reciente gana). */
export function guardarEnTablero(r) {
  const t = leer(TABLERO, {});
  const k = `${r.g || "SIN-GRUPO"}:${r.l || "0"}`;
  if (!t[k] || (t[k].t ?? 0) <= r.t) t[k] = r;
  return escribir(TABLERO, t);
}

/** Si la app se abrió desde un QR de alumno, guarda el resumen y limpia la barra. Devuelve el resumen o null. */
export function recibirDesdeUrl() {
  const r = leerResumen(location.hash);
  if (!r) return null;
  guardarEnTablero(r);
  history.replaceState(null, "", location.pathname + location.search);
  return r;
}

export const alumnosDelTablero = () => Object.values(leer(TABLERO, {}));
export const borrarTablero = () => escribir(TABLERO, {});

/**
 * Un grupo de ejemplo para ver el tablero sin alumnos: ocho alumnos simulados que contestan el diagnóstico real
 * de la app (mismos generadores, mismo modelo, mismo resultado), con niveles distintos y dos que leen con más
 * trabajo que el que calculan. Van marcados (`ej: 1`, grupo «EJEMPLO») y se quitan con un botón.
 */
export function grupoDeEjemplo(ahora = Date.now()) {
  const perfiles = [[-1.6, 0], [-1.2, 0], [-0.9, 0], [-0.7, 2.5], [-0.1, 0], [0.3, 0], [0.9, 0], [1.4, 2.5]];
  return perfiles.map(([theta, lectura], i) => {
    const rng = azar(4242 + i);
    const dg = diagnosticoNuevo(9001 + i, ahora);
    let it;
    while ((it = siguienteReactivo(dg, ahora))) {
      const extra = lectura && (it.par === "texto" || it.nodo.startsWith("L")) ? lectura : 0;
      const P = it.c + (1 - it.c) / (1 + Math.exp(-(theta - extra - it.d)));
      responder(dg, it, rng() < P ? (it.tipo === "opcion" ? it.correcta : String(it.correcta)) : "no-se", { ahora });
    }
    const res = resultado(dg);
    return { v: 1, g: "EJEMPLO", l: String(i + 1), t: Math.floor(ahora / 60000), ej: 1, d: { e: res.empezar.slice(0, 2), h: res.huecoDeLectura ? 1 : 0, c: res.cierre === "cansancio" ? 1 : 0 }, p: 0, r: [], a: null };
  });
}
export function cargarEjemplo() {
  for (const r of grupoDeEjemplo()) guardarEnTablero(r);
}
export function quitarEjemplo() {
  const t = leer(TABLERO, {});
  for (const [k, v] of Object.entries(t)) if (v?.ej) delete t[k];
  return escribir(TABLERO, t);
}

/** Los grupos de trabajo para la siguiente clase. Puro: recibe los resúmenes. */
export function gruposDeTrabajo(alumnos) {
  const nombre = (a) => `${a.g ? `${a.g} · ` : ""}lista ${a.l || "?"}`;
  const porTema = new Map();
  for (const a of alumnos) {
    const k = a.d?.e?.[0];
    if (!k) continue;
    if (!porTema.has(k)) porTema.set(k, []);
    porTema.get(k).push(nombre(a));
  }
  const temas = [...porTema.entries()]
    .map(([k, quienes]) => ({ nodo: k, tema: GRAFO[k]?.nombre ?? k, quienes }))
    .sort((x, y) => (GRAFO[x.nodo]?.grado ?? 9) - (GRAFO[y.nodo]?.grado ?? 9));
  const lectura = alumnos.filter((a) => a.d?.h).map(nombre);
  const aceptan = alumnos.filter((a) => a.a && a.a[0] >= 4 && a.a[2] >= 2).map(nombre);
  const retos = RETOS.map((rt) => {
    const hechos = alumnos.flatMap((a) => (a.r ?? []).filter((x) => x[0] === rt.id));
    if (!hechos.length) return null;
    const pct = (f) => Math.round((100 * hechos.filter(f).length) / hechos.length);
    return { id: rt.id, titulo: rt.titulo, n: hechos.length, ia: pct((x) => x[1]), cuentas: pct((x) => x[2] === x[3]), lectura: pct((x) => x[4]), numeros: pct((x) => x[5] === x[6]) };
  }).filter(Boolean);
  const sinDiagnostico = alumnos.filter((a) => !a.d).map(nombre);
  const repasar = alumnos.filter((a) => Array.isArray(a.x) && a.x.length).map((a) => ({
    quien: nombre(a), base: GRAFO[a.x[0][1]]?.nombre ?? a.x[0][1], tema: GRAFO[a.x[0][0]]?.nombre ?? a.x[0][0],
  }));
  return { temas, lectura, aceptan, retos, sinDiagnostico, repasar };
}

// ---------------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------------

let raiz = null;
let salir = null;
let D = null;
let montado = false;

/** La app llama esto al cambiar de pantalla: el módulo deja de pintar y de escuchar. */
export function cerrarDocente() {
  if (D) D.activo = false;
}

/** Pantalla del alumno: su código para el docente. */
export function abrirMiCodigo(nodo, { alSalir } = {}) {
  raiz = nodo; salir = alSalir ?? (() => {});
  D = { activo: true, pantalla: "codigo" };
  if (!montado) montar();
  pintar();
}

/** Pantalla del docente: el tablero, con el aviso del alumno recién recibido si lo hay. */
export function abrirTablero(nodo, { alSalir, recibido = null } = {}) {
  raiz = nodo; salir = alSalir ?? (() => {});
  D = { activo: true, pantalla: "tablero", recibido };
  if (!montado) montar();
  pintar();
}

const PANTALLAS = {
  codigo() {
    const r = resumenAlumno();
    if (!r.g && !r.l) {
      return `<h1>Mi código para el docente</h1>
        <div class="aviso pista"><strong>Primero escribe tu grupo y tu número de lista</strong>en el inicio, para que tu docente sepa de quién es.</div>
        <button type="button" class="boton" data-d="salir">Volver al inicio</button>`;
    }
    const url = urlParaDocente(r);
    let qr;
    try { qr = qrSvg(url, { ecl: "M", etiqueta: "Código QR con tu avance" }); } catch { qr = '<p class="aviso error">Tu resumen no cabe en un código. Avísale a tu docente.</p>'; }
    return `
      <span class="etiqueta">Grupo ${esc(r.g || "sin grupo")} · lista ${esc(r.l || "?")}</span>
      <h1>Mi código para el docente</h1>
      <div class="qr-marco">${qr}</div>
      <p>Tu docente lo escanea con la cámara de su teléfono. No necesita internet si ya abrió AIthena antes en su teléfono.</p>
      <p class="sub">Solo lleva tu grupo, tu número de lista, por dónde empezar y cómo te fue en los retos y los casos. Nunca lleva lo que escribiste.</p>
      <div class="acciones">
        <button type="button" class="boton" data-d="copiar">Copiar el enlace</button><span id="d-copiado" class="sub" aria-live="polite"></span>
      </div>
      ${htmlAlumnoEnLinea()}
      <button type="button" class="boton texto" data-d="salir">Volver al inicio</button>`;
  },

  tablero() {
    const alumnos = alumnosDelTablero();
    const g = gruposDeTrabajo(alumnos);
    const recibido = D.recibido ? `<div class="aviso bien"><strong>Recibido: ${esc(D.recibido.g || "sin grupo")}, lista ${esc(D.recibido.l || "?")}.</strong>Ya está en tu tablero.</div>` : "";
    const lista = (xs) => xs.map(esc).join(", ");
    const ejemplo = alumnos.some((a) => a.ej);
    const practicaron = alumnos.filter((a) => !a.ej && a.p > 0).length;
    const reales = alumnos.filter((a) => !a.ej).length;
    return `
      ${recibido}
      ${ejemplo ? '<div class="aviso info"><strong>Hay un grupo de ejemplo en este tablero.</strong>Los alumnos del grupo «EJEMPLO» son simulados: contestaron el mismo diagnóstico de la app, pero no son alumnos reales.</div>' : ""}
      <span class="etiqueta">Tablero del docente</span>
      <h1>Tu grupo, para la siguiente clase</h1>
      <p class="sub">Alumnos recibidos en este teléfono: ${alumnos.length}. Pide a cada alumno que abra «Mi código para el docente» y escanéalo con tu cámara.</p>
      ${g.temas.length ? `<div class="tarjeta"><span class="etiqueta">Junta a estos alumnos</span>
        <ul class="lista-plana">${g.temas.map((t) => `<li><strong>${esc(t.tema)}:</strong> ${lista(t.quienes)}. <span class="sub">15 minutos con un ejemplo resuelto de este tema y luego que lo expliquen en voz alta.</span></li>`).join("")}</ul></div>` : ""}
      ${g.repasar.length ? `<div class="tarjeta"><span class="etiqueta">Repasar la base con calma</span><ul class="lista-plana">${g.repasar.map((r) => `<li><strong>${esc(r.quien)}:</strong> al practicar ${esc(r.tema.toLowerCase())} también le costó ${esc(r.base.toLowerCase())}, que ya dominaba.</li>`).join("")}</ul><p class="sub">Puede ser olvido o un mal momento: pregúntale cómo va y repasen juntos la base antes de seguir.</p></div>` : ""}
      ${g.lectura.length ? `<div class="tarjeta"><span class="etiqueta">Practicar leer el problema antes de calcular</span><p>${lista(g.lectura)}.</p><p class="sub">Les salió la cuenta sola, no la misma cuenta dentro de un texto. Lean juntos qué se pregunta y qué dato sobra antes de calcular.</p></div>` : ""}
      ${g.aceptan.length ? `<div class="tarjeta"><span class="etiqueta">Practicar comprobar antes de creerle a la IA</span><p>${lista(g.aceptan)}.</p><p class="sub">Proyecta un caso con error y pídeles la jugada de verificación antes de decidir.</p></div>` : ""}
      ${g.retos.length ? `<div class="tarjeta"><span class="etiqueta">Retos integradores</span><ul class="lista-plana">${g.retos.map((r) => `<li><strong>${esc(r.titulo)}</strong> (${r.n}): revisar a la IA ${r.ia} %, cuentas completas ${r.cuentas} %, lectura precisa ${r.lectura} %, escribieron con sus números ${r.numeros} %.</li>`).join("")}</ul></div>` : ""}
      ${g.sinDiagnostico.length ? `<p class="sub">Sin diagnóstico todavía: ${lista(g.sinDiagnostico)}.</p>` : ""}
      ${reales ? `<p class="sub">Han practicado en su teléfono: ${practicaron} de ${reales}.</p>` : ""}
      ${alumnos.length ? "" : '<div class="tarjeta"><p>Todavía no hay alumnos en este teléfono.</p></div>'}
      <div class="tarjeta">
        <div class="campo"><label for="d-enlace">¿El código se abrió en otro navegador? Pega aquí el enlace del alumno</label>
          <input id="d-enlace" type="text" autocomplete="off" spellcheck="false" placeholder="https://…#docente=…"></div>
        <button type="button" class="boton" data-d="pegar">Agregar al tablero</button> <span id="d-pegado" class="sub" aria-live="polite"></span>
      </div>
      ${htmlDocenteEnLinea()}
      <div class="acciones">
        <button type="button" class="boton texto" data-d="salir">Volver al inicio</button>
        ${ejemplo ? '<button type="button" class="boton texto" data-d="quitar-ejemplo">Quitar el grupo de ejemplo</button>' : '<button type="button" class="boton texto" data-d="ejemplo">Ver con un grupo de ejemplo (simulado)</button>'}
        ${alumnos.length ? '<button type="button" class="boton texto" data-d="borrar">Borrar los datos de este tablero</button>' : ""}
      </div>`;
  },
};

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!D?.activo) return;
    const b = ev.target.closest("[data-d]");
    if (!b) return;
    if (b.dataset.d === "salir") { D.activo = false; salir(); }
    else if (b.dataset.d.startsWith("s-")) manejarEnLinea(b.dataset.d, pintar).catch(() => {});
    else if (b.dataset.d === "copiar") {
      const url = urlParaDocente(resumenAlumno());
      const m = document.getElementById("d-copiado");
      const mano = () => { if (m) m.textContent = " No se pudo copiar solo."; };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => { if (m) m.textContent = " Copiado."; }, mano); else mano();
    } else if (b.dataset.d === "pegar") {
      // En iPhone, la cámara abre el QR en Safari y no en la app instalada, que guarda aparte: el docente
      // copia el enlace y lo pega aquí (auditoría de Carbon F-21).
      const r = leerResumen(document.getElementById("d-enlace")?.value ?? "");
      if (r) { guardarEnTablero(r); D.recibido = r; pintar(); }
      else { const m = document.getElementById("d-pegado"); if (m) m.textContent = " Ese enlace no trae un código de AIthena."; }
    } else if (b.dataset.d === "ejemplo") {
      cargarEjemplo(); D.recibido = null; pintar();
    } else if (b.dataset.d === "quitar-ejemplo") {
      quitarEjemplo(); D.recibido = null; pintar();
    } else if (b.dataset.d === "borrar") {
      if (window.confirm("¿Borrar todos los alumnos de este tablero? Solo se borra en este teléfono.")) { borrarTablero(); D.recibido = null; pintar(); }
    }
  });
}

function pintar() {
  if (!D?.activo || !raiz) return;
  raiz.innerHTML = PANTALLAS[D.pantalla]();
  const estado = document.getElementById("estado");
  if (estado) estado.textContent = D.pantalla === "tablero" ? "Docente" : "Mi código";
  window.scrollTo(0, 0);
}
