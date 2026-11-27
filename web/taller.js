// taller.js: el taller de escritura de los niveles 1 y 2 (nota 02, 3.1): oración precisa, combinación de
// oraciones y párrafo con datos propios. Corre sin red. El ciclo de cada tarea:
//   1. la consigna y un ejemplo de OTRO tema (nunca del tema de la tarea, nota 02 H16);
//   2. borrador;
//   3. autoevaluación con la rúbrica del nivel, antes de cualquier retroalimentación (H8);
//   4. preguntas del lector y comprobaciones de la tarea;
//   5. revisión obligatoria y una línea de qué cambió.
// Nada aquí escribe por el alumno.

import { analizar, cambioEntreBorradores, oraciones, preguntasDelLector } from "./escritura.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const CONECTOR_CAUSA = /\b(porque|ya que|como|por eso|así que|pues|debido a|por lo que|por lo tanto)\b/i;
const normal = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Las tareas. `ideas` son palabras clave que deben sobrevivir al combinar (cualquiera de cada grupo). */
export const TAREAS = [
  {
    id: "combinar-tinaco", nivel: 1, titulo: "Junta tres ideas en una",
    consigna: "Junta estas tres ideas en una sola oración que diga cuál es la causa de qué.",
    hechos: ["El tinaco de la escuela tarda 3 horas en llenarse.", "La bomba de agua es vieja.", "El agua de la red llega solo en la mañana."],
    ideas: [["tinaco", "llena"], ["bomba"], ["mañana", "manana"]],
    ejemplo: { tema: "otro tema: el mercado", hechos: ["El puesto de tamales abre a las 6.", "Los albañiles pasan antes de entrar a la obra.", "Se acaban los de verde a las 7."], combinada: "Como los albañiles pasan antes de entrar a la obra, los tamales de verde del puesto que abre a las 6 se acaban a las 7." },
    revisar: (t) => {
      const ors = oraciones(t);
      const fallas = [];
      if (ors.length !== 1) fallas.push(`Son ${ors.length} oraciones. ¿Cómo las unes en una sola?`);
      if (!CONECTOR_CAUSA.test(t)) fallas.push("¿Qué palabra le dice a tu lector cuál es la causa: «porque», «como», «por eso»…?");
      return fallas;
    },
  },
  {
    id: "precisa-camion", nivel: 1, titulo: "Haz que la oración diga exactamente qué pasó",
    consigna: "Esta oración no le sirve a nadie: «El camión llegó tarde y fue mucho tiempo». Escríbela otra vez para que alguien que no estuvo sepa qué pasó: qué camión, cuánto tiempo, qué consecuencia.",
    hechos: [],
    ideas: [["camion", "camión", "ruta", "combi"]],
    ejemplo: { tema: "otro tema: la cancha", hechos: ["«La cancha estuvo ocupada mucho rato.»"], combinada: "La cancha de la secundaria 14 estuvo ocupada de 4 a 6 por el torneo de los de tercero, así que entrenamos en la calle." },
    revisar: (t) => {
      const a = analizar(t);
      const fallas = [];
      if (!a.numeros.length) fallas.push("¿Cuántos minutos, a qué hora? Tu lector necesita un número.");
      if (a.vagas.length) fallas.push(`«${a.vagas[0]}» sigue sin decir cuánto. ¿Qué es exactamente?`);
      if (oraciones(t).length > 2) fallas.push("Son más de dos oraciones. ¿Qué sobra?");
      return fallas;
    },
  },
  {
    id: "parrafo-camino", nivel: 2, titulo: "Un párrafo que solo tú puedes escribir",
    consigna: "Describe tu camino a la escuela para alguien que nunca ha ido. Entre 5 y 8 oraciones: una que diga de qué trata, al menos dos datos que se puedan comprobar (minutos, calles, cuánto cuesta el pasaje) y un cierre que no sea moraleja.",
    hechos: [],
    ideas: [],
    ejemplo: { tema: "otro tema: la tienda de la esquina", hechos: [], combinada: "La tienda de doña Chela abre a las 7 y es la única de la calle que vende pan dulce. Tiene dos refrigeradores: uno de refrescos y otro donde guarda la leche y el queso. Un bolillo cuesta $3 y una concha $12. Los sábados en la tarde se llena de niños que compran chicharrones con salsa. Si llegas después de las 8 de la noche, ya no hay pan." },
    revisar: (t) => {
      const a = analizar(t);
      const fallas = [];
      const n = oraciones(t).length;
      if (n < 5 || n > 8) fallas.push(`Son ${n} oraciones. La tarea pide entre 5 y 8.`);
      if (a.detalle < 2) fallas.push("¿Cuántos minutos, qué calle, cuánto cuesta? Faltan datos que alguien pudiera comprobar.");
      const ultima = normal(oraciones(t).slice(-1)[0] ?? "");
      if (/(en conclusion|es importante|debemos|hay que valorar|nos ensena)/.test(ultima)) fallas.push("Tu última oración suena a moraleja. ¿Con qué dato concreto podrías cerrar?");
      return fallas;
    },
  },
];

/** Comprobaciones de una tarea: las propias de la tarea, más que no se pierdan las ideas al combinar. */
export function revisarTarea(tarea, texto) {
  const fallas = tarea.revisar(texto);
  const t = normal(texto);
  const perdidas = tarea.ideas.filter((grupo) => !grupo.some((w) => t.includes(normal(w))));
  if (perdidas.length) fallas.push("Se perdió una de las ideas al juntarlas. ¿Están las tres?");
  return fallas;
}

const RUBRICA = [
  { id: "claro", texto: "Alguien que no estuvo entiende qué pasó." },
  { id: "preciso", texto: "Uso datos exactos en vez de «mucho» o «cosas»." },
  { id: "mio", texto: "Tiene algo que solo yo podía escribir." },
];

let raiz = null;
let salir = null;
let T = null;
let montado = false;

export function cerrarTaller() { if (T) T.activo = false; }

export function abrirTaller(nodo, { alSalir } = {}) {
  raiz = nodo; salir = alSalir ?? (() => {});
  T = { activo: true, pantalla: "menu" };
  if (!montado) montar();
  pintar(true);
}

const PANTALLAS = {
  menu() {
    return `<span class="etiqueta">Taller de escritura</span>
      <h1>Escribir para que te entiendan</h1>
      <p>Tareas cortas: una oración precisa, juntar ideas, un párrafo con datos tuyos. Primero escribes, luego te evalúas tú, luego tu lector te pregunta y al final lo mejoras.</p>
      <div class="lista-retos">${TAREAS.map((t) => `<button type="button" class="reto-tarjeta" data-t="elegir" data-tv="${t.id}"><span class="reto-region">Nivel ${t.nivel}</span><strong>${esc(t.titulo)}</strong></button>`).join("")}</div>
      <button type="button" class="boton texto" data-t="salir">Volver al inicio</button>`;
  },
  escribir() {
    const t = T.tarea;
    return `<span class="etiqueta">Nivel ${t.nivel}</span><h2>${esc(t.titulo)}</h2>
      <div class="tarjeta"><p><strong>${esc(t.consigna)}</strong></p>
        ${t.hechos.length ? `<ul class="lista-plana">${t.hechos.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}</div>
      <details class="plegable"><summary>Ver un ejemplo de ${esc(t.ejemplo.tema)}</summary>
        ${t.ejemplo.hechos.length ? `<ul class="lista-plana">${t.ejemplo.hechos.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
        <p><em>${esc(t.ejemplo.combinada)}</em></p><p class="sub">Es de otro tema a propósito: fíjate en cómo está hecho, no en qué dice.</p></details>
      <div class="campo"><label for="t-b1">Tu texto</label><textarea id="t-b1" rows="${t.nivel === 2 ? 8 : 4}" data-ti="b1">${esc(T.b1 ?? "")}</textarea></div>
      <button type="button" class="boton principal ancho" data-t="a-evaluar">Listo</button>`;
  },
  evaluar() {
    return `<h2>Antes de que alguien lo lea: ¿cómo te salió?</h2>
      <div class="tarjeta"><p class="texto-final">${esc(T.b1)}</p></div>
      ${RUBRICA.map((r) => `<div class="tarjeta"><p>${esc(r.texto)}</p><div class="opciones tres">${["Sí", "Más o menos", "Todavía no"].map((o, i) => `<button type="button" class="opcion" data-t="auto" data-tv="${r.id}:${i}" aria-pressed="${T.auto[r.id] === i}">${o}</button>`).join("")}</div></div>`).join("")}
      <button type="button" class="boton principal ancho" data-t="a-lector" ${RUBRICA.every((r) => T.auto[r.id] !== undefined) ? "" : "disabled"}>Ver qué pregunta tu lector</button>`;
  },
  revisar() {
    const preguntas = [...T.fallas, ...T.preguntas.map((p) => `${p.cita ? `«${p.cita}» ` : ""}${p.pregunta}`)].slice(0, 3);
    return `<h2>Tu lector pregunta</h2>
      <div class="tarjeta">${preguntas.length ? `<ul class="lista-plana preguntas">${preguntas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : "<p>Se entiende y cumple la tarea. ¿Hay una palabra que puedas hacer más exacta?</p>"}</div>
      <div class="campo"><label for="t-b2">Tu versión revisada</label><textarea id="t-b2" rows="${T.tarea.nivel === 2 ? 8 : 4}" data-ti="b2">${esc(T.b2 ?? T.b1)}</textarea></div>
      <div class="campo"><label for="t-ref">En una línea: ¿qué cambiaste y por qué?</label><input id="t-ref" type="text" data-ti="ref" value="${esc(T.ref ?? "")}" autocomplete="off"></div>
      <button type="button" class="boton principal ancho" data-t="entregar">Entregar</button>`;
  },
  cierre() {
    const quedan = revisarTarea(T.tarea, T.b2);
    const cambio = Math.round(100 * cambioEntreBorradores(T.b1, T.b2));
    return `<h2>Listo</h2>
      <div class="tarjeta"><span class="etiqueta">Tu versión final</span><p class="texto-final">${esc(T.b2)}</p></div>
      <p>Cambiaste ${cambio} % del texto. ${quedan.length ? `Todavía queda algo: ${esc(quedan[0])}` : "Cumple lo que pedía la tarea."}</p>
      <div class="acciones"><button type="button" class="boton principal" data-t="menu">Otra tarea</button><button type="button" class="boton texto" data-t="salir">Volver al inicio</button></div>`;
  },
};

function montar() {
  montado = true;
  raiz.addEventListener("click", (ev) => {
    if (!T?.activo) return;
    const b = ev.target.closest("[data-t]");
    if (!b || b.disabled) return;
    const v = b.dataset.tv;
    switch (b.dataset.t) {
      case "salir": T.activo = false; salir(); break;
      case "menu": T = { activo: true, pantalla: "menu" }; pintar(true); break;
      case "elegir": T = { activo: true, pantalla: "escribir", tarea: TAREAS.find((t) => t.id === v), auto: {} }; pintar(true); break;
      case "a-evaluar": if ((T.b1 ?? "").trim().length >= 10) { T.pantalla = "evaluar"; pintar(true); } break;
      case "auto": { const [k, i] = v.split(":"); T.auto[k] = Number(i); pintar(false); break; }
      case "a-lector":
        T.fallas = revisarTarea(T.tarea, T.b1);
        T.preguntas = preguntasDelLector(T.b1, analizar(T.b1), { nivel: T.tarea.nivel });
        T.pantalla = "revisar"; pintar(true); break;
      case "entregar": T.b2 = T.b2 ?? T.b1; T.pantalla = "cierre"; pintar(true); break;
      default: break;
    }
  });
  raiz.addEventListener("input", (ev) => {
    if (!T?.activo) return;
    const k = ev.target.dataset?.ti;
    if (k) T[k] = ev.target.value;
  });
}

function pintar(cambio) {
  if (!T?.activo || !raiz) return;
  raiz.innerHTML = PANTALLAS[T.pantalla]();
  const estado = document.getElementById("estado");
  if (estado) estado.textContent = "Taller de escritura";
  if (cambio) { window.scrollTo(0, 0); raiz.focus({ preventScroll: true }); }
}
