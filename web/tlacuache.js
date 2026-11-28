// tlacuache.js: la pantalla de Tlacuatzin, el tutor de curiosidad. Toma el <main> de la app y lo devuelve al
// salir, con su propio atributo de eventos (data-t) para no cruzarse con app.js.
//
// - El alumno elige una pregunta sugerida (salen primero las que se apoyan en lo que ya domina) o escribe una.
// - /api/tutor responde con una explicación y una figura acotada; el teléfono la vuelve a validar y la dibuja
//   (tlacuache_figuras.js). Nunca pinta SVG ni HTML que venga del servidor.
// - Usos por día: USOS_POR_DIA por alumno (grupo y número de lista), contados aquí y en el servidor. Un uso
//   solo se descuenta cuando llega una explicación.
// - Sin red, sin clave o sin usos: Tlacuatzin lo dice tal cual y ofrece tres chispas escritas de antemano.

import { estados } from "./cerebro.js";
import { GRAFO } from "./modelo.js";
import { CHISPAS, HISTORIAS, MAX_PREGUNTA, svgDibujo, MIN_PREGUNTA, NOMBRE, USOS_POR_DIA, claveAlumno, diaDeMexico, elegirFrase, spriteTlacuatzin, sugerenciasPara, svgFigura, validarTutor } from "./tlacuache_figuras.js";

export const RUTA = "/api/tutor";
const ESPERA_MS = 30_000;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const leer = (k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

let raiz = null;
let salir = null;
let T = null;
let montado = false;

/** La mascota en pixel art (tlacuache_figuras.js spriteTlacuatzin), con la clase de cada lugar. */
export function svgTlacuatzin({ clase = "tl-mascota", escala = 6 } = {}) {
  return spriteTlacuatzin({ clase: `tl-sprite ${clase}`, escala });
}

function cargarEstilos() {
  if (typeof document === "undefined" || document.querySelector('link[data-tl="estilos"]')) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "tlacuache.css";
  l.dataset.tl = "estilos";
  document.head.appendChild(l);
}

// La hoja de estilos se pide al cargar el módulo: la tarjeta del inicio ya dibuja a la mascota.
cargarEstilos();

const quien = () => leer("aithena:ultimo", {}) ?? {};
const claveUsos = () => `aithena:tlacuache:${claveAlumno(quien().grupo, quien().lista) ?? "sin-grupo"}`;

/** Usos del día en este teléfono: { dia, usados }. */
export function usosDeHoy(ahora = Date.now()) {
  const u = leer(claveUsos(), null);
  const dia = diaDeMexico(ahora);
  return u?.dia === dia ? { dia, usados: Math.max(0, Number(u.usados) || 0) } : { dia, usados: 0 };
}

function gastarUno() {
  const u = usosDeHoy();
  escribir(claveUsos(), { dia: u.dia, usados: u.usados + 1 });
}

/** Los temas que el alumno domina y los que está aprendiendo, del mapa de conexiones (solo lectura). */
function mapaDelAlumno() {
  let m = null;
  let est = {};
  try { m = T.modelo?.() ?? null; est = estados(m) ?? {}; } catch { m = null; est = {}; }
  const sinDatos = !m || !(m.respuestas > 0 || Object.keys(m.nodos ?? {}).length);
  return {
    conocidos: sinDatos ? [] : Object.keys(est).filter((k) => est[k] === "conectado" || est[k] === "olvidando"),
    frontera: Object.keys(est).filter((k) => est[k] === "frontera"),
  };
}

export function cerrarTlacuache() {
  if (T) { T.activo = false; T.ctl?.abort(); }
  compaVisible();
}

/** Abre a Tlacuatzin en `nodo`. modelo(): el modelo del alumno (practicar.js modeloDelAlumno), solo lectura. */
export function abrirTlacuache(nodo, { alSalir, modelo = () => null, ruta = RUTA, chispa = null } = {}) {
  cargarEstilos();
  raiz = nodo;
  salir = alSalir ?? (() => {});
  T = { activo: true, modelo, ruta, pantalla: "inicio", respuesta: null, pregunta: "", aviso: null, ctl: null, origen: null };
  // Desde el globo del compañero: abre directo la chispa escrita de antemano de la que habló.
  const c = CHISPAS.find((x) => x.id === chispa);
  if (c) Object.assign(T, { pregunta: c.pregunta, respuesta: c.respuesta, origen: "guardada", pantalla: "respuesta", chispaId: c.id, paso: 0, escena: 0 });
  if (!montado) montar();
  compaVisible();
  pintar(true);
}

const RESTO = {
  sin_red: "No hay conexión. Te soy honesto: sin internet no puedo traer una explicación nueva. Mientras, aquí van tres chispas que traje de antes.",
  apagado: "Hoy no puedo pensar respuestas nuevas: la conexión con el tutor está apagada en este sitio. Mientras, aquí van tres chispas que traje de antes.",
  agotadas: `Ya usaste tus ${USOS_POR_DIA} chispas de hoy. Mañana hay más. Las tres que traje de antes no gastan nada.`,
  lento: "Esta vez la idea tardó demasiado en llegar y se cortó. No gastaste chispa. Prueba otra vez, quizá con una pregunta más corta, o mira una de las que traje de antes.",
  fallo: "Esta vez no me llegó una explicación que pudiera revisar bien, así que no te la muestro. No gastaste chispa. Prueba otra vez o mira una de las que traje de antes.",
};

function pintar(foco = false) {
  if (!T?.activo) return;
  const u = usosDeHoy();
  const quedan = Math.max(0, USOS_POR_DIA - u.usados);
  const { conocidos, frontera } = mapaDelAlumno();
  const cabeza = `
    <div class="tl-cabeza">
      ${svgTlacuatzin()}
      <div>
        <p class="paso">Tutor de curiosidad</p>
        <h1>${NOMBRE}</h1>
        <p class="tl-lema">En relatos de pueblos de México, el tlacuache se robó el fuego y lo compartió con la gente; por eso su cola quedó pelona. ${NOMBRE} te trae una chispa de lo que viene más adelante en tu camino.</p>
      </div>
    </div>
    <p class="tl-contador" aria-live="polite"><span class="tl-chispas-iconos" aria-hidden="true">${Array.from({ length: USOS_POR_DIA }, (_, i) => `<span class="tl-chispa${i < quedan ? " viva" : ""}"></span>`).join("")}</span>
      Te ${quedan === 1 ? "queda" : "quedan"} <strong>${quedan} de ${USOS_POR_DIA}</strong> chispas hoy.</p>`;
  let cuerpo = "";
  if (T.pantalla === "inicio") {
    const sug = sugerenciasPara([...conocidos, ...frontera], 4);
    cuerpo = `
      <div class="tarjeta tl-preguntar">
        <h2>¿Qué te da curiosidad?</h2>
        <p class="sub">${conocidos.length ? `Te explico algo un paso más allá de lo que ya dominas (${conocidos.length} temas en tu mapa).` : "Haz el diagnóstico o practica un poco y conectaré la explicación con lo que ya dominas."}</p>
        <div class="tl-sugerencias">${sug.map((s) => `<button type="button" class="opcion" data-t="sugerencia" data-tv="${esc(s)}">${esc(s)}</button>`).join("")}</div>
        <div class="campo"><label for="tl-pregunta">O escribe tu pregunta</label>
          <textarea id="tl-pregunta" rows="3" maxlength="${MAX_PREGUNTA}" placeholder="Por ejemplo: ¿por qué el hielo flota?">${esc(T.pregunta)}</textarea></div>
        <p class="sub">No escribas tu nombre, tu escuela ni datos personales. ${NOMBRE} no los necesita.</p>
        ${T.aviso ? `<p class="aviso">${esc(T.aviso)}</p>` : ""}
        <div class="acciones"><button type="button" class="boton principal" data-t="preguntar" ${quedan ? "" : "disabled"}>Pedir una chispa</button></div>
      </div>
      ${chispasGuardadas("Chispas que traje de antes (no gastan)")}`;
  } else if (T.pantalla === "pensando") {
    cuerpo = `<div class="tarjeta tl-pensando" aria-busy="true"><p><strong>${NOMBRE} está pensando</strong></p><p class="sub">«${esc(T.pregunta)}»</p><div class="tl-barra-espera"><span></span></div>
      <div class="acciones"><button type="button" class="boton texto" data-t="cancelar">Cancelar</button></div></div>`;
  } else if (T.pantalla === "respuesta") {
    cuerpo = vistaRespuesta(T.respuesta, T.origen);
  } else if (T.pantalla === "historia") {
    cuerpo = vistaHistoria(HISTORIAS[T.chispaId]);
  } else {
    cuerpo = `<div class="tarjeta tl-honesto"><p>${esc(RESTO[T.pantalla] ?? RESTO.fallo)}</p></div>
      ${chispasGuardadas("Chispas que traje de antes")}
      <div class="acciones"><button type="button" class="boton" data-t="otra">Volver a preguntar</button></div>`;
  }
  raiz.innerHTML = `
    <div class="modulo tlacuache">
      ${cabeza}
      ${cuerpo}
      <p class="sub tl-fuente">El relato del tlacuache que roba el fuego se cuenta entre mazatecos y otros pueblos de México; el antropólogo Alfredo López Austin lo estudió en <em>Los mitos del tlacuache</em> (1990). Las explicaciones nuevas las escribe Claude, una IA: pueden tener errores, así que comprueba las cuentas.</p>
      <div class="acciones"><button type="button" class="boton texto" data-t="salir">Volver al inicio</button></div>
    </div>`;
  if (foco) raiz.focus?.();
}

function chispasGuardadas(titulo) {
  return `<div class="tl-guardadas"><h2>${esc(titulo)}</h2>
    ${CHISPAS.map((c) => `<button type="button" class="modulo-tarjeta tl-guardada" data-t="guardada" data-tv="${c.id}"><strong>${esc(c.pregunta)}</strong><span class="sub">${esc(c.respuesta.idea)}</span></button>`).join("")}</div>`;
}

/**
 * La explicación, pausada: una pantalla por paso, con la figura que se va armando (svgFigura hasta), y al final la
 * figura completa, la conexión y la pregunta para pensar. Pedido del dueño (28-nov): «es demasiado texto junto
 * ... quiero lecciones más pausadas, quizá con imágenes y figuras intermedias».
 */
function pantallasDe(r) {
  if (r.tipo_de_pregunta === "personal" || r.tipo_de_pregunta === "fuera") return [{ final: true }];
  const n = r.pasos.length;
  return [{ inicio: true }, ...r.pasos.map((p, i) => ({ paso: p, i, hasta: (i + 1) / (n + 1) })), { final: true }];
}

function puntos(actual, total, etiqueta) {
  return `<ol class="tl-puntos" aria-label="${esc(etiqueta)} ${actual + 1} de ${total}">${Array.from({ length: total }, (_, i) => `<li class="${i < actual ? "visto" : i === actual ? "aqui" : ""}"></li>`).join("")}</ol>`;
}

function navegacion(actual, total, { ultimo = "" } = {}) {
  return `<div class="tl-nav">
      <button type="button" class="boton texto" data-t="atras" ${actual === 0 ? "disabled" : ""}>Anterior</button>
      <span class="tl-nav-cuenta">${actual + 1} de ${total}</span>
      ${actual < total - 1 ? '<button type="button" class="boton principal" data-t="adelante">Siguiente</button>' : ultimo}
    </div>`;
}

function vistaRespuesta(r, origen) {
  const pantallas = pantallasDe(r);
  const k = Math.min(T.paso ?? 0, pantallas.length - 1);
  const p = pantallas[k];
  const tema = r.conexion?.tema && GRAFO[r.conexion.tema] ? GRAFO[r.conexion.tema].nombre : null;
  const historia = origen === "guardada" ? HISTORIAS[T.chispaId] : null;
  let cuerpo;
  if (p.inicio) {
    cuerpo = `${r.idea ? `<p class="tl-idea">${esc(r.idea)}</p>` : ""}
      <p class="sub">${r.pasos.length} pasos cortos. Avanza a tu ritmo: la figura se va armando contigo.</p>`;
  } else if (p.paso) {
    const fig = svgFigura(r.figura, { hasta: p.hasta });
    cuerpo = `<p class="tl-paso-num">Paso ${p.i + 1}</p>
      <p class="tl-paso-texto">${esc(p.paso)}</p>
      ${fig ? `<figure class="tl-figura-marco">${fig}</figure>` : ""}`;
  } else {
    const fig = svgFigura(r.figura);
    cuerpo = `${r.tipo_de_pregunta === "personal" || r.tipo_de_pregunta === "fuera" ? r.pasos.map((x) => `<p class="tl-paso-texto">${esc(x)}</p>`).join("") : ""}
      ${fig ? `<figure class="tl-figura-marco">${fig}${r.pie ? `<figcaption class="sub">${esc(r.pie)}</figcaption>` : ""}</figure>` : ""}
      ${tema ? `<div class="tl-conexion"><span class="etiqueta">Lo conectas con lo que ya sabes</span><p><strong>${esc(tema)}.</strong> ${esc(r.conexion.texto)}</p></div>` : ""}
      ${r.pregunta_para_pensar ? `<div class="tl-pensar"><span class="etiqueta">Para pensar tú</span><p>${esc(r.pregunta_para_pensar)}</p></div>` : ""}
      ${historia ? `<button type="button" class="modulo-tarjeta tl-ir-historia" data-t="historia"><span class="etiqueta">Microlección de historia · ${historia.escenas.length} escenas</span><strong>${esc(historia.titulo)}</strong></button>` : ""}`;
  }
  const ultimo = '<button type="button" class="boton principal" data-t="otra">Otra pregunta</button>';
  return `
    <article class="tarjeta tl-respuesta tl-lento">
      <p class="etiqueta">${origen === "guardada" ? "Chispa que traje de antes" : "Chispa nueva"}${r.tipo_de_pregunta === "tarea" ? " · la idea de fondo, no el resultado de tu ejercicio" : ""}</p>
      <p class="sub tl-eco">«${esc(T.pregunta)}»</p>
      <h2>${esc(r.titulo)}</h2>
      ${pantallas.length > 1 ? puntos(k, pantallas.length, "Pantalla") : ""}
      <div class="tl-pantalla" aria-live="polite">${cuerpo}</div>
      ${pantallas.length > 1 ? navegacion(k, pantallas.length, { ultimo }) : `<div class="acciones">${ultimo}</div>`}
    </article>`;
}

/** La microlección de historia, una escena por pantalla, cada una con su dibujo o su figura; al final, las fuentes. */
function vistaHistoria(h) {
  if (!h) return "";
  const total = h.escenas.length + 1;
  const k = Math.min(T.escena ?? 0, total - 1);
  let cuerpo;
  if (k < h.escenas.length) {
    const e = h.escenas[k];
    const visual = e.figura ? svgFigura(e.figura, { hasta: e.hasta ?? 1 }) : svgDibujo(e.dibujo, e.alt);
    cuerpo = `${visual ? `<figure class="tl-escena-visual ${e.figura ? "tl-figura-marco" : "tl-dibujo-marco"}">${visual}</figure>` : ""}
      <p class="tl-paso-texto">${esc(e.texto)}</p>`;
  } else {
    cuerpo = `<p class="tl-paso-texto">Todo lo que leíste sale de estos textos antiguos y modernos:</p>
      <ul class="tl-fuentes">${h.fuentes.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`;
  }
  const ultimo = '<button type="button" class="boton principal" data-t="explicacion">Volver a la chispa</button>';
  return `
    <section class="tarjeta tl-historia tl-lento" aria-labelledby="tl-historia-titulo">
      <span class="etiqueta">Microlección de historia</span>
      <h2 id="tl-historia-titulo">${esc(h.titulo)}</h2>
      <p class="tl-epoca">${esc(h.epoca)}</p>
      ${puntos(k, total, "Escena")}
      <div class="tl-pantalla" aria-live="polite">${k === h.escenas.length ? "<p class=\"etiqueta\">De dónde sabemos esto</p>" : ""}${cuerpo}</div>
      ${navegacion(k, total, { ultimo })}
    </section>`;
}

async function preguntar(pregunta) {
  const p = String(pregunta ?? "").replace(/\s+/g, " ").trim();
  if (p.length < MIN_PREGUNTA) { T.aviso = "Escribe una pregunta un poco más larga."; return pintar(); }
  if (p.length > MAX_PREGUNTA) { T.aviso = `Tu pregunta pasa de ${MAX_PREGUNTA} caracteres: recórtala.`; return pintar(); }
  if (usosDeHoy().usados >= USOS_POR_DIA) { T.pantalla = "agotadas"; return pintar(true); }
  T.pregunta = p;
  T.aviso = null;
  T.pantalla = "pensando";
  pintar();
  const { conocidos, frontera } = mapaDelAlumno();
  const q = quien();
  const ctl = new AbortController();
  T.ctl = ctl;
  const reloj = setTimeout(() => ctl.abort(), ESPERA_MS);
  let pantalla = "fallo";
  try {
    const r = await fetch(T.ruta, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ grupo: q.grupo ?? "", lista: q.lista ?? "", pregunta: p, conocidos, frontera }),
      signal: ctl.signal,
    });
    const d = await r.json().catch(() => null);
    if (!T.activo || T.ctl !== ctl) return;
    if (r.ok && d?.disponible) {
      const v = validarTutor(d, { temas: [...conocidos, ...frontera] });
      if (v.ok) {
        gastarUno();
        T.respuesta = v.respuesta;
        T.chispaId = null;
        T.paso = 0;
        T.origen = "nueva";
        T.pantalla = "respuesta";
        return pintar(true);
      }
    } else if (r.status === 400) {
      T.aviso = d?.motivo === "pregunta demasiado larga" ? `Tu pregunta pasa de ${MAX_PREGUNTA} caracteres: recórtala.` : "Escribe una pregunta un poco más larga.";
      T.pantalla = "inicio";
      return pintar(true);
    } else if (d?.motivo === "limite_diario") {
      // El servidor ya contó los usos de hoy de este alumno (por ejemplo, desde otro teléfono).
      escribir(claveUsos(), { dia: usosDeHoy().dia, usados: USOS_POR_DIA });
      pantalla = "agotadas";
    } else if (["sin_clave", "sin_paquete", "clave_rechazada"].includes(d?.motivo) || r.status === 404) {
      pantalla = "apagado";
    } else if (d?.motivo === "red") {
      // «red» del servidor es que la API no respondió a tiempo (en Netlify, 9.5 s); el teléfono sí tiene red.
      pantalla = typeof navigator !== "undefined" && navigator.onLine === false ? "sin_red" : "lento";
    } else if (d?.motivo === "tope") {
      pantalla = "apagado";
    }
  } catch {
    if (!T.activo || T.ctl !== ctl) return;
    pantalla = typeof navigator !== "undefined" && navigator.onLine === false ? "sin_red" : "fallo";
  } finally {
    clearTimeout(reloj);
  }
  T.pantalla = pantalla;
  pintar(true);
}

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!T?.activo) return;
    const b = ev.target.closest("[data-t]");
    if (!b || b.disabled) return;
    const accion = b.dataset.t;
    if (accion === "sugerencia") {
      T.pregunta = b.dataset.tv;
      preguntar(T.pregunta);
    } else if (accion === "preguntar") {
      T.pregunta = raiz.querySelector("#tl-pregunta")?.value ?? "";
      preguntar(T.pregunta);
    } else if (accion === "guardada") {
      const c = CHISPAS.find((x) => x.id === b.dataset.tv);
      if (!c) return;
      T.pregunta = c.pregunta;
      T.respuesta = c.respuesta;
      T.chispaId = c.id;
      T.paso = 0;
      T.escena = 0;
      T.origen = "guardada";
      T.pantalla = "respuesta";
      pintar(true);
    } else if (accion === "cancelar") {
      T.ctl?.abort();
      T.ctl = null;
      T.pantalla = "inicio";
      pintar(true);
    } else if (accion === "adelante" || accion === "atras") {
      const d = accion === "adelante" ? 1 : -1;
      if (T.pantalla === "historia") T.escena = Math.max(0, (T.escena ?? 0) + d);
      else T.paso = Math.max(0, (T.paso ?? 0) + d);
      pintar();
      raiz.querySelector(".tl-lento")?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    } else if (accion === "historia") {
      T.pantalla = "historia";
      T.escena = 0;
      pintar(true);
    } else if (accion === "explicacion") {
      T.pantalla = "respuesta";
      pintar(true);
    } else if (accion === "otra") {
      T.pantalla = "inicio";
      T.respuesta = null;
      pintar(true);
    } else if (accion === "salir") {
      cerrarTlacuache();
      salir();
    }
  });
  raiz.addEventListener("input", (ev) => {
    if (T?.activo && ev.target?.id === "tl-pregunta") T.pregunta = ev.target.value;
  });
}

// ---------------------------------------------------------------------------
// El compañero de abajo: Tlacuatzin en pixel art, fijo en la esquina, que a veces dice algo
// ---------------------------------------------------------------------------
//
// - Habla poco y por eventos, nunca por reloj (lectura de Gemini Neon, 28-nov: el «efecto Clippy»): la primera
//   visita del día a los 4 s y al volver al inicio o al mapa, 3 veces por visita como máximo; el globo se va
//   solo a los 12 s si no lo tocas. «Silenciar hoy» lo repliega a la orilla, quieto, hasta mañana.
// - La brasa de la cola es el medidor de chispas del día (data-chispas): con 0, se apaga y se duerme.
// - No estorba: solo aparece en el inicio y en el mapa; se esconde en la práctica, los retos y el tutor, y mientras el alumno escribe (el teclado del
//   teléfono lo subiría encima del texto), y el contenido gana espacio abajo para que no tape botones.
// - Tocarlo abre el tutor; tocar un globo con gancho abre esa chispa ya escrita (sin red ni usos).

const COMPA = { nodo: null, abrir: null, vez: 0, ultima: null, dichas: 0, cierre: null, frase: null, teclado: false, lugar: null };
const ESPERA_PRIMERA_MS = 4_000;
const MAX_FRASES = 3;
const DURA_GLOBO_MS = 12_000;

const callado = () => leer("aithena:tlacuache:callado", null) === diaDeMexico();
const escribiendo = () => {
  const a = typeof document !== "undefined" ? document.activeElement : null;
  return Boolean(a && (a.tagName === "TEXTAREA" || (a.tagName === "INPUT" && !["button", "checkbox", "radio"].includes(a.type)) || a.isContentEditable));
};
function lugar() {
  if (document.querySelector("#app .modulos-inicio")) return "inicio";
  if (document.querySelector("#app .cerebro")) return "mapa";
  return "otro";
}

/** Muestra u oculta al compañero según la pantalla: dentro del tutor ya está la mascota grande. */
function compaVisible() {
  if (!COMPA.nodo) return;
  // Solo vive en el inicio y en el mapa: en la práctica, los retos o las historias tapaba la figura y el texto
  // a 375 px (medido por la sesión de interfaz, 28-nov).
  const oculto = Boolean(T?.activo) || escribiendo() || COMPA.teclado || lugar() === "otro";
  COMPA.nodo.classList.toggle("oculto", oculto);
  COMPA.nodo.classList.toggle("replegado", callado());
  COMPA.nodo.dataset.chispas = String(Math.max(0, USOS_POR_DIA - usosDeHoy().usados));
  if (oculto) callar(false);
}

function callar(paraHoy) {
  if (!COMPA.nodo) return;
  clearTimeout(COMPA.cierre);
  COMPA.nodo.classList.remove("hablando");
  COMPA.nodo.querySelector(".tl-globo").hidden = true;
  COMPA.frase = null;
  if (paraHoy) {
    escribir("aithena:tlacuache:callado", diaDeMexico());
    // Callado se repliega a la orilla: solo asoma la cola con la brasa, quieto (sin animación).
    COMPA.nodo.classList.add("replegado");
  }
}

/** Dice una frase en el globo. Devuelve la frase o null si no tocaba hablar. */
export function compaDice(frase = null, { forzar = false } = {}) {
  if (!COMPA.nodo || (!forzar && (callado() || T?.activo || escribiendo() || document.hidden))) return null;
  const quedan = Math.max(0, USOS_POR_DIA - usosDeHoy().usados);
  const f = frase ?? elegirFrase({ lugar: lugar(), quedan, vez: COMPA.vez, ultima: COMPA.ultima });
  COMPA.vez += 1;
  COMPA.ultima = f.texto;
  COMPA.dichas += 1;
  COMPA.frase = f;
  const globo = COMPA.nodo.querySelector(".tl-globo");
  globo.querySelector(".tl-globo-texto").textContent = f.texto;
  globo.querySelector('[data-compa="abrir"]').textContent = f.chispa ? "Ver cómo (no gasta chispa)" : "Preguntarle algo";
  globo.hidden = false;
  COMPA.nodo.classList.add("hablando");
  // La cabeza «habla» 1.6 s; el globo se queda hasta 9 s.
  setTimeout(() => COMPA.nodo?.classList.remove("hablando"), 1_600);
  clearTimeout(COMPA.cierre);
  COMPA.cierre = setTimeout(() => callar(false), DURA_GLOBO_MS);
  return f;
}

/**
 * Pone al compañero en la página una sola vez. abrir(extra): abre el tutor como módulo de la app (app.js le
 * pasa abrirModulo); extra puede traer { chispa }.
 */
export function montarCompanero({ abrir } = {}) {
  if (typeof document === "undefined" || COMPA.nodo) return;
  cargarEstilos();
  COMPA.abrir = abrir ?? null;
  const nodo = document.createElement("div");
  nodo.className = "tl-compa";
  nodo.innerHTML = `
    <div class="tl-globo" role="status" hidden>
      <p class="tl-globo-texto"></p>
      <div class="tl-globo-acciones">
        <button type="button" class="tl-globo-boton principal" data-compa="abrir">Pedir una chispa</button>
        <button type="button" class="tl-globo-boton" data-compa="callar">Silenciar hoy</button>
      </div>
    </div>
    <button type="button" class="tl-compa-boton" data-compa="tocar" aria-label="${NOMBRE}: abrir el tutor de curiosidad">${spriteTlacuatzin({ clase: "tl-sprite tl-compa-sprite", escala: 4 })}</button>`;
  document.body.appendChild(nodo);
  document.body.classList.add("tl-con-compa");
  COMPA.nodo = nodo;
  nodo.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-compa]");
    if (!b) return;
    const accion = b.dataset.compa;
    if (accion === "callar") { callar(true); return; }
    if (accion === "tocar" && COMPA.nodo.classList.contains("replegado")) {
      // Replegado, el primer toque lo trae de vuelta (y deja de estar callado hoy).
      escribir("aithena:tlacuache:callado", null);
      COMPA.nodo.classList.remove("replegado");
      compaDice(null, { forzar: true });
      return;
    }
    // Tocar el botón del globo o al tlacuache con el globo abierto acepta lo que dijo.
    const chispa = COMPA.frase?.chispa ?? null;
    callar(false);
    COMPA.abrir?.(chispa ? { chispa } : {});
  });
  // Mientras el globo está enfocado o bajo el dedo no se va solo.
  const globo = nodo.querySelector(".tl-globo");
  for (const ev of ["pointerenter", "focusin"]) globo.addEventListener(ev, () => clearTimeout(COMPA.cierre));
  document.addEventListener("focusin", compaVisible);
  document.addEventListener("focusout", () => setTimeout(compaVisible, 0));
  // Con el teclado del teléfono abierto (la ventana visible baja más de 150 px) se esconde.
  window.visualViewport?.addEventListener("resize", () => {
    COMPA.teclado = window.innerHeight - window.visualViewport.height > 150;
    compaVisible();
  });
  // Habla por eventos, no por reloj: la primera visita del día y al volver al inicio o al mapa desde otra
  // pantalla, 3 veces por visita como máximo.
  new MutationObserver(() => {
    compaVisible();
    const l = lugar();
    if (l !== COMPA.lugar) {
      const antes = COMPA.lugar;
      COMPA.lugar = l;
      if (antes && l !== "otro" && COMPA.dichas < MAX_FRASES && !COMPA.frase) setTimeout(() => compaDice(), 900);
    }
  }).observe(document.getElementById("app") ?? document.body, { childList: true });
  COMPA.lugar = lugar();
  compaVisible();
  if (leer("aithena:tlacuache:saludo", null) !== diaDeMexico()) {
    setTimeout(() => {
      if (compaDice()) escribir("aithena:tlacuache:saludo", diaDeMexico());
    }, ESPERA_PRIMERA_MS);
  }
}
