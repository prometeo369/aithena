// explicar.js: los dibujos de las soluciones resueltas de la práctica y del diagnóstico. Una explicación
// visual por tema, con los números del propio reactivo: la recta con el salto, las barras de fracciones con
// su rejilla común, la barra del descuento, el modelo de área y la doble recta de una tasa.
//
// Funciones puras que devuelven SVG con las clases de dibujo de la app (claro y oscuro salen de las mismas
// variables de color). Todo texto entra con esc().

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const MENOS = "−";
const num = (n) => (n < 0 ? `${MENOS}${Math.abs(n)}` : String(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const r1 = (x) => Math.round(x * 10) / 10;
const svg = (w, h, etiqueta, cuerpo) =>
  `<svg class="v" viewBox="0 0 ${w} ${Math.ceil(h)}" role="img" aria-label="${esc(etiqueta)}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;
const texto = (x, y, t, { ancla = "middle", clase = "v-t", tam = 12, peso = "" } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}" font-size="${tam}"${peso ? ` font-weight="${peso}"` : ""}>${esc(t)}</text>`;
const mcd = (a, b) => (b ? mcd(b, a % b) : Math.abs(a));
export const mcm = (a, b) => (a / mcd(a, b)) * b;

/** Números con signo: la recta de enteros con el salto de t0 a t0 + sube, y el 0 marcado. */
export function rectaSalto(t0, sube) {
  const t1 = t0 + sube;
  const lo = Math.min(t0, 0) - 1;
  const hi = Math.max(t1, 0) + 1;
  const x0 = 16, x1 = 304, y = 70;
  const X = (v) => x0 + ((x1 - x0) * (v - lo)) / (hi - lo);
  let s = `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="v-eje"/>`;
  for (let v = lo; v <= hi; v++) {
    const alto = v === 0 ? 9 : 5;
    s += `<line x1="${r1(X(v))}" y1="${y - alto}" x2="${r1(X(v))}" y2="${y + alto}" class="v-eje"/>`;
  }
  for (const v of [...new Set([t0, 0, t1])]) s += texto(X(v), y + 22, num(v), { clase: v === t1 ? "v-bien-t" : "v-t", peso: v === 0 ? "" : "700" });
  const cx = (X(t0) + X(t1)) / 2;
  s += `<path d="M ${r1(X(t0))} ${y - 6} Q ${r1(cx)} ${y - 54} ${r1(X(t1))} ${y - 6}" class="v-curva" style="stroke: var(--acento)"/>`;
  s += texto(cx, y - 34, `+${sube}`, { clase: "v-acento-t", peso: "700", tam: 13 });
  s += `<circle cx="${r1(X(t0))}" cy="${y}" r="6" class="v-punto-neutro"/><circle cx="${r1(X(t1))}" cy="${y}" r="6" class="v-punto-bien"/>`;
  return svg(320, 102, `Recta de ${num(lo)} a ${num(hi)}: de ${num(t0)} se suben ${sube} y se llega a ${num(t1)}`, s);
}

/**
 * Fracciones: una barra por fracción, partida en su denominador con el numerador sombreado, y encima la
 * rejilla del denominador común. Con `suma`, una última barra con el resultado.
 * fracs: [[n, d], ...]; suma: [n, d] o null.
 */
export function barrasFraccion(fracs, { suma = null } = {}) {
  const comun = fracs.reduce((m, [, d]) => mcm(m, d), suma ? suma[1] : 1);
  const filas = suma ? [...fracs, suma] : fracs;
  const xb = 58, ancho = 250, alto = 22, paso = 38;
  let s = "";
  filas.forEach(([n, d], i) => {
    const y = 10 + i * paso;
    const esSuma = suma && i === filas.length - 1;
    s += texto(xb - 10, y + 16, `${n}/${d}`, { ancla: "end", peso: "700", clase: esSuma ? "v-bien-t" : "v-t", tam: 13 });
    // Relleno con el color pleno a media opacidad: el tono suave casi no se distinguía del fondo en modo oscuro.
    s += `<rect x="${xb}" y="${y}" width="${r1((ancho * n) / d)}" height="${alto}" style="fill: var(${esSuma ? "--bien" : "--acento"}); fill-opacity: 0.45"/>`;
    s += `<rect x="${xb}" y="${y}" width="${ancho}" height="${alto}" fill="none" class="v-eje"/>`;
    for (let k = 1; k < comun; k++) {
      const x = r1(xb + (ancho * k) / comun);
      s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + alto}" class="v-rejilla"/>`;
    }
    for (let k = 1; k < d; k++) {
      const x = r1(xb + (ancho * k) / d);
      s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + alto}" class="v-eje"/>`;
    }
    if (suma && i === fracs.length - 1) s += `<line x1="${xb}" y1="${y + alto + 8}" x2="${xb + ancho}" y2="${y + alto + 8}" class="v-guia"/>`;
  });
  const h = 10 + filas.length * paso;
  s += texto(xb + ancho, h + 4, `rejilla fina: ${comun}avos`, { ancla: "end", clase: "v-suave-t", tam: 11 });
  return svg(320, h + 10, `Barras de ${filas.map(([n, d]) => `${n}/${d}`).join(", ")} con la rejilla de ${comun}avos`, s);
}

/** Porcentaje: la barra del precio en décimos, con la parte del descuento tachada y lo que se paga. */
export function barraPorcentaje(precio, p) {
  const xb = 10, ancho = 300, y = 30, alto = 26;
  const xd = xb + (ancho * (100 - p)) / 100;
  const paga = (precio * (100 - p)) / 100;
  const quita = (precio * p) / 100;
  let s = texto(xb, 18, `$${num(precio)} = 100 %`, { ancla: "start", peso: "700" });
  s += `<rect x="${xb}" y="${y}" width="${r1(xd - xb)}" height="${alto}" class="v-bien"/>`;
  s += `<rect x="${r1(xd)}" y="${y}" width="${r1(xb + ancho - xd)}" height="${alto}" class="v-quitado"/>`;
  for (let k = 1; k < 10; k++) {
    const x = r1(xb + (ancho * k) / 10);
    s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + alto}" class="v-rejilla"/>`;
  }
  s += texto((xb + xd) / 2, y + 17, `pagas ${100 - p} %`, { clase: "v-bien-t", peso: "700" });
  s += texto((xd + xb + ancho) / 2, y + 17, `${p} %`, { clase: "v-error-t", peso: "700" });
  s += texto((xb + xd) / 2, y + alto + 18, `$${num(paga)}`, { clase: "v-bien-t", peso: "700", tam: 13 });
  s += texto((xd + xb + ancho) / 2, y + alto + 18, `−$${num(quita)}`, { clase: "v-error-t", tam: 13 });
  return svg(320, y + alto + 28, `Barra de $${num(precio)}: el descuento de ${p} % quita $${num(quita)} y se pagan $${num(paga)}`, s);
}

/** Multiplicación: el modelo de área de a × b partido en decenas y unidades. */
export function modeloArea(a, b) {
  const dec = b - (b % 10);
  const uni = b % 10;
  const xb = 34, ancho = 270, y = 26, alto = 70;
  const wd = uni ? (ancho * dec) / b : ancho;
  let s = texto(xb + wd / 2, 18, num(dec), { peso: "700" });
  if (uni) s += texto(xb + wd + (ancho - wd) / 2, 18, num(uni), { peso: "700" });
  s += texto(xb - 10, y + alto / 2 + 5, num(a), { ancla: "end", peso: "700", tam: 13 });
  s += `<rect x="${xb}" y="${y}" width="${r1(wd)}" height="${alto}" class="v-acento"/>`;
  s += texto(xb + wd / 2, y + alto / 2 + 5, `${a} × ${dec} = ${num(a * dec)}`, { peso: "700" });
  if (uni) {
    s += `<rect x="${r1(xb + wd)}" y="${y}" width="${r1(ancho - wd)}" height="${alto}" class="v-bien"/>`;
    const xc = xb + wd + (ancho - wd) / 2;
    s += texto(xc, y + alto / 2 - 3, `${a} × ${uni}`, { tam: 11 });
    s += texto(xc, y + alto / 2 + 12, `= ${num(a * uni)}`, { tam: 11, peso: "700" });
  }
  s += texto(xb + ancho / 2, y + alto + 20, `Juntos: ${num(a * dec)} + ${num(a * uni)} = ${num(a * b)}`, { clase: "v-bien-t", peso: "700", tam: 13 });
  return svg(320, y + alto + 30, `Rectángulo de ${a} por ${b} partido en ${a} × ${dec} y ${a} × ${uni}`, s);
}

/** Razón y tasa: doble recta, kilos arriba y pesos abajo, con el precio de un kilo y la respuesta. */
export function dobleRecta(kg, u, kg2) {
  const x0 = 52, x1 = 300, yA = 32, yB = 78;
  const X = (k) => x0 + ((x1 - x0) * k) / kg2;
  let s = texto(4, yA + 4, "kg", { ancla: "start", clase: "v-suave-t", tam: 11 }) + texto(4, yB + 4, "pesos", { ancla: "start", clase: "v-suave-t", tam: 11 });
  s += `<line x1="${x0}" y1="${yA}" x2="${x1}" y2="${yA}" class="v-eje"/><line x1="${x0}" y1="${yB}" x2="${x1}" y2="${yB}" class="v-eje"/>`;
  for (let k = 0; k <= kg2; k++) {
    const x = r1(X(k));
    const clave = k === 1 || k === kg || k === kg2;
    s += `<line x1="${x}" y1="${yA - 5}" x2="${x}" y2="${yA + 5}" class="v-eje"/><line x1="${x}" y1="${yB - 5}" x2="${x}" y2="${yB + 5}" class="v-eje"/>`;
    if (clave || k === 0) {
      const cl = k === kg2 ? "v-bien-t" : k === 1 ? "v-acento-t" : "v-t";
      s += texto(x, yA - 10, String(k), { clase: cl, peso: clave ? "700" : "" });
      s += texto(x, yB + 20, `$${num(k * u)}`, { clase: cl, peso: clave ? "700" : "", tam: 11 });
      if (k) s += `<line x1="${x}" y1="${yA + 7}" x2="${x}" y2="${yB - 7}" class="v-guia"/>`;
    }
  }
  return svg(320, yB + 34, `Doble recta: ${kg} kg cuestan $${num(kg * u)}, 1 kg cuesta $${u} y ${kg2} kg cuestan $${num(kg2 * u)}`, s);
}

// ---------------------------------------------------------------------------------------------------------
// Dibujos para los reactivos que no tenían figura (2026-11-28): cada uno enseña el paso que nombra la
// solución del reactivo, con sus mismos números.
// ---------------------------------------------------------------------------------------------------------

const caja = (x, y, w, h, clase, rx = 4) =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${rx}" class="${clase}"/>`;
const linea = (x1, y1, x2, y2, clase = "v-eje") =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${clase}"/>`;
/** Corchete bajo un tramo, abierto hacia arriba. */
const corchete = (x1, x2, y) => `<path d="M ${r1(x1)} ${r1(y - 6)} L ${r1(x1)} ${r1(y)} L ${r1(x2)} ${r1(y)} L ${r1(x2)} ${r1(y - 6)}" class="v-eje"/>`;
/** Arco de salto de x1 a x2; alto > 0 sube, alto < 0 baja. */
const arco = (x1, x2, y, alto, color = "--acento") =>
  `<path d="M ${r1(x1)} ${r1(y)} Q ${r1((x1 + x2) / 2)} ${r1(y - alto)} ${r1(x2)} ${r1(y)}" class="v-curva" style="stroke: var(${color})"/>`;

/** Valor posicional: los cuatro números en columnas; la primera columna que cambia decide. */
export function valorPosicional(numeros, mayor) {
  const digitos = numeros.map((n) => String(n).replace(/\D/g, "").padStart(4, "0").split(""));
  let col = 0;
  while (col < 3 && digitos.every((d) => d[col] === digitos[0][col])) col++;
  const xs = [132, 178, 224, 270], cw = 40, alto = 24, y0 = 34, paso = 30;
  const cortos = ["millar", "cent.", "dec.", "unid."];
  const largos = ["los millares", "las centenas", "las decenas", "las unidades"];
  let s = "";
  numeros.forEach((n, i) => {
    const y = y0 + i * paso;
    const gana = n === mayor;
    if (gana) s += caja(8, y - 3, 304, alto + 6, "v-bien", 6);
    s += texto(20, y + 17, n, { ancla: "start", peso: "700", tam: 14, clase: gana ? "v-bien-t" : "v-t" });
    digitos[i].forEach((d, j) => {
      s += texto(xs[j], y + 17, d, { tam: 14, peso: j === col ? "700" : "", clase: j === col && gana ? "v-bien-t" : "v-t" });
    });
  });
  cortos.forEach((t, j) => { s += texto(xs[j], y0 - 12, t, { clase: j === col ? "v-acento-t" : "v-suave-t", tam: 11, peso: j === col ? "700" : "" }); });
  s += `<rect x="${xs[col] - cw / 2}" y="${y0 - 6}" width="${cw}" height="${paso * numeros.length + 2}" rx="6" style="fill: none; stroke: var(--acento); stroke-width: 2.5"/>`;
  const yf = y0 + numeros.length * paso + 20;
  s += texto(160, yf, `Primera columna que cambia: ${largos[col]}`, { tam: 12, peso: "700", clase: "v-acento-t" });
  return svg(320, yf + 10, `Tabla de valor posicional de ${numeros.join(", ")}: decide ${largos[col]}; el mayor es ${mayor}`, s);
}

/** Resta contando hacia arriba en una recta vacía: de b a la decena siguiente, luego a la decena de a, luego a a. */
export function rectaVacia(b, a) {
  const paradas = [...new Set([b, Math.ceil(b / 10) * 10, a - (a % 10), a])].filter((v) => v >= b && v <= a).sort((p, q) => p - q);
  const saltos = paradas.slice(1).map((v, i) => v - paradas[i]);
  const total = a - b;
  const x0 = 26, x1 = 294, y = 84, minimo = 46;
  const libre = x1 - x0 - minimo * saltos.length;
  const xs = [x0];
  saltos.forEach((k) => xs.push(xs[xs.length - 1] + minimo + (libre * k) / total));
  let s = texto(16, 16, `${a} − ${b}: cuenta de ${b} hasta ${a}`, { ancla: "start", tam: 12, peso: "700" });
  s += linea(x0 - 10, y, x1 + 10, y);
  saltos.forEach((k, i) => {
    const alto = 30 + (44 * k) / total;
    s += arco(xs[i] + 3, xs[i + 1] - 3, y - 4, alto);
    s += texto((xs[i] + xs[i + 1]) / 2, y - 4 - alto / 2 - 6, `+${k}`, { clase: "v-acento-t", peso: "700", tam: 13 });
  });
  paradas.forEach((v, i) => {
    s += linea(xs[i], y - 6, xs[i], y + 6);
    const punta = i === 0 || i === paradas.length - 1;
    s += texto(xs[i], y + 22, num(v), { peso: punta ? "700" : "", clase: punta ? "v-t" : "v-suave-t", tam: 12 });
  });
  s += texto(160, y + 48, `Saltos: ${saltos.join(" + ")} = ${total}`, { clase: "v-bien-t", peso: "700", tam: 13 });
  return svg(320, y + 58, `Recta vacía de ${b} a ${a}: saltos de ${saltos.join(", ")} que suman ${total}`, s);
}

/** Decimales: la recta de a a a + 1 en décimos y, con lupa, el tramo de a.b a a.(b+1) en centésimos. */
export function lupaDecimal(a, b) {
  const x0 = 20, x1 = 300, yA = 34, yB = 104;
  const XA = (t) => x0 + ((x1 - x0) * t) / 10;
  const lo = `${a}.${b}`, hi = `${a}.${b + 1}`, medio = `${a}.${b}5`;
  let s = linea(x0, yA, x1, yA);
  for (let t = 0; t <= 10; t++) s += linea(XA(t), yA - (t % 10 ? 4 : 7), XA(t), yA + (t % 10 ? 4 : 7));
  s += texto(x0, yA - 13, String(a), { peso: "700", tam: 12 }) + texto(x1, yA - 13, String(a + 1), { peso: "700", tam: 12 });
  s += `<line x1="${r1(XA(b))}" y1="${yA}" x2="${r1(XA(b + 1))}" y2="${yA}" style="stroke: var(--acento); stroke-width: 6; stroke-linecap: round"/>`;
  s += texto(XA(b), yA - 13, lo, { clase: "v-acento-t", peso: "700", tam: 11 }) + texto(XA(b + 1), yA - 13, hi, { clase: "v-acento-t", peso: "700", tam: 11 });
  s += linea(XA(b), yA + 9, x0, yB - 10, "v-guia") + linea(XA(b + 1), yA + 9, x1, yB - 10, "v-guia");
  s += `<line x1="${x0}" y1="${yB}" x2="${x1}" y2="${yB}" style="stroke: var(--acento); stroke-width: 2"/>`;
  for (let t = 0; t <= 10; t++) s += linea(x0 + ((x1 - x0) * t) / 10, yB - (t % 5 ? 5 : 9), x0 + ((x1 - x0) * t) / 10, yB + (t % 5 ? 5 : 9));
  s += texto(x0, yB + 24, `${lo}0`, { peso: "700", tam: 12 }) + texto(x1, yB + 24, `${hi}0`, { peso: "700", tam: 12 });
  s += `<circle cx="160" cy="${yB}" r="7" class="v-punto-bien"/>` + texto(160, yB + 24, medio, { clase: "v-bien-t", peso: "700", tam: 13 });
  s += texto(160, yB + 48, `${lo} = ${lo}0 y ${hi} = ${hi}0: en medio está ${medio}`, { tam: 11, clase: "v-suave-t" });
  return svg(320, yB + 58, `Recta de ${a} a ${a + 1} y el tramo de ${lo} a ${hi} en centésimos: ${medio} está en medio`, s);
}

/** Fracción a porcentaje: la barra en b partes con a pintadas, sobre la escala de 0 % a 100 %. */
export function fraccionAPorcentaje(a, b, pct) {
  const x0 = 20, x1 = 300, w = x1 - x0, yb = 28, hb = 26, ye = 100;
  const xp = x0 + (w * pct) / 100;
  let s = texto(x0, 16, `${a}/${b}: ${b} partes iguales, ${a} pintada${a === 1 ? "" : "s"}`, { ancla: "start", tam: 12, peso: "700" });
  s += `<rect x="${x0}" y="${yb}" width="${r1((w * a) / b)}" height="${hb}" style="fill: var(--acento); fill-opacity: 0.45"/>`;
  s += `<rect x="${x0}" y="${yb}" width="${w}" height="${hb}" class="v-eje"/>`;
  for (let k = 1; k < b; k++) s += linea(x0 + (w * k) / b, yb, x0 + (w * k) / b, yb + hb);
  s += linea(x0, ye, x1, ye);
  for (let t = 0; t <= 10; t++) s += linea(x0 + (w * t) / 10, ye - (t % 5 ? 4 : 7), x0 + (w * t) / 10, ye + (t % 5 ? 4 : 7));
  for (const t of [0, 50, 100]) s += texto(x0 + (w * t) / 100, ye + 22, `${t} %`, { clase: "v-suave-t", tam: 11 });
  s += linea(xp, yb + hb, xp, ye - 7, "v-guia");
  s += `<circle cx="${r1(xp)}" cy="${ye}" r="6" class="v-punto-bien"/>`;
  s += texto(xp + 8, (yb + hb + ye) / 2 + 5, `${num(pct)} %`, { ancla: "start", clase: "v-bien-t", peso: "700", tam: 14 });
  s += texto(160, ye + 46, `${a} ÷ ${b} = ${(a / b).toString()} = ${num(pct)}/100 = ${num(pct)} %`, { tam: 12, peso: "700" });
  return svg(320, ye + 56, `Barra de ${a}/${b} sobre la escala de porcentaje: llega a ${num(pct)} %`, s);
}

/** Producto de fracciones: en un cuadrado, a/b de ancho por c/d de alto; la parte de los dos colores es a×c de b×d. */
export function areaProducto(a, b, c, d) {
  const x = 46, y = 30, L = 132;
  const g = mcd(a * c, b * d);
  let s = `<rect x="${x}" y="${y}" width="${r1((L * a) / b)}" height="${L}" style="fill: var(--acento); fill-opacity: 0.2"/>`;
  s += `<rect x="${x}" y="${y}" width="${L}" height="${r1((L * c) / d)}" style="fill: var(--bien); fill-opacity: 0.22"/>`;
  s += `<rect x="${x}" y="${y}" width="${r1((L * a) / b)}" height="${r1((L * c) / d)}" style="fill: var(--acento); fill-opacity: 0.6"/>`;
  for (let k = 1; k < b; k++) s += linea(x + (L * k) / b, y, x + (L * k) / b, y + L);
  for (let k = 1; k < d; k++) s += linea(x, y + (L * k) / d, x + L, y + (L * k) / d);
  s += `<rect x="${x}" y="${y}" width="${L}" height="${L}" class="v-eje"/>`;
  s += texto(x + (L * a) / b / 2, y - 10, `${a}/${b}`, { clase: "v-acento-t", peso: "700", tam: 13 });
  s += texto(x - 8, y + (L * c) / d / 2 + 5, `${c}/${d}`, { ancla: "end", clase: "v-bien-t", peso: "700", tam: 13 });
  const xt = x + L + 18;
  s += texto(xt, y + 16, `${a} × ${c} = ${a * c}`, { ancla: "start", peso: "700", tam: 13 });
  s += texto(xt, y + 32, "donde se cruzan", { ancla: "start", clase: "v-suave-t", tam: 11 });
  s += texto(xt, y + 62, `${b} × ${d} = ${b * d}`, { ancla: "start", peso: "700", tam: 13 });
  s += texto(xt, y + 78, "cuadritos en total", { ancla: "start", clase: "v-suave-t", tam: 11 });
  s += texto(xt, y + 112, `${a * c}/${b * d}${g > 1 ? ` = ${(a * c) / g}/${(b * d) / g}` : ""}`, { ancla: "start", clase: "v-bien-t", peso: "700", tam: 14 });
  return svg(320, y + L + 10, `Cuadrado partido en ${b} columnas y ${d} filas: ${a * c} de ${b * d} cuadritos tienen los dos colores`, s);
}

/** El signo igual como balanza: a + b de un lado, el cuadro + c del otro. Con `resp`, el cuadro lleno. */
export function balanzaCuadro(a, b, c, resp = null) {
  const cx = 160, yb = 52, ex = 100;
  const lleno = resp !== null;
  let s = texto(cx, 16, "Los dos lados del = pesan lo mismo", { tam: 12, peso: "700" });
  s += `<polygon points="${cx - 14},${yb + 38} ${cx + 14},${yb + 38} ${cx},${yb}" class="v-suave"/>`;
  s += linea(cx - ex, yb, cx + ex, yb, "v-viga");
  for (const x of [cx - ex, cx + ex]) {
    s += linea(x, yb, x, yb + 14);
    s += caja(x - 54, yb + 14, 108, 34, lleno ? "v-bien" : "v-neutro", 6);
  }
  s += texto(cx - ex, yb + 37, `${a} + ${b}`, { tam: 15, peso: "700" });
  const xr = cx + ex;
  s += caja(xr - 34, yb + 20, 30, 22, lleno ? "v-acento" : "v-hueco", 3);
  if (lleno) s += texto(xr - 19, yb + 37, String(resp), { tam: 14, peso: "700", clase: "v-acento-t" });
  s += texto(xr + 2, yb + 37, `+ ${c}`, { ancla: "start", tam: 15, peso: "700" });
  if (!lleno) return svg(320, yb + 58, `Balanza en equilibrio: ${a} + ${b} de un lado, un cuadro vacío + ${c} del otro`, s);
  s += texto(cx - ex, yb + 68, `vale ${a + b}`, { clase: "v-bien-t", peso: "700", tam: 12 }) + texto(xr, yb + 68, `vale ${a + b}`, { clase: "v-bien-t", peso: "700", tam: 12 });
  s += texto(cx, yb + 96, `En el cuadro: ${a + b} − ${c} = ${resp}`, { tam: 13, peso: "700" });
  return svg(320, yb + 106, `Balanza: ${a} + ${b} = ${resp} + ${c}; los dos lados valen ${a + b}`, s);
}

/** Expresión con valor fijo y por unidad: barras de 1, 2 y 3 km y la fila de x km. */
export function barrasTaxi(fijo, km) {
  const x0 = 54, ancho = 188, alto = 24, paso = 32, y0 = 12;
  const f = ancho / (fijo + 3 * km);
  let s = "";
  const fila = (y, etiqueta, n) => {
    let t = texto(x0 - 8, y + 16, etiqueta, { ancla: "end", tam: 12, peso: "700" });
    t += caja(x0, y, fijo * f, alto, "v-acento", 3) + texto(x0 + (fijo * f) / 2, y + 16, `$${fijo}`, { tam: 11, peso: "700" });
    if (n === null) {
      t += caja(x0 + fijo * f + 2, y, ancho - fijo * f - 2, alto, "v-bien v-punteado", 3) + texto(x0 + fijo * f + (ancho - fijo * f) / 2, y + 16, `x veces $${km}`, { tam: 11 });
      return t + texto(x0 + ancho + 6, y + 16, `= ${fijo} + ${km}x`, { ancla: "start", tam: 12, peso: "700", clase: "v-bien-t" });
    }
    for (let k = 0; k < n; k++) {
      const xk = x0 + fijo * f + k * km * f;
      t += caja(xk + 2, y, km * f - 2, alto, "v-bien", 3) + texto(xk + (km * f) / 2 + 1, y + 16, `$${km}`, { tam: 11 });
    }
    return t + texto(x0 + (fijo + n * km) * f + 8, y + 16, `= $${num(fijo + n * km)}`, { ancla: "start", tam: 12, peso: "700" });
  };
  [1, 2, 3].forEach((n, i) => { s += fila(y0 + i * paso, `${n} km`, n); });
  s += fila(y0 + 3 * paso + 6, "x km", null);
  const yf = y0 + 4 * paso + 26;
  s += texto(160, yf, `$${fijo} una sola vez; $${km} por cada kilómetro`, { tam: 11, clase: "v-suave-t" });
  return svg(320, yf + 10, `Barras del viaje: $${fijo} fijos más $${km} por kilómetro; con x kilómetros, ${fijo} + ${km}x`, s);
}

/** Ecuación con cinta: a cajas de x (más b) dan c; se quita o se suma b en los dos lados y se reparte entre a. */
export function cintaEcuacion(a, x, b, c) {
  const x0 = 16, xw = Math.min(44, 220 / a), bw = 46, h = 26, B = Math.abs(b);
  const xs = (y) => {
    let t = "";
    for (let i = 0; i < a; i++) t += caja(x0 + i * xw + 1, y, xw - 2, h, "v-acento", 3) + texto(x0 + i * xw + xw / 2, y + 18, "x", { tam: 13, peso: "700", clase: "v-acento-t" });
    return t;
  };
  let s = texto(x0, 14, `${a}x ${b < 0 ? MENOS : "+"} ${B} = ${num(c)}`, { ancla: "start", tam: 13, peso: "700" });
  let y = 22;
  s += xs(y);
  if (b > 0) {
    s += caja(x0 + a * xw + 1, y, bw - 2, h, "v-neutro", 3) + texto(x0 + a * xw + bw / 2, y + 18, String(B), { tam: 13, peso: "700" });
    s += corchete(x0 + 1, x0 + a * xw + bw - 1, y + h + 10) + texto(x0 + (a * xw + bw) / 2, y + h + 26, num(c), { tam: 13, peso: "700" });
  } else {
    s += texto(x0 + a * xw + 8, y + 18, `${MENOS} ${B} = ${num(c)}`, { ancla: "start", tam: 13, peso: "700" });
  }
  y = 100;
  s += texto(x0, y - 8, `${b > 0 ? `Quita ${B} de` : `Suma ${B} a`} los dos lados:`, { ancla: "start", tam: 12, clase: "v-suave-t" });
  s += xs(y);
  s += corchete(x0 + 1, x0 + a * xw - 1, y + h + 10) + texto(x0 + 1, y + h + 26, `${a}x = ${num(c)} ${b > 0 ? MENOS : "+"} ${B} = ${num(a * x)}`, { ancla: "start", tam: 13, peso: "700" });
  s += texto(x0, y + h + 56, `Cada x: ${num(a * x)} ÷ ${a} = ${num(x)}`, { ancla: "start", tam: 14, peso: "700", clase: "v-bien-t" });
  return svg(320, y + h + 66, `Cinta de ${a} cajas x: ${a}x = ${num(a * x)}, así que x = ${x}`, s);
}

/** Función lineal: la tabla con x = 0, 1, 2, 3 y la x que se pregunta; +1 arriba, +m abajo. */
export function tablaLineal(m, b, x) {
  const xs0 = 52, cw = 44, ya = 40, yb = 72, h = 26;
  const cols = [0, 1, 2, 3, null, x];
  let s = texto(30, ya + 18, "x", { peso: "700", tam: 14 }) + texto(30, yb + 18, "y", { peso: "700", tam: 14 });
  cols.forEach((v, i) => {
    const cx = xs0 + i * cw + cw / 2;
    if (v === null) {
      s += texto(cx, ya + 18, "…", { tam: 14, clase: "v-suave-t" }) + texto(cx, yb + 18, "…", { tam: 14, clase: "v-suave-t" });
      return;
    }
    const clase = v === 0 ? "v-acento v-punteado" : v === x ? "v-bien" : "v-neutro";
    s += caja(xs0 + i * cw + 2, ya, cw - 4, h, clase, 3) + caja(xs0 + i * cw + 2, yb, cw - 4, h, clase, 3);
    s += texto(cx, ya + 18, String(v), { peso: "700", tam: 13 });
    s += texto(cx, yb + 18, num(m * v + b), { peso: "700", tam: 13, clase: v === x ? "v-bien-t" : "v-t" });
  });
  for (let i = 0; i < 3; i++) {
    const c1 = xs0 + i * cw + cw / 2 + 4, c2 = c1 + cw - 8;
    // La columna x = 0 no viene en el reactivo: se obtiene hacia atrás desde x = 1 (Carbon y Neon, ronda 2).
    const atras = i === 0;
    s += arco(c1, c2, ya - 2, 24, "--tinta-suave") + texto((c1 + c2) / 2, ya - 17, atras ? `${MENOS}1` : "+1", { clase: "v-suave-t", tam: 11 });
    s += arco(c1, c2, yb + h + 2, -24) + texto((c1 + c2) / 2, yb + h + 28, atras ? `${MENOS}${m}` : `+${m}`, { clase: "v-acento-t", peso: "700", tam: 12 });
  }
  s += texto(160, 152, `Hacia atrás, de x = 1 a x = 0: ${num(m + b)} ${MENOS} ${m} = ${b}.`, { tam: 11, clase: "v-suave-t" });
  s += texto(160, 174, `y = ${m}x + ${b} → ${m} × ${x} + ${b} = ${num(m * x + b)}`, { tam: 13, peso: "700", clase: "v-bien-t" });
  return svg(320, 184, `Tabla de y = ${m}x + ${b}: con x = 0, y = ${b}; con x = ${x}, y = ${m * x + b}`, s);
}

/** Lectura de una operación: n grupos iguales de p pesos. */
export function gruposIguales(n, p) {
  // Más de 6 cajas van en dos filas: en una sola quedaban apretadas a 375 px (Carbon y Neon, ronda 2).
  const filas = n > 6 ? 2 : 1, porFila = Math.ceil(n / filas);
  const x0 = 16, ancho = 288, w = Math.min(ancho / porFila, 64), y = 30, h = 34, sep = 6;
  const total = porFila * w, xi = x0 + (ancho - total) / 2;
  let s = texto(x0, 16, `${n} cuadernos de $${p} cada uno`, { ancla: "start", tam: 12, peso: "700" });
  for (let i = 0; i < n; i++) {
    const fila = Math.floor(i / porFila), col = i % porFila, yy = y + fila * (h + sep);
    s += caja(xi + col * w + 2, yy, w - 4, h, "v-acento", 4) + texto(xi + col * w + w / 2, yy + 22, `$${p}`, { tam: 12, peso: "700" });
  }
  const yb = y + filas * h + (filas - 1) * sep;
  s += corchete(xi + 2, xi + total - 2, yb + 14);
  s += texto(160, yb + 34, `${n} grupos iguales de ${p}: ${n} × ${p} = $${num(n * p)}`, { tam: 13, peso: "700", clase: "v-bien-t" });
  s += texto(160, yb + 56, `No es ${p} + ${n}: eso suma pesos con cuadernos.`, { tam: 11, clase: "v-suave-t" });
  return svg(320, yb + 66, `${n} cajas de $${p}: ${n} × ${p} = ${n * p} pesos`, s);
}

/** Lectura de un horario: las salidas en una línea del día; los regresos, otro dato, aparte y tenues. */
export function lineaHorarios(salidas, idx, orden, horas = 2) {
  const x0 = 22, x1 = 298, h0 = 6, h1 = 20, y = 76, y2 = 136;
  const X = (hr) => x0 + ((x1 - x0) * (hr - h0)) / (h1 - h0);
  const enHoras = (t) => { const [hh, mm] = t.split(":").map(Number); return hh + mm / 60; };
  const hora = (hr) => { const hh = Math.floor(hr + 1e-9); return `${hh}:${String(Math.round((hr - hh) * 60)).padStart(2, "0")}`; };
  let s = texto(x0 - 6, 16, "Salidas", { ancla: "start", tam: 12, peso: "700" });
  s += linea(x0, y, x1, y);
  for (let hh = h0; hh <= h1; hh += 2) s += linea(X(hh), y - 4, X(hh), y + 4) + texto(X(hh), y + 19, String(hh), { clase: "v-suave-t", tam: 11 });
  salidas.forEach((t, i) => {
    const sel = i === idx;
    const xx = X(enHoras(t));
    s += `<circle cx="${r1(xx)}" cy="${y}" r="${sel ? 7 : 5}" class="${sel ? "v-punto-bien" : "v-punto-neutro"}"/>`;
    s += texto(xx, y - 30, `${i + 1}.ª`, { tam: 11, peso: sel ? "700" : "", clase: sel ? "v-bien-t" : "v-suave-t" });
    s += texto(xx, y - 14, t, { tam: sel ? 13 : 12, peso: "700", clase: sel ? "v-bien-t" : "v-t" });
  });
  s += `<line x1="${x0}" y1="${y2}" x2="${x1}" y2="${y2}" class="v-guia"/>`;
  s += texto(x0 - 6, y2 - 12, `Regresos (+${horas} h): no los pide la pregunta`, { ancla: "start", tam: 11, clase: "v-suave-t" });
  salidas.forEach((t) => {
    const xx = X(enHoras(t) + horas);
    s += `<circle cx="${r1(xx)}" cy="${y2}" r="5" class="v-quitado-neutro"/>` + texto(xx, y2 + 18, hora(enHoras(t) + horas), { clase: "v-suave-t", tam: 11 });
  });
  s += texto(160, y2 + 44, `La ${orden} salida es a las ${salidas[idx]}.`, { tam: 13, peso: "700", clase: "v-bien-t" });
  return svg(320, y2 + 54, `Línea del día con las salidas ${salidas.join(", ")}; la ${orden} es a las ${salidas[idx]}`, s);
}

/** Lectura de datos: cuántos y a cuánto entran en la cuenta; la hora no. */
export function datosNecesarios(n, p, hora) {
  const w = 94, h = 48, y = 26, xs = [10, 113, 216];
  let s = texto(10, 15, "Para saber cuánto junta en un día:", { ancla: "start", tam: 12, peso: "700" });
  const tarjeta = (i, grande, chico, clase) =>
    caja(xs[i], y, w, h, clase, 6) + texto(xs[i] + w / 2, y + 21, grande, { tam: i === 2 ? 11 : 16, peso: "700" }) + texto(xs[i] + w / 2, y + 38, chico, { tam: 11, clase: "v-suave-t" });
  s += tarjeta(0, num(n), "elotes al día", "v-bien") + tarjeta(1, `$${p}`, "cada elote", "v-bien") + tarjeta(2, hora, "hora en que abre", "v-quitado-neutro");
  // La hora queda legible: una equis en la esquina de su tarjeta en vez de tacharla encima (ronda 2).
  s += linea(xs[2] + w - 15, y - 6, xs[2] + w - 3, y + 6, "v-flecha-error") + linea(xs[2] + w - 3, y - 6, xs[2] + w - 15, y + 6, "v-flecha-error");
  s += texto(xs[2] + w / 2, y + h + 18, "no entra", { clase: "v-error-t", peso: "700", tam: 11 }) + texto(xs[2] + w / 2, y + h + 32, "en la cuenta", { clase: "v-error-t", tam: 11 });
  const yr = y + h + 30, cx = (xs[0] + xs[1] + w) / 2;
  s += linea(xs[0] + w / 2, y + h, cx - 20, yr, "v-flecha-bien") + linea(xs[1] + w / 2, y + h, cx + 20, yr, "v-flecha-bien");
  s += caja(cx - 82, yr, 164, 30, "v-bien", 6) + texto(cx, yr + 20, `${n} × $${p} = $${num(n * p)}`, { tam: 13, peso: "700", clase: "v-bien-t" });
  return svg(320, yr + 40, `${n} elotes por $${p} dan $${num(n * p)}; la hora en que abre no entra en la cuenta`, s);
}
