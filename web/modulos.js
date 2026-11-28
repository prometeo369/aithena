// modulos.js: la pantalla de los retos integradores. Toma el <main> de la app mientras el alumno está en un
// reto y lo devuelve al salir. Usa sus propios atributos (data-r, data-rv, data-rc) para no cruzarse con los
// eventos de app.js.
//
// Un reto, paso por paso:
//   1. leer       el texto y la pregunta; el alumno contesta él primero, antes de ver a la IA
//   2. ia         la respuesta de la IA: ¿está bien o dónde empieza el error?
//   3. cuentas    las cuentas, comprobadas por el código, con un segundo intento
//   4. lectura    qué dice exactamente el texto y en qué oración
//   5. dibujo     el dibujo interactivo, la respuesta y la regla
//   6. escribir   borrador 1 para un lector concreto
//   7. revisar    preguntas del lector (sin red siempre; Claude cuando hay red) y la revisión
//   8. cierre     lo que hizo, guardado para el docente

import { RETOS, comprobarCuenta, comprobarLectura, comprobarVeredicto, crearReto, datosDelLector, miles } from "./retos.js";
import { dibujoAgua, dibujoMarea, dibujoZapatos } from "./retos_visual.js";
import { DIMENSIONES, NIVELES, analizar, cambioEntreBorradores, preguntasDelLector } from "./escritura.js";
import { LECTOR_APAGADO, enCola, leerOEncolar, procesarCola, respuestaGuardada } from "./lector.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const LETRA = (n) => "ABCDEFGH"[n - 1];
const HISTORIAL = "aithena:retos";

let raiz = null;
let salir = null;
let R = null;
// Cada nodo nuevo recibe sus propios eventos; antes solo el primero los tenía (auditoría de Carbon F-23).
const montados = new WeakSet();
let escuchaRed = false;

function leerAlmacen(k, def) {
  try {
    const t = localStorage.getItem(k);
    return t ? JSON.parse(t) : def;
  } catch {
    return def;
  }
}
function escribirAlmacen(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // Sin almacenamiento: el reto sigue, solo no se guarda.
  }
}

let semillaFija = null;

/** La app llama esto al cambiar de pantalla: el módulo deja de pintar y de escuchar. */
export function cerrarRetos() {
  if (R) R.activo = false;
}

/**
 * Abre los retos en el nodo dado. `alSalir` regresa a la pantalla de inicio de la app. Con `semilla`, todos
 * los retos salen con los mismos números (para proyectar uno en clase y discutirlo juntos, o para probar).
 */
export function abrirRetos(nodo, { alSalir, semilla = null, reto = null } = {}) {
  raiz = nodo;
  salir = alSalir ?? (() => {});
  semillaFija = Number.isInteger(semilla) ? semilla >>> 0 : null;
  R = { pantalla: "menu", activo: true };
  if (!montados.has(nodo)) montar(nodo);
  // Solo la tarjeta del lector: repintar todo tiraba el foco y el teclado si el alumno ya estaba en un reto
  // (auditoría de Carbon R-07).
  procesarCola().then(() => actualizarLector()).catch(() => {});
  // Con `reto` (enlace ?reto=agua&semilla=15851), entra directo: para proyectarlo en clase o para una demo.
  if (reto && RETOS.some((r) => r.id === reto)) empezarReto(reto);
  else pintar(true);
}

function empezarReto(id) {
  const semilla = semillaFija ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  const reto = crearReto(id, semilla);
  R = {
    activo: true, pantalla: "leer", reto,
    primera: null, veredicto: null, linea: null, veredictoOk: null,
    cuentas: {}, cuentasOk: {}, intentosCuentas: 0,
    lecturaOpcion: null, lecturaOracion: null, lecturaOk: null, intentosLectura: 0,
    ctl: { ha: reto.visual.ha1 ?? 0, clausula: reto.visual.conError ? "total" : "faltan", solo: false },
    borrador1: "", borrador2: "", pegado: 0, preguntas: [], lector: null, reflexion: "",
    inicio: Date.now(),
  };
  // Único por corrida: con la semilla fija de un enlace de clase, «agua-15851» le mostraba a un alumno la
  // respuesta del lector a otro alumno del mismo teléfono (auditoría de Carbon N-02).
  R.idTexto = `${id}-${semilla}-${R.inicio.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  pintar(true);
}

function ir(p) {
  R.pantalla = p;
  pintar(true);
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

const PASOS = ["leer", "ia", "cuentas", "lectura", "dibujo", "escribir", "revisar"];

function cabecera() {
  const { reto } = R;
  const i = PASOS.indexOf(R.pantalla);
  const barra = i >= 0
    ? `<div class="progreso-diag" aria-hidden="true"><span style="width:${Math.round((100 * (i + 1)) / PASOS.length)}%"></span></div><p class="sub">Paso ${i + 1} de ${PASOS.length}</p>`
    : "";
  return `${barra}<span class="etiqueta">${esc(reto.region)}</span><h2>${esc(reto.titulo)}</h2>`;
}

/** El texto y las cuentas correctas a la mano mientras escribe (auditoría de Carbon F-20). */
function apoyoParaEscribir() {
  const cuentas = R.reto.cuentas.map((c) => `<li>${esc(c.pregunta)} <strong>${esc(miles(Math.round(c.valor * 10) / 10))} ${esc(c.unidad)}</strong></li>`).join("");
  return `<details class="plegable"><summary>Ver el texto y las cuentas</summary>${texto()}<ul class="lista-plana">${cuentas}</ul></details>`;
}

function texto({ accion = null, marcada = null, clave = null } = {}) {
  const filas = R.reto.texto.map((t, i) => {
    const n = i + 1;
    const cls = ["oracion"];
    if (clave === n) cls.push("clave");
    const contenido = `<span class="oracion-letra">${LETRA(n)}</span><span>${esc(t)}</span>`;
    return accion
      ? `<button type="button" class="${cls.join(" ")}" data-r="${accion}" data-rv="${n}" aria-pressed="${marcada === n}">${contenido}</button>`
      : `<div class="${cls.join(" ")}">${contenido}</div>`;
  }).join("");
  return `<div class="texto-lectura"><div class="burbuja-titulo">El texto</div>${filas}</div>`;
}

function lineasIA({ boton = false, marcada = null, revelar = false } = {}) {
  const { reto } = R;
  const filas = reto.lineas.map((t, i) => {
    const n = i + 1;
    const cls = ["linea"];
    if (marcada === n) cls.push("marcada");
    if (revelar && !reto.verdad[i]) cls.push("tachada");
    const nota = revelar ? `<span class="nota-linea ${reto.verdad[i] ? "bien" : "error"}">${reto.verdad[i] ? "Correcta" : "Falsa"}</span>` : "";
    const cont = `<span class="linea-num">${n}</span><span><span class="linea-texto">${esc(t)}</span>${nota}</span>`;
    return boton
      ? `<button type="button" class="${cls.join(" ")} linea-boton" data-r="linea" data-rv="${n}" aria-pressed="${marcada === n}">${cont}</button>`
      : `<div class="${cls.join(" ")}">${cont}</div>`;
  }).join("");
  return `<div class="burbuja"><div class="burbuja-titulo">Respuesta de la IA</div>${filas}</div>`;
}

function opcion(accion, valor, textoBoton, activo, inactivo = false) {
  return `<button type="button" class="opcion" data-r="${accion}" data-rv="${esc(valor)}" aria-pressed="${activo ? "true" : "false"}"${inactivo ? " disabled" : ""}>${esc(textoBoton)}</button>`;
}

/** ¿Escribió algo en alguna cuenta? Con todas vacías no se gasta un intento (auditoría de Carbon R-01). */
const hayCuentas = () => R.reto.cuentas.some((c) => String(R.cuentas[c.id] ?? "").trim());

function marca(ok) {
  return ok ? '<span class="marca-ok">Correcto</span>' : '<span class="marca-no">Todavía no</span>';
}

function dibujo() {
  const v = R.reto.visual;
  if (v.tipo === "agua") {
    const d = dibujoAgua(v, R.ctl.ha);
    return `<figure class="visual">${d.svg}
      <label class="deslizador">Hectáreas con goteo: <strong>${R.ctl.ha}</strong>
        <input type="range" min="${v.ha0}" max="${Math.max(v.ha1 + 15, Math.ceil(v.tope / v.c1) + 5)}" step="1" value="${R.ctl.ha}" data-rc="ha"></label>
      <p class="visual-pie">${esc(d.pie)}</p></figure>`;
  }
  if (v.tipo === "zapatos") {
    const d = dibujoZapatos(v, R.ctl.clausula);
    return `<figure class="visual">${d.svg}
      <div class="opciones dos">${opcion("clausula", "total", "Cláusula sobre el total", R.ctl.clausula === "total")}${opcion("clausula", "faltan", "Sobre lo que falte", R.ctl.clausula === "faltan")}</div>
      <p class="visual-pie">${esc(d.pie)}</p></figure>`;
  }
  const d = dibujoMarea(v, R.ctl.solo);
  return `<figure class="visual">${d.svg}
    <div class="opciones dos">${opcion("solo", "no", "Todos los bancos", !R.ctl.solo)}${opcion("solo", "si", "Solo positivos", R.ctl.solo)}</div>
    <p class="visual-pie">${esc(d.pie)}</p></figure>`;
}

/** Lo que dice el lector (Claude) en la pantalla de revisión: respuesta, «leyendo…», en cola o que no llegó. */
function bloqueLector() {
  const e = R.reto.escritura;
  // «Leyendo…» va antes que cualquier respuesta guardada (auditoría de Carbon N-02). La guardada sigue
  // sirviendo para un texto que se mandó sin red y cuya respuesta llegó después, en esta misma corrida.
  if (R.lector?.estado === "esperando") return '<div class="tarjeta lector-claude"><p class="sub">Tu lector está leyendo…</p></div>';
  const lector = R.lector?.estado === "lista" ? R.lector.respuesta : respuestaGuardada(R.idTexto)?.respuesta;
  if (lector) {
    return `<div class="tarjeta lector-claude"><span class="etiqueta">${esc(e.lector)} te escribe</span>
      ${lector.fortaleza ? `<p><strong>Lo que funciona:</strong> <q>${esc(lector.fortaleza.cita)}</q> ${esc(lector.fortaleza.por_que)}</p>` : ""}
      <p><strong>Su pregunta:</strong> <q>${esc(lector.cita_del_alumno)}</q> ${esc(lector.pregunta)}</p>
      <p><strong>Qué revisar:</strong> ${esc(lector.tarea_de_revision)}</p></div>`;
  }
  if (enCola(R.idTexto)) {
    return '<div class="tarjeta lector-claude"><p class="sub">Sin internet: tu texto quedó guardado y se manda solo cuando haya señal. Mientras, revisa con las preguntas de arriba.</p></div>';
  }
  // Sin clave, sin paquete o con la clave rechazada, la lectura no va a llegar nunca en esta computadora:
  // decirlo así, y no «esta vez no llegó», que sonaba a falla (primera prueba con la API real, 27-nov).
  if (R.lector?.estado === "no" && LECTOR_APAGADO.has(R.lector.motivo)) {
    return `<div class="tarjeta lector-claude"><p class="sub">La lectura de ${esc(e.lector)} con Claude está apagada en esta computadora. Las preguntas de arriba salen de la app y no necesitan internet.</p></div>`;
  }
  // Sin servicio, con una respuesta que el validador rechazó, o mandado desde la cola sin respuesta útil:
  // la tarjeta ya no desaparece ni se queda en «Sin internet» (auditoría de Carbon N-06).
  if (R.lector?.estado === "no" || R.lector?.estado === "sin_red") {
    return `<div class="tarjeta lector-claude"><p class="sub">Esta vez no llegó la lectura de ${esc(e.lector)}. Revisa tu texto con las preguntas de arriba.</p></div>`;
  }
  return "";
}

/**
 * Cuando llega la respuesta del lector, solo se cambia su tarjeta: repintar toda la pantalla borraba el
 * foco y el teclado mientras el alumno escribía su revisión (auditoría de Carbon F-04).
 */
function actualizarLector() {
  if (!R?.activo || R.pantalla !== "revisar") return;
  const el = document.getElementById("lector-claude");
  if (el) el.innerHTML = bloqueLector();
}

// ---------------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------------

const PANTALLAS = {
  menu() {
    // En un teléfono compartido se cuentan solo los retos de este alumno; sin grupo ni lista, el total del
    // teléfono, dicho como tal (auditoría de Carbon N-09).
    const quien = leerAlmacen("aithena:ultimo", {});
    const grupo = String(quien.grupo ?? "").trim().toUpperCase();
    const lista = String(quien.lista ?? "").trim();
    const todos = leerAlmacen(HISTORIAL, []);
    const conAlumno = Boolean(grupo || lista);
    const hechos = conAlumno ? todos.filter((h) => h.grupo === grupo && h.lista === lista) : todos;
    const cuantos = conAlumno
      ? `Retos que has terminado (grupo ${esc(grupo || "sin grupo")}, lista ${esc(lista || "sin número")}): ${hechos.length}.`
      : `Retos terminados en este teléfono: ${hechos.length}.`;
    return `
      <span class="etiqueta">Retos integradores</span>
      <h1>Leer, calcular y escribir sobre un problema real</h1>
      <p>Cada reto sale de una región de México. Lees un texto corto, revisas la respuesta de una IA, haces tus cuentas, compruebas qué dice exactamente el texto y le escribes a alguien que va a decidir con lo que le digas.</p>
      <p class="sub">Tus números son distintos a los de tus compañeros: nadie puede copiar la respuesta.</p>
      <div class="lista-retos">
        ${RETOS.map((r) => `
          <button type="button" class="reto-tarjeta" data-r="elegir" data-rv="${r.id}">
            <span class="reto-region">${esc(r.region)}</span>
            <strong>${esc(r.titulo)}</strong>
            <span class="sub">${esc(r.tema)}</span>
          </button>`).join("")}
      </div>
      ${hechos.length ? `<p class="sub">${cuantos}</p>` : ""}
      <div class="acciones"><button type="button" class="boton texto" data-r="salir">Volver al inicio</button></div>`;
  },

  leer() {
    const { reto } = R;
    return `
      ${cabecera()}
      ${texto()}
      <p class="enunciado">${esc(reto.pregunta)}</p>
      <div class="tarjeta">
        <p><strong>Antes de ver a la IA, ¿qué contestas tú?</strong></p>
        <div class="opciones">${reto.primera.map(([v, t]) => opcion("primera", v, t, R.primera === v)).join("")}</div>
        <p class="sub">Sin calificación. Elige una para ver la respuesta de la IA: así la lees con tu propia idea.</p>
      </div>
      <button type="button" class="boton principal ancho" data-r="a-ia" ${R.primera ? "" : "disabled"}>Ver la respuesta de la IA</button>`;
  },

  ia() {
    const elegido = R.veredicto === "bien" ? "bien" : R.linea;
    return `
      ${cabecera()}
      <details class="plegable"><summary>Ver el texto otra vez</summary>${texto()}</details>
      <p class="enunciado">${esc(R.reto.pregunta)}</p>
      ${lineasIA({ boton: true, marcada: R.veredicto === "error" ? R.linea : null })}
      <div class="tarjeta">
        <p><strong>¿La IA tiene razón?</strong> Si tiene un error, toca la línea donde empieza.</p>
        <div class="opciones">${opcion("bien", "1", "Está bien en todo", R.veredicto === "bien")}</div>
        <p class="sub">Más o menos la mitad de estas respuestas están bien. No decidas por corazonada: en el siguiente paso vas a hacer las cuentas.</p>
      </div>
      <button type="button" class="boton principal ancho" data-r="a-cuentas" ${elegido ? "" : "disabled"}>Comprobarlo con mis cuentas</button>`;
  },

  cuentas() {
    const revisado = R.intentosCuentas > 0;
    const todas = R.reto.cuentas.every((c) => R.cuentasOk[c.id]);
    const fin = todas || R.intentosCuentas >= 2;
    // Con una casilla ilegible no se muestran las marcas del intento anterior: ya no corresponden a lo que
    // está escrito ahora (auditoría de Carbon R-01).
    const marcas = revisado && !R.ilegibles?.length;
    const campos = R.reto.cuentas.map((c) => {
      const ok = R.cuentasOk[c.id];
      const ilegible = R.ilegibles?.includes(c.id);
      // Al terminar, las cuentas quedan de solo lectura (auditoría de Carbon N-08).
      return `<div class="campo${marcas && !ok ? " invalido" : ""}">
        <label for="rc-${c.id}">${esc(c.pregunta)}</label>
        <div class="con-unidad"><input id="rc-${c.id}" type="text" inputmode="${c.teclado ?? "decimal"}" autocomplete="off" spellcheck="false" data-rc="cuenta" data-id="${c.id}" value="${esc(R.cuentas[c.id] ?? "")}"${fin ? " readonly" : ""}><span class="unidad">${esc(c.unidad)}</span></div>
        ${ilegible ? '<span class="marca-no">Escribe solo el número</span>' : marcas ? marca(ok) : ""}
      </div>`;
    }).join("");
    // Mientras calcula, la respuesta de la IA no está a la vista: sus líneas buenas traen los números
    // (auditoría de Carbon F-07). Solo el texto.
    return `
      ${cabecera()}
      <details class="plegable"><summary>Ver el texto otra vez</summary>${texto()}</details>
      <div class="tarjeta">
        <p><strong>Tus cuentas.</strong> Usa los datos del texto, no los de la IA. Puedes usar tu cuaderno.</p>
        ${campos}
      </div>
      ${marcas && !todas && !fin ? '<div class="aviso pista"><strong>Revisa las que faltan.</strong>Vuelve al texto: ¿cada número sale de la oración correcta? ¿Multiplicaste por lo que había en ese momento?</div>' : ""}
      ${fin
        ? '<button type="button" class="boton principal ancho" data-r="a-lectura">Seguir</button>'
        : `<button type="button" class="boton principal ancho" data-r="revisar-cuentas" ${hayCuentas() ? "" : "disabled"}>Revisar mis cuentas</button>`}`;
  },

  lectura() {
    const l = R.reto.lectura;
    const revisado = R.intentosLectura > 0;
    const fin = R.lecturaOk || R.intentosLectura >= 2;
    // Al terminar: el veredicto, la oración que lo decide marcada y nada más que tocar (auditoría de Carbon N-08).
    const veredicto = fin
      ? `<p>${marca(R.lecturaOk)}${R.lecturaOk ? "." : `. La oración que lo decide es la ${LETRA(l.oracion)}, marcada abajo.`}</p>`
      : "";
    return `
      ${cabecera()}
      <div class="tarjeta">
        <p><strong>${esc(l.pregunta)}</strong></p>
        <div class="opciones">${l.opciones.map((o) => opcion("lectura", o.id, o.texto, R.lecturaOpcion === o.id, fin)).join("")}</div>
        ${veredicto}
      </div>
      <p><strong>${fin ? "La oración del texto que lo dice:" : "Toca la oración del texto que lo dice."}</strong></p>
      ${fin ? texto({ clave: l.oracion }) : texto({ accion: "oracion", marcada: R.lecturaOracion })}
      ${revisado && !R.lecturaOk && !fin ? '<div class="aviso pista"><strong>Todavía no.</strong>Lee la oración completa: ¿quién lo dice y qué dice exactamente, sin agregarle nada?</div>' : ""}
      ${fin
        ? '<button type="button" class="boton principal ancho" data-r="a-dibujo">Ver el dibujo</button>'
        : `<button type="button" class="boton principal ancho" data-r="revisar-lectura" ${R.lecturaOpcion && R.lecturaOracion ? "" : "disabled"}>Revisar</button>`}`;
  },

  dibujo() {
    const { reto } = R;
    const cuentasBien = reto.cuentas.filter((c) => R.cuentasOk[c.id]).length;
    return `
      ${cabecera()}
      <h3>Míralo en un dibujo</h3>
      ${dibujo()}
      <div class="tarjeta">
        <span class="etiqueta">Lo que hiciste</span>
        <ul class="lista-plana">
          <li>Sobre la IA: ${R.veredictoOk ? "acertaste." : reto.tiene_error ? `el error empezaba en la línea ${reto.linea_error}.` : "la respuesta estaba bien."}</li>
          <li>Cuentas: ${cuentasBien} de ${reto.cuentas.length}.</li>
          <li>Lectura: ${R.lecturaOk ? "encontraste la oración que lo decide." : `la decidía la oración ${LETRA(reto.lectura.oracion)}.`}</li>
        </ul>
      </div>
      ${lineasIA({ revelar: true })}
      <div class="regla"><strong>La respuesta:</strong> ${esc(reto.respuesta)}</div>
      <div class="regla"><strong>La idea:</strong> ${esc(reto.regla)}</div>
      <button type="button" class="boton principal ancho" data-r="a-escribir">Ahora escríbelo</button>`;
  },

  escribir() {
    const e = R.reto.escritura;
    const nivel = NIVELES[e.nivel - 1];
    const a = analizar(R.borrador1);
    return `
      ${cabecera()}
      <div class="tarjeta">
        <span class="etiqueta">Para ${esc(e.lector)}</span>
        <p><strong>${esc(e.consigna)}</strong></p>
        <p class="sub">Estrategia: ${esc(nivel.estrategia)} Meta: ${esc(nivel.meta)}</p>
        <p class="sub">Primero dilo en voz alta, como se lo dirías a esa persona. Luego escríbelo. Si el teclado de tu teléfono tiene micrófono, puedes dictarlo y después arreglarlo.</p>
      </div>
      ${apoyoParaEscribir()}
      <div class="campo"><label for="borrador1">Tu borrador</label>
        <textarea id="borrador1" rows="8" maxlength="4000" data-rc="borrador1" spellcheck="true" autocapitalize="sentences">${esc(R.borrador1)}</textarea>
        <p class="sub" id="cuenta-palabras">${a.palabras} palabras</p></div>
      <button type="button" class="boton principal ancho" data-r="entregar1" ${a.palabras >= 15 ? "" : "disabled"}>Que lo lea ${esc(e.lector)}</button>
      <p class="sub">Aquí nadie escribe por ti. Tu lector te va a hacer preguntas; tú decides cómo cambiar el texto.</p>`;
  },

  revisar() {
    const preguntas = R.preguntas.map((p) => `
      <li><span class="dim">${esc(DIMENSIONES.find((d) => d.id === p.dimension)?.nombre ?? "")}</span>
        ${p.cita ? `<q>${esc(p.cita)}</q>` : ""} ${esc(p.pregunta)}</li>`).join("");
    // La revisión pide lo mismo que el borrador: 15 palabras. Antes se podía entregar vacía (auditoría de
    // Carbon N-06). El tope de 4000 caracteres es el del servidor (MAX_TEXTO).
    const listo = analizar(R.borrador2 ?? R.borrador1).palabras >= 15;
    return `
      ${cabecera()}
      <div class="tarjeta">
        <span class="etiqueta">Preguntas de tu lector</span>
        ${preguntas ? `<ul class="lista-plana preguntas">${preguntas}</ul>` : "<p>Tu texto responde lo que tu lector necesita. Revísalo una vez más: ¿hay una palabra que puedas hacer más exacta?</p>"}
      </div>
      <div id="lector-claude" aria-live="polite">${bloqueLector()}</div>
      ${apoyoParaEscribir()}
      <div class="campo"><label for="borrador2">Tu revisión (cambia lo que haga falta)</label>
        <textarea id="borrador2" rows="8" maxlength="4000" data-rc="borrador2" spellcheck="true" autocapitalize="sentences">${esc(R.borrador2 ?? R.borrador1)}</textarea></div>
      <div class="campo"><label for="reflexion">En una línea: ¿qué cambiaste y por qué?</label>
        <input id="reflexion" type="text" data-rc="reflexion" value="${esc(R.reflexion)}" autocomplete="off"></div>
      <button type="button" class="boton principal ancho" data-r="entregar2" ${listo ? "" : "disabled"}>Entregar la revisión</button>`;
  },

  cierre() {
    const ultimo = R.ultimo;
    const cambio = Math.round((ultimo?.cambio ?? 0) * 100);
    return `
      ${cabecera()}
      <h3>Listo</h3>
      <div class="tarjeta">
        <ul class="lista-plana">
          <li>Revisar a la IA: ${ultimo.veredictoOk ? "acertaste" : "no esta vez"}.</li>
          <li>Cuentas: ${ultimo.cuentasOk} de ${ultimo.cuentasTotal}.</li>
          <li>Lectura precisa: ${ultimo.lecturaOk ? "sí" : "no esta vez"}.</li>
          <li>Escritura: ${ultimo.palabras2} palabras; usaste ${ultimo.numerosUsados} de ${ultimo.numerosClave} números de tus cuentas; cambiaste ${cambio} % del texto al revisar.</li>
        </ul>
      </div>
      <div class="tarjeta"><span class="etiqueta">Tu texto final</span><p class="texto-final">${esc(R.borrador2)}</p></div>
      <div class="acciones">
        <button type="button" class="boton" data-r="copiar">Copiar para entregar</button><span id="copiado-reto" class="sub" aria-live="polite"></span>
      </div>
      <div class="tarjeta destacado">
        <span class="etiqueta">Para platicar en casa</span>
        <p>${esc(R.reto.casa)}</p>
        <p class="sub">Enséñale esta pregunta a alguien de tu casa y explícasela sin ver el teléfono. Si se la puedes explicar, la entendiste.</p>
        <div class="acciones">
          <a class="boton" href="https://wa.me/?text=${encodeURIComponent(R.reto.casa)}" target="_blank" rel="noopener">Mandarla por WhatsApp</a>
        </div>
      </div>
      <div class="acciones">
        <button type="button" class="boton principal" data-r="otro">Otro reto</button>
        <button type="button" class="boton texto" data-r="salir">Volver al inicio</button>
      </div>`;
  },
};

// ---------------------------------------------------------------------------
// Acciones
// ---------------------------------------------------------------------------

function revisarCuentas() {
  // Con todas vacías no se gasta un intento. Una cuenta vacía, entre otras escritas, cuenta como «no sé».
  if (!hayCuentas()) return;
  const ilegibles = R.reto.cuentas
    .filter((c) => String(R.cuentas[c.id] ?? "").trim() && comprobarCuenta(R.reto, c.id, R.cuentas[c.id]).motivo === "ilegible")
    .map((c) => c.id);
  R.ilegibles = ilegibles;
  // Una respuesta que no se pudo leer no gasta el intento (auditoría de Carbon F-19), y tampoco califica las
  // demás: antes, una casilla con «?» dejaba ver cuáles estaban bien sin gastar nada (auditoría de Carbon R-01).
  if (!ilegibles.length) {
    for (const c of R.reto.cuentas) R.cuentasOk[c.id] = comprobarCuenta(R.reto, c.id, R.cuentas[c.id] ?? "").ok;
    R.intentosCuentas += 1;
  }
  pintar(false);
}

function entregar1() {
  const e = R.reto.escritura;
  const fuentes = [...R.reto.texto, ...R.reto.lineas];
  const a = analizar(R.borrador1, { numerosClave: e.numerosClave, fuentes });
  R.preguntas = preguntasDelLector(R.borrador1, a, { nivel: e.nivel, pideContraargumento: e.pideContraargumento });
  R.borrador2 = R.borrador1;
  R.lector = { estado: "esperando" };
  ir("revisar");
  const previas = R.preguntas.map((p) => p.dimension);
  const id = R.idTexto;
  // Solo se manda el reto, su semilla y el texto: la consigna, el lector y los datos verificados los pone el
  // servidor (auditoría de Carbon F-17).
  const envio = { reto: R.reto.id, semilla: R.reto.semilla, texto: R.borrador1, previas };
  // Lo que el teléfono protege es lo mismo que protege el servidor (retos.js datosDelLector).
  leerOEncolar(id, envio, { datosVerificados: datosDelLector(R.reto).protegidos }).then((r) => {
    if (!R || R.idTexto !== id) return;
    R.lector = r.estado === "lista" ? r : { estado: r.estado, motivo: r.motivo };
    actualizarLector();
  });
}

function entregar2() {
  const e = R.reto.escritura;
  const a2 = analizar(R.borrador2, { numerosClave: e.numerosClave });
  if (a2.palabras < 15) return;
  const quien = leerAlmacen("aithena:ultimo", {});
  const registro = {
    // Grupo y lista en cada registro: en un teléfono compartido, el código de un alumno no lleva los retos
    // de otro (auditoría de Carbon F-05).
    grupo: String(quien.grupo ?? "").trim().toUpperCase(), lista: String(quien.lista ?? "").trim(),
    reto: R.reto.id, semilla: R.reto.semilla, fecha: Date.now(),
    minutos: Math.round((Date.now() - R.inicio) / 60000),
    tiene_error: R.reto.tiene_error, veredictoOk: R.veredictoOk,
    cuentasOk: R.reto.cuentas.filter((c) => R.cuentasOk[c.id]).length, cuentasTotal: R.reto.cuentas.length,
    intentosCuentas: R.intentosCuentas, lecturaOk: R.lecturaOk,
    palabras1: analizar(R.borrador1).palabras, palabras2: a2.palabras,
    numerosUsados: a2.numerosUsados.length, numerosClave: e.numerosClave.length,
    cambio: cambioEntreBorradores(R.borrador1, R.borrador2),
    senaladas: R.preguntas.map((p) => p.dimension),
    pegado: R.pegado,
    borrador1: R.borrador1, borrador2: R.borrador2, reflexion: R.reflexion,
  };
  const h = leerAlmacen(HISTORIAL, []);
  h.push(registro);
  escribirAlmacen(HISTORIAL, h.slice(-60));
  // El cierre lee de aquí: sin almacenamiento, el registro sigue en memoria (auditoría de Carbon F-03).
  R.ultimo = registro;
  ir("cierre");
}

function copiar() {
  const quien = leerAlmacen("aithena:ultimo", {});
  const texto = [
    `${R.reto.titulo} (${R.reto.region}). Grupo ${quien.grupo || "sin grupo"}, lista ${quien.lista || "sin número"}.`,
    `Borrador 1:\n${R.borrador1}`,
    `Revisión:\n${R.borrador2}`,
    R.reflexion ? `Qué cambié y por qué: ${R.reflexion}` : "",
  ].filter(Boolean).join("\n\n");
  const marcaEl = document.getElementById("copiado-reto");
  const aMano = () => { if (marcaEl) marcaEl.textContent = " No se pudo copiar solo; selecciona el texto y cópialo."; };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(texto).then(() => { if (marcaEl) marcaEl.textContent = " Copiado."; }, aMano);
  else aMano();
}

function montar(nodo) {
  montados.add(nodo);
  // Un nodo que ya no es la raíz no responde: solo el nodo abierto maneja el reto.
  nodo.addEventListener("click", (ev) => {
    if (!R?.activo || ev.currentTarget !== raiz) return;
    const b = ev.target.closest("[data-r]");
    if (!b || b.disabled) return;
    const v = b.dataset.rv;
    switch (b.dataset.r) {
      case "salir": R.activo = false; salir(); break;
      case "elegir": empezarReto(v); break;
      case "otro": R = { activo: true, pantalla: "menu" }; pintar(true); break;
      case "primera": R.primera = v; pintar(false); break;
      case "a-ia": ir("ia"); break;
      case "linea": R.veredicto = "error"; R.linea = Number(v); pintar(false); break;
      case "bien": R.veredicto = "bien"; R.linea = null; pintar(false); break;
      case "a-cuentas":
        R.veredictoOk = comprobarVeredicto(R.reto, R.veredicto, R.linea).ok;
        ir("cuentas");
        break;
      case "revisar-cuentas": revisarCuentas(); break;
      case "a-lectura": ir("lectura"); break;
      case "lectura": R.lecturaOpcion = v; pintar(false); break;
      case "oracion": R.lecturaOracion = Number(v); pintar(false); break;
      case "revisar-lectura":
        R.lecturaOk = comprobarLectura(R.reto, R.lecturaOpcion, R.lecturaOracion).ok;
        R.intentosLectura += 1;
        pintar(false);
        break;
      case "a-dibujo": ir("dibujo"); break;
      case "clausula": R.ctl.clausula = v; pintar(false); break;
      case "solo": R.ctl.solo = v === "si"; pintar(false); break;
      case "a-escribir": ir("escribir"); break;
      case "entregar1": entregar1(); break;
      case "entregar2": entregar2(); break;
      case "copiar": copiar(); break;
      default: break;
    }
  });
  nodo.addEventListener("input", (ev) => {
    if (!R?.activo || ev.currentTarget !== raiz) return;
    const el = ev.target;
    const k = el.dataset?.rc;
    if (!k) return;
    if (k === "cuenta") {
      R.cuentas[el.dataset.id] = el.value;
      const boton = raiz.querySelector('[data-r="revisar-cuentas"]');
      if (boton) boton.disabled = !hayCuentas();
    } else if (k === "ha") {
      R.ctl.ha = Number(el.value);
      const fig = el.closest("figure");
      if (fig) {
        const d = dibujoAgua(R.reto.visual, R.ctl.ha);
        fig.querySelector("svg").outerHTML = d.svg;
        fig.querySelector(".deslizador strong").textContent = String(R.ctl.ha);
        fig.querySelector(".visual-pie").textContent = d.pie;
      }
    } else if (k === "borrador1") {
      R.borrador1 = el.value;
      const n = analizar(R.borrador1).palabras;
      const p = document.getElementById("cuenta-palabras");
      if (p) p.textContent = `${n} palabras`;
      const boton = raiz.querySelector('[data-r="entregar1"]');
      if (boton) boton.disabled = n < 15;
    } else if (k === "borrador2") {
      R.borrador2 = el.value;
      const boton = raiz.querySelector('[data-r="entregar2"]');
      if (boton) boton.disabled = analizar(R.borrador2).palabras < 15;
    } else if (k === "reflexion") R.reflexion = el.value;
  });
  // Lo pegado de una vez se cuenta (solo el tamaño, nunca el contenido ni el ritmo de tecleo): el docente
  // lo ve como dato de proceso, sin veredicto (nota 02, 3.7).
  nodo.addEventListener("paste", (ev) => {
    if (!R?.activo || ev.currentTarget !== raiz || !ev.target?.dataset?.rc?.startsWith("borrador")) return;
    const t = ev.clipboardData?.getData("text") ?? "";
    R.pegado += t.length;
  });
  if (!escuchaRed) {
    escuchaRed = true;
    // Siempre se actualiza la tarjeta: si el texto de la cola salió y no volvió nada útil, ya no dice «Sin internet».
    window.addEventListener("online", () => {
      procesarCola().then(() => actualizarLector()).catch(() => {});
    });
  }
}

function pintar(cambio) {
  if (!R?.activo || !raiz) return;
  raiz.innerHTML = PANTALLAS[R.pantalla]();
  const estado = document.getElementById("estado");
  if (estado) estado.textContent = R.reto ? `Reto: ${R.reto.titulo}` : "Retos integradores";
  if (cambio) {
    window.scrollTo(0, 0);
    raiz.focus({ preventScroll: true });
  }
}

export { miles };
