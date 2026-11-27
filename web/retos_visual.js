// retos_visual.js: los dibujos interactivos de los retos integradores. Funciones puras: reciben los números
// del reto y el estado del control (hectáreas, cláusula, filtro) y devuelven el SVG. La pantalla los vuelve
// a dibujar cuando el alumno mueve el control.

import { miles } from "./retos.js";

const W = 320;
const r1 = (x) => Math.round(x * 10) / 10;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const T = (x, y, s, { tam = 10, ancla = "middle", peso = null, clase = "v-t" } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}" font-size="${tam}"${peso ? ` font-weight="${peso}"` : ""}>${esc(s)}</text>`;
const L = (x1, y1, x2, y2, clase = "v-eje") => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${clase}"/>`;
const R = (x, y, w, h, clase, rx = 0) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${rx}" class="${clase}"/>`;
const svg = (alto, cuerpo, etiqueta) => `<svg class="v" viewBox="0 0 ${W} ${Math.ceil(alto)}" role="img" aria-label="${esc(etiqueta)}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;

/** Agua: hectáreas × agua por hectárea = área. La curva marca todas las combinaciones que gastan justo el permiso. */
export function dibujoAgua(v, ha) {
  const { ha0, c0, c1, tope } = v;
  const xMax = Math.max(v.ha1, ha) + 15;
  const yMax = c0 * 1.25;
  const x0 = 40, y0 = 200, ancho = 266, alto = 170;
  const X = (h) => x0 + (h / xMax) * ancho;
  const Y = (c) => y0 - (c / yMax) * alto;
  let s = L(x0, y0, x0 + ancho, y0) + L(x0, y0, x0, y0 - alto);
  for (let h = 0; h <= xMax; h += 10) s += L(X(h), y0, X(h), y0 + 4) + T(X(h), y0 + 15, String(h), { tam: 9, clase: "v-t v-suave-t" });
  for (const c of [c1, c0]) s += L(x0 - 4, Y(c), x0, Y(c)) + T(x0 - 6, Y(c) + 3, miles(c), { tam: 8, ancla: "end", clase: "v-t v-suave-t" });
  s += T(x0 + ancho, y0 + 28, "hectáreas", { tam: 9, ancla: "end", clase: "v-t v-suave-t" });
  s += T(x0 + 4, y0 - alto - 6, "m³ por hectárea", { tam: 9, ancla: "start", clase: "v-t v-suave-t" });
  // La curva del permiso: c = tope / h.
  const puntos = [];
  for (let h = tope / yMax; h <= xMax; h += xMax / 80) puntos.push(`${r1(X(h))},${r1(Y(tope / h))}`);
  s += `<polyline points="${puntos.join(" ")}" class="v-curva"/>`;
  // El ciclo pasado (punteado) y la propuesta (relleno).
  const total = ha * c1;
  const cabe = total <= tope;
  s += R(x0, Y(c1), X(ha) - x0, y0 - Y(c1), cabe ? "v-acento" : "v-error");
  s += R(x0, Y(c0), X(ha0) - x0, y0 - Y(c0), "v-quitado-neutro");
  s += `<circle cx="${r1(X(ha))}" cy="${r1(Y(c1))}" r="5" class="${cabe ? "v-punto-bien" : "v-punto-error"}"/>`;
  s += T(x0 + 6, Y(c0) - 4, `ciclo pasado: ${ha0} ha, ${miles(ha0 * c0)} m³`, { tam: 9, ancla: "start" });
  s += T((x0 + X(ha)) / 2, Y(c1) + 16, `${ha} ha × ${miles(c1)} = ${miles(total)} m³`, { tam: 10, peso: 700 });
  // El rótulo del permiso va al final, arriba a la derecha, para que ningún rectángulo lo tape.
  s += T(x0 + ancho, y0 - alto + 2, `curva del permiso: ${miles(tope)} m³`, { tam: 9, ancla: "end", peso: 700, clase: "v-t v-error-t" });
  return {
    svg: svg(232, s, "Área de agua contra la curva del permiso"),
    pie: cabe
      ? `Con ${ha} hectáreas la esquina queda debajo de la curva: ${miles(total)} m³ caben en el permiso de ${miles(tope)} m³.`
      : `Con ${ha} hectáreas la esquina pasa la curva: ${miles(total)} m³ rebasan el permiso por ${miles(total - tope)} m³. El rectángulo bajó de altura, pero se hizo mucho más ancho.`,
  };
}

/** Zapatos: ingreso contra costo según los pares, y el golpe de la cláusula al final. */
export function dibujoZapatos(v, clausula) {
  const { F, cu, pr, N, pen, faltan } = v;
  const I = N * pr;
  const G = F + N * cu;
  const descuento = clausula === "total" ? (pen * I) / 100 : (pen * faltan * pr) / 100;
  const final = I - descuento;
  const xMax = N * 1.1;
  const yMax = Math.max(I, G) * 1.08;
  const x0 = 46, y0 = 196, ancho = 260, alto = 170;
  const X = (n) => x0 + (n / xMax) * ancho;
  const Y = (p) => y0 - (p / yMax) * alto;
  let s = L(x0, y0, x0 + ancho, y0) + L(x0, y0, x0, y0 - alto);
  for (let n = 0; n <= xMax; n += 50) s += L(X(n), y0, X(n), y0 + 4) + T(X(n), y0 + 15, String(n), { tam: 9, clase: "v-t v-suave-t" });
  for (const p of [F, G]) s += L(x0 - 4, Y(p), x0, Y(p)) + T(x0 - 6, Y(p) + 3, `$${miles(p / 1000)} mil`, { tam: 8, ancla: "end", clase: "v-t v-suave-t" });
  s += T(x0 + ancho, y0 + 28, "pares vendidos", { tam: 9, ancla: "end", clase: "v-t v-suave-t" });
  s += L(X(0), Y(F), X(xMax), Y(F + cu * xMax), "v-linea-costo");
  s += L(X(0), Y(0), X(xMax), Y(pr * xMax), "v-linea-ingreso");
  const eq = F / (pr - cu);
  s += `<circle cx="${r1(X(eq))}" cy="${r1(Y(pr * eq))}" r="4" class="v-suave"/>`;
  s += T(X(eq) - 4, Y(pr * eq) - 8, `sin pérdida desde ${Math.ceil(eq)} pares`, { tam: 9, ancla: "end" });
  s += T(X(xMax) - 2, Y(pr * xMax) - 6, "ingreso", { tam: 9, ancla: "end", peso: 600, clase: "v-t v-acento-t" });
  s += T(X(xMax) - 2, Y(F + cu * xMax) + 14, "costo", { tam: 9, ancla: "end", peso: 600 });
  // El descuento de la cláusula, como una caída al final del lote.
  s += L(X(N), Y(I), X(N), Y(final), final >= G ? "v-caida" : "v-caida-error");
  s += `<circle cx="${r1(X(N))}" cy="${r1(Y(final))}" r="5" class="${final >= G ? "v-punto-bien" : "v-punto-error"}"/>`;
  s += T(X(N) - 6, Y(final) + (final >= G ? -6 : 14), `cobra ${final < 0 ? "" : "$"}${miles(final)}`, { tam: 9, ancla: "end", peso: 700 });
  const res = final - G;
  return {
    svg: svg(228, s, "Gráfica de ingreso contra costo con el descuento de la cláusula"),
    pie: `Cláusula ${clausula === "total" ? "sobre el total" : "sobre lo que falte"}: el descuento es $${miles(descuento)}, así que cobra $${miles(final)} y gasta $${miles(G)}. ${res >= 0 ? `Gana $${miles(res)}.` : `Pierde $${miles(-res)}: el punto cae debajo de la línea de costo.`}`,
  };
}

/** Marea roja: los 200 bancos en una cuadrícula; filtrar los positivos deja ver cuántos son falsa alarma. */
export function dibujoMarea(v, soloPositivos) {
  const { T: total, c, det, fpn } = v;
  const cols = 20;
  const lado = 14;
  const x0 = 20, y0 = 10;
  let s = "";
  for (let i = 0; i < total; i++) {
    const tipo = i < det ? "tox-pos" : i < c ? "tox-neg" : i < c + fpn ? "lim-pos" : "lim-neg";
    const positivo = tipo.endsWith("pos");
    const x = x0 + (i % cols) * lado;
    const y = y0 + Math.floor(i / cols) * lado;
    s += `<rect x="${x}" y="${y}" width="${lado - 2}" height="${lado - 2}" rx="2" class="v-${tipo}${soloPositivos && !positivo ? " v-apagado" : ""}"/>`;
  }
  const yl = y0 + Math.ceil(total / cols) * lado + 12;
  const leyenda = [["tox-pos", `con toxina, tira +: ${det}`], ["tox-neg", `con toxina, tira −: ${c - det}`], ["lim-pos", `limpio, tira +: ${fpn}`], ["lim-neg", `limpio, tira −: ${total - c - fpn}`]];
  leyenda.forEach(([k, t], i) => {
    const x = x0 + (i % 2) * 150;
    const y = yl + Math.floor(i / 2) * 18;
    s += `<rect x="${x}" y="${y - 9}" width="11" height="11" rx="2" class="v-${k}"/>` + T(x + 16, y, t, { tam: 9, ancla: "start" });
  });
  const pos = det + fpn;
  return {
    svg: svg(yl + 32, s, "Cuadrícula de 200 bancos de ostión"),
    pie: soloPositivos
      ? `De ${pos} tiras positivas, ${det} son de bancos con toxina: ${miles(Math.round((1000 * det) / pos) / 10)} %, no ${Math.round((100 * det) / c)} %. Las otras ${fpn} son falsas alarmas de bancos limpios, que son muchos más.`
      : `Cada cuadrito es un banco. Toca «Solo positivos» para ver qué hay detrás de una tira positiva.`,
  };
}
