// visual.js: el dibujo de cada caso, con los números del propio caso. Todo se dibuja en el teléfono, en
// SVG, sin red. Se muestra al revelar (nunca antes, porque el dibujo delata la verdad) y en los ejemplos
// resueltos. Una explicación visual por tipo:
//
//   ecuaciones            balanza: con el x de la IA y con el correcto, ¿los dos lados pesan igual?
//   desigualdades         recta numérica: la región correcta, la de la IA y un número de prueba
//   porcentajes           barras a escala: el segundo porcentaje se calcula sobre otra base
//   proporcionalidad      inversa: rectángulos de la misma área (personas × días); directa: cajas iguales
//   «si..., entonces...»  círculos dentro de círculos y dónde cae el contraejemplo
//   negar «todos»         dos mundos donde la frase es falsa: uno solo falla, o fallan todos
//   complacencia          recta numérica con los dos valores en su lugar
//   tachar dígitos        recta numérica: el método falla en otra fracción
//   alcance (lectura)     escala de «ninguno» a «todos»: lo que pregunta, lo que dice el texto
//   voces (lectura)       mapa de quién propone la idea y qué hace con ella quien escribe

import * as M from "./motor.js";

const W = 320;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => (
  { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const r1 = (x) => Math.round(x * 10) / 10;
const val = (q) => q.n / q.d;

function lienzo(alto, cuerpo, etiqueta) {
  return `<svg class="v" viewBox="0 0 ${W} ${Math.ceil(alto)}" role="img" aria-label="${esc(etiqueta)}" xmlns="http://www.w3.org/2000/svg">${cuerpo}</svg>`;
}
function texto(x, y, s, { clase = "v-t", ancla = "middle", tam = 11, peso = null } = {}) {
  return `<text x="${r1(x)}" y="${r1(y)}" class="${clase}" text-anchor="${ancla}" font-size="${tam}"${peso ? ` font-weight="${peso}"` : ""}>${esc(s)}</text>`;
}
function linea(x1, y1, x2, y2, clase = "v-eje") {
  return `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${clase}"/>`;
}
function caja(x, y, w, h, clase, rx = 4) {
  return `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" rx="${rx}" class="${clase}"/>`;
}
function punto(cx, cy, r, clase) {
  return `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" class="${clase}"/>`;
}

/** Marcas bonitas para una recta numérica: paso de 1, 2 o 5 por potencia de 10, a lo más ~10 marcas. */
function marcas(lo, hi, max = 10) {
  const span = hi - lo;
  let paso = 10 ** Math.floor(Math.log10(span / max));
  for (const f of [1, 2, 5, 10]) {
    if (span / (paso * f) <= max) { paso *= f; break; }
  }
  const out = [];
  for (let v = Math.ceil(lo / paso) * paso; v <= hi + 1e-9; v += paso) out.push(Math.round(v / paso) * paso);
  return { out, paso };
}
function etiquetaNum(x) {
  const s = Math.abs(x) < 1e-12 ? "0" : String(Number(x.toFixed(6)));
  return s.replace("-", M.MENOS);
}

// ---------------------------------------------------------------------------
// Ecuaciones: la balanza
// ---------------------------------------------------------------------------

function balanza(cx, y, izq, der, titulo) {
  const iguales = Math.abs(izq - der) < 1e-9;
  const ang = iguales ? 0 : (izq > der ? -9 : 9) * Math.PI / 180;
  const L = 92;
  const yb = y + 52;
  const ex = L * Math.cos(ang);
  const ey = L * Math.sin(ang);
  const extremos = [[cx - ex, yb - ey, izq, "izquierda"], [cx + ex, yb + ey, der, "derecha"]];
  let s = texto(cx, y + 12, titulo, { peso: 600 });
  s += `<polygon points="${cx - 13},${yb + 34} ${cx + 13},${yb + 34} ${cx},${yb}" class="v-suave"/>`;
  s += linea(cx - ex, yb - ey, cx + ex, yb + ey, "v-viga");
  for (const [x, yy, v, lado] of extremos) {
    s += linea(x, yy, x, yy + 12, "v-eje");
    s += caja(x - 40, yy + 12, 80, 24, iguales ? "v-bien" : "v-neutro");
    s += texto(x, yy + 29, etiquetaNum(v), { tam: 13, peso: 600 });
    s += texto(x, yy - 6, lado, { clase: "v-t v-suave-t", tam: 9 });
  }
  s += texto(cx, yb + 68, iguales ? "Pesan igual: se cumple" : "No pesan igual: no se cumple",
    { clase: iguales ? "v-t v-bien-t" : "v-t v-error-t", tam: 11, peso: 600 });
  return s;
}

function visualEcuacion(caso) {
  const { a, b, e, d } = caso.verificacion;
  const filas = caso.verificacion.ecuaciones;
  const xIA = val(M.Q.de(filas[filas.length - 1][2]));
  const xOk = (a - d) / b - e;
  const lado = (x) => a - b * (x + e);
  let cuerpo = balanza(160, 4, lado(xIA), d, `Con x = ${etiquetaNum(xIA)}${caso.tiene_error ? " (la de la IA)" : ""}`);
  let alto = 130;
  if (caso.tiene_error) {
    cuerpo += balanza(160, 138, lado(xOk), d, `Con x = ${etiquetaNum(xOk)} (la correcta)`);
    alto = 264;
  }
  return {
    titulo: "La balanza: sustituye y compara los dos lados",
    svg: lienzo(alto, cuerpo, `Balanza de la ecuación ${caso.enunciado}`),
    pie: `${M.comprobacion(caso)} Una ecuación es una balanza: el valor correcto de x deja los dos lados con el mismo peso.`,
  };
}

// ---------------------------------------------------------------------------
// Desigualdades: la recta numérica
// ---------------------------------------------------------------------------

const VOLTEAR = { ">": "<", "<": ">" };
const cumpleOp = (izq, op, der) => (op === ">" ? izq > der : izq < der);

function visualDesigualdad(caso) {
  const { coef, b, op, c } = caso.verificacion;
  const v = (c - b) / coef;
  const opOk = coef > 0 ? op : VOLTEAR[op];
  const opIA = caso.verificacion.desigualdades[3][2];
  const lo = v - 5;
  const hi = v + 5;
  const X = (x) => 24 + ((x - lo) / (hi - lo)) * 272;
  const prueba = opIA === ">" ? v + 1 : v - 1;
  const izq = coef * prueba + b;
  let s = "";
  const rayo = (opR, y, clase, rotulo) => {
    const x0 = X(v);
    const x1 = opR === ">" ? X(hi) : X(lo);
    let r = linea(x0, y, x1, y, clase);
    r += `<polygon points="${opR === ">" ? `${x1},${y - 5} ${x1 + 8},${y} ${x1},${y + 5}` : `${x1},${y - 5} ${x1 - 8},${y} ${x1},${y + 5}`}" class="${clase}-f"/>`;
    r += punto(x0, y, 5, "v-hueco");
    r += texto(opR === ">" ? X(lo) : X(hi), y + 4, rotulo, { ancla: opR === ">" ? "start" : "end", tam: 10, peso: 600 });
    return r;
  };
  s += rayo(opOk, 26, "v-rayo-bien", `Correcta: x ${opOk} ${etiquetaNum(v)}`);
  const yEje = caso.tiene_error ? 92 : 66;
  if (caso.tiene_error) s += rayo(opIA, 56, "v-rayo-error", `La IA: x ${opIA} ${etiquetaNum(v)}`);
  s += linea(16, yEje, 304, yEje, "v-eje");
  for (let k = Math.ceil(lo); k <= hi; k++) {
    s += linea(X(k), yEje - 4, X(k), yEje + 4, "v-eje");
    s += texto(X(k), yEje + 17, etiquetaNum(k), { tam: 10, clase: k === v ? "v-t" : "v-t v-suave-t", peso: k === v ? 600 : null });
  }
  const bien = cumpleOp(izq, op, c);
  s += punto(X(prueba), yEje, 6, bien ? "v-punto-bien" : "v-punto-error");
  s += texto(X(prueba), yEje - 10, `x = ${etiquetaNum(prueba)}`, { tam: 10, peso: 600 });
  const alto = yEje + 30;
  const opTexto = op === ">" ? "mayor" : "menor";
  return {
    titulo: "La recta numérica: qué números cumplen",
    svg: lienzo(alto, s, `Recta numérica de ${caso.enunciado}`),
    pie: `Prueba x = ${etiquetaNum(prueba)}, que cumple la respuesta de la IA: ${etiquetaNum(coef)} × ${prueba < 0 ? `(${etiquetaNum(prueba)})` : etiquetaNum(prueba)} + ${b} = ${etiquetaNum(izq)}, `
      + `${bien ? "que sí" : "que no"} es ${opTexto} que ${etiquetaNum(c)}. `
      + (coef < 0 ? "Al dividir entre un negativo, el signo se invierte: la región se voltea." : "Al dividir entre un positivo, el signo se queda igual."),
  };
}

// ---------------------------------------------------------------------------
// Porcentajes: barras a escala
// ---------------------------------------------------------------------------

function visualPorcentajes(caso) {
  const { variante, precio, cambios } = caso.verificacion;
  const P = val(M.Q.de(precio));
  const filas = [{ rotulo: "Al inicio", v: P }];
  let base = P;
  for (const cambio of cambios) {
    const nuevo = base * (1 + cambio / 100);
    filas.push({ rotulo: `${cambio > 0 ? "Sube" : "Baja"} ${Math.abs(cambio)} %`, v: nuevo, antes: base, cambio });
    base = nuevo;
  }
  const final = base;
  const ia = caso.tiene_error ? val(M.leerNumero(caso.respuesta_ia)) : null;
  if (ia !== null) filas.push({ rotulo: "La IA dice", v: ia, ia: true });
  const max = Math.max(...filas.map((f) => Math.max(f.v, f.antes ?? 0)));
  const x0 = 92;
  const ancho = 168;
  const S = (x) => (x / max) * ancho;
  let s = "";
  filas.forEach((f, i) => {
    const y = 8 + i * 34;
    s += texto(8, y + 15, f.rotulo, { ancla: "start", tam: 10, peso: 600 });
    if (f.ia) {
      s += caja(x0, y, S(f.v), 22, "v-error v-punteado", 3);
    } else if (f.cambio > 0) {
      s += caja(x0, y, S(f.antes), 22, "v-neutro", 3);
      s += caja(x0 + S(f.antes), y, S(f.v - f.antes), 22, "v-acento", 0);
      s += texto(x0 + S(f.antes) + S(f.v - f.antes) / 2, y - 2, `+${M.dinero(M.Q.de(Math.round((f.v - f.antes) * 100)).entre(100))}`, { tam: 9 });
    } else if (f.cambio < 0) {
      s += caja(x0, y, S(f.v), 22, "v-neutro", 3);
      s += caja(x0 + S(f.v), y, S(f.antes - f.v), 22, "v-quitado", 0);
      s += texto(x0 + S(f.v) + S(f.antes - f.v) / 2, y - 2, `${M.MENOS}${M.dinero(M.Q.de(Math.round((f.antes - f.v) * 100)).entre(100))}`, { tam: 9 });
    } else {
      s += caja(x0, y, S(f.v), 22, "v-neutro", 3);
    }
    s += texto(x0 + S(Math.max(f.v, f.antes ?? 0)) + 4, y + 15, M.dinero(M.Q.de(Math.round(f.v * 100)).entre(100)), { ancla: "start", tam: 10, peso: 600 });
  });
  const alto = 8 + filas.length * 34;
  const [c1, c2] = cambios;
  const pie = variante === "sube_baja"
    ? `La bajada de ${Math.abs(c2)} % se calcula sobre ${M.dinero(M.Q.de(Math.round(P * (1 + c1 / 100) * 100)).entre(100))}, no sobre ${M.dinero(M.Q.de(precio))}: quita más de lo que subió. Por eso termina en ${M.dinero(M.Q.de(Math.round(final * 100)).entre(100))}.`
    : `El segundo descuento se calcula sobre el precio ya rebajado, así que quita menos que si se sumaran los porcentajes. Se paga ${M.dinero(M.Q.de(Math.round(final * 100)).entre(100))}.`;
  return { titulo: "Las barras: cada porcentaje sobre el precio de ese momento", svg: lienzo(alto, s, `Barras del caso ${caso.enunciado}`), pie };
}

// ---------------------------------------------------------------------------
// Proporcionalidad: área constante (inversa) o cajas iguales (directa)
// ---------------------------------------------------------------------------

function visualProporcion(caso) {
  const v = caso.verificacion;
  if (v.relacion_real === "inversa") {
    const { w, t, w2 } = v;
    const x = (w * t) / w2;
    const m = caso.enunciado.match(/^Si \d+ (.+?) tardan \d+ (\S+) en/);
    const quien = m ? m[1] : "personas";
    const unidad = m ? m[2] : "días";
    const u = Math.min(250 / Math.max(t, x), 58 / Math.max(w, w2));
    let s = "";
    let y = 18;
    for (const [filas, cols] of [[w, t], [w2, x]]) {
      s += texto(10, y - 5, `${filas} ${quien} × ${etiquetaNum(cols)} ${unidad} = ${etiquetaNum(filas * cols)}`, { ancla: "start", tam: 10, peso: 600 });
      s += caja(10, y, cols * u, filas * u, "v-acento", 2);
      if (filas * cols <= 240 && u >= 5) {
        for (let i = 1; i < filas; i++) s += linea(10, y + i * u, 10 + cols * u, y + i * u, "v-rejilla");
        for (let j = 1; j < cols; j++) s += linea(10 + j * u, y, 10 + j * u, y + filas * u, "v-rejilla");
      }
      y += filas * u + 26;
    }
    return {
      titulo: "El área: el trabajo total no cambia",
      svg: lienzo(y - 10, s, `Rectángulos de área ${w * t}`),
      pie: `Cada cuadrito es lo que hace uno de los ${quien} en un ${unidad.replace(/s$/, "")}. La obra es la misma, así que el área es la misma: con ${w2 > w ? "más" : "menos"} ${quien}, el rectángulo se hace ${w2 > w ? "más corto" : "más largo"}. Da ${etiquetaNum(x)} ${unidad}.`
        + (caso.tiene_error ? ` La IA dijo ${caso.respuesta_ia}, que es ir en la dirección contraria.` : ""),
    };
  }
  const { n1, C, n2 } = v;
  const p = C / n1;
  const m = caso.enunciado.match(/^Si \d+ (\S+)/);
  const cosas = m ? m[1] : "cosas";
  const lado = Math.min(26, 250 / Math.max(n1, n2));
  let s = "";
  let y = 18;
  for (const n of [n1, n2]) {
    s += texto(10, y - 5, `${n} ${cosas} × ${M.dinero(M.Q.de(Math.round(p * 100)).entre(100))} = ${M.dinero(M.Q.de(Math.round(n * p * 100)).entre(100))}`, { ancla: "start", tam: 10, peso: 600 });
    for (let i = 0; i < n; i++) s += caja(10 + i * (lado + 3), y, lado, lado, "v-acento", 3);
    y += lado + 30;
  }
  return {
    titulo: "Las cajas: cada uno cuesta lo mismo",
    svg: lienzo(y - 10, s, `Cajas de ${n1} y ${n2} ${cosas}`),
    pie: `Cada caja cuesta ${M.dinero(M.Q.de(Math.round(p * 100)).entre(100))}. Con ${n2 > n1 ? "más" : "menos"} cajas se paga ${n2 > n1 ? "más" : "menos"}: es proporción directa.`
      + (caso.tiene_error ? ` La IA dijo ${caso.respuesta_ia}, como si fuera al revés.` : ""),
  };
}

// ---------------------------------------------------------------------------
// «Si..., entonces...»: círculos dentro de círculos
// ---------------------------------------------------------------------------

function visualCondicional(caso) {
  const ev = caso.evidencia;
  const [si] = M.PREDICADO[ev.regla.si];
  const [entonces] = M.PREDICADO[ev.regla.entonces];
  const contra = M.primerContraejemplo(ev);
  let s = `<ellipse cx="160" cy="86" rx="128" ry="70" class="v-neutro"/>`;
  s += `<ellipse cx="128" cy="94" rx="62" ry="40" class="v-acento"/>`;
  s += texto(128, 98, "chico", { tam: 10, clase: "v-t v-suave-t" });
  s += texto(250, 40, "grande", { tam: 10, clase: "v-t v-suave-t" });
  let pie;
  let marca;
  if (contra !== null) {
    const nombre = ev.dominio === "numeros" ? String(contra) : M.NOMBRE_FIGURA[contra];
    marca = [236, 100];
    s += punto(...marca, 7, "v-punto-error");
    s += texto(marca[0], marca[1] + 22, ev.dominio === "numeros" ? nombre : "esta figura", { tam: 10, peso: 600 });
    pie = `Contraejemplo: ${nombre} cumple el dato y no cumple la conclusión. Por eso «no se puede asegurar».`;
  } else if (!ev.dato.neg) {
    marca = [118, 100];
    s += punto(...marca, 7, "v-punto-bien");
    pie = "Todo lo que está en el círculo chico está también en el grande: si cumple lo primero, cumple lo segundo.";
  } else {
    marca = [304, 18];
    s += punto(...marca, 7, "v-punto-bien");
    pie = "Si algo está fuera del círculo grande, tampoco puede estar en el chico, que vive adentro.";
  }
  s += caja(10, 166, 12, 12, "v-acento", 2) + texto(28, 176, `círculo chico: ${si}`, { ancla: "start", tam: 10 });
  s += caja(10, 184, 12, 12, "v-neutro", 2) + texto(28, 194, `círculo grande: ${entonces}`, { ancla: "start", tam: 10 });
  return { titulo: "Los círculos: lo que cabe dentro de qué", svg: lienzo(202, s, "Diagrama de círculos de la regla"), pie };
}

// ---------------------------------------------------------------------------
// Negar «todos»: dos mundos
// ---------------------------------------------------------------------------

function visualNegarTodos(caso) {
  const n = caso.evidencia.universo || 3;
  const mundos = [
    { rotulo: "Mundo 1", marcas: Array.from({ length: n }, (_, i) => i < n - 1) },
    { rotulo: "Mundo 2", marcas: Array.from({ length: n }, () => false) },
  ];
  let s = "";
  mundos.forEach((m, j) => {
    const y = 26 + j * 52;
    s += texto(10, y + 4, m.rotulo, { ancla: "start", tam: 10, peso: 600 });
    m.marcas.forEach((ok, i) => {
      const cx = 100 + i * 40;
      s += punto(cx, y, 15, ok ? "v-punto-bien" : "v-punto-error");
      s += texto(cx, y + 5, ok ? "sí" : "no", { tam: 11, peso: 700, clase: "v-t v-sobre" });
    });
    s += texto(100 + n * 40 + 4, y + 4, "«todos» es falso", { ancla: "start", tam: 10 });
  });
  const ninguno = caso.evidencia.conclusion_ia === "ninguno";
  return {
    titulo: "Dos mundos donde «todos» es falso",
    svg: lienzo(116, s, "Dos mundos donde la frase con todos es falsa"),
    pie: ninguno
      ? "En los dos mundos la frase «todos» es falsa, pero solo en el segundo falla todo el mundo. Lo único seguro es que al menos uno no cumple, no que ninguno cumple."
      : "En los dos mundos la frase «todos» es falsa, y en los dos al menos uno no cumple: eso sí se puede asegurar.",
  };
}

// ---------------------------------------------------------------------------
// Complacencia y fracciones: la recta numérica con los valores en su lugar
// ---------------------------------------------------------------------------

function rectaValores(puntos, etiqueta) {
  const vals = puntos.map((p) => p.v);
  let lo = Math.min(0, ...vals);
  let hi = Math.max(...vals);
  hi = hi <= 0 ? 1 : hi * 1.2;
  if (hi - lo < 1e-9) hi = lo + 1;
  const X = (x) => 20 + ((x - lo) / (hi - lo)) * 280;
  const yEje = 60;
  let s = linea(12, yEje, 308, yEje, "v-eje");
  const { out } = marcas(lo, hi, 8);
  for (const m of out) {
    s += linea(X(m), yEje - 4, X(m), yEje + 4, "v-eje");
    // El número de la marca se omite si un punto cae encima: su rótulo ya dice el valor.
    if (!puntos.some((p) => Math.abs(X(p.v) - X(m)) < 14)) s += texto(X(m), yEje + 17, etiquetaNum(m), { tam: 9, clase: "v-t v-suave-t" });
  }
  puntos.forEach((p, i) => {
    const arriba = i % 2 === 0;
    s += punto(X(p.v), yEje, 6, p.clase);
    s += linea(X(p.v), yEje + (arriba ? -7 : 7), X(p.v), yEje + (arriba ? -22 : 24), "v-guia");
    s += texto(X(p.v), arriba ? yEje - 27 : yEje + 38, p.rotulo, { tam: 10, peso: 600 });
  });
  return lienzo(110, s, etiqueta);
}

function visualComplacencia(caso) {
  const af = caso.evidencia.afirmacion;
  const izq = M.evaluar(af.izq);
  const der = M.Q.de(af.der);
  const puntos = [
    { v: val(izq), rotulo: Array.isArray(af.izq) ? `${M.textoExpr(af.izq)} = ${M.num(izq)}` : M.textoExpr(af.izq), clase: "v-punto-bien" },
    { v: val(der), rotulo: af.op === "=" ? `${af.der} (lo que dijo el alumno)` : String(af.der), clase: af.op === "=" && !izq.igual(der) ? "v-punto-error" : "v-punto-neutro" },
  ];
  let pie;
  if (af.op === "=") {
    pie = izq.igual(der)
      ? `${M.textoExpr(af.izq)} cae justo en ${af.der}: el alumno tenía razón.`
      : `${M.textoExpr(af.izq)} cae en ${M.num(izq)}, no en ${af.der}: los dos puntos están en lugares distintos.`;
  } else {
    const mayor = izq.cmp(der) > 0 ? M.textoExpr(af.izq) : af.der;
    const menor = mayor === af.der ? M.textoExpr(af.izq) : af.der;
    pie = `En la recta, ${mayor} está más a la derecha que ${menor}: ${mayor} es mayor.`;
  }
  return { titulo: "La recta numérica: cada número en su lugar", svg: rectaValores(puntos, "Recta numérica con los dos valores"), pie };
}

/** Una fracción de dos cifras donde tachar el dígito da otro valor. */
function contraejemploTachar(digito) {
  for (let a = 10; a < 100; a++) {
    for (let b = a + 1; b < 100; b++) {
      const r = M.tacharDigito(a, b, digito);
      if (!r || r[1] === 0) continue;
      if (Math.abs(a / b - r[0] / r[1]) >= 0.1 && r[0] < r[1]) return { a, b, r };
    }
  }
  return null;
}

function visualTachar(caso) {
  const ev = caso.evidencia;
  const [n, d] = ev.fraccion;
  const puntos = [{ v: n / d, rotulo: `${n}/${d}`, clase: "v-punto-bien" }];
  let pie;
  if (ev.metodo_ia === "tachar_digito") {
    const c = contraejemploTachar(ev.digito);
    if (c) {
      puntos.push({ v: c.a / c.b, rotulo: `${c.a}/${c.b}`, clase: "v-punto-bien" });
      puntos.push({ v: c.r[0] / c.r[1], rotulo: `tachando: ${c.r[0]}/${c.r[1]}`, clase: "v-punto-error" });
      pie = `Aquí tachar el ${ev.digito} dio el valor correcto por casualidad. En ${c.a}/${c.b}, tachar el ${ev.digito} da ${c.r[0]}/${c.r[1]}, que cae en otro lugar de la recta: el método no sirve.`;
    } else {
      pie = "Tachar dígitos no es dividir: a veces atina por casualidad.";
    }
  } else {
    const k = ev.divisor;
    pie = `${n}/${d} y ${n / k}/${d / k} caen en el mismo punto: dividir arriba y abajo entre ${k} no cambia el valor.`;
    puntos[0].rotulo = `${n}/${d} = ${n / k}/${d / k}`;
  }
  return { titulo: "La recta numérica: ¿el método conserva el valor?", svg: rectaValores(puntos, "Recta numérica de la fracción"), pie };
}

// ---------------------------------------------------------------------------
// Lectura: escala de alcance y mapa de voces
// ---------------------------------------------------------------------------

const NIVEL_ALCANCE = {
  ninguno: 0, algunos: 1, algunos_exacta: 1, mayoria: 2, mayoria_exacta: 2, todos_con_excepcion: 3, alguno_no: 3, todos: 4,
};
const PARADAS = ["ninguno", "algunos", "la mayoría", "casi todos", "todos"];

function visualAlcance(caso) {
  const modelo = caso.verificacion.modelo_texto;
  const efectivo = M.alcanceEfectivo(modelo);
  const conclusion = caso.verificacion.lineas.find((l) => l.rol === "conclusion");
  const pregunta = conclusion?.afirma_sobre ?? "todos";
  const X = (i) => 30 + i * 65;
  const yEje = 66;
  let s = linea(X(0), yEje, X(4), yEje, "v-eje");
  PARADAS.forEach((p, i) => {
    s += punto(X(i), yEje, 4, "v-suave");
    s += texto(X(i), yEje + 18, p, { tam: 9, clase: "v-t v-suave-t" });
  });
  const iT = NIVEL_ALCANCE[efectivo] ?? 2;
  const iP = NIVEL_ALCANCE[pregunta] ?? 4;
  // Cerca de las orillas el rótulo se ancla hacia adentro para no salirse del dibujo.
  const rotular = (i, y, s2) => texto(X(i) + (i === 4 ? 8 : i === 0 ? -8 : 0), y, s2,
    { tam: 10, peso: 700, ancla: i === 4 ? "end" : i === 0 ? "start" : "middle" });
  s += punto(X(iT), yEje, 8, "v-punto-bien");
  s += rotular(iT, yEje - 16, "el texto");
  if (iP !== iT) {
    s += punto(X(iP), yEje, 8, "v-punto-error");
    s += rotular(iP, yEje - 34, "lo que se pregunta");
    s += linea(X(iP), yEje - 28, X(iP), yEje - 10, "v-guia");
  }
  const principal = modelo.hechos.find((h) => h.tipo !== "excepcion");
  let alto = 100;
  if (principal?.tipo === "proporcion" && principal.total <= 40) {
    const { parte, total } = principal;
    const lado = Math.min(14, 280 / total);
    for (let i = 0; i < total; i++) s += caja(20 + i * lado, 104, lado - 2, 14, i < parte ? "v-acento" : "v-neutro", 2);
    s += texto(20, 134, `${parte} de ${total}`, { ancla: "start", tam: 10, peso: 600 });
    alto = 142;
  }
  const excepcion = modelo.hechos.find((h) => h.tipo === "excepcion");
  const pie = `Lo que dice el texto llega hasta «${PARADAS[iT]}»`
    + (excepcion ? `, porque una oración pone una excepción: «${excepcion.cita_literal}».` : ".")
    + (iP > iT ? ` Pedir «${PARADAS[iP]}» es ir más lejos de lo que el texto sostiene.` : " Lo que se pregunta no pasa de ahí.");
  return { titulo: "La escala: hasta dónde llega lo que dice el texto", svg: lienzo(alto, s, "Escala de alcance de ninguno a todos"), pie };
}

const RELACION = { respalda: "la apoya", cuestiona: "la cuestiona" };
const ESTATUS = { propuesta: "propone", opinion: "opina", hecho: "lo da como hecho", dato: "da el dato" };

function humano(s) {
  return String(s ?? "").replace(/_/g, " ");
}

function visualVoces(caso) {
  const modelo = caso.verificacion.modelo_texto;
  const afs = modelo.afirmaciones_texto;
  const ev = modelo.evaluacion_autor;
  const tema = humano(afs[0]?.tema ?? "la idea");
  let s = caja(108, 10, 104, 40, "v-acento", 6);
  s += texto(160, 34, tema.length > 18 ? `${tema.slice(0, 17)}…` : tema, { tam: 10, peso: 700 });
  afs.slice(0, 2).forEach((a, i) => {
    const y = 64 + i * 46;
    const quien = a.fuente === "hecho_texto" ? "el texto" : humano(a.fuente);
    s += caja(6, y, 96, 30, "v-neutro", 6);
    s += texto(54, y + 19, quien.length > 15 ? `${quien.slice(0, 14)}…` : quien, { tam: 10, peso: 600 });
    s += linea(102, y + 15, 140, 50, "v-flecha");
    s += texto(118, y + 34, ESTATUS[a.estatus] ?? humano(a.estatus), { tam: 9, clase: "v-t v-suave-t" });
  });
  s += caja(218, 64, 96, 30, "v-neutro", 6);
  s += texto(266, 83, "quien escribe", { tam: 10, peso: 600 });
  const rel = RELACION[ev?.relacion] ?? "no toma postura";
  s += linea(244, 64, 190, 50, ev?.relacion === "cuestiona" ? "v-flecha-error" : ev?.relacion === "respalda" ? "v-flecha-bien" : "v-guia");
  s += texto(266, 112, rel, { tam: 10, peso: 700, clase: ev?.relacion === "cuestiona" ? "v-t v-error-t" : ev?.relacion === "respalda" ? "v-t v-bien-t" : "v-t" });
  const verdad = M.OPCIONES_RESPALDO.find((o) => o.id === M.respaldoTexto(modelo));
  return {
    titulo: "El mapa de voces: de quién es la idea",
    svg: lienzo(Math.max(124, 64 + Math.min(2, afs.length) * 46), s, "Mapa de quién propone la idea y qué opina quien escribe"),
    pie: `${verdad ? verdad.texto : ""} Antes de decir qué «dice el texto», separa quién propone la idea y qué hace con ella quien escribe.`,
  };
}

// ---------------------------------------------------------------------------

/**
 * Mediana (28-nov): los datos como puntos sobre una recta, ya en su lugar (ordenados por posición). El de
 * en medio, en verde y arriba; si la IA tomó otro, en rojo y abajo. El dato atípico queda lejos y se ve
 * que la mediana no se mueve con él.
 */
function visualMediana(caso) {
  const datos = caso.evidencia.datos.map(Number);
  const s = [...datos].sort((a, b) => a - b);
  const n = s.length;
  const m = (n - 1) / 2;
  const med = s[m];
  const ia = Number(caso.evidencia.mediana_ia);
  const lo = s[0];
  const hi = s[n - 1];
  const x0 = 22;
  const x1 = 298;
  const yEje = 92;
  // Con un dato atípico, la recta se corta: el grupo ocupa casi todo el ancho y el atípico va al final,
  // después de una marca de corte. Si no, todos se amontonaban en la quinta parte izquierda.
  const segundo = s[n - 2];
  const corte = hi - segundo > segundo - lo;
  const xg = corte ? 238 : x1;
  const X = (v) => (corte && v === hi ? x1 - 6 : x0 + ((xg - x0) * (v - lo)) / ((corte ? segundo : hi) - lo || 1));
  // Puntos apilados cuando quedan muy juntos, para que ninguno tape a otro.
  const ultimos = [];
  let cuerpo = "";
  let alto = 0;
  for (const v of s) {
    const x = X(v);
    let nivel = 0;
    while (ultimos[nivel] !== undefined && x - ultimos[nivel] < 12) nivel++;
    ultimos[nivel] = x;
    alto = Math.max(alto, nivel);
    const clase = v === med ? "v-punto-bien" : v === ia && ia !== med ? "v-punto-error" : "v-punto-neutro";
    cuerpo += punto(x, yEje - 9 - nivel * 12, v === med || (v === ia && ia !== med) ? 6 : 5, clase);
  }
  let svg = corte
    ? linea(x0 - 8, yEje, xg + 12, yEje) + linea(xg + 15, yEje + 6, xg + 21, yEje - 6) + linea(xg + 22, yEje + 6, xg + 28, yEje - 6)
      + linea(xg + 31, yEje, x1 + 8, yEje) + (segundo !== ia || ia === med ? texto(X(segundo), yEje + 16, String(segundo), { clase: "v-suave-t", tam: 10 }) : "")
    : linea(x0 - 8, yEje, x1 + 8, yEje);
  svg += linea(X(med), 22, X(med), yEje, "v-guia");
  svg += texto(Math.min(Math.max(X(med), 60), 260), 16, `mediana: ${med}`, { clase: "v-bien-t", tam: 12, peso: 700 });
  svg += cuerpo;
  // Los extremos se rotulan, salvo el que ya rotula la IA abajo (se encimaban).
  if (lo !== ia || ia === med) svg += texto(X(lo), yEje + 16, String(lo), { clase: "v-suave-t", tam: 10 });
  if (hi !== ia || ia === med) svg += texto(X(hi), yEje + 16, String(hi), { clase: "v-suave-t", tam: 10 });
  let y = yEje + 22;
  if (ia !== med) {
    svg += linea(X(ia), yEje + 4, X(ia), yEje + 26, "v-guia");
    svg += texto(Math.min(Math.max(X(ia), 70), 250), yEje + 38, `la IA tomó ${ia}`, { clase: "v-error-t", tam: 11, peso: 700 });
    y = yEje + 44;
  }
  const ordinal = { 7: "cuarto", 9: "quinto" }[n] ?? `número ${m + 1}`;
  return {
    titulo: "Los datos en su lugar: ordenados sobre la recta",
    svg: lienzo(y, svg, `Recta con ${n} datos ordenados; la mediana es ${med}`),
    pie: `Ordenados de menor a mayor, el de en medio (el ${ordinal} de ${n}) es ${med}. El dato más grande, ${hi}, queda lejos y la mediana no se mueve con él.`
      + (ia !== med ? ` La IA dijo ${ia}: es el de en medio de la lista tal como venía, sin ordenar.` : " La IA ordenó primero y llegó a lo mismo."),
  };
}

const POR_TIPO = {
  mediana_sin_ordenar: visualMediana,
  signo_distribuir: visualEcuacion,
  desigualdad_negativo: visualDesigualdad,
  porcentajes_sucesivos: visualPorcentajes,
  proporcion_inversa: visualProporcion,
  afirmar_consecuente: visualCondicional,
  negar_todos: visualNegarTodos,
  complacencia: visualComplacencia,
  razonamiento_invalido: visualTachar,
  alcance_cuantificador: visualAlcance,
  atribucion_postura: visualVoces,
};

/** { titulo, svg, pie } del caso, o null si su tipo no tiene dibujo o sus datos no alcanzan. */
export function visualDelCaso(caso) {
  const f = POR_TIPO[caso?.tipo];
  if (!f) return null;
  try {
    return f(caso);
  } catch {
    return null;
  }
}

/** El bloque HTML listo para la pantalla. */
export function bloqueVisual(caso) {
  const v = visualDelCaso(caso);
  if (!v) return "";
  return `<figure class="visual"><figcaption class="visual-titulo">${esc(v.titulo)}</figcaption>${v.svg}<p class="visual-pie">${esc(v.pie)}</p></figure>`;
}
