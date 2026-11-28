// Función del servidor (Netlify): el avance del grupo por internet (/api/progreso). La lógica está en
// servidor/progreso.mjs; aquí van el tope de un sitio público y el formato de Netlify.
//
// Llama al relevo de Foundathyon con PROGRESO_URL y PROGRESO_CLAVE (variables secretas del sitio). Si faltan o el
// relevo no responde, contesta { disponible: false } y la app sigue igual: el QR del alumno sigue funcionando.
import { progreso } from "../../servidor/progreso.mjs";
import { crearTopes } from "../../servidor/calificar.mjs";

// Un salón sale por una sola dirección: 40 alumnos que mandan su avance varias veces y un docente que lee.
const topes = crearTopes({ instancia: 3000, porDireccion: 400 });

export default async (req, context) => {
  if (req.method !== "POST") return Response.json({ disponible: false, motivo: "método" }, { status: 405 });
  let datos;
  try {
    datos = await req.json();
  } catch {
    return Response.json({ disponible: false, motivo: "json" }, { status: 400 });
  }
  if (!topes.admitir(context?.ip)) return Response.json({ disponible: false, motivo: "tope" }, { status: 429 });
  const { status, cuerpo } = await progreso(datos ?? {});
  return Response.json(cuerpo, { status, headers: { "cache-control": "no-store" } });
};

export const config = { path: "/api/progreso" };
