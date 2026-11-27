// rutas.mjs: la tabla de rutas /api/ del servidor local. Cada ruta recibe los datos del alumno ya leídos
// como JSON y devuelve { status, cuerpo }.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escritura, razonamiento } from "./api.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const banco = JSON.parse(readFileSync(path.resolve(AQUI, "..", "data", "banco.json"), "utf-8"));

export const RUTAS = {
  "/api/razonamiento": (datos) => razonamiento(banco, datos),
  "/api/escritura": (datos) => escritura(datos),
};
