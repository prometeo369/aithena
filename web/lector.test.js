// La cola del lector: una sola pasada a la vez, y lo que se encola mientras tanto no se pierde.
import { test } from "node:test";
import assert from "node:assert/strict";

const almacen = new Map();
globalThis.localStorage = {
  getItem: (k) => (almacen.has(k) ? almacen.get(k) : null),
  setItem: (k, v) => almacen.set(k, String(v)),
  removeItem: (k) => almacen.delete(k),
};

const TEXTO = "Con goteo usaríamos 560,000 metros cúbicos, pero el permiso es de 530,000. Por eso no conviene votar a favor.";
const RESPUESTA = {
  disponible: true, dimension: "proposito", cita_del_alumno: "Por eso no conviene votar a favor.",
  pregunta: "¿Qué tendría que pasar para que sí conviniera?", tarea_de_revision: "Revisa tu última oración: ¿qué condición le falta?",
  fortaleza: { cita: "Con goteo usaríamos 560,000 metros cúbicos", por_que: "Das la cifra con la que se decide." },
};

const { procesarCola, respuestaGuardada } = await import("./lector.js");

test("dos llamadas a la vez mandan cada texto una sola vez", async () => {
  almacen.clear();
  localStorage.setItem("aithena:cola-lector", JSON.stringify([{ id: "agua-1", datos: { reto: "agua", semilla: 1, texto: TEXTO }, datosVerificados: [], desde: 1 }]));
  let llamadas = 0;
  globalThis.fetch = async () => {
    llamadas += 1;
    await new Promise((r) => setTimeout(r, 30));
    return { ok: true, status: 200, json: async () => RESPUESTA };
  };
  const [a, b] = await Promise.all([procesarCola(), procesarCola()]);
  assert.equal(llamadas, 1);
  assert.equal(a, 1);
  assert.equal(b, 1);
  assert.ok(respuestaGuardada("agua-1"));
  assert.deepEqual(JSON.parse(localStorage.getItem("aithena:cola-lector")), []);
});

test("un texto encolado mientras se manda la cola se queda en la cola", async () => {
  almacen.clear();
  localStorage.setItem("aithena:cola-lector", JSON.stringify([{ id: "agua-2", datos: { reto: "agua", semilla: 2, texto: TEXTO }, datosVerificados: [], desde: 2 }]));
  globalThis.fetch = async () => {
    // Mientras viaja la petición, el alumno entrega otro texto sin red.
    const cola = JSON.parse(localStorage.getItem("aithena:cola-lector"));
    cola.push({ id: "marea-3", datos: { reto: "marea", semilla: 3, texto: TEXTO }, datosVerificados: [], desde: 3 });
    localStorage.setItem("aithena:cola-lector", JSON.stringify(cola));
    return { ok: true, status: 200, json: async () => RESPUESTA };
  };
  await procesarCola();
  const queda = JSON.parse(localStorage.getItem("aithena:cola-lector"));
  assert.deepEqual(queda.map((x) => x.id), ["marea-3"]);
});
