// ensayo.mjs: comprueba con la API real, antes de una demo, que Claude responde por las mismas funciones que
// usan las rutas. Cuesta alrededor de un centavo de dólar (dos llamadas al modelo configurado, Sonnet 5.5
// por omisión, con esfuerzo bajo).
//
//   ANTHROPIC_API_KEY=... node servidor/ensayo.mjs
//
// 1. ¿La API acepta la clave? (lista un modelo; no cuesta tokens)
// 2. /api/escritura con el borrador de la demo: modelo que respondió, latencia, tokens, si pasa el validador
//    y qué pregunta el lector.
// 3. /api/razonamiento con una explicación corta: puntaje y motivo.

import { readFileSync } from "node:fs";
import { pedirAClaude, verificarClave } from "./api.mjs";
import { construirPeticionEscritura, leerRespuestaEscritura } from "./escritura.mjs";
import { construirPeticion, leerRespuesta } from "./calificar.mjs";

// USD por millón de tokens de entrada y de salida (skill claude-api, shared/models.md, leído el 27-nov).
const PRECIOS = { "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5] };
const costo = (u, modelo) => {
  const p = PRECIOS[modelo];
  return p ? (((u?.input_tokens ?? 0) * p[0] + (u?.output_tokens ?? 0) * p[1]) / 1e6).toFixed(4) : "?";
};
const BORRADOR = "Cabe destacar que la propuesta de ampliar a 70 hectáreas es importante para el ejido. Con goteo usaríamos 560,000 metros cúbicos, pero el permiso es de 530,000. En conclusión, no conviene votar a favor porque nos pasaríamos del permiso.";

const clave = await verificarClave();
console.log(clave.ok ? "1. La API acepta la clave." : `1. La API no acepta la clave: ${clave.motivo}. Sin clave que funcione no sigo.`);
// process.exitCode y no process.exit(): salir de golpe con sockets abiertos tumba a Node en Windows
// (aserción de libuv en async.c, vista el 27-nov).
if (clave.ok) await ensayar();
else process.exitCode = 1;

async function ensayar() {
const e = construirPeticionEscritura({ reto: "agua", semilla: 15851, texto: BORRADOR });
let t0 = Date.now();
const r1 = await pedirAClaude(e.peticion);
if (r1.error) {
  console.log(`2. Escritura: error ${r1.error.status} ${r1.error.cuerpo.motivo}`);
} else {
  const m = r1.mensaje;
  const leido = leerRespuestaEscritura(m, e.texto, e.verificados);
  console.log(`2. Escritura: ${m.model}, ${Date.now() - t0} ms, ${m.usage?.input_tokens} tokens de entrada y ${m.usage?.output_tokens} de salida (~${costo(m.usage, m.model)} USD), stop ${m.stop_reason}`);
  console.log(leido && !leido.rechazo ? `   pasa el validador; pregunta: «${leido.pregunta}»` : `   NO pasa el validador: ${leido?.rechazo ?? "ilegible"} (la ruta pediría otra vez)`);
}

const banco = JSON.parse(readFileSync(new URL("../data/banco.json", import.meta.url), "utf-8"));
const caso = banco.casos.find((c) => c.tiene_error && c.linea_error);
const c = construirPeticion(caso, { veredicto: "error", linea: caso.linea_error, explicacion: `En la línea ${caso.linea_error} está el error.` });
t0 = Date.now();
const r2 = await pedirAClaude(c.peticion);
if (r2.error) {
  console.log(`3. Razonamiento: error ${r2.error.status} ${r2.error.cuerpo.motivo}`);
} else {
  const leido = leerRespuesta(r2.mensaje);
  console.log(`3. Razonamiento: ${r2.mensaje.model}, ${Date.now() - t0} ms (~${costo(r2.mensaje.usage, r2.mensaje.model)} USD): ${leido ? `puntaje ${leido.puntaje}, «${leido.motivo}»` : "respuesta ilegible"}`);
}
}
