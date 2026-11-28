// /api/progreso con un relevo falso: lista blanca, secreto, respuestas del relevo, y que el resumen real de la app
// (el del grupo de ejemplo, contestado con el diagnóstico de verdad) pasa la validación.
import { test } from "node:test";
import assert from "node:assert/strict";
import { etiquetaSegura, progreso, validarResumen } from "./progreso.mjs";

const almacen = new Map();
globalThis.localStorage ??= { getItem: (k) => (almacen.has(k) ? almacen.get(k) : null), setItem: (k, v) => almacen.set(k, String(v)), removeItem: (k) => almacen.delete(k) };

const ENV = { PROGRESO_URL: "https://progreso-x.foundathyon.dev/", PROGRESO_CLAVE: "secreto-de-prueba\n" };
const DISP = "telefonoUnoAbcdef1234";
const R = { v: 1, g: "2B", l: "05", t: 29_000_000, d: { e: ["M3", "L2"], h: 0, c: 1 }, p: 3, x: [["M3", "M1"]], r: [["agua", 1, 3, 4, 1, 2, 3]], a: [5, 3, 1, 0] };
const relevo = (status, json, registro) => async (url, op) => {
  registro?.push({ url, op, cuerpo: JSON.parse(op.body) });
  return { ok: status < 300, status, json: async () => json };
};

test("sin variables responde sin_base y no llama a nadie", async () => {
  let n = 0;
  const r = await progreso({ accion: "crear" }, { env: {}, fetch: async () => { n += 1; } });
  assert.deepEqual([r.status, r.cuerpo], [503, { disponible: false, motivo: "sin_base" }]);
  assert.equal(n, 0);
});

test("guardar valida, limpia y manda al relevo con el secreto (sin espacios)", async () => {
  const reg = [];
  const r = await progreso({ accion: "guardar", codigo: "k7mq-3xhd", dispositivo: DISP, resumen: R }, { env: ENV, fetch: relevo(200, { ok: true }, reg) });
  assert.equal(r.status, 200);
  assert.equal(reg[0].url, "https://progreso-x.foundathyon.dev/v1/resumenes");
  assert.equal(reg[0].op.headers.authorization, "Bearer secreto-de-prueba");
  assert.equal(reg[0].cuerpo.codigo, "K7MQ3XHD");
  assert.equal(reg[0].cuerpo.resumen.l, "5");
});

test("lo que no es de la app se rechaza antes de salir", async () => {
  let n = 0;
  const f = async () => { n += 1; return { ok: true, status: 200, json: async () => ({}) }; };
  for (const [datos, motivo] of [
    [{ accion: "guardar", codigo: "K7MQ3XHD", dispositivo: DISP, resumen: { ...R, nombre: "Ana" } }, "clave_nombre"],
    [{ accion: "guardar", codigo: "K7MQ3XHD", dispositivo: DISP, resumen: { ...R, d: { e: ["mi mamá"], h: 0, c: 0 } } }, "d"],
    [{ accion: "guardar", codigo: "K7", dispositivo: DISP, resumen: R }, "codigo"],
    [{ accion: "guardar", codigo: "K7MQ3XHD", dispositivo: "x", resumen: R }, "dispositivo"],
    [{ accion: "leer", clave: "corta" }, "clave"],
    [{ accion: "sql" }, "accion"],
  ]) {
    const r = await progreso(datos, { env: ENV, fetch: f });
    assert.deepEqual([r.status, r.cuerpo.motivo], [400, motivo]);
  }
  assert.equal(n, 0);
});

test("leer revalida lo que regresa el relevo; un secreto rechazado o un relevo caído dan disponible:false", async () => {
  const r = await progreso({ accion: "leer", clave: "abcDEF234567ghjkMNPQ" }, { env: ENV, fetch: relevo(200, { resumenes: [R, { ...R, l: "6", texto: "x" }] }) });
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo.resumenes.map((x) => x.l), ["5"]);
  assert.deepEqual((await progreso({ accion: "leer", clave: "abcDEF234567ghjkMNPQ" }, { env: ENV, fetch: relevo(401, { motivo: "secreto" }) })).cuerpo, { disponible: false, motivo: "relevo_rechaza" });
  assert.deepEqual((await progreso({ accion: "leer", clave: "abcDEF234567ghjkMNPQ" }, { env: ENV, fetch: relevo(404, { motivo: "grupo" }) })).cuerpo, { disponible: false, motivo: "grupo" });
  const caido = await progreso({ accion: "crear" }, { env: ENV, fetch: async () => { throw new Error("ECONNRESET"); } });
  assert.deepEqual([caido.status, caido.cuerpo.motivo], [504, "relevo_sin_respuesta"]);
  const lento = await progreso({ accion: "crear" }, { env: ENV, timeoutMs: 20, fetch: (u, op) => new Promise((_, no) => op.signal.addEventListener("abort", () => no(new Error("abort")))) });
  assert.equal(lento.cuerpo.motivo, "relevo_sin_respuesta");
});

test("la etiqueta de grupo solo pasa con forma de grupo", () => {
  assert.deepEqual(["2B", "3°A", "1-C", "2 b", "DIEGO", "ANA1", "551234", "7A"].map(etiquetaSegura), ["2B", "3°A", "1-C", "2 B", "", "", "", ""]);
});

test("un resumenAlumno() con diagnóstico, retos, alerta de práctica y casos pasa la lista blanca", async () => {
  const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const { resumenAlumno } = await import("../web/docente.js");
  const { claveDeAlumno } = await import("../web/motor.js");
  set("aithena:ultimo", { grupo: "2b", lista: "07" });
  set("aithena:diagnosticos", [{ grupo: "2B", lista: "07", empezar: ["L1", "M3"], huecoDeLectura: true, cierre: "cansancio" }]);
  set("aithena:retos", [
    { grupo: "2B", lista: "07", reto: "agua", veredictoOk: true, cuentasOk: 3, cuentasTotal: 4, lecturaOk: true, numerosUsados: 2, numerosClave: 3, borrador1: "texto del alumno" },
    { grupo: "2B", lista: "07", reto: "marea", veredictoOk: false, cuentasOk: 0, cuentasTotal: 3, numerosUsados: 0, numerosClave: 2 },
  ]);
  set("aithena:practicas", [{ fecha: 1, grupo: "2B", lista: "07", alertas: [{ nodo: "M5", base: "M3" }] }]);
  set(`${claveDeAlumno("2B", "07")}:registros`, [{ acierto: true, forma: "acepto_error" }, { acierto: false, forma: "falsa_alarma" }]);
  const r = resumenAlumno();
  assert.ok(r.d && r.x && r.r.length === 2 && r.a, JSON.stringify(r));
  const v = validarResumen(r);
  assert.ok(v.ok, v.motivo);
  // Lo que escribió el alumno nunca llega al resumen.
  assert.ok(!JSON.stringify(v.resumen).includes("texto del alumno"));
});

test("los resúmenes reales de la app pasan la lista blanca", async () => {
  const { grupoDeEjemplo } = await import("../web/docente.js");
  const ejemplo = grupoDeEjemplo();
  assert.ok(ejemplo.length >= 8);
  for (const { ej, ...r } of ejemplo) {
    const v = validarResumen(r);
    assert.ok(v.ok, `${JSON.stringify(r)} → ${v.motivo}`);
  }
});
