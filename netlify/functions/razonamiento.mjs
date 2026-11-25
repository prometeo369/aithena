// Función del servidor (Netlify): Claude lee la explicación libre del alumno y la califica de 0 a 2
// contra la verdad que calculó el código del banco. La clave de la API vive solo en la variable de
// entorno ANTHROPIC_API_KEY del servidor; el navegador nunca la ve y no está en el repositorio.
//
// Si no hay clave, se acabó el tope o la API falla, responde { disponible: false } y la app sigue
// igual: los puntos, el nivel y el diagnóstico nunca dependen de esta llamada.
import Anthropic from "@anthropic-ai/sdk";
import banco from "../../data/banco.json" with { type: "json" };
import { construirPeticion, leerRespuesta } from "../../servidor/calificar.mjs";

// Topes: el sitio es público y se entra sin cuenta. Un salón de 45 alumnos sale por una sola
// dirección, así que el tope por dirección es amplio; el tope de gasto real se fija además en la
// consola de Anthropic. Solo cuentan las peticiones válidas.
const TOPE_INSTANCIA = 1000;
const TOPE_POR_IP = 200;
let usadas = 0;
const porIp = new Map();

const no = (status, motivo) => Response.json({ disponible: false, motivo }, { status });

export default async (req, context) => {
  if (req.method !== "POST") return no(405, "método");
  if (!process.env.ANTHROPIC_API_KEY) return no(503, "sin_clave");
  let datos;
  try {
    datos = await req.json();
  } catch {
    return no(400, "json");
  }
  const caso = banco.casos.find((c) => c.id === datos?.caso);
  const { peticion, error } = construirPeticion(caso, datos);
  if (error) return no(400, error);
  const ip = context?.ip;
  if (ip) porIp.set(ip, (porIp.get(ip) ?? 0) + 1);
  usadas += 1;
  if (usadas > TOPE_INSTANCIA || (ip && porIp.get(ip) > TOPE_POR_IP)) return no(429, "tope");
  // Una función síncrona de Netlify tiene unos 10 s: sin reintentos y con 9 s de límite.
  const client = new Anthropic({ timeout: 9_000, maxRetries: 0 });
  try {
    // Si un clasificador de seguridad rechaza la petición, el servidor la reintenta en otro modelo.
    const mensaje = await client.beta.messages.create({
      ...peticion,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    const r = leerRespuesta(mensaje);
    return r ? Response.json({ disponible: true, ...r }) : no(502, "respuesta");
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return no(429, "limite_api");
    if (e instanceof Anthropic.APIConnectionError) return no(502, "red");
    if (e instanceof Anthropic.APIError) return no(502, `api_${e.status ?? "?"}`);
    return no(500, "interno");
  }
};

export const config = { path: "/api/razonamiento" };
