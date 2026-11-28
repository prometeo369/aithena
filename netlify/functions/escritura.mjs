// Función del servidor (Netlify): Claude lee el texto del alumno como su destinatario (/api/escritura).
// La lógica es la misma del servidor local (servidor/api.mjs y servidor/escritura.mjs); aquí solo van los
// topes de un sitio público y el formato de Netlify.
//
// Si no hay clave, se acabó el tope o la API falla, responde { disponible: false } y la app sigue igual:
// las preguntas sin conexión salen del teléfono y no dependen de esta llamada.
import { clienteClaude, escritura } from "../../servidor/api.mjs";
import { construirPeticionEscritura } from "../../servidor/escritura.mjs";
import { crearTopes } from "../../servidor/calificar.mjs";

// El sitio es público y se entra sin cuenta: un salón sale por una sola dirección, así que el tope por
// dirección es amplio. El tope de gasto real se fija además en la consola de Anthropic.
const topes = crearTopes({ instancia: 400, porDireccion: 80 });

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
  const { error } = construirPeticionEscritura(datos ?? {});
  if (error) return no(400, error);
  if (!topes.admitir(context?.ip)) return no(429, "tope");
  // Una función síncrona de Netlify tiene un límite corto: un intento de hasta 9 s, sin reintento del SDK,
  // y el segundo intento por el validador solo si el primero tardó menos de 4 s.
  const cliente = await clienteClaude({ timeout: 9_000, maxRetries: 0 });
  const { status, cuerpo } = await escritura(datos, { cliente: cliente ?? undefined, segundoIntentoAntesDe: 4_000 });
  return Response.json(cuerpo, { status });
};

export const config = { path: "/api/escritura" };
