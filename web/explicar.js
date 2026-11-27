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
