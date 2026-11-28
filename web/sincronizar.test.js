// El envío del avance por internet con un fetch falso: qué se manda, cuándo no se manda, la cola sin red y el
// tablero del docente.
import { test } from "node:test";
import assert from "node:assert/strict";

const almacen = new Map();
globalThis.localStorage = {
  getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
  setItem: (k, v) => almacen.set(k, String(v)),
  removeItem: (k) => almacen.delete(k),
};

const S = await import("./sincronizar.js");
const RESUMEN = { v: 1, g: "2B", l: "7", t: 29_000_000, d: { e: ["M3"], h: 0, c: 0 }, p: 1, r: [], a: null };
const responde = (status, cuerpo, registro) => async (ruta, op) => {
  registro?.push({ ruta, cuerpo: JSON.parse(op.body), keepalive: op.keepalive });
  return { ok: status < 300, status, json: async () => cuerpo };
};

test("sin código de grupo no se manda nada", async () => {
  almacen.clear();
  const llamadas = [];
  const r = await S.enviarAvance({ resumen: RESUMEN, fetch: responde(200, { disponible: true }, llamadas) });
  assert.equal(r.estado, "sin_codigo");
  assert.equal(llamadas.length, 0);
});

test("con código se manda el resumen, el código normalizado y un id de teléfono; igual no se repite", async () => {
  almacen.clear();
  S.guardarCodigoAlumno(S.normalizarCodigo("k7mq-3xhd"));
  const llamadas = [];
  const f = responde(200, { disponible: true }, llamadas);
  assert.equal((await S.enviarAvance({ resumen: RESUMEN, fetch: f })).estado, "enviado");
  assert.equal(llamadas[0].ruta, "/api/progreso");
  assert.deepEqual(Object.keys(llamadas[0].cuerpo).sort(), ["accion", "codigo", "dispositivo", "resumen"]);
  assert.equal(llamadas[0].cuerpo.accion, "guardar");
  assert.equal(llamadas[0].cuerpo.codigo, "K7MQ3XHD");
  assert.match(llamadas[0].cuerpo.dispositivo, /^[A-Za-z0-9]{24}$/);
  assert.deepEqual(llamadas[0].cuerpo.resumen, RESUMEN);
  // El mismo resumen con otra hora no se vuelve a mandar; uno distinto sí.
  assert.equal((await S.enviarAvance({ resumen: { ...RESUMEN, t: RESUMEN.t + 5 }, fetch: f })).estado, "igual");
  assert.equal((await S.enviarAvance({ resumen: { ...RESUMEN, p: 2 }, fetch: f })).estado, "enviado");
  assert.equal(llamadas.length, 2);
  // El id del teléfono es el mismo en cada envío.
  assert.equal(llamadas[1].cuerpo.dispositivo, llamadas[0].cuerpo.dispositivo);
});

test("sin red queda en cola y sale en cuanto vuelve la señal", async () => {
  almacen.clear();
  S.guardarCodigoAlumno("K7MQ3XHD");
  const r = await S.enviarAvance({ resumen: RESUMEN, fetch: async () => { throw new TypeError("Failed to fetch"); } });
  assert.equal(r.estado, "sin_red");
  assert.equal(S.enCola(), true);
  // Aunque el resumen no cambió, lo que estaba en cola se manda.
  const llamadas = [];
  assert.equal((await S.enviarAvance({ resumen: RESUMEN, fetch: responde(200, { disponible: true }, llamadas) })).estado, "enviado");
  assert.equal(llamadas.length, 1);
  assert.equal(S.enCola(), false);
});

test("servicio caído deja la cola; código inexistente o lista ocupada no se reintentan", async () => {
  almacen.clear();
  S.guardarCodigoAlumno("K7MQ3XHD");
  assert.deepEqual(await S.enviarAvance({ resumen: RESUMEN, fetch: responde(503, { disponible: false, motivo: "sin_base" }) }), { estado: "no", motivo: "sin_base" });
  assert.equal(S.enCola(), true);
  assert.deepEqual(await S.enviarAvance({ resumen: RESUMEN, fetch: responde(404, { disponible: false, motivo: "grupo" }) }), { estado: "no", motivo: "grupo" });
  assert.equal(S.enCola(), false);
  assert.deepEqual(await S.enviarAvance({ resumen: RESUMEN, forzar: true, fetch: responde(409, { disponible: false, motivo: "lista_ocupada" }) }), { estado: "no", motivo: "lista_ocupada" });
  assert.equal(S.enCola(), false);
});

test("dos envíos a la vez hacen una sola llamada", async () => {
  almacen.clear();
  S.guardarCodigoAlumno("K7MQ3XHD");
  let n = 0;
  const f = async () => { n += 1; await new Promise((ok) => setTimeout(ok, 20)); return { ok: true, status: 200, json: async () => ({ disponible: true }) }; };
  await Promise.all([S.enviarAvance({ resumen: RESUMEN, fetch: f }), S.enviarAvance({ resumen: RESUMEN, fetch: f })]);
  assert.equal(n, 1);
});

test("el docente crea el grupo, guarda código y clave, y trae los resúmenes a su tablero", async () => {
  almacen.clear();
  const c = await S.crearGrupo({ fetch: responde(200, { disponible: true, codigo: "K7MQ3XHD", clave: "abcDEF234567ghjkMNPQ" }) });
  assert.deepEqual(c, { estado: "ok", codigo: "K7MQ3XHD" });
  assert.equal(S.datosDocente().clave, "abcDEF234567ghjkMNPQ");
  const llamadas = [];
  const guardados = [];
  const t = await S.traerGrupo({ fetch: responde(200, { disponible: true, resumenes: [RESUMEN, { ...RESUMEN, l: "8" }] }, llamadas), guardar: (r) => guardados.push(r) });
  assert.deepEqual(t, { estado: "ok", n: 2 });
  assert.deepEqual(llamadas[0].cuerpo, { accion: "leer", clave: "abcDEF234567ghjkMNPQ" });
  assert.deepEqual(guardados.map((r) => r.l), ["7", "8"]);
  // Las tarjetas se pintan sin datos del alumno y con el código a la vista del docente.
  assert.match(S.htmlDocenteEnLinea(), /K7MQ-3XHD/);
  assert.match(S.htmlAlumnoEnLinea(), /Nunca lo que escribiste/);
});

test("el servicio sin base no rompe al docente", async () => {
  almacen.clear();
  assert.deepEqual(await S.crearGrupo({ fetch: responde(503, { disponible: false, motivo: "sin_base" }) }), { estado: "no", motivo: "sin_base" });
  assert.equal(S.datosDocente(), null);
});
