// Pruebas del taller de escritura: las comprobaciones distinguen un texto que cumple de uno que no.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TAREAS, revisarTarea } from "./taller.js";

const tarea = (id) => TAREAS.find((t) => t.id === id);

test("combinar: una oración con causa y las tres ideas pasa; tres oraciones sueltas no", () => {
  const t = tarea("combinar-tinaco");
  assert.deepEqual(revisarTarea(t, "Como la bomba es vieja y el agua de la red llega solo en la mañana, el tinaco tarda 3 horas en llenarse."), []);
  const mal = revisarTarea(t, "El tinaco tarda. La bomba es vieja. El agua llega en la mañana.");
  assert.ok(mal.some((f) => f.includes("oraciones")));
  assert.ok(mal.some((f) => f.includes("causa")));
  assert.ok(revisarTarea(t, "Como la bomba es vieja, el tinaco tarda 3 horas en llenarse.").some((f) => f.includes("ideas")));
});

test("oración precisa: pide un número y no deja pasar lo vago", () => {
  const t = tarea("precisa-camion");
  assert.deepEqual(revisarTarea(t, "La ruta 12 llegó 25 minutos tarde, así que perdimos la primera clase."), []);
  const mal = revisarTarea(t, "El camión llegó muy tarde y fue mucho tiempo.");
  assert.ok(mal.some((f) => f.includes("número")));
  assert.ok(mal.some((f) => f.includes("mucho")));
});

test("párrafo: cuenta oraciones, pide datos y detecta la moraleja final", () => {
  const t = tarea("parrafo-camino");
  const bueno = "Mi camino a la secundaria tarda 35 minutos. Salgo de la calle Hidalgo a las 6:40. Tomo la combi de la ruta 4, que cuesta $12. Me bajo frente a la farmacia del mercado. Camino dos cuadras por la avenida Juárez y llego a las 7:15.";
  assert.deepEqual(revisarTarea(t, bueno), []);
  const moraleja = `${bueno} En conclusión, es importante llegar temprano.`;
  assert.ok(revisarTarea(t, moraleja).some((f) => f.includes("moraleja")));
  assert.ok(revisarTarea(t, "Camino a la escuela. Es lejos. Me gusta.").some((f) => f.includes("entre 5 y 8")));
});

test("ningún ejemplo es del mismo tema que su tarea", () => {
  for (const t of TAREAS) assert.match(t.ejemplo.tema, /^otro tema/);
});
