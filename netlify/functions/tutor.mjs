// Función del servidor (Netlify): Tlacuatzin, el tutor de curiosidad (/api/tutor). La lógica es la misma del
// servidor local (servidor/api.mjs y servidor/tutor.mjs); aquí solo van los topes de un sitio público y el
// formato de Netlify.
//
// Dos límites: los usos por alumno y por día (grupo y número de lista, que el teléfono también cuenta) y el
// tope por dirección de crearTopes, que es el que de verdad frena el gasto, porque el grupo y la lista los
// escribe el alumno. Los dos viven en la memoria de cada instancia; el tope de gasto real se fija además en la
// consola de Anthropic. Si no hay clave, se acabó el tope o la API falla, responde { disponible: false } y el
// teléfono ofrece las chispas escritas de antemano.
import { clienteClaude, tutor } from "../../servidor/api.mjs";
import { construirPeticionTutor } from "../../servidor/tutor.mjs";
import { crearTopes } from "../../servidor/calificar.mjs";
import { USOS_POR_DIA, crearLimiteDiario } from "../../web/tlacuache_figuras.js";

const topes = crearTopes({ instancia: 300, porDireccion: 40 });
const limite = crearLimiteDiario({ porDia: Number(process.env.TUTOR_USOS_POR_DIA) || USOS_POR_DIA });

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
  const { error } = construirPeticionTutor(datos ?? {});
  if (error) return no(400, error);
  if (!topes.admitir(context?.ip)) return no(429, "tope");
  // Una función síncrona de Netlify tiene un límite corto: un intento de hasta 9.5 s, sin reintento del SDK,
  // y el segundo intento por el validador solo si el primero tardó menos de 4 s.
  const cliente = await clienteClaude({ timeout: 9_500, maxRetries: 0 });
  const { status, cuerpo } = await tutor(datos, { limite, cliente: cliente ?? undefined, segundoIntentoAntesDe: 4_000 });
  return Response.json(cuerpo, { status });
};

export const config = { path: "/api/tutor" };
