// Pruebas del lector sin conexión: preguntas, nunca reescritura.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analizar, cambioEntreBorradores, fragmentoCon, numerosDe, oraciones, preguntasDelLector, validarTutor } from "./escritura.js";

test("lee números como los escribe un alumno", () => {
  assert.deepEqual(numerosDe("Usarían 540,000 m³ y el tope es 500 000; caben 55 ha."), [540000, 500000, 55]);
  assert.deepEqual(numerosDe("Pierde −$4,350 y la probabilidad es 9/28, o 32.1 %."), [-4350, 9 / 28, 32.1]);
});

test("no corta oraciones en decimales ni en «3.° A»", () => {
  assert.equal(oraciones("El 3.° A ganó. Cuesta 0.45 pesos. ¿Y luego?").length, 3);
});

test("un texto genérico de chatbot recibe preguntas de lector, no una corrección", () => {
  const t = "En conclusión, cabe destacar que es fundamental cuidar el agua. Hoy en día es de suma importancia fomentar el ahorro.";
  const a = analizar(t, { numerosClave: [{ valor: 540000, nombre: "el agua que usarían 60 hectáreas" }] });
  assert.ok(a.genericas.includes("en conclusion") || a.genericas.includes("en conclusión"));
  const p = preguntasDelLector(t, a, { nivel: 3 });
  assert.ok(p.length >= 1 && p.length <= 2);
  assert.ok(p.every((x) => /\?$/.test(x.pregunta)));
  assert.equal(p[0].dimension, "proposito"); // corto: primero el propósito
});

test("un texto con sus números, razón y concesión pasa limpio en evidencia", () => {
  const t = "Con goteo, 60 hectáreas usarían 540,000 m³ y el pozo solo permite 500,000 m³ al año. "
    + "Aunque el goteo ahorra agua por hectárea, ampliar tanto nos dejaría sin permiso. "
    + "Por eso propongo sembrar 55 hectáreas, que usan 495,000 m³ y sí caben.";
  const a = analizar(t, { numerosClave: [{ valor: 540000, nombre: "el agua de 60 ha" }, { valor: 55, nombre: "el máximo de hectáreas" }] });
  assert.equal(a.numerosFaltantes.length, 0);
  assert.ok(a.conectores.contraste >= 1 && a.conectores.consecuencia >= 1);
  const p = preguntasDelLector(t, a, { nivel: 3, pideContraargumento: true });
  assert.ok(!p.some((x) => x.dimension === "evidencia"), JSON.stringify(p));
});

test("cita literal de lo vago y la frase hueca", () => {
  const t = "Mucha gente usa el agua para cosas y es fundamental que no se acabe.";
  assert.equal(fragmentoCon(t, "cosas").includes("cosas"), true);
  const p = preguntasDelLector(t, analizar(t), { nivel: 2 });
  assert.ok(p.some((x) => x.dimension === "precision" && t.includes(x.cita)));
});

test("copiar la pantalla se nota", () => {
  const fuente = "La tesorera recordó que el permiso del pozo topa la extracción en 500,000 metros cúbicos al año.";
  const a = analizar("la tesorera recordó que el permiso del pozo topa la extracción en 500,000 metros cúbicos al año", { fuentes: [fuente] });
  assert.ok(a.copiado > 0.9);
});

test("el cambio entre borradores mide cuánto se reescribió", () => {
  assert.equal(cambioEntreBorradores("hola mundo", "hola mundo"), 0);
  assert.ok(cambioEntreBorradores("el agua alcanza", "con 540,000 m³ el agua no alcanza para 60 hectáreas") > 0.5);
});

test("el validador del tutor rechaza citas inventadas, falta de pregunta y reescrituras", () => {
  const alumno = "El ejido debe sembrar más porque el goteo ahorra agua.";
  const bien = { dimension: "evidencia", cita_del_alumno: "el goteo ahorra agua", pregunta: "¿Cuánta agua usarían las 60 hectáreas con goteo?", tarea_de_revision: "Agrega la cuenta del agua total y compárala con el permiso del pozo." };
  assert.deepEqual(validarTutor(bien, alumno), { ok: true });
  assert.equal(validarTutor({ ...bien, cita_del_alumno: "el riego ahorra" }, alumno).motivo, "cita_no_literal");
  assert.equal(validarTutor({ ...bien, pregunta: "Piensa en el agua." }, alumno).motivo, "sin_pregunta");
  const reescribe = { ...bien, tarea_de_revision: "Por ejemplo: «Con 60 hectáreas el ejido usaría 540,000 metros cúbicos y rebasaría el permiso del pozo»." };
  assert.equal(validarTutor(reescribe, alumno).motivo, "reescribe");
  assert.equal(validarTutor({ ...bien, dimension: "estilo" }, alumno).motivo, "dimension");
  assert.equal(validarTutor(null, alumno).motivo, "sin_json");
});
