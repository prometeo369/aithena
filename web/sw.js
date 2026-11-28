// sw.js: hace que AIthena funcione sin internet después de abrirla una vez.
//
// - Al instalarse guarda en el teléfono todos los archivos de la app (ESENCIALES).
// - Cada petición va primero a la red con un límite de 3.5 s; si no hay red o tarda, responde con la copia
//   guardada. Lo que llega de la red actualiza la copia, así que la app se pone al día sola cuando hay señal.
// - Las rutas /api/ (Claude) nunca se guardan: sin red, la app las encola y lo dice (ver lector.js).
//
// Al agregar un archivo a web/, agrégalo a ESENCIALES y sube VERSION: una prueba de Node lo exige.

const VERSION = "aithena-2026-11-28-13";
const ESENCIALES = [
  "./",
  "index.html",
  "app.js",
  "motor.js",
  "visual.js",
  "claude.js",
  "modulos.js",
  "retos.js",
  "retos_visual.js",
  "escritura.js",
  "lector.js",
  "modelo.js",
  "diagnostico.js",
  "brujula.js",
  "qr.js",
  "docente.js",
  "sincronizar.js",
  "taller.js",
  "practica.js",
  "practicar.js",
  "explicar.js",
  "cuadros.js",
  "cuadros_aritmetica.js",
  "cuadros_lectura.js",
  "cuadros_algebra.js",
  "cuadros_fracciones.js",
  "historia.js",
  "cerebro.js",
  "generadores_nuevos.js",
  "banco_lectura.js",
  "banco_prepa.js",
  "estilos.css",
  "modulos.css",
  "cerebro.css",
  "tlacuache.js",
  "tlacuache_figuras.js",
  "tlacuache.css",
  "ruta.js",
  "racha.js",
  "ruta.css",
  "banco.json",
  "manifest.webmanifest",
  "icono-192.png",
  "icono-512.png",
];
const LIMITE_RED_MS = 3500;

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ESENCIALES.map((a) => new Request(a, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
  evento.respondWith(redPrimero(evento, req));
});

function claveDe(req) {
  // Toda navegación (con o sin ?caso=...) se guarda y se sirve como index.html.
  if (req.mode === "navigate") return new URL("index.html", self.registration.scope).href;
  const url = new URL(req.url);
  return url.origin + url.pathname;
}

async function redPrimero(evento, req) {
  const cache = await caches.open(VERSION);
  const clave = claveDe(req);
  const red = fetch(req).then((r) => {
    if (r.ok && r.type === "basic") cache.put(clave, r.clone());
    return r;
  });
  evento.waitUntil(red.catch(() => null));
  try {
    return await Promise.race([
      red,
      new Promise((_, no) => setTimeout(() => no(new Error("lenta")), LIMITE_RED_MS)),
    ]);
  } catch {
    const copia = await cache.match(clave);
    if (copia) return copia;
    try {
      return await red;
    } catch {
      return new Response("Sin conexión y sin copia guardada de este archivo.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  }
}
