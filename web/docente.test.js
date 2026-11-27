// Pruebas del puente alumno-docente: el resumen viaja completo en la dirección y el tablero propone grupos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gruposDeTrabajo, leerResumen, urlParaDocente } from "./docente.js";
import { codificar } from "./qr.js";

const ALUMNO = { v: 1, g: "2B", l: "12", t: 29000000, d: { e: ["M5", "M7"], h: 1, c: 0 }, r: [["agua", 1, 2, 2, 1, 2, 2]], a: [10, 7, 2, 1] };

test("el resumen va y viene por la dirección, con acentos en el grupo", () => {
  const url = urlParaDocente({ ...ALUMNO, g: "3.° Á" }, "https://ejemplo.mx/");
  assert.match(url, /^https:\/\/ejemplo\.mx\/#docente=[A-Za-z0-9_-]+$/);
  assert.deepEqual(leerResumen(url), { ...ALUMNO, g: "3.° Á" });
  assert.equal(leerResumen("https://ejemplo.mx/#otra=cosa"), null);
  assert.equal(leerResumen("https://ejemplo.mx/#docente=no-es-json"), null);
});

test("la dirección de un alumno con tres retos y diagnóstico cabe en un QR de versión 15 o menos", () => {
  // Con todo lo que puede llevar: tres retos, casos, prácticas y dos alertas de la comprobación.
  const lleno = { ...ALUMNO, g: "SECUNDARIA14", l: "45", p: 38, x: [["M15", "M13"], ["M16", "M11"]], r: [["agua", 1, 2, 2, 1, 2, 2], ["zapatos", 0, 2, 3, 1, 1, 2], ["marea", 1, 3, 3, 0, 2, 2]] };
  const m = codificar(urlParaDocente(lleno, "https://aithena-mx.netlify.app/"), { ecl: "M" });
  assert.ok(m.version <= 15, `versión ${m.version}`);
});

test("el tablero junta alumnos por el tema por donde empiezan, sin ordenarlos por puntaje", () => {
  const alumnos = [
    ALUMNO,
    { ...ALUMNO, l: "3", d: { e: ["M5"], h: 0, c: 0 } },
    { ...ALUMNO, l: "7", d: { e: ["M12"], h: 0, c: 0 }, a: [3, 3, 0, 0] },
    { ...ALUMNO, l: "9", d: null, r: [] },
  ];
  const g = gruposDeTrabajo(alumnos);
  const m5 = g.temas.find((t) => t.nodo === "M5");
  assert.deepEqual(m5.quienes, ["2B · lista 12", "2B · lista 3"]);
  assert.deepEqual(g.lectura, ["2B · lista 12"]);
  assert.deepEqual(g.sinDiagnostico, ["2B · lista 9"]);
  // «Le creen a la IA» pide al menos 4 casos y 2 errores aceptados.
  assert.ok(g.aceptan.includes("2B · lista 12") && !g.aceptan.includes("2B · lista 7"));
  assert.equal(g.retos[0].n, 3);
});

test("el grupo de ejemplo sale del diagnóstico real, va marcado y forma grupos de trabajo", async () => {
  const { grupoDeEjemplo } = await import("./docente.js");
  const g = grupoDeEjemplo(Date.UTC(2026, 10, 28));
  assert.equal(g.length, 8);
  for (const a of g) {
    assert.equal(a.ej, 1);
    assert.equal(a.g, "EJEMPLO");
    assert.ok(a.d.e.length >= 1);
    assert.deepEqual(leerResumen(urlParaDocente(a, "https://ejemplo.mx/")), a);
  }
  const t = gruposDeTrabajo(g);
  assert.ok(t.temas.length >= 2, `temas: ${t.temas.length}`);
  assert.equal(t.sinDiagnostico.length, 0);
});

test("una práctica con comprobación fallida llega al tablero como «repasar la base»", () => {
  const conAlerta = { ...ALUMNO, l: "7", x: [["M8", "M6"]] };
  const t = gruposDeTrabajo([ALUMNO, conAlerta]);
  assert.equal(t.repasar.length, 1);
  assert.equal(t.repasar[0].base, "Equivalencia y comparación de fracciones");
  assert.equal(t.repasar[0].tema, "Suma y resta de fracciones");
  assert.deepEqual(leerResumen(urlParaDocente(conAlerta, "https://ejemplo.mx/")), conAlerta);
});
