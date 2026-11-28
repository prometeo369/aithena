// progreso.mjs: el avance del grupo por internet, sin datos personales (ruta /api/progreso).
//
// La base es Postgres en Foundathyon, que solo acepta conexiones de apps desplegadas ahí. Por eso esta función de
// Netlify no se conecta a la base: llama a un relevo pequeño en Foundathyon (repo aparte, aithena-progreso) con un
// secreto compartido. El navegador nunca ve ese secreto.
//
// Dos códigos por grupo, los genera el relevo al crear el grupo:
// - el código del grupo (8 caracteres), que el docente da a sus alumnos: con él solo se ESCRIBE el resumen propio;
// - la clave del docente (20 caracteres), que se queda en el teléfono del docente: solo con ella se LEE el grupo.
// La base guarda solo el sha256 de cada uno. Un alumno no puede leer a sus compañeros y nadie lee otro grupo.
//
// El resumen es el de resumenAlumno() en web/docente.js y se valida en lista blanca aquí y otra vez en el relevo:
// claves conocidas, ids con forma fija, enteros acotados. Nunca lleva nombres ni texto del alumno.

export const VERSION_RESUMEN = 1;
const CLAVES = new Set(["v", "g", "l", "t", "d", "p", "x", "r", "a"]);
const TEMA = /^[A-Z]{1,3}\d{1,3}$/;
const RETO = /^[a-z_]{1,20}$/;
const entero = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const nulo = (x) => x === null || x === undefined;

/** «k7mq 3xhd», «K7MQ-3XHD» → «K7MQ3XHD». Devuelve "" si no tiene forma de código. */
export function normalizarCodigo(s) {
  const c = String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{6,12}$/.test(c) ? c : "";
}

/** La clave del docente: 12 a 40 letras y dígitos, se respetan mayúsculas. */
export function normalizarClave(s) {
  const c = String(s ?? "").replace(/[^A-Za-z0-9]/g, "");
  return /^[A-Za-z0-9]{12,40}$/.test(c) ? c : "";
}

/**
 * La etiqueta del grupo que escribió el alumno («2B», «3°A», «1-C»). Solo se guarda si tiene forma de grupo: un grado
 * de 1 a 6 y una o dos letras. Si no (podría ser un nombre), se descarta: el grupo ya lo identifica su código.
 */
export function etiquetaSegura(g) {
  const s = String(g ?? "").trim().toUpperCase();
  return /^[1-6] ?[°º]? ?-? ?[A-Z]{1,2}$/.test(s) ? s : "";
}

/** El id al azar de este teléfono (no dice quién es): el primero que manda un número de lista se queda con él. */
export function normalizarDispositivo(s) {
  const c = String(s ?? "");
  return /^[A-Za-z0-9]{16,40}$/.test(c) ? c : "";
}

/**
 * Valida un resumen en lista blanca. Devuelve { ok: true, resumen, lista } con el resumen limpio
 * o { ok: false, motivo }.
 */
export function validarResumen(r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return { ok: false, motivo: "resumen" };
  for (const k of Object.keys(r)) if (!CLAVES.has(k)) return { ok: false, motivo: `clave_${k.slice(0, 12)}` };
  if (r.v !== VERSION_RESUMEN) return { ok: false, motivo: "version" };
  const lista = String(r.l ?? "").trim();
  if (!/^\d{1,3}$/.test(lista) || Number(lista) < 1) return { ok: false, motivo: "lista" };
  if (!entero(r.t, 2 ** 31 - 1)) return { ok: false, motivo: "t" };
  if (!entero(r.p, 100000)) return { ok: false, motivo: "p" };
  let d = null;
  if (!nulo(r.d)) {
    const { e, h, c, ...resto } = r.d ?? {};
    if (Object.keys(resto).length || !Array.isArray(e) || e.length > 3 || !e.every((x) => TEMA.test(x))) return { ok: false, motivo: "d" };
    if (![0, 1].includes(h) || ![0, 1].includes(c)) return { ok: false, motivo: "d" };
    d = { e: [...e], h, c };
  }
  let x;
  if (!nulo(r.x)) {
    if (!Array.isArray(r.x) || r.x.length > 2 || !r.x.every((p) => Array.isArray(p) && p.length === 2 && TEMA.test(p[0]) && TEMA.test(p[1]))) return { ok: false, motivo: "x" };
    x = r.x.map(([a, b]) => [a, b]);
  }
  const r3 = r.r ?? [];
  if (!Array.isArray(r3) || r3.length > 3) return { ok: false, motivo: "r" };
  const opt = (n) => nulo(n) || entero(n, 1000);
  for (const f of r3) {
    if (!Array.isArray(f) || f.length !== 7 || !RETO.test(f[0]) || ![0, 1].includes(f[1]) || ![0, 1].includes(f[4])) return { ok: false, motivo: "r" };
    if (![f[2], f[3], f[5], f[6]].every(opt)) return { ok: false, motivo: "r" };
  }
  let a = null;
  if (!nulo(r.a)) {
    if (!Array.isArray(r.a) || r.a.length !== 4 || !r.a.every((n) => entero(n, 100000))) return { ok: false, motivo: "a" };
    a = [...r.a];
  }
  const limpio = { v: VERSION_RESUMEN, g: etiquetaSegura(r.g), l: String(Number(lista)), t: r.t, d, p: r.p, r: r3.map((f) => f.map((v) => (v === undefined ? null : v))), a };
  if (x) limpio.x = x;
  return { ok: true, resumen: limpio, lista: Number(lista) };
}

const no = (status, motivo) => ({ status, cuerpo: { disponible: false, motivo } });

/**
 * La lógica de /api/progreso, sin el formato de Netlify, para probarla con un fetch falso.
 * `datos`: { accion: "crear" } | { accion: "guardar", codigo, dispositivo, resumen } | { accion: "leer", clave } | { accion: "borrar", clave }.
 * `env`: { PROGRESO_URL, PROGRESO_CLAVE }. Devuelve { status, cuerpo }.
 */
export async function progreso(datos, { env = process.env, fetch: f = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const base = String(env.PROGRESO_URL ?? "").replace(/\/+$/, "");
  const secreto = String(env.PROGRESO_CLAVE ?? "").trim();
  if (!base || !secreto) return no(503, "sin_base");
  const accion = datos?.accion;
  let ruta, cuerpo;
  if (accion === "crear") {
    ruta = "/v1/grupos"; cuerpo = {};
  } else if (accion === "guardar") {
    const codigo = normalizarCodigo(datos.codigo);
    if (!codigo) return no(400, "codigo");
    const dispositivo = normalizarDispositivo(datos.dispositivo);
    if (!dispositivo) return no(400, "dispositivo");
    const v = validarResumen(datos.resumen);
    if (!v.ok) return no(400, v.motivo);
    ruta = "/v1/resumenes"; cuerpo = { codigo, dispositivo, resumen: v.resumen };
  } else if (accion === "leer" || accion === "borrar") {
    const clave = normalizarClave(datos.clave);
    if (!clave) return no(400, "clave");
    ruta = accion === "leer" ? "/v1/leer" : "/v1/borrar"; cuerpo = { clave };
  } else return no(400, "accion");
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await f(base + ruta, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secreto}` },
      body: JSON.stringify(cuerpo),
      signal: ctl.signal,
    });
    const d = await r.json().catch(() => null);
    if (r.status === 401 || r.status === 403) return no(503, "relevo_rechaza");
    if (!r.ok) return no(r.status >= 500 ? 502 : r.status, d?.motivo ?? `relevo_${r.status}`);
    if (accion === "crear") return { status: 200, cuerpo: { disponible: true, codigo: d.codigo, clave: d.clave } };
    if (accion === "leer") {
      // Lo que vuelve se valida otra vez: el tablero solo pinta resúmenes con la forma de la app.
      const resumenes = (Array.isArray(d?.resumenes) ? d.resumenes : []).map(validarResumen).filter((v) => v.ok).map((v) => v.resumen);
      return { status: 200, cuerpo: { disponible: true, resumenes } };
    }
    return { status: 200, cuerpo: { disponible: true } };
  } catch {
    return no(504, "relevo_sin_respuesta");
  } finally {
    clearTimeout(reloj);
  }
}
