// Pruebas de los retos integradores: la verdad de cada línea sale de las cuentas, en 600 semillas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RETOS, comprobarCuenta, comprobarLectura, comprobarVeredicto, crearReto, leerValor, miles } from "./retos.js";
import { numerosDe } from "./escritura.js";

const SEMILLAS = Array.from({ length: 600 }, (_, i) => i * 7919 + 13);

test("cada reto se crea en todas las semillas, con cuatro líneas, cuatro oraciones y sin valores rotos", () => {
  for (const { id } of RETOS) {
    for (const s of SEMILLAS) {
      const r = crearReto(id, s);
      assert.equal(r.lineas.length, 4);
      assert.equal(r.texto.length, 4);
      assert.equal(r.verdad.length, 4);
      const todo = JSON.stringify(r);
      for (const malo of ["NaN", "undefined", "Infinity"]) assert.ok(!todo.includes(malo), `${id} ${s}: ${malo}`);
    }
  }
});

test("más o menos la mitad de los retos traen error, en cada tipo", () => {
  for (const { id } of RETOS) {
    const conError = SEMILLAS.filter((s) => crearReto(id, s).tiene_error).length / SEMILLAS.length;
    assert.ok(conError > 0.4 && conError < 0.6, `${id}: ${conError}`);
  }
});

test("agua: la línea 3 es falsa exactamente cuando el total con goteo rebasa el permiso", () => {
  for (const s of SEMILLAS) {
    const r = crearReto("agua", s);
    const { ha1, c1, tope, ha0, c0 } = r.visual;
    const t1 = ha1 * c1;
    assert.equal(r.verdad[2], t1 <= tope && (r.tiene_error ? t1 < ha0 * c0 : true));
    if (r.tiene_error) assert.equal(r.linea_error, 3);
    const max = r.cuentas.find((c) => c.id === "maximo").valor;
    assert.ok(max * c1 <= tope && (max + 1) * c1 > tope);
    assert.equal(r.cuentas.find((c) => c.id === "total").valor, t1);
  }
});

test("zapatos: con la cláusula sobre el total el taller pierde; sobre lo que falta, gana", () => {
  for (const s of SEMILLAS) {
    const r = crearReto("zapatos", s);
    const { F, cu, pr, N, pen, faltan, conError } = r.visual;
    const gan = N * pr - F - N * cu;
    const penReal = conError ? (pen * N * pr) / 100 : (pen * faltan * pr) / 100;
    assert.equal(r.cuentas.find((c) => c.id === "descuento").valor, penReal);
    assert.equal(r.cuentas.find((c) => c.id === "resultado").valor, gan - penReal);
    assert.equal(r.tiene_error, conError);
    assert.equal(r.verdad[3], gan - penReal > 0);
    assert.equal(r.lectura.correcta, conError ? "total" : "faltan");
    const eq = r.cuentas.find((c) => c.id === "equilibrio").valor;
    assert.ok(eq * (pr - cu) >= F && (eq - 1) * (pr - cu) < F);
  }
});

test("marea: la probabilidad de toxina con tira positiva es menor que la sensibilidad", () => {
  for (const s of SEMILLAS) {
    const r = crearReto("marea", s);
    const { c, det, fpn } = r.visual;
    assert.equal(r.cuentas.find((x) => x.id === "positivos").valor, det + fpn);
    const p = r.cuentas.find((x) => x.id === "probabilidad").valor;
    assert.ok(p < (100 * det) / c);
    if (r.tiene_error) assert.equal(r.linea_error, 2);
  }
});

test("las líneas que la IA da por buenas dicen los números que calculó el código", () => {
  for (const s of SEMILLAS.slice(0, 50)) {
    const r = crearReto("agua", s);
    const { ha0, c0 } = r.visual;
    assert.ok(numerosDe(r.lineas[1]).includes(ha0 * c0));
  }
});

test("marea: la respuesta de la IA no trae las cuentas que se le piden al alumno (Carbon F-07)", () => {
  // La línea 1 solo repite números que ya están en el texto: no trae conteos calculados.
  for (const s of SEMILLAS.slice(0, 200)) {
    const r = crearReto("marea", s);
    const delTexto = numerosDe(r.texto.join(" "));
    assert.ok(numerosDe(r.lineas[0]).every((x) => delTexto.includes(x)), r.lineas[0]);
    const positivos = r.cuentas.find((c) => c.id === "positivos").valor;
    assert.ok(!numerosDe(r.lineas[0]).includes(positivos));
  }
});

test("cada reto trae su propia primera respuesta (Carbon F-01)", () => {
  for (const { id } of RETOS) {
    const r = crearReto(id, 13);
    assert.ok(r.primera.length >= 3 && r.primera.some(([v]) => v === "nose"));
  }
});

test("lee las respuestas del alumno como las escribe", () => {
  assert.equal(leerValor("28 bancos"), 28);
  assert.equal(leerValor("−4,350 pesos"), -4350);
  assert.equal(leerValor("61,364 %", { porcentaje: true }), 61.364);
  assert.equal(leerValor("540,000"), 540000);
  assert.equal(leerValor("−4,350"), -4350);
  assert.equal(leerValor("$10,350"), 10350);
  assert.equal(leerValor("32 %", { porcentaje: true }), 32);
  assert.ok(Math.abs(leerValor("9/28", { porcentaje: true }) - 32.142857) < 1e-4);
  assert.equal(leerValor("0.5", { porcentaje: true }), 50);
  assert.equal(leerValor("12,5"), 12.5);
  assert.equal(leerValor("no sé"), null);
  assert.equal(miles(-4350), "−4,350");
  assert.equal(miles(540000), "540,000");
});

test("una cuenta entera se pide exacta: 1,000 m³ de más no pasan", () => {
  for (const s of SEMILLAS.slice(0, 80)) {
    const r = crearReto("agua", s);
    const total = r.cuentas.find((c) => c.id === "total").valor;
    assert.equal(comprobarCuenta(r, "total", miles(total)).ok, true);
    assert.equal(comprobarCuenta(r, "total", String(total + 1000)).ok, false);
    assert.equal(comprobarCuenta(r, "total", String(total + 1)).ok, false);
  }
});

test("comprobar cuentas, veredicto y lectura", () => {
  const r = crearReto("marea", 13);
  const det = r.cuentas.find((x) => x.id === "con_toxina").valor;
  const pos = r.cuentas.find((x) => x.id === "positivos").valor;
  assert.equal(comprobarCuenta(r, "con_toxina", String(det)).ok, true);
  assert.equal(comprobarCuenta(r, "con_toxina", String(det + 1)).ok, false);
  assert.equal(comprobarCuenta(r, "probabilidad", `${det}/${pos}`).ok, true);
  assert.equal(comprobarCuenta(r, "probabilidad", "90 %").ok, false);
  assert.equal(comprobarCuenta(r, "positivos", "").motivo, "ilegible");
  assert.equal(comprobarVeredicto(r, "bien").ok, !r.tiene_error);
  if (r.tiene_error) assert.equal(comprobarVeredicto(r, "error", r.linea_error).ok, true);
  assert.equal(comprobarLectura(r, "confirmar", 4).ok, true);
  assert.equal(comprobarLectura(r, "confirmar", 2).ok, false);
});
