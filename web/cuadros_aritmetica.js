// cuadros_aritmetica.js: historias en cuadros de M2 (resta con dinero), M3 (multiplicar por partes),
// M10 (precio por kilo), M11 (descuento en porcentaje) y M12 (temperatura bajo cero).
//
// Mismas reglas que cuadros.js: el primer cuadro usa los objetos del problema, un cuadro muestra la jugada
// tentadora y qué le hace el dibujo, algo cambia a la vista entre cuadros y el último comprueba la respuesta.

import { historia, svg, texto, caja, linea, flecha, salto, tache, palomita, f, num, MENOS, r1 } from "./cuadros.js";

const pesos = (n) => `$${num(n)}`;

// ---------------------------------------------------------------------------------------------------------
// M2: Rosa llevaba $a y gastó $b. Le queda a − b, contando hacia arriba desde b.
// ---------------------------------------------------------------------------------------------------------

export function historiaM2(b, a) {
  const d = a - b;
  const at = Math.floor(a / 10), au = a % 10, bt = Math.floor(b / 10), bu = b % 10;
  // La jugada tentadora: «la chica de la grande» en cada columna, sin pedir prestado.
  const errU = Math.abs(au - bu), errD = Math.abs(at - bt);
  const err = 10 * errD + errU;
  const x0 = 20, W = 280, h = 34;

  // 1. Lo que llevaba, partido en lo que gastó y lo que le queda.
  const wb = (W * b) / a;
  let s1 = texto(x0, 16, `Llevaba ${pesos(a)}`, { ancla: "start", tam: 15, peso: "700" });
  s1 += caja(x0 + 1.5, 24, W - 3, h, "v-neutro", 5) + texto(x0 + W / 2, 24 + h / 2 + 5, pesos(a), { tam: 15, peso: "700" });
  const y2 = 24 + h + 10;
  s1 += caja(x0 + 1.5, y2, wb - 3, h, "v-acento", 5) + texto(x0 + wb / 2, y2 + h / 2 + 5, `gastó ${pesos(b)}`, { tam: 14, peso: "700", clase: "v-acento-t" });
  s1 += caja(x0 + wb + 1.5, y2, W - wb - 3, h, "v-hueco v-punteado", 5) + texto(x0 + wb + (W - wb) / 2, y2 + h / 2 + 5, "?", { tam: 16, peso: "700" });
  s1 += texto(x0 + W, y2 + h + 20, "le queda", { ancla: "end", tam: 14, clase: "v-suave-t" });
  const c1 = svg(320, y2 + h + 28, `Barra de ${pesos(a)}: ${pesos(b)} gastados y lo que queda sin saber`, s1);

  // 2. Tentador: cifra por cifra da err; al sumarlo a b, la recta se pasa de a.
  const lo = b - 3, hi = b + err + 3;
  const X = (v) => 20 + (280 * (v - lo)) / (hi - lo);
  const y = 62;
  let s2 = linea(16, y, 304, y);
  s2 += `<circle cx="${r1(X(b))}" cy="${y}" r="6" class="v-punto-neutro"/>` + texto(X(b), y + 24, String(b), { tam: 15, peso: "700" });
  s2 += salto(X(b), X(b + err), y - 8, 22, "--error", { punteada: true }) + texto((X(b) + X(b + err)) / 2, y - 38, `+${err}`, { tam: 15, peso: "700", clase: "v-error-t" });
  // Si a queda pegado a b (61 y 59), su rótulo baja un renglón con una guía para no encimarse.
  const pegado = Math.abs(X(a) - X(b)) < 34;
  s2 += linea(X(a), y - 9, X(a), y + 9, "v-flecha-bien") + (pegado ? linea(X(a), y + 9, X(a), y + 30, "v-guia") : "");
  s2 += texto(X(a), pegado ? y + 46 : y + 24, String(a), { tam: 15, peso: "700", clase: "v-bien-t" });
  s2 += `<circle cx="${r1(X(b + err))}" cy="${y}" r="6" class="v-punto-error"/>`;
  s2 += linea(X(b + err), y + 8, X(b + err), y + 30, "v-guia") + texto(X(b + err), y + 46, String(b + err), { tam: 15, peso: "700", clase: "v-error-t" });
  s2 += tache(X(b + err) + 22, y + 41, 7);
  const c2 = svg(320, y + 56, `${b} + ${err} = ${b + err}: se pasa de ${a}`, s2);

  // 3. La clave: contar hacia arriba con saltos fáciles (a la decena, de decena en decena, al final).
  const paradas = [...new Set([b, Math.ceil(b / 10) * 10, a - (a % 10), a])].filter((v) => v >= b && v <= a).sort((p, q) => p - q);
  const saltos = paradas.slice(1).map((v, i) => v - paradas[i]);
  const minimo = 50, libre = 272 - minimo * saltos.length;
  const xs = [24];
  saltos.forEach((k) => xs.push(xs[xs.length - 1] + minimo + (libre * k) / d));
  const y3 = 72;
  let s3 = linea(16, y3, 304, y3);
  saltos.forEach((k, i) => {
    const alto = 18 + (24 * k) / d;
    s3 += salto(xs[i] + 3, xs[i + 1] - 3, y3 - 6, alto, "--acento") + texto((xs[i] + xs[i + 1]) / 2, y3 - 12 - alto, `+${k}`, { tam: 15, peso: "700", clase: "v-acento-t" });
  });
  paradas.forEach((v, i) => {
    const punta = i === 0 || i === paradas.length - 1;
    s3 += linea(xs[i], y3 - 6, xs[i], y3 + 6) + texto(xs[i], y3 + 24, String(v), { tam: 15, peso: punta ? "700" : "", clase: punta ? "v-t" : "v-suave-t" });
  });
  const c3 = svg(320, y3 + 32, `De ${b} a ${a} con saltos de ${saltos.join(", ")}`, s3);

  // 4. Comprueba: lo gastado y lo que queda vuelven a formar lo que llevaba.
  let s4 = caja(x0 + 1.5, 10, wb - 3, h, "v-acento", 5) + texto(x0 + wb / 2, 10 + h / 2 + 5, pesos(b), { tam: 15, peso: "700", clase: "v-acento-t" });
  const wd = W - wb;
  s4 += caja(x0 + wb + 1.5, 10, wd - 3, h, "v-bien", 5);
  s4 += wd >= 46
    ? texto(x0 + wb + wd / 2, 10 + h / 2 + 5, pesos(d), { tam: 15, peso: "700", clase: "v-bien-t" })
    : texto(x0 + W, 10 + h + 18, pesos(d), { ancla: "end", tam: 15, peso: "700", clase: "v-bien-t" });
  s4 += texto(x0, 10 + h + 40, `${b} + ${d} = ${a}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + 150, 10 + h + 35);
  const c4 = svg(320, h + 60, `${pesos(b)} gastados y ${pesos(d)} que quedan forman ${pesos(a)}`, s4);

  // Cada salto en negritas por separado: la lista entera en una sola negrita no se parte y desbordaba a 375 px.
  const dichos = saltos.map((k, i) => `${f(`+${k}`)} llega a ${f(paradas[i + 1])}`);
  const lista = dichos.length > 1 ? `${dichos.slice(0, -1).join(", ")} y ${dichos[dichos.length - 1]}` : dichos[0];
  return historia(`Cuánto le quedó a Rosa`, [
    { texto: `Rosa llevaba ${f(pesos(a))} al tianguis y gastó ${f(pesos(b))}. Lo que le queda es lo que le falta a ${f(b)} para llegar a ${f(a)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Restar la cifra chica de la grande: ${f(`${Math.max(au, bu)} ${MENOS} ${Math.min(au, bu)}`)} y ${f(`${at} ${MENOS} ${bt}`)} dan ${f(err)}. Pero ${f(`${b} + ${err} = ${b + err}`)}: se pasa de ${f(a)}.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Cuenta hacia arriba desde ${f(b)} con saltos fáciles: ${lista}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Los saltos suman ${f(`${saltos.join(" + ")} = ${d}`)}. Lo gastado más lo que queda: ${f(`${b} + ${d} = ${a}`)}. A Rosa le quedaron ${f(pesos(d))}.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M3: a × b como a paquetes de b tortillas; el rectángulo se parte en decenas y unidades.
// ---------------------------------------------------------------------------------------------------------

function tortillas(a, b, { x0 = 20, y0 = 30, W = 280, clase = (j) => "v-punto-neutro", opacidad = (j) => 1 } = {}) {
  const sx = W / b, sy = Math.min(16, sx * 1.4);
  const r = Math.min(4.6, sx * 0.34);
  let s = "";
  for (let i = 0; i < a; i++)
    for (let j = 0; j < b; j++)
      s += `<circle cx="${r1(x0 + sx * (j + 0.5))}" cy="${r1(y0 + sy * (i + 0.5))}" r="${r1(r)}" class="${clase(j)}"${opacidad(j) < 1 ? ` opacity="${opacidad(j)}"` : ""}/>`;
  return { s, sx, sy, alto: sy * a };
}

export function historiaM3(a, b) {
  const dec = b - (b % 10), uni = b % 10;
  const x0 = 20, W = 280, y0 = 30;

  // 1. Las tortillas acomodadas: a paquetes (filas) de b (columnas).
  const t1 = tortillas(a, b, { x0, y0, W });
  let s1 = texto(x0, 18, `${b} tortillas en cada paquete`, { ancla: "start", tam: 14, peso: "700" }) + t1.s;
  s1 += texto(x0, y0 + t1.alto + 22, `${a} paquetes, uno por fila`, { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c1 = svg(320, y0 + t1.alto + 30, `${a} filas de ${b} tortillas`, s1);

  // 2. Tentador: contar solo las decenas; las columnas de la orilla quedan fuera.
  const t2 = tortillas(a, b, { x0, y0, W, clase: (j) => (j < dec ? "v-punto-neutro" : "v-punto-error"), opacidad: (j) => (j < dec ? 1 : 0.45) });
  const xu = x0 + t2.sx * dec;
  let s2 = texto(x0 + (t2.sx * dec) / 2, 18, `${a} × ${dec} = ${a * dec}`, { tam: 14, peso: "700", clase: "v-acento-t" }) + t2.s;
  s2 += `<rect x="${r1(xu + 1)}" y="${y0 - 3}" width="${r1(W - t2.sx * dec - 2)}" height="${r1(t2.alto + 6)}" rx="5" class="v-quitado"/>`;
  s2 += tache(xu + (W - t2.sx * dec) / 2, y0 + t2.alto + 16, 7);
  s2 += texto(x0 + W, y0 + t2.alto + 40, `sin contar: ${a} × ${uni} = ${a * uni}`, { ancla: "end", tam: 14, peso: "700", clase: "v-error-t" });
  const c2 = svg(320, y0 + t2.alto + 48, `Solo ${a} × ${dec}: faltan ${a * uni} tortillas de las columnas de la orilla`, s2);

  // 3. La clave: partir el rectángulo en dos y contar cada parte.
  const hR = Math.min(110, 12 * a + 20), sep = 12;
  const wd = ((W - sep) * dec) / b, wu = W - sep - wd;
  const y3 = 26;
  let s3 = texto(x0 + wd / 2, 18, String(dec), { tam: 15, peso: "700" }) + texto(x0 + wd + sep + wu / 2, 18, String(uni), { tam: 15, peso: "700" });
  s3 += caja(x0, y3, wd, hR, "v-acento", 5) + texto(x0 + wd / 2, y3 + hR / 2 + 6, `${a} × ${dec} = ${a * dec}`, { tam: 15, peso: "700", clase: "v-acento-t" });
  s3 += caja(x0 + wd + sep, y3, wu, hR, "v-bien", 5);
  s3 += texto(x0 + wd + sep + wu / 2, y3 + hR / 2 - 4, `${a} × ${uni}`, { tam: 14, peso: "700", clase: "v-bien-t" });
  s3 += texto(x0 + wd + sep + wu / 2, y3 + hR / 2 + 16, `= ${a * uni}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  const c3 = svg(320, y3 + hR + 10, `${a} × ${b} partido en ${a} × ${dec} y ${a} × ${uni}`, s3);

  // 4. Comprueba: las dos partes se juntan otra vez.
  let s4 = caja(x0, 10, wd + sep / 2, 44, "v-acento", 5) + caja(x0 + wd + sep / 2, 10, wu + sep / 2, 44, "v-bien", 5);
  s4 += texto(x0 + W / 2, 38, `${num(a * dec)} + ${num(a * uni)} = ${num(a * b)}`, { tam: 16, peso: "700" });
  s4 += texto(x0, 82, `${num(a * b)} ÷ ${a} = ${b} por paquete`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + 236, 77);
  const c4 = svg(320, 94, `${a * dec} + ${a * uni} = ${a * b}`, s4);

  return historia(`Cuánto es ${a} × ${b}`, [
    { texto: `Piensa en ${f(a)} paquetes con ${f(b)} tortillas cada uno. Acomodados en filas, forman un rectángulo de ${f(a)} por ${f(b)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Contar solo las decenas: ${f(`${a} × ${dec} = ${a * dec}`)}. Las ${f(uni)} columnas de la orilla se quedan sin contar: faltan ${f(a * uni)} tortillas.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Parte el rectángulo donde termina el ${f(dec)}: un pedazo de ${f(`${a} × ${dec}`)} y otro de ${f(`${a} × ${uni}`)}. Cada uno es fácil.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Junta las partes: ${f(`${num(a * dec)} + ${num(a * uni)} = ${num(a * b)}`)} tortillas. Al repartirlas en ${f(a)} paquetes salen ${f(b)} por paquete, como dice el problema.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M10: kg kilos cuestan kg·u; ¿cuánto cuestan kg2 kilos? Doble recta de kilos y pesos.
// ---------------------------------------------------------------------------------------------------------

export function historiaM10(kg, u, kg2) {
  const P = kg * u, A = kg2 * u, dk = kg2 - kg;
  const x0 = 46, x1 = 300, yK = 46, yP = 104;
  const X = (k) => x0 + ((x1 - x0) * k) / kg2;
  const XP = (p) => x0 + ((x1 - x0) * p) / A;
  const rectas = (conMarcas = true) => {
    let s = texto(4, yK + 5, "kg", { ancla: "start", tam: 14, clase: "v-suave-t", peso: "700" }) + texto(4, yP + 5, "$", { ancla: "start", tam: 14, clase: "v-suave-t", peso: "700" });
    s += linea(x0, yK, x1, yK) + linea(x0, yP, x1, yP);
    if (conMarcas) for (let k = 0; k <= kg2; k++) s += linea(X(k), yK - 5, X(k), yK + 5);
    return s;
  };

  // 1. Lo que dice el mercado: kg kilos con su precio, kg2 kilos sin precio.
  let s1 = rectas();
  s1 += texto(X(kg), yK - 12, String(kg), { tam: 15, peso: "700" }) + texto(X(kg2), yK - 12, String(kg2), { tam: 15, peso: "700" });
  s1 += linea(X(kg), yK + 7, X(kg), yP - 7, "v-guia") + linea(X(kg2), yK + 7, X(kg2), yP - 7, "v-guia");
  s1 += `<circle cx="${r1(X(kg))}" cy="${yP}" r="6" class="v-punto-neutro"/>` + texto(X(kg), yP + 24, pesos(P), { tam: 15, peso: "700" });
  s1 += `<circle cx="${r1(X(kg2))}" cy="${yP}" r="7" class="v-hueco"/>` + texto(X(kg2), yP + 24, "?", { tam: 16, peso: "700" });
  const c1 = svg(320, yP + 32, `${kg} kilos cuestan ${pesos(P)}; ${kg2} kilos, sin saber`, s1);

  // 2. Tentador: si hay dk kilos más, sumar dk pesos. En la recta de pesos casi no se mueve.
  let s2 = rectas();
  s2 += salto(X(kg), X(kg2), yK - 6, 16, "--acento") + texto((X(kg) + X(kg2)) / 2, yK - 26, `+${dk} kg`, { tam: 14, peso: "700", clase: "v-acento-t" });
  s2 += `<circle cx="${r1(X(kg))}" cy="${yP}" r="6" class="v-punto-neutro"/>`;
  s2 += `<circle cx="${r1(XP(P + dk))}" cy="${yP}" r="6" class="v-punto-error"/>` + texto(XP(P + dk) + 10, yP + 26, `${pesos(P)} + ${dk} = ${pesos(P + dk)}`, { ancla: X(kg) > 200 ? "end" : "start", tam: 14, peso: "700", clase: "v-error-t" });
  s2 += linea(X(kg2), yK + 7, X(kg2), yP - 7, "v-guia") + tache(X(kg2), yP, 7);
  const c2 = svg(320, yP + 34, `Sumar ${dk} pesos deja el precio casi igual aunque hay ${dk} kilos más`, s2);

  // 3. La clave: un kilo cuesta u; la recta de pesos se llena de pedazos de u.
  let s3 = rectas(false);
  for (let k = 0; k < kg2; k++) {
    s3 += caja(X(k) + 1.5, yP - 13, X(k + 1) - X(k) - 3, 26, k === 0 ? "v-acento" : "v-neutro", 4);
    s3 += texto((X(k) + X(k + 1)) / 2, yP + 5, `$${u}`, { tam: 14, peso: "700", clase: k === 0 ? "v-acento-t" : "v-t" });
    s3 += linea(X(k + 1), yK - 5, X(k + 1), yK + 5);
  }
  s3 += linea(X(0), yK - 5, X(0), yK + 5);
  s3 += texto(X(1), yK - 12, "1", { tam: 15, peso: "700", clase: "v-acento-t" }) + linea(X(1), yK + 7, X(1), yP - 15, "v-guia");
  s3 += texto(x0, yP + 36, `${pesos(P)} ÷ ${kg} = ${pesos(u)} cada kilo`, { ancla: "start", tam: 15, peso: "700", clase: "v-acento-t" });
  const c3 = svg(320, yP + 44, `Un kilo cuesta ${pesos(u)}; cada kilo de la recta suma ${pesos(u)}`, s3);

  // 4. Comprueba: kg2 kilos con su precio, y el precio por kilo es el mismo.
  let s4 = rectas();
  s4 += texto(X(kg), yK - 12, String(kg), { tam: 15, peso: "700" }) + texto(X(kg2), yK - 12, String(kg2), { tam: 15, peso: "700", clase: "v-bien-t" });
  s4 += linea(X(kg), yK + 7, X(kg), yP - 7, "v-guia") + linea(X(kg2), yK + 7, X(kg2), yP - 7, "v-flecha-bien");
  s4 += `<circle cx="${r1(X(kg))}" cy="${yP}" r="6" class="v-punto-neutro"/>` + texto(X(kg), yP + 24, pesos(P), { tam: 15, peso: "700" });
  s4 += `<circle cx="${r1(X(kg2))}" cy="${yP}" r="7" class="v-punto-bien"/>` + texto(X(kg2), yP + 24, pesos(A), { ancla: "end", tam: 15, peso: "700", clase: "v-bien-t" });
  s4 += texto(x0, yP + 50, `${kg2} × ${u} = ${num(A)}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + 140, yP + 45);
  const c4 = svg(320, yP + 60, `${kg2} kilos cuestan ${pesos(A)}`, s4);

  return historia(`Cuánto cuestan ${kg2} kilos`, [
    { texto: `En el mercado, ${f(kg)} kilos cuestan ${f(pesos(P))}. Kilos arriba y pesos abajo, en dos rectas que van juntas.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Son ${f(dk)} kilos más, entonces ${f(dk)} pesos más: ${f(pesos(P + dk))}. Pero cada kilo cuesta ${f(pesos(u))}, no ${f("$1")}: la recta de pesos casi no se movió.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Primero un kilo: ${f(`${pesos(P)} ÷ ${kg} = ${pesos(u)}`)}. Cada kilo que agregas suma otros ${f(pesos(u))}.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `${f(kg2)} kilos cuestan ${f(`${kg2} × ${pesos(u)} = ${pesos(A)}`)}. El kilo sigue a ${f(`${pesos(A)} ÷ ${kg2} = ${pesos(u)}`)}, el mismo precio.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M11: tenis de $precio con p % de descuento. De cada $100 se quitan $p.
// ---------------------------------------------------------------------------------------------------------

export function historiaM11(precio, p) {
  const nb = precio / 100, quita = (precio * p) / 100, paga = precio - quita;
  const x0 = 20, W = 280, bw = W / nb, h = 32;
  const bloques = (y, rebanadas = true, alto = h) => {
    let s = "";
    for (let i = 0; i < nb; i++) {
      const xi = x0 + i * bw;
      const wr = rebanadas ? (bw * p) / 100 : 0;
      s += caja(xi + 1, y, bw - 2 - wr, alto, "v-bien", 3);
      if (rebanadas) s += caja(xi + bw - 1 - wr, y, wr, alto, "v-error", 2);
    }
    return s;
  };

  // 1. El precio en bloques de $100; de cada uno se quita su rebanada de p.
  let s1 = texto(x0, 16, `${pesos(precio)} = ${nb} bloques de $100`, { ancla: "start", tam: 15, peso: "700" }) + bloques(26);
  s1 += texto(x0 + bw - 1 - (bw * p) / 200, 26 + h + 20, `$${p}`, { tam: 14, peso: "700", clase: "v-error-t" });
  s1 += texto(x0 + W, 26 + h + 20, `de cada $100 se quitan $${p}`, { ancla: "end", tam: 14, clase: "v-error-t" });
  const c1 = svg(320, 26 + h + 30, `${pesos(precio)} en ${nb} bloques de $100, cada uno con $${p} de descuento`, s1);

  // 2. Tentador: restar p pesos una sola vez.
  let s2 = texto(x0, 16, `${pesos(precio)} ${MENOS} ${p} = ${pesos(precio - p)}`, { ancla: "start", tam: 15, peso: "700", clase: "v-error-t" });
  for (let i = 0; i < nb; i++) s2 += caja(x0 + i * bw + 1, 26, bw - 2, h, "v-bien", 3);
  const wr1 = Math.max(2, (W * p) / precio);
  s2 += caja(x0 + W - wr1, 26, wr1, h, "v-error", 2) + tache(x0 + W - 14, 26 + h + 18, 7);
  s2 += texto(x0 + W - 30, 26 + h + 23, `solo $${p} en total`, { ancla: "end", tam: 14, peso: "700", clase: "v-error-t" });
  const c2 = svg(320, 26 + h + 32, `Restar ${p} pesos quita una sola rebanada de $${p}`, s2);

  // 3. La clave: las nb rebanadas se juntan en un solo pedazo.
  const yA = 10, yB = 74, ha = 22;
  let s3 = bloques(yA, true, ha);
  const wq = (W * p) / 100;
  for (let i = 0; i < nb; i++) {
    const xs = x0 + (i + 1) * bw - 1 - (bw * p) / 200;
    const xd = x0 + W - wq + (wq * (i + 0.5)) / nb;
    if (i % Math.ceil(nb / 4) === 0 || i === nb - 1) s3 += flecha(xs, yA + ha + 2, xd, yB - 3, "--error", { grosor: 1.5 });
  }
  s3 += caja(x0 + 1, yB, W - wq - 2, h, "v-bien", 4) + caja(x0 + W - wq, yB, wq, h, "v-error", 4);
  s3 += texto(x0 + W - wq / 2, yB + h + 20, `${nb} × $${p} = ${pesos(quita)}`, { ancla: wq < 90 ? "end" : "middle", tam: 15, peso: "700", clase: "v-error-t" });
  const c3 = svg(320, yB + h + 30, `Las ${nb} rebanadas de $${p} juntas son ${pesos(quita)}`, s3);

  // 4. Comprueba: lo que pagas es el (100 − p) % del precio, en la escala de 0 a 100 %.
  let s4 = caja(x0 + 1, 10, W - wq - 2, h, "v-bien", 4) + texto(x0 + (W - wq) / 2, 10 + h / 2 + 6, `pagas ${pesos(paga)}`, { tam: 15, peso: "700", clase: "v-bien-t" });
  s4 += caja(x0 + W - wq, 10, wq, h, "v-error", 4);
  const ye = 10 + h + 22;
  s4 += linea(x0, ye, x0 + W, ye);
  for (let t = 0; t <= 10; t++) s4 += linea(x0 + (W * t) / 10, ye - (t % 5 ? 4 : 7), x0 + (W * t) / 10, ye + (t % 5 ? 4 : 7));
  s4 += texto(x0, ye + 22, "0 %", { tam: 14, clase: "v-suave-t" }) + texto(x0 + W, ye + 22, "100 %", { ancla: "end", tam: 14, clase: "v-suave-t" });
  s4 += `<circle cx="${r1(x0 + W - wq)}" cy="${ye}" r="6" class="v-punto-bien"/>` + texto(x0 + W - wq, ye + 22, `${100 - p} %`, { tam: 14, peso: "700", clase: "v-bien-t" });
  s4 += texto(x0, ye + 48, `${num(paga)} + ${num(quita)} = ${num(precio)}`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(x0 + 180, ye + 43);
  const c4 = svg(320, ye + 58, `Pagas ${pesos(paga)}, el ${100 - p} % de ${pesos(precio)}`, s4);

  return historia(`Cuánto pagas por los tenis`, [
    { texto: `Los tenis cuestan ${f(pesos(precio))}: son ${f(nb)} bloques de ${f("$100")}. Un descuento de ${f(`${p} %`)} quita ${f(`$${p}`)} de cada ${f("$100")}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Restar ${f(p)} pesos: ${f(`${num(precio)} ${MENOS} ${p} = ${num(precio - p)}`)}. Eso quita una sola rebanada de ${f(`$${p}`)}, no una de cada bloque.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: `Junta las ${f(nb)} rebanadas: ${f(`${nb} × $${p} = ${pesos(quita)}`)}. Ese es todo el descuento.`, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Pagas ${f(`${pesos(precio)} ${MENOS} ${pesos(quita)} = ${pesos(paga)}`)}, el ${f(`${100 - p} %`)} del precio. Lo que pagas más lo que te quitan vuelve a dar ${f(pesos(precio))}.`, svg: c4 },
  ]);
}

// ---------------------------------------------------------------------------------------------------------
// M12: amaneció a t0 °C (bajo cero) y subió `sube` grados. El termómetro, de pie.
// ---------------------------------------------------------------------------------------------------------

function termometro(lo, hi, { tx = 96, yTop = 14, alto = 160 } = {}) {
  const k = alto / (hi - lo);
  const Y = (v) => yTop + (hi - v) * k;
  let s = `<rect x="${tx - 9}" y="${yTop - 8}" width="18" height="${r1(alto + 16)}" rx="9" class="v-neutro"/>`;
  s += `<circle cx="${tx}" cy="${r1(yTop + alto + 20)}" r="14" class="v-neutro"/>`;
  const paso = hi - lo > 18 ? 5 : 1;
  for (let v = Math.ceil(lo); v <= hi; v++) {
    const larga = v % 5 === 0;
    if (paso === 5 && !larga && v !== 0) continue;
    s += linea(tx - 22, Y(v), tx - 12, Y(v), larga ? "v-eje" : "v-guia");
  }
  s += linea(tx - 30, Y(0), tx + 30, Y(0), "v-eje") + texto(tx - 34, Y(0) + 5, "0 °C", { ancla: "end", tam: 14, peso: "700" });
  return { s, Y, tx, fondo: yTop + alto + 34 };
}

const mercurio = (T, v, clase = "v-acento") =>
  `<rect x="${T.tx - 5}" y="${r1(Math.min(T.Y(v), T.fondo - 30))}" width="10" height="${r1(Math.max(0, T.fondo - 30 - T.Y(v) + 20))}" rx="5" class="${clase}"/>` +
  `<circle cx="${T.tx}" cy="${r1(T.fondo - 20)}" r="9" class="${clase}"/>`;

export function historiaM12(t0, sube) {
  const t1 = t0 + sube, B = Math.abs(t0);
  const loR = t0 - 2, hiR = Math.max(t1, 0) + 2;

  // 1. El amanecer: el líquido bajo el 0.
  const T1 = termometro(loR, hiR);
  let s1 = T1.s + mercurio(T1, t0) + linea(T1.tx + 12, T1.Y(t0), T1.tx + 34, T1.Y(t0), "v-guia");
  s1 += texto(T1.tx + 40, T1.Y(t0) + 5, `${num(t0)} °C al amanecer`, { ancla: "start", tam: 15, peso: "700", clase: "v-acento-t" });
  const c1 = svg(320, T1.fondo + 4, `Termómetro en ${t0} grados, abajo del 0`, s1);

  // 2. Tentador: quitarle el signo y empezar arriba del 0.
  const hiE = B + sube + 2;
  const T2 = termometro(loR, hiE);
  let s2 = T2.s + mercurio(T2, B, "v-error") + flecha(T2.tx + 26, T2.Y(B), T2.tx + 26, T2.Y(B + sube) + 4, "--error", { punteada: true });
  s2 += texto(T2.tx + 40, T2.Y(B) + 5, `empieza en ${B}`, { ancla: "start", tam: 14, clase: "v-error-t" });
  s2 += texto(T2.tx + 40, T2.Y(B + sube) + 5, `${B} + ${sube} = ${B + sube}`, { ancla: "start", tam: 15, peso: "700", clase: "v-error-t" }) + tache(T2.tx + 168, T2.Y(B + sube), 7);
  s2 += texto(T2.tx + 40, T2.Y(t0) + 5, `amaneció en ${num(t0)}`, { ancla: "start", tam: 14, clase: "v-suave-t" }) + linea(T2.tx + 12, T2.Y(t0), T2.tx + 34, T2.Y(t0), "v-guia");
  const c2 = svg(320, T2.fondo + 4, `Sin el signo se empieza en ${B} y se llega a ${B + sube}`, s2);

  // 3. La clave: subir primero hasta el 0 y luego lo que sobra (o no alcanzar el 0).
  const T3 = termometro(loR, hiR);
  let s3 = T3.s + mercurio(T3, t1);
  if (sube >= B) {
    s3 += flecha(T3.tx + 26, T3.Y(t0), T3.tx + 26, T3.Y(0) + 3, "--acento") + texto(T3.tx + 40, (T3.Y(t0) + T3.Y(0)) / 2 + 5, `+${B} llega al 0`, { ancla: "start", tam: 15, peso: "700", clase: "v-acento-t" });
    if (t1 > 0) s3 += flecha(T3.tx + 26, T3.Y(0) - 3, T3.tx + 26, T3.Y(t1) + 3, "--bien") + texto(T3.tx + 40, (T3.Y(0) + T3.Y(t1)) / 2 + 5, `+${sube - B} más`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" });
  } else {
    s3 += flecha(T3.tx + 26, T3.Y(t0), T3.tx + 26, T3.Y(t1) + 3, "--acento") + texto(T3.tx + 40, (T3.Y(t0) + T3.Y(t1)) / 2 + 5, `+${sube}: no llega al 0`, { ancla: "start", tam: 15, peso: "700", clase: "v-acento-t" });
  }
  const c3 = svg(320, T3.fondo + 4, `De ${t0} se suben ${sube} grados y se llega a ${t1}`, s3);

  // 4. Comprueba: de la temperatura de ahora se bajan los grados y se regresa al amanecer.
  const T4 = termometro(loR, hiR);
  let s4 = T4.s + mercurio(T4, t1, "v-bien") + linea(T4.tx + 12, T4.Y(t1), T4.tx + 34, T4.Y(t1), "v-guia");
  s4 += texto(T4.tx + 40, T4.Y(t1) + 5, `${num(t1)} °C ahora`, { ancla: "start", tam: 15, peso: "700", clase: "v-bien-t" }) + palomita(T4.tx + 178, T4.Y(t1));
  s4 += flecha(T4.tx + 26, T4.Y(t1) + 4, T4.tx + 26, T4.Y(t0), "--tinta-suave", { punteada: true });
  s4 += texto(T4.tx + 40, T4.Y(t0) + 5, `${MENOS}${sube} regresa a ${num(t0)}`, { ancla: "start", tam: 14, clase: "v-suave-t" });
  const c4 = svg(320, T4.fondo + 4, `Ahora hay ${t1} grados; bajando ${sube} se regresa a ${t0}`, s4);

  const clave = sube >= B
    ? `Sube por tramos: ${f(B)} grados te llevan al ${f(0)} y ${t1 > 0 ? `sobran ${f(sube - B)}` : "ahí te quedas"}.`
    : `Sube ${f(sube)} grados desde ${f(`${num(t0)} °C`)}: no alcanzas el ${f(0)}, te quedas abajo.`;
  return historia(`Qué temperatura hay ahora`, [
    { texto: `Amaneció a ${f(`${num(t0)} °C`)}: ${f(B)} grados bajo cero. En el termómetro, el líquido está abajo del ${f(0)}.`, svg: c1 },
    { tono: "error", marca: "Tentador", texto: `Olvidar el signo: ${f(`${B} + ${sube} = ${B + sube}`)}. Eso arranca en ${f(`${B} °C`)}, arriba del ${f(0)}, y la mañana empezó bajo cero.`, svg: c2 },
    { tono: "clave", marca: "La clave", texto: clave, svg: c3 },
    { tono: "bien", marca: "Comprueba", texto: `Ahora hay ${f(`${num(t1)} °C`)}. Si bajas ${f(sube)} grados regresas a ${f(`${num(t0)} °C`)}, la temperatura del amanecer.`, svg: c4 },
  ]);
}
