// local.mjs: servidor para correr AIthena en una laptop, sin Netlify ni internet para la app.
//
//   node servidor/local.mjs            # http://localhost:8171, solo esta computadora
//   node servidor/local.mjs --red      # también para teléfonos en la misma red Wi-Fi (imprime la dirección)
//
// Sirve web/ y las rutas de Claude (/api/...). Con la variable ANTHROPIC_API_KEY y el paquete
// @anthropic-ai/sdk instalado, Claude responde; sin ellos, las rutas dicen { disponible: false } y la app
// sigue igual. Un teléfono que entra por la red local (http://192.168...) usa la app, pero el navegador no
// la deja instalarse sin internet: eso pide HTTPS o localhost.

import http from "node:http";
import os from "node:os";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { RUTAS } from "./rutas.mjs";
import { verificarClave } from "./api.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(AQUI, "..", "web");
const PUERTO = Number(process.env.PORT) || 8171;
const EN_RED = process.argv.includes("--red");
const MAX_CUERPO = 16 * 1024;

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
};

function enviar(res, status, cuerpo, tipo = "application/json; charset=utf-8") {
  res.writeHead(status, { "content-type": tipo, "cache-control": "no-cache", "x-content-type-options": "nosniff" });
  res.end(typeof cuerpo === "string" || Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo));
}

async function leerCuerpo(req) {
  let total = 0;
  const partes = [];
  for await (const trozo of req) {
    total += trozo.length;
    if (total > MAX_CUERPO) throw new Error("grande");
    partes.push(trozo);
  }
  return JSON.parse(Buffer.concat(partes).toString("utf-8") || "null");
}

async function servirArchivo(res, ruta) {
  const limpia = decodeURIComponent(ruta.split("?")[0]);
  const relativa = limpia === "/" ? "index.html" : limpia.replace(/^\/+/, "");
  const archivo = path.resolve(WEB, relativa);
  if (!archivo.startsWith(WEB + path.sep)) return enviar(res, 403, "prohibido", "text/plain; charset=utf-8");
  try {
    const datos = await readFile(archivo);
    return enviar(res, 200, datos, TIPOS[path.extname(archivo).toLowerCase()] ?? "application/octet-stream");
  } catch {
    return enviar(res, 404, "no existe", "text/plain; charset=utf-8");
  }
}

export function crearServidor({ rutas = RUTAS } = {}) {
  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, "http://local");
      if (pathname.startsWith("/api/")) {
        const ruta = rutas[pathname];
        if (!ruta) return enviar(res, 404, { disponible: false, motivo: "ruta" });
        if (req.method !== "POST") return enviar(res, 405, { disponible: false, motivo: "método" });
        let datos;
        try {
          datos = await leerCuerpo(req);
        } catch {
          return enviar(res, 400, { disponible: false, motivo: "json" });
        }
        const { status, cuerpo } = await ruta(datos);
        return enviar(res, status, cuerpo);
      }
      if (req.method !== "GET" && req.method !== "HEAD") return enviar(res, 405, "método", "text/plain; charset=utf-8");
      return await servirArchivo(res, pathname);
    } catch {
      return enviar(res, 500, { disponible: false, motivo: "interno" });
    }
  });
}

const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const host = EN_RED ? "0.0.0.0" : "127.0.0.1";
  crearServidor().listen(PUERTO, host, () => {
    console.log(`AIthena en http://localhost:${PUERTO}`);
    if (EN_RED) {
      for (const lista of Object.values(os.networkInterfaces())) {
        for (const d of lista ?? []) if (d.family === "IPv4" && !d.internal) console.log(`  en la red local: http://${d.address}:${PUERTO}`);
      }
    }
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log("Claude: sin clave (la app funciona igual; la lectura de textos dice que está apagada)");
      return;
    }
    console.log("Claude: clave presente; preguntando a la API si la acepta...");
    verificarClave().then(({ ok, motivo }) => console.log(ok
      ? "Claude: la API acepta la clave"
      : motivo === "clave_rechazada"
        ? "Claude: LA API RECHAZA LA CLAVE (401/403). La app funciona sin Claude; crea otra clave en platform.claude.com/settings/keys"
        : `Claude: no se pudo comprobar la clave (${motivo}); la app funciona igual`));
  });
}
