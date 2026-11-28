// cuadros_lectura.js: historias en cuadros para la lectura de problemas (L1, L2, L3) y el valor posicional
// (M1). Mismo formato que cuadros.js: el primer cuadro usa los objetos y las palabras del problema, uno muestra
// la jugada tentadora y qué le hace el dibujo, algo cambia a la vista entre cuadros y el último comprueba la
// respuesta contra la pregunta.

import { historia, svg, texto, caja, linea, flecha, salto, tache, palomita, f, esc, num, r1 } from "./cuadros.js";

// ---------------------------------------------------------------------------------------------------------
// Piezas locales
// ---------------------------------------------------------------------------------------------------------

/** Un cuaderno: tapa, lomo con espiral y la etiqueta de precio. */
function cuaderno(x, y, w, h, precio, clase = "v-acento") {
  let s = caja(x, y, w, h, clase, 4);
  s += linea(x + 7, y + 3, x + 7, y + h - 3, "v-eje");
  for (let k = 0; k < 4; k++) s += `<circle cx="${r1(x + 7)}" cy="${r1(y + 8 + (k * (h - 16)) / 3)}" r="1.8" class="v-suave"/>`;
  if (precio !== null) s += texto(x + w / 2 + 3, y + h / 2 + 5, precio, { tam: 14, peso: "700" });
  return s;
}

/** Texto con la parte final en otro color (para marcar las últimas cifras de un número). */
function textoPartido(x, y, inicio, final, { tam = 18, ancla = "end", claseFinal = "v-error-t" } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${ancla}" font-size="${tam}" font-weight="700" class="v-t" style="font-variant-numeric: tabular-nums">${esc(inicio)}<tspan class="${claseFinal}">${esc(final)}</tspan></text>`;
}

const enHoras = (t) => { const [hh, mm] = t.split(":").map(Number); return hh + mm / 60; };
const hora = (hr) => { const hh = Math.floor(hr + 1e-9); return `${hh}:${String(Math.round((hr - hh) * 60)).padStart(2, "0")}`; };
const ORDINAL = ["1.ª", "2.ª", "3.ª", "4.ª"];
const ORDINAL_PALABRA = ["primera", "segunda", "tercera", "cuarta"];

// ---------------------------------------------------------------------------------------------------------
// L1: «Cada cuaderno cuesta $p y compré n.» ¿Qué operación da lo que pagué? (n × p)
// ---------------------------------------------------------------------------------------------------------

export function historiaL1(n, p) {
  const total = n * p;
  const porFila = n > 5 ? Math.ceil(n / 2) : n;
  const filas = Math.ceil(n / porFila);

  // 1. Los cuadernos, cada uno con su etiqueta de precio.
  const w = 50, h = 56, sep = 8;
  const anchoFila = porFila * w + (porFila - 1) * sep;
  const xi = (320 - anchoFila) / 2;
  let s1 = "";
  for (let i = 0; i < n; i++) {
    const fila = Math.floor(i / porFila), col = i % porFila;
    s1 += cuaderno(xi + col * (w + sep), 8 + fila * (h + 10), w, h, `$${p}`);
  }
  const y1 = 8 + filas * (h + 10);
  s1 += texto(160, y1 + 14, `${n} cuadernos, cada uno de $${p}`, { tam: 14, clase: "v-suave-t" });
  const c1 = svg(320, y1 + 24, `${n} cuadernos con etiqueta de $${p}`, s1);

  // 2. Lo tentador: juntar los dos números del texto. Pesos más cuadernos no da nada que se pueda pagar.
  let s2 = caja(12, 14, 84, 46, "v-neutro", 6) + texto(54, 44, `$${p}`, { tam: 20, peso: "700" });
  s2 += texto(118, 44, "+", { tam: 22, peso: "700", clase: "v-error-t" });
  s2 += cuaderno(140, 10, 44, 54, null) + cuaderno(146, 14, 44, 54, null) + texto(176, 48, String(n), { tam: 20, peso: "700" });
  s2 += texto(218, 44, "=", { tam: 22, peso: "700", clase: "v-error-t" });
  s2 += texto(258, 44, `${p + n}`, { tam: 22, peso: "700", clase: "v-error-t" }) + tache(298, 37, 9);
  s2 += texto(54, 80, "pesos", { tam: 14, clase: "v-suave-t" }) + texto(166, 80, "cuadernos", { tam: 14, clase: "v-suave-t" });
  s2 += texto(266, 80, "¿de qué?", { tam: 14, peso: "700", clase: "v-error-t" });
  const c2 = svg(320, 92, `${p} más ${n} da ${p + n}, que no son pesos ni cuadernos`, s2);

  // 3. La clave: cada cuaderno suelta su etiqueta y las etiquetas se forman en una fila: n veces $p.
  const enFila = n > 6 ? Math.ceil(n / 2) : n, filas3 = Math.ceil(n / enFila);
  const sw = Math.min(56, 288 / enFila), sx = 16 + (288 - enFila * sw) / 2, alto3 = 94;
  let s3 = "";
  for (let i = 0; i < n; i++) {
    const fila = Math.floor(i / enFila), col = i % enFila, yy = fila * alto3;
    const cx = sx + col * sw + sw / 2;
    s3 += cuaderno(cx - 11, yy + 6, 22, 26, null, "v-neutro");
    s3 += flecha(cx, yy + 36, cx, yy + 52, "--acento", { grosor: 2 });
    s3 += caja(sx + col * sw + 1.5, yy + 56, sw - 3, 32, "v-acento", 4) + texto(cx, yy + 77, `$${p}`, { tam: 14, peso: "700" });
  }
  const yb3 = (filas3 - 1) * alto3 + 98;
  s3 += linea(sx + 2, yb3, sx + enFila * sw - 2, yb3, "v-eje") + linea(sx + 2, yb3 - 6, sx + 2, yb3, "v-eje") + linea(sx + enFila * sw - 2, yb3 - 6, sx + enFila * sw - 2, yb3, "v-eje");
  s3 += texto(160, yb3 + 22, `${n} veces $${p} = ${n} × ${p}`, { tam: 16, peso: "700", clase: "v-acento-t" });
  const c3 = svg(320, yb3 + 32, `Las ${n} etiquetas de $${p} en fila: ${n} veces ${p}`, s3);

  // 4. Comprueba: contar de p en p en la recta llega al total.
  const x0 = 20, x1 = 300, y = 74;
  const X = (k) => x0 + ((x1 - x0) * k) / n;
  let s4 = linea(x0, y, x1, y);
  for (let k = 0; k <= n; k++) s4 += linea(X(k), y - 5, X(k), y + 5);
  for (let k = 0; k < n; k++) {
    s4 += salto(X(k) + 2, X(k + 1) - 2, y - 7, 12, "--bien");
    if ((X(1) - X(0)) >= 40 || k === 0 || k === n - 1) s4 += texto((X(k) + X(k + 1)) / 2, y - 26, `+${p}`, { tam: 14, peso: "700", clase: "v-bien-t" });
  }
  s4 += texto(X(0), y + 24, "$0", { tam: 14, clase: "v-suave-t" });
  s4 += `<circle cx="${r1(X(n))}" cy="${y}" r="7" class="v-punto-bien"/>` + texto(X(n), y + 26, `$${num(total)}`, { tam: 16, peso: "700", clase: "v-bien-t" });
  const cuenta4 = `${n} × ${p} = ${num(total)}`;
  s4 += texto(x0, y + 54, cuenta4, { ancla: "start", tam: 16, peso: "700", clase: "v-bien-t" }) + palomita(x0 + cuenta4.length * 9.2 + 16, y + 49);
  const c4 = svg(320, y + 64, `${n} saltos de ${p} llegan a ${total}`, s4);

  return historia(`Qué operación da lo que pagaste`, [
    { texto: `El texto dice «cada cuaderno cuesta ${f(`$${p}`)}» y «compré ${f(n)}». Son ${f(n)} cuadernos y cada uno trae su etiqueta de ${f(`$${p}`)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Sumar los dos números: ${f(`${p} + ${n} = ${p + n}`)}. Pero ${f(p)} son pesos y ${f(n)} son cuadernos: juntarlos no da algo que se pague.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `«Cada uno cuesta» quiere decir que el precio se repite: una etiqueta de ${f(`$${p}`)} por cuaderno. ${f(n)} veces ${f(`$${p}`)} es ${f(`${n} × ${p}`)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Cuenta de ${f(p)} en ${f(p)}: ${f(n)} saltos te llevan a ${f(`$${num(total)}`)}. Eso pagaste, y la operación es ${f(`${n} × ${p}`)}.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// L2: el camión sale a cuatro horas y regresa dos horas después; ¿a qué hora es la segunda o tercera salida?
// ---------------------------------------------------------------------------------------------------------

function tablero(salidas, { resalta = -1, cuenta = -1 } = {}) {
  const x = 14, y = 6, w = 168, fila = 28;
  let s = caja(x, y, w, 30 + salidas.length * fila, "v-neutro", 8);
  s += texto(x + w / 2, y + 21, "Salidas a la cabecera", { tam: 14, peso: "700" });
  salidas.forEach((t, i) => {
    const yy = y + 30 + i * fila;
    const sel = i === resalta;
    if (sel) s += caja(x + 6, yy + 2, w - 12, fila - 4, "v-bien", 5);
    if (i <= cuenta) s += `<circle cx="${r1(x + 22)}" cy="${r1(yy + fila / 2)}" r="10" class="${sel ? "v-punto-bien" : "v-punto-neutro"}"/>` + texto(x + 22, yy + fila / 2 + 5, String(i + 1), { tam: 13, peso: "700", clase: "v-sobre" });
    else s += texto(x + 22, yy + fila / 2 + 5, ORDINAL[i], { tam: 14, clase: "v-suave-t" });
    s += texto(x + w - 16, yy + fila / 2 + 6, t, { ancla: "end", tam: 16, peso: "700", clase: sel ? "v-bien-t" : "v-t" });
  });
  return s;
}

export function historiaL2(salidas, idx, orden) {
  const sale = salidas[idx];
  const regresa = hora(enHoras(sale) + 2);
  const alto = 30 + salidas.length * 28 + 12;

  // 1. El tablero de salidas y, aparte, la nota del regreso.
  let s1 = tablero(salidas);
  s1 += caja(196, 40, 112, 66, "v-neutro v-punteado", 8) + texto(252, 66, "Regresa", { tam: 14, peso: "700" }) + texto(252, 88, "2 h después", { tam: 14 });
  const c1 = svg(320, alto, `Tablero con las salidas ${salidas.join(", ")} y la nota del regreso`, s1);

  // 2. Lo tentador: sumar las dos horas a la salida. Eso da la hora del regreso, que nadie preguntó.
  const h0 = Math.floor(enHoras(sale)) - 1, h1 = Math.ceil(enHoras(sale) + 2) + 1;
  const x0 = 24, x1 = 296, y = 70;
  const X = (hr) => x0 + ((x1 - x0) * (hr - h0)) / (h1 - h0);
  let s2 = linea(x0, y, x1, y);
  for (let hh = h0; hh <= h1; hh++) s2 += linea(X(hh), y - 5, X(hh), y + 5) + texto(X(hh), y + 24, `${hh}:00`, { tam: 14, clase: "v-suave-t" });
  s2 += `<circle cx="${r1(X(enHoras(sale)))}" cy="${y}" r="7" class="v-punto-neutro"/>` + texto(X(enHoras(sale)), y - 40, sale, { tam: 16, peso: "700" }) + texto(X(enHoras(sale)), y - 22, "sale", { tam: 14, clase: "v-suave-t" });
  s2 += salto(X(enHoras(sale)) + 8, X(enHoras(sale) + 2) - 2, y - 8, 14, "--error", { punteada: true });
  s2 += `<circle cx="${r1(X(enHoras(sale) + 2))}" cy="${y}" r="7" class="v-punto-error"/>` + texto(X(enHoras(sale) + 2), y - 40, regresa, { tam: 16, peso: "700", clase: "v-error-t" }) + texto(X(enHoras(sale) + 2), y - 22, "regresa", { tam: 14, clase: "v-error-t" });
  s2 += tache(X(enHoras(sale) + 2) + 40, y - 46, 7);
  const c2 = svg(320, y + 34, `${sale} más 2 horas da ${regresa}, la hora del regreso`, s2);

  // 3. Comprueba: contar solo las salidas, en orden. La nota del regreso se tacha: no se pregunta.
  let s3 = tablero(salidas, { resalta: idx, cuenta: idx });
  s3 += `<g class="v-apagado-medio" style="opacity: 0.45">${caja(196, 40, 112, 66, "v-neutro v-punteado", 8)}${texto(252, 66, "Regresa", { tam: 14, peso: "700" })}${texto(252, 88, "2 h después", { tam: 14 })}</g>`;
  s3 += tache(302, 42, 8) + texto(252, 126, "no se pregunta", { tam: 14, peso: "700", clase: "v-error-t" });
  s3 += palomita(14 + 168 + 2, 6 + 30 + idx * 28 + 14, 7);
  const c3 = svg(320, Math.max(alto, 136), `Contando las salidas, la ${orden} es la de las ${sale}`, s3);

  return historia(`Qué hora es la ${orden} salida`, [
    { texto: `La pregunta es «¿a qué hora es la ${esc(orden)} salida?». El texto también dice que el camión «regresa dos horas después»: es otro dato.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Usar el dato de las dos horas: ${f(`${sale} + 2 h = ${regresa}`)}. Esa es la hora en que regresa, no la ${esc(orden)} salida.`, svg: c2 },
    { tono: "bien", marca: "Comprueba", texto: `Cuenta solo las salidas, en orden: ${salidas.slice(0, idx + 1).map((t, i) => `${f(t)} es la ${ORDINAL_PALABRA[i]}`).join(", ")}. La respuesta es ${f(sale)}.`, svg: c3 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// L3: Don Luis vende n elotes a $p y abre a cierta hora. Para lo que junta en un día, ¿qué dato no hace falta?
// ---------------------------------------------------------------------------------------------------------

function puesto() {
  // Toldo con festón y el mostrador: el puesto de Don Luis.
  let s = `<polygon points="20,8 300,8 312,30 8,30" class="v-acento"/>`;
  for (let x = 14; x <= 306; x += 16) s += `<circle cx="${x}" cy="30" r="8" class="v-acento"/>`;
  s += `<rect x="8" y="22" width="304" height="8" style="fill: var(--acento-suave)"/>`;
  return s;
}

function tarjetasDatos(n, p, horaTxt, y, { apagarHora = false } = {}) {
  const w = 96, h = 70, xs = [10, 112, 214];
  let s = "";
  s += caja(xs[0], y, w, h, "v-neutro", 8) + texto(xs[0] + w / 2, y + 30, num(n), { tam: 22, peso: "700" }) + texto(xs[0] + w / 2, y + 54, "elotes al día", { tam: 14, clase: "v-suave-t" });
  s += caja(xs[1], y, w, h, "v-neutro", 8) + texto(xs[1] + w / 2, y + 30, `$${p}`, { tam: 22, peso: "700" }) + texto(xs[1] + w / 2, y + 54, "cada elote", { tam: 14, clase: "v-suave-t" });
  const partes = horaTxt.length > 9 ? [horaTxt.slice(0, horaTxt.lastIndexOf(" ", 8) > 0 ? horaTxt.lastIndexOf(" ", 8) : horaTxt.indexOf(" ")), horaTxt.slice((horaTxt.lastIndexOf(" ", 8) > 0 ? horaTxt.lastIndexOf(" ", 8) : horaTxt.indexOf(" ")) + 1)] : [horaTxt];
  let hs = caja(xs[2], y, w, h, "v-neutro", 8) + texto(xs[2] + w / 2, y + 20, horaTxt === "mediodía" ? "abre al" : "abre a las", { tam: 14, clase: "v-suave-t" });
  partes.forEach((t, i) => { hs += texto(xs[2] + w / 2, y + 40 + i * 18, t, { tam: 15, peso: "700" }); });
  s += apagarHora ? `<g style="opacity: 0.45">${hs}</g>` : hs;
  return { s, xs, w, h };
}

export function historiaL3(n, p, horaTxt) {
  const total = n * p;
  const horaCorta = horaTxt === "mediodía" ? "al mediodía" : `a las ${horaTxt}`;

  // 1. El puesto con sus tres datos colgados.
  const t1 = tarjetasDatos(n, p, horaTxt, 52);
  const c1 = svg(320, 52 + 70 + 8, `El puesto de Don Luis con tres datos: ${n} elotes, $${p} cada uno, abre ${horaCorta}`, puesto() + t1.s);

  // 2. Lo tentador: meter los tres datos en la cuenta porque vienen en el problema.
  const y = 6;
  const t2 = tarjetasDatos(n, p, horaTxt, y);
  const meta = { x: 110, y: 124, w: 100, h: 40 };
  let s2 = t2.s;
  t2.xs.forEach((x, i) => { s2 += flecha(x + t2.w / 2, y + t2.h + 4, meta.x + meta.w / 2 + (i - 1) * 26, meta.y - 4, i === 2 ? "--error" : "--tinta-suave", { punteada: i === 2 }); });
  s2 += caja(meta.x, meta.y, meta.w, meta.h, "v-quitado", 8) + texto(meta.x + meta.w / 2, meta.y + 26, "¿?", { tam: 18, peso: "700", clase: "v-error-t" });
  s2 += tache(t2.xs[2] + t2.w / 2 + 24, 104, 8);
  const c2 = svg(320, meta.y + meta.h + 8, `Las tres tarjetas entran en la cuenta y la hora no tiene qué hacer ahí`, s2);

  // 3. Comprueba: solo elotes y precio forman lo que junta. La hora queda fuera.
  const t3 = tarjetasDatos(n, p, horaTxt, y, { apagarHora: true });
  const caja3 = { x: 12, y: 124, w: 186, h: 42 };
  let s3 = t3.s;
  s3 += flecha(t3.xs[0] + t3.w / 2, y + t3.h + 4, caja3.x + 62, caja3.y - 4, "--bien") + flecha(t3.xs[1] + t3.w / 2, y + t3.h + 4, caja3.x + 130, caja3.y - 4, "--bien");
  s3 += caja(caja3.x, caja3.y, caja3.w, caja3.h, "v-bien", 8) + texto(caja3.x + caja3.w / 2, caja3.y + 27, `${n} × $${p} = $${num(total)}`, { tam: 16, peso: "700", clase: "v-bien-t" });
  s3 += tache(t3.xs[2] + t3.w / 2, y + t3.h + 16, 8) + texto(t3.xs[2] + t3.w / 2, caja3.y + 22, "no entra", { tam: 14, peso: "700", clase: "v-error-t" }) + texto(t3.xs[2] + t3.w / 2, caja3.y + 40, "en la cuenta", { tam: 14, clase: "v-error-t" });
  const c3 = svg(320, caja3.y + caja3.h + 8, `${n} por $${p} da $${total}; la hora en que abre no entra`, s3);

  return historia(`Qué dato no hace falta`, [
    { texto: `La pregunta es «para saber cuánto junta en un día». En el puesto hay tres datos: ${f(n)} elotes, ${f(`$${p}`)} cada uno y abre ${f(horaCorta)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Meter los tres datos porque vienen en el problema. ¿Qué haría la hora en la cuenta? Abrir a otra hora no cambia los ${f(n)} elotes del día.`, svg: c2 },
    { tono: "bien", marca: "Comprueba", texto: `Lo que junta es elotes por precio: ${f(`${n} × $${p} = $${num(total)}`)}. La hora no aparece en esa cuenta: es el dato que no hace falta.`, svg: c3 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M1: cuatro bibliotecas con el mismo millar; ¿cuál tiene más libros? (valor posicional)
// ---------------------------------------------------------------------------------------------------------

function librero(x, y) {
  // Tres lomos de libro de alturas distintas: el ícono de cada biblioteca.
  return caja(x, y + 4, 6, 18, "v-acento", 1) + caja(x + 8, y, 6, 22, "v-neutro", 1) + caja(x + 16, y + 6, 6, 16, "v-acento", 1);
}

export function historiaM1(nums, mayor) {
  const valor = (s) => Number(String(s).replace(",", ""));
  const digitos = (s) => String(s).replace(",", "").split("");
  const millar = digitos(nums[0])[0];
  // La tentación: el que termina más alto (las dos últimas cifras).
  const tentador = [...nums].sort((a, b) => (valor(b) % 100) - (valor(a) % 100))[0];
  const ordenados = [...nums].sort((a, b) => valor(b) - valor(a));
  const centenas = nums.map((s) => Number(digitos(s)[1]));
  const cMax = Math.max(...centenas);

  const fila = 32, y0 = 8;
  // 1. Las cuatro bibliotecas con su número de libros.
  let s1 = "";
  nums.forEach((s, i) => {
    const y = y0 + i * fila;
    s1 += librero(16, y + 2) + texto(48, y + 20, `Biblioteca ${i + 1}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
    s1 += `<text x="300" y="${y + 22}" text-anchor="end" font-size="19" font-weight="700" class="v-t" style="font-variant-numeric: tabular-nums">${esc(s)}</text>`;
  });
  const c1 = svg(320, y0 + 4 * fila + 4, `Cuatro bibliotecas con ${nums.join(", ")} libros`, s1);

  // 2. Lo tentador: comparar por el final. Gana el que termina más alto, que en realidad es de los menores.
  let s2 = "";
  nums.forEach((s, i) => {
    const y = y0 + i * fila;
    const sel = s === tentador;
    s2 += texto(16, y + 20, `Biblioteca ${i + 1}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
    s2 += textoPartido(300, y + 22, s.slice(0, -2), s.slice(-2), { tam: 19 });
    if (sel) s2 += caja(232, y + 1, 76, 28, "v-quitado", 6) + texto(224, y + 20, "¿el mayor?", { ancla: "end", tam: 14, peso: "700", clase: "v-error-t" });
  });
  const c2 = svg(320, y0 + 4 * fila + 4, `Comparar las dos últimas cifras elige ${tentador}`, s2);

  // 3. La clave: en columnas. Los millares empatan; deciden las centenas.
  const cols = ["millar", "cent.", "dec.", "unid."];
  const cx = [130, 192, 242, 288];
  let s3 = "";
  cols.forEach((c, j) => { s3 += texto(cx[j], 16, c, { tam: 14, peso: j === 1 ? "700" : "", clase: j === 1 ? "v-acento-t" : "v-suave-t" }); });
  s3 += `<g style="opacity: 0.5">${caja(cx[0] - 20, 24, 40, 4 * fila + 2, "v-neutro", 6)}</g>`;
  s3 += caja(cx[1] - 20, 24, 40, 4 * fila + 2, "v-acento", 6);
  nums.forEach((s, i) => {
    const y = 24 + i * fila;
    const d = digitos(s);
    const gana = Number(d[1]) === cMax;
    s3 += texto(16, y + 21, `Biblioteca ${i + 1}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
    if (gana) s3 += caja(cx[1] - 15, y + 4, 30, fila - 6, "v-bien", 5);
    d.forEach((dig, j) => { s3 += texto(cx[j], y + 22, dig, { tam: 18, peso: "700", clase: j === 0 ? "v-suave-t" : j === 1 && gana ? "v-bien-t" : "v-t" }); });
  });
  s3 += texto(cx[0], 24 + 4 * fila + 22, "empatan", { tam: 14, clase: "v-suave-t" }) + texto(cx[1], 24 + 4 * fila + 22, "deciden", { tam: 14, peso: "700", clase: "v-acento-t" });
  const c3 = svg(320, 24 + 4 * fila + 30, `En columnas: todos tienen ${millar} millares; en las centenas gana el ${cMax}`, s3);

  // 4. Comprueba: ordenados de mayor a menor.
  let s4 = "";
  ordenados.forEach((s, i) => {
    const y = y0 + i * fila;
    const es = s === mayor;
    if (es) s4 += caja(70, y, 180, fila - 4, "v-bien", 6) + palomita(272, y + 14, 8);
    s4 += `<text x="160" y="${y + 21}" text-anchor="middle" font-size="${es ? 20 : 17}" font-weight="700" class="${es ? "v-bien-t" : "v-t"}" style="font-variant-numeric: tabular-nums">${esc(s)}</text>`;
  });
  s4 += texto(34, y0 + 14, "más", { tam: 14, peso: "700", clase: "v-suave-t" }) + flecha(34, y0 + 22, 34, y0 + 4 * fila - 22, "--tinta-suave", { grosor: 2 }) + texto(34, y0 + 4 * fila - 6, "menos", { tam: 14, peso: "700", clase: "v-suave-t" });
  const c4 = svg(320, y0 + 4 * fila + 2, `Ordenados de mayor a menor: ${ordenados.join(", ")}`, s4);

  const iMayor = nums.indexOf(mayor) + 1;
  return historia(`Qué biblioteca tiene más libros`, [
    { texto: `Cuatro bibliotecas escolares contaron sus libros: ${nums.map((s) => f(s)).join(", ")}. Todos empiezan con ${f(`${millar} mil`)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Fijarte en el final: ${f(tentador)} termina en ${f(tentador.slice(-2))}, el más alto. Pero esas cifras son decenas y unidades: pesan poco.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Ponlos en columnas y compara de izquierda a derecha. Los millares empatan en ${f(millar)}; deciden las centenas, y la mayor es ${f(cMax)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `La biblioteca ${f(iMayor)} tiene más: ${f(mayor)} libros. Ordenados de mayor a menor: ${ordenados.map((s) => f(s)).join(" > ")}.`, svg: c4 },
  ]);
}
