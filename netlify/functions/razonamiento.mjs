// Función del servidor (Netlify): Claude lee la explicación libre del alumno y la califica de 0 a 2
// contra la verdad que calculó el código del banco. La lógica es la misma del servidor local
// (servidor/api.mjs); aquí solo van los topes de un sitio público y el formato de Netlify.
//
// Si no hay clave, se acabó el tope o la API falla, responde { disponible: false } y la app sigue
// igual: los puntos, el nivel y el diagnóstico nunca dependen de esta llamada.
import banco from "../../data/banco.json" with { type: "json" };
import { clienteClaude, razonamiento } from "../../servidor/api.mjs";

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
  const ip = context?.ip;
  if (ip) porIp.set(ip, (porIp.get(ip) ?? 0) + 1);
  usadas += 1;
  if (usadas > TOPE_INSTANCIA || (ip && porIp.get(ip) > TOPE_POR_IP)) return no(429, "tope");
  // Una función síncrona de Netlify tiene unos 10 s: sin reintentos y con 9 s de límite.
  const cliente = await clienteClaude({ timeout: 9_000, maxRetries: 0 });
  const { status, cuerpo } = await razonamiento(banco, datos, { cliente: cliente ?? undefined });
  return Response.json(cuerpo, { status });
};

export const config = { path: "/api/razonamiento" };
