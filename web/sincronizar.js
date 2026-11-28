// sincronizar.js: el avance del alumno llega al tablero de su docente por internet (ruta /api/progreso), sin
// pasar el QR a mano. Es opcional: sin red, sin código de grupo o sin base, la app sigue igual y el QR sigue sirviendo.
//
// - El docente crea en su tablero un código para el grupo (lo da a sus alumnos) y se queda con una clave de docente
//   en su teléfono: con el código solo se escribe; solo con la clave se lee el grupo.
// - El alumno escribe el código una vez. Su resumen (el mismo del QR: grupo, número de lista, temas, alertas; nunca
//   lo que escribió) se manda al abrir la app, al volver la red, al abrir «Mi código» y al salir de la app. Si no
//   cambió, no se manda otra vez. Sin red queda el último en cola, como el lector (lector.js).
// - Un id al azar de este teléfono (no dice quién es) evita que otro teléfono pise el mismo número de lista.

import { guardarEnTablero, resumenAlumno } from "./docente.js";

export const RUTA = "/api/progreso";
const ALUMNO = "aithena:enlinea-alumno";
const DOCENTE = "aithena:enlinea-docente";
const DISPOSITIVO = "aithena:dispositivo";
const COLA = "aithena:cola-progreso";
const ULTIMO = "aithena:enlinea-ultimo";
/** Motivos con los que conviene reintentar después: el servicio no está o no respondió. */
const PASAJEROS = new Set(["sin_base", "relevo_sin_respuesta", "relevo_rechaza", "tope", "http_502", "http_503", "http_504"]);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const leer = (k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const quitar = (k) => { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } };

/** «k7mq 3xhd» → «K7MQ3XHD»; "" si no tiene forma de código. */
export function normalizarCodigo(s) {
  const c = String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : "";
}
const verCodigo = (c) => (c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

/** El id al azar de este teléfono; se crea la primera vez. */
export function dispositivo() {
  let d = leer(DISPOSITIVO, "");
  if (/^[A-Za-z0-9]{16,40}$/.test(d)) return d;
  const alf = "23456789ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
  const b = new Uint8Array(24);
  globalThis.crypto.getRandomValues(b);
  d = Array.from(b, (x) => alf[x % alf.length]).join("");
  escribir(DISPOSITIVO, d);
  return d;
}

export const codigoAlumno = () => leer(ALUMNO, {}).codigo ?? "";
export const guardarCodigoAlumno = (c) => escribir(ALUMNO, { codigo: c });
export const datosDocente = () => leer(DOCENTE, null);
export const enCola = () => !!leer(COLA, null);

/** Una llamada. Devuelve { estado: "ok", datos } | { estado: "sin_red" } | { estado: "no", motivo }. */
export async function llamar(cuerpo, { fetch: f = globalThis.fetch, timeoutMs = 12000, keepalive = false } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { estado: "sin_red" };
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await f(RUTA, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo), signal: ctl.signal, keepalive });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.disponible) return { estado: "no", motivo: d?.motivo ?? `http_${r.status}` };
    return { estado: "ok", datos: d };
  } catch {
    return { estado: "sin_red" };
  } finally {
    clearTimeout(reloj);
  }
}

let enCurso = null;
/**
 * Manda el resumen del alumno si tiene código de grupo y cambió desde el último envío (`forzar` lo manda igual).
 * Devuelve { estado: "enviado" | "igual" | "sin_codigo" | "sin_lista" | "sin_red" | "no", motivo? }.
 */
export function enviarAvance(op = {}) {
  if (enCurso) return enCurso;
  enCurso = enviar(op).finally(() => { enCurso = null; });
  return enCurso;
}

async function enviar({ forzar = false, keepalive = false, resumen = null, fetch: f } = {}) {
  const codigo = codigoAlumno();
  if (!codigo) return { estado: "sin_codigo" };
  const r = resumen ?? resumenAlumno();
  if (!r?.l) return avisar({ estado: "sin_lista" });
  // La firma deja fuera la hora: un resumen igual no se vuelve a mandar.
  const firma = `${codigo}|${JSON.stringify({ ...r, t: 0 })}`;
  if (!forzar && !enCola() && leer(ULTIMO, {}).firma === firma) return { estado: "igual" };
  const res = await llamar({ accion: "guardar", codigo, dispositivo: dispositivo(), resumen: r }, { fetch: f, keepalive });
  if (res.estado === "ok") {
    escribir(ULTIMO, { firma, cuando: Date.now() });
    quitar(COLA);
    return avisar({ estado: "enviado" });
  }
  if (res.estado === "sin_red" || PASAJEROS.has(res.motivo)) escribir(COLA, { desde: Date.now() });
  else quitar(COLA); // Un código que no existe o una lista ocupada no se arreglan reintentando.
  return avisar(res.estado === "sin_red" ? { estado: "sin_red" } : { estado: "no", motivo: res.motivo });
}

// ---- Lo que se ve en pantalla ----

const MENSAJES = {
  enviado: "Listo: tu avance ya está en el tablero de tu docente.",
  sin_red: "Sin internet: tu avance se manda solo cuando vuelva la señal.",
  sin_codigo: "",
  sin_lista: "Primero escribe tu grupo y tu número de lista en el inicio.",
  igual: "Tu docente ya tiene tu avance más reciente.",
};
const MOTIVOS = {
  grupo: "Ese código de grupo no existe. Revísalo con tu docente.",
  codigo: "Ese código no tiene la forma correcta: son 8 letras y números.",
  lista_ocupada: "Otro teléfono ya mandó ese número de lista. Revisa tu número o avísale a tu docente.",
  grupo_lleno: "Ese grupo ya está completo. Avísale a tu docente.",
};
const mensaje = (r) => MENSAJES[r.estado] ?? MOTIVOS[r.motivo] ?? "El envío por internet no está disponible ahora. Tu código QR sigue sirviendo.";
let aviso = { alumno: "", docente: "" };

function avisar(r) {
  aviso.alumno = mensaje(r);
  if (typeof document !== "undefined") {
    const n = document.getElementById("s-estado-alumno");
    if (n) n.textContent = aviso.alumno;
  }
  return r;
}

/** La tarjeta del alumno, dentro de «Mi código para el docente». */
export function htmlAlumnoEnLinea() {
  const c = codigoAlumno();
  // Al abrir la pantalla se intenta mandar (si no cambió, no se manda).
  if (c && typeof window !== "undefined") setTimeout(() => enviarAvance().catch(() => {}), 0);
  return `<div class="tarjeta">
    <span class="etiqueta">Por internet (si tu docente te dio un código)</span>
    <div class="campo"><label for="s-codigo">Código del grupo</label>
      <input id="s-codigo" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="14" placeholder="Ej. K7MQ-3XHD" value="${esc(c ? verCodigo(c) : "")}"></div>
    <button type="button" class="boton" data-d="s-enviar">Mandar mi avance</button>
    <p id="s-estado-alumno" class="sub" aria-live="polite">${esc(aviso.alumno)}</p>
    <p class="sub">Se manda lo mismo que lleva tu QR: tu grupo, tu número de lista y tu avance. Nunca lo que escribiste.</p>
  </div>`;
}

/** La tarjeta del docente, dentro del tablero. */
export function htmlDocenteEnLinea() {
  const d = datosDocente();
  const estado = `<p id="s-estado-docente" class="sub" aria-live="polite">${esc(aviso.docente)}</p>`;
  if (!d?.clave) {
    return `<div class="tarjeta">
      <span class="etiqueta">Recibir el avance por internet</span>
      <p>Crea un código para tu grupo y escríbelo en el pizarrón. Cada alumno lo pone una vez en «Mi código para el docente» y su avance te llega cuando tiene internet, sin escanear uno por uno.</p>
      <button type="button" class="boton" data-d="s-crear">Crear el código del grupo</button>
      ${estado}
      <details><summary>Ya tengo una clave de docente</summary>
        <div class="campo"><label for="s-clave">Clave de docente</label><input id="s-clave" type="text" autocomplete="off" spellcheck="false" maxlength="40"></div>
        <button type="button" class="boton texto" data-d="s-usar-clave">Usar esta clave</button>
      </details>
    </div>`;
  }
  return `<div class="tarjeta">
    <span class="etiqueta">Por internet</span>
    ${d.codigo ? `<p>Código para tus alumnos: <strong style="font-size:1.5em;letter-spacing:.08em">${esc(verCodigo(d.codigo))}</strong></p>` : ""}
    <button type="button" class="boton" data-d="s-traer">Traer el avance del grupo</button>
    ${estado}
    <details><summary>Respaldar mi clave de docente</summary>
      <p class="sub">Guárdala en un lugar seguro: solo con ella se ve a tu grupo, también desde otro teléfono. No se la des a tus alumnos.</p>
      <p><code>${esc(d.clave)}</code></p>
    </details>
    <button type="button" class="boton texto" data-d="s-olvidar">Borrar el grupo de internet</button>
  </div>`;
}

function avisoDocente(t) {
  aviso.docente = t;
  if (typeof document !== "undefined") {
    const n = document.getElementById("s-estado-docente");
    if (n) n.textContent = t;
  }
}

/** Trae los resúmenes del grupo y los pone en el tablero de este teléfono. Devuelve { estado, n? }. */
export async function traerGrupo({ fetch: f, guardar = guardarEnTablero } = {}) {
  const d = datosDocente();
  if (!d?.clave) return { estado: "sin_clave" };
  const r = await llamar({ accion: "leer", clave: d.clave }, { fetch: f });
  if (r.estado !== "ok") return r;
  const lista = Array.isArray(r.datos.resumenes) ? r.datos.resumenes : [];
  for (const x of lista) guardar(x);
  return { estado: "ok", n: lista.length };
}

/** Crea el grupo en internet y guarda el código y la clave en este teléfono. */
export async function crearGrupo({ fetch: f } = {}) {
  const r = await llamar({ accion: "crear" }, { fetch: f });
  if (r.estado !== "ok" || !r.datos.codigo || !r.datos.clave) return r.estado === "ok" ? { estado: "no", motivo: "respuesta" } : r;
  escribir(DOCENTE, { codigo: r.datos.codigo, clave: r.datos.clave, creado: Date.now() });
  return { estado: "ok", codigo: r.datos.codigo };
}

/** Borra el grupo en internet (y sus resúmenes) y lo olvida en este teléfono. */
export async function borrarGrupo({ fetch: f } = {}) {
  const d = datosDocente();
  if (!d?.clave) return { estado: "sin_clave" };
  const r = await llamar({ accion: "borrar", clave: d.clave }, { fetch: f });
  if (r.estado === "ok") quitar(DOCENTE);
  return r;
}

const SIN_SERVICIO = "La conexión por internet no está disponible ahora. El QR sigue funcionando.";

/**
 * Los botones de las tarjetas (data-d="s-…"). docente.js los pasa aquí. `repintar` vuelve a dibujar la pantalla.
 * Devuelve una promesa.
 */
export async function manejarEnLinea(accion, repintar = () => {}) {
  if (accion === "s-enviar") {
    const c = normalizarCodigo(typeof document !== "undefined" ? document.getElementById("s-codigo")?.value : "");
    if (!c) { avisar({ estado: "no", motivo: "codigo" }); return; }
    if (c !== codigoAlumno()) quitar(ULTIMO);
    guardarCodigoAlumno(c);
    aviso.alumno = "Mandando…";
    const n = typeof document !== "undefined" && document.getElementById("s-estado-alumno");
    if (n) n.textContent = aviso.alumno;
    await enviarAvance({ forzar: true });
  } else if (accion === "s-crear") {
    avisoDocente("Creando…");
    const r = await crearGrupo();
    aviso.docente = r.estado === "ok" ? "Listo. Escribe el código en el pizarrón." : r.estado === "sin_red" ? "Sin internet. Inténtalo cuando haya señal." : SIN_SERVICIO;
    repintar();
  } else if (accion === "s-usar-clave") {
    const v = String(typeof document !== "undefined" ? document.getElementById("s-clave")?.value ?? "" : "").replace(/[^A-Za-z0-9]/g, "");
    if (!/^[A-Za-z0-9]{12,40}$/.test(v)) { avisoDocente("Esa clave no tiene la forma correcta."); return; }
    escribir(DOCENTE, { codigo: "", clave: v, creado: Date.now() });
    aviso.docente = "";
    await manejarEnLinea("s-traer", repintar);
  } else if (accion === "s-traer") {
    avisoDocente("Trayendo…");
    const r = await traerGrupo();
    aviso.docente = r.estado === "ok" ? (r.n ? `Llegaron ${r.n} alumno(s) a tu tablero.` : "Todavía no llega ningún alumno con este código.")
      : r.estado === "sin_red" ? "Sin internet. Inténtalo cuando haya señal."
      : r.motivo === "grupo" ? "Esa clave no corresponde a ningún grupo." : SIN_SERVICIO;
    repintar();
  } else if (accion === "s-olvidar") {
    if (typeof window !== "undefined" && !window.confirm("¿Borrar el grupo de internet? Se borran los avances guardados ahí; tu tablero en este teléfono se queda igual.")) return;
    const r = await borrarGrupo();
    aviso.docente = r.estado === "ok" ? "Borrado de internet." : r.estado === "sin_red" ? "Sin internet. Inténtalo cuando haya señal." : SIN_SERVICIO;
    repintar();
  }
}

// Envíos automáticos, solo en el navegador: al abrir la app, al volver la red y al salir de la app.
if (typeof window !== "undefined" && typeof document !== "undefined") {
  window.addEventListener("online", () => { enviarAvance().catch(() => {}); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") enviarAvance({ keepalive: true }).catch(() => {});
  });
  setTimeout(() => { enviarAvance().catch(() => {}); }, 5000);
}
