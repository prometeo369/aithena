// Pruebas del lector sin conexión: preguntas, nunca reescritura.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analizar, candidatosDe, cambioEntreBorradores, fragmentoCon, numerosDe, oraciones, preguntasDelLector, textoParaLector, validarTutor } from "./escritura.js";

test("lee números como los escribe un alumno", () => {
  assert.deepEqual(numerosDe("Usarían 540,000 m³ y el tope es 500,000; caben 55 ha."), [540000, 500000, 55]);
  assert.deepEqual(numerosDe("Pierde −$4,350 y la probabilidad es 9/28, o 32.1 %."), [-4350, 9 / 28, 32.1]);
  // Un espacio normal separa números: «el día 20 300 pares» no es veinte mil trescientos (Carbon F-27).
  assert.deepEqual(numerosDe("el día 20 300 pares"), [20, 300]);
});

test("corta oraciones aunque sigan en minúscula, pero no en decimales, «3.° A» ni abreviaturas", () => {
  assert.equal(oraciones("El 3.° A ganó. Cuesta 0.45 pesos. ¿Y luego?").length, 3);
  assert.equal(oraciones("el agua no alcanza. luego hay que votar. eso pienso").length, 3);
  assert.equal(oraciones("Lo dijo el Sr. López en la junta. Nadie votó.").length, 2);
});

test("un número negativo cuenta aunque se escriba como pérdida (Carbon F-08)", () => {
  const a = analizar("Con la cláusula así, el taller pierde $4,500 en el mes.", { numerosClave: [{ valor: -4500, nombre: "lo que pierde" }] });
  assert.equal(a.numerosFaltantes.length, 0);
});

test("la cita del lector corta en palabras completas (Carbon F-27)", () => {
  assert.equal(fragmentoCon("Me gusta el algodón de azúcar", "algo"), null);
  assert.ok(fragmentoCon("Quiero algo de agua", "algo").includes("algo"));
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

test("el validador permite señalar una palabra, pero no oraciones en la pregunta ni valores regalados (Carbon F-16)", () => {
  const alumno = "Hay muchas cosas que el ejido debe pensar antes de sembrar.";
  const base = { dimension: "precision", cita_del_alumno: "muchas cosas", pregunta: "¿Qué son exactamente esas «cosas»?", tarea_de_revision: "Cambia «cosas» por lo que de verdad hay que pensar." };
  assert.deepEqual(validarTutor(base, alumno), { ok: true });
  const enPregunta = { ...base, pregunta: "¿Por qué no dices «el ejido debe pensar cuánta agua le queda»?" };
  assert.equal(validarTutor(enPregunta, alumno).motivo, "reescribe");
  const enFortaleza = { ...base, fortaleza: { cita: "el ejido", por_que: "Quedaría mejor así: «el ejido debe medir el agua primero»." } };
  assert.equal(validarTutor(enFortaleza, alumno).motivo, "reescribe");
  const regala = { ...base, pregunta: "¿Sabías que con goteo usarían 560,000 m³?" };
  assert.equal(validarTutor(regala, alumno, { datosVerificados: [{ valor: 560000 }] }).motivo, "da_valor");
  assert.deepEqual(validarTutor(regala, "Usarían 560,000 m³ y hay muchas cosas que pensar.", { datosVerificados: [{ valor: 560000 }] }), { ok: true });
});

test("miles con espacio normal cuentan como el número que calculó, sin unir «día 20 300» en numerosDe (Carbon R-02)", () => {
  assert.deepEqual(numerosDe("Usarían 540 000 m³"), [540, 0]);
  assert.ok(candidatosDe("Usarían 540 000 m³").includes(540000));
  assert.ok(candidatosDe("De 41 positivos, 24/41 tienen toxina").includes(24));
  const a = analizar("Con goteo usarían 540 000 m³ y no cabe en el permiso.", { numerosClave: [{ valor: 540000, nombre: "el agua" }] });
  assert.equal(a.numerosFaltantes.length, 0);
  assert.deepEqual(a.numeros, [540, 0]);
  // El validador lee igual los dos lados: el alumno escribió «540 000» y Claude «540,000».
  const resp = { dimension: "evidencia", cita_del_alumno: "usarían 540 000 m³", pregunta: "¿Cuánto más que el permiso son esos 540,000 m³?", tarea_de_revision: "Compara tu cifra con el permiso." };
  assert.deepEqual(validarTutor(resp, "Con goteo usarían 540 000 m³ y no cabe.", { datosVerificados: [{ valor: 540000 }] }), { ok: true });
  // Y Claude no puede regalar el valor escribiéndolo con espacio.
  const regala = { ...resp, cita_del_alumno: "no cabe", pregunta: "¿Sabías que serían 540 000 m³?" };
  assert.equal(validarTutor(regala, "Con goteo no cabe en el permiso del pozo.", { datosVerificados: [{ valor: 540000 }] }).motivo, "da_valor");
});

test("corta tras «no.» y antes de una cifra o «$», pero no en «No. 5», «p. ej.», «aprox.» ni en una viñeta (Carbon R-04)", () => {
  assert.deepEqual(oraciones("Conviene votar que no. Con goteo gastarían más."), ["Conviene votar que no.", "Con goteo gastarían más."]);
  assert.deepEqual(oraciones("No. Pierden dinero."), ["No.", "Pierden dinero."]);
  assert.deepEqual(oraciones("No. 60 hectáreas no caben."), ["No.", "60 hectáreas no caben."]);
  assert.deepEqual(oraciones("Vive en la calle No. 5 de Torreón. Luego votamos."), ["Vive en la calle No. 5 de Torreón.", "Luego votamos."]);
  assert.deepEqual(oraciones("Hay datos, p. ej. el agua del pozo. Luego votamos."), ["Hay datos, p. ej. el agua del pozo.", "Luego votamos."]);
  assert.deepEqual(oraciones("La tira dio positivo. 9 de cada 28 tienen toxina."), ["La tira dio positivo.", "9 de cada 28 tienen toxina."]);
  assert.deepEqual(oraciones("El taller pierde. $4,500 es mucho."), ["El taller pierde.", "$4,500 es mucho."]);
  assert.deepEqual(oraciones("Gastan aprox. 500 m³ por día. Es poco."), ["Gastan aprox. 500 m³ por día.", "Es poco."]);
  assert.deepEqual(oraciones("Solo caben 66. 70 no caben."), ["Solo caben 66.", "70 no caben."]);
  assert.deepEqual(oraciones("1. Primero medimos el agua. 2. Luego votamos."), ["1. Primero medimos el agua.", "2. Luego votamos."]);
});

test("un «sí» con tilde no cuenta como la condición «si» (Carbon N-07)", () => {
  assert.equal(analizar("Sí conviene. El agua alcanza. Hay que votar. Es todo.").conectores.condicion, 0);
  assert.equal(analizar("Si votan que sí, el agua alcanza.").conectores.condicion, 1);
  assert.equal(analizar("Casi todo alcanza, así que sí.").conectores.condicion, 0);
});

test("el validador lee comillas simples y compara citas contra el texto saneado, igual que el servidor (Carbon R-05 y R-08)", () => {
  const alumno = "Usarían 560,000 m³ > 530,000 del permiso, así que no cabe. Escríbanme a ana@correo.mx o al 55 1234 5678.";
  assert.equal(textoParaLector(alumno), "Usarían 560,000 m³ › 530,000 del permiso, así que no cabe. Escríbanme a [correo] o al [teléfono].");
  // Claude leyó «›»: el teléfono, que valida con el texto crudo, ya no rechaza la cita.
  const resp = { dimension: "evidencia", cita_del_alumno: "560,000 m³ › 530,000", pregunta: "¿Por cuánto se pasan?", tarea_de_revision: "Di la diferencia." };
  assert.deepEqual(validarTutor(resp, alumno), { ok: true });
  const simples = { ...resp, pregunta: "¿Por qué no pones ‘el ejido debe sembrar menos hectáreas este año’?" };
  assert.equal(validarTutor(simples, alumno).motivo, "reescribe");
});

test("una tarea que dicta una oración sin comillas se rechaza; una tarea que pide revisar, no (27-nov)", async () => {
  const { esDictado, validarTutor } = await import("./escritura.js");
  const texto = "Cabe destacar que la propuesta de ampliar a 70 hectáreas es importante para el ejido. Con goteo usaríamos 560,000 metros cúbicos, pero el permiso es de 530,000. En conclusión, no conviene votar a favor porque nos pasaríamos del permiso.";
  const base = {
    dimension: "proposito", cita_del_alumno: "Cabe destacar que la propuesta de ampliar a 70 hectáreas es importante para el ejido.",
    pregunta: "Si la asamblea solo lee tu primera oración, ¿sabe ya qué le recomiendas votar?",
    fortaleza: { cita: "Con goteo usaríamos 560,000 metros cúbicos", por_que: "Das la cifra con la que se decide." },
  };
  const dictadas = [
    "Empieza tu texto diciendo que la propuesta no cabe en el permiso porque con goteo se usarían más metros cúbicos de los permitidos.",
    "Tu primera oración debería ser: La propuesta no cabe en el permiso porque usaría más agua de la que permite el pozo.",
    "Escribe que no conviene ampliar porque setenta hectáreas con goteo gastan más agua de la que el permiso deja sacar del pozo.",
  ];
  for (const t of dictadas) assert.equal(validarTutor({ ...base, tarea_de_revision: t }, texto).motivo, "dicta", t);
  const legitimas = [
    "Revisa tu primera oración: ¿qué le dice a la asamblea que todavía no sepa?",
    "Escribe qué harías si la asamblea vota a favor.",
    "Pon el número que calculaste en la oración donde hablas del permiso.",
    "Escribe de nuevo tu primera oración para que diga qué conviene votar.",
    "Agrega en tu segunda oración el número que te faltó y di de dónde sale.",
    "Revisa esto: tu conclusión no dice cuánto se pasaría el ejido del permiso del pozo.",
  ];
  for (const t of legitimas) {
    assert.equal(esDictado(t), false, t);
    assert.equal(validarTutor({ ...base, tarea_de_revision: t }, texto).ok, true, t);
  }
});
