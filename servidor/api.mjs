// api.mjs: las rutas que llaman a Claude, compartidas por el servidor local (servidor/local.mjs) y la
// función de Netlify. La clave vive solo en la variable de entorno ANTHROPIC_API_KEY del servidor; el
// navegador nunca la ve y no está en el repositorio.
//
// Si no hay clave, ni paquete, ni red, cada ruta responde { disponible: false, motivo } y la app sigue
// igual: los puntos, el nivel y el diagnóstico nunca dependen de Claude.

import { construirPeticion, leerRespuesta } from "./calificar.mjs";

let promesaCliente = null;

/** El cliente oficial de Anthropic, o null si falta la clave o el paquete @anthropic-ai/sdk. */
// 18 s por intento y un reintento del SDK: el peor caso (36 s) cabe en los 45 s que espera el teléfono.
export async function clienteClaude({ timeout = 18_000, maxRetries = 1 } = {}) {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  promesaCliente ??= import("@anthropic-ai/sdk")
    .then(({ default: Anthropic }) => ({ Anthropic, client: new Anthropic({ timeout, maxRetries }) }))
    .catch(() => null);
  return promesaCliente;
}

const no = (status, motivo) => ({ status, cuerpo: { disponible: false, motivo } });

/**
 * Traduce un error del SDK a una respuesta sin detalles internos. Una clave que la API rechaza (401 o 403)
 * es «clave_rechazada»: para el alumno es lo mismo que no tener clave (la app dice que la lectura está
 * apagada, no que «esta vez no llegó»), y quien corre el servidor lo ve al arrancar (verificarClave).
 */
export function respuestaDeError(e, Anthropic) {
  if (Anthropic && (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)) return no(503, "clave_rechazada");
  if (Anthropic && e instanceof Anthropic.RateLimitError) return no(429, "limite_api");
  if (Anthropic && e instanceof Anthropic.APIConnectionError) return no(502, "red");
  if (Anthropic && e instanceof Anthropic.APIError) return no(502, `api_${e.status ?? "?"}`);
  return no(500, "interno");
}

/**
 * ¿La API acepta la clave? Lista un modelo (no cuesta tokens). Devuelve { ok: true } o { ok: false, motivo }
 * con el mismo motivo que verían las rutas. Lo usa el servidor local al arrancar, para que una clave vencida
 * se sepa antes de la demo y no en el escenario (27-nov: la primera prueba real dio 401 en 15 de 15 llamadas).
 */
export async function verificarClave({ cliente } = {}) {
  // El cliente es el mismo de las rutas (clienteClaude lo guarda): pedirlo con otro timeout dejaba ese timeout
  // a todas las llamadas que siguen. El límite corto va solo en esta petición (opciones por petición del SDK).
  const c = cliente ?? await clienteClaude();
  if (!c) return { ok: false, motivo: process.env.ANTHROPIC_API_KEY ? "sin_paquete" : "sin_clave" };
  try {
    await c.client.models.list({ limit: 1 }, { timeout: 8_000, maxRetries: 0 });
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: respuestaDeError(e, c.Anthropic).cuerpo.motivo };
  }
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
  const t0 = Date.now();
  for (let intento = 0; intento < 2; intento++) {
    // El teléfono espera 45 s (web/lector.js): con una red lenta, el segundo intento solo va si el primero
    // tardó menos de 12 s (28-nov: una llamada tardó 17.6 s con la red del evento).
    if (intento > 0 && Date.now() - t0 > (opciones.segundoIntentoAntesDe ?? 12_000)) break;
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

/**
 * POST /api/tutor: Tlacuatzin, el tutor de curiosidad. Explica una idea un paso más allá de la ruta del
 * alumno, con una figura acotada que dibuja el teléfono. `limite` (crearLimiteDiario) cuenta los usos del día
 * por alumno (grupo y número de lista); un uso que falla se devuelve. Si la respuesta no pasa el validador
 * (figura inválida, sin pregunta, con enlaces), se pide una vez más si el primer intento fue rápido.
 */
export async function tutor(datos, { limite, ...opciones } = {}) {
  const { construirPeticionTutor, leerRespuestaTutor } = await import("./tutor.mjs");
  const { claveAlumno } = await import("../web/tlacuache_figuras.js");
  const { peticion, temas, error } = construirPeticionTutor(datos ?? {});
  if (error) return no(400, error);
  // Sin código de grupo y número de lista no hay a quién contarle los usos: un solo cubo «sin grupo» dejaba
  // a todo el sitio público con 3 usos al día. Sin clave cuentan el teléfono y, en Netlify, el tope por dirección.
  const clave = claveAlumno(datos?.grupo, datos?.lista);
  const lim = clave && limite ? limite : null;
  if (lim && !lim.admitir(clave)) return no(429, "limite_diario");
  let ultimo = "respuesta";
  let sinFigura = null;
  const t0 = Date.now();
  const uso = (m) => (m.usage ? { entrada: m.usage.input_tokens, salida: m.usage.output_tokens } : null);
  const ok = (respuesta, m) => ({ status: 200, cuerpo: { disponible: true, ...respuesta, restantes: lim ? lim.restantes(clave) : null, uso: uso(m) } });
  for (let intento = 0; intento < 2; intento++) {
    if (intento > 0 && Date.now() - t0 > (opciones.segundoIntentoAntesDe ?? 12_000)) break;
    const { mensaje, error: fallo } = await pedirAClaude(peticion, opciones);
    if (fallo) {
      lim?.devolver(clave);
      return fallo;
    }
    const r = leerRespuestaTutor(mensaje, temas);
    if (r?.respuesta) return ok(r.respuesta, mensaje);
    if (r?.sinFigura) sinFigura = { respuesta: r.sinFigura, mensaje };
    ultimo = r?.rechazo ? `validacion_${r.rechazo}` : "respuesta";
  }
  // Si lo único que falló fue la figura, la explicación se entrega sin dibujo antes que nada.
  if (sinFigura) return ok(sinFigura.respuesta, sinFigura.mensaje);
  lim?.devolver(clave);
  return no(502, ultimo);
}
