// qr.js: un generador de códigos QR sin dependencias, para que el teléfono del alumno muestre su resumen y
// el docente lo lea con su cámara, sin internet ni servidor. Modo byte (UTF-8), versiones 1 a 20, corrección
// de errores L o M y elección de máscara por penalización, según ISO/IEC 18004 (las tablas de bloques son
// las del estándar). Las pruebas generan cientos de códigos y los leen con el lector de OpenCV.

const ECC_POR_BLOQUE = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26],
};
const BLOQUES = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16],
};
const FORMATO_ECL = { L: 1, M: 0 };
const VERSION_MAX = 20;

function multiplicar(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}
function divisor(grado) {
  const r = new Array(grado).fill(0);
  r[grado - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = multiplicar(r[j], raiz);
      if (j + 1 < r.length) r[j] ^= r[j + 1];
    }
    raiz = multiplicar(raiz, 0x02);
  }
  return r;
}
function residuo(datos, div) {
  const r = new Array(div.length).fill(0);
  for (const b of datos) {
    const f = b ^ r.shift();
    r.push(0);
    div.forEach((c, i) => { r[i] ^= multiplicar(c, f); });
  }
  return r;
}

function modulosCrudos(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const n = Math.floor(v / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (v >= 7) r -= 36;
  }
  return r;
}
const palabrasDatos = (v, ecl) => Math.floor(modulosCrudos(v) / 8) - ECC_POR_BLOQUE[ecl][v] * BLOQUES[ecl][v];

function posicionesAlineacion(v, tam) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2;
  const paso = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = tam - 7; r.length < n; p -= paso) r.splice(1, 0, p);
  return r;
}

const bit = (x, i) => ((x >>> i) & 1) !== 0;

/** Matriz QR (true = oscuro) del texto. Lanza un error si no cabe en la versión 20. */
export function codificar(texto, { ecl = "M" } = {}) {
  const bytes = [...new TextEncoder().encode(String(texto))];
  let v = 1;
  for (; v <= VERSION_MAX; v++) {
    const bitsCuenta = v <= 9 ? 8 : 16;
    if (4 + bitsCuenta + bytes.length * 8 <= palabrasDatos(v, ecl) * 8) break;
  }
  if (v > VERSION_MAX) throw new Error("el texto no cabe en un QR de versión 20");
  // Flujo de bits: modo byte, cuenta, datos, terminador y relleno.
  const bits = [];
  const poner = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  poner(0b0100, 4);
  poner(bytes.length, v <= 9 ? 8 : 16);
  for (const b of bytes) poner(b, 8);
  const capacidad = palabrasDatos(v, ecl) * 8;
  poner(0, Math.min(4, capacidad - bits.length));
  poner(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < capacidad; p ^= 0xec ^ 0x11) poner(p, 8);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // Bloques, corrección de errores e intercalado.
  const nb = BLOQUES[ecl][v];
  const eccLen = ECC_POR_BLOQUE[ecl][v];
  const crudas = Math.floor(modulosCrudos(v) / 8);
  const cortos = nb - (crudas % nb);
  const largoCorto = Math.floor(crudas / nb);
  const div = divisor(eccLen);
  const bloques = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = datos.slice(k, k + largoCorto - eccLen + (i < cortos ? 0 : 1));
    k += dat.length;
    const ecc = residuo(dat, div);
    if (i < cortos) dat.push(0);
    bloques.push(dat.concat(ecc));
  }
  const final = [];
  for (let i = 0; i < bloques[0].length; i++) {
    for (let j = 0; j < bloques.length; j++) if (i !== largoCorto - eccLen || j >= cortos) final.push(bloques[j][i]);
  }
  // Patrones fijos.
  const tam = v * 4 + 17;
  const m = Array.from({ length: tam }, () => new Array(tam).fill(false));
  const fijo = Array.from({ length: tam }, () => new Array(tam).fill(false));
  const fijar = (x, y, osc) => { m[y][x] = osc; fijo[y][x] = true; };
  for (let i = 0; i < tam; i++) { fijar(6, i, i % 2 === 0); fijar(i, 6, i % 2 === 0); }
  const buscador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      const x = cx + dx;
      const y = cy + dy;
      if (x >= 0 && x < tam && y >= 0 && y < tam) fijar(x, y, d !== 2 && d !== 4);
    }
  };
  buscador(3, 3); buscador(tam - 4, 3); buscador(3, tam - 4);
  const al = posicionesAlineacion(v, tam);
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fijar(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formato = (mascara) => {
    const dato = (FORMATO_ECL[ecl] << 3) | mascara;
    let r = dato;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((dato << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) fijar(8, i, bit(b, i));
    fijar(8, 7, bit(b, 6)); fijar(8, 8, bit(b, 7)); fijar(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) fijar(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) fijar(tam - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i++) fijar(8, tam - 15 + i, bit(b, i));
    fijar(8, tam - 8, true);
  };
  formato(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = tam - 11 + (i % 3);
      const c = Math.floor(i / 3);
      fijar(a, c, bit(b, i)); fijar(c, a, bit(b, i));
    }
  }
  // Datos en zigzag.
  let i = 0;
  for (let der = tam - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let vert = 0; vert < tam; vert++) for (let j = 0; j < 2; j++) {
      const x = der - j;
      const arriba = ((der + 1) & 2) === 0;
      const y = arriba ? tam - 1 - vert : vert;
      if (!fijo[y][x] && i < final.length * 8) { m[y][x] = bit(final[i >>> 3], 7 - (i & 7)); i++; }
    }
  }
  // Máscara con menor penalización.
  const condicion = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const aplicar = (k) => {
    for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) if (!fijo[y][x] && condicion[k](x, y)) m[y][x] = !m[y][x];
  };
  let mejor = 0;
  let menor = Infinity;
  for (let k = 0; k < 8; k++) {
    aplicar(k);
    formato(k);
    const p = penalizacion(m);
    if (p < menor) { menor = p; mejor = k; }
    aplicar(k);
  }
  aplicar(mejor);
  formato(mejor);
  Object.defineProperty(m, "mascara", { value: mejor });
  Object.defineProperty(m, "version", { value: v });
  return m;
}

function penalizacion(m) {
  const n = m.length;
  let p = 0;
  const lineas = [];
  for (let y = 0; y < n; y++) lineas.push(m[y]);
  for (let x = 0; x < n; x++) lineas.push(m.map((fila) => fila[x]));
  const patron = [true, false, true, true, true, false, true];
  for (const l of lineas) {
    let corrida = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && l[i] === l[i - 1]) corrida++;
      else { if (corrida >= 5) p += 3 + (corrida - 5); corrida = 1; }
    }
    for (let i = 0; i + 7 <= n; i++) {
      if (!patron.every((b, k) => l[i + k] === b)) continue;
      const antes = i >= 4 && [1, 2, 3, 4].every((k) => !l[i - k]);
      const despues = i + 11 <= n && [7, 8, 9, 10].every((k) => !l[i + k]);
      if (antes || despues) p += 40;
    }
  }
  for (let y = 0; y + 1 < n; y++) for (let x = 0; x + 1 < n; x++) {
    const c = m[y][x];
    if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
  }
  let oscuros = 0;
  for (const fila of m) for (const c of fila) if (c) oscuros++;
  const k = Math.ceil(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) - 1;
  return p + Math.max(0, k) * 10;
}

/** El QR como SVG, con margen de 4 módulos y negro sobre blanco siempre (también en modo oscuro). */
export function qrSvg(texto, { ecl = "M", etiqueta = "Código QR" } = {}) {
  const m = codificar(texto, { ecl });
  const n = m.length;
  const t = n + 8;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${t} ${t}" role="img" aria-label="${etiqueta}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
