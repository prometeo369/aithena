// rutas.mjs: la tabla de rutas /api/ del servidor local. Cada ruta recibe los datos del alumno ya leídos
// como JSON y devuelve { status, cuerpo }.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { escritura, razonamiento, tutor } from "./api.mjs";
import { USOS_POR_DIA, crearLimiteDiario } from "../web/tlacuache_figuras.js";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const banco = JSON.parse(readFileSync(path.resolve(AQUI, "..", "data", "banco.json"), "utf-8"));
// Usos del tutor por alumno y por día; TUTOR_USOS_POR_DIA lo cambia sin tocar el código (por ejemplo, para una demo).
const limiteTutor = crearLimiteDiario({ porDia: Number(process.env.TUTOR_USOS_POR_DIA) || USOS_POR_DIA });

export const RUTAS = {
  "/api/razonamiento": (datos) => razonamiento(banco, datos),
  "/api/escritura": (datos) => escritura(datos),
  "/api/tutor": (datos) => tutor(datos, { limite: limiteTutor }),
};
