// Función del servidor (Netlify): Claude lee la explicación libre del alumno y la califica de 0 a 2
// contra la verdad que calculó el código del banco. La lógica es la misma del servidor local
// (servidor/api.mjs); aquí solo van los topes de un sitio público y el formato de Netlify.
//
// Si no hay clave, se acabó el tope o la API falla, responde { disponible: false } y la app sigue
// igual: los puntos, el nivel y el diagnóstico nunca dependen de esta llamada.
import banco from "../../data/banco.json" with { type: "json" };
import { clienteClaude, razonamiento } from "../../servidor/api.mjs";
import { construirPeticion, crearTopes } from "../../servidor/calificar.mjs";

// Topes: el sitio es público y se entra sin cuenta. Un salón de 45 alumnos sale por una sola
// dirección, así que el tope por dirección es amplio; el tope de gasto real se fija además en la
// consola de Anthropic. Solo cuentan las peticiones válidas y admitidas (ver crearTopes).
const topes = crearTopes({ instancia: 1000, porDireccion: 200 });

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
  // Una petición mal armada se rechaza antes de contar: no gasta el tope de nadie.
  const { error } = construirPeticion(banco.casos.find((c) => c.id === datos?.caso), datos ?? {});
  if (error) return no(400, error);
  if (!topes.admitir(context?.ip)) return no(429, "tope");
  // Una función síncrona de Netlify tiene unos 10 s: sin reintentos y con 9 s de límite.
  const cliente = await clienteClaude({ timeout: 9_000, maxRetries: 0 });
  const { status, cuerpo } = await razonamiento(banco, datos, { cliente: cliente ?? undefined });
  return Response.json(cuerpo, { status });
};

export const config = { path: "/api/razonamiento" };
