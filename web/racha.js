// racha.js: los días de práctica de la semana, de baja estimulación (28-nov, pedido del dueño).
//
// No es una racha de días seguidos: cuenta los días con práctica de los últimos 7 (ventana móvil, no de lunes
// a domingo: así quien practicó el domingo no ve un 0 el lunes; auditoría de Gemini Neon, H5). Faltar un día
// no borra nada, no hay meta que se pueda fallar, ni rojo, ni «perdiste tu racha». Las rachas de días seguidos usan la aversión a
// la pérdida para que el alumno vuelva por miedo a perderla; aquí se quiere que vuelva porque le sirve.
//
// Se guarda en este teléfono por alumno (aithena:racha:GRUPO:LISTA, misma normalización que su perfil) y
// también se leen las prácticas terminadas del historial del teléfono (aithena:practicas), así que cualquier
// práctica cuenta, no solo «Tu práctica de hoy».

import { claveDeAlumno } from "./motor.js";

export const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];
const NOMBRES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const leer = (k, def) => { try { const t = localStorage.getItem(k); return t ? JSON.parse(t) : def; } catch { return def; } };
const escribir = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const dos = (n) => String(n).padStart(2, "0");

/** Dónde vive la semana de un alumno en este teléfono. */
export const claveRacha = (grupo, lista) => claveDeAlumno(grupo, lista).replace("aithena:perfil:", "aithena:racha:");

/** El día local (no UTC: a las 19:00 en México ya es otro día en UTC) como «2026-11-28». */
export function diaLocal(ts = Date.now()) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}


/**
 * Un registro vacío. `dias`: fechas locales con práctica; `ruta`: el último día con «Tu práctica de hoy»;
 * `eje`: el eje de esa última ruta ("ma" o "es"), para que la siguiente toque el otro.
 */
export const rachaNueva = () => ({ dias: [], ruta: null, eje: null });

/** Marca el día de hoy (sin duplicar). Guarda solo los últimos 120 días. */
export function marcarDia(reg, ahora = Date.now(), { ruta = false, eje = null } = {}) {
  const r = { ...rachaNueva(), ...(reg ?? {}) };
  const hoy = diaLocal(ahora);
  r.dias = [...new Set([...(r.dias ?? []), hoy])].sort().slice(-120);
  if (ruta) r.ruta = hoy;
  if (eje) r.eje = eje;
  return r;
}

/** Los días con una práctica terminada de este alumno en el historial del teléfono. */
export function diasDePracticas(practicas, grupo, lista) {
  const clave = claveDeAlumno(grupo, lista);
  return (practicas ?? []).filter((p) => Number.isFinite(p?.fecha) && claveDeAlumno(p.grupo, p.lista) === clave).map((p) => diaLocal(p.fecha));
}

/**
 * Los últimos 7 días, de hace 6 días a hoy: cada uno con la letra de su día, si hubo práctica y si es hoy.
 * `cuenta` son los días con práctica de esa ventana.
 */
export function semana(dias, ahora = Date.now()) {
  const con = new Set(dias ?? []);
  const hoy = diaLocal(ahora);
  const base = new Date(ahora);
  base.setHours(12, 0, 0, 0);
  const xs = [6, 5, 4, 3, 2, 1, 0].map((atras) => {
    const d = new Date(base);
    d.setDate(base.getDate() - atras);
    const i = (d.getDay() + 6) % 7;
    const fecha = diaLocal(d.getTime());
    return { fecha, letra: LETRAS[i], nombre: NOMBRES[i], practico: con.has(fecha), hoy: fecha === hoy, futuro: false };
  });
  return { dias: xs, cuenta: xs.filter((x) => x.practico).length, hoyHecho: con.has(hoy) };
}

/**
 * La frase de la semana. Sin meta que se pueda fallar, sin comparar con otros y sin hablar de lo que faltó:
 * solo lo que sí hizo. Con 0 días no hay número que desanime.
 */
export function textoSemana({ cuenta, hoyHecho }) {
  if (cuenta === 0) return "Cuando quieras: diez minutos cuentan.";
  const dias = cuenta === 1 ? "1 día" : `${cuenta} días`;
  return hoyHecho ? `Practicaste ${dias} de los últimos 7, hoy incluido.` : `Practicaste ${dias} de los últimos 7.`;
}

/** La semana guardada de un alumno, con sus prácticas del historial ya sumadas (y guardadas). */
export function rachaDelAlumno(q, ahora = Date.now()) {
  const clave = claveRacha(q?.grupo, q?.lista);
  const reg = { ...rachaNueva(), ...(leer(clave, null) ?? {}) };
  const deHistorial = diasDePracticas(leer("aithena:practicas", []), q?.grupo, q?.lista);
  const dias = [...new Set([...(reg.dias ?? []), ...deHistorial])].sort().slice(-120);
  if (dias.length !== (reg.dias ?? []).length) escribir(clave, { ...reg, dias });
  return { ...reg, dias };
}

/** Marca hoy para este alumno y lo guarda. */
export function guardarDia(q, ahora = Date.now(), opciones = {}) {
  const r = marcarDia(rachaDelAlumno(q, ahora), ahora, opciones);
  escribir(claveRacha(q?.grupo, q?.lista), r);
  return r;
}

/** Siete marcas sobrias y una frase, para la portada y la ruta. */
export function htmlSemana(reg, ahora = Date.now()) {
  const s = semana(reg?.dias, ahora);
  const marcas = s.dias.map((d) => {
    const cls = ["dia", d.practico ? "con" : "", d.hoy ? "hoy" : "", d.futuro ? "futuro" : ""].filter(Boolean).join(" ");
    const estado = d.practico ? "con práctica" : "sin práctica";
    return `<span class="${cls}" title="${d.nombre}: ${estado}"><span aria-hidden="true">${d.letra}</span></span>`;
  }).join("");
  const resumen = s.dias.map((d) => `${d.hoy ? "hoy" : d.nombre} ${d.practico ? "con práctica" : "sin práctica"}`).join(", ");
  return `<div class="semana" role="group" aria-label="Tus últimos 7 días: ${resumen}"><span class="semana-dias">${marcas}</span><span class="semana-texto">${textoSemana(s)}</span></div>`;
}
