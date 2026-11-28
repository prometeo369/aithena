// practicar.js: la pantalla de la práctica corta (lógica en practica.js). Toma el <main> de la app y lo
// devuelve al salir, con sus propios atributos de eventos (data-p, data-pv) para no cruzarse con app.js.
//
// El modelo del alumno se guarda en este teléfono después de cada respuesta (aithena:modelo:GRUPO:LISTA):
// si cierra a media práctica, lo contestado ya cuenta.

import { GRAFO } from "./modelo.js";
import { POR_SESION, claveModelo, fusionarDiagnostico, modeloDesdeDiagnostico, objetivosDe, responderItem, resumenSesion, sesionNueva, siguienteItem } from "./practica.js";
import { microHistoria } from "./historia.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
// Una cuenta no se parte entre renglones: «4» al final de uno y «× 12 = 48» en el siguiente se leía mal
// (auditorías de Neon y Carbon, 28-nov). Los espacios alrededor de cada operador pasan a no separables.
const sinCortes = (s) => String(s ?? "").replace(/ ([×÷+−=]) /g, " $1 ");
const leer =(k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const PRACTICAS = "aithena:practicas";

let raiz = null;
let salir = null;
let P = null;
let montado = false;
let reloj = null;

const quien = () => leer("aithena:ultimo", {}) ?? {};
const normal = (x) => ({ g: String(x?.grupo ?? "").trim().toUpperCase(), l: String(x?.lista ?? "").trim() });

/** El último diagnóstico de este alumno (misma regla que brujula.js: en un teléfono compartido, solo el suyo). */
function diagnosticoDe(q) {
  const { g, l } = normal(q);
  return leer("aithena:diagnosticos", []).filter((x) => String(x.grupo ?? "").trim().toUpperCase() === g && String(x.lista ?? "").trim() === l).slice(-1)[0] ?? null;
}

/** El modelo de este alumno: el guardado, o el de su último diagnóstico, o uno nuevo. */
export function modeloDelAlumno(q = quien()) {
  const guardado = leer(claveModelo(q.grupo, q.lista), null);
  if (guardado?.g && guardado?.nodos) return guardado;
  return modeloDesdeDiagnostico(diagnosticoDe(q));
}

/** brujula.js llama esto al cerrar un diagnóstico: el modelo del alumno toma las habilidades medidas. */
export function guardarDiagnosticoEnModelo(q, modeloDiagnostico) {
  const clave = claveModelo(q.grupo, q.lista);
  const guardado = leer(clave, null);
  return escribir(clave, fusionarDiagnostico(guardado?.g ? guardado : null, modeloDiagnostico));
}

/** Para el inicio: los temas de hoy, o null si este alumno no tiene ni diagnóstico ni práctica. */
export function temasDeHoy(q = quien()) {
  const guardado = leer(claveModelo(q.grupo, q.lista), null);
  const diag = diagnosticoDe(q);
  if (!guardado?.g && !diag) return null;
  const m = modeloDelAlumno(q);
  return objetivosDe(m, diag?.empezar ?? []);
}

export function cerrarPractica() {
  if (P) P.activo = false;
  if (reloj) { clearInterval(reloj); reloj = null; }
}

/** Solo lectura, para las pruebas de navegador: la pregunta en pantalla. */
export const itemActual = () => (P?.activo && P.pantalla === "item" ? { ...P.item } : null);

export function abrirPractica(nodo, { alSalir, semilla = null, preferidos = null } = {}) {
  raiz = nodo;
  salir = alSalir ?? (() => {});
  P = { activo: true, pantalla: "intro", semilla: Number.isInteger(semilla) ? semilla : null, preferidos };
  if (!montado) montar();
  pintar(true);
}

function empezar() {
  P.quien = quien();
  P.m = modeloDelAlumno(P.quien);
  const diag = diagnosticoDe(P.quien);
  const semilla = P.semilla ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  // Un tema pedido desde el mapa de conexiones o «Practicar español» va primero; si no, lo del diagnóstico.
  P.s = sesionNueva(P.m, { semilla, preferidos: P.preferidos ?? diag?.empezar ?? [] });
  siguiente();
}

function siguiente() {
  P.item = siguienteItem(P.s, P.m);
  P.valor = null;
  P.desde = Date.now();
  if (!P.item) { terminar(); return; }
  P.pantalla = "item";
  pintar(true);
}

function contestar(valor) {
  const segundos = Math.round((Date.now() - P.desde) / 1000);
  P.res = responderItem(P.s, P.m, P.item, valor, { segundos });
  escribir(claveModelo(P.quien.grupo, P.quien.lista), P.m);
  P.pantalla = "respuesta";
  pintar(true);
}

function terminar() {
  P.resumen = resumenSesion(P.s, P.m);
  const { g, l } = normal(P.quien);
  const h = leer(PRACTICAS, []);
  h.push({
    fecha: Date.now(), grupo: g, lista: l, respuestas: P.s.respuestas.length,
    bien: P.s.respuestas.filter((r) => r.y).length, temas: P.resumen.temas.map((t) => t.nodo),
    siguiente: P.resumen.siguiente, tema: P.resumen.tema, alertas: P.resumen.alertas, comprobaciones: P.s.respuestas.filter((r) => r.clase === "comprobacion").length,
  });
  escribir(PRACTICAS, h.slice(-40));
  P.pantalla = "fin";
  pintar(true);
}

function pausa() {
  P.pantalla = "pausa";
  P.hasta = Date.now() + 120000;
  pintar(true);
  if (reloj) clearInterval(reloj);
  reloj = setInterval(() => {
    const el = raiz?.querySelector("#p-reloj");
    if (!P?.activo || P.pantalla !== "pausa" || !el) { clearInterval(reloj); reloj = null; return; }
    const s = Math.max(0, Math.round((P.hasta - Date.now()) / 1000));
    el.textContent = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "Listo";
    if (!s) { clearInterval(reloj); reloj = null; }
  }, 1000);
}

const CLASE = { practica: "Práctica", repaso: "Repaso", comprobacion: "Comprobación" };
const nombre = (k) => GRAFO[k]?.nombre ?? k;
const conY = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0] ?? "");

const PANTALLAS = {
  intro() {
    const q = quien();
    const hoy = temasDeHoy(q);
    const m = modeloDelAlumno(q);
    const temas = hoy ?? objetivosDe(m);
    return `
      <span class="etiqueta">Práctica</span>
      <h1>Practicar lo que sigue</h1>
      <p>Diez preguntas cortas, unos 8 minutos. Hoy: <strong>${esc(conY(temas.map((k) => nombre(k).toLowerCase())))}</strong>.</p>
      <ul class="lista-plana">
        <li>Después de cada respuesta ves si salió y, si no, cómo se hace.</li>
        <li>De vez en cuando vuelve un tema que ya sabías y se te puede estar olvidando: así se queda.</li>
        <li>Si varias seguidas no salen, primero van tres de lo que ya sabes, para ver si es el tema o algo más. Nada de eso es una calificación.</li>
      </ul>
      ${hoy ? "" : '<div class="aviso info"><strong>Todavía no haces el diagnóstico.</strong>Sin él, la práctica empieza por lo más básico. Con él, empieza justo donde vas.</div>'}
      <button type="button" class="boton principal ancho" data-p="empezar">Empezar</button>
      <button type="button" class="boton texto" data-p="salir">Volver al inicio</button>`;
  },

  item() {
    const r = P.item;
    const n = P.s.respuestas.length + 1;
    const ej = r.ejemplo ? `
      <div class="tarjeta ejemplo-resuelto"><span class="etiqueta">Así se hace uno parecido</span>
        <p>${esc(r.ejemplo.enunciado)}</p>${r.ejemplo.dibujo ? `<figure class="visual">${r.ejemplo.dibujo}</figure>` : ""}
        <p><strong>${esc(sinCortes(r.ejemplo.solucion))}</strong></p></div>` : "";
    const cuerpo = r.tipo === "opcion"
      ? `<div class="opciones">${r.opciones.map((o, i) => `<button type="button" class="opcion" data-p="opcion" data-pv="${i}" aria-pressed="${P.valor === i}">${esc(o)}</button>`).join("")}</div>`
      : `<div class="campo"><label for="p-valor">Tu respuesta${r.unidad ? ` (${esc(r.unidad)})` : ""}</label>
          <input id="p-valor" type="text" inputmode="${r.signo ? "text" : "decimal"}" autocomplete="off" spellcheck="false" data-pi="valor" value="${esc(P.valor ?? "")}"></div>`;
    return `
      <div class="progreso-diag" aria-hidden="true"><span style="width:${Math.min(100, (100 * (n - 1)) / POR_SESION)}%"></span></div>
      <span class="etiqueta">${CLASE[r.clase]} · ${esc(nombre(r.nodo))}</span>
      ${ej}
      <p class="enunciado">${esc(r.enunciado)}</p>
      ${r.dibujo ? `<figure class="visual">${r.dibujo}</figure>` : ""}
      ${cuerpo}
      <div class="acciones">
        <button type="button" class="boton principal" data-p="revisar" ${P.valor === null || P.valor === "" ? "disabled" : ""}>Revisar</button>
        <button type="button" class="boton texto" data-p="nose">No sé</button>
      </div>`;
  },

  respuesta() {
    const { y, correcta, solucion, aviso, pausa } = P.res;
    const r = P.item;
    // Cada aviso se arma solo si toca: armarlos todos de una vez leía temas que todavía no existen.
    const nota = ({
      comprobar: () => '<div class="aviso info" role="status"><strong>Antes de seguir, tres de lo que ya sabes.</strong>Varias seguidas no salieron. Puede ser este tema o algo más general: estas tres lo distinguen.</div>',
      tema: () => `<div class="aviso bien" role="status"><strong>Lo básico lo tienes.</strong>Lo que cuesta es ${esc(nombre(P.s.tema[P.s.tema.length - 1]).toLowerCase())}, y eso se aprende. Lo que sigue llega con un ejemplo resuelto antes de cada pregunta. Tu nivel general no baja por este tema.</div>`,
      base: () => `<div class="aviso info" role="status"><strong>Esto también costó.</strong>Practicamos primero ${esc(nombre(P.s.objetivos[0]).toLowerCase())}: es la base de lo que seguía, y cada pregunta llega con un ejemplo resuelto. Si hoy no es buen momento, toma una pausa. Tu código para el docente lo dice, para que lo repasen juntos.</div>`,
      dominado: () => `<div class="aviso bien" role="status"><strong>${esc(nombre(r.nodo))}: ya te sale.</strong>Lo que sigue: ${esc(conY(P.s.objetivos.map((k) => nombre(k).toLowerCase())))}.</div>`,
    })[aviso]?.() ?? "";
    return `
      <span class="etiqueta">${CLASE[r.clase]} · ${esc(nombre(r.nodo))}</span>
      <p class="enunciado">${esc(r.enunciado)}</p>
      ${y ? '<div class="aviso bien" role="status"><strong>Bien.</strong></div>'
        : `<div class="aviso solucion" role="status"><strong>La respuesta es ${esc(sinCortes(correcta))}.</strong>${esc(sinCortes(solucion))}</div>
           ${r.dibujoSolucion ?? r.dibujo ? `<figure class="visual">${r.dibujoSolucion ?? r.dibujo}</figure>` : ""}`}
      ${microHistoria(r.nodo)}
      ${nota}
      <div class="acciones">
        <button type="button" class="boton principal" data-p="siguiente">Siguiente</button>
        ${pausa ? '<button type="button" class="boton" data-p="pausa">Pausa de dos minutos</button>' : ""}
      </div>`;
  },

  pausa() {
    return `
      <span class="etiqueta">Pausa</span>
      <h1>Dos minutos sin pantalla</h1>
      <p>Levántate, toma agua, platica con alguien. Cuando quieras, sigues donde ibas.</p>
      <p class="reloj-pausa" id="p-reloj" aria-live="off">2:00</p>
      <button type="button" class="boton principal" data-p="siguiente">Seguir</button>`;
  },

  fin() {
    const r = P.resumen;
    const temas = r.temas.map((t) => `<li><strong>${esc(t.nombre)}:</strong> ${t.bien} de ${t.total}. ${t.domina ? "Ya te sale." : t.subio ? "Vas subiendo." : "Sigue con este."} <span class="sub">Repásalo ${esc(t.repaso)}.</span></li>`).join("");
    return `
      <span class="etiqueta">Práctica terminada</span>
      <h1>Lo de hoy</h1>
      <ul class="lista-plana">${temas}</ul>
      ${r.tema.length ? `<p class="sub">Hubo un tramo difícil en ${esc(conY(r.tema.map((k) => nombre(k).toLowerCase())))} y lo básico salió bien: es cosa de practicar ese tema con ejemplos.</p>` : ""}
      ${r.alertas.length ? `<p class="sub">También costó ${esc(conY(r.alertas.map((a) => nombre(a.base).toLowerCase())))}, que ya dominabas. Tu código para el docente lo lleva, para que lo repasen juntos.</p>` : ""}
      <div class="tarjeta destacado"><p><strong>La próxima vez:</strong> ${esc(conY(r.siguiente.map((k) => nombre(k).toLowerCase())))}.</p></div>
      <div class="acciones">
        <button type="button" class="boton principal" data-p="otra">Otra ronda</button>
        <button type="button" class="boton texto" data-p="salir">Volver al inicio</button>
      </div>`;
  },
};

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!P?.activo) return;
    const b = ev.target.closest("[data-p]");
    if (!b || b.disabled) return;
    switch (b.dataset.p) {
      case "salir": cerrarPractica(); salir(); break;
      case "empezar": case "otra": empezar(); break;
      case "opcion": P.valor = Number(b.dataset.pv); pintar(false); break;
      case "revisar": contestar(P.valor); break;
      case "nose": contestar("no-se"); break;
      case "siguiente": siguiente(); break;
      case "pausa": pausa(); break;
      default: break;
    }
  });
  raiz.addEventListener("input", (ev) => {
    if (!P?.activo || ev.target.dataset?.pi !== "valor") return;
    P.valor = ev.target.value;
    const s = raiz.querySelector('[data-p="revisar"]');
    if (s) s.disabled = !P.valor.trim();
  });
  raiz.addEventListener("keydown", (ev) => {
    if (!P?.activo || ev.key !== "Enter" || ev.target.dataset?.pi !== "valor") return;
    ev.preventDefault();
    if (String(P.valor ?? "").trim()) contestar(P.valor);
  });
}

function pintar(cambio) {
  if (!P?.activo || !raiz) return;
  raiz.innerHTML = PANTALLAS[P.pantalla]();
  const estado = document.getElementById("estado");
  if (estado) estado.textContent = P.pantalla === "item" ? `Práctica · ${P.s.respuestas.length + 1} de ${POR_SESION}` : "Práctica";
  if (cambio) {
    window.scrollTo(0, 0);
    raiz.focus({ preventScroll: true });
    if (P.pantalla === "item") raiz.querySelector("#p-valor")?.focus();
  }
}
