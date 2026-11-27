// brujula.js: la pantalla del diagnóstico inicial y del mapa de habilidades. Toma el <main> de la app y lo
// devuelve al salir, con sus propios atributos de eventos (data-b, data-bv) para no cruzarse con app.js.
//
// Lo que se le dice al alumno: por dónde empezar, nunca un grado ni un puntaje (el Plan de Estudio 2022
// critica clasificar alumnos; nota 04). Lo que no se pregunta: cómo llegó hoy, sueño, hambre o ánimo; son
// datos sensibles de un menor y el estado del día se ve en sus propias respuestas (nota 01).

import { GRAFO } from "./modelo.js";
import { diagnosticoNuevo, responder, resultado, siguienteReactivo } from "./diagnostico.js";
import { guardarDiagnosticoEnModelo } from "./practicar.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const GUARDADO = "aithena:diagnosticos";

let raiz = null;
let salir = null;
let abrirRetosCb = null;
let abrirPracticaCb = null;
let B = null;
let montado = false;

function leer(k, def) {
  try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; }
}
function escribir(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento: no se guarda */ }
}

/** La app llama esto al cambiar de pantalla: el módulo deja de pintar y de escuchar. */
export function cerrarBrujula() {
  if (B) B.activo = false;
}

/** Solo lectura, para las pruebas de navegador: el reactivo en pantalla. */
export const reactivoActual = () => (B?.activo && B.pantalla === "reactivo" ? { ...B.reactivo } : null);

const normalGrupo = (g) => String(g ?? "").trim().toUpperCase();
const normalLista = (l) => String(l ?? "").trim();

/**
 * El último diagnóstico de este alumno (grupo y lista del inicio) guardado en este teléfono. En un teléfono
 * compartido no se muestra el de otro (auditoría de Carbon F-05).
 */
export function ultimoDiagnostico(quien = leer("aithena:ultimo", {})) {
  const g = normalGrupo(quien?.grupo);
  const l = normalLista(quien?.lista);
  return leer(GUARDADO, []).filter((x) => normalGrupo(x.grupo) === g && normalLista(x.lista) === l).slice(-1)[0] ?? null;
}

export function abrirBrujula(nodo, { alSalir, alRetos, alPracticar, semilla = null } = {}) {
  raiz = nodo;
  salir = alSalir ?? (() => {});
  abrirRetosCb = alRetos ?? null;
  abrirPracticaCb = alPracticar ?? null;
  B = { activo: true, pantalla: "intro", semilla: Number.isInteger(semilla) ? semilla : null };
  if (!montado) montar();
  pintar(true);
}

function empezar() {
  const semilla = B.semilla ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  B.dg = diagnosticoNuevo(semilla);
  siguiente();
}

function siguiente() {
  B.reactivo = siguienteReactivo(B.dg);
  B.valor = null;
  B.desde = Date.now();
  if (!B.reactivo) { cerrar(); return; }
  B.pantalla = "reactivo";
  pintar(true);
}

function contestar(valor) {
  const segundos = Math.round((Date.now() - B.desde) / 1000);
  responder(B.dg, B.reactivo, valor, { segundos });
  siguiente();
}

function cerrar() {
  B.res = resultado(B.dg);
  const quien = leer("aithena:ultimo", {});
  const reg = {
    fecha: Date.now(), grupo: normalGrupo(quien.grupo), lista: normalLista(quien.lista),
    theta: B.res.theta, se: B.res.se, reactivos: B.res.reactivos, cierre: B.res.cierre,
    empezar: B.res.empezar, avanzado: B.res.avanzado, huecoDeLectura: B.res.huecoDeLectura,
    mapa: B.res.mapa.map((m) => ({ nodo: m.nodo, P: Math.round(m.P * 100) / 100, estado: m.estado, visto: m.visto })),
    lecturaMapa: B.res.lecturaMapa.map((m) => ({ nodo: m.nodo, P: Math.round(m.P * 100) / 100, estado: m.estado, visto: m.visto })),
    segundosMediana: mediana(B.dg.respuestas.map((r) => r.segundos).filter((x) => x !== null)),
  };
  const h = leer(GUARDADO, []);
  h.push(reg);
  escribir(GUARDADO, h.slice(-20));
  // La práctica sigue desde aquí: el modelo del alumno toma lo que midió el diagnóstico.
  guardarDiagnosticoEnModelo(quien, B.dg.modelo);
  B.pantalla = "mapa";
  pintar(true);
}

function mediana(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

const NOMBRE_ESTADO = { domina: "Ya lo dominas", en_camino: "Vas en camino", por_aprender: "Todavía no" };

const PANTALLAS = {
  intro() {
    const ult = ultimoDiagnostico();
    return `
      <span class="etiqueta">Diagnóstico</span>
      <h1>¿Por dónde empiezas tú?</h1>
      <p>Unas 20 preguntas cortas de matemáticas y de lectura, en unos 12 minutos. Cada pregunta se ajusta a cómo vas: si aciertas, sube; si no, baja.</p>
      <ul class="lista-plana">
        <li>No es un examen y no tiene calificación.</li>
        <li>No vas a ver si acertaste en cada pregunta: al final ves tu mapa y por dónde empezar.</li>
        <li>Si no sabes una, toca «No sé». Eso también le sirve al mapa.</li>
        <li>Puedes usar tu cuaderno.</li>
      </ul>
      ${ult ? `<p class="sub">Tu último diagnóstico fue el ${new Date(ult.fecha).toLocaleDateString("es-MX")}.</p>` : ""}
      <button type="button" class="boton principal ancho" data-b="empezar">Empezar</button>
      <div class="acciones">
        ${ult ? '<button type="button" class="boton texto" data-b="ver-mapa">Ver mi último mapa</button>' : ""}
        <button type="button" class="boton texto" data-b="salir">Volver al inicio</button>
      </div>`;
  },

  reactivo() {
    const r = B.reactivo;
    const n = B.dg.respuestas.length + 1;
    const cuerpo = r.tipo === "opcion"
      ? `<div class="opciones">${r.opciones.map((o, i) => `<button type="button" class="opcion" data-b="opcion" data-bv="${i}" aria-pressed="${B.valor === i}">${esc(o)}</button>`).join("")}</div>`
      : `<div class="campo"><label for="b-valor">Tu respuesta${r.unidad ? ` (${esc(r.unidad)})` : ""}</label>
          <input id="b-valor" type="text" inputmode="${r.signo ? "text" : "decimal"}" autocomplete="off" spellcheck="false" data-bi="valor" value="${esc(B.valor ?? "")}"></div>`;
    return `
      <div class="progreso-diag" aria-hidden="true"><span style="width:${Math.min(100, (100 * (n - 1)) / 20)}%"></span></div>
      <span class="etiqueta">Pregunta ${n}</span>
      <p class="enunciado">${esc(r.enunciado)}</p>
      ${r.dibujo ? `<figure class="visual">${r.dibujo}</figure>` : ""}
      ${cuerpo}
      <div class="acciones">
        <button type="button" class="boton principal" data-b="siguiente" ${B.valor === null || B.valor === "" ? "disabled" : ""}>Siguiente</button>
        <button type="button" class="boton texto" data-b="nose">No sé</button>
      </div>`;
  },

  mapa() {
    const res = B.res ?? (() => {
      const u = ultimoDiagnostico();
      return u ? { ...u, mapa: u.mapa.map((m) => ({ ...m, nombre: GRAFO[m.nodo].nombre })) } : null;
    })();
    if (!res) return '<p>Todavía no hay un mapa.</p><button type="button" class="boton" data-b="salir">Volver</button>';
    const grupos = ["domina", "en_camino", "por_aprender"].map((e) => {
      const xs = res.mapa.filter((m) => m.estado === e);
      return xs.length ? `<div class="mapa-grupo mapa-${e}"><h3>${NOMBRE_ESTADO[e]}</h3><ul>${xs.map((m) => `<li>${esc(m.nombre ?? GRAFO[m.nodo].nombre)}${m.visto === false ? ' <span class="sub">(estimado, sin preguntar)</span>' : ""}</li>`).join("")}</ul></div>` : "";
    }).join("");
    const empezar = (res.empezar ?? []).map((k) => GRAFO[k].nombre);
    const lectura = (res.lecturaMapa ?? []).filter((m) => m.visto !== false);
    const grupoLectura = lectura.length ? `<div class="mapa-grupo mapa-lectura"><h3>Lectura</h3><ul>${lectura.map((m) => `<li>${esc(m.nombre ?? GRAFO[m.nodo].nombre)}: ${NOMBRE_ESTADO[m.estado].toLowerCase()}</li>`).join("")}</ul></div>` : "";
    return `
      <span class="etiqueta">Tu mapa</span>
      <h1>Por dónde empezar</h1>
      ${res.avanzado
        ? `<div class="tarjeta destacado"><p><strong>Vas muy bien en lo que medimos.</strong> Para seguir subiendo: ${esc(empezar.join(" y ").toLowerCase())}, y los retos integradores.</p></div>`
        : empezar.length ? `<div class="tarjeta destacado"><p><strong>Empieza por:</strong> ${esc(empezar.join(" y "))}.</p><p class="sub">Es lo que sigue justo después de lo que ya sabes.</p></div>` : '<div class="tarjeta destacado"><p><strong>Vas muy bien en lo que medimos.</strong> Lo siguiente son los retos integradores.</p></div>'}
      ${res.huecoDeLectura ? '<div class="aviso info"><strong>Una pista sobre ti:</strong>Resolviste la cuenta sola, pero el mismo problema con texto te costó más. Practica leer qué se pregunta y qué dato sobra: los retos integradores entrenan justo eso.</div>' : ""}
      ${res.cierre === "cansancio" ? '<div class="aviso pista"><strong>Paramos antes.</strong>Varias seguidas no salieron: puede ser que hoy no era el día. Tu mapa es un primer borrador; repítelo otro día.</div>' : ""}
      <div class="mapa">${grupos}${grupoLectura}</div>
      <p class="sub">Con 20 preguntas el mapa ubica tu punto de partida, pero no mide cada tema por separado: se afina mientras practicas.</p>
      <div class="acciones">
        ${abrirPracticaCb ? '<button type="button" class="boton principal" data-b="practicar">Practicar por dónde empiezo</button>' : ""}
        ${abrirRetosCb ? `<button type="button" class="boton${abrirPracticaCb ? "" : " principal"}" data-b="retos">Ir a los retos integradores</button>` : ""}
        <button type="button" class="boton texto" data-b="salir">Volver al inicio</button>
      </div>`;
  },
};

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!B?.activo) return;
    const b = ev.target.closest("[data-b]");
    if (!b || b.disabled) return;
    switch (b.dataset.b) {
      case "salir": B.activo = false; salir(); break;
      case "empezar": empezar(); break;
      case "ver-mapa": B.res = null; B.pantalla = "mapa"; pintar(true); break;
      case "opcion": B.valor = Number(b.dataset.bv); pintar(false); break;
      case "siguiente": contestar(B.valor); break;
      // «No sé» nunca puede coincidir con la opción 0: Number(null) daría 0.
      case "nose": contestar("no-se"); break;
      case "retos": B.activo = false; abrirRetosCb?.(); break;
      case "practicar": B.activo = false; abrirPracticaCb?.(); break;
      default: break;
    }
  });
  raiz.addEventListener("input", (ev) => {
    if (!B?.activo || ev.target.dataset?.bi !== "valor") return;
    B.valor = ev.target.value;
    const s = raiz.querySelector('[data-b="siguiente"]');
    if (s) s.disabled = !B.valor.trim();
  });
  raiz.addEventListener("keydown", (ev) => {
    if (!B?.activo || ev.key !== "Enter" || ev.target.dataset?.bi !== "valor") return;
    ev.preventDefault();
    if (String(B.valor ?? "").trim()) contestar(B.valor);
  });
}

function pintar(cambio) {
  if (!B?.activo || !raiz) return;
  raiz.innerHTML = PANTALLAS[B.pantalla]();
  const estado = document.getElementById("estado");
  if (estado) estado.textContent = B.pantalla === "reactivo" ? `Diagnóstico · pregunta ${B.dg.respuestas.length + 1}` : "Diagnóstico";
  if (cambio) {
    window.scrollTo(0, 0);
    raiz.focus({ preventScroll: true });
    if (B.pantalla === "reactivo") raiz.querySelector("#b-valor")?.focus();
  }
}
