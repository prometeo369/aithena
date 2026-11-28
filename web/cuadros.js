// cuadros.js: las explicaciones visuales como historias de 2 a 4 cuadros (pedido del dueño, 28-nov: «Las
// figuras son slop... mejora la visualización y entendimiento. Que tengan mucha mejor narrativa»).
//
// Cada cuadro es una frase grande en HTML y un dibujo simple en SVG. Las reglas de cada historia:
// - el primer cuadro usa los objetos y las palabras del problema (los pesos de Rosa, el taxi, los elotes);
// - un cuadro muestra la jugada tentadora equivocada y qué le hace el dibujo;
// - entre un cuadro y el siguiente algo cambia a la vista (se parte, se mueve, se quita);
// - el último cuadro comprueba la respuesta contra la pregunta.
//
// Funciones puras: devuelven HTML con las clases de dibujo de la app (claro y oscuro salen de las mismas
// variables de color). Todo texto que viene de datos entra con esc().

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
export const MENOS = "−";
export const num = (n) => (n < 0 ? `${MENOS}${Math.abs(n)}` : String(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const r1 = (x) => Math.round(x * 10) / 10;

/** Un número o dato en negritas dentro de la frase de un cuadro. */
export const f = (x) => `<b>${esc(typeof x === "number" ? num(x) : x)}</b>`;

export const svg = (w, h, etiqueta, cuerpo) =>
  `<svg class="v cuadro-svg" viewBox="0 0 ${w} ${Math.ceil(h)}" role="img" aria-label="${esc(etiqueta)}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;

export const texto = (x, y, t, { ancla = "middle", clase = "v-t", tam = 15, peso = "" } = {}) =>
  `<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}" font-size="${tam}"${peso ? ` font-weight="${peso}"` : ""}>${esc(t)}</text>`;

export const caja = (x, y, w, h, clase, rx = 6) =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${rx}" class="${clase}"/>`;

export const linea = (x1, y1, x2, y2, clase = "v-eje") =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${clase}"/>`;

/** Flecha recta con punta. `color` es el nombre de una variable de color (--acento, --bien, --error). */
export function flecha(x1, y1, x2, y2, color = "--acento", { grosor = 2.5, punteada = false } = {}) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const p = 9;
  const a1 = ang + Math.PI - 0.45, a2 = ang + Math.PI + 0.45;
  const punta = `${r1(x2)},${r1(y2)} ${r1(x2 + p * Math.cos(a1))},${r1(y2 + p * Math.sin(a1))} ${r1(x2 + p * Math.cos(a2))},${r1(y2 + p * Math.sin(a2))}`;
  return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2 - 4 * Math.cos(ang))}" y2="${r1(y2 - 4 * Math.sin(ang))}" style="stroke: var(${color}); stroke-width: ${grosor}${punteada ? "; stroke-dasharray: 6 4" : ""}"/>` +
    `<polygon points="${punta}" style="fill: var(${color})"/>`;
}

/** Arco con punta de flecha de x1 a x2 sobre la línea y (alto > 0 hacia arriba). */
export function salto(x1, x2, y, alto, color = "--acento", { punteada = false } = {}) {
  const cx = (x1 + x2) / 2;
  const dir = x2 >= x1 ? 1 : -1;
  const p = 8;
  const fin = `${r1(x2)},${r1(y)} ${r1(x2 - dir * p * 0.55)},${r1(y - p)} ${r1(x2 + dir * p * 0.35)},${r1(y - p * 0.9)}`;
  return `<path d="M ${r1(x1)} ${r1(y)} Q ${r1(cx)} ${r1(y - 2 * alto)} ${r1(x2)} ${r1(y)}" style="fill: none; stroke: var(${color}); stroke-width: 2.5${punteada ? "; stroke-dasharray: 6 4" : ""}"/>` +
    `<polygon points="${fin}" style="fill: var(${color})"/>`;
}

/** Tache: dos trazos rojos cruzados centrados en (x, y). */
export const tache = (x, y, r = 9) =>
  `<line x1="${r1(x - r)}" y1="${r1(y - r)}" x2="${r1(x + r)}" y2="${r1(y + r)}" class="v-flecha-error"/>` +
  `<line x1="${r1(x + r)}" y1="${r1(y - r)}" x2="${r1(x - r)}" y2="${r1(y + r)}" class="v-flecha-error"/>`;

/** Palomita verde centrada en (x, y). */
export const palomita = (x, y, r = 9) =>
  `<polyline points="${r1(x - r)},${r1(y)} ${r1(x - r / 3)},${r1(y + r * 0.7)} ${r1(x + r)},${r1(y - r * 0.8)}" style="fill: none; stroke: var(--bien); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round"/>`;

/**
 * La historia completa. cuadros: [{ texto: HTML ya escapado, svg, tono: "error" | "clave" | "bien" | undefined,
 * marca: texto corto opcional sobre el cuadro («Tentador», «La clave», «Comprueba») }].
 */
export function historia(titulo, cuadros) {
  const items = cuadros.map((c, i) => {
    const tono = c.tono ? ` cuadro-${c.tono}` : "";
    const marca = c.marca ? `<span class="cuadro-marca">${esc(c.marca)}</span>` : "";
    return `<li class="cuadro${tono}" style="--i:${i}"><div class="cuadro-cabeza"><span class="cuadro-n" aria-hidden="true">${i + 1}</span>${marca}</div><p class="cuadro-texto">${c.texto}</p>${c.svg ?? ""}</li>`;
  }).join("");
  return `<div class="cuadros"><p class="cuadros-titulo">${esc(titulo)}</p><ol class="cuadros-lista">${items}</ol></div>`;
}

// ---------------------------------------------------------------------------------------------------------
// M15: ecuación de dos pasos, a·x + b = c.
// Con b positivo, la cinta: lo que sobra se quita de los dos lados. Con b negativo, la recta: a 2x le quitaron 7
// y quedó −1; para deshacerlo se camina de regreso, hacia la derecha.
// ---------------------------------------------------------------------------------------------------------

function cintaX(x0, y, a, xw, h, etiqueta = "x", clase = "v-acento") {
  let s = "";
  for (let i = 0; i < a; i++) s += caja(x0 + i * xw + 1.5, y, xw - 3, h, clase, 5) + texto(x0 + i * xw + xw / 2, y + h / 2 + 5, etiqueta, { tam: 15, peso: "700", clase: clase === "v-bien" ? "v-bien-t" : "v-acento-t" });
  return s;
}

export function historiaEcuacion(a, x, b, c) {
  const B = Math.abs(b);
  const ec = `${a}x ${b < 0 ? MENOS : "+"} ${B} = ${num(c)}`;
  // La cinta solo cuando cabe (c > b): con c ≤ b el ancho de las x salía negativo (Gemini Neon XHigh, 28-nov).
  if (b > 0 && c > b) return historiaEcuacionCinta(a, x, b, c, ec);
  return historiaEcuacionRecta(a, x, b, c, ec);
}

function historiaEcuacionCinta(a, x, b, c, ec) {
  // Escala: la cinta completa (c) mide 280; las x y el b a proporción, con un mínimo legible para b.
  const x0 = 20, W = 280, h = 34;
  const bw = Math.max(34, (W * b) / c);
  const xw = (W - bw) / a;
  const arriba = (y, conB = true, apagarB = false) =>
    cintaX(x0, y, a, xw, h) + (conB ? caja(x0 + a * xw + 1.5, y, bw - 3, h, apagarB ? "v-quitado" : "v-neutro", 5) + texto(x0 + a * xw + bw / 2, y + h / 2 + 5, String(b), { tam: 15, peso: "700", clase: apagarB ? "v-error-t" : "v-t" }) : "");
  const abajo = (y, largo, etiqueta, clase = "v-neutro", claseT = "v-t") =>
    caja(x0 + 1.5, y, largo - 3, h, clase, 5) + texto(x0 + largo / 2, y + h / 2 + 5, etiqueta, { tam: 15, peso: "700", clase: claseT });

  // 1. La ecuación como dos cintas del mismo largo.
  let s1 = arriba(10) + abajo(10 + h + 10, W, num(c));
  s1 += texto(x0 + W / 2, 10 + 2 * h + 34, "mismo largo arriba y abajo", { tam: 13, clase: "v-suave-t" });
  const c1 = svg(320, 2 * h + 52, `${ec} como dos cintas del mismo largo`, s1);

  // 2. Lo tentador: repartir todo c entre a, sin quitar b. Los cortes no caen donde terminan las x.
  let s2 = arriba(10) + abajo(10 + h + 10, W, "", "v-neutro");
  for (let k = 1; k < a; k++) {
    const xc = x0 + (W * k) / a;
    s2 += `<line x1="${r1(xc)}" y1="${10 + h + 10}" x2="${r1(xc)}" y2="${10 + 2 * h + 10}" style="stroke: var(--error); stroke-width: 2.5; stroke-dasharray: 5 3"/>`;
    s2 += linea(x0 + k * xw, 10, x0 + k * xw, 10 + h + 10, "v-guia");
  }
  const parte = r1(c / a);
  for (let k = 0; k < a; k++) s2 += texto(x0 + (W * (k + 0.5)) / a, 10 + h + 10 + h / 2 + 5, `${num(c)} ÷ ${a}`, { tam: 12, clase: "v-error-t", peso: "700" });
  s2 += tache(x0 + W - 12, 10 + 2 * h + 30, 7) + texto(x0 + W - 26, 10 + 2 * h + 35, "los cortes no caen bajo las x", { ancla: "end", tam: 13, clase: "v-error-t" });
  const c2 = svg(320, 2 * h + 56, `Repartir ${c} entre ${a} sin quitar ${b} da partes de ${parte} que no coinciden con las x`, s2);

  // 3. La clave: quitar b de los dos lados. Arriba se va el bloque b; abajo se corta el mismo largo.
  let s3 = arriba(10, true, true);
  s3 += caja(x0 + 1.5, 10 + h + 10, a * xw - 3, h, "v-acento", 5) + texto(x0 + (a * xw) / 2, 10 + h + 10 + h / 2 + 5, num(c - b), { tam: 15, peso: "700", clase: "v-acento-t" });
  s3 += caja(x0 + a * xw + 1.5, 10 + h + 10, bw - 3, h, "v-quitado", 5) + texto(x0 + a * xw + bw / 2, 10 + h + 10 + h / 2 + 5, String(b), { tam: 15, peso: "700", clase: "v-error-t" });
  s3 += texto(x0 + a * xw + bw / 2, 10 + 2 * h + 32, `${MENOS}${b}`, { tam: 14, peso: "700", clase: "v-error-t" });
  s3 += texto(x0, 10 + 2 * h + 32, `${a}x = ${num(c)} ${MENOS} ${b} = ${num(c - b)}`, { ancla: "start", tam: 15, peso: "700" });
  const c3 = svg(320, 2 * h + 46, `Se quita ${b} de los dos lados: ${a}x = ${c - b}`, s3);

  // 4. Repartir lo que queda y comprobar.
  let s4 = cintaX(x0, 10, a, xw, h) + cintaX(x0, 10 + h + 10, a, xw, h, num(x), "v-bien");
  s4 += texto(x0, 10 + 2 * h + 34, `${a} × ${x} + ${b} = ${num(c)}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + 200, 10 + 2 * h + 29);
  const c4 = svg(320, 2 * h + 48, `Cada x vale ${x}; ${a} × ${x} + ${b} = ${c}`, s4);

  return historia(`Cómo se resuelve ${ec}`, [
    { texto: `${f(`${a}x + ${b}`)} y ${f(c)} miden lo mismo: ${f(a)} cajas iguales y un pedazo de ${f(b)} forman una cinta tan larga como ${f(c)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Repartir ${f(c)} entre ${f(a)} de una vez. No funciona: dentro de ${f(c)} también está el ${f(b)}, y los cortes caen fuera de las x.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Quita el ${f(b)} de los dos lados. Arriba se van los ${f(b)}; abajo, el mismo pedazo. Quedan ${f(a)} cajas iguales a ${f(c - b)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Reparte ${f(c - b)} en ${f(a)} partes iguales: cada x vale ${f(x)}. Regresa a la ecuación: ${f(`${a} × ${x} + ${b} = ${num(c)}`)}.`, svg: c4 },
  ]);
}

function historiaEcuacionRecta(a, x, b, c, ec) {
  const B = Math.abs(b);
  const ax = a * x;
  // La recta va de un poco antes del menor valor que aparece a un poco después del mayor.
  const lo = Math.min(c - B, c, ax, 0) - 1, hi = Math.max(ax, c, 0) + 1;
  const x0 = 18, x1 = 302, y = 60;
  const X = (v) => x0 + ((x1 - x0) * (v - lo)) / (hi - lo);
  const eje = () => {
    let s = linea(x0, y, x1, y);
    const paso = hi - lo > 30 ? 10 : hi - lo > 14 ? 5 : 1;
    for (let v = Math.ceil(lo / paso) * paso; v <= hi; v += paso) s += linea(X(v), y - 5, X(v), y + 5) + (v === 0 && Math.abs(X(0) - X(c)) > 26 && Math.abs(X(0) - X(ax)) > 26 ? texto(X(0), y + 22, "0", { tam: 13, clase: "v-suave-t" }) : "");
    return s;
  };
  const punto = (v, clase, etiqueta, claseT = "v-t", arriba = false) =>
    `<circle cx="${r1(X(v))}" cy="${y}" r="7" class="${clase}"/>` + texto(X(v), arriba ? y - 16 : y + 26, etiqueta, { tam: 15, peso: "700", clase: claseT });

  // 1. A 2x le quitaron 7 y quedó −1: el salto hacia la izquierda.
  let s1 = eje() + salto(X(ax), X(c), y - 8, 24, "--acento") + texto((X(ax) + X(c)) / 2, y - 40, `${MENOS}${B}`, { tam: 15, peso: "700", clase: "v-acento-t" });
  s1 += `<circle cx="${r1(X(ax))}" cy="${y}" r="8" class="v-hueco"/>` + texto(X(ax), y + 26, `${a}x`, { tam: 15, peso: "700" }) + punto(c, "v-punto-neutro", num(c));
  const c1 = svg(320, y + 36, `${a}x menos ${B} da ${c}`, s1);

  // 2. Lo tentador: restar otra vez y alejarse.
  let s2 = eje() + punto(c, "v-punto-neutro", num(c));
  s2 += salto(X(c), X(c - B), y - 8, 22, "--error", { punteada: true }) + texto((X(c) + X(c - B)) / 2, y - 38, `${num(c)} ${MENOS} ${B} = ${num(c - B)}`, { tam: 13, peso: "700", clase: "v-error-t" });
  s2 += `<circle cx="${r1(X(c - B))}" cy="${y}" r="7" class="v-punto-error"/>` + tache(X(c - B), y + 24, 7);
  const c2 = svg(320, y + 40, `Restar ${B} otra vez lleva a ${c - B}, más lejos`, s2);

  // 3. La clave: deshacer el paso, caminar de regreso.
  let s3 = eje() + punto(c, "v-punto-neutro", num(c));
  s3 += salto(X(c), X(ax), y - 8, 24, "--bien") + texto((X(c) + X(ax)) / 2, y - 40, `+${B}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  s3 += punto(ax, "v-punto-bien", `${a}x = ${num(ax)}`, "v-bien-t");
  const c3 = svg(320, y + 36, `Sumar ${B} regresa a ${ax}: ${a}x = ${ax}`, s3);

  // 4. Repartir y comprobar.
  const w = 270 / a;
  let s4 = "";
  for (let i = 0; i < a; i++) s4 += caja(25 + i * w + 1.5, 8, w - 3, 32, "v-bien", 5) + texto(25 + i * w + w / 2, 30, `x = ${x}`, { tam: 14, peso: "700", clase: "v-bien-t" });
  s4 += texto(25, 66, `${a} × ${x} ${MENOS} ${B} = ${num(c)}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(230, 61);
  const c4 = svg(320, 78, `Cada x vale ${x}; ${a} × ${x} − ${B} = ${c}`, s4);

  return historia(`Cómo se resuelve ${ec}`, [
    { texto: `A ${f(`${a}x`)} le quitaron ${f(B)} y quedó ${f(c)}. En la recta: desde ${f(`${a}x`)}, ${f(B)} pasos a la izquierda.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Hacer ${f(`${num(c)} ${MENOS} ${B}`)}. Eso camina otra vez a la izquierda y se aleja de ${f(`${a}x`)}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Deshaz el paso: desde ${f(c)}, regresa ${f(B)} a la derecha. Llegas a ${f(ax)}, así que ${f(`${a}x = ${num(ax)}`)}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `${f(a)} x iguales hacen ${f(ax)}: cada una vale ${f(x)}. En la ecuación: ${f(`${a} × ${x} ${MENOS} ${B} = ${num(c)}`)}.`, svg: c4 },
  ]);
}
