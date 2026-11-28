// app.js: la interfaz del alumno. Toda la lógica (verdad, pruebas, puntos, selector) vive en motor.js;
// aquí solo se dibujan las pantallas y se guardan las respuestas.
import * as M from "./motor.js";
import { NOMBRE_PUNTAJE, calificarConClaude } from "./claude.js";
import { bloqueVisual } from "./visual.js";
import { abrirRetos, cerrarRetos } from "./modulos.js";
import { abrirBrujula, cerrarBrujula, ultimoDiagnostico } from "./brujula.js";
import { abrirMiCodigo, abrirTablero, alumnosDelTablero, cerrarDocente, recibirDesdeUrl } from "./docente.js";
import { abrirTaller, cerrarTaller } from "./taller.js";
import { abrirPractica, cerrarPractica, modeloDelAlumno, temasDeHoy } from "./practicar.js";
import { abrirCerebro, cerrarCerebro } from "./cerebro.js";
import { abrirTlacuache, cerrarTlacuache, montarCompanero } from "./tlacuache.js";
import { claveModelo, temasDeEspanol } from "./practica.js";
import { procesarCola } from "./lector.js";
import { GRAFO } from "./modelo.js";

const raiz = document.getElementById("app");
const barraEstado = document.getElementById("estado");

// Si algo truena antes de la primera pantalla (un navegador viejo, por ejemplo), se dice en pantalla en vez
// de dejar «Cargando…» para siempre (auditoría de Carbon, 26-nov). Un error de sintaxis en un módulo no
// llega aquí, porque el módulo no corre: eso solo lo atraparía un script clásico en index.html.
function falloAlCargar(detalle) {
  if (!raiz || !raiz.querySelector(".cargando")) return;
  raiz.innerHTML = '<div class="aviso error" role="alert"><strong>AIthena no pudo abrir en este navegador.</strong>'
    + "Actualiza el navegador o abre el enlace en otro teléfono. Detalle técnico: <span></span></div>";
  raiz.querySelector(".aviso span").textContent = String(detalle || "error desconocido");
}
window.addEventListener("error", (e) => falloAlCargar(e && e.message));
window.addEventListener("unhandledrejection", (e) => falloAlCargar(e && e.reason && (e.reason.message || String(e.reason))));

const E = {
  banco: null,
  perfil: null,
  clave: null,
  sesion: null,
  paso: null,
  pantalla: "inicio",
  previo: 0,
  c: null,
  aviso: null,
  area: "todo",
  grupo: "",
  lista: "",
  grupoSimulado: null,
  claveSesion: null,          // de quién es la sesión en memoria
  sinGuardar: false,          // el teléfono no dejó guardar alguna vez
  ocultarSimulados: false,    // el docente ocultó el grupo de ejemplo
};

// En lo que dura la ronda, estas pantallas son parte de un caso: «atrás» pregunta antes de salir.
const EN_RONDA = new Set(["previo", "leer", "estimacion", "caso", "prueba", "retro", "reparacion", "revelado"]);

const NOMBRE_NIVEL = { 1: "guiado", 2: "auditor", 3: "auditor solo" };
const ESQUEMAS_CON_ESTIMACION = new Set(["recalculo_o_extremo", "direccion"]);

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const almacen = {
  leer(clave) {
    try {
      const t = localStorage.getItem(clave);
      return t ? JSON.parse(t) : null;
    } catch {
      return null;
    }
  },
  /** Devuelve si se guardó. Si no (ventana privada, bloqueado o lleno), la ronda sigue y se avisa en pantalla. */
  escribir(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch {
      E.sinGuardar = true;
      return false;
    }
  },
  borrar(clave) {
    try {
      localStorage.removeItem(clave);
    } catch {
      // Sin almacenamiento: no hay nada que borrar.
    }
  },
};

function casoNuevo() {
  return {
    estimacion: null,
    veredicto: null,
    linea: null,
    confianza: null,
    pistaPedida: false,
    pistaJugada: null,
    intentos: [],
    respuestas: {},
    razon: null,
    razonCorrecta: null,
    explicacion: "",
    faltan: [],
    rep: null,
    repEleccion: null,
    repPiezas: [null, null],
    repFinal: null,
    repResultado: null,
    registro: null,
    primeraLectura: null,
    avisoArgumento: null,
    claude: null,
    borradores: {},
  };
}

function conSigno(n) {
  return n > 0 ? `+${n}` : n < 0 ? `${M.MENOS}${Math.abs(n)}` : "0";
}

function ir(pantalla) {
  cerrarModulos();
  E.pantalla = pantalla;
  E.aviso = null;
  if (pantalla !== "inicio") armarGuarda();
  render(true);
}

// ---------------------------------------------------------------------------
// Módulos (diagnóstico, retos, taller, código del alumno, tablero del docente)
// ---------------------------------------------------------------------------
//
// Cada módulo toma el <main> mientras está abierto y lo devuelve al salir. La app los apaga al cambiar de
// pantalla, y mientras uno está abierto la pantalla es «modulo»: «atrás» pregunta antes de salir.

function cerrarModulos() {
  cerrarRetos();
  cerrarBrujula();
  cerrarDocente();
  cerrarTaller();
  cerrarPractica();
  cerrarCerebro();
  cerrarTlacuache();
}

function abrirModulo(abrir, opciones = {}) {
  // El grupo y el número de lista identifican al alumno en todos los módulos (y en su código QR).
  almacen.escribir("aithena:ultimo", { grupo: E.grupo, lista: E.lista });
  cerrarModulos();
  E.pantalla = "modulo";
  E.aviso = null;
  E.paso = null;
  armarGuarda();
  barraEstado.textContent = "";
  abrir(raiz, { alSalir: volverAlInicio, ...opciones });
}

const abrirLosRetos = () => abrirModulo(abrirRetos);
const abrirLaPractica = () => abrirModulo(abrirPractica);

// ---------------------------------------------------------------------------
// Botón «atrás» del teléfono
// ---------------------------------------------------------------------------
//
// La app vive en una sola página: sin esto, «atrás» en Android sacaba al alumno de la app y tiraba la
// ronda en memoria (auditoría de Carbon, 26-nov). Fuera del inicio hay siempre una entrada de guarda en el
// historial; «atrás» la quita y la app decide: en la prueba vuelve a la respuesta de la IA (como «Cambiar»),
// a media ronda pregunta antes de salir, la hoja vuelve al tablero y lo demás vuelve al inicio. En el inicio,
// «atrás» sale de la app como siempre. La guarda no cambia la dirección, así que el enlace de proyector
// (?caso=...&proyector=1) se sigue pudiendo recargar.

function armarGuarda() {
  try {
    if (!history.state || history.state.aithena !== "guarda") history.pushState({ aithena: "guarda" }, "");
  } catch {
    // Sin historial (por ejemplo, dentro de un marco): «atrás» funciona como siempre.
  }
}

function volverAlInicio() {
  E.paso = null;
  // Al salir de un caso proyectado, la app vuelve a la letra normal y la recarga ya no lo reabre.
  document.body.classList.remove("proyector");
  if (location.search) history.replaceState(history.state, "", location.pathname);
  ir("inicio");
}

window.addEventListener("popstate", () => {
  // «Adelante» vuelve a la entrada de guarda: no hay nada que hacer, la guarda ya quedó puesta otra vez.
  if (!E.banco || (history.state && history.state.aithena === "guarda")) return;
  const p = E.pantalla;
  if (p === "inicio") {
    if (location.search) history.replaceState(history.state, "", location.pathname);
    history.back();
  } else if (p === "modulo") {
    if (window.confirm("¿Volver al inicio? Lo que no hayas terminado aquí se pierde.")) volverAlInicio();
    else armarGuarda();
  } else if (p === "prueba") {
    ir("caso");
  } else if (EN_RONDA.has(p)) {
    if (window.confirm("¿Salir de la ronda y volver al inicio? Los casos que ya cerraste quedan guardados.")) volverAlInicio();
    else armarGuarda();
  } else if (p === "hoja") {
    ir("docente");
  } else {
    volverAlInicio();
  }
});

// ---------------------------------------------------------------------------
// Flujo
// ---------------------------------------------------------------------------

/** La clave del alumno del formulario («05» y «5» son la misma lista, ver M.claveDeAlumno). */
function claveDelFormulario() {
  const clave = M.claveDeAlumno(E.grupo, E.lista);
  // Antes «05» y «5» abrían dos perfiles. Lo guardado con la clave de antes pasa a la nueva si esta está vacía.
  const vieja = claveVieja();
  if (vieja !== clave && almacen.leer(vieja) && !almacen.leer(clave)) {
    for (const sufijo of ["", ":registros", ":pendiente"]) {
      const v = almacen.leer(vieja + sufijo);
      if (v !== null && almacen.escribir(clave + sufijo, v)) almacen.borrar(vieja + sufijo);
    }
  }
  return clave;
}

/** La clave como se armaba antes del 27-nov, sin quitar los ceros a la izquierda del número de lista. */
function claveVieja() {
  const grupo = (E.grupo || "").trim().toUpperCase().replace(/:/g, "-") || "SIN-GRUPO";
  const lista = (E.lista || "").trim().replace(/:/g, "-") || "0";
  return `aithena:perfil:${grupo}:${lista}`;
}

function historialGuardado(clave) {
  const h = clave ? almacen.leer(`${clave}:registros`) : null;
  return Array.isArray(h) ? h : [];
}

function historial() {
  if (!E.clave) return E.sesion?.registros ?? [];
  const guardado = historialGuardado(E.clave);
  // Si el teléfono no dejó guardar, los casos de esta ronda siguen contando para «tus patrones».
  const deLaRonda = E.sesion && !E.sesion.fija && E.claveSesion === E.clave ? E.sesion.registros : [];
  const faltan = deLaRonda.filter((r) => !guardado.some((x) => x.cuando === r.cuando && x.id === r.id));
  return [...guardado, ...faltan];
}

/**
 * Un caso que quedó abierto (la página se recargó o el alumno salió de la ronda) después de evaluar su
 * primer intento se cierra con ese intento: recargar ya no borra un fallo (ver M.cerrarPendiente).
 */
function cerrarLoPendiente(clave) {
  const pendiente = almacen.leer(`${clave}:pendiente`);
  if (!pendiente) return;
  const hecho = M.cerrarPendiente(E.banco, almacen.leer(clave), pendiente);
  if (hecho) {
    almacen.escribir(clave, hecho.perfil);
    const h = historialGuardado(clave);
    h.push({ ...hecho.registro, cuando: pendiente.cuando ?? new Date().toISOString(), estimacion: pendiente.estimacion ?? null });
    almacen.escribir(`${clave}:registros`, h.slice(-500));
  }
  almacen.borrar(`${clave}:pendiente`);
}

/**
 * Al evaluar el primer intento ya quedan decididos los puntos, el nivel y el repaso del caso. Se guardan el
 * perfil de la sesión y el caso pendiente, para cerrarlo con ese intento si la página se recarga antes de
 * terminarlo (auditoría de Carbon, 26-nov).
 */
function guardarPendiente() {
  const s = E.sesion;
  if (!E.clave || !s || s.fija || !s.actual) return;
  const c = E.c;
  almacen.escribir(E.clave, s.perfil);
  almacen.escribir(`${E.clave}:pendiente`, {
    id: s.actual.caso.id,
    nivel: s.actual.nivel,
    motivo: s.actual.motivo,
    repetido: s.actual.repetido,
    confianza: c.confianza,
    intento: c.intentos[0],
    pistaPedida: c.pistaPedida,
    razonCorrecta: c.razonCorrecta,
    explicacion: c.explicacion,
    primeraLectura: c.primeraLectura,
    estimacion: c.estimacion,
    sesion: s.perfil.sesiones,
    casos_antes: s.perfil.sesion_abierta ? s.perfil.sesion_abierta.casos : null,
    ahora: s.ahora,
    cuando: new Date().toISOString(),
  });
}

/** Alumnos guardados en este dispositivo más el grupo simulado, para el tablero del docente. */
function grupoDelTablero() {
  const locales = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k && k.match(/^aithena:perfil:(.+):([^:]+)$/);
      if (!m || m[2] === "registros" || m[2] === "pendiente") continue;
      const hist = almacen.leer(`${k}:registros`) ?? [];
      if (!hist.length) continue;
      locales.push({ nombre: `${m[1] === "SIN-GRUPO" ? "" : `${m[1]} · `}lista ${m[2]}`, historial: hist, perfil: almacen.leer(k), local: true });
    }
  } catch {
    // Sin almacenamiento: solo el grupo simulado.
  }
  // El docente puede ocultar el grupo de ejemplo y ver solo a los alumnos de este dispositivo.
  if (E.ocultarSimulados) return { alumnos: locales, simulados: 0, locales: locales.length };
  if (!E.grupoSimulado) E.grupoSimulado = M.grupoSimulado(E.banco, { alumnos: 44 });
  return { alumnos: [...locales, ...E.grupoSimulado], simulados: E.grupoSimulado.length, locales: locales.length };
}

/**
 * Empieza una ronda. Con la clave del formulario, primero se cierra un caso que quedó a medias y, si hay una
 * ronda abierta, se retoma con sus casos ya cerrados (M.crearSesion con `historial`).
 */
function empezar(demo) {
  if (demo) {
    E.clave = null;
    E.perfil = M.perfilNuevo();
    E.sesion = M.crearSesion(E.banco, E.perfil, { demo, semilla: Date.now() >>> 0, ahora: Date.now(), areas: areasElegidas() });
  } else {
    E.clave = claveDelFormulario();
    almacen.escribir("aithena:ultimo", { grupo: E.grupo, lista: E.lista });
    cerrarLoPendiente(E.clave);
    E.perfil = M.normalizarPerfil(almacen.leer(E.clave), E.banco);
    E.sesion = M.crearSesion(E.banco, E.perfil, {
      semilla: Date.now() >>> 0, ahora: Date.now(), areas: areasElegidas(), historial: historialGuardado(E.clave),
    });
  }
  E.claveSesion = E.clave;
  avanzar();
}

function avanzar() {
  E.paso = M.siguienteCaso(E.sesion);
  if (!E.paso) {
    ir("resumen");
    return;
  }
  E.c = casoNuevo();
  E.previo = 0;
  if (E.paso.previos.length) ir("previo");
  else entrarAlCaso();
}

function entrarAlCaso() {
  // En lectura, el alumno lee y contesta él primero, antes de ver la respuesta de la IA.
  if (M.esLectura(E.paso.caso) && E.c.intentos.length === 0 && E.c.primeraLectura === null) ir("leer");
  else if (ESQUEMAS_CON_ESTIMACION.has(E.paso.caso.evidencia.tipo) && E.c.intentos.length === 0) ir("estimacion");
  else ir("caso");
}

function revisarPrueba() {
  const { caso, nivel } = E.paso;
  const c = E.c;
  c.avisoArgumento = null;
  // Un modelo que no se tocó no se rellena solo: falta completarlo y el intento no cuenta.
  const ev = M.evaluarIntento(caso, { veredicto: c.veredicto, linea: c.linea, prueba: c.respuestas }, { nivel, banco: E.banco });
  if (!ev.completo) {
    c.faltan = ev.faltan;
    render(false);
    document.querySelector(".campo.invalido input, .campo.invalido button")?.focus();
    return;
  }
  const pide = M.pedirRazonamiento(caso, c.veredicto, nivel);
  if (pide.razones.length && c.razon === null) {
    c.faltan = ["razon"];
    render(false);
    return;
  }
  c.avisoArgumento = M.revisarArgumento(caso, c.veredicto, nivel, c.explicacion);
  if (c.avisoArgumento) {
    c.faltan = ["explicacion"];
    render(false);
    document.getElementById("explicacion")?.focus();
    return;
  }
  c.faltan = [];
  if (c.intentos.length === 0 && nivel === 1 && c.veredicto === "error") {
    c.razonCorrecta = caso.razones[c.razon]?.correcta ?? null;
  }
  c.intentos.push(ev);
  if (c.intentos.length === 1) guardarPendiente();
  ir("retro");
}

/** Segundo intento: el veredicto y la prueba se eligen otra vez; la explicación se queda para corregirla. */
function otroIntento() {
  const c = E.c;
  c.veredicto = null;
  c.linea = null;
  c.respuestas = {};
  c.razon = null;
  c.borradores = {};
  c.avisoArgumento = null;
  c.faltan = [];
  ir("caso");
}

/**
 * Cambiar de «está bien» a «tiene error» (o al revés) cambia el formulario de la prueba. Lo escrito para cada
 * veredicto se guarda aparte y regresa al volver a él: antes un toque por accidente borraba la prueba y el
 * argumento sin aviso (auditoría de Carbon, 26-nov).
 */
function fijarVeredicto(veredicto, linea) {
  const c = E.c;
  c.avisoArgumento = null;
  if (c.veredicto && c.veredicto !== veredicto) {
    c.borradores[c.veredicto] = { respuestas: c.respuestas, explicacion: c.explicacion, razon: c.razon };
    const b = c.borradores[veredicto];
    c.respuestas = b ? b.respuestas : {};
    c.explicacion = b ? b.explicacion : "";
    c.razon = b ? b.razon : null;
  }
  c.veredicto = veredicto;
  c.linea = linea;
}

function despuesDeIntentos() {
  if (E.paso.caso.tiene_error) {
    E.c.rep = M.reparacion(E.paso.caso);
    ir("reparacion");
  } else {
    cerrar();
  }
}

function cerrar() {
  const c = E.c;
  c.registro = M.cerrarCaso(E.sesion, {
    confianza: c.confianza,
    intentos: c.intentos,
    pistaPedida: c.pistaPedida,
    razonCorrecta: c.razonCorrecta,
    explicacion: c.explicacion,
    reparacion: c.repResultado ? { linea: c.repResultado.lineaOk, final: c.repResultado.finalOk } : null,
    primeraLectura: c.primeraLectura,
  });
  const cuando = new Date().toISOString();
  c.registro.cuando = cuando;
  if (E.clave) {
    almacen.escribir(E.clave, E.sesion.perfil);
    const historial = historialGuardado(E.clave);
    historial.push({ ...c.registro, cuando, estimacion: c.estimacion });
    almacen.escribir(`${E.clave}:registros`, historial.slice(-500));
    almacen.borrar(`${E.clave}:pendiente`);
  }
  // Claude lee la explicación libre después de revelar. Si no hay servidor o red, no pasa nada más.
  if (c.explicacion.trim()) {
    c.claude = "pendiente";
    const clave = E.clave;
    // Cualquier falla inesperada termina en «no disponible», nunca en «Claude está leyendo…» para siempre.
    calificarConClaude({ caso: E.paso.caso, veredicto: c.veredicto, linea: c.linea, explicacion: c.explicacion }).catch(() => null).then((r) => {
      c.claude = r ?? "no";
      if (r && clave) {
        // Se busca el registro por su hora: si el alumno ya pasó a otro caso, no se pega al equivocado.
        const h = almacen.leer(`${clave}:registros`);
        const suyo = Array.isArray(h) ? h.find((x) => x.cuando === cuando && x.id === c.registro.id) : null;
        if (suyo) {
          suyo.claude = r;
          almacen.escribir(`${clave}:registros`, h);
        }
      }
      const slot = document.getElementById("claude");
      if (slot && E.c === c) slot.innerHTML = bloqueClaude(c.claude, Boolean(clave));
    }).catch(() => {});
  }
  ir("revelado");
}

/** `guardada`: la explicación quedó en el teléfono (ronda con grupo y lista; la demo y los enlaces no guardan). */
function bloqueClaude(estado, guardada) {
  if (estado === "pendiente") return '<p class="sub">Claude está leyendo tu explicación…</p>';
  if (estado && typeof estado === "object") {
    return `<span class="etiqueta">Lo que dice Claude de tu explicación</span>
      <p><strong>${esc(NOMBRE_PUNTAJE[estado.puntaje])}.</strong> ${esc(estado.motivo)}</p>
      <p class="sub">No cambia tus puntos: esos salen de tu prueba, que revisa el código.</p>`;
  }
  return `<p class="sub">El comentario de Claude no está disponible ahora.${guardada ? " Tu explicación queda guardada en este teléfono: tu docente la ve en el tablero de este dispositivo." : ""}</p>`;
}

// ---------------------------------------------------------------------------
// Piezas de las pantallas
// ---------------------------------------------------------------------------

function progreso() {
  const { numero, total } = E.paso;
  const marcas = Array.from({ length: total }, (_, i) => `<i class="${i < numero - 1 ? "hecho" : ""}"></i>`).join("");
  return `<div class="progreso" aria-hidden="true">${marcas}</div>`;
}

function lineasFijas(lineas, { marcar = null, tachar = null, correcta = null, notas = {} } = {}) {
  return lineas.map((t, i) => {
    const n = i + 1;
    const clases = ["linea"];
    if (tachar === n) clases.push("tachada", "marcada");
    else if (marcar === n) clases.push("marcada");
    if (correcta === n) clases.push("correcta");
    const nota = notas[n] ? `<span class="nota-linea ${notas[n].clase}">${esc(notas[n].texto)}</span>` : "";
    return `<div class="${clases.join(" ")}"><span class="linea-num">${n}</span><span><span class="linea-texto">${esc(t)}</span>${nota}</span></div>`;
  }).join("");
}

/**
 * El texto de un caso de lectura, una oración por renglón con su letra. Con `accion`, cada oración es
 * un botón (para la prueba); `marcada` resalta la elegida y `clave` las que deciden (al revelar).
 */
function bloqueTexto(caso, { accion = null, marcada = null, clave = [], titulo = "El texto" } = {}) {
  if (!M.esLectura(caso)) return "";
  const filas = caso.texto.map((t, i) => {
    const n = i + 1;
    const clases = ["oracion"];
    if (clave.includes(n)) clases.push("clave");
    const contenido = `<span class="oracion-letra">${M.letra(n)}</span><span>${esc(t)}</span>`;
    if (accion) {
      return `<button type="button" class="${clases.join(" ")}" data-accion="${accion}" data-valor="${n}" aria-pressed="${marcada === n}">${contenido}</button>`;
    }
    return `<div class="${clases.join(" ")}">${contenido}</div>`;
  }).join("");
  return `<div class="texto-lectura"><div class="burbuja-titulo">${esc(titulo)}</div>${filas}</div>`;
}

function burbujaIA(lineas, opciones = {}, titulo = "Respuesta de la IA") {
  return `<div class="burbuja"><div class="burbuja-titulo">${esc(titulo)}</div>${lineasFijas(lineas, opciones)}</div>`;
}

function botonOpcion(accion, valor, texto, activo, extra = "", detalle = "") {
  return `<button type="button" class="opcion" data-accion="${accion}" data-valor="${esc(valor)}" ${extra} aria-pressed="${activo ? "true" : "false"}">${esc(texto)}${detalle ? `<small>${esc(detalle)}</small>` : ""}</button>`;
}

function textoVeredicto(c) {
  return c.veredicto === "bien" ? "Está bien." : `Tiene un error en la línea ${c.linea}.`;
}

function campoDeFormulario(campo, valor, invalido) {
  const cls = `campo${invalido ? " invalido" : ""}`;
  const opcional = campo.requerido === false ? ' <span class="sub">(opcional si ya mostraste el error)</span>' : "";
  if (campo.tipo === "numero") {
    return `<div class="${cls}"><label for="f-${campo.id}">${esc(campo.etiqueta)}${opcional}</label>
      <input id="f-${campo.id}" type="text" autocomplete="off" spellcheck="false" placeholder="por ejemplo −3, 12 o 3/4" data-campo="${campo.id}" value="${esc(valor ?? "")}"></div>`;
  }
  if (campo.tipo === "fraccion") {
    const [a = "", b = ""] = valor ?? [];
    return `<div class="${cls}"><span class="rotulo">${esc(campo.etiqueta)}</span>
      <div class="campo-fraccion"><input type="text" inputmode="numeric" autocomplete="off" aria-label="${esc(campo.etiqueta)} numerador" data-campo="${campo.id}" data-parte="0" value="${esc(a)}">
      <span class="diagonal" aria-hidden="true">/</span>
      <input type="text" inputmode="numeric" autocomplete="off" aria-label="${esc(campo.etiqueta)} denominador" data-campo="${campo.id}" data-parte="1" value="${esc(b)}"></div></div>`;
  }
  if (campo.tipo === "opcion") {
    const botones = campo.opciones.map((o) => botonOpcion("campo-opcion", o.id, o.texto, valor === o.id, `data-campo="${campo.id}"`)).join("");
    return `<fieldset class="grupo ${invalido ? "campo invalido" : ""}"><legend>${esc(campo.etiqueta)}</legend><div class="opciones">${botones}</div></fieldset>`;
  }
  if (campo.tipo === "oracion") {
    return `<fieldset class="grupo ${invalido ? "campo invalido" : ""}"><legend>${esc(campo.etiqueta)}: tócala en el texto</legend>
      ${bloqueTexto(E.paso.caso, { accion: "campo-oracion", marcada: Number(valor) || null })}</fieldset>`;
  }
  if (campo.tipo === "modelo") {
    // Cada elemento empieza sin marcar y el alumno decide uno por uno: antes empezaban todos en «cumple» y
    // cualquier toque daba un modelo válido (auditoría de Carbon, 26-nov).
    const modelo = Array.isArray(valor) ? valor : Array(campo.n).fill(null);
    const estado = (v) => (v === true ? "cumple" : v === false ? "no cumple" : "sin marcar");
    const botones = modelo.map((v, i) => `<button type="button" class="opcion${v === null ? " sin-marcar" : ""}" data-accion="campo-modelo" data-campo="${campo.id}" data-i="${i}" aria-pressed="${v === true ? "true" : "false"}">Elemento ${i + 1}<small>${estado(v)}</small></button>`).join("");
    return `<fieldset class="grupo ${invalido ? "campo invalido" : ""}"><legend>${esc(campo.etiqueta)}: toca cada elemento para marcar si cumple o no cumple</legend><div class="modelo">${botones}</div></fieldset>`;
  }
  return "";
}

/**
 * Tres casos para la hoja impresa: un error del tipo que más se falló en el grupo (otro que el que
 * se proyecta), un error de lectura y un control. Ninguno es de la demo.
 */
function casosDeLaHoja() {
  const g = grupoDelTablero();
  const d = M.diagnosticarGrupo(g.alumnos, E.banco);
  // Sin los de la demo ni los ejemplos resueltos («-ej-»), igual que en una ronda.
  const libres = E.banco.casos.filter((c) => !String(c.id).includes("-demo-") && !String(c.id).includes("-ej-"));
  const trampa = d.trampas.find((t) => t.area === "mate") ?? d.trampas[0];
  const errorMate = libres.find((c) => c.tiene_error && c.tipo === trampa?.tipo && c.id !== trampa?.caso)
    ?? libres.find((c) => c.tiene_error && M.areaDe(c.tipo) === "mate");
  const lectura = libres.find((c) => c.tiene_error && M.esLectura(c) && c.niveles.includes(2));
  const control = libres.find((c) => !c.tiene_error && c.tipo !== errorMate?.tipo && M.areaDe(c.tipo) === "mate");
  return [errorMate, lectura, control].filter(Boolean);
}

/** «¿Qué quieres practicar?»: solo aparece si el banco trae casos de más de un área. */
function selectorAreas() {
  const conCasos = Object.keys(M.AREAS).filter((a) => E.banco.casos.some((c) => M.areaDe(c.tipo) === a));
  if (conCasos.length < 2) return "";
  const opciones = [["todo", "Todo"], ...conCasos.map((a) => [a, M.AREAS[a].nombre])];
  return `<fieldset class="grupo"><legend>¿Qué quieres practicar?</legend><div class="opciones tres">
    ${opciones.map(([id, texto]) => botonOpcion("area", id, texto, E.area === id)).join("")}</div></fieldset>`;
}

function areasElegidas() {
  return E.area === "todo" ? null : [E.area];
}

function bloquePatrones(lista, { conTitulo = true } = {}) {
  const aparecen = lista.filter((p) => p.estado === "aparece");
  const noAparecen = lista.filter((p) => p.estado === "no_aparece");
  const faltan = lista.filter((p) => p.estado === "datos_insuficientes");
  const tarjetas = aparecen.map((p) => `
    <div class="patron">
      <p class="patron-hecho">${esc(p.hecho)}</p>
      <p>A eso se le llama <strong>${esc(p.nombre.charAt(0).toLowerCase() + p.nombre.slice(1))}</strong>. ${esc(p.regla)}</p>
      ${p.jugada ? `<p class="sub">Jugada para la próxima: <strong>${esc(p.jugada.nombre)}</strong>. ${esc(p.jugada.como)}</p>` : ""}
    </div>`).join("");
  const sinPatron = noAparecen.length
    ? `<p class="sub">Con tus datos no aparece${noAparecen.length === 1 ? "" : "n"}: ${noAparecen.map((p) => esc(p.nombre.split(":")[0].toLowerCase())).join(", ")}.</p>` : "";
  const pendientes = faltan.length
    ? `<details class="pendientes"><summary>Todavía no hay datos para ${faltan.length === 1 ? "un patrón" : `${faltan.length} patrones`}</summary><ul class="lista-plana">${faltan.map((p) => `<li>${esc(p.nombre.split(":")[0])}: faltan ${esc(p.falta)}.</li>`).join("")}</ul></details>` : "";
  const vacio = !aparecen.length && !noAparecen.length
    ? "<p>Todavía no hay datos suficientes para decir nada. Con unos pocos casos, un tropiezo es casualidad; tus patrones aparecen después de varias sesiones.</p>" : "";
  return `
    <div class="tarjeta">${conTitulo ? "<h3>Tus patrones</h3>" : ""}
      <p class="sub">Salen de lo que hiciste en todas tus sesiones, no de lo que crees de ti.</p>
      ${vacio}${tarjetas}${sinPatron}${pendientes}
    </div>`;
}

/** Los registros que traen una explicación escrita. */
function conExplicacion(registros) {
  return (registros ?? []).filter((x) => x && x.explicacion && String(x.explicacion).trim());
}

/**
 * Una explicación con su tema y el veredicto que defendía: el del último intento, que es el de la explicación
 * guardada (M.veredictoDeRegistro). Antes un control fallado por la prueba salía como «dijo que tenía un error».
 */
function textoDeArgumento(x) {
  const caso = E.banco.casos.find((k) => k.id === x.id);
  const dijo = M.veredictoDeRegistro(x) === "bien"
    ? "dijo que estaba bien"
    : `dijo que tenía un error${x.linea_final ? ` en la línea ${x.linea_final}` : ""}`;
  const valida = x.acierto || x.corregido_con_pista ? ", con prueba válida" : "";
  return `${caso?.tema ?? x.tipo} (${dijo}${valida}): ${String(x.explicacion).trim()}`;
}

function copiar(texto) {
  const marca = document.getElementById("copiado");
  const aMano = () => {
    if (marca) marca.textContent = " No se pudo copiar solo; selecciona el texto de arriba y cópialo.";
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texto).then(() => { if (marca) marca.textContent = " Copiado."; }, aMano);
  else aMano();
}

/** Imprime solo la hoja del alumno o solo la clave. */
function imprimir(parte) {
  const clases = ["imprimir-hoja", "imprimir-clave"];
  document.body.classList.remove(...clases);
  if (clases.includes(`imprimir-${parte}`)) document.body.classList.add(`imprimir-${parte}`);
  const quitar = () => {
    document.body.classList.remove(...clases);
    window.removeEventListener("afterprint", quitar);
  };
  window.addEventListener("afterprint", quitar);
  window.print();
}

// ---------------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------------

const PANTALLAS = {
  inicio() {
    const avisos = {
      enlace: '<div class="aviso error" role="alert"><strong>No se encontró el caso del enlace.</strong>Revisa el código o pide a tu docente un enlace nuevo.</div>',
      borrado: '<div class="aviso bien" role="status"><strong>Listo: se borró de este teléfono.</strong>Tu avance, tus patrones y tus explicaciones de ese grupo y número de lista ya no están aquí.</div>',
      "sin-datos": '<div class="aviso info" role="status"><strong>No hay nada guardado con ese grupo y número de lista.</strong>Revisa que estén escritos igual que cuando practicaste.</div>',
    };
    const retomar = (E.grupo || E.lista) && M.rondaPorRetomar(almacen.leer(M.claveDeAlumno(E.grupo, E.lista)), Date.now())
      ? '<p class="sub">Tienes una ronda a medias en este teléfono: «Empezar» la retoma.</p>' : "";
    const diag = ultimoDiagnostico();
    const porDonde = diag?.empezar?.length ? ` Tu mapa dice: empieza por ${GRAFO[diag.empezar[0]].nombre.toLowerCase()}.` : "";
    const hoy = temasDeHoy();
    const practicaHoy = hoy?.length ? ` Hoy: ${hoy.map((k) => GRAFO[k].nombre.toLowerCase()).join(" y ")}.` : " Mejor después del diagnóstico.";
    const enTablero = alumnosDelTablero().length;
    return `
      ${avisos[E.aviso] ?? ""}
      <div class="inicio">
      <section class="portada">
        <h1>Leer, calcular y escribir para que te entiendan</h1>
        <p class="portada-sub">Español y matemáticas en el mismo problema: lees, haces tus cuentas, revisas a una IA y lo explicas a alguien real. Funciona sin internet.</p>
        <ol class="ciclo" aria-label="El ciclo de cada problema">
          <li>Leer</li><li>Resolver</li><li><button type="button" class="ciclo-ia" data-accion="demo">Revisar a la IA</button></li><li>Explicarlo a alguien</li><li>Reescribir</li>
        </ol>
      </section>
      <div class="tarjeta tarjeta-grupo">
        <div class="campo"><label for="grupo">Código de grupo</label>
          <input id="grupo" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Ej. 3B" data-inicio="grupo" value="${esc(E.grupo)}"></div>
        <div class="campo"><label for="lista">Número de lista</label>
          <input id="lista" type="text" inputmode="numeric" autocomplete="off" placeholder="Ej. 14" data-inicio="lista" value="${esc(E.lista)}"></div>
        <p class="sub">Si tu docente te los dio. Sin cuenta ni contraseña: tu avance se guarda solo en este dispositivo.</p>
      </div>
      <div class="modulos-inicio">
        <button type="button" class="modulo-tarjeta modulo-principal" data-accion="abrir-diagnostico">
          <span class="reto-region">Empieza aquí</span><strong>¿Por dónde empiezas tú?</strong>
          <span class="sub">Unas 20 preguntas en unos 12 minutos, sin calificación.${esc(porDonde)}</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-practica">
          <span class="reto-region">Matemáticas</span><strong>Practicar lo que sigue</strong>
          <span class="sub">Diez preguntas cortas; si una no sale, ves cómo se hace. Lo que se te olvida vuelve como repaso.${esc(practicaHoy)}</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-retos">
          <span class="reto-region">Español y matemáticas</span><strong>Retos integradores</strong>
          <span class="sub">El agua del ejido, el pedido de zapatos y la marea roja: leer, calcular y escribirle a alguien.</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-taller">
          <span class="reto-region">Escritura</span><strong>Taller: escribir para que te entiendan</strong>
          <span class="sub">Una oración precisa, juntar ideas, un párrafo con datos tuyos.</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-practica-es">
          <span class="reto-region">Español e integración</span><strong>Practicar español</strong>
          <span class="sub">Idea principal, inferencia, fuentes, argumentos y gráficas que engañan: textos cortos de todo México.</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-cerebro">
          <span class="reto-region">Tu progreso</span><strong>Tu mapa de conexiones</strong>
          <span class="sub">${Object.keys(GRAFO).length} temas de español y matemáticas como neuronas: la luz muestra lo que ya conectaste y el camino que sigue.</span></button>
        <button type="button" class="modulo-tarjeta" data-accion="abrir-tlacuache">
          <span class="reto-region">Tutor de curiosidad</span><strong>Tlacuatzin te trae una chispa</strong>
          <span class="sub">Como el tlacuache que se robó el fuego: una idea más allá de tu camino, explicada con una figura. Tres al día.</span></button>
      </div>
      <div class="inicio-pie">
      <div class="tarjeta">
        <span class="etiqueta">Revisar a la IA</span>
        <p>Respuestas de una IA a problemas de matemáticas, lógica y lectura. Unas están bien y otras tienen un error en una línea: decides con una prueba, no por corazonada.</p>
        ${selectorAreas()}
        ${retomar}
        <div class="acciones">
          <button type="button" class="boton principal" data-accion="empezar">Empezar</button>
          <button type="button" class="boton" data-accion="demo">Ver la demo (${E.banco.demo.length} casos)</button>
          <button type="button" class="boton texto" data-accion="ver-patrones">Ver mis patrones</button>
        </div>
      </div>
      <div class="inicio-lado">
      <div class="tarjeta">
        <span class="etiqueta">Para docentes</span>
        <div class="acciones">
          <button type="button" class="boton" data-accion="tablero">Tablero de mi grupo${enTablero ? ` (${enTablero})` : ""}</button>
          <button type="button" class="boton texto" data-accion="docente">Ver un grupo de ejemplo</button>
        </div>
      </div>
      <div class="acciones">
        <button type="button" class="boton" data-accion="mi-codigo">Mi código para el docente</button>
        <button type="button" class="boton texto boton-discreto" data-accion="borrar-datos">Borrar mis datos de este dispositivo</button>
      </div>
      </div>
      </div>
      </div>`;
  },

  previo() {
    const p = E.paso.previos[E.previo];
    const ultimo = E.previo === E.paso.previos.length - 1;
    if (p.clase === "ejemplo_resuelto") {
      return `
        <span class="etiqueta">Antes de empezar: así se hace</span>
        <h2>${esc(p.caso.tema[0].toUpperCase() + p.caso.tema.slice(1))}</h2>
        <p class="enunciado">${esc(p.caso.enunciado)}</p>
        ${bloqueTexto(p.caso, { clave: M.esLectura(p.caso) ? M.lecturaCorrecta(p.caso).oraciones : [] })}
        ${burbujaIA(p.caso.lineas, {}, "Solución correcta")}
        <div class="regla"><strong>La regla:</strong> ${esc(p.caso.regla)}</div>
        ${bloqueVisual(p.caso)}
        <p class="sub">Enseguida verás una respuesta de la IA del mismo tipo. Esa sí trae un error.</p>
        <button type="button" class="boton principal ancho" data-accion="seguir-previo">${ultimo ? "Ver el caso" : "Seguir"}</button>`;
    }
    return `
      <span class="etiqueta">Jugada de verificación</span>
      <h2>${esc(p.nombre)}</h2>
      <p>${esc(p.como)}</p>
      <div class="ejemplo">${p.ejemplo.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
      <p class="sub">Esta jugada te va a servir en el caso que sigue, y con cualquier chatbot.</p>
      <button type="button" class="boton principal ancho" data-accion="seguir-previo">${ultimo ? "Ver el caso" : "Seguir"}</button>`;
  },

  leer() {
    const { caso } = E.paso;
    return `
      ${progreso()}
      <span class="etiqueta">Primero lee tú</span>
      <p class="enunciado">${esc(caso.enunciado)}</p>
      ${bloqueTexto(caso)}
      <div class="tarjeta">
        <p><strong>Antes de ver la respuesta de la IA, ¿qué contestas tú?</strong></p>
        <div class="opciones dos">
          ${botonOpcion("leer", "si", "Sí", false)}
          ${botonOpcion("leer", "no", "No", false)}
        </div>
        <p class="sub">No cuenta para tus puntos. Sirve para tener tu propia lectura antes de ver la de la IA.</p>
      </div>`;
  },

  estimacion() {
    const { caso } = E.paso;
    return `
      ${progreso()}
      <p class="enunciado">${esc(caso.enunciado)}</p>
      <div class="tarjeta">
        <div class="campo"><label for="estimacion">Antes de ver la respuesta de la IA: ¿más o menos cuánto crees que da?</label>
          <input id="estimacion" type="text" autocomplete="off" spellcheck="false"></div>
        <p class="sub">Sin cuentas exactas, en diez segundos. Sirve para tener contra qué comparar.</p>
        <div class="acciones">
          <button type="button" class="boton principal" data-accion="estimar">Ver la respuesta de la IA</button>
          <button type="button" class="boton texto" data-accion="sin-estimar">No sé</button>
        </div>
      </div>`;
  },

  caso() {
    const { caso, nivel, modo } = E.paso;
    const c = E.c;
    const segundo = c.intentos.length > 0;
    const ultimo = c.intentos[c.intentos.length - 1];
    const instruccion = modo.conAviso
      ? `<strong>Esta respuesta tiene un error. Toca la línea donde empieza.</strong>Si el error se arrastra a las líneas siguientes, marca la primera que falla.`
      : `<strong>Esta respuesta puede estar bien o tener un error.</strong>Si tiene un error, toca la línea donde empieza. ${esc(modo.prevalencia)}`;
    const lineas = caso.lineas.map((t, i) => {
      const n = i + 1;
      const activa = c.veredicto === "error" && c.linea === n;
      return `<button type="button" class="linea" data-accion="linea" data-valor="${n}" aria-pressed="${activa}"><span class="linea-num">${n}</span><span class="linea-texto">${esc(t)}</span></button>`;
    }).join("");
    const bien = modo.botonBien
      ? `<div class="acciones"><button type="button" class="boton bien ancho" data-accion="bien" aria-pressed="${c.veredicto === "bien"}">Está bien</button></div>` : "";
    const confianza = segundo ? "" : `
      <fieldset class="grupo"><legend>¿Qué tan seguro estás?</legend>
        <div class="opciones tres">
          ${[1, 2, 3].map((k) => botonOpcion("confianza", k, ["Poco", "Medio", "Muy"][k - 1], c.confianza === k, "",
            modo.puntosConCerteza ? `${conSigno(M.PUNTOS_CERTEZA[k][0])} o ${conSigno(M.PUNTOS_CERTEZA[k][1])}` : "")).join("")}
        </div>
        <p class="sub">${modo.puntosConCerteza
          ? "Si aciertas ganas lo primero; si fallas, pierdes lo segundo. Decir «muy» solo conviene cuando de verdad lo sabes."
          : "En el nivel 1, acertar vale 1 punto con cualquier confianza. Dila de todos modos: al final verás qué tan bien te conoces."}</p>
      </fieldset>`;
    let pista = "";
    if (segundo && ultimo?.pista) {
      pista = `<div class="aviso pista"><strong>Pista de verificación</strong>${esc(ultimo.pista)}</div>`;
    } else if (c.pistaJugada) {
      pista = `<div class="aviso pista"><strong>Pista: ${esc(c.pistaJugada.nombre)}</strong>${esc(c.pistaJugada.texto)}</div>`;
    }
    const botonPista = modo.pistaAntes && !segundo && !c.pistaJugada
      ? `<button type="button" class="boton texto" data-accion="pista">Pedir una pista de verificación</button>` : "";
    const listo = c.veredicto && (segundo || c.confianza);
    return `
      ${progreso()}
      ${segundo ? '<span class="etiqueta">Segundo intento</span>' : ""}
      <p class="enunciado">${esc(caso.enunciado)}</p>
      ${bloqueTexto(caso)}
      ${c.estimacion ? `<p class="sub">Tu estimación: ${esc(c.estimacion)}</p>` : ""}
      ${c.primeraLectura ? `<p class="sub">Tu lectura antes de ver a la IA: ${c.primeraLectura === "si" ? "sí" : "no"}.</p>` : ""}
      <div class="aviso info">${instruccion}</div>
      <div class="burbuja"><div class="burbuja-titulo">Respuesta de la IA</div>${lineas}</div>
      ${bien}
      ${confianza}
      ${pista}
      ${botonPista}
      <button type="button" class="boton principal ancho" data-accion="a-prueba" ${listo ? "" : "disabled"}>Seguir: dar mi prueba</button>
      ${listo ? "" : `<p class="sub">${c.veredicto ? "Elige qué tan seguro estás." : nivel === 1 ? "Toca la línea donde empieza el error." : "Toca una línea o «Está bien»."}</p>`}`;
  },

  prueba() {
    const { caso, nivel } = E.paso;
    const c = E.c;
    const forma = M.pedirRazonamiento(caso, c.veredicto, nivel);
    const campos = forma.campos.map((f) => campoDeFormulario(f, c.respuestas[f.id], c.faltan.includes(f.id))).join("");
    const razones = forma.razones.length
      ? `<fieldset class="grupo ${c.faltan.includes("razon") ? "campo invalido" : ""}"><legend>¿Por qué falla la IA?</legend><div class="opciones">
          ${forma.razones.map((r, i) => botonOpcion("razon", i, r.texto, c.razon === i)).join("")}</div></fieldset>` : "";
    // El aviso antes de enviar: este texto puede salir del teléfono (auditoría de Carbon, 26-nov).
    const explicacion = forma.explicacionLibre ? `
      <div class="campo ${c.faltan.includes("explicacion") ? "invalido" : ""}"><label for="explicacion">${esc(forma.tituloLibre)}: ${esc(forma.preguntaLibre)} <span class="sub">(${forma.obligatorioLibre ? "obligatorio en este nivel" : "opcional"}; no suma ni resta puntos)</span></label>
        <p class="sub aviso-privado" id="aviso-privado">No escribas tu nombre ni otros datos personales: si hay conexión, este texto se envía a Claude para que lo comente, y tu docente puede leerlo.</p>
        <textarea id="explicacion" maxlength="${forma.maxExplicacion}" data-campo-texto="explicacion" aria-describedby="aviso-privado">${esc(c.explicacion)}</textarea>
        <span class="contador" id="contador">${c.explicacion.length}/${forma.maxExplicacion}</span></div>` : "";
    // La ayuda del formato de números solo cuando el formulario pide números.
    const conNumeros = forma.campos.some((f) => f.tipo === "numero" || f.tipo === "fraccion");
    const faltan = c.avisoArgumento
      ? `<div class="aviso error" role="alert"><strong>Revisa tu argumento</strong>${esc(c.avisoArgumento)} Esto no cuenta como intento.</div>`
      : c.faltan.length
        ? `<div class="aviso error" role="alert"><strong>Falta completar algo</strong>Revisa los campos marcados.${conNumeros ? " Si un número no se pudo leer, escríbelo así: −3, 12, 0.5 o 3/4." : ""} Esto no cuenta como intento.</div>` : "";
    return `
      ${progreso()}
      <span class="etiqueta">Tu prueba</span>
      <p class="enunciado">${esc(caso.enunciado)}</p>
      ${burbujaIA(caso.lineas, { marcar: c.veredicto === "error" ? c.linea : null })}
      <p>Tu veredicto: <strong>${esc(textoVeredicto(c))}</strong> <button type="button" class="boton texto" data-accion="cambiar">Cambiar</button></p>
      <div class="tarjeta">
        <p class="instruccion">${esc(forma.instruccion)}</p>
        ${campos}
      </div>
      ${razones}
      ${explicacion}
      ${faltan}
      <button type="button" class="boton principal ancho" data-accion="revisar">Revisar mi prueba</button>`;
  },

  retro() {
    const { caso } = E.paso;
    const c = E.c;
    const ev = c.intentos[c.intentos.length - 1];
    if (ev.acierto) {
      return `
        ${progreso()}
        <div class="aviso bien" role="status"><strong>${esc(ev.mensaje)}</strong>${c.intentos.length > 1 ? "Lo lograste en el segundo intento, con la pista." : ""}</div>
        <button type="button" class="boton principal ancho" data-accion="despues">${caso.tiene_error ? "Repárala" : "Ver la comprobación"}</button>`;
    }
    if (c.intentos.length < 2) {
      return `
        ${progreso()}
        <div class="aviso error" role="status"><strong>${esc(ev.mensaje)}</strong>Tienes otro intento.</div>
        ${ev.pista ? `<div class="aviso pista"><strong>Pista de verificación</strong>${esc(ev.pista)}</div>` : ""}
        <button type="button" class="boton principal ancho" data-accion="otro-intento">Intentar otra vez</button>`;
    }
    return `
      ${progreso()}
      <div class="aviso error" role="status"><strong>Esta vez no salió.</strong>Ahora vas a ver ${caso.tiene_error ? "dónde estaba el error y a repararlo" : "por qué la respuesta estaba bien"}.</div>
      <button type="button" class="boton principal ancho" data-accion="despues">${caso.tiene_error ? "Ver dónde estaba el error" : "Ver la comprobación"}</button>`;
  },

  reparacion() {
    const { caso } = E.paso;
    const c = E.c;
    const rep = c.rep;
    const r = c.repResultado;
    const cerrada = Boolean(r?.completa);   // si faltó el resultado, todo sigue editable
    if (rep.piezas) {
      // Lectura: el alumno arma la línea corregida con dos piezas y la ve armarse mientras elige.
      const huecos = rep.piezas.map((h, i) => `
        <fieldset class="grupo"><legend>${esc(h.etiqueta)}</legend><div class="opciones">
          ${h.opciones.map((o, j) => botonOpcion("rep-pieza", `${i}:${j}`, o.texto, c.repPiezas[i] === j, cerrada ? "disabled" : "")).join("")}
        </div></fieldset>`).join("");
      const elegidas = c.repPiezas.map((j, i) => (j === null ? "…" : rep.piezas[i].opciones[j].texto));
      const lista = c.repPiezas.every((j) => j !== null);
      const resultado = r && r.completa ? `
        <div class="aviso ${r.lineaOk ? "bien" : "error"}"><strong>${r.lineaOk ? "Así debía decir la línea." : "Así debía decir la línea:"}</strong>${r.lineaOk ? "" : esc(caso.linea_corregida)}</div>
        <button type="button" class="boton principal ancho" data-accion="cerrar">Ver la solución completa</button>` : "";
      return `
        ${progreso()}
        <span class="etiqueta">Repárala por escrito</span>
        ${bloqueTexto(caso)}
        ${burbujaIA(caso.lineas, { marcar: rep.linea, notas: { [rep.linea]: { clase: "error", texto: "Aquí empieza el error" } } })}
        <p><strong>Arma cómo debía decir la línea ${rep.linea}:</strong></p>
        ${huecos}
        <div class="armada" aria-live="polite">${esc(elegidas.join(" "))}</div>
        ${cerrada ? "" : `<button type="button" class="boton principal ancho" data-accion="reparar" ${lista ? "" : "disabled"}>Revisar mi reparación</button>`}
        ${resultado}`;
    }
    const opciones = rep.opciones.map((o, i) => botonOpcion("rep-linea", i, o.texto, c.repEleccion === i, cerrada ? "disabled" : "")).join("");
    let final = "";
    if (rep.final?.tipo === "numero") {
      final = `<div class="campo"><label for="rep-final">${esc(rep.final.etiqueta)}</label>
        <input id="rep-final" type="text" autocomplete="off" spellcheck="false" data-rep-final value="${esc(c.repFinal ?? "")}" ${cerrada ? "disabled" : ""}></div>`;
    } else if (rep.final?.tipo === "desigualdad") {
      const v = c.repFinal ?? {};
      final = `<div class="campo"><span class="rotulo">${esc(rep.final.etiqueta)}</span><div class="campo-desigualdad">
        <select aria-label="Signo" data-rep-op ${cerrada ? "disabled" : ""}>${["", "<", ">"].map((op) => `<option value="${op}" ${v.op === op ? "selected" : ""}>${op || "signo"}</option>`).join("")}</select>
        <input type="text" aria-label="Número" autocomplete="off" data-rep-limite value="${esc(v.limite ?? "")}" ${cerrada ? "disabled" : ""}></div></div>`;
    }
    let resultado = "";
    if (r && r.completa) {
      resultado = `
        <div class="aviso ${r.lineaOk ? "bien" : "error"}"><strong>${r.lineaOk ? "Esa es la línea correcta." : "La línea correcta es otra:"}</strong>${r.lineaOk ? "" : esc(caso.linea_corregida)}</div>
        ${r.finalOk === null ? "" : `<div class="aviso ${r.finalOk ? "bien" : "error"}"><strong>${r.finalOk ? "El resultado está bien." : "El resultado correcto es:"}</strong>${r.finalOk ? esc(caso.respuesta_correcta) : esc(caso.respuesta_correcta)}</div>`}
        <button type="button" class="boton principal ancho" data-accion="cerrar">Ver la solución completa</button>`;
    } else if (r && !r.completa) {
      resultado = `<div class="aviso error" role="alert"><strong>Falta el resultado</strong>Escríbelo para terminar la reparación.</div>`;
    }
    return `
      ${progreso()}
      <span class="etiqueta">Repárala</span>
      ${burbujaIA(caso.lineas, { marcar: rep.linea, notas: { [rep.linea]: { clase: "error", texto: "Aquí empieza el error" } } })}
      <fieldset class="grupo"><legend>¿Cómo debía decir la línea ${rep.linea}?</legend><div class="opciones">${opciones}</div></fieldset>
      ${final}
      ${r && r.completa ? "" : `<button type="button" class="boton principal ancho" data-accion="reparar" ${c.repEleccion === null ? "disabled" : ""}>Revisar mi reparación</button>`}
      ${resultado}`;
  },

  revelado() {
    const { caso, nivel } = E.paso;
    const c = E.c;
    const reg = c.registro;
    const primero = c.intentos[0];
    let bloque;
    if (caso.tiene_error) {
      const k = caso.linea_error;
      const notas = { [k]: { clase: "error", texto: "Aquí empieza el error" } };
      for (let n = k + 1; n <= 4; n++) notas[n] = { clase: "error", texto: "Sigue el error" };
      bloque = `
        <h2>Dónde estaba el error</h2>
        <div class="lado-a-lado">
          ${burbujaIA(caso.lineas, { tachar: k, notas })}
          ${burbujaIA(caso.solucion_correcta, { correcta: k, notas: { [k]: { clase: "bien", texto: "Así debía decir" } } }, "Solución correcta")}
        </div>`;
    } else {
      bloque = `<h2>La respuesta de la IA estaba bien</h2>${burbujaIA(caso.lineas)}`;
    }
    if (M.esLectura(caso)) {
      bloque = `${bloqueTexto(caso, { clave: M.lecturaCorrecta(caso).oraciones, titulo: "El texto (en color, las oraciones que lo deciden)" })}${bloque}`;
      if (c.primeraLectura) {
        const acerto = (c.primeraLectura === "si") === M.textoSostiene(caso);
        bloque += `<p class="sub">Antes de ver a la IA contestaste «${c.primeraLectura === "si" ? "sí" : "no"}»: ${acerto ? "tu primera lectura era correcta." : "tu primera lectura no era la correcta."}</p>`;
      }
    }
    // Lectura y matemáticas comparan contra cosas distintas: el texto o la comprobación.
    const lectura = M.esLectura(caso);
    const guardado = E.clave ? " Queda guardado en este teléfono: tu docente lo ve en el tablero de este dispositivo, o se lo entregas al final con «Copiar para entregar»." : "";
    const argumento = c.explicacion.trim() ? `
      <div class="lado-a-lado">
        <div class="tarjeta"><span class="etiqueta">${lectura ? "Tu argumento" : "Tu explicación"}</span><p>${esc(c.explicacion.trim())}</p></div>
        <div class="tarjeta"><span class="etiqueta">${lectura ? "Lo que dice el texto" : "La comprobación"}</span><p>${esc(M.comprobacion(caso))}</p></div>
      </div>
      <p class="sub">${lectura
        ? "Compáralos: ¿nombraste qué dice el texto sin estirarlo? ¿Dejaste claro de quién es la idea?"
        : "Compárala con la comprobación: ¿usaste una cuenta o un contraejemplo, o solo una impresión?"}${guardado}</p>` : "";
    const aviso = M.avisoCalibracion(caso, c.confianza, primero.forma, primero.acierto);
    const apuesta = nivel === 1
      ? "En el nivel 1, acertar vale 1 punto con cualquier confianza."
      : `Apostaste «${M.NOMBRE_CERTEZA[c.confianza]}»: ${conSigno(M.PUNTOS_CERTEZA[c.confianza][0])} si acertabas, ${conSigno(M.PUNTOS_CERTEZA[c.confianza][1])} si fallabas.`;
    let nivelTexto = "";
    if (reg.cambio_nivel > 0) {
      nivelTexto = `<div class="aviso bien"><strong>Subes al nivel ${nivel + 1} en ${esc(caso.tema)}.</strong>${nivel + 1 === 2 ? "Desde ahora, las respuestas de este tema pueden estar bien o tener un error." : "Desde ahora, la pista llega solo después de tu primer intento."}</div>`;
    } else if (reg.cambio_nivel < 0) {
      // Al bajar al nivel 2 el error no viene avisado; solo el nivel 1 lo avisa (auditoría de Neon, 24-nov).
      const repasa = caso.tiene_error ? "Repasa la solución correcta de arriba. " : "";
      nivelTexto = nivel - 1 === 1
        ? `<div class="aviso pista"><strong>Vuelves al nivel 1 en ${esc(caso.tema)}.</strong>${repasa}El siguiente caso de este tema trae el error avisado.</div>`
        : `<div class="aviso pista"><strong>Vuelves al nivel 2 en ${esc(caso.tema)}.</strong>${repasa}Vuelves a tener la pista antes de intentar; las respuestas todavía pueden estar bien o tener un error.</div>`;
    }
    const ultimo = E.sesion.registros.length >= E.sesion.total;
    return `
      ${progreso()}
      ${bloque}
      <div class="regla"><strong>La regla:</strong> ${esc(caso.regla)}</div>
      ${bloqueVisual(caso)}
      ${argumento || `<div class="tarjeta"><span class="etiqueta">La comprobación</span><p>${esc(M.comprobacion(caso))}</p></div>`}
      ${c.claude ? `<div class="tarjeta" id="claude" aria-live="polite">${bloqueClaude(c.claude, Boolean(E.clave))}</div>` : ""}
      ${aviso ? `<div class="aviso info">${esc(aviso)}</div>` : ""}
      <p>Puntos de este caso: <span class="puntos">${conSigno(reg.puntos)}</span>. <span class="sub">${esc(apuesta)}</span></p>
      ${nivelTexto}
      ${reg.repetido ? '<p class="sub">Este caso ya lo habías visto antes.</p>' : ""}
      <button type="button" class="boton principal ancho" data-accion="siguiente">${ultimo ? "Ver mi resumen" : "Siguiente caso"}</button>`;
  },

  docente() {
    const g = grupoDelTablero();
    const d = M.diagnosticarGrupo(g.alumnos, E.banco);
    const orden = ["enganado", "duda", "desconfiado", "auditor"];
    // «Listas 1, 4, 10» en vez de repetir «Lista» diez veces por tarjeta (Neon y Carbon, 28-nov).
    const nombres = (todos) => {
      const soloListas = todos.every((n) => /^Lista \d+$/.test(n));
      const lista = soloListas ? todos.map((n) => n.slice(6)) : todos;
      const texto = lista.length > 10 ? `${lista.slice(0, 10).join(", ")} y ${lista.length - 10} más` : lista.join(", ");
      return soloListas ? `${lista.length === 1 ? "Lista" : "Listas"} ${texto}` : texto;
    };
    const tarjetas = orden.map((k) => `
      <div class="cuadrante cuadrante-${k}">
        <b>${d.cuadrantes[k].length}</b>
        <span class="cuadrante-nombre">${esc(M.CUADRANTES[k].nombre)}</span>
        <p class="sub">${esc(M.CUADRANTES[k].que)}</p>
        ${d.cuadrantes[k].length ? `<p class="cuadrante-lista">${esc(nombres(d.cuadrantes[k]))}</p>` : ""}
      </div>`).join("");
    const sinDatos = d.cuadrantes.datos_insuficientes.length
      ? `<p class="sub">${d.cuadrantes.datos_insuficientes.length} alumno(s) todavía sin datos suficientes (menos de ${M.MIN_CASOS_DIAGNOSTICO} casos).</p>` : "";
    const trampas = d.trampas.slice(0, 3).map((t) => `
      <div class="tarjeta trampa">
        <p><strong>${t.fallaron} de ${t.vieron}</strong> alumnos dejaron pasar o no pudieron probar un error de <strong>${esc(t.tema)}</strong>.</p>
        <p class="sub">${esc(t.regla)}</p>
        <a class="boton" href="?caso=${M.codigoCaso(t.caso)}&nivel=2&proyector=1" target="_blank" rel="noopener">Proyectar el caso que más se falló</a>
      </div>`).join("") || "<p>Sin datos todavía.</p>";
    // Los alumnos del dispositivo aparecen aunque todavía no tengan casos suficientes para clasificarse.
    const prioridad = d.fichas
      .filter((f) => f.diagnostico.cuadrante !== "datos_insuficientes" || f.local)
      .sort((a, b) => (orden.indexOf(a.diagnostico.cuadrante) + 1 || 9) - (orden.indexOf(b.diagnostico.cuadrante) + 1 || 9)
        || (a.diagnostico.tasa ?? 0) - (b.diagnostico.tasa ?? 0));
    const filas = prioridad.slice(0, 60).map((f) => {
      const x = f.diagnostico;
      const muy = f.historial.filter((r) => r.confianza === 3 && r.sesion !== null);
      const ciegos = x.puntos_ciegos.map((p) => p.tema).join("; ") || "ninguno todavía";
      // Las explicaciones que el alumno escribió en este teléfono, con el comentario de Claude si lo hubo:
      // la app le dice al alumno que su docente las ve aquí (auditoría de Carbon, 26-nov).
      const escritas = f.local ? conExplicacion(f.historial).slice(-10) : [];
      const explicaciones = escritas.length ? `<li>Sus explicaciones (las últimas ${escritas.length}):<ul class="lista-plana explicaciones">${escritas.map((r) => `
            <li>${esc(textoDeArgumento(r))}${r.claude && typeof r.claude === "object" ? `<br><span class="sub">Claude: ${esc(NOMBRE_PUNTAJE[r.claude.puntaje] ?? "")}. ${esc(r.claude.motivo ?? "")}</span>` : ""}</li>`).join("")}</ul></li>` : "";
      return `<details class="alumno alumno-${esc(x.cuadrante)}"><summary><span>${esc(f.nombre)}${f.local ? " (este dispositivo)" : ""}</span><span class="sub">${esc(M.CUADRANTES[x.cuadrante].nombre)}</span></summary>
        <ul class="lista-plana">
          <li>Resolvió con prueba ${x.aciertos} de ${x.casos} casos.</li>
          <li>Cuando dijo «muy seguro», acertó ${muy.filter((r) => r.acierto).length} de ${muy.length}.</li>
          ${x.deteccion === null ? "" : `<li>Detección (errores encontrados y probados menos falsas alarmas, niveles 2 y 3): ${x.deteccion.toFixed(2)}.</li>`}
          ${x.ubica_sin_probar === null ? "" : `<li>Ubica el error sin poder probarlo en ${Math.round(x.ubica_sin_probar * 100)} % de los casos donde lo ubica.</li>`}
          <li>Puntos ciegos: ${esc(ciegos)}.</li>
          ${explicaciones}
        </ul></details>`;
    }).join("");
    const hayExplicaciones = d.fichas.some((f) => f.local && conExplicacion(f.historial).length);
    const banner = E.ocultarSimulados
      ? `<strong>Solo este dispositivo</strong>${g.locales ? `${g.locales} alumno(s) guardado(s) en este dispositivo.` : "Todavía no hay alumnos guardados en este dispositivo."} El grupo de ejemplo está oculto.`
      : `<strong>Grupo de ejemplo</strong>${g.simulados} alumnos simulados con el selector real de AIthena${g.locales ? `, más ${g.locales} alumno(s) guardado(s) en este dispositivo` : ""}. Con un servidor, cada teléfono alimentaría este mismo tablero.`;
    return `
      <h1>Tablero del docente</h1>
      <div class="aviso info">${banner}</div>
      <div class="acciones"><button type="button" class="boton texto" data-accion="simulados" aria-pressed="${E.ocultarSimulados}">${E.ocultarSimulados ? "Mostrar el grupo de ejemplo" : "Ocultar el grupo de ejemplo y ver solo este dispositivo"}</button></div>
      <h2>¿Dónde está cada alumno?</h2>
      <p class="sub">Confianza contra acierto, calculados con lo que hicieron, no con lo que creen de sí. Las etiquetas solo las ve el docente.</p>
      <div class="cuadrantes">${tarjetas}</div>
      ${sinDatos}
      <h2>Las trampas que más pasaron</h2>
      ${trampas}
      <h2>Sin teléfonos</h2>
      <p>Una hoja con tres casos para resolver en el cuaderno: el error de la trampa que más pasó, uno de lectura y una respuesta correcta. La clave se imprime aparte.</p>
      <div class="acciones"><button type="button" class="boton" data-accion="hoja">Hoja para imprimir</button></div>
      <h2>Alumno por alumno</h2>
      <p class="sub">Primero los que más necesitan atención.</p>
      <div class="alumnos">${filas}</div>
      ${hayExplicaciones ? `<div class="acciones"><button type="button" class="boton" data-accion="copiar-explicaciones">Copiar las explicaciones de este dispositivo</button>
        <span class="sub" id="copiado" aria-live="polite"></span></div>` : ""}
      <div class="acciones"><button type="button" class="boton" data-accion="inicio">Inicio</button></div>`;
  },

  hoja() {
    const casos = casosDeLaHoja();
    const marcas = '<span class="casilla"></span>';
    const bloques = casos.map((c, i) => `
      <section class="hoja-caso">
        <h3>Caso ${i + 1}</h3>
        <p class="enunciado">${esc(c.enunciado)}</p>
        ${bloqueTexto(c)}
        ${burbujaIA(c.lineas)}
        <p>${marcas} Está bien &nbsp;&nbsp; ${marcas} Tiene un error en la línea ____</p>
        <p>¿Qué tan seguro estás? ${marcas} Poco &nbsp; ${marcas} Medio &nbsp; ${marcas} Muy</p>
        <p>Mi prueba (${esc(E.banco.jugadas[M.jugadaDelTipo(E.banco, c.tipo)].nombre.toLowerCase())}):</p>
        <div class="renglones"></div>
      </section>`).join("");
    const clave = casos.map((c, i) => `
      <li><strong>Caso ${i + 1}:</strong> ${c.tiene_error ? `tiene un error en la línea ${c.linea_error}. Así debía decir: «${esc(c.linea_corregida)}»` : "está bien."}
        <br>${esc(M.comprobacion(c))}<br><span class="sub">La regla: ${esc(c.regla)}</span></li>`).join("");
    return `
      <div class="no-imprimir acciones">
        <button type="button" class="boton principal" data-accion="imprimir" data-valor="hoja">Imprimir la hoja del alumno</button>
        <button type="button" class="boton" data-accion="imprimir" data-valor="clave">Imprimir la clave</button>
        <button type="button" class="boton" data-accion="docente">Volver al tablero</button>
      </div>
      <p class="no-imprimir sub">La hoja y la clave se imprimen por separado: impresas juntas a doble cara, la clave podía quedar al reverso de una hoja del alumno.</p>
      <div class="hoja">
        <h1>Revisa a la IA antes de creerle</h1>
        <p>Nombre: ______________________ &nbsp; Grupo: ______</p>
        <p class="sub">Cada caso es la respuesta de una IA. Unas están bien y otras tienen un error en una línea. Decide, di qué tan seguro estás y escribe tu prueba: sin prueba no cuenta.</p>
        ${bloques}
        <section class="hoja-clave">
          <h2>Clave para el docente</h2>
          <ol class="lista-plana">${clave}</ol>
          <p class="sub">Después de revisar en grupo: explica tú el caso que más se falló y cierra con un caso parecido resuelto en el cuaderno, cada quien por su cuenta.</p>
        </section>
      </div>`;
  },

  patrones() {
    return `
      <h1>Tus patrones</h1>
      ${bloquePatrones(M.patrones(historial(), E.banco), { conTitulo: false })}
      <div class="acciones">
        <button type="button" class="boton principal" data-accion="empezar-desde-patrones">Empezar una ronda</button>
        <button type="button" class="boton" data-accion="inicio">Inicio</button>
      </div>`;
  },

  resumen() {
    const r = M.resumen(E.sesion.registros, E.banco);
    const vez = (n, una, varias) => (n === 1 ? una : varias.replace("N", n));
    const tropiezos = r.errores_aceptados + r.falsas_alarmas + r.otra_linea + r.prueba_no_cuadra === 0
      ? "<p>Ninguno en esta ronda.</p>"
      : `<ul class="lista-plana">
          ${r.errores_aceptados ? `<li>Le creíste ${vez(r.errores_aceptados, "una respuesta que tenía", "N respuestas que tenían")} un error.</li>` : ""}
          ${r.falsas_alarmas ? `<li>Marcaste error en ${vez(r.falsas_alarmas, "una respuesta que estaba bien", "N respuestas que estaban bien")}.</li>` : ""}
          ${r.otra_linea ? `<li>Viste que había un error, pero marcaste una línea que no era ${vez(r.otra_linea, "una vez", "N veces")}. Cuando el error se arrastra, cuenta el primer paso que falla.</li>` : ""}
          ${r.prueba_no_cuadra ? `<li>Tu veredicto iba bien, pero tu prueba no lo sostuvo ${vez(r.prueba_no_cuadra, "una vez", "N veces")}. Ubicar sin poder probar todavía no es dominar.</li>` : ""}
        </ul>`;
    const conPista = r.corregidos_con_pista
      ? `<p class="sub">${r.corregidos_con_pista === 1 ? "Un caso lo resolviste" : `${r.corregidos_con_pista} casos los resolviste`} en el segundo intento, con la pista. No suma puntos, pero sí cuenta como práctica.</p>` : "";
    const trampa = r.trampa ? `
      <div class="tarjeta"><h3>La trampa que más te engañó</h3>
        <p>${esc(r.trampa.regla)}</p>
        <p class="sub">Jugada para practicar: ${esc(r.trampa.nombre_jugada)}.</p></div>` : "";
    const repaso = !E.sesion.fija && E.sesion.perfil.repasos.length
      ? '<p class="sub">Lo que fallaste estando muy seguro va a volver en otra sesión, con otro caso del mismo tipo.</p>' : "";
    const conArgumento = conExplicacion(E.sesion.registros);
    const argumentos = conArgumento.length ? `
      <div class="tarjeta"><h3>Tus argumentos de hoy</h3>
        <ul class="lista-plana">${conArgumento.map((x) => `<li>${esc(x.explicacion.trim())}</li>`).join("")}</ul>
        <button type="button" class="boton" data-accion="copiar-argumentos">Copiar para entregar</button>
        <span class="sub" id="copiado" aria-live="polite"></span>
      </div>` : "";
    return `
      <h1>${E.sesion.demo ? "Así funciona AIthena" : E.sesion.fija ? "Caso revisado" : "Tu ronda"}</h1>
      <div class="cifras">
        <div class="cifra"><b>${r.aciertos} de ${r.casos}</b><span>casos resueltos con prueba</span></div>
        <div class="cifra"><b>${conSigno(r.puntos)}</b><span>puntos</span></div>
        <div class="cifra"><b>${r.errores_encontrados}</b><span>errores encontrados y probados</span></div>
        <div class="cifra"><b>${r.controles_confirmados}</b><span>«está bien, y lo comprobé»</span></div>
      </div>
      <div class="tarjeta"><h3>Tu confianza</h3>${r.frases_confianza.map((f) => `<p>${esc(f)}</p>`).join("") || "<p>Sin datos.</p>"}</div>
      <div class="tarjeta"><h3>Tus tropiezos al revisar</h3>${tropiezos}${conPista}</div>
      ${trampa}
      ${argumentos}
      ${E.sesion.fija ? "" : bloquePatrones(M.patrones(historial(), E.banco))}
      ${repaso}
      <div class="acciones">
        <button type="button" class="boton principal" data-accion="${E.sesion.fija ? "inicio" : "otra-ronda"}">${E.sesion.fija ? "Probar como alumno" : "Otra ronda"}</button>
        ${E.sesion.fija ? "" : '<button type="button" class="boton" data-accion="inicio">Inicio</button>'}
      </div>`;
  },
};

// ---------------------------------------------------------------------------
// Dibujo y eventos
// ---------------------------------------------------------------------------

function render(cambioDePantalla) {
  // Con un módulo abierto, la pantalla es suya: la app no la repinta.
  if (E.pantalla === "modulo") return;
  // Si el teléfono no dejó guardar (memoria llena, navegación privada o bloqueado), se dice una vez por pantalla.
  const sinGuardar = E.sinGuardar && E.pantalla !== "hoja"
    ? '<div class="aviso error no-imprimir" role="status"><strong>Este teléfono no deja guardar.</strong>La ronda sigue, pero lo que hagas se pierde al cerrar la página. Puede ser la memoria llena o una ventana privada.</div>' : "";
  raiz.innerHTML = sinGuardar + PANTALLAS[E.pantalla]();
  if (E.paso && !["inicio", "resumen", "patrones", "docente", "hoja"].includes(E.pantalla)) {
    const { numero, total, nivel, caso } = E.paso;
    barraEstado.textContent = `Caso ${numero} de ${total} · Nivel ${nivel}, ${NOMBRE_NIVEL[nivel]} · ${caso.tema}`;
  } else {
    barraEstado.textContent = "";
  }
  if (cambioDePantalla) {
    window.scrollTo(0, 0);
    raiz.focus({ preventScroll: true });
  }
}

raiz.addEventListener("click", (evento) => {
  const b = evento.target.closest("[data-accion]");
  if (!b || b.disabled) return;
  const c = E.c;
  const valor = b.dataset.valor;
  switch (b.dataset.accion) {
    case "empezar": empezar(false); break;
    case "demo": empezar(true); break;
    case "ver-patrones":
      E.clave = claveDelFormulario();
      cerrarLoPendiente(E.clave);
      E.sesion = null;
      E.paso = null;
      ir("patrones");
      break;
    case "empezar-desde-patrones": empezar(false); break;
    case "borrar-datos": {
      // Teléfonos compartidos: cada alumno puede borrar lo suyo (auditoría de Carbon, 26-nov).
      const claves = [...new Set([M.claveDeAlumno(E.grupo, E.lista), claveVieja()])];
      // Retos, diagnóstico, práctica y textos en cola se guardan por teléfono, no por alumno: también se borran.
      const delTelefono = ["aithena:retos", "aithena:diagnosticos", "aithena:practicas", "aithena:cola-lector", "aithena:respuestas-lector"];
      const todas = [...claves.flatMap((k) => [k, `${k}:registros`, `${k}:pendiente`]), claveModelo(E.grupo, E.lista), ...delTelefono];
      if (!todas.some((k) => almacen.leer(k) !== null)) {
        E.aviso = "sin-datos";
        render(false);
        break;
      }
      const grupo = (E.grupo || "").trim().toUpperCase();
      const quien = `${grupo ? `el grupo ${grupo}, ` : ""}número de lista ${(E.lista || "").trim() || "sin número"}`;
      if (!window.confirm(`¿Borrar de este teléfono todo lo guardado con ${quien}? Se borran tu avance, tus patrones, tus explicaciones, tus retos, tu diagnóstico y tu práctica, y no se pueden recuperar.`)) break;
      for (const k of todas) almacen.borrar(k);
      const ultimo = almacen.leer("aithena:ultimo");
      if (ultimo && M.claveDeAlumno(ultimo.grupo, ultimo.lista) === claves[0]) almacen.borrar("aithena:ultimo");
      if (claves.includes(E.claveSesion)) { E.sesion = null; E.claveSesion = null; }
      E.aviso = "borrado";
      render(false);
      break;
    }
    case "abrir-diagnostico": abrirModulo(abrirBrujula, { alRetos: abrirLosRetos, alPracticar: abrirLaPractica }); break;
    case "abrir-practica": abrirLaPractica(); break;
    case "abrir-cerebro": abrirModulo(abrirCerebro, { alPracticar: (tema) => abrirModulo(abrirPractica, tema ? { preferidos: [tema] } : {}), modelo: () => modeloDelAlumno() }); break;
    case "abrir-tlacuache": abrirModulo(abrirTlacuache, { modelo: () => modeloDelAlumno() }); break;
    case "abrir-practica-es": abrirModulo(abrirPractica, { preferidos: temasDeEspanol(modeloDelAlumno()) }); break;
    case "abrir-retos": abrirLosRetos(); break;
    case "abrir-taller": abrirModulo(abrirTaller); break;
    case "mi-codigo": abrirModulo(abrirMiCodigo); break;
    case "tablero": abrirModulo(abrirTablero); break;
    case "area": E.area = valor; render(false); break;
    case "hoja": ir("hoja"); break;
    case "imprimir": imprimir(valor); break;
    case "simulados":
      E.ocultarSimulados = !E.ocultarSimulados;
      almacen.escribir("aithena:ocultar-simulados", E.ocultarSimulados);
      render(false);
      break;
    case "copiar-explicaciones": {
      const d = M.diagnosticarGrupo(grupoDelTablero().alumnos, E.banco);
      const bloques = d.fichas.filter((f) => f.local && conExplicacion(f.historial).length)
        .map((f) => [`${f.nombre}:`, ...conExplicacion(f.historial).map((x, i) => `${i + 1}. ${textoDeArgumento(x)}`)].join("\n"));
      copiar([`Explicaciones guardadas en este dispositivo (${new Date().toLocaleDateString("es-MX")}):`, ...bloques].join("\n\n"));
      break;
    }
    case "docente":
      E.paso = null;
      E.sesion = null;
      ir("docente");
      break;
    case "seguir-previo":
      if (E.previo < E.paso.previos.length - 1) { E.previo += 1; ir("previo"); } else entrarAlCaso();
      break;
    case "estimar":
      c.estimacion = (document.getElementById("estimacion")?.value || "").trim() || null;
      ir("caso");
      break;
    case "sin-estimar": ir("caso"); break;
    case "leer":
      c.primeraLectura = valor === "si" ? "si" : "no";
      ir("caso");
      break;
    case "linea":
      fijarVeredicto("error", Number(valor));
      render(false);
      break;
    case "bien":
      fijarVeredicto("bien", null);
      render(false);
      break;
    case "campo-oracion": c.respuestas.oracion = valor; render(false); break;
    case "rep-pieza": {
      const [i, j] = valor.split(":").map(Number);
      c.repPiezas[i] = j;
      render(false);
      break;
    }
    case "copiar-argumentos": {
      // Con grupo, lista, tema y veredicto: un docente con 45 alumnos tiene que saber qué está leyendo.
      const quien = E.clave ? `Grupo ${E.grupo || "sin grupo"}, lista ${E.lista || "sin número"}` : "AIthena (demo o enlace)";
      const lineas = conExplicacion(E.sesion.registros).map((x, i) => `${i + 1}. ${textoDeArgumento(x)}`);
      copiar([`${quien}. Argumentos de la ronda del ${new Date().toLocaleDateString("es-MX")}:`, ...lineas].join("\n"));
      break;
    }
    case "confianza": c.confianza = Number(valor); render(false); break;
    case "pista":
      c.pistaJugada = M.pistaDeJugada(E.banco, E.paso.caso.tipo);
      c.pistaPedida = true;
      render(false);
      break;
    case "a-prueba": c.faltan = []; c.avisoArgumento = null; ir("prueba"); break;
    case "cambiar": ir("caso"); break;
    case "campo-opcion": c.respuestas[b.dataset.campo] = valor; render(false); break;
    case "campo-modelo": {
      const campo = b.dataset.campo;
      const n = M.formulario(E.paso.caso, c.veredicto).campos.find((f) => f.id === campo).n;
      const modelo = [...(c.respuestas[campo] ?? Array(n).fill(null))];
      // Sin marcar, el primer toque dice «cumple»; después alterna entre «cumple» y «no cumple».
      const i = Number(b.dataset.i);
      modelo[i] = modelo[i] !== true;
      c.respuestas[campo] = modelo;
      render(false);
      break;
    }
    case "razon": c.razon = Number(valor); render(false); break;
    case "revisar": revisarPrueba(); break;
    case "otro-intento": otroIntento(); break;
    case "despues": despuesDeIntentos(); break;
    case "rep-linea": c.repEleccion = Number(valor); render(false); break;
    case "reparar": {
      const eleccion = c.rep.piezas
        ? c.repPiezas.map((j, i) => (j === null ? null : c.rep.piezas[i].opciones[j].texto))
        : c.rep.opciones[c.repEleccion].texto;
      c.repResultado = M.comprobarReparacion(E.paso.caso, eleccion, c.repFinal);
      render(false);
      break;
    }
    case "cerrar": cerrar(); break;
    case "siguiente": avanzar(); break;
    case "otra-ronda":
      E.sesion = M.crearSesion(E.banco, E.sesion.perfil, {
        semilla: Date.now() >>> 0, ahora: Date.now(), areas: E.sesion.areas, historial: historialGuardado(E.clave),
      });
      E.claveSesion = E.clave;
      avanzar();
      break;
    case "inicio": volverAlInicio(); break;
    default: break;
  }
});

raiz.addEventListener("input", (evento) => {
  const el = evento.target;
  if (el.dataset.inicio) {
    E[el.dataset.inicio] = el.value;
    return;
  }
  const c = E.c;
  if (!c) return;
  if (el.dataset.campo) {
    const campo = el.dataset.campo;
    if (el.dataset.parte !== undefined) {
      const par = [...(c.respuestas[campo] ?? ["", ""])];
      par[Number(el.dataset.parte)] = el.value;
      c.respuestas[campo] = par;
    } else {
      c.respuestas[campo] = el.value;
    }
  } else if (el.dataset.campoTexto === "explicacion") {
    c.explicacion = el.value.slice(0, M.AJUSTES.MAX_EXPLICACION);
    const contador = document.getElementById("contador");
    if (contador) contador.textContent = `${c.explicacion.length}/${M.AJUSTES.MAX_EXPLICACION}`;
  } else if (el.hasAttribute("data-rep-final")) {
    c.repFinal = el.value;
  } else if (el.hasAttribute("data-rep-limite")) {
    c.repFinal = { ...(c.repFinal ?? {}), limite: el.value };
  }
});

raiz.addEventListener("change", (evento) => {
  const el = evento.target;
  if (E.c && el.hasAttribute("data-rep-op")) E.c.repFinal = { ...(E.c.repFinal ?? {}), op: el.value };
});

raiz.addEventListener("keydown", (evento) => {
  if (evento.key !== "Enter" || evento.target.tagName !== "INPUT") return;
  const accion = { inicio: "empezar", estimacion: "estimar", prueba: "revisar", reparacion: "reparar" }[E.pantalla];
  if (accion) {
    evento.preventDefault();
    raiz.querySelector(`[data-accion="${accion}"]`)?.click();
  }
});

// Enlace directo a uno o varios casos, para proyectarlos o revisarlos: ?caso=ID[,ID]&nivel=1|2|3.
// No usa ni cambia el perfil guardado.
function colaDelEnlace() {
  const q = new URLSearchParams(location.search);
  const pedidos = (q.get("caso") || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!pedidos.length) return null;
  // Se aceptan ids o códigos opacos (M.codigoCaso). Un id termina en -e o -c y delata la verdad:
  // si llegó un id, se cambia en la barra por su código, que se puede recargar y proyectar.
  const ids = M.idsDelEnlace(E.banco, pedidos);
  // Modo proyector: letra grande para el salón, solo si el enlace sí trae un caso.
  if (q.get("proyector") === "1" && ids.length) document.body.classList.add("proyector");
  if (pedidos.some((x) => /-(e|c)$/.test(x)) && ids.length) {
    q.set("caso", ids.map(M.codigoCaso).join(","));
    history.replaceState(null, "", `${location.pathname}?${q}`);
  }
  return { cola: ids, nivelCola: Number(q.get("nivel")) || 2, pedidos: pedidos.length };
}

// Sin internet: el service worker guarda la app en el teléfono la primera vez que se abre (solo en HTTPS o
// en localhost, que es lo que exige el navegador). Después, todo funciona sin red; lo que necesita a Claude
// espera en la cola y sale cuando vuelve la señal.
function registrarSinConexion() {
  const seguro = location.protocol === "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (seguro && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const marcar = () => document.body.classList.toggle("sin-red", navigator.onLine === false);
  window.addEventListener("online", marcar);
  window.addEventListener("offline", marcar);
  marcar();
}

async function cargar() {
  registrarSinConexion();
  try {
    const respuesta = await fetch("banco.json", { cache: "no-cache" });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    E.banco = await respuesta.json();
    const ultimo = almacen.leer("aithena:ultimo");
    if (ultimo && typeof ultimo === "object") {
      E.grupo = String(ultimo.grupo ?? "");
      E.lista = String(ultimo.lista ?? "");
    }
    E.ocultarSimulados = almacen.leer("aithena:ocultar-simulados") === true;
    // Textos que esperaban red para que Claude los leyera: se mandan ahora y cada vez que vuelve la señal.
    procesarCola().catch(() => {});
    window.addEventListener("online", () => procesarCola().catch(() => {}));
    // La app se abrió desde el QR de un alumno (#docente=...): se guarda en el tablero de este teléfono.
    // Si la app ya estaba abierta en esta pestaña, pegar el enlace del alumno solo cambia el fragmento y la
    // página no se recarga: hashchange hace lo mismo sin recargar.
    window.addEventListener("hashchange", () => {
      const r = recibirDesdeUrl();
      if (r) abrirModulo(abrirTablero, { recibido: r });
    });
    const recibido = recibirDesdeUrl();
    if (recibido) {
      abrirModulo(abrirTablero, { recibido });
      return;
    }
    // Enlace directo a un reto con semilla fija (?reto=agua&semilla=15851): todo el grupo con los mismos
    // números para discutirlo en clase, o una demo que siempre sale igual.
    const q = new URLSearchParams(location.search);
    if (q.get("reto")) {
      const semilla = Number.parseInt(q.get("semilla") ?? "", 10);
      abrirModulo(abrirRetos, { reto: q.get("reto"), semilla: Number.isInteger(semilla) ? semilla : null });
      return;
    }
    const enlace = colaDelEnlace();
    if (enlace) {
      E.clave = null;
      E.perfil = M.perfilNuevo();
      E.sesion = M.crearSesion(E.banco, E.perfil, { cola: enlace.cola, nivelCola: enlace.nivelCola, semilla: Date.now() >>> 0 });
      if (E.sesion.total) { avanzar(); return; }
      ir("inicio");
      E.aviso = "enlace";
      render(false);
      return;
    }
    ir("inicio");
  } catch (error) {
    raiz.innerHTML = `<div class="aviso error"><strong>No se pudo cargar el banco de ejercicios.</strong>${esc(error.message)}</div>`;
  }
}

cargar();
// Tlacuatzin, el compañero de abajo: tocarlo abre el tutor como cualquier módulo (extra puede traer { chispa }).
montarCompanero({ abrir: (extra = {}) => abrirModulo(abrirTlacuache, { modelo: () => modeloDelAlumno(), ...extra }) });
