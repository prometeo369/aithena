// app.js: la interfaz del alumno. Toda la lógica (verdad, pruebas, puntos, selector) vive en motor.js;
// aquí solo se dibujan las pantallas y se guardan las respuestas.
import * as M from "./motor.js";

const raiz = document.getElementById("app");
const barraEstado = document.getElementById("estado");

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
};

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
  escribir(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      // Sin almacenamiento (ventana privada o bloqueado): la ronda sigue, solo no se guarda.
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
    repFinal: null,
    repResultado: null,
    registro: null,
  };
}

function conSigno(n) {
  return n > 0 ? `+${n}` : n < 0 ? `${M.MENOS}${Math.abs(n)}` : "0";
}

function ir(pantalla) {
  E.pantalla = pantalla;
  E.aviso = null;
  render(true);
}

// ---------------------------------------------------------------------------
// Flujo
// ---------------------------------------------------------------------------

function claveDelFormulario() {
  const grupo = (E.grupo || "").trim().toUpperCase().replace(/:/g, "-") || "SIN-GRUPO";
  const lista = (E.lista || "").trim().replace(/:/g, "-") || "0";
  return `aithena:perfil:${grupo}:${lista}`;
}

function historial() {
  if (E.clave) return almacen.leer(`${E.clave}:registros`) ?? [];
  return E.sesion?.registros ?? [];
}

/** Alumnos guardados en este dispositivo más el grupo simulado, para el tablero del docente. */
function grupoDelTablero() {
  const locales = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const m = k && k.match(/^aithena:perfil:(.+):([^:]+)$/);
      if (!m || m[2] === "registros") continue;
      const hist = almacen.leer(`${k}:registros`) ?? [];
      if (!hist.length) continue;
      locales.push({ nombre: `${m[1] === "SIN-GRUPO" ? "" : `${m[1]} · `}lista ${m[2]}`, historial: hist, perfil: almacen.leer(k), local: true });
    }
  } catch {
    // Sin almacenamiento: solo el grupo simulado.
  }
  E.grupoSimulado ??= M.grupoSimulado(E.banco, { alumnos: 44 });
  return { alumnos: [...locales, ...E.grupoSimulado], simulados: E.grupoSimulado.length, locales: locales.length };
}

function empezar(demo) {
  if (demo) {
    E.clave = null;
    E.perfil = M.perfilNuevo();
  } else {
    E.clave = claveDelFormulario();
    E.perfil = almacen.leer(E.clave) ?? M.perfilNuevo();
  }
  E.sesion = M.crearSesion(E.banco, E.perfil, { demo, semilla: Date.now() >>> 0, ahora: Date.now(), areas: areasElegidas() });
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
  if (ESQUEMAS_CON_ESTIMACION.has(E.paso.caso.evidencia.tipo) && E.c.intentos.length === 0) ir("estimacion");
  else ir("caso");
}

function revisarPrueba() {
  const { caso, nivel } = E.paso;
  const c = E.c;
  for (const campo of M.formulario(caso, c.veredicto).campos) {
    if (campo.tipo === "modelo" && !c.respuestas[campo.id]) c.respuestas[campo.id] = Array(campo.n).fill(true);
  }
  const ev = M.evaluarIntento(caso, { veredicto: c.veredicto, linea: c.linea, prueba: c.respuestas });
  if (!ev.completo) {
    c.faltan = ev.faltan;
    render(false);
    document.querySelector(".campo.invalido input, .campo.invalido button")?.focus();
    return;
  }
  if (nivel === 1 && c.veredicto === "error" && c.razon === null) {
    c.faltan = ["razon"];
    render(false);
    return;
  }
  c.faltan = [];
  if (c.intentos.length === 0 && nivel === 1 && c.veredicto === "error") {
    c.razonCorrecta = caso.razones[c.razon]?.correcta ?? null;
  }
  c.intentos.push(ev);
  ir("retro");
}

function otroIntento() {
  const c = E.c;
  c.veredicto = null;
  c.linea = null;
  c.respuestas = {};
  c.razon = null;
  c.faltan = [];
  ir("caso");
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
  });
  if (E.clave) {
    almacen.escribir(E.clave, E.sesion.perfil);
    const historial = almacen.leer(`${E.clave}:registros`) ?? [];
    historial.push({ ...c.registro, cuando: new Date().toISOString(), estimacion: c.estimacion });
    almacen.escribir(`${E.clave}:registros`, historial.slice(-500));
  }
  ir("revelado");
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
  if (campo.tipo === "modelo") {
    const modelo = valor ?? Array(campo.n).fill(true);
    const botones = modelo.map((v, i) => `<button type="button" class="opcion" data-accion="campo-modelo" data-campo="${campo.id}" data-i="${i}" aria-pressed="${v ? "true" : "false"}">Elemento ${i + 1}<small>${v ? "cumple" : "no cumple"}</small></button>`).join("");
    return `<fieldset class="grupo"><legend>${esc(campo.etiqueta)}: toca para cambiar</legend><div class="modelo">${botones}</div></fieldset>`;
  }
  return "";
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

// ---------------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------------

const PANTALLAS = {
  inicio() {
    return `
      <h1>Revisa a la IA antes de creerle</h1>
      <p>Las IA responden con mucha seguridad, también cuando se equivocan. Aquí entrenas a decidir cuándo creerle, a encontrar dónde falla y a comprobarlo tú.</p>
      <div class="acciones">
        <button type="button" class="boton" data-accion="demo">Ver la demo (2 casos)</button>
      </div>
      <div class="tarjeta">
        <ul class="lista-plana">
          <li>Verás respuestas de una IA a problemas de matemáticas y lógica. Unas están bien y otras tienen un error en una línea.</li>
          <li>Para decir que una respuesta está bien o que tiene un error, das una prueba. Aquí nadie decide por corazonada.</li>
          <li>Equivocarte es parte del entrenamiento: cada tropiezo te dice qué revisar.</li>
        </ul>
      </div>
      <div class="tarjeta">
        <div class="campo"><label for="grupo">Código de grupo (si tu docente te dio uno)</label>
          <input id="grupo" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" data-inicio="grupo" value="${esc(E.grupo)}"></div>
        <div class="campo"><label for="lista">Número de lista</label>
          <input id="lista" type="text" inputmode="numeric" autocomplete="off" data-inicio="lista" value="${esc(E.lista)}"></div>
        ${selectorAreas()}
        <div class="acciones">
          <button type="button" class="boton principal" data-accion="empezar">Empezar</button>
          <button type="button" class="boton texto" data-accion="ver-patrones">Ver mis patrones</button>
        </div>
        <p class="sub">Sin cuenta ni contraseña. Tu avance se guarda solo en este dispositivo.</p>
      </div>
      <div class="acciones">
        <button type="button" class="boton texto" data-accion="docente">Soy docente: ver el tablero del grupo</button>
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
        ${burbujaIA(p.caso.lineas, {}, "Solución correcta")}
        <div class="regla"><strong>La regla:</strong> ${esc(p.caso.regla)}</div>
        <p class="sub">Enseguida verás una respuesta de la IA sobre lo mismo. Esa sí trae un error.</p>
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
    const ultimo = c.intentos.at(-1);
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
      ${c.estimacion ? `<p class="sub">Tu estimación: ${esc(c.estimacion)}</p>` : ""}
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
    const explicacion = forma.explicacionLibre ? `
      <div class="campo"><label for="explicacion">En una línea: ${esc(forma.preguntaLibre)} <span class="sub">(opcional)</span></label>
        <textarea id="explicacion" maxlength="${forma.maxExplicacion}" data-campo-texto="explicacion">${esc(c.explicacion)}</textarea>
        <span class="contador" id="contador">${c.explicacion.length}/${forma.maxExplicacion}</span></div>` : "";
    const faltan = c.faltan.length
      ? `<div class="aviso error" role="alert"><strong>Falta completar algo</strong>Revisa los campos marcados. Si un número no se pudo leer, escríbelo así: −3, 12, 0.5 o 3/4. Esto no cuenta como intento.</div>` : "";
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
    const ev = c.intentos.at(-1);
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
    const aviso = M.avisoCalibracion(caso, c.confianza, primero.forma, primero.acierto);
    const apuesta = nivel === 1
      ? "En el nivel 1, acertar vale 1 punto con cualquier confianza."
      : `Apostaste «${M.NOMBRE_CERTEZA[c.confianza]}»: ${conSigno(M.PUNTOS_CERTEZA[c.confianza][0])} si acertabas, ${conSigno(M.PUNTOS_CERTEZA[c.confianza][1])} si fallabas.`;
    let nivelTexto = "";
    if (reg.cambio_nivel > 0) {
      nivelTexto = `<div class="aviso bien"><strong>Subes al nivel ${nivel + 1} en ${esc(caso.tema)}.</strong>${nivel + 1 === 2 ? "Desde ahora, las respuestas de este tema pueden estar bien o tener un error." : "Desde ahora, la pista llega solo después de tu primer intento."}</div>`;
    } else if (reg.cambio_nivel < 0) {
      nivelTexto = `<div class="aviso pista"><strong>Vuelves al nivel ${nivel - 1} en ${esc(caso.tema)}.</strong>Repasa la solución correcta de arriba. El siguiente caso de este tema trae el error avisado.</div>`;
    }
    const ultimo = E.sesion.registros.length >= E.sesion.total;
    return `
      ${progreso()}
      ${bloque}
      <div class="regla"><strong>La regla:</strong> ${esc(caso.regla)}</div>
      <div class="tarjeta"><span class="etiqueta">La comprobación</span><p>${esc(M.comprobacion(caso))}</p></div>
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
    const nombres = (lista) => (lista.length > 10 ? `${lista.slice(0, 10).join(", ")} y ${lista.length - 10} más` : lista.join(", "));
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
        <a class="boton" href="?caso=${encodeURIComponent(t.caso)}&nivel=2&proyector=1" target="_blank" rel="noopener">Proyectar el caso que más se falló</a>
      </div>`).join("") || "<p>Sin datos todavía.</p>";
    const prioridad = d.fichas
      .filter((f) => f.diagnostico.cuadrante !== "datos_insuficientes")
      .sort((a, b) => orden.indexOf(a.diagnostico.cuadrante) - orden.indexOf(b.diagnostico.cuadrante)
        || (a.diagnostico.tasa ?? 0) - (b.diagnostico.tasa ?? 0));
    const filas = prioridad.slice(0, 60).map((f) => {
      const x = f.diagnostico;
      const muy = f.historial.filter((r) => r.confianza === 3 && r.sesion !== null);
      const ciegos = x.puntos_ciegos.map((p) => p.tema).join("; ") || "ninguno todavía";
      return `<details class="alumno"><summary><span>${esc(f.nombre)}${f.local ? " (este dispositivo)" : ""}</span><span class="sub">${esc(M.CUADRANTES[x.cuadrante].nombre)}</span></summary>
        <ul class="lista-plana">
          <li>Resolvió con prueba ${x.aciertos} de ${x.casos} casos.</li>
          <li>Cuando dijo «muy seguro», acertó ${muy.filter((r) => r.acierto).length} de ${muy.length}.</li>
          ${x.deteccion === null ? "" : `<li>Detección (errores que encontró menos falsas alarmas, en el nivel 2): ${x.deteccion.toFixed(2)}.</li>`}
          ${x.ubica_sin_probar === null ? "" : `<li>Ubica el error sin poder probarlo en ${Math.round(x.ubica_sin_probar * 100)} % de los casos donde lo ubica.</li>`}
          <li>Puntos ciegos: ${esc(ciegos)}.</li>
        </ul></details>`;
    }).join("");
    return `
      <h1>Tablero del docente</h1>
      <div class="aviso info"><strong>${g.simulados ? "Grupo de ejemplo" : "Tu grupo"}</strong>${g.simulados
        ? `${g.simulados} alumnos simulados con el selector real de AIthena${g.locales ? `, más ${g.locales} alumno(s) guardado(s) en este dispositivo` : ""}. Con un servidor, cada teléfono alimentaría este mismo tablero.`
        : ""}</div>
      <h2>¿Dónde está cada alumno?</h2>
      <p class="sub">Confianza contra acierto, calculados con lo que hicieron, no con lo que creen de sí. Las etiquetas solo las ve el docente.</p>
      <div class="cuadrantes">${tarjetas}</div>
      ${sinDatos}
      <h2>Las trampas que más pasaron</h2>
      ${trampas}
      <h2>Alumno por alumno</h2>
      <p class="sub">Primero los que más necesitan atención.</p>
      ${filas}
      <div class="acciones"><button type="button" class="boton" data-accion="inicio">Inicio</button></div>`;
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
      ? '<p class="sub">Lo que fallaste estando muy seguro va a volver en unos días, con otros números.</p>' : "";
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
  raiz.innerHTML = PANTALLAS[E.pantalla]();
  if (E.paso && !["inicio", "resumen", "patrones", "docente"].includes(E.pantalla)) {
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
      E.sesion = null;
      E.paso = null;
      ir("patrones");
      break;
    case "empezar-desde-patrones":
      E.perfil = almacen.leer(E.clave) ?? M.perfilNuevo();
      E.sesion = M.crearSesion(E.banco, E.perfil, { semilla: Date.now() >>> 0, ahora: Date.now(), areas: areasElegidas() });
      avanzar();
      break;
    case "area": E.area = valor; render(false); break;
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
    case "linea":
      c.veredicto = "error";
      c.linea = Number(valor);
      render(false);
      break;
    case "bien":
      c.veredicto = "bien";
      c.linea = null;
      render(false);
      break;
    case "confianza": c.confianza = Number(valor); render(false); break;
    case "pista":
      c.pistaJugada = M.pistaDeJugada(E.banco, E.paso.caso.tipo);
      c.pistaPedida = true;
      render(false);
      break;
    case "a-prueba": c.faltan = []; ir("prueba"); break;
    case "cambiar": ir("caso"); break;
    case "campo-opcion": c.respuestas[b.dataset.campo] = valor; render(false); break;
    case "campo-modelo": {
      const campo = b.dataset.campo;
      const n = M.formulario(E.paso.caso, c.veredicto).campos.find((f) => f.id === campo).n;
      const modelo = [...(c.respuestas[campo] ?? Array(n).fill(true))];
      modelo[Number(b.dataset.i)] = !modelo[Number(b.dataset.i)];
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
      const eleccion = c.rep.opciones[c.repEleccion].texto;
      c.repResultado = M.comprobarReparacion(E.paso.caso, eleccion, c.repFinal);
      render(false);
      break;
    }
    case "cerrar": cerrar(); break;
    case "siguiente": avanzar(); break;
    case "otra-ronda":
      E.sesion = M.crearSesion(E.banco, E.sesion.perfil, { semilla: Date.now() >>> 0, ahora: Date.now(), areas: E.sesion.areas });
      avanzar();
      break;
    case "inicio":
      E.paso = null;
      ir("inicio");
      break;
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
  const accion = { estimacion: "estimar", prueba: "revisar" }[E.pantalla];
  if (accion) {
    evento.preventDefault();
    raiz.querySelector(`[data-accion="${accion}"]`)?.click();
  }
});

// Enlace directo a uno o varios casos, para proyectarlos o revisarlos: ?caso=ID[,ID]&nivel=1|2|3.
// No usa ni cambia el perfil guardado.
function colaDelEnlace() {
  const q = new URLSearchParams(location.search);
  const ids = (q.get("caso") || "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!ids.length) return null;
  // Modo proyector: letra grande para el salón; el flujo es el mismo.
  if (q.get("proyector") === "1") document.body.classList.add("proyector");
  // Los ids terminan en -e o -c: se borran de la barra de direcciones para no delatar la verdad
  // si el caso se proyecta.
  history.replaceState(null, "", location.pathname);
  return { cola: ids, nivelCola: Number(q.get("nivel")) || 2 };
}

async function cargar() {
  try {
    const respuesta = await fetch("banco.json", { cache: "no-cache" });
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    E.banco = await respuesta.json();
    const enlace = colaDelEnlace();
    if (enlace) {
      E.clave = null;
      E.perfil = M.perfilNuevo();
      E.sesion = M.crearSesion(E.banco, E.perfil, { ...enlace, semilla: Date.now() >>> 0 });
      if (E.sesion.total) { avanzar(); return; }
    }
    ir("inicio");
  } catch (error) {
    raiz.innerHTML = `<div class="aviso error"><strong>No se pudo cargar el banco de ejercicios.</strong>${esc(error.message)}</div>`;
  }
}

cargar();
