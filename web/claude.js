// claude.js: pide al servidor que Claude lea la explicación del alumno. Si no hay servidor, clave o
// red, devuelve null en silencio y la app sigue igual: la calificación de Claude nunca cambia
// puntos, nivel ni diagnóstico (ver servidor/calificar.mjs).

export const RUTA = "/api/razonamiento";

export const NOMBRE_PUNTAJE = {
  0: "Todavía no es una prueba",
  1: "Vas en la dirección correcta, falta la prueba",
  2: "Es una prueba",
};

export async function calificarConClaude({ caso, veredicto, linea, explicacion }, { timeoutMs = 12000, ruta = RUTA } = {}) {
  const texto = String(explicacion ?? "").trim();
  if (!texto) return null;
  const ctl = new AbortController();
  const reloj = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(ruta, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caso: caso.id, veredicto, linea, explicacion: texto }),
      signal: ctl.signal,
    });
    if (!r.ok) return null;
    const d = await r.json();
    return d?.disponible && [0, 1, 2].includes(d.puntaje) ? { puntaje: d.puntaje, motivo: String(d.motivo ?? "") } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}
