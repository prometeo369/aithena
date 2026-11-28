// diagnostico.js: el diagnóstico inicial adaptativo (nota 03, D6) y los reactivos que lo alimentan.
//
// - Cada nodo del grafo tiene un generador con semilla: números y contexto distintos para cada alumno.
// - Los distractores salen de errores comunes documentados (contar marcas en vez de espacios en la recta,
//   sumar numeradores y denominadores, «más dígitos es más», tomar 8 + 4 = □ + 5 como «el resultado»).
// - Dos calentamientos fáciles, luego el reactivo cuya probabilidad de acierto quede más cerca de 70 %,
//   un par del mismo cálculo con y sin texto, y dos de solo lectura. Para en 20 reactivos o 15 minutos.
// - Sin retroalimentación de acierto durante el diagnóstico: al final, el mapa de por dónde empezar.

import { GRAFO, dificultadSemilla, estimarMV, frontera, modeloNuevo, registrar } from "./modelo.js";
import {
  areaProducto, balanzaCuadro, barraPorcentaje, barrasFraccion, barrasTaxi, cintaEcuacion, datosNecesarios, dobleRecta,
  fraccionAPorcentaje, gruposIguales, lineaHorarios, lupaDecimal, mcm, modeloArea, rectaSalto, rectaVacia, tablaLineal, valorPosicional,
} from "./explicar.js";
import { historiaEcuacion } from "./cuadros.js";
import { historiaM13, historiaM14, historiaM16, historiaM4 } from "./cuadros_algebra.js";
import { historiaM6, historiaM7, historiaM8, historiaM9 } from "./cuadros_fracciones.js";
import { historiaM10, historiaM11, historiaM12, historiaM2, historiaM3 } from "./cuadros_aritmetica.js";
import { historiaL1, historiaL2, historiaL3, historiaM1 } from "./cuadros_lectura.js";

const MENOS = "−";
const elegir = (rng, l) => l[Math.floor(rng() * l.length)];
const entero = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const fmt = (n) => (n < 0 ? `${MENOS}${Math.abs(n)}` : String(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function barajar(rng, l) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));

/** Reactivo de opción múltiple: la correcta se marca por texto y las opciones se barajan. */
function opcion(rng, base, correcta, distractores) {
  const unicas = [correcta, ...distractores.filter((x) => x !== correcta)].filter((x, i, a) => a.indexOf(x) === i);
  const opciones = barajar(rng, unicas);
  return { ...base, tipo: "opcion", opciones, correcta: opciones.indexOf(correcta), c: 1 / opciones.length };
}
const abierto = (base, valor) => ({ ...base, tipo: "numero", correcta: valor, c: 0 });

/** Recta de 0 a 1 en `d` partes con un punto en k/d (SVG, para M5). */
function rectaFraccion(k, d) {
  const x0 = 24, x1 = 296, y = 44;
  const X = (i) => x0 + ((x1 - x0) * i) / d;
  let s = `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="v-eje"/>`;
  for (let i = 0; i <= d; i++) s += `<line x1="${X(i)}" y1="${y - 8}" x2="${X(i)}" y2="${y + 8}" class="v-eje"/>`;
  s += `<text x="${x0}" y="${y + 26}" class="v-t" text-anchor="middle" font-size="12">0</text><text x="${x1}" y="${y + 26}" class="v-t" text-anchor="middle" font-size="12">1</text>`;
  s += `<circle cx="${X(k)}" cy="${y}" r="7" class="v-punto-error"/>`;
  return `<svg class="v" viewBox="0 0 320 76" role="img" aria-label="Recta de 0 a 1 con un punto" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

const LUGARES = ["Tlapa", "Juchitán", "Hermosillo", "Mérida", "Zacatecas", "Tapachula", "Pachuca", "Ensenada", "Morelia", "Ciudad Juárez"];

/** Generadores por nodo. Cada uno devuelve { nodo, d, enunciado, tipo, opciones?, correcta, c, dibujo?, par? }. */
export const GENERADORES = {
  M1(rng) {
    const ds = barajar(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3);
    const nums = [`${ds[0]},0${ds[1]}${ds[2]}`, `${ds[0]},${ds[1]}0${ds[2]}`, `${ds[0]},${ds[2]}${ds[1]}0`, `${ds[0]},0${ds[2]}${ds[1]}`];
    const valor = (s) => Number(s.replace(",", ""));
    const mayor = [...nums].sort((a, b) => valor(b) - valor(a))[0];
    const solucion = `Todos tienen ${ds[0]} mil. Compara lugar por lugar desde la izquierda (centenas, luego decenas): el primero que cambia decide. El mayor es ${mayor}.`;
    return opcion(rng, { nodo: "M1", d: dificultadSemilla(3), enunciado: "Cuatro bibliotecas escolares contaron sus libros. ¿Cuál tiene más?", solucion, dibujoSolucion: historiaM1(nums, mayor) }, mayor, nums);
  },
  M2(rng) {
    const a = entero(rng, 6, 9) * 10 + entero(rng, 1, 4);
    const b = entero(rng, 2, 5) * 10 + entero(rng, 5, 9);
    const lugar = elegir(rng, LUGARES);
    const solucion = `Le queda lo que llevaba menos lo que gastó: ${a} − ${b} = ${a - b}. Para comprobar, cuenta hacia arriba: ${b} + ${a - b} = ${a}.`;
    return abierto({ nodo: "M2", d: dificultadSemilla(3), enunciado: `En el tianguis de ${lugar}, Rosa llevaba $${a} y gastó $${b}. ¿Cuántos pesos le quedaron?`, unidad: "pesos", solucion, dibujoSolucion: historiaM2(b, a) }, a - b);
  },
  // M3 y M11 forman los pares «con texto» y «sin texto»: el mismo cálculo con los mismos números
  // (auditoría de Carbon F-15). `numeros` reusa los de la mitad anterior.
  M3(rng, { conTexto = rng() < 0.5, numeros = null } = {}) {
    const [a, b] = numeros ?? [entero(rng, 6, 9), elegir(rng, [12, 14, 15, 16, 18, 24, 25])];
    const solucion = `Son ${a} grupos iguales de ${b}: ${a} × ${b} = ${a * b}. Por partes: ${a} × ${b - (b % 10)} = ${a * (b - (b % 10))} y ${a} × ${b % 10} = ${a * (b % 10)}; juntos, ${a * b}.`;
    const base = { nodo: "M3", d: dificultadSemilla(4) + (conTexto ? 0.2 : 0), par: conTexto ? "texto" : "sin_texto", numeros: [a, b], solucion, dibujoSolucion: historiaM3(a, b) };
    if (!conTexto) return abierto({ ...base, enunciado: `¿Cuánto es ${a} × ${b}?` }, a * b);
    return abierto({ ...base, enunciado: `En una tortillería empacan ${a} paquetes con ${b} tortillas cada uno. ¿Cuántas tortillas son en total?`, unidad: "tortillas" }, a * b);
  },
  M9(rng) {
    const [a, b, c, d] = elegir(rng, [[2, 3, 3, 4], [1, 2, 4, 5], [3, 5, 2, 3], [2, 5, 5, 6], [3, 4, 2, 9]]);
    const n = a * c;
    const m = b * d;
    const g = mcd(n, m);
    const bien = `${n / g}/${m / g}`;
    const solucion = `Se multiplica arriba por arriba y abajo por abajo: (${a} × ${c})/(${b} × ${d}) = ${n}/${m}${g > 1 ? `; dividiendo arriba y abajo entre ${g} queda ${bien}` : ""}.`;
    return opcion(rng, { nodo: "M9", d: dificultadSemilla(6), enunciado: `¿Cuánto es ${a}/${b} × ${c}/${d}?`, solucion, dibujoSolucion: historiaM9(a, b, c, d) }, bien, [`${a * d}/${b * c}`, `${a + c}/${b + d}`, `${a * c}/${b + d}`]);
  },
  M4(rng) {
    const a = entero(rng, 1, 8);
    const b = entero(rng, 1, 7);
    const lo = `${a}.${b}`;
    const hi = `${a}.${b + 1}`;
    const bien = `${a}.${b}5`;
    const solucion = `Escríbelos con dos decimales: ${lo} = ${lo}0 y ${hi} = ${hi}0. Entre ${lo}0 y ${hi}0 está ${bien}.`;
    return opcion(rng, { nodo: "M4", d: dificultadSemilla(4), enunciado: `¿Qué número está entre ${lo} y ${hi}?`, solucion, dibujoSolucion: historiaM4(a, b) }, bien, [`${a}.${b + 2}`, `${a}.0${b}`, `${a + 1}.${b}5`]);
  },
  M5(rng) {
    const d = elegir(rng, [3, 4, 5, 6, 8]);
    const k = entero(rng, 1, d - 1);
    const bien = `${k}/${d}`;
    const distr = [`${k}/${d + 1}`, `${k + 1}/${d}`, `${d}/${k}`, `${k}/${d - 1}`].filter((x) => x !== bien && !x.endsWith("/0") && !x.endsWith("/1"));
    const solucion = `Cuenta los espacios, no las rayas: de 0 a 1 hay ${d} espacios iguales y el punto está a ${k} de ellos del 0. Es ${bien}.`;
    return opcion(rng, { nodo: "M5", d: dificultadSemilla(5), enunciado: "La recta va de 0 a 1 y está dividida en partes iguales. ¿Qué fracción marca el punto?", dibujo: rectaFraccion(k, d), solucion }, bien, distr.slice(0, 3));
  },
  M6(rng) {
    const pares = [["2/3", "3/5"], ["3/4", "5/8"], ["1/3", "1/4"], ["2/5", "3/8"], ["5/6", "7/9"]];
    const [p, q] = elegir(rng, pares);
    const v = (s) => s.split("/").map(Number).reduce((x, y) => x / y);
    const mayor = v(p) > v(q) ? p : q;
    const cosa = elegir(rng, ["de una pizza", "de una barra de amaranto", "de un pastel"]);
    const [p1, p2] = p.split("/").map(Number);
    const [q1, q2] = q.split("/").map(Number);
    const L = mcm(p2, q2);
    const solucion = `Con piezas del mismo tamaño se comparan fácil: ${p} = ${(p1 * L) / p2}/${L} y ${q} = ${(q1 * L) / q2}/${L}. Es más ${mayor}.`;
    return opcion(rng, { nodo: "M6", d: dificultadSemilla(5), enunciado: `¿Qué es más: ${p} o ${q} ${cosa} del mismo tamaño?`, solucion, dibujoSolucion: historiaM6(p1, p2, q1, q2, cosa) }, mayor, [p, q, "Son iguales"]);
  },
  M7(rng) {
    const [f, pct] = elegir(rng, [["3/4", 75], ["2/5", 40], ["1/4", 25], ["3/5", 60], ["7/10", 70], ["1/8", 12.5]]);
    const [a, b] = f.split("/");
    const solucion = `${f} es ${a} ÷ ${b} = ${(Number(a) / Number(b)).toString()}, y por ciento es «de cada 100»: ${(Number(a) / Number(b)).toString()} × 100 = ${pct} %.`;
    return opcion(rng, { nodo: "M7", d: dificultadSemilla(6), enunciado: `¿Cuánto es ${f} en porcentaje?`, solucion, dibujoSolucion: historiaM7(Number(a), Number(b), pct) }, `${pct} %`, [`${a}${b} %`, `${(Number(a) / Number(b)).toString()} %`, `${b * 10} %`]);
  },
  M8(rng) {
    const [a, b, c, d] = elegir(rng, [[1, 3, 1, 4], [1, 2, 1, 3], [2, 5, 1, 3], [1, 4, 2, 3], [1, 6, 1, 4]]);
    const n = a * d + c * b;
    const m = b * d;
    const g = mcd(n, m);
    const bien = `${n / g}/${m / g}`;
    const solucion = `Primero el mismo denominador, ${m}: ${a}/${b} = ${a * d}/${m} y ${c}/${d} = ${c * b}/${m}. Se suman los de arriba: ${n}/${m}${g > 1 ? `, que simplificado es ${bien}` : ""}. Los de abajo no se suman: dicen el tamaño de cada pieza.`;
    return opcion(rng, { nodo: "M8", d: dificultadSemilla(6), enunciado: `¿Cuánto es ${a}/${b} + ${c}/${d}?`, solucion, dibujoSolucion: historiaM8(a, b, c, d) }, bien, [`${a + c}/${b + d}`, `${a + c}/${b * d}`, `${a * c}/${b * d}`]);
  },
  M10(rng) {
    const kg = entero(rng, 2, 4);
    const u = elegir(rng, [18, 24, 25, 30, 35, 45]);
    const kg2 = kg + entero(rng, 1, 4);
    const prod = elegir(rng, ["jitomate", "aguacate", "frijol", "limón"]);
    const solucion = `Primero un kilo: ${kg * u} ÷ ${kg} = ${u} pesos. Luego ${kg2} kilos: ${kg2} × ${u} = ${kg2 * u} pesos.`;
    return abierto({ nodo: "M10", d: dificultadSemilla(6), enunciado: `En el mercado, ${kg} kg de ${prod} cuestan $${kg * u}. ¿Cuánto cuestan ${kg2} kg?`, unidad: "pesos", solucion, dibujoSolucion: historiaM10(kg, u, kg2) }, kg2 * u);
  },
  M11(rng, { conTexto = rng() < 0.5, numeros = null } = {}) {
    const [precio, p] = numeros ?? [elegir(rng, [400, 600, 800, 1200]), elegir(rng, [15, 20, 25, 30])];
    const solucion = `El ${p} % de ${precio} es ${precio} × ${p} ÷ 100 = ${(precio * p) / 100}. Se resta: ${precio} − ${(precio * p) / 100} = ${(precio * (100 - p)) / 100}. Otra forma: pagas el ${100 - p} %.`;
    const base = { nodo: "M11", d: dificultadSemilla(7) + (conTexto ? 0.2 : 0), par: conTexto ? "texto" : "sin_texto", numeros: [precio, p], solucion, dibujoSolucion: historiaM11(precio, p) };
    if (!conTexto) return abierto({ ...base, enunciado: `¿Cuánto es ${precio} menos el ${p} % de ${precio}?` }, (precio * (100 - p)) / 100);
    return abierto({ ...base, enunciado: `Unos tenis de $${precio} tienen ${p} % de descuento. ¿Cuánto pagas?`, unidad: "pesos" }, (precio * (100 - p)) / 100);
  },
  M12(rng) {
    const t0 = -entero(rng, 2, 9);
    const sube = entero(rng, 4, 14);
    const lugar = elegir(rng, ["Toluca", "Zacatecas", "Creel", "la sierra de Durango"]);
    // `signo`: la respuesta puede ser negativa; la pantalla pide el teclado completo (auditoría de Carbon F-02).
    const solucion = sube >= Math.abs(t0)
      ? `En la recta, parte de ${fmt(t0)} y sube ${sube}: ${Math.abs(t0)} te llevan al 0 y sobran ${sube - Math.abs(t0)}. Queda ${fmt(t0 + sube)} °C.`
      : `En la recta, parte de ${fmt(t0)} y sube ${sube}: no alcanza a llegar al 0. Queda ${fmt(t0 + sube)} °C.`;
    return abierto({ nodo: "M12", d: dificultadSemilla(7), signo: true, enunciado: `En ${lugar} amaneció a ${fmt(t0)} °C y en la mañana la temperatura subió ${sube} °C. ¿Qué temperatura hay ahora?`, unidad: "°C", solucion, dibujoSolucion: historiaM12(t0, sube) }, t0 + sube);
  },
  M13(rng) {
    const a = entero(rng, 5, 12);
    const b = entero(rng, 3, 9);
    const c = entero(rng, 2, a + b - 1);
    const solucion = `El signo igual es una balanza: el lado izquierdo vale ${a} + ${b} = ${a + b}, así que el derecho también vale ${a + b}. En el cuadro va ${a + b} − ${c} = ${a + b - c}, no ${a + b}.`;
    return abierto({ nodo: "M13", d: dificultadSemilla(6), enunciado: `${a} + ${b} = □ + ${c}. ¿Qué número va en el cuadro para que los dos lados valgan lo mismo?`, solucion, dibujo: balanzaCuadro(a, b, c), dibujoSolucion: historiaM13(a, b, c) }, a + b - c);
  },
  M14(rng) {
    const fijo = elegir(rng, [20, 25, 30, 35]);
    const km = elegir(rng, [7, 8, 9, 12]);
    const solucion = `Los $${fijo} se pagan una sola vez. Los $${km} se pagan por cada kilómetro: x kilómetros son ${km}x. Juntos: ${fijo} + ${km}x. Pruébalo con 1 km: ${fijo} + ${km} = ${fijo + km}.`;
    return opcion(rng, { nodo: "M14", d: dificultadSemilla(7), enunciado: `Un taxi cobra $${fijo} al subir y $${km} por cada kilómetro. ¿Qué expresión da lo que cuesta un viaje de x kilómetros?`, solucion, dibujoSolucion: historiaM14(fijo, km) },
      `${fijo} + ${km}x`, [`${km} + ${fijo}x`, `${fijo + km}x`, `${fijo}x + ${km}x`]);
  },
  M15(rng) {
    const a = entero(rng, 2, 6);
    const x = entero(rng, 2, 9);
    const b = elegir(rng, [-7, -5, -3, 4, 5, 9, 11]);
    const c = a * x + b;
    const bTxt = b < 0 ? `${MENOS} ${Math.abs(b)}` : `+ ${b}`;
    const solucion = `${b < 0 ? `Suma ${Math.abs(b)}` : `Resta ${b}`} en los dos lados: ${a}x = ${fmt(a * x)}. Divide los dos lados entre ${a}: x = ${x}. Comprueba: ${a} × ${x} ${bTxt} = ${fmt(c)}.`;
    return abierto({ nodo: "M15", d: dificultadSemilla(8) + (b < 0 ? 0.3 : 0), enunciado: `Resuelve: ${a}x ${bTxt} = ${fmt(c)}. ¿Cuánto vale x?`, solucion, dibujoSolucion: historiaEcuacion(a, x, b, c) }, x);
  },
  M16(rng) {
    const m = entero(rng, 2, 5);
    const b = entero(rng, 1, 6);
    const x = elegir(rng, [10, 12, 15, 20]);
    const filas = [1, 2, 3].map((k) => `${k} → ${m * k + b}`).join(", ");
    const solucion = `Cada vez que x sube 1, y sube ${m}; si x fuera 0, y valdría ${b}. La regla es y = ${m}x + ${b}, y con x = ${x}: ${m} × ${x} + ${b} = ${m * x + b}.`;
    return abierto({ nodo: "M16", d: dificultadSemilla(9), enunciado: `En una tabla, cada x tiene su y: ${filas}. Si sigue igual, ¿cuánto vale y cuando x = ${x}?`, solucion, dibujoSolucion: historiaM16(m, b, x) }, m * x + b);
  },
  L1(rng) {
    const n = entero(rng, 3, 9);
    const p = elegir(rng, [8, 12, 15]);
    const solucion = `«Cada uno cuesta» y «compré varios» es juntar grupos iguales: una multiplicación, ${n} × ${p} = ${n * p} pesos.`;
    return opcion(rng, { nodo: "L1", d: dificultadSemilla(4), enunciado: `«Cada cuaderno cuesta $${p} y compré ${n}.» ¿Qué operación da lo que pagué?`, solucion, dibujoSolucion: historiaL1(n, p) }, `${n} × ${p}`, [`${p} + ${n}`, `${p} ÷ ${n}`, `${p} − ${n}`]);
  },
  L2(rng) {
    const salidas = ["6:40", "9:15", "13:30", "17:05"];
    const orden = elegir(rng, [["segunda", 1], ["tercera", 2]]);
    const lugar = elegir(rng, ["Tlapa", "Ocosingo", "Huejutla", "Zongolica"]);
    const solucion = `Las salidas en orden son ${salidas.join(", ")}: la ${orden[0]} es la de las ${salidas[orden[1]]}. Lo del regreso es otro dato que aquí no se pregunta.`;
    return opcion(rng, { nodo: "L2", d: dificultadSemilla(4), enunciado: `El camión de ${lugar} a la cabecera sale a las ${salidas.join(", ")} y regresa dos horas después de cada salida. ¿A qué hora es la ${orden[0]} salida?`, solucion, dibujoSolucion: historiaL2(salidas, orden[1], orden[0]) },
      salidas[orden[1]], [salidas[orden[1] - 1], salidas[orden[1] + 1], "11:15"]);
  },
  L3(rng) {
    const n = entero(rng, 30, 60);
    const p = elegir(rng, [12, 15, 18]);
    const hora = elegir(rng, ["5 de la tarde", "7 de la mañana", "mediodía"]);
    const solucion = `Lo que junta es elotes por precio: ${n} × ${p} = ${n * p} pesos. La hora en que abre no entra en esa cuenta.`;
    return opcion(rng, { nodo: "L3", d: dificultadSemilla(5), enunciado: `Don Luis vende ${n} elotes al día a $${p} cada uno y abre su puesto ${hora === "mediodía" ? "al mediodía" : `a las ${hora}`}. Para saber cuánto junta en un día, ¿qué dato no hace falta?`, solucion, dibujoSolucion: historiaL3(n, p, hora) },
      "La hora en que abre", ["El precio de cada elote", "Cuántos elotes vende", "Todos hacen falta"]);
  },
};

// M3 y M11 se miden solo con sus ranuras de par: si también entraban como adaptativos, se preguntaban hasta
// cuatro veces y el par tomaba a veces un reactivo adaptativo (356 de 800 y 224 casos en 400 diagnósticos
// simulados; auditoría de Carbon R-03).
const ADAPTATIVOS = ["M1", "M2", "M4", "M5", "M6", "M7", "M8", "M9", "M10", "M12", "M13", "M14", "M15", "M16"];

// Ranuras fijas: lectura, vocabulario y los dos pares del mismo cálculo con texto (primero) y sin texto
// (después, con los mismos números). Con el texto primero, recordar el resultado no puede fabricar un
// «hueco de lectura» falso: solo podría ocultarlo (auditoría de Carbon F-15).
// La lectura va de lo básico a lo que lo usa: L1 y L2 son prerrequisitos de L3 (auditoría de Carbon N-05).
const RANURAS = { 0: ["M1"], 1: ["M2"], 6: ["L1"], 8: ["M3", true], 10: ["M3", false], 12: ["L2"], 14: ["M11", true], 16: ["M11", false], 18: ["L3"] };
export const MAX_REACTIVOS = 20;
/** Precisión previa del desvío de cada tema al cerrar el diagnóstico (encogimiento hacia el nivel global). */
export let PRECISION_TEMA = 2;
export function fijarPrecisionTema(x) { PRECISION_TEMA = x; }
export const MAX_MS = 15 * 60 * 1000;

/** Estado de un diagnóstico nuevo. */
export function diagnosticoNuevo(semilla, ahora = Date.now()) {
  return { semilla, inicio: ahora, rng: null, modelo: modeloNuevo(), respuestas: [], usados: {}, seguidosMal: 0, tauAlto: 0, cerrado: null };
}

let rngs = new WeakMap();
function rngDe(dg) {
  if (!rngs.has(dg)) {
    let s = dg.semilla >>> 0;
    rngs.set(dg, () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    });
  }
  return rngs.get(dg);
}
export function reiniciarAzar() { rngs = new WeakMap(); }

/** El siguiente reactivo, o null si el diagnóstico terminó. */
export function siguienteReactivo(dg, ahora = Date.now()) {
  if (dg.cerrado) return null;
  const n = dg.respuestas.length;
  if (n >= MAX_REACTIVOS || ahora - dg.inicio > MAX_MS) { dg.cerrado = "completo"; return null; }
  const rng = rngDe(dg);
  const ultimo = dg.respuestas[n - 1]?.nodo;
  const veces = (k) => dg.usados[k] ?? 0;
  let nodo;
  let opciones = {};
  let adaptativo = false;
  let ranura = false;
  if (RANURAS[n]) {
    const [k, conTexto] = RANURAS[n];
    nodo = k;
    ranura = true;
    if (conTexto !== undefined) {
      const previo = dg.respuestas.find((r) => r.nodo === k && r.par === "texto" && r.ranura);
      opciones = { conTexto, numeros: conTexto ? null : previo?.numeros ?? null };
    }
  } else {
    adaptativo = true;
    const tau = dg.tauAlto > 0 ? 0.85 : 0.7;
    const theta = dg.modelo.g.theta;
    const candidatos = ADAPTATIVOS.filter((k) => k !== ultimo && veces(k) < 2);
    candidatos.sort((a, b) => {
      const pa = 1 / (1 + Math.exp(-(theta + (dg.modelo.nodos[a]?.theta ?? 0) - dificultadSemilla(GRAFO[a].grado))));
      const pb = 1 / (1 + Math.exp(-(theta + (dg.modelo.nodos[b]?.theta ?? 0) - dificultadSemilla(GRAFO[b].grado))));
      return Math.abs(pa - tau) - Math.abs(pb - tau) || veces(a) - veces(b);
    });
    nodo = candidatos[0] ?? "M3";
  }
  return { ...GENERADORES[nodo](rng, opciones), numero: n + 1, adaptativo, ranura };
}

/** ¿La respuesta es correcta? `valor`: índice de opción o el número escrito («x = 4», «72 tortillas», «−5 °C»). */
export function esCorrecta(reactivo, valor) {
  if (reactivo.tipo === "opcion") {
    // Number("") y Number(null) dan 0: sin esto, una respuesta vacía acertaba cuando la correcta era la
    // primera opción (auditoría de Carbon N-01).
    if (valor === null || valor === undefined || typeof valor === "boolean" || String(valor).trim() === "") return false;
    return Number(valor) === reactivo.correcta;
  }
  // «−3°», «−3 °C», «−3 grados centígrados» (auditoría de Carbon N-10).
  const s = String(valor ?? "").trim().toLowerCase().replace(/[−–—]/g, "-")
    .replace(/^[a-z]\s*=\s*/, "").replace(/\s*(°\s*c?|grados(\s+cent[ií]grados)?|pesos|tortillas|kg|kilos)\.?$/, "")
    .replace(/[$,\s]/g, "");
  const v = Number(s);
  return s !== "" && Number.isFinite(v) && Math.abs(v - reactivo.correcta) < 0.01;
}

/** Registra la respuesta y actualiza el modelo con propagación. Devuelve { y, cerrado }. */
export function responder(dg, reactivo, valor, { ahora = Date.now(), segundos = null } = {}) {
  const y = esCorrecta(reactivo, valor) ? 1 : 0;
  registrar(dg.modelo, { nodo: reactivo.nodo, d: reactivo.d, y, c: reactivo.c, ahora, propagar: true });
  dg.respuestas.push({ nodo: reactivo.nodo, d: reactivo.d, c: reactivo.c, y, par: reactivo.par ?? null, ranura: !!reactivo.ranura, numeros: reactivo.numeros ?? null, segundos });
  dg.usados[reactivo.nodo] = (dg.usados[reactivo.nodo] ?? 0) + 1;
  // La meta más alta tras errores seguidos se gasta solo en reactivos adaptativos (auditoría de Carbon F-25).
  if (reactivo.adaptativo && dg.tauAlto > 0) dg.tauAlto -= 1;
  dg.seguidosMal = y ? 0 : dg.seguidosMal + 1;
  if (dg.seguidosMal === 3) dg.tauAlto = 3;
  if (dg.seguidosMal >= 5) dg.cerrado = "cansancio";
  return { y, cerrado: dg.cerrado };
}

/** El resultado: θ por máxima verosimilitud, el mapa de nodos y por dónde empezar. */
export function resultado(dg) {
  const mv = estimarMV(dg.respuestas, dg.modelo.g.theta);
  const m = dg.modelo;
  m.g.theta = mv.theta;                       // la estimación MAP sustituye a la de Elo (D6)
  // El desvío de cada tema se recalcula con sus propias respuestas, contra la habilidad global ya estimada
  // y encogido hacia cero (un paso de Newton con precisión previa 2). Sumar los desvíos que acumuló Elo
  // contaba dos veces la misma evidencia (auditoría de Carbon F-11). Un tema sin preguntas queda en cero.
  for (const k of Object.keys(m.nodos)) {
    const rs = dg.respuestas.filter((r) => r.nodo === k);
    let g = 0;
    let h = PRECISION_TEMA;
    for (const { d, y, c = 0 } of rs) {
      const s = 1 / (1 + Math.exp(-(mv.theta - d)));
      const P = c + (1 - c) * s;
      const dP = (1 - c) * s * (1 - s);
      g += ((y - P) / (P * (1 - P))) * dP;
      h += (dP * dP) / (P * (1 - P));
    }
    m.nodos[k].theta = rs.length ? Math.max(-2, Math.min(2, g / h)) : 0;
  }
  const mapa = Object.keys(GRAFO).filter((k) => k.startsWith("M")).map((k) => {
    const P = 1 / (1 + Math.exp(-(mv.theta + (m.nodos[k]?.theta ?? 0) - dificultadSemilla(GRAFO[k].grado))));
    return { nodo: k, nombre: GRAFO[k].nombre, P, estado: P >= 0.8 ? "domina" : P >= 0.5 ? "en_camino" : "por_aprender", visto: !!m.nodos[k]?.n };
  });
  // Por dónde empezar: los temas de la frontera que sí se preguntaron van primero; uno estimado sin
  // preguntar solo entra si no hay otro.
  const frente = frontera(m, { estricto: false }).filter((k) => k.startsWith("M"));
  let empezar = [...frente.filter((k) => m.nodos[k]?.n), ...frente.filter((k) => !m.nodos[k]?.n)].slice(0, 2);
  // Con todo dominado (20 de 20 da θ ≈ 3.4), la frontera queda vacía y el alumno desaparecía de los grupos
  // del tablero: lo que sigue son los temas de matemáticas con menos dominio (auditoría de Carbon R-09).
  const avanzado = empezar.length === 0;
  if (avanzado) empezar = [...mapa].sort((a, b) => a.P - b.P).slice(0, 2).map((x) => x.nodo);
  // El estado de lectura: los tres temas de lectura que el diagnóstico pregunta (auditoría de Carbon N-05).
  const lecturaMapa = ["L1", "L2", "L3"].map((k) => {
    const P = 1 / (1 + Math.exp(-(mv.theta + (m.nodos[k]?.theta ?? 0) - dificultadSemilla(GRAFO[k].grado))));
    return { nodo: k, nombre: GRAFO[k].nombre, P, estado: P >= 0.8 ? "domina" : P >= 0.5 ? "en_camino" : "por_aprender", visto: !!m.nodos[k]?.n };
  });
  const pares = ["M3", "M11"].map((k) => {
    const sin = dg.respuestas.find((r) => r.nodo === k && r.par === "sin_texto" && r.ranura);
    const con = dg.respuestas.find((r) => r.nodo === k && r.par === "texto" && r.ranura);
    return sin && con ? { nodo: k, sinTexto: sin.y, conTexto: con.y } : null;
  }).filter(Boolean);
  // Con un solo par, «sale sin texto y no con texto» pasa por azar entre 21 % y 38 % de las veces: el
  // hueco de lectura pide que los dos pares lo muestren (auditoría de Carbon F-15).
  const lectura = pares.length === 2 && pares.every((p) => p.sinTexto === 1 && p.conTexto === 0);
  return { theta: mv.theta, se: mv.se, mapa, lecturaMapa, empezar, avanzado, pares, huecoDeLectura: lectura, reactivos: dg.respuestas.length, cierre: dg.cerrado };
}
