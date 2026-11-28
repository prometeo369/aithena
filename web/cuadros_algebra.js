// cuadros_algebra.js: historias en cuadros de M4 (un decimal entre dos), M13 (el igual como balanza),
// M14 (la expresión del taxi) y M16 (la tabla que sigue igual). Mismo formato que cuadros.js: el problema con
// sus objetos, la jugada tentadora y lo que el dibujo le hace, la clave, y la comprobación.

import { historia, svg, texto, caja, linea, flecha, salto, tache, palomita, f, num, MENOS, r1 } from "./cuadros.js";

// ---------------------------------------------------------------------------------------------------------
// M4: ¿qué número está entre a.b y a.(b+1)? La respuesta es a.b5.
// ---------------------------------------------------------------------------------------------------------

/** Recta de a a a + 1 en décimos con el tramo de a.b a a.(b+1) resaltado. */
function rectaDecimos(a, b, y) {
  const x0 = 22, x1 = 298;
  const X = (t) => x0 + ((x1 - x0) * t) / 10;
  let s = linea(x0, y, x1, y);
  for (let t = 0; t <= 10; t++) s += linea(X(t), y - (t % 10 ? 6 : 9), X(t), y + (t % 10 ? 6 : 9));
  s += `<line x1="${r1(X(b))}" y1="${y}" x2="${r1(X(b + 1))}" y2="${y}" style="stroke: var(--acento); stroke-width: 7; stroke-linecap: round"/>`;
  if (b > 1) s += texto(X(0), y + 28, String(a), { tam: 15, peso: "700", clase: "v-suave-t" });
  if (b + 1 < 9) s += texto(X(10), y + 28, String(a + 1), { tam: 15, peso: "700", clase: "v-suave-t" });
  s += texto(X(b) - 4, y + 28, `${a}.${b}`, { tam: 15, peso: "700", clase: "v-acento-t", ancla: "end" });
  s += texto(X(b + 1) + 4, y + 28, `${a}.${b + 1}`, { tam: 15, peso: "700", clase: "v-acento-t", ancla: "start" });
  return { s, X };
}

/** Tabla de columnas para comparar decimales: unidades . décimos centésimos, con la columna de décimos marcada. */
function columnasDecimales(filas, { y0 = 34, marcar = 1, clases = [] } = {}) {
  // filas: [["3", "6", "5"], ...]; columnas en x: unidades, punto, décimos, centésimos.
  const xs = [118, 146, 174, 210], ancho = 32, alto = 30;
  let s = texto(xs[2], y0 - 12, "déc.", { tam: 14, clase: "v-suave-t" }) + texto(xs[3], y0 - 12, "cent.", { tam: 14, clase: "v-suave-t" });
  s += caja(xs[2] - 18, y0 - 4, 36, filas.length * (alto + 6) + 2, "v-acento", 6);
  filas.forEach((fila, i) => {
    const y = y0 + i * (alto + 6) + alto / 2 + 6;
    const clase = clases[i] ?? "v-t";
    s += texto(xs[0], y, fila[0], { tam: 18, peso: "700", clase });
    s += texto(xs[1], y, ".", { tam: 18, peso: "700", clase });
    s += texto(xs[2], y, fila[1], { tam: 18, peso: "700", clase: i === marcar ? clase : clase });
    s += texto(xs[3], y, fila[2], { tam: 18, peso: "700", clase });
  });
  return { s, alto: filas.length * (alto + 6), xs, ancho };
}

export function historiaM4(a, b) {
  const lo = `${a}.${b}`, hi = `${a}.${b + 1}`, medio = `${a}.${b}5`;
  const lo0 = `${lo}0`, hi0 = `${hi}0`;

  // 1. En la recta de décimos son rayas vecinas.
  const r1d = rectaDecimos(a, b, 34);
  const c1 = svg(320, 74, `Recta de ${a} a ${a + 1} en décimos: ${lo} y ${hi} son rayas vecinas`, r1d.s);

  // 2. Lo tentador: leer «${b}5» como sesenta y tantos y creer que gana a ${b + 1}.
  const col2 = columnasDecimales([[String(a), String(b), "5"], [String(a), String(b + 1), "0"]], { clases: ["v-error-t", "v-t"] });
  let s2 = texto(16, 20, `${b}5 > ${b + 1}`, { ancla: "start", tam: 16, peso: "700", clase: "v-error-t" }) + linea(14, 15, 70, 15, "v-flecha-error");
  s2 += col2.s;
  const yc = 34 + col2.alto + 22;
  s2 += texto(300, yc, `décimos: ${b} < ${b + 1}`, { ancla: "end", tam: 15, peso: "700", clase: "v-bien-t" });
  s2 += texto(18, yc, `${medio} < ${hi}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" });
  const c2 = svg(320, yc + 10, `${medio} contra ${hi} columna por columna: en los décimos ${b} es menor que ${b + 1}`, s2);

  // 3. La clave: con un cero de más, el tramo se parte en centésimos.
  const yA = 26, yB = 96, x0 = 22, x1 = 298;
  const XA = (t) => x0 + ((x1 - x0) * t) / 10;
  let s3 = linea(x0, yA, x1, yA);
  for (let t = 0; t <= 10; t++) s3 += linea(XA(t), yA - 5, XA(t), yA + 5);
  s3 += `<line x1="${r1(XA(b))}" y1="${yA}" x2="${r1(XA(b + 1))}" y2="${yA}" style="stroke: var(--acento); stroke-width: 7; stroke-linecap: round"/>`;
  s3 += linea(XA(b), yA + 8, x0, yB - 12, "v-guia") + linea(XA(b + 1), yA + 8, x1, yB - 12, "v-guia");
  s3 += `<line x1="${x0}" y1="${yB}" x2="${x1}" y2="${yB}" style="stroke: var(--acento); stroke-width: 2.5"/>`;
  for (let t = 0; t <= 10; t++) s3 += linea(x0 + ((x1 - x0) * t) / 10, yB - (t % 10 ? 6 : 10), x0 + ((x1 - x0) * t) / 10, yB + (t % 10 ? 6 : 10));
  s3 += texto(x0, yB + 28, lo0, { tam: 15, peso: "700", ancla: "start", clase: "v-acento-t" }) + texto(x1, yB + 28, hi0, { tam: 15, peso: "700", ancla: "end", clase: "v-acento-t" });
  s3 += texto(160, yB + 28, "10 centésimos", { tam: 14, clase: "v-suave-t" });
  const c3 = svg(320, yB + 38, `Con lupa, el tramo de ${lo0} a ${hi0} se parte en 10 centésimos`, s3);

  // 4. Comprueba: el de en medio, en su lugar, y ordenado columna por columna.
  let s4 = `<line x1="${x0}" y1="26" x2="${x1}" y2="26" style="stroke: var(--acento); stroke-width: 2.5"/>`;
  for (let t = 0; t <= 10; t++) s4 += linea(x0 + ((x1 - x0) * t) / 10, 26 - (t % 5 ? 6 : 10), x0 + ((x1 - x0) * t) / 10, 26 + (t % 5 ? 6 : 10));
  s4 += texto(x0, 54, lo0, { tam: 15, peso: "700", ancla: "start" }) + texto(x1, 54, hi0, { tam: 15, peso: "700", ancla: "end" });
  s4 += `<circle cx="160" cy="26" r="8" class="v-punto-bien"/>` + texto(160, 54, medio, { tam: 16, peso: "700", clase: "v-bien-t" });
  s4 += texto(150, 88, `${lo0} < ${medio} < ${hi0}`, { tam: 16, peso: "700", clase: "v-bien-t" }) + palomita(282, 83);
  const c4 = svg(320, 100, `${medio} está a la mitad, entre ${lo0} y ${hi0}`, s4);

  return historia(`Qué número está entre ${lo} y ${hi}`, [
    { texto: `En la recta de ${f(a)} a ${f(a + 1)}, ${f(lo)} y ${f(hi)} son rayas vecinas. Parece que entre ellas no cabe nada.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Leer ${f(medio)} como «${b}5» y creer que es más que ${f(hi)} porque ${f(`${b}5 > ${b + 1}`)}. Columna por columna, los décimos mandan: ${f(`${b} < ${b + 1}`)}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Agrega un cero: ${f(`${lo} = ${lo0}`)} y ${f(`${hi} = ${hi0}`)}. Con lupa, ese tramo se parte en ${f(10)} centésimos: sí caben números.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `${f(medio)} cae justo a la mitad del tramo: ${f(`${lo0} < ${medio} < ${hi0}`)}. Está entre los dos, como pide la pregunta.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M13: a + b = □ + c. El igual es una balanza: los dos lados pesan lo mismo.
// ---------------------------------------------------------------------------------------------------------

/**
 * Balanza de platos sobre postes. izq y der: [{ t, clase, claseT }]. incl en grados: positivo, baja el lado
 * derecho. sumas: [texto izquierdo, texto derecho, clase] que van sobre cada plato.
 */
function balanza(izq, der, { incl = 0, sumas = null, yb = 104 } = {}) {
  const cx = 160, ex = 100;
  const ang = (incl * Math.PI) / 180;
  const dx = ex * Math.cos(ang), dy = ex * Math.sin(ang);
  const L = [cx - dx, yb - dy], R = [cx + dx, yb + dy];
  let s = `<polygon points="${cx - 16},${yb + 40} ${cx + 16},${yb + 40} ${cx},${yb + 2}" class="v-suave"/>`;
  s += linea(cx - 46, yb + 40, cx + 46, yb + 40, "v-viga");
  s += linea(L[0], L[1], R[0], R[1], "v-viga");
  s += `<circle cx="${cx}" cy="${yb}" r="4" class="v-punto-neutro"/>`;
  const plato = ([px, py], bloques, suma, claseSuma) => {
    const yt = py - 24;
    let t = linea(px, py, px, yt, "v-viga") + linea(px - 54, yt, px + 54, yt, "v-viga");
    const bw = 46, gap = 4, tot = bloques.length * bw + (bloques.length - 1) * gap;
    bloques.forEach((bl, i) => {
      const x = px - tot / 2 + i * (bw + gap);
      t += caja(x, yt - 32, bw, 30, bl.clase ?? "v-neutro", 5) + texto(x + bw / 2, yt - 11, bl.t, { tam: 16, peso: "700", clase: bl.claseT ?? "v-t" });
    });
    if (suma) t += texto(px, yt - 42, suma, { tam: 15, peso: "700", clase: claseSuma ?? "v-t" });
    return t;
  };
  s += plato(L, izq, sumas?.[0], sumas?.[2]) + plato(R, der, sumas?.[1], sumas?.[3] ?? sumas?.[2]);
  return s;
}

export function historiaM13(a, b, c) {
  const total = a + b, resp = total - c;

  // 1. La ecuación como balanza nivelada.
  const s1 = balanza([{ t: String(a) }, { t: String(b) }], [{ t: "", clase: "v-hueco v-punteado" }, { t: String(c) }]);
  const c1 = svg(320, 152, `Balanza nivelada: ${a} + ${b} de un lado, un cuadro + ${c} del otro`, s1);

  // 2. Lo tentador: poner a + b en el cuadro. El lado derecho pesa de más y la balanza se cae.
  let s2 = balanza([{ t: String(a) }, { t: String(b) }], [{ t: String(total), clase: "v-error", claseT: "v-error-t" }, { t: String(c) }],
    { incl: 9, sumas: [`= ${total}`, `= ${total + c}`, "v-t", "v-error-t"] });
  s2 += tache(296, 140, 8);
  const c2 = svg(320, 152, `Con ${total} en el cuadro, el lado derecho pesa ${total + c} y la balanza se inclina`, s2);

  // 3. La clave: lo que pesa la izquierda, menos lo que ya hay en la derecha. Dos cintas del mismo largo.
  const x0 = 22, W = 276, h = 34, wa = (W * a) / total, wc = (W * c) / total;
  let s3 = caja(x0 + 1.5, 10, wa - 3, h, "v-neutro", 5) + texto(x0 + wa / 2, 10 + h / 2 + 6, String(a), { tam: 16, peso: "700" });
  s3 += caja(x0 + wa + 1.5, 10, W - wa - 3, h, "v-neutro", 5) + texto(x0 + wa + (W - wa) / 2, 10 + h / 2 + 6, String(b), { tam: 16, peso: "700" });
  s3 += caja(x0 + 1.5, 10 + h + 10, W - wc - 3, h, "v-acento v-punteado", 5) + texto(x0 + (W - wc) / 2, 10 + h + 10 + h / 2 + 6, `□ = ${resp}`, { tam: 16, peso: "700", clase: "v-acento-t" });
  s3 += caja(x0 + W - wc + 1.5, 10 + h + 10, wc - 3, h, "v-neutro", 5) + texto(x0 + W - wc / 2, 10 + h + 10 + h / 2 + 6, String(c), { tam: 16, peso: "700" });
  s3 += texto(x0, 10 + 2 * h + 36, `□ = ${total} ${MENOS} ${c} = ${resp}`, { ancla: "start", tam: 16, peso: "700" });
  const c3 = svg(320, 2 * h + 50, `${a} + ${b} = ${total}; al cuadro le falta ${total} − ${c} = ${resp}`, s3);

  // 4. Comprueba: con resp en el cuadro, la balanza queda nivelada.
  let s4 = balanza([{ t: String(a) }, { t: String(b) }], [{ t: String(resp), clase: "v-bien", claseT: "v-bien-t" }, { t: String(c) }],
    { sumas: [`= ${total}`, `= ${total}`, "v-bien-t"] });
  s4 += palomita(160, 30, 10);
  const c4 = svg(320, 152, `Con ${resp} en el cuadro, los dos lados pesan ${total}`, s4);

  return historia(`Qué va en el cuadro de ${a} + ${b} = □ + ${c}`, [
    { texto: `El signo ${f("=")} es una balanza: de un lado ${f(`${a} + ${b}`)}, del otro ${f(`□ + ${c}`)}. Tiene que quedar nivelada.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Escribir ${f(total)} en el cuadro, como si el igual dijera «aquí va el resultado». A la derecha pesaría ${f(`${total} + ${c} = ${total + c}`)} y la balanza se cae.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `La izquierda pesa ${f(`${a} + ${b} = ${total}`)}. A la derecha ya hay ${f(c)}: al cuadro le falta lo que separa ${f(c)} de ${f(total)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Con ${f(resp)} en el cuadro: ${f(`${a} + ${b} = ${total}`)} y ${f(`${resp} + ${c} = ${total}`)}. La balanza queda nivelada.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M14: el taxi cobra fijo al subir y km por cada kilómetro. La expresión es fijo + km·x.
// ---------------------------------------------------------------------------------------------------------

/** Un taxi chico, de lado, con la punta en x. */
function taxi(x, y) {
  return caja(x - 34, y - 16, 34, 14, "v-acento", 4) + caja(x - 27, y - 26, 18, 11, "v-acento", 3) +
    `<circle cx="${r1(x - 26)}" cy="${r1(y - 1)}" r="4.5" class="v-punto-neutro"/><circle cx="${r1(x - 8)}" cy="${r1(y - 1)}" r="4.5" class="v-punto-neutro"/>`;
}

export function historiaM14(fijo, km) {
  const n = 3;

  // 1. El viaje de 3 km: el banderazo al subir y un cobro por cada kilómetro.
  const x0 = 26, x1 = 300, yR = 92, seg = (x1 - x0 - 70) / n;
  const KX = (k) => x0 + 70 + k * seg;
  let s1 = linea(x0, yR, x1, yR, "v-viga");
  s1 += caja(x0 - 4, yR - 40, 66, 30, "v-acento", 5) + texto(x0 + 29, yR - 19, `$${fijo}`, { tam: 16, peso: "700", clase: "v-acento-t" });
  s1 += texto(x0 + 29, yR - 48, "al subir", { tam: 14, clase: "v-suave-t" });
  for (let k = 0; k <= n; k++) s1 += linea(KX(k), yR - 6, KX(k), yR + 6) + texto(KX(k), yR + 24, `${k} km`, { tam: 14, clase: "v-suave-t" });
  for (let k = 0; k < n; k++) s1 += caja(KX(k) + 4, yR - 34, seg - 8, 26, "v-bien", 5) + texto(KX(k) + seg / 2, yR - 16, `+$${km}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  s1 += taxi(KX(n) + 2, yR - 40);
  s1 += texto(x0 - 4, yR + 52, `${fijo} + ${km} + ${km} + ${km} = $${num(fijo + n * km)}`, { ancla: "start", tam: 16, peso: "700" });
  const c1 = svg(320, yR + 62, `Viaje de ${n} km: $${fijo} al subir y $${km} por cada kilómetro, $${fijo + n * km} en total`, s1);

  // 2. Lo tentador: (fijo + km)·x cobra el banderazo en cada kilómetro.
  let s2 = linea(x0, yR, x1, yR, "v-viga");
  for (let k = 0; k <= n; k++) s2 += linea(KX(k), yR - 6, KX(k), yR + 6) + texto(KX(k), yR + 24, `${k} km`, { tam: 14, clase: "v-suave-t" });
  for (let k = 0; k < n; k++) {
    s2 += caja(KX(k) + 4, yR - 66, seg - 8, 28, "v-error", 5) + texto(KX(k) + seg / 2, yR - 47, `$${fijo}`, { tam: 15, peso: "700", clase: "v-error-t" });
    s2 += caja(KX(k) + 4, yR - 34, seg - 8, 26, "v-bien", 5) + texto(KX(k) + seg / 2, yR - 16, `$${km}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  }
  s2 += texto(x0 + 30, yR - 40, `(${fijo} + ${km})x`, { tam: 15, peso: "700", clase: "v-error-t" });
  s2 += texto(x0 - 4, yR + 52, `${fijo + km} × ${n} = $${num((fijo + km) * n)}`, { ancla: "start", tam: 16, peso: "700", clase: "v-error-t" }) + tache(196, yR + 46, 8);
  s2 += texto(300, yR + 52, `no $${num(fijo + n * km)}`, { ancla: "end", tam: 15, peso: "700", clase: "v-bien-t" });
  const c2 = svg(320, yR + 62, `Con (${fijo} + ${km})x se cobran $${fijo} en cada kilómetro: ${(fijo + km) * n} pesos en vez de ${fijo + n * km}`, s2);

  // 3. La clave: lo que no cambia y lo que crece con los kilómetros.
  const bx = 70, unidad = 150 / (fijo + n * km), alto = 26, paso = 34;
  const wf = Math.max(44, fijo * unidad), wk = Math.max(30, km * unidad);
  let s3 = "";
  [1, 2, 3].forEach((k, i) => {
    const y = 8 + i * paso;
    s3 += texto(bx - 10, y + 19, `${k} km`, { ancla: "end", tam: 15, peso: "700" });
    s3 += caja(bx, y, wf - 3, alto, "v-acento", 4) + texto(bx + wf / 2, y + 18, String(fijo), { tam: 14, peso: "700", clase: "v-acento-t" });
    for (let j = 0; j < k; j++) s3 += caja(bx + wf + j * wk, y, wk - 3, alto, "v-bien", 4) + texto(bx + wf + j * wk + wk / 2, y + 18, String(km), { tam: 14, peso: "700", clase: "v-bien-t" });
  });
  const yx = 8 + 3 * paso + 8;
  s3 += texto(bx - 10, yx + 19, "x km", { ancla: "end", tam: 15, peso: "700" });
  s3 += caja(bx, yx, wf - 3, alto, "v-acento", 4) + texto(bx + wf / 2, yx + 18, String(fijo), { tam: 14, peso: "700", clase: "v-acento-t" });
  s3 += caja(bx + wf, yx, 3 * wk + 30, alto, "v-bien v-punteado", 4) + texto(bx + wf + (3 * wk + 30) / 2, yx + 18, `${km} · x`, { tam: 15, peso: "700", clase: "v-bien-t" });
  s3 += texto(bx + wf / 2, yx + alto + 22, "una vez", { tam: 14, clase: "v-acento-t", peso: "700" }) + texto(bx + wf + (3 * wk + 30) / 2, yx + alto + 22, "crece con x", { tam: 14, clase: "v-bien-t", peso: "700" });
  const c3 = svg(320, yx + alto + 32, `Los ${fijo} pesos no cambian; los ${km} pesos se repiten una vez por kilómetro: ${fijo} + ${km}x`, s3);

  // 4. Comprueba con dos viajes.
  let s4 = caja(70, 6, 180, 38, "v-bien", 8) + texto(160, 32, `${fijo} + ${km}x`, { tam: 20, peso: "800", clase: "v-bien-t" });
  s4 += texto(20, 72, `x = 1:  ${fijo} + ${km} × 1 = ${fijo + km}`, { ancla: "start", tam: 15, peso: "700" }) + palomita(290, 67);
  s4 += texto(20, 100, `x = 3:  ${fijo} + ${km} × 3 = ${fijo + 3 * km}`, { ancla: "start", tam: 15, peso: "700" }) + palomita(290, 95);
  const c4 = svg(320, 110, `${fijo} + ${km}x da ${fijo + km} con 1 km y ${fijo + 3 * km} con 3 km`, s4);

  return historia(`La expresión del taxi: $${fijo} al subir y $${km} por kilómetro`, [
    { texto: `El taxi cobra ${f(`$${fijo}`)} al subir, una sola vez, y ${f(`$${km}`)} por cada kilómetro. Un viaje de ${f(`${n} km`)} cuesta ${f(`$${num(fijo + n * km)}`)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Escribir ${f(`(${fijo} + ${km})x`)}. Eso cobra los ${f(`$${fijo}`)} en cada kilómetro: ${f(`$${num((fijo + km) * n)}`)} por el mismo viaje.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Lo que se repite va con la x: ${f(`$${km}`)} por kilómetro son ${f(`${km}x`)}. Lo que se paga una vez va solo: ${f(`${fijo} + ${km}x`)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Con ${f("x = 3")} da ${f(`$${num(fijo + 3 * km)}`)}, lo mismo que el viaje del cuadro 1. Con ${f("x = 1")}, ${f(`$${fijo + km}`)}.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M16: la tabla 1 → m + b, 2 → 2m + b, 3 → 3m + b. ¿Cuánto vale y cuando x es grande?
// ---------------------------------------------------------------------------------------------------------

/** Tabla de x y y. cols: [{ x, y, clase, claseY }] (x o y null para «…»). extra: fila roja opcional. */
function tabla(cols, { y0 = 30, extra = null, x0 = 44, cw = 44 } = {}) {
  const h = 32;
  let s = texto(20, y0 + 21, "x", { tam: 16, peso: "700" }) + texto(20, y0 + h + 8 + 21, "y", { tam: 16, peso: "700" });
  if (extra) s += texto(22, y0 + 2 * (h + 8) + 21, extra.etiqueta, { tam: 14, peso: "700", clase: "v-error-t" });
  cols.forEach((c, i) => {
    const cx = x0 + i * cw + cw / 2;
    if (c.x === null) {
      s += texto(cx, y0 + 21, "…", { tam: 16, clase: "v-suave-t" }) + texto(cx, y0 + h + 8 + 21, "…", { tam: 16, clase: "v-suave-t" });
      if (extra) s += texto(cx, y0 + 2 * (h + 8) + 21, "…", { tam: 16, clase: "v-error-t" });
      return;
    }
    s += caja(x0 + i * cw + 2, y0, cw - 4, h, c.clase ?? "v-neutro", 5) + texto(cx, y0 + 21, String(c.x), { tam: 15, peso: "700" });
    s += caja(x0 + i * cw + 2, y0 + h + 8, cw - 4, h, c.claseCaja ?? c.clase ?? "v-neutro", 5) + texto(cx, y0 + h + 8 + 21, c.y === "?" ? "?" : num(c.y), { tam: 15, peso: "700", clase: c.claseY ?? "v-t" });
    if (extra) {
      const v = extra.valores[i];
      if (v !== undefined) s += caja(x0 + i * cw + 2, y0 + 2 * (h + 8), cw - 4, h, "v-error", 5) + texto(cx, y0 + 2 * (h + 8) + 21, num(v), { tam: 15, peso: "700", clase: "v-error-t" });
    }
  });
  return s;
}

export function historiaM16(m, b, x) {
  const y = (v) => m * v + b;
  const y1 = y(1);
  const resp = y(x);

  // 1. La tabla como viene, con la pregunta.
  const base = [{ x: 1, y: y(1) }, { x: 2, y: y(2) }, { x: 3, y: y(3) }, { x: null }, { x, y: "?", clase: "v-acento", claseY: "v-acento-t" }];
  const c1 = svg(320, 110, `Tabla: 1 da ${y(1)}, 2 da ${y(2)}, 3 da ${y(3)}; falta y para x = ${x}`, tabla(base, { y0: 16 }) + texto(160, 104, `¿y cuando x = ${x}?`, { tam: 15, peso: "700", clase: "v-acento-t" }));

  // 2. Lo tentador: multiplicar. La fila roja ya falla en x = 2.
  const malos = [y1, 2 * y1, 3 * y1, undefined, y1 * x];
  let s2 = tabla([{ x: 1, y: y(1) }, { x: 2, y: y(2) }, { x: 3, y: y(3) }, { x: null }, { x, y: "?", clase: "v-acento", claseY: "v-acento-t" }],
    { y0: 8, extra: { etiqueta: `${y1}x`, valores: malos } });
  s2 += tache(44 + 44 + 22, 8 + 2 * 40 + 46, 8) + texto(44 + 44 + 22, 8 + 2 * 40 + 70, `${2 * y1} ≠ ${y(2)}`, { tam: 15, peso: "700", clase: "v-error-t" });
  s2 += tache(44 + 4 * 44 + 22, 8 + 2 * 40 + 46, 8);
  const c2 = svg(320, 8 + 2 * 40 + 80, `Multiplicar ${y1} por x da ${2 * y1} en x = 2, y la tabla dice ${y(2)}`, s2);

  // 3. La clave: lo que sube por paso, y un paso hacia atrás hasta x = 0.
  const cols3 = [{ x: 0, y: b, clase: "v-acento v-punteado", claseY: "v-acento-t" }, { x: 1, y: y(1) }, { x: 2, y: y(2) }, { x: 3, y: y(3) }, { x: null }, { x, y: "?", clase: "v-acento", claseY: "v-acento-t" }];
  const y03 = 30;
  let s3 = tabla(cols3, { y0: y03, x0: 40, cw: 44 });
  for (let i = 0; i < 3; i++) {
    const c1x = 40 + i * 44 + 22, c2x = c1x + 44;
    if (i === 0) s3 += salto(c2x - 4, c1x + 4, y03 - 4, 10, "--acento") + texto((c1x + c2x) / 2, y03 - 16, `${MENOS}1`, { tam: 14, peso: "700", clase: "v-acento-t" });
    else s3 += salto(c1x + 4, c2x - 4, y03 - 4, 10, "--tinta-suave") + texto((c1x + c2x) / 2, y03 - 16, "+1", { tam: 14, clase: "v-suave-t" });
    const yb2 = y03 + 2 * 32 + 8 + 6;
    // Arcos de y por debajo: hacia atrás en el primero.
    const d = i === 0 ? `M ${r1(c2x - 4)} ${yb2} Q ${r1((c1x + c2x) / 2)} ${yb2 + 22} ${r1(c1x + 4)} ${yb2}` : `M ${r1(c1x + 4)} ${yb2} Q ${r1((c1x + c2x) / 2)} ${yb2 + 22} ${r1(c2x - 4)} ${yb2}`;
    s3 += `<path d="${d}" style="fill: none; stroke: var(${i === 0 ? "--acento" : "--bien"}); stroke-width: 2.5"/>`;
    s3 += texto((c1x + c2x) / 2, yb2 + 30, i === 0 ? `${MENOS}${m}` : `+${m}`, { tam: 15, peso: "700", clase: i === 0 ? "v-acento-t" : "v-bien-t" });
  }
  const c3 = svg(320, y03 + 2 * 32 + 8 + 44, `Cada paso de x suma ${m}; un paso atrás desde x = 1 da y = ${b} en x = 0`, s3);

  // 4. Comprueba: desde x = 0, x saltos de m.
  const x0b = 20, W = 280, wb = Math.max(30, (W * b) / resp), ws = (W - wb) / x;
  let s4 = caja(x0b + 1, 10, wb - 2, 30, "v-acento", 4) + texto(x0b + wb / 2, 31, String(b), { tam: 15, peso: "700", clase: "v-acento-t" });
  for (let k = 0; k < x; k++) s4 += caja(x0b + wb + k * ws + 0.75, 10, ws - 1.5, 30, "v-bien", 2);
  s4 += `<path d="M ${r1(x0b + wb + 1)} 46 v 8 H ${r1(x0b + W - 1)} v -8" style="fill: none; stroke: var(--bien); stroke-width: 2"/>`;
  s4 += texto(x0b + wb + (W - wb) / 2, 74, `${x} saltos de ${m} = ${num(m * x)}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  s4 += texto(x0b, 104, `y = ${b} + ${m} × ${x} = ${num(resp)}`, { ancla: "start", tam: 16, peso: "700", clase: "v-bien-t" });
  s4 += texto(x0b, 132, `con x = 3: ${b} + ${m} × 3 = ${y(3)}`, { ancla: "start", tam: 15, peso: "700" }) + palomita(290, 127);
  const c4 = svg(320, 142, `Desde ${b}, ${x} saltos de ${m}: y = ${resp}`, s4);

  return historia(`Cuánto vale y cuando x = ${x}`, [
    { texto: `La tabla dice ${f(`1 → ${y(1)}`)}, ${f(`2 → ${y(2)}`)}, ${f(`3 → ${y(3)}`)}. Te preguntan por ${f(`x = ${x}`)}, que está lejos.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Si ${f(1)} da ${f(y1)}, que ${f(x)} dé ${f(`${y1} × ${x} = ${num(y1 * x)}`)}. La fila roja ya falla en ${f("x = 2")}: daría ${f(2 * y1)} y la tabla dice ${f(y(2))}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Cada vez que x sube ${f(1)}, y sube ${f(m)}. Da un paso atrás: con ${f("x = 0")}, ${f(`y = ${y(1)} ${MENOS} ${m} = ${b}`)}. Ahí empieza todo.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Desde ${f(b)}, ${f(x)} saltos de ${f(m)}: ${f(`y = ${b} + ${m} × ${x} = ${num(resp)}`)}. Con ${f("x = 3")} da ${f(y(3))}, como la tabla.`, svg: c4 },
  ]);
}
