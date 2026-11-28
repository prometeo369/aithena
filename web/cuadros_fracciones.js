// cuadros_fracciones.js: historias en cuadros para fracciones y porcentaje (M6, M7, M8, M9). Mismo formato que
// cuadros.js: el primer cuadro con el objeto del problema, la jugada tentadora en rojo, la clave y la comprobación.

import { historia, svg, texto, linea, flecha, tache, palomita, f, num, r1 } from "./cuadros.js";

const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
const mcm = (a, b) => (a / mcd(a, b)) * b;
const decimal = (x) => String(Math.round(x * 1000) / 1000);

/**
 * Una barra partida en `partes` iguales, con `n` partes pintadas a partir de `desde`.
 * color: variable de color del relleno; borde: dibuja las divisiones finas.
 */
function barra(x, y, w, h, partes, n, { color = "--acento", desde = 0, opac = 0.5, divisiones = true, contorno = "v-eje" } = {}) {
  const p = w / partes;
  let s = "";
  if (n > 0) s += `<rect x="${r1(x + desde * p)}" y="${r1(y)}" width="${r1(n * p)}" height="${r1(h)}" style="fill: var(${color}); fill-opacity: ${opac}"/>`;
  if (divisiones) for (let k = 1; k < partes; k++) s += linea(x + k * p, y, x + k * p, y + h, partes > 12 ? "v-rejilla" : "v-eje");
  s += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="3" class="${contorno}" style="fill: none"/>`;
  return s;
}

/** Contorno rojo punteado de un tramo de barra (lo que la jugada tentadora dice). */
const tramoError = (x, y, w, h) =>
  `<rect x="${r1(x)}" y="${r1(y - 3)}" width="${r1(w)}" height="${r1(h + 6)}" rx="4" style="fill: var(--error); fill-opacity: 0.14; stroke: var(--error); stroke-width: 2.5; stroke-dasharray: 6 4"/>`;

// ---------------------------------------------------------------------------------------------------------
// M9: a/b × c/d se lee «a/b de c/d». Primero c/d de una barra cuadrada (columnas), luego a/b de eso (filas).
// ---------------------------------------------------------------------------------------------------------
export function historiaM9(a, b, c, d) {
  const n = a * c, m = b * d, g = mcd(n, m);
  const res = g > 1 ? `${n / g}/${m / g}` : `${n}/${m}`;
  const x0 = 20, y0 = 12, L = 150, xt = x0 + L + 18;
  const columnas = (pintadas, opac = 0.32) => {
    let s = `<rect x="${x0}" y="${y0}" width="${r1((L * pintadas) / d)}" height="${L}" style="fill: var(--acento); fill-opacity: ${opac}"/>`;
    for (let k = 1; k < d; k++) s += linea(x0 + (L * k) / d, y0, x0 + (L * k) / d, y0 + L);
    return s;
  };
  const marco = `<rect x="${x0}" y="${y0}" width="${L}" height="${L}" class="v-eje" style="fill: none"/>`;

  // 1. c/d de la barra: d columnas, c pintadas.
  let s1 = columnas(c) + marco;
  s1 += texto(xt, y0 + 40, `${c}/${d}`, { ancla: "start", tam: 22, peso: "800", clase: "v-acento-t" });
  s1 += texto(xt, y0 + 64, `${d} columnas,`, { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 82, `${c} pintada${c === 1 ? "" : "s"}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c1 = svg(320, L + 24, `Barra cuadrada partida en ${d} columnas con ${c} pintadas: ${c}/${d}`, s1);

  // 2. Tentador: creer que multiplicar agranda. El resultado tendría que salirse de lo pintado.
  let s2 = columnas(c) + marco;
  const wc = (L * c) / d;
  s2 += tramoError(x0 - 2, y0 - 2, Math.min(L + 4, wc + 30), L + 4);
  s2 += tache(x0 + Math.min(L, wc + 28) - 10, y0 + 16, 8);
  s2 += texto(xt, y0 + 40, "¿más que", { ancla: "start", tam: 15, peso: "700", clase: "v-error-t" }) + texto(xt, y0 + 60, `${c}/${d}?`, { ancla: "start", tam: 15, peso: "700", clase: "v-error-t" });
  s2 += texto(xt, y0 + 92, "Tomas una", { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 110, "parte de lo", { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 128, "pintado: sale", { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 146, "menos.", { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c2 = svg(320, L + 24, `Multiplicar por ${a}/${b} no agranda: el resultado queda dentro de los ${c}/${d} pintados`, s2);

  // 3. La clave: b filas sobre lo pintado; a filas de las c columnas quedan pintadas dos veces.
  let s3 = columnas(c, 0.2);
  s3 += `<rect x="${x0}" y="${y0}" width="${r1(wc)}" height="${r1((L * a) / b)}" style="fill: var(--acento); fill-opacity: 0.7"/>`;
  for (let k = 1; k < b; k++) s3 += `<line x1="${x0}" y1="${r1(y0 + (L * k) / b)}" x2="${x0 + L}" y2="${r1(y0 + (L * k) / b)}" style="stroke: var(--tinta); stroke-width: 2"/>`;
  s3 += marco;
  s3 += texto(xt, y0 + 24, `${b} filas,`, { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 42, `tomas ${a}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
  s3 += texto(xt, y0 + 80, `${a} × ${c} = ${n}`, { ancla: "start", tam: 17, peso: "800", clase: "v-acento-t" });
  s3 += texto(xt, y0 + 100, "pintados", { ancla: "start", tam: 14, clase: "v-suave-t" }) + texto(xt, y0 + 118, "dos veces", { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c3 = svg(320, L + 24, `${a} de ${b} filas sobre las ${c} columnas: ${n} cuadritos pintados dos veces`, s3);

  // 4. Comprueba: ese pedazo es n de m cuadritos; y es menos que c/d.
  let s4 = "";
  for (let i = 0; i < b; i++) for (let j = 0; j < d; j++) {
    const dentro = i < a && j < c;
    s4 += `<rect x="${r1(x0 + (L * j) / d)}" y="${r1(y0 + (L * i) / b)}" width="${r1(L / d)}" height="${r1(L / b)}" style="fill: var(${dentro ? "--bien" : "--superficie"}); fill-opacity: ${dentro ? 0.55 : 1}; stroke: var(--tinta-suave); stroke-width: 1"/>`;
  }
  s4 += marco;
  s4 += texto(xt, y0 + 30, `${n} de ${m}`, { ancla: "start", tam: 17, peso: "800", clase: "v-bien-t" });
  s4 += texto(xt, y0 + 50, "cuadritos", { ancla: "start", tam: 14, clase: "v-suave-t" });
  s4 += texto(xt, y0 + 88, `= ${res}`, { ancla: "start", tam: 20, peso: "800", clase: "v-bien-t" }) + palomita(xt + 100, y0 + 82);
  s4 += texto(xt, y0 + 118, `y ${res} < ${c}/${d}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c4 = svg(320, L + 24, `${a}/${b} × ${c}/${d} = ${n}/${m}${g > 1 ? ` = ${res}` : ""}`, s4);

  return historia(`Cómo se ve ${a}/${b} × ${c}/${d}`, [
    { texto: `${f(`${a}/${b} × ${c}/${d}`)} se lee «${f(`${a}/${b}`)} de ${f(`${c}/${d}`)}». Primero ${f(`${c}/${d}`)} de una barra de amaranto: ${f(d)} columnas, ${f(c)} pintadas.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Pensar que multiplicar siempre agranda. Pero vas a tomar solo una parte de lo pintado: el resultado cabe dentro de ${f(`${c}/${d}`)}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Ahora ${f(`${a}/${b}`)} de eso: parte la barra en ${f(b)} filas y quédate con ${f(a)}. Lo pintado dos veces son ${f(`${a} × ${c} = ${n}`)} cuadritos.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `La barra quedó en ${f(`${b} × ${d} = ${m}`)} cuadritos iguales y tomaste ${f(n)}: ${f(`${a}/${b} × ${c}/${d} = ${n}/${m}${g > 1 ? ` = ${res}` : ""}`)}. Es menos que ${f(`${c}/${d}`)}, como debía.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M7: a/b a porcentaje. La barra entera vale 100 %; cada pedazo, 100 ÷ b.
// ---------------------------------------------------------------------------------------------------------
export function historiaM7(a, b, pct) {
  const x0 = 20, W = 280, yb = 30, hb = 34;
  const q = 100 / b;
  const qTxt = num(Math.round(q * 10) / 10);
  const pctTxt = `${num(pct)} %`;
  const pegado = Number(`${a}${b}`);
  const escala = (y, marcas = [0, 25, 50, 75, 100]) => {
    let s = linea(x0, y, x0 + W, y);
    for (let t = 0; t <= 100; t += 10) s += linea(x0 + (W * t) / 100, y - (t % 50 ? 4 : 7), x0 + (W * t) / 100, y + (t % 50 ? 4 : 7));
    for (const t of marcas) s += texto(x0 + (W * t) / 100, y + 24, `${t} %`, { tam: 14, clase: "v-suave-t" });
    return s;
  };

  // 1. La barra que vale 100 %, partida en b, con a pintados.
  let s1 = texto(x0 + W / 2, 18, "toda la barra = 100 %", { tam: 14, peso: "700", clase: "v-suave-t" });
  s1 += barra(x0, yb, W, hb, b, a);
  s1 += texto(x0 + (W * a) / b / 2, yb + hb + 24, `${a}/${b}`, { tam: 17, peso: "800", clase: "v-acento-t" });
  const c1 = svg(320, yb + hb + 34, `Barra de 100 % partida en ${b} pedazos con ${a} pintados`, s1);

  // 2. Tentador: pegar los números. Sobre la escala, la marca no coincide con lo pintado.
  const ye = yb + hb + 34;
  let s2 = barra(x0, yb, W, hb, b, a) + escala(ye);
  s2 += linea(x0 + (W * a) / b, yb + hb, x0 + (W * a) / b, ye - 8, "v-guia");
  if (pegado <= 100) {
    const xp = x0 + (W * pegado) / 100;
    s2 += `<line x1="${r1(xp)}" y1="${yb - 8}" x2="${r1(xp)}" y2="${ye}" style="stroke: var(--error); stroke-width: 3; stroke-dasharray: 6 4"/>`;
    s2 += texto(xp, yb - 13, `«${pegado} %»`, { tam: 15, peso: "800", clase: "v-error-t", ancla: xp > x0 + W - 30 ? "end" : xp < x0 + 30 ? "start" : "middle" });
    s2 += tache(xp, ye, 7);
  } else {
    s2 += flecha(x0 + W - 70, yb - 12, x0 + W + 8, yb - 12, "--error", { punteada: true }) + tache(x0 + W - 4, yb + hb / 2, 9);
    s2 += texto(x0 + W - 76, yb - 7, `«${pegado} %» se sale`, { tam: 15, peso: "800", clase: "v-error-t", ancla: "end" });
  }
  const c2 = svg(320, ye + 34, `Pegar ${a} y ${b} da ${pegado} %, que no coincide con lo pintado`, s2);

  // 3. La clave: cada pedazo vale 100 ÷ b; a pedazos valen a × eso.
  let s3 = barra(x0, yb, W, hb, b, a);
  for (let k = 0; k < b; k++) s3 += texto(x0 + (W * (k + 0.5)) / b, yb + hb / 2 + 5, qTxt, { tam: b > 6 ? 13 : 15, peso: k < a ? "700" : "", clase: k < a ? "v-t" : "v-suave-t" });
  const xa = x0 + (W * a) / b;
  s3 += `<path d="M ${x0 + 1} ${yb + hb + 8} v 8 H ${r1(xa - 1)} v -8" style="fill: none; stroke: var(--acento); stroke-width: 2.5"/>`;
  s3 += texto(x0, yb + hb + 40, `${a} × ${qTxt} = ${pctTxt}`, { ancla: "start", tam: 17, peso: "800", clase: "v-acento-t" });
  s3 += texto(x0 + W / 2, 18, `cada pedazo: 100 ÷ ${b} = ${qTxt} %`, { tam: 14, peso: "700", clase: "v-suave-t" });
  const c3 = svg(320, yb + hb + 50, `Cada pedazo vale ${qTxt} %; ${a} pedazos valen ${pct} %`, s3);

  // 4. Comprueba con la división: a ÷ b como decimal, en centésimos, sobre la escala.
  const xp = x0 + (W * pct) / 100;
  let s4 = barra(x0, yb, W, hb, b, a, { color: "--bien" }) + escala(ye);
  s4 += linea(xp, yb + hb, xp, ye - 8, "v-guia") + `<circle cx="${r1(xp)}" cy="${ye}" r="7" class="v-punto-bien"/>`;
  s4 += texto(xp, yb - 10, pctTxt, { tam: 16, peso: "800", clase: "v-bien-t", ancla: xp > x0 + W - 30 ? "end" : xp < x0 + 30 ? "start" : "middle" });
  s4 += texto(x0, ye + 52, `${a} ÷ ${b} = ${decimal(a / b)} = ${num(pct)}/100`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + W - 10, ye + 46);
  const c4 = svg(320, ye + 62, `${a} ÷ ${b} = ${decimal(a / b)}, ${pct} de cada 100`, s4);

  return historia(`Cómo se ve ${a}/${b} en porcentaje`, [
    { texto: `${f(`${a}/${b}`)} es partir algo en ${f(b)} pedazos iguales y tomar ${f(a)}. Piensa en una barra que vale ${f("100 %")}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Pegar los números: ${f(`${a}/${b}`)} como «${f(`${pegado} %`)}». Sobre la escala, esa marca ${pegado > 100 ? "se sale de la barra entera" : pegado > pct ? "va más allá de lo pintado" : "se queda antes de lo pintado"}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Cada pedazo vale ${f(`100 ÷ ${b} = ${qTxt} %`)}. Tomas ${f(a)} pedazo${a === 1 ? "" : "s"}: ${f(`${a} × ${qTxt} = ${pctTxt}`)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Con la división: ${f(`${a} ÷ ${b} = ${decimal(a / b)}`)}, que es ${f(`${num(pct)} de cada 100`)}. La marca cae justo donde termina lo pintado.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M6: ¿qué es más, p1/p2 o q1/q2 de algo del mismo tamaño? Pedazos del mismo tamaño para comparar.
// ---------------------------------------------------------------------------------------------------------
export function historiaM6(p1, p2, q1, q2, cosa = "de un pastel") {
  const L = mcm(p2, q2);
  const P = (p1 * L) / p2, Q = (q1 * L) / q2;
  const mayorP = P > Q;
  const [gana, pierde] = mayorP ? [`${p1}/${p2}`, `${q1}/${q2}`] : [`${q1}/${q2}`, `${p1}/${p2}`];
  const x0 = 58, W = 246, h = 32, ya = 14, yb = 66;
  const nombre = (y, t, clase = "v-t") => texto(x0 - 10, y + h / 2 + 6, t, { ancla: "end", tam: 16, peso: "800", clase });
  const objeto = cosa.replace(/^de (una|un) /, "");
  const objetos = objeto === "pastel" ? "pasteles" : objeto.replace(/^(\S+)/, "$1s");

  // 1. Los dos pedazos del mismo objeto.
  let s1 = nombre(ya, `${p1}/${p2}`) + barra(x0, ya, W, h, p2, p1) + nombre(yb, `${q1}/${q2}`) + barra(x0, yb, W, h, q2, q1, { color: "--bien" });
  const c1 = svg(320, yb + h + 10, `Dos ${objetos} iguales: ${p1}/${p2} y ${q1}/${q2}`, s1);

  // 2. Tentador: comparar solo los números de arriba (o los de abajo). Las piezas no son del mismo tamaño.
  const porArriba = p1 !== q1;
  let s2 = nombre(ya, `${p1}/${p2}`) + barra(x0, ya, W, h, p2, p1, { opac: 0.25 }) + nombre(yb, `${q1}/${q2}`) + barra(x0, yb, W, h, q2, q1, { color: "--bien", opac: 0.25 });
  s2 += tramoError(x0, ya, W / p2, h) + tramoError(x0, yb, W / q2, h);
  s2 += texto(x0 + W / p2 + 8, ya + h / 2 + 6, `1/${p2}`, { ancla: "start", tam: 15, peso: "800", clase: "v-error-t" });
  s2 += texto(x0 + W / q2 + 8, yb + h / 2 + 6, `1/${q2}`, { ancla: "start", tam: 15, peso: "800", clase: "v-error-t" });
  s2 += texto(x0 + W / 2, yb + h + 26, `pedazos de distinto tamaño`, { tam: 14, peso: "700", clase: "v-error-t" });
  const c2 = svg(320, yb + h + 36, `Un pedazo de ${p2}avos no mide lo mismo que uno de ${q2}avos`, s2);

  // 3. La clave: los dos en L-avos.
  let s3 = nombre(ya, `${P}/${L}`, "v-acento-t") + barra(x0, ya, W, h, L, P) + nombre(yb, `${Q}/${L}`, "v-bien-t") + barra(x0, yb, W, h, L, Q, { color: "--bien" });
  s3 += texto(x0 + W / 2, yb + h + 26, `todo en ${L}avos: pedazos iguales`, { tam: 14, peso: "700", clase: "v-suave-t" });
  const c3 = svg(320, yb + h + 36, `${p1}/${p2} = ${P}/${L} y ${q1}/${q2} = ${Q}/${L}`, s3);

  // 4. Comprueba: lo que sobra en uno de los dos.
  const xg = x0 + (W * Math.min(P, Q)) / L, xd = x0 + (W * Math.max(P, Q)) / L;
  let s4 = nombre(ya, `${p1}/${p2}`) + barra(x0, ya, W, h, L, P) + nombre(yb, `${q1}/${q2}`) + barra(x0, yb, W, h, L, Q, { color: "--bien" });
  s4 += `<line x1="${r1(xg)}" y1="${ya - 6}" x2="${r1(xg)}" y2="${yb + h + 6}" style="stroke: var(--tinta); stroke-width: 2; stroke-dasharray: 4 3"/>`;
  const yMas = mayorP ? ya : yb;
  s4 += `<rect x="${r1(xg)}" y="${yMas - 3}" width="${r1(xd - xg)}" height="${h + 6}" rx="3" style="fill: none; stroke: var(--bien); stroke-width: 3"/>`;
  s4 += texto(x0, yb + h + 28, `${gana} es más por ${Math.abs(P - Q)}/${L}`, { ancla: "start", tam: 15, peso: "800", clase: "v-bien-t" }) + palomita(x0 + W - 10, yb + h + 22);
  const c4 = svg(320, yb + h + 38, `${gana} es más que ${pierde} por ${Math.abs(P - Q)}/${L}`, s4);

  const tentador = porArriba
    ? `Ver solo los números de arriba: «${f(Math.max(p1, q1))} es más que ${f(Math.min(p1, q1))}». Pero un pedazo de ${f(`1/${p2}`)} no mide lo mismo que uno de ${f(`1/${q2}`)}.`
    : `Ver solo los de abajo: «${f(Math.max(p2, q2))} es más que ${f(Math.min(p2, q2))}». Pero más pedazos quiere decir pedazos más chicos: ${f(`1/${Math.max(p2, q2)}`)} es menor.`;
  return historia(`¿Qué es más: ${p1}/${p2} o ${q1}/${q2}?`, [
    { texto: `Dos ${objetos} del mismo tamaño: de uno tomas ${f(`${p1}/${p2}`)} y del otro ${f(`${q1}/${q2}`)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: tentador, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Pártelos en pedazos del mismo tamaño, ${f(`${L}avos`)}: ${f(`${p1}/${p2} = ${P}/${L}`)} y ${f(`${q1}/${q2} = ${Q}/${L}`)}. Ahora sí se cuentan.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `${f(Math.max(P, Q))} pedazos contra ${f(Math.min(P, Q))}: es más ${f(gana)} ${cosa}. La diferencia es ${f(`${Math.abs(P - Q)}/${L}`)}.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M8: a/b + c/d. Pedazos del mismo tamaño (el denominador b × d, como dice la solución), y luego se juntan.
// ---------------------------------------------------------------------------------------------------------
export function historiaM8(a, b, c, d) {
  const m = b * d, A = a * d, C = c * b, n = A + C, g = mcd(n, m);
  const res = g > 1 ? `${n / g}/${m / g}` : `${n}/${m}`;
  const mal = `${a + c}/${b + d}`;
  const x0 = 58, W = 246, h = 30, ya = 12, yb = 58, yc = 104;
  const nombre = (y, t, clase = "v-t") => texto(x0 - 10, y + h / 2 + 6, t, { ancla: "end", tam: 16, peso: "800", clase });
  const grande = a / b >= c / d ? [a, b] : [c, d];

  // 1. Los dos pedazos.
  let s1 = nombre(ya, `${a}/${b}`) + barra(x0, ya, W, h, b, a) + nombre(yb, `${c}/${d}`) + barra(x0, yb, W, h, d, c, { color: "--bien" });
  const c1 = svg(320, yb + h + 12, `Dos barras: ${a}/${b} y ${c}/${d}`, s1);

  // 2. Tentador: sumar arriba y abajo. Da menos que el pedazo más grande solo.
  let s2 = nombre(ya, `${grande[0]}/${grande[1]}`) + barra(x0, ya, W, h, grande[1], grande[0], { color: grande[1] === b && grande[0] === a ? "--acento" : "--bien" });
  s2 += nombre(yb, mal, "v-error-t") + barra(x0, yb, W, h, b + d, a + c, { color: "--error", opac: 0.35 });
  const xg = x0 + (W * grande[0]) / grande[1];
  s2 += `<line x1="${r1(xg)}" y1="${ya - 4}" x2="${r1(xg)}" y2="${yb + h + 4}" style="stroke: var(--tinta); stroke-width: 2; stroke-dasharray: 4 3"/>`;
  s2 += tache(x0 + (W * (a + c)) / (b + d) - 12, yb + h / 2, 8);
  s2 += texto(x0, yb + h + 26, `${mal} es menos que ${grande[0]}/${grande[1]} solo`, { ancla: "start", tam: 15, peso: "700", clase: "v-error-t" });
  const c2 = svg(320, yb + h + 36, `${a + c}/${b + d} es menos que ${grande[0]}/${grande[1]}: juntando no puede quedar menos`, s2);

  // 3. La clave: las dos barras en m-avos.
  let s3 = nombre(ya, `${A}/${m}`, "v-acento-t") + barra(x0, ya, W, h, m, A) + nombre(yb, `${C}/${m}`, "v-bien-t") + barra(x0, yb, W, h, m, C, { color: "--bien" });
  s3 += texto(x0 + W / 2, yb + h + 26, `las dos en ${m}avos: pedazos iguales`, { tam: 14, peso: "700", clase: "v-suave-t" });
  const c3 = svg(320, yb + h + 36, `${a}/${b} = ${A}/${m} y ${c}/${d} = ${C}/${m}`, s3);

  // 4. Comprueba: se juntan en una barra; los de abajo no se suman.
  let s4 = nombre(ya, `${A}/${m}`, "v-acento-t") + barra(x0, ya, W, h, m, A, { divisiones: false }) + nombre(yb, `${C}/${m}`, "v-bien-t") + barra(x0, yb, W, h, m, C, { color: "--bien", divisiones: false });
  s4 += nombre(yc, `${n}/${m}`) + barra(x0, yc, W, h, m, A, { divisiones: false }) + barra(x0, yc, W, h, m, C, { color: "--bien", desde: A });
  s4 += texto(x0, yc + h + 26, `${n}/${m}${g > 1 ? ` = ${res}` : ""}`, { ancla: "start", tam: 17, peso: "800", clase: "v-bien-t" }) + palomita(x0 + 130, yc + h + 20);
  const c4 = svg(320, yc + h + 36, `${A}/${m} + ${C}/${m} = ${n}/${m}${g > 1 ? ` = ${res}` : ""}`, s4);

  return historia(`Cómo se suma ${a}/${b} + ${c}/${d}`, [
    { texto: `Juntas ${f(`${a}/${b}`)} de una barra con ${f(`${c}/${d}`)} de otra igual. Los pedazos no son del mismo tamaño.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Sumar arriba y abajo: ${f(`${a}/${b} + ${c}/${d} = ${mal}`)}. Pero ${f(mal)} es menos que ${f(`${grande[0]}/${grande[1]}`)} solo: al juntar no puede quedar menos.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Pártelas en pedazos iguales, ${f(`${m}avos`)}: ${f(`${a}/${b} = ${A}/${m}`)} y ${f(`${c}/${d} = ${C}/${m}`)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Junta los pedazos: ${f(`${A} + ${C} = ${n}`)} de ${f(m)}, ${f(`${n}/${m}${g > 1 ? ` = ${res}` : ""}`)}. El ${f(m)} no se suma: dice el tamaño de cada pedazo.`, svg: c4 },
  ]);
}
