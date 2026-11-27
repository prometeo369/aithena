// lector.js: pide a Claude que lea el texto del alumno como su destinatario (ruta /api/escritura). Sin red,
// el texto queda en una cola en el teléfono y se manda solo cuando vuelve la señal; la respuesta se guarda
// y aparece la próxima vez que el alumno abra ese texto. La respuesta se valida otra vez aquí: una cita que
// no es literal o una tarea que reescribe al alumno no se muestra.

import { validarTutor } from "./escritura.js";

export const RUTA = "/api/escritura";
/** Motivos del servidor que quieren decir «Claude no está encendido aquí» (sin clave, sin paquete o clave rechazada). */
export const LECTOR_APAGADO = new Set(["sin_clave", "sin_paquete", "clave_rechazada"]);
const COLA = "aithena:cola-lector";
const RESP = "aithena:respuestas-lector";

const leer = (k, def) => {
  try {
    const t = localStorage.getItem(k);
    return t ? JSON.parse(t) : def;
  } catch {
    return def;
  }
};
const escribir = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

/**
 * Una llamada directa. `datos`: { reto, semilla, texto, previas } o { tarea, texto, previas }; la consigna y
 * el lector los pone el servidor. `datosVerificados` sirve para validar aquí también que Claude no dé un
 * número que el alumno no escribió. Devuelve { estado: "lista", respuesta } | { estado: "sin_red" } |
 * { estado: "no", motivo }.
 */
export async function pedirLector(datos, { timeoutMs = 30000, ruta = RUTA, datosVerificados = [] } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { estado: "sin_red" };
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(ruta, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(datos), signal: ctl.signal });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.disponible) return { estado: "no", motivo: d?.motivo ?? `http_${r.status}` };
    const v = validarTutor(d, datos.texto, { datosVerificados });
    if (!v.ok) return { estado: "no", motivo: `validacion_${v.motivo}` };
    return { estado: "lista", respuesta: d };
  } catch {
    return { estado: "sin_red" };
  } finally {
    clearTimeout(reloj);
  }
}

/** Pide la lectura; si no hay red, la encola con un id. */
export async function leerOEncolar(id, datos, { datosVerificados = [] } = {}) {
  const r = await pedirLector(datos, { datosVerificados });
  if (r.estado === "lista") guardarRespuesta(id, r.respuesta);
  if (r.estado === "sin_red") {
    const cola = leer(COLA, []).filter((x) => x.id !== id);
    cola.push({ id, datos, datosVerificados, desde: Date.now() });
    escribir(COLA, cola.slice(-20));
  }
  return r;
}

export function guardarRespuesta(id, respuesta) {
  const todas = leer(RESP, {});
  todas[id] = { respuesta, llego: Date.now() };
  const claves = Object.keys(todas);
  if (claves.length > 60) delete todas[claves[0]];
  escribir(RESP, todas);
}

export const respuestaGuardada = (id) => leer(RESP, {})[id] ?? null;
export const enCola = (id) => leer(COLA, []).some((x) => x.id === id);
export const tamanoCola = () => leer(COLA, []).length;

/** Manda lo encolado. Se llama al abrir la app y cuando vuelve la red. */
// Una sola pasada a la vez: app.js y modulos.js escuchan «online» y cada uno llamaba aquí, así que el mismo
// texto salía dos veces hacia Claude (medido el 27-nov con la ruta interceptada en Chromium). Una segunda
// llamada se une a la pasada en curso.
let enCurso = null;
export function procesarCola() {
  if (!enCurso) enCurso = vaciarCola().finally(() => { enCurso = null; });
  return enCurso;
}

async function vaciarCola() {
  const cola = leer(COLA, []);
  if (!cola.length) return 0;
  const quedan = [];
  let enviados = 0;
  for (const x of cola) {
    const r = await pedirLector(x.datos, { datosVerificados: x.datosVerificados ?? [] });
    if (r.estado === "lista") { guardarRespuesta(x.id, r.respuesta); enviados += 1; }
    else if (r.estado === "sin_red") quedan.push(x);
    // Un rechazo («no») no se reintenta: la app ya dio las preguntas sin conexión.
  }
  // Lo que se encoló mientras se mandaba la cola se queda: antes se sobrescribía y se perdía.
  const nuevos = leer(COLA, []).filter((x) => !cola.some((y) => y.id === x.id && y.desde === x.desde));
  escribir(COLA, [...quedan, ...nuevos]);
  return enviados;
}
