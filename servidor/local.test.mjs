// Pruebas del servidor local y de la app sin conexión. Sin red hacia fuera: un cliente falso hace de Claude.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { crearServidor } from "./local.mjs";
import { escritura, razonamiento, respuestaDeError, verificarClave } from "./api.mjs";

const BANCO = JSON.parse(readFileSync(new URL("../data/banco.json", import.meta.url), "utf-8"));
const ERROR = BANCO.casos.find((c) => c.id === "porcentajes_sucesivos-demo-e");

async function conServidor(rutas, fn) {
  const s = crearServidor(rutas ? { rutas } : {});
  await new Promise((ok) => s.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${s.address().port}`;
  try {
    await fn(base);
  } finally {
    await new Promise((ok) => s.close(ok));
  }
}

test("sirve la app y sus archivos con su tipo", async () => {
  await conServidor(null, async (base) => {
    const r = await fetch(`${base}/`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get("content-type"), /text\/html/);
    assert.match(await r.text(), /manifest\.webmanifest/);
    const m = await fetch(`${base}/manifest.webmanifest`);
    assert.match(m.headers.get("content-type"), /manifest\+json/);
    const sw = await fetch(`${base}/sw.js`);
    assert.match(sw.headers.get("content-type"), /javascript/);
  });
});

test("no sale de web/ ni con rutas codificadas", async () => {
  await conServidor(null, async (base) => {
    for (const ruta of ["/..%2Fpackage.json", "/%2e%2e/servidor/api.mjs", "/..%5Cpackage.json"]) {
      const r = await fetch(`${base}${ruta}`);
      assert.ok([403, 404].includes(r.status), `${ruta} dio ${r.status}`);
      assert.doesNotMatch(await r.text(), /anthropic-ai/);
    }
  });
});

test("las rutas de la API solo aceptan POST con JSON y responden lo que diga la ruta", async () => {
  const rutas = { "/api/eco": async (d) => ({ status: 200, cuerpo: { disponible: true, recibido: d } }) };
  await conServidor(rutas, async (base) => {
    assert.equal((await fetch(`${base}/api/eco`)).status, 405);
    assert.equal((await fetch(`${base}/api/otra`, { method: "POST", body: "{}" })).status, 404);
    assert.equal((await fetch(`${base}/api/eco`, { method: "POST", body: "no es json" })).status, 400);
    assert.equal((await fetch(`${base}/api/eco`, { method: "POST", body: JSON.stringify({ x: "a".repeat(20000) }) })).status, 400);
    const r = await fetch(`${base}/api/eco`, { method: "POST", body: JSON.stringify({ hola: 1 }) });
    assert.deepEqual(await r.json(), { disponible: true, recibido: { hola: 1 } });
  });
});

test("razonamiento: con un cliente falso devuelve la calificación; sin clave lo dice", async () => {
  const llamadas = [];
  const cliente = {
    Anthropic: null,
    client: { beta: { messages: { create: async (p) => { llamadas.push(p); return { stop_reason: "end_turn", content: [{ type: "text", text: '{"puntaje": 2, "motivo": "Diste la cuenta."}' }] }; } } } },
  };
  const datos = { caso: ERROR.id, veredicto: "error", linea: 3, explicacion: "Con 100 % de baja queda en cero." };
  const r = await razonamiento(BANCO, datos, { cliente });
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, { disponible: true, puntaje: 2, motivo: "Diste la cuenta." });
  assert.equal(llamadas[0].fallbacks, "default");
  assert.deepEqual(llamadas[0].betas, ["server-side-fallback-2026-07-01"]);
  const antes = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  try {
    const sin = await razonamiento(BANCO, datos);
    assert.equal(sin.status, 503);
    assert.equal(sin.cuerpo.motivo, "sin_clave");
  } finally {
    if (antes !== undefined) process.env.ANTHROPIC_API_KEY = antes;
  }
  assert.equal((await razonamiento(BANCO, { caso: "no-existe", veredicto: "bien", explicacion: "x" })).status, 400);
});

test("una clave rechazada (401/403) es «clave_rechazada», y verificarClave lo dice al arrancar", async () => {
  // Las mismas clases que exporta el SDK, en miniatura: lo que importa es instanceof.
  class APIError extends Error {}
  class AuthenticationError extends APIError { status = 401; }
  class PermissionDeniedError extends APIError { status = 403; }
  class RateLimitError extends APIError { status = 429; }
  class APIConnectionError extends Error {}
  const Anthropic = { APIError, AuthenticationError, PermissionDeniedError, RateLimitError, APIConnectionError };
  assert.deepEqual(respuestaDeError(new AuthenticationError(), Anthropic), { status: 503, cuerpo: { disponible: false, motivo: "clave_rechazada" } });
  assert.equal(respuestaDeError(new PermissionDeniedError(), Anthropic).cuerpo.motivo, "clave_rechazada");
  assert.equal(respuestaDeError(new RateLimitError(), Anthropic).cuerpo.motivo, "limite_api");
  const falla = (e) => ({ Anthropic, client: { models: { list: async () => { throw e; } } } });
  assert.deepEqual(await verificarClave({ cliente: falla(new AuthenticationError()) }), { ok: false, motivo: "clave_rechazada" });
  assert.deepEqual(await verificarClave({ cliente: falla(new APIConnectionError()) }), { ok: false, motivo: "red" });
  const opciones = [];
  assert.deepEqual(await verificarClave({ cliente: { Anthropic, client: { models: { list: async (p, o) => { opciones.push(o); return { data: [] }; } } } } }), { ok: true });
  // El límite corto va en esa petición, no en el cliente que comparten las rutas.
  assert.deepEqual(opciones, [{ timeout: 8_000, maxRetries: 0 }]);
  // La ruta de escritura con la clave rechazada responde lo mismo, sin reintentar.
  let llamadas = 0;
  const rechaza = { Anthropic, client: { beta: { messages: { create: async () => { llamadas += 1; throw new AuthenticationError(); } } } } };
  const r = await escritura({ reto: "agua", semilla: 15851, texto: "No conviene ampliar porque con goteo nos pasaríamos del permiso del ejido." }, { cliente: rechaza });
  assert.deepEqual(r, { status: 503, cuerpo: { disponible: false, motivo: "clave_rechazada" } });
  assert.equal(llamadas, 1);
  // El teléfono trata esos motivos como «apagado», no como «esta vez no llegó».
  const { LECTOR_APAGADO } = await import("../web/lector.js");
  for (const m of ["sin_clave", "sin_paquete", "clave_rechazada"]) assert.ok(LECTOR_APAGADO.has(m), m);
  assert.ok(!LECTOR_APAGADO.has("validacion_reescribe"));
});

test("la función de Netlify de escritura: sin clave lo dice, y una petición mal armada no gasta el tope", async () => {
  const { default: funcion, config } = await import("../netlify/functions/escritura.mjs");
  assert.equal(config.path, "/api/escritura");
  const pide = (cuerpo) => new Request("http://x/api/escritura", { method: "POST", body: JSON.stringify(cuerpo) });
  const antes = process.env.ANTHROPIC_API_KEY;
  try {
    delete process.env.ANTHROPIC_API_KEY;
    const sin = await funcion(pide({ reto: "agua", semilla: 15851, texto: "No conviene ampliar porque nos pasamos del permiso del pozo." }), { ip: "1.1.1.1" });
    assert.equal(sin.status, 503);
    assert.equal((await sin.json()).motivo, "sin_clave");
    process.env.ANTHROPIC_API_KEY = "sk-ant-prueba";
    const corta = await funcion(pide({ reto: "agua", semilla: 15851, texto: "no" }), { ip: "1.1.1.1" });
    assert.equal(corta.status, 400);
    assert.equal((await funcion(new Request("http://x/api/escritura"), {})).status, 405);
  } finally {
    if (antes === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = antes;
  }
});

test("el service worker guarda todos los archivos de web/ que usa la app", () => {
  const sw = readFileSync(new URL("../web/sw.js", import.meta.url), "utf-8");
  const lista = sw.match(/const ESENCIALES = \[([\s\S]*?)\];/)[1];
  const guardados = new Set([...lista.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
  // Fuera de la cuenta: pruebas, el propio sw.js, carpetas y archivos ocultos o temporales (., __).
  const archivos = readdirSync(new URL("../web/", import.meta.url), { withFileTypes: true })
    .filter((d) => d.isFile() && !/^(\.|__)/.test(d.name) && !/\.test\.(m?js)$/.test(d.name) && d.name !== "sw.js")
    .map((d) => d.name);
  const faltan = archivos.filter((a) => !guardados.has(a));
  assert.deepEqual(faltan, [], `faltan en ESENCIALES de sw.js: ${faltan.join(", ")}`);
  for (const g of guardados) if (g !== "./") assert.ok(archivos.includes(g), `ESENCIALES nombra ${g}, que no existe en web/`);
  assert.match(sw, /const VERSION = "aithena-\d{4}-\d{2}-\d{2}-\d{2}"/);
});
