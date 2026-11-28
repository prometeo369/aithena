// generadores_nuevos.js: preguntas de los temas que el grafo ganó el 28-nov (modelo.js), con la misma forma
// que los generadores de diagnostico.js: { nodo, d, enunciado, tipo, opciones, correcta, c, solucion, dibujo }.
// - M17 a M20 (medida, datos y azar): números con semilla y un dibujo hecho con esos números.
// - E1 a E10 e I1 a I6: reactivos escritos con un texto que el alumno lee (banco_lectura.js); la semilla elige
//   uno y baraja sus opciones. El texto va dentro del dibujo, como una cita.

import { GRAFO, dificultadSemilla } from "./modelo.js";
import { BANCO_LECTURA } from "./banco_lectura.js";
import { BANCO_PREPA } from "./banco_prepa.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const elegir = (rng, l) => l[Math.floor(rng() * l.length)];
const entero = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const r1 = (x) => Math.round(x * 10) / 10;
function barajar(rng, l) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function opcion(rng, base, correcta, distractores) {
  const unicas = [correcta, ...distractores.filter((x) => x !== correcta)].filter((x, i, a) => a.indexOf(x) === i);
  const opciones = barajar(rng, unicas);
  return { ...base, tipo: "opcion", opciones, correcta: opciones.indexOf(correcta), c: 1 / opciones.length };
}
const svg = (w, h, etiqueta, cuerpo) =>
  `<svg class="v" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(etiqueta)}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;
const t = (x, y, s, { ancla = "middle", tam = 12, clase = "v-t" } = {}) => `<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}" font-size="${tam}">${esc(s)}</text>`;
const LUGARES = ["Oaxaca", "Monterrey", "Mérida", "Tijuana", "Puebla", "Culiacán", "Tlaxcala", "Chetumal", "Saltillo", "Colima"];

/** Un terreno rectangular con sus medidas (M17). */
function dibujoTerreno(a, b) {
  const W = 300, H = 150, k = Math.min(220 / a, 100 / b);
  const w = a * k, h = b * k, x = (W - w) / 2, y = 22;
  return svg(W, H + 10, `Terreno de ${a} por ${b} metros`,
    `<rect x="${r1(x)}" y="${y}" width="${r1(w)}" height="${r1(h)}" class="v-acento"/>`
    + t(x + w / 2, y - 6, `${a} m`) + t(x + w + 6, y + h / 2 + 4, `${b} m`, { ancla: "start" }));
}

/** Una caja vista en perspectiva con sus tres medidas (M18). */
function dibujoCaja(l, a, h) {
  const k = Math.min(150 / (l + a * 0.5), 110 / (h + a * 0.5));
  const L = l * k, A = a * k * 0.5, H = h * k, x = 40, y = 30 + A;
  const frente = `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(L)}" height="${r1(H)}" class="v-acento"/>`;
  const arriba = `<path d="M${r1(x)},${r1(y)} L${r1(x + A)},${r1(y - A)} L${r1(x + L + A)},${r1(y - A)} L${r1(x + L)},${r1(y)} Z" class="v-bien"/>`;
  const lado = `<path d="M${r1(x + L)},${r1(y)} L${r1(x + L + A)},${r1(y - A)} L${r1(x + L + A)},${r1(y + H - A)} L${r1(x + L)},${r1(y + H)} Z" class="v-neutro"/>`;
  return svg(300, Math.ceil(y + H + 26), `Caja de ${l} por ${a} por ${h} centímetros`,
    frente + arriba + lado + t(x + L / 2, y + H + 16, `${l} cm`) + t(x + L + A + 6, y + H / 2, `${h} cm`, { ancla: "start" }) + t(x + L + A / 2 + 4, y - A - 6, `${a} cm`, { ancla: "start" }));
}

/** Diagrama de puntos de una lista de datos (M19). */
function dibujoPuntos(datos, unidad) {
  const lo = Math.min(...datos), hi = Math.max(...datos);
  const x0 = 24, x1 = 296, y = 120;
  const X = (v) => (hi === lo ? (x0 + x1) / 2 : x0 + ((x1 - x0) * (v - lo)) / (hi - lo));
  const pila = {};
  let puntos = "";
  for (const v of datos) {
    pila[v] = (pila[v] ?? 0) + 1;
    puntos += `<circle cx="${r1(X(v))}" cy="${y - 12 - (pila[v] - 1) * 16}" r="6" class="v-punto-neutro"/>`;
  }
  let marcas = `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="v-eje"/>`;
  for (const v of [...new Set(datos)].sort((a, b) => a - b)) marcas += `<line x1="${r1(X(v))}" y1="${y - 4}" x2="${r1(X(v))}" y2="${y + 4}" class="v-eje"/>` + t(X(v), y + 18, num(v), { tam: 11 });
  return svg(320, 150, `Diagrama de puntos de los datos en ${unidad}`, marcas + puntos + t(160, 146, unidad, { tam: 11, clase: "v-suave-t" }));
}

/** Una rejilla de 10 por 10 con los casos favorables sombreados (M20). */
function dibujoFrecuencia(favorables, total) {
  const por = Math.round((favorables / total) * 100);
  let s = "";
  for (let i = 0; i < 100; i++) {
    const x = 20 + (i % 10) * 14, y = 14 + Math.floor(i / 10) * 14;
    s += `<rect x="${x}" y="${y}" width="12" height="12" rx="2" class="${i < por ? "v-error" : "v-sobre"}"/>`;
  }
  return svg(320, 160, `${favorables} de ${total} es ${por} de cada 100`,
    s + t(170, 70, `${num(favorables)} de ${num(total)}`, { ancla: "start", tam: 13 }) + t(170, 90, `= ${por} de cada 100`, { ancla: "start", tam: 13 }));
}

/** Tres distractores distintos entre sí y de la correcta, en el orden de la lista. */
function distintos(correcta, candidatos) {
  const out = [];
  for (const c of candidatos) if (c !== correcta && !out.includes(c)) out.push(c);
  return out.slice(0, 3);
}

/** Gráfica de barras con sus valores en el eje (L4). */
function dibujoBarras(etiquetas, valores, unidad) {
  const paso = Math.max(...valores) > 40 ? 10 : 5;
  const max = Math.ceil(Math.max(...valores) / paso) * paso, x0 = 46, base = 150, alto = 120, ancho = 250 / etiquetas.length;
  let s = `<line x1="${x0}" y1="${base}" x2="${x0 + 255}" y2="${base}" class="v-eje"/><line x1="${x0}" y1="${base}" x2="${x0}" y2="${base - alto - 6}" class="v-eje"/>`;
  for (let v = 0; v <= max; v += paso) s += `<line x1="${x0 - 4}" y1="${r1(base - (v / max) * alto)}" x2="${x0 + 255}" y2="${r1(base - (v / max) * alto)}" class="v-guia"/>` + t(x0 - 8, base - (v / max) * alto + 4, String(v), { ancla: "end", tam: 10 });
  etiquetas.forEach((e, i) => {
    const h = (valores[i] / max) * alto, x = x0 + 10 + i * ancho;
    s += `<rect x="${r1(x)}" y="${r1(base - h)}" width="${r1(ancho - 20)}" height="${r1(h)}" class="v-acento"/>` + t(x + (ancho - 20) / 2, base + 16, e, { tam: 11 });
  });
  return svg(320, 176, `Gráfica de barras de ${unidad}`, s + t(12, 14, unidad, { ancla: "start", tam: 11, clase: "v-suave-t" }));
}

const L6_REACTIVOS = [
  { texto: "Problema: un garrafón de 20 litros llena 50 vasos iguales. ¿Cuánto le cabe a cada vaso?", enunciado: "¿Qué explicación sirve mejor, en pocas frases, para que alguien que no lo resolvió te crea?", opciones: ["Dividí 20 litros entre 50 vasos: 20 ÷ 50 = 0.4 litros, o sea 400 ml por vaso. Comprobé: 50 × 0.4 = 20 litros.", "Lo hice con la calculadora y me salió 0.4, así que está bien.", "Cada vaso tiene poquita agua porque son muchos vasos y el garrafón no es tan grande.", "La respuesta es 400 porque así sale siempre en estos problemas de vasos."], correcta: 0, solucion: "Una buena explicación dice qué operación hiciste y por qué (repartir es dividir), da el resultado con su unidad y lo comprueba al revés." },
  { texto: "Problema: en una tienda de Saltillo, unos tenis cuestan $900 y tienen 30 % de descuento. ¿Cuánto se paga?", enunciado: "¿Qué explicación es correcta y completa en pocas frases?", opciones: ["El 30 % de $900 son $270; se pagan $900 − $270 = $630. También: se paga el 70 %, y 0.7 × 900 = 630.", "Se pagan $270 porque eso es el 30 % de $900.", "Le quité 30 a 900 y quedan $870.", "El descuento es bueno y conviene comprarlos ahora."], correcta: 0, solucion: "El 30 % es lo que se descuenta, no lo que se paga: hay que restarlo, y la cuenta del 70 % lo comprueba." },
  { texto: "Problema: un camión sale de Mérida a las 9:40 y el viaje dura 2 horas 35 minutos. ¿A qué hora llega?", enunciado: "¿Qué explicación deja claro el razonamiento?", opciones: ["Sumé primero 2 horas: 11:40. Luego 35 minutos: 11:40 + 20 min = 12:00 y faltan 15 min, así que llega a las 12:15.", "Sumé 9.40 + 2.35 = 11.75 y llega a las 11:75.", "Llega como a mediodía porque el viaje es largo.", "Llega a las 12:15 porque lo vi en el horario de la terminal."], correcta: 0, solucion: "Las horas no se suman como decimales: 60 minutos hacen una hora. Partir la suma en pasos (completar la hora) muestra por qué son las 12:15." },
];

/** Un texto para leer, como cita dentro de la pregunta (E e I). */
const cita = (texto) => `<blockquote class="texto-lectura">${esc(texto)}</blockquote>`;

export const NUEVOS = {
  L4(rng) {
    const etiquetas = ["Lun", "Mar", "Mié", "Jue", "Vie"];
    const valores = etiquetas.map(() => 5 * entero(rng, 2, 9));
    const i = entero(rng, 0, 4);
    let j = entero(rng, 0, 4);
    if (j === i) j = (i + 2) % 5;
    // Nunca un empate: «¿cuántos más?» con 0 confunde (Gemini Neon XHigh, panel de jueces, 28-nov).
    if (valores[i] === valores[j]) valores[j] = valores[j] >= 45 ? valores[j] - 5 : valores[j] + 5;
    const dif = Math.abs(valores[i] - valores[j]);
    const mayor = valores[i] >= valores[j] ? etiquetas[i] : etiquetas[j];
    const menor = mayor === etiquetas[i] ? etiquetas[j] : etiquetas[i];
    const solucion = `En la gráfica, ${etiquetas[i]} llega a ${valores[i]} y ${etiquetas[j]} a ${valores[j]}: la diferencia es ${Math.max(valores[i], valores[j])} − ${Math.min(valores[i], valores[j])} = ${dif}. Se lee la altura de cada barra en el eje, no se cuentan las rayas.`;
    return opcion(rng, {
      nodo: "L4", d: dificultadSemilla(GRAFO.L4.grado), dibujo: dibujoBarras(etiquetas, valores, "alumnos que llegaron en bicicleta"), solucion,
      enunciado: `La gráfica muestra cuántos alumnos de una secundaria de ${elegir(rng, LUGARES)} llegaron en bicicleta cada día. ¿Cuántos más llegaron el ${mayor === "Mié" ? "miércoles" : { Lun: "lunes", Mar: "martes", Jue: "jueves", Vie: "viernes" }[mayor]} que el ${menor === "Mié" ? "miércoles" : { Lun: "lunes", Mar: "martes", Jue: "jueves", Vie: "viernes" }[menor]}?`,
    }, String(dif), distintos(String(dif), [valores[i] + valores[j], Math.max(...valores[i] > valores[j] ? [valores[i]] : [valores[j]]), dif + 5, Math.max(dif - 5, 1), dif / 5].map(String)));
  },
  L5(rng) {
    const precio = elegir(rng, [12, 15, 18, 25]), tengo = elegir(rng, [150, 200, 250]), gaste = precio * entero(rng, 2, 4) + elegir(rng, [5, 10]);
    const cosa = elegir(rng, ["tacos", "tortas", "elotes"]);
    const resto = tengo - gaste;
    const solucion = `Lo que entra es lo que tenía; lo que sale, lo que gastó: x = ${tengo} − ${gaste} = ${resto}. Las otras sumas confunden lo que entra con lo que sale o usan un dato que no se pide (el precio de ${cosa}).`;
    return opcion(rng, {
      nodo: "L5", d: dificultadSemilla(GRAFO.L5.grado), solucion,
      dibujo: cita(`Luis llevó $${tengo} a la feria de ${elegir(rng, LUGARES)}. Los ${cosa} costaban $${precio} cada uno y en total gastó $${gaste}. ¿Cuánto dinero le quedó?`),
      enunciado: "¿Qué cuenta resuelve el problema? (x es lo que le quedó)",
    }, `x = ${tengo} − ${gaste}`, [`x = ${tengo} + ${gaste}`, `x = ${gaste} − ${precio}`, `x = ${tengo} ÷ ${precio}`]);
  },
  L6(rng) {
    const r = elegir(rng, L6_REACTIVOS);
    return opcion(rng, { nodo: "L6", d: dificultadSemilla(GRAFO.L6.grado), enunciado: r.enunciado, solucion: r.solucion, dibujo: cita(r.texto) }, r.opciones[r.correcta], r.opciones.filter((_, i) => i !== r.correcta));
  },
  M17(rng) {
    const a = entero(rng, 7, 18), b = entero(rng, 3, Math.max(4, a - 2));
    const lugar = elegir(rng, LUGARES);
    const perimetro = rng() < 0.5;
    const bien = perimetro ? 2 * (a + b) : a * b;
    const solucion = perimetro
      ? `Cercar es dar la vuelta: ${a} + ${b} + ${a} + ${b} = ${2 * (a + b)} m de malla. El área (${a * b} m²) mide lo de adentro, no la orilla.`
      : `Cubrir es llenar lo de adentro: ${a} × ${b} = ${a * b} m². La vuelta completa (${2 * (a + b)} m) es el perímetro.`;
    return opcion(rng, {
      nodo: "M17", d: dificultadSemilla(GRAFO.M17.grado), dibujo: dibujoTerreno(a, b), solucion,
      enunciado: perimetro
        ? `La escuela secundaria de ${lugar} va a cercar su huerto con malla. ¿Cuántos metros de malla necesita?`
        : `La escuela secundaria de ${lugar} va a cubrir su huerto con composta. ¿Cuántos metros cuadrados hay que cubrir?`,
    }, perimetro ? `${2 * (a + b)} m` : `${a * b} m²`, perimetro ? [`${a * b} m`, `${a + b} m`, `${4 * a} m`] : [`${2 * (a + b)} m²`, `${a + b} m²`, `${a * a} m²`]);
  },
  M18(rng) {
    const l = elegir(rng, [40, 50, 60, 80, 100]), a = elegir(rng, [20, 30, 40, 50]), h = elegir(rng, [25, 30, 40, 50]);
    const cm3 = l * a * h, litros = cm3 / 1000;
    const solucion = `Volumen: ${l} × ${a} × ${h} = ${num(cm3)} cm³. Un litro son 1,000 cm³ (un cubo de 10 cm de lado), así que caben ${num(litros)} litros.`;
    return opcion(rng, {
      nodo: "M18", d: dificultadSemilla(GRAFO.M18.grado), dibujo: dibujoCaja(l, a, h), solucion,
      enunciado: `En una casa de ${elegir(rng, LUGARES)} guardan agua de lluvia en un contenedor con forma de caja. ¿Cuántos litros le caben lleno?`,
    }, `${num(litros)} litros`, [`${num(cm3)} litros`, `${num(cm3 / 100)} litros`, `${num(l + a + h)} litros`]);
  },
  M19(rng) {
    const n = elegir(rng, [5, 7]);
    const base = entero(rng, 14, 26);
    const datos = Array.from({ length: n }, () => base + entero(rng, -4, 6)).sort((x, y) => x - y);
    // Un valor alto separa la media de la mediana: lo que se trata de ver.
    datos[n - 1] = datos[n - 1] + entero(rng, 8, 14);
    const suma = datos.reduce((s, v) => s + v, 0);
    const mediana = datos[(n - 1) / 2];
    const media = Math.round((suma / n) * 10) / 10;
    const pideMediana = rng() < 0.5;
    const solucion = pideMediana
      ? `Ordenados: ${datos.join(", ")}. La mediana es el de en medio: ${mediana}. La media (${media}) se jala hacia arriba por el ${datos[n - 1]}.`
      : `Media: ${datos.join(" + ")} = ${suma}, entre ${n} = ${media}. La mediana (${mediana}) es el de en medio y no la mueve el ${datos[n - 1]}.`;
    return opcion(rng, {
      nodo: "M19", d: dificultadSemilla(GRAFO.M19.grado), dibujo: dibujoPuntos(datos, "minutos de camino a la escuela"), solucion,
      enunciado: `En un salón de ${elegir(rng, LUGARES)}, ${n} alumnos midieron cuántos minutos tardan en llegar a la escuela (diagrama). ¿Cuál es la ${pideMediana ? "mediana" : "media (redondea a un decimal)"}?`,
    }, String(pideMediana ? mediana : media), distintos(String(pideMediana ? mediana : media),
      [pideMediana ? media : mediana, datos[n - 1] - datos[0], datos[Math.floor(n / 2) + 1], datos[n - 1], datos[0], Math.round(suma / (n - 1))].map(String)));
  },
  M20(rng) {
    const total = elegir(rng, [200, 250, 400, 500]);
    const por = elegir(rng, [6, 8, 12, 15, 20, 25]);
    const fav = (total * por) / 100;
    const cosa = elegir(rng, [["jitomates", "salieron dañados", "esté dañado"], ["focos", "no prendieron", "no prenda"], ["mangos", "venían golpeados", "venga golpeado"]]);
    const solucion = `${num(fav)} de ${num(total)} es ${fav} ÷ ${total} = ${por / 100}, o sea ${por} de cada 100: ${por} %. La frecuencia del lote estima la probabilidad del siguiente.`;
    return opcion(rng, {
      nodo: "M20", d: dificultadSemilla(GRAFO.M20.grado), dibujoSolucion: dibujoFrecuencia(fav, total), solucion,
      enunciado: `En una bodega de ${elegir(rng, LUGARES)} revisaron ${num(total)} ${cosa[0]} y ${num(fav)} ${cosa[1]}. Si tomas uno del mismo lote, ¿qué probabilidad hay de que ${cosa[2]}?`,
    }, `${por} %`, [`${num(fav)} %`, `${100 - por} %`, `${Math.round((fav / (total - fav)) * 100)} %`]);
  },
};

// Los temas de lectura (E) e integración (I): un reactivo escrito por tema, elegido con la semilla.
// Los de preparatoria y vida diaria (P, V, E11, E12) usan la misma forma (banco_prepa.js).
for (const [nodo, reactivos] of Object.entries({ ...BANCO_LECTURA, ...BANCO_PREPA })) {
  if (!reactivos?.length) continue;
  NUEVOS[nodo] = (rng) => {
    const r = elegir(rng, reactivos);
    const grado = r.grado ?? 7;
    return opcion(rng, {
      nodo, d: dificultadSemilla(grado), enunciado: r.enunciado, solucion: r.solucion,
      dibujo: r.texto ? cita(r.texto) : undefined,
    }, r.opciones[r.correcta], r.opciones.filter((_, i) => i !== r.correcta));
  };
}
