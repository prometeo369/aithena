// api.mjs: las rutas que llaman a Claude, compartidas por el servidor local (servidor/local.mjs) y la
// función de Netlify. La clave vive solo en la variable de entorno ANTHROPIC_API_KEY del servidor; el
// navegador nunca la ve y no está en el repositorio.
//
// Si no hay clave, ni paquete, ni red, cada ruta responde { disponible: false, motivo } y la app sigue
// igual: los puntos, el nivel y el diagnóstico nunca dependen de Claude.

import { construirPeticion, leerRespuesta } from "./calificar.mjs";

let promesaCliente = null;

/** El cliente oficial de Anthropic, o null si falta la clave o el paquete @anthropic-ai/sdk. */
export async function clienteClaude({ timeout = 25_000, maxRetries = 1 } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  promesaCliente ??= import("@anthropic-ai/sdk")
    .then(({ default: Anthropic }) => ({ Anthropic, client: new Anthropic({ timeout, maxRetries }) }))
    .catch(() => null);
  return promesaCliente;
}

const no = (status, motivo) => ({ status, cuerpo: { disponible: false, motivo } });

/** Traduce un error del SDK a una respuesta sin detalles internos. */
export function respuestaDeError(e, Anthropic) {
  if (Anthropic && e instanceof Anthropic.RateLimitError) return no(429, "limite_api");
  if (Anthropic && e instanceof Anthropic.APIConnectionError) return no(502, "red");
  if (Anthropic && e instanceof Anthropic.APIError) return no(502, `api_${e.status ?? "?"}`);
  return no(500, "interno");
}

/**
 * Envía una petición ya armada. Pide la cadena de respaldo del servidor: si un clasificador de seguridad
 * rechaza la petición, la API la reintenta en otro modelo.
 */
export async function pedirAClaude(peticion, { cliente } = {}) {
  const c = cliente ?? await clienteClaude();
  if (!c) return { error: no(503, process.env.ANTHROPIC_API_KEY ? "sin_paquete" : "sin_clave") };
  try {
    const mensaje = await c.client.beta.messages.create({
      ...peticion,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    return { mensaje };
  } catch (e) {
    return { error: respuestaDeError(e, c.Anthropic) };
  }
}

/**
 * POST /api/escritura: Claude lee el texto del alumno como su destinatario y devuelve una prioridad, una
 * cita literal, una pregunta y una tarea de revisión. Si la respuesta no pasa el validador (cita inventada,
 * sin pregunta, o una oración de reemplazo), se pide una vez más; si vuelve a fallar, la app se queda con
 * las preguntas sin conexión.
 */
export async function escritura(datos, opciones = {}) {
  const { construirPeticionEscritura, leerRespuestaEscritura } = await import("./escritura.mjs");
  const { peticion, texto, verificados, error } = construirPeticionEscritura(datos ?? {});
  if (error) return no(400, error);
  let ultimo = "respuesta";
  for (let intento = 0; intento < 2; intento++) {
    const { mensaje, error: fallo } = await pedirAClaude(peticion, opciones);
    if (fallo) return fallo;
    const r = leerRespuestaEscritura(mensaje, texto, verificados);
    if (r && !r.rechazo) return { status: 200, cuerpo: { disponible: true, ...r } };
    ultimo = r?.rechazo ? `validacion_${r.rechazo}` : "respuesta";
  }
  return no(502, ultimo);
}

/** POST /api/razonamiento: Claude lee la explicación libre del alumno y la califica de 0 a 2. */
export async function razonamiento(banco, datos, opciones = {}) {
  const caso = banco.casos.find((c) => c.id === datos?.caso);
  const { peticion, error } = construirPeticion(caso, datos ?? {});
  if (error) return no(400, error);
  const { mensaje, error: fallo } = await pedirAClaude(peticion, opciones);
  if (fallo) return fallo;
  const r = leerRespuesta(mensaje);
  return r ? { status: 200, cuerpo: { disponible: true, ...r } } : no(502, "respuesta");
}
