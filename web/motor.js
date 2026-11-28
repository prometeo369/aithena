// motor.js: lógica del flujo del alumno, sin DOM ni red. Corre igual en el navegador y en Node.
//
// La verdad de cada caso la decide el banco, generado y verificado en Python (banco/). Este motor
// la vuelve a derivar de los campos estructurados con aritmética exacta (derivarError), comprueba
// la prueba que da el alumno contra la evidencia del caso, lleva el nivel por tipo, elige el caso
// siguiente y arma el resumen. Nada de esto depende de un modelo de lenguaje.

// ---------------------------------------------------------------------------
// Racionales exactos
// ---------------------------------------------------------------------------

export const MENOS = "−";

function mcd(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export class Q {
  constructor(n, d = 1) {
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) {
      throw new Error(`racional inválido: ${n}/${d}`);
    }
    if (d < 0) { n = -n; d = -d; }
    const g = mcd(n, d) || 1;
    this.n = n / g + 0;   // + 0 quita el −0
    this.d = d / g;
  }
  static de(x) {
    if (x instanceof Q) return x;
    if (typeof x === "number") return new Q(x);
    const q = leerNumero(x);
    if (!q) throw new Error(`no es un número: ${x}`);
    return q;
  }
  mas(o) { o = Q.de(o); return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  menos(o) { o = Q.de(o); return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  por(o) { o = Q.de(o); return new Q(this.n * o.n, this.d * o.d); }
  entre(o) { o = Q.de(o); return new Q(this.n * o.d, this.d * o.n); }
  // BigInt: con numeradores y denominadores de 9 cifras, el producto pasa de 2^53 y en float64 dos
  // fracciones distintas se volvían «iguales» (auditoría de Neon, 24-nov).
  cmp(o) { o = Q.de(o); const d = BigInt(this.n) * BigInt(o.d) - BigInt(o.n) * BigInt(this.d); return d > 0n ? 1 : d < 0n ? -1 : 0; }
  igual(o) { return this.cmp(o) === 0; }
  esEntero() { return this.d === 1; }
}

/** Lee lo que escribe el alumno (o una cadena del banco): «−3», «-3», «3/4», «0.45», «$1,980», «1,5». */
export function leerNumero(texto) {
  if (texto === null || texto === undefined) return null;
  if (typeof texto === "number") return Number.isSafeInteger(texto) ? new Q(texto) : null;
  let s = String(texto).trim().replace(/[−–—]/g, "-").replace(/\s+/g, "").replace(/\$/g, "");
  s = s.replace(/\.$/, "");
  if (s === "" || s === "-" || s === "+") return null;
  let m = s.match(/^([+-]?)(\d+)\/(\d+)$/);
  if (m) {
    const d = Number(m[3]);
    if (d === 0 || m[2].length > 9 || m[3].length > 9) return null;
    return new Q((m[1] === "-" ? -1 : 1) * Number(m[2]), d);
  }
  if (/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");   // 1,980 son miles; 0,125 no
  else if (/^[+-]?\d+,\d+$/.test(s)) s = s.replace(",", ".");                // 1,5 es decimal
  m = s.match(/^([+-]?)(\d*)(?:\.(\d+))?$/);
  if (!m || (m[2] === "" && m[3] === undefined)) return null;
  const entero = m[2] || "0";
  const decimales = m[3] || "";
  if (entero.length + decimales.length > 12) return null;
  return new Q((m[1] === "-" ? -1 : 1) * Number(entero + decimales), 10 ** decimales.length);
}

// ---------------------------------------------------------------------------
// Formato (igual que banco/formato.py)
// ---------------------------------------------------------------------------

export function num(x) {
  const q = Q.de(x);
  const signo = q.n < 0 ? MENOS : "";
  const a = Math.abs(q.n);
  if (q.d === 1) return `${signo}${a}`;
  for (let k = 1; k <= 6; k++) {
    if ((a * 10 ** k) % q.d === 0) {
      const texto = String((a * 10 ** k) / q.d).padStart(k + 1, "0");
      return `${signo}${texto.slice(0, -k)}.${texto.slice(-k)}`;
    }
  }
  return `${signo}${a}/${q.d}`;
}

export function dinero(x) {
  const centavos = Q.de(x).por(100);
  if (!centavos.esEntero() || centavos.n < 0) throw new Error(`${num(x)} no es un precio exacto`);
  const pesos = Math.floor(centavos.n / 100);
  const resto = centavos.n % 100;
  const miles = String(pesos).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `$${miles}${resto ? "." + String(resto).padStart(2, "0") : ""}`;
}

function masMenos(x) {
  const q = Q.de(x);
  return q.n >= 0 ? `+ ${num(q)}` : `${MENOS} ${num(new Q(-q.n, q.d))}`;
}

function entreParentesis(x) {
  const q = Q.de(x);
  return q.n < 0 ? `(${num(q)})` : num(q);
}

function compara(a, op, b) {
  const c = Q.de(a).cmp(b);
  return { ">": c > 0, "<": c < 0, "≥": c >= 0, "≤": c <= 0, "=": c === 0 }[op];
}

const VOLTEA = { ">": "<", "<": ">", "≥": "≤", "≤": "≥" };

// ---------------------------------------------------------------------------
// Dominios de los tipos escritos a mano (igual que banco/verificar.py)
// ---------------------------------------------------------------------------

/** Tachar la primera aparición de un dígito arriba y abajo. Devuelve el par que queda, o null. */
export function tacharDigito(n, d, digito) {
  const sn = String(n);
  const sd = String(d);
  if (!sn.includes(digito) || !sd.includes(digito)) return null;
  const an = sn.replace(digito, "");
  const ad = sd.replace(digito, "");
  if (!an || !ad || Number(ad) === 0) return null;
  return [Number(an), Number(ad)];
}

const NUMERICOS = {
  par: (n) => n % 2 === 0,
  multiplo_4: (n) => n % 4 === 0,
  multiplo_5: (n) => n % 5 === 0,
  multiplo_6: (n) => n % 6 === 0,
  termina_en_0: (n) => n % 10 === 0,
};

export const FIGURAS = {
  cuadrado: ["cuadrado", "cuatro_lados_iguales", "cuatro_angulos_rectos"],
  rombo: ["cuatro_lados_iguales"],
  rectangulo: ["cuatro_angulos_rectos"],
  triangulo_equilatero: [],
};

export const NOMBRE_FIGURA = {
  cuadrado: "un cuadrado",
  rombo: "un rombo que no es cuadrado",
  rectangulo: "un rectángulo que no es cuadrado",
  triangulo_equilatero: "un triángulo equilátero",
};

export const PREDICADO = {
  par: ["es par", "no es par"],
  multiplo_4: ["es múltiplo de 4", "no es múltiplo de 4"],
  multiplo_5: ["es múltiplo de 5", "no es múltiplo de 5"],
  multiplo_6: ["es múltiplo de 6", "no es múltiplo de 6"],
  termina_en_0: ["termina en 0", "no termina en 0"],
  cuadrado: ["es un cuadrado", "no es un cuadrado"],
  cuatro_lados_iguales: ["tiene cuatro lados iguales", "no tiene cuatro lados iguales"],
  cuatro_angulos_rectos: ["tiene cuatro ángulos rectos", "no tiene cuatro ángulos rectos"],
};

function cumple(dominio, objeto, literal) {
  const valor = dominio === "numeros"
    ? NUMERICOS[literal.pred](objeto)
    : FIGURAS[objeto].includes(literal.pred);
  return valor !== literal.neg;
}

/** ¿El objeto respeta la regla, cumple el dato y no cumple la conclusión de la IA? */
export function esContraejemplo(ev, objeto) {
  const si = { pred: ev.regla.si, neg: false };
  const entonces = { pred: ev.regla.entonces, neg: false };
  const respeta = !cumple(ev.dominio, objeto, si) || cumple(ev.dominio, objeto, entonces);
  return respeta && cumple(ev.dominio, objeto, ev.dato) && !cumple(ev.dominio, objeto, ev.conclusion_ia);
}

function objetosDelDominio(ev) {
  return ev.dominio === "numeros" ? Array.from({ length: 200 }, (_, i) => i + 1) : Object.keys(FIGURAS);
}

export function primerContraejemplo(ev) {
  return objetosDelDominio(ev).find((o) => esContraejemplo(ev, o)) ?? null;
}

/** Forma lógica del argumento: regla «si A entonces B» y un dato sobre A o B. */
export function formaLogica(ev) {
  const sobreA = ev.dato.pred === ev.regla.si;
  if (sobreA) return ev.dato.neg ? "negar_antecedente" : "modus_ponens";
  return ev.dato.neg ? "modus_tollens" : "afirmar_consecuente";
}

const FORMAS_VALIDAS = new Set(["modus_ponens", "modus_tollens"]);

/** Evalúa una expresión estructurada del banco sin eval(): número o [op, a, b]. */
export function evaluar(e) {
  if (typeof e === "string" || typeof e === "number") return Q.de(e);
  const [op, x, y] = e;
  const a = evaluar(x);
  const b = evaluar(y);
  if (op === "suma") return a.mas(b);
  if (op === "producto") return a.por(b);
  if (op === "potencia") {
    if (!b.esEntero() || b.n < 0) throw new Error("solo exponentes enteros");
    let r = new Q(1);
    for (let i = 0; i < b.n; i++) r = r.por(a);
    return r;
  }
  throw new Error(`operación desconocida: ${op}`);
}

const SUPERINDICE = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };

export function textoExpr(e) {
  if (typeof e === "string" || typeof e === "number") return String(e);
  const [op, x, y] = e;
  if (op === "suma") return `${textoExpr(x)} + ${textoExpr(y)}`;
  if (op === "producto") return `${textoExpr(x)} × ${textoExpr(y)}`;
  if (op === "potencia") return `${textoExpr(x)}${String(y).split("").map((c) => SUPERINDICE[c]).join("")}`;
  return "?";
}

// ---------------------------------------------------------------------------
// Lectura: lo que el texto sostiene, derivado de sus anotaciones (igual que banco/verificar.py)
// ---------------------------------------------------------------------------

const SE_SIGUE_ALCANCE = {
  todos: ["todos", "mayoria", "algunos"],
  todos_con_excepcion: ["mayoria", "algunos", "alguno_no"],
  mayoria_exacta: ["mayoria", "algunos", "alguno_no"],
  mayoria: ["mayoria", "algunos"],
  algunos_exacta: ["algunos", "alguno_no"],
  algunos: ["algunos"],
  ninguno: ["ninguno", "alguno_no"],
};
const OPCION_ALCANCE = {
  todos: "todos", todos_con_excepcion: "mayoria", mayoria_exacta: "mayoria", mayoria: "mayoria",
  algunos_exacta: "algunos", algunos: "algunos", ninguno: "ninguno",
};

export const OPCIONES_ALCANCE = [
  { id: "todos", texto: "Todos, sin excepción" },
  { id: "mayoria", texto: "La mayoría, pero no todos" },
  { id: "algunos", texto: "Algunos, pero no la mayoría" },
  { id: "ninguno", texto: "Ninguno" },
];

export const OPCIONES_RESPALDO = [
  { id: "hecho_texto", texto: "Es un dato que el texto da como hecho." },
  { id: "autor_a_favor", texto: "Lo propone u opina alguien, y quien escribe lo apoya." },
  { id: "autor_en_contra", texto: "Lo propone u opina alguien, y quien escribe lo cuestiona." },
  { id: "solo_tercero", texto: "Lo propone u opina alguien; el texto no lo da por comprobado ni toma postura." },
];

const NOMBRE_ALCANCE = {
  todos: "todos", mayoria: "la mayoría", algunos: "algunos", ninguno: "ninguno", alguno_no: "no todos",
};

/** Letra de una oración del texto (1 → A). Las líneas de la IA llevan números; las oraciones, letras. */
export function letra(n) {
  return String.fromCharCode(64 + n);
}

export function esLectura(caso) {
  return Array.isArray(caso.texto) && caso.texto.length > 0;
}

export function alcanceEfectivo(modelo) {
  const principales = modelo.hechos.filter((h) => h.tipo !== "excepcion");
  if (principales.length !== 1) throw new Error("el modelo de alcance lleva un solo hecho principal");
  const h = principales[0];
  if (h.tipo === "proporcion") {
    const { parte: k, total: n } = h;
    if (!(Number.isInteger(k) && Number.isInteger(n) && n > 0 && k >= 0 && k <= n)) throw new Error("proporción imposible");
    if (k === n) return "todos";
    if (k === 0) return "ninguno";
    return 2 * k > n ? "mayoria_exacta" : "algunos_exacta";
  }
  if (modelo.hechos.some((e) => e.tipo === "excepcion" && e.modifica === h.id)) return "todos_con_excepcion";
  return h.valor;
}

function oracionesClaveAlcance(modelo) {
  const exc = modelo.hechos.filter((e) => e.tipo === "excepcion").map((e) => e.oracion);
  return exc.length ? exc : modelo.hechos.map((h) => h.oracion);
}

export function respaldoTexto(modelo) {
  if (modelo.afirmaciones_texto.some((a) => a.fuente === "hecho_texto" && a.estatus === "hecho")) return "hecho_texto";
  const ev = modelo.evaluacion_autor;
  if (ev?.relacion === "respalda") return "autor_a_favor";
  if (ev?.relacion === "cuestiona") return "autor_en_contra";
  return "solo_tercero";
}

function oracionesClaveAtribucion(modelo) {
  const resp = respaldoTexto(modelo);
  const afs = modelo.afirmaciones_texto;
  const ev = modelo.evaluacion_autor;
  if (resp === "hecho_texto") return afs.filter((a) => a.fuente === "hecho_texto").map((a) => a.oracion);
  if (resp === "autor_a_favor" || resp === "autor_en_contra") return [...ev.oraciones];
  const claves = new Set(afs.map((a) => a.oracion));
  if (modelo.soporte) claves.add(modelo.soporte.oracion);
  if (ev) for (const o of ev.oraciones) claves.add(o);
  return [...claves];
}

/** ¿El texto sostiene esta afirmación? Para alcance, con la opción de alcance; para voces, con el respaldo. */
function seSigueCon(ev, lectura) {
  const af = ev.afirmacion_ia;
  if (ev.tipo === "alcance_texto") return SE_SIGUE_ALCANCE[lectura].includes(af.afirma_sobre);
  return af.tipo_afirmacion === "hecho" ? lectura === "hecho_texto" : lectura === af.tipo_afirmacion;
}

/** La lectura correcta de un caso: las oraciones que lo deciden y la opción que corresponde. */
export function lecturaCorrecta(caso) {
  const modelo = caso.verificacion.modelo_texto;
  if (caso.evidencia.tipo === "alcance_texto") {
    return { oraciones: oracionesClaveAlcance(modelo), campo: "alcance_real", valor: OPCION_ALCANCE[alcanceEfectivo(modelo)] };
  }
  return { oraciones: oracionesClaveAtribucion(modelo), campo: "respaldo", valor: respaldoTexto(modelo) };
}

/** ¿El texto sostiene lo que pregunta el enunciado (que es lo mismo que afirma la IA)? */
export function textoSostiene(caso) {
  const modelo = caso.verificacion.modelo_texto;
  const ev = caso.evidencia;
  return seSigueCon(ev, ev.tipo === "alcance_texto" ? alcanceEfectivo(modelo) : respaldoTexto(modelo));
}

/**
 * ¿El alumno copió de la pantalla? Cuenta qué parte de sus palabras están dentro de una racha de 4 o
 * más palabras seguidas que aparece tal cual en el texto, el enunciado o las líneas de la IA. Solo
 * avisa: la escritura libre no suma ni resta puntos.
 */
export function esCopiadoDePantalla(escrito, caso, { umbral = 0.7, propiasMin = 5 } = {}) {
  const palabras = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ").split(/\s+/).filter(Boolean);
  const mias = palabras(escrito);
  if (mias.length < 4) return false;
  // El enunciado no cuenta: repetir la pregunta para contestarla es normal. Citar el texto tampoco
  // basta para rechazar: se rechaza solo si casi todo es copia y quedan menos de cinco palabras
  // propias (lectura en frío de Neon, 24-nov: un buen argumento cita la oración que lo decide).
  const fuente = [...caso.lineas, ...(caso.texto ?? [])].map(palabras);
  const cuatro = new Set();
  for (const f of fuente) for (let i = 0; i + 4 <= f.length; i++) cuatro.add(f.slice(i, i + 4).join(" "));
  const cubiertas = new Array(mias.length).fill(false);
  for (let i = 0; i + 4 <= mias.length; i++) {
    if (cuatro.has(mias.slice(i, i + 4).join(" "))) for (let j = i; j < i + 4; j++) cubiertas[j] = true;
  }
  const copiadas = cubiertas.filter(Boolean).length;
  return copiadas / mias.length >= umbral && mias.length - copiadas < propiasMin;
}

// ---------------------------------------------------------------------------
// La verdad, derivada otra vez de los campos estructurados
// ---------------------------------------------------------------------------

/** Respuesta correcta de un caso generado, calculada desde sus parámetros. */
function correctoProporcion(v) {
  if (v.relacion_real === "inversa") return new Q(v.w * v.t, v.w2);
  return new Q(v.C, v.n1).por(v.n2);
}

function factorPorcentajes(cambios) {
  return cambios.reduce((f, c) => f.por(new Q(100 + c, 100)), new Q(1));
}

function solucionDesigualdad(d) {
  const limite = Q.de(d.c).menos(d.b).entre(d.coef);
  return { op: d.coef < 0 ? VOLTEA[d.op] : d.op, limite };
}

/** Mediana (28-nov): los datos ordenados de menor a mayor, el de en medio y el que le sigue. */
const ORDINAL_MEDIANA = { 7: "cuarto", 9: "quinto" };
function medianaDe(datos) {
  const ordenados = [...datos].map(Number).sort((a, b) => a - b);
  const m = (ordenados.length - 1) / 2;
  return { ordenados, m, mediana: ordenados[m], siguiente: ordenados[m + 1] };
}

/**
 * ¿Tiene error el caso? Se calcula desde `evidencia` y `verificacion`, sin leer textos para el alumno.
 * La excepción declarada es «razonamiento inválido»: la respuesta es correcta y el método no.
 */
export function derivarError(caso) {
  const ev = caso.evidencia;
  const v = caso.verificacion;
  switch (ev.tipo) {
    case "sustitucion": {
      const { a, b, e, d } = ev.ecuacion;
      const izquierda = new Q(a).menos(new Q(b).por(Q.de(ev.x_ia).mas(e)));
      return !izquierda.igual(d);
    }
    case "valor_de_prueba": {
      const s = solucionDesigualdad(ev.desigualdad);
      return !(s.op === ev.respuesta_ia.op && s.limite.igual(ev.respuesta_ia.limite));
    }
    case "recalculo_o_extremo": {
      const correcto = Q.de(ev.precio).por(factorPorcentajes(ev.cambios));
      if (!correcto.igual(ev.precio_final_correcto)) throw new Error(`${caso.id}: precio final mal calculado`);
      return !correcto.igual(v.valores[3]);
    }
    case "direccion":
      return !correctoProporcion(v).igual(v.final_ia);
    case "simplificacion":
      if (ev.metodo_ia === "tachar_digito") return true;
      if (ev.metodo_ia === "dividir") {
        const [n, d] = ev.fraccion;
        return !(n % ev.divisor === 0 && d % ev.divisor === 0 && mcd(n / ev.divisor, d / ev.divisor) === 1);
      }
      throw new Error(`método desconocido: ${ev.metodo_ia}`);
    case "condicional": {
      const valida = primerContraejemplo(ev) === null;
      if (valida !== FORMAS_VALIDAS.has(formaLogica(ev))) throw new Error(`${caso.id}: forma y contraejemplos no coinciden`);
      return v.ia_concluye !== valida;
    }
    case "modelo_minimo":
      return ev.conclusion_ia !== "alguno_no";
    case "recalculo": {
      const af = ev.afirmacion;
      const cierta = compara(evaluar(af.izq), af.op, evaluar(af.der));
      return v.ia_coincide !== cierta;
    }
    case "alcance_texto":
    case "atribucion_texto":
      return textoSostiene(caso) !== ev.afirmacion_ia.ia_sostiene;
    case "mediana":
      return medianaDe(ev.datos).mediana !== Number(ev.mediana_ia);
    default:
      throw new Error(`esquema de evidencia desconocido: ${ev.tipo}`);
  }
}

// ---------------------------------------------------------------------------
// Formulario de prueba: su forma depende del tipo y del veredicto del alumno, nunca de la verdad
// ---------------------------------------------------------------------------

const OPCIONES_FORMA = [
  { id: "modus_ponens", texto: "El dato dice que se cumple lo primero de la regla." },
  { id: "afirmar_consecuente", texto: "El dato dice que se cumple lo segundo de la regla." },
  { id: "negar_antecedente", texto: "El dato dice que no se cumple lo primero de la regla." },
  { id: "modus_tollens", texto: "El dato dice que no se cumple lo segundo de la regla." },
];

const OPCIONES_NEGACION = [
  { id: "alguno_no", texto: "Basta con que al menos uno no cumpla." },
  { id: "ninguno", texto: "Tiene que pasar que ninguno cumpla." },
  { id: "alguno_si", texto: "Basta con que al menos uno sí cumpla." },
];

/**
 * Las opciones de un menú, en un orden que depende del caso y no cambia al recargar: antes la
 * opción correcta de «negar todos» era siempre el primer botón (auditoría de Neon, 24-nov).
 */
function barajarPorCaso(opciones, id) {
  const lista = [...opciones];
  const rng = generador(parseInt(codigoCaso(id), 36));
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

/** En «si..., entonces...», ¿el alumno sostiene que la conclusión sí se puede asegurar? */
function sostieneQueSi(caso, veredicto) {
  return (veredicto === "bien") === caso.verificacion.ia_concluye;
}

/**
 * Campos del formulario de prueba. Tipos de campo: numero, opcion, fraccion (dos números),
 * modelo (tres casillas). `requerido: false` marca un renglón opcional.
 */
export function formulario(caso, veredicto) {
  const ev = caso.evidencia;
  switch (ev.tipo) {
    case "sustitucion": {
      const { a, b, e } = ev.ecuacion;
      const x = num(ev.x_ia);
      return {
        instruccion: `Sustituye el resultado de la IA, x = ${x}, en el lado izquierdo de la ecuación original: ${a} ${MENOS} ${b}(x ${masMenos(e)}).`,
        campos: [
          { id: "parentesis", tipo: "numero", etiqueta: `El paréntesis: ${x} ${masMenos(e)} =` },
          { id: "producto", tipo: "numero", etiqueta: `${b} × (lo del paréntesis) =` },
          { id: "izquierda", tipo: "numero", etiqueta: `${a} ${MENOS} (${b} × lo del paréntesis) =` },
        ],
      };
    }
    case "valor_de_prueba": {
      const d = ev.desigualdad;
      const r = ev.respuesta_ia;
      const original = `${num(d.coef)}x ${masMenos(d.b)} ${d.op} ${num(d.c)}`;
      return {
        instruccion: `La IA dice x ${r.op} ${num(r.limite)}. Prueba números en la desigualdad original, ${original}: calcula el lado izquierdo, ${num(d.coef)}x ${masMenos(d.b)}.`
          + (veredicto === "bien"
            ? " Para dar por buena la respuesta, prueba un número que cumpla lo que dice la IA y otro que no."
            : " Para mostrar el error, basta un número donde la respuesta de la IA y la desigualdad original no coincidan."),
        campos: [
          { id: "x1", tipo: "numero", etiqueta: "Pruebo con x =" },
          { id: "izq1", tipo: "numero", etiqueta: "El lado izquierdo da" },
          { id: "x2", tipo: "numero", etiqueta: "Y con x =", requerido: veredicto === "bien" },
          { id: "izq2", tipo: "numero", etiqueta: "El lado izquierdo da", requerido: veredicto === "bien" },
        ],
      };
    }
    case "recalculo_o_extremo":
      return {
        instruccion: "Rehaz la cuenta con un precio fácil: si el precio original fuera de $100 y cambiara con los mismos porcentajes, en el mismo orden, ¿cuánto costaría al final?",
        campos: [{ id: "con_100", tipo: "numero", etiqueta: "Con $100 al principio, al final queda $" }],
      };
    case "direccion":
      return {
        instruccion: "Estima antes de hacer cuentas: según lo que pasa en la realidad, ¿la respuesta tiene que ser mayor o menor que el dato del problema?",
        campos: [
          { id: "sentido", tipo: "opcion", etiqueta: "La respuesta tiene que ser", opciones: [{ id: "mayor", texto: "mayor que" }, { id: "menor", texto: "menor que" }] },
          { id: "referencia", tipo: "numero", etiqueta: "el dato" },
        ],
      };
    case "simplificacion":
      return {
        instruccion: "Pon a prueba con otra fracción el método que usó la IA para simplificar. Aplícalo tal cual y fíjate si la fracción que queda vale lo mismo que la original.",
        campos: [
          { id: "otra", tipo: "fraccion", etiqueta: "Otra fracción:" },
          { id: "queda", tipo: "fraccion", etiqueta: "Con el método de la IA queda:" },
        ],
      };
    case "condicional":
      if (sostieneQueSi(caso, veredicto)) {
        return {
          instruccion: "Sostienes que la conclusión sí se puede asegurar. ¿Por qué se sigue de la regla?",
          campos: [{ id: "forma", tipo: "opcion", etiqueta: "La conclusión se sigue porque", opciones: barajarPorCaso(OPCIONES_FORMA, caso.id) }],
        };
      }
      return {
        instruccion: "Sostienes que la conclusión no se puede asegurar. Da un contraejemplo: algo que respete la regla y cumpla el dato, pero no la conclusión.",
        campos: [ev.dominio === "numeros"
          ? { id: "objeto", tipo: "numero", etiqueta: "Contraejemplo: el número" }
          : { id: "objeto", tipo: "opcion", etiqueta: "Contraejemplo:", opciones: Object.keys(FIGURAS).map((f) => ({ id: f, texto: NOMBRE_FIGURA[f] })) }],
      };
    case "modelo_minimo":
      if (veredicto === "error") {
        return {
          instruccion: `Inventa un caso con ${ev.universo} elementos donde la frase original sea falsa y la conclusión de la IA también. Marca cuáles cumplen lo que dice la frase.`,
          campos: [{ id: "modelo", tipo: "modelo", etiqueta: "Cumple", n: ev.universo }],
        };
      }
      return {
        instruccion: "Para que una frase con «todos» sea falsa, ¿qué tiene que pasar?",
        campos: [{ id: "negacion", tipo: "opcion", etiqueta: "Para que sea falsa", opciones: barajarPorCaso(OPCIONES_NEGACION, caso.id) }],
      };
    case "recalculo": {
      const af = ev.afirmacion;
      if (af.op === "=") {
        return {
          instruccion: "No le creas a nadie: ni al alumno ni a la IA. Haz tú la cuenta.",
          campos: [{ id: "valor", tipo: "numero", etiqueta: `${textoExpr(af.izq)} =` }],
        };
      }
      return {
        instruccion: "No le creas a nadie: ni al alumno ni a la IA. Compara tú los dos números.",
        campos: [{ id: "mayor", tipo: "opcion", etiqueta: "El mayor es", opciones: [{ id: "izq", texto: textoExpr(af.izq) }, { id: "der", texto: textoExpr(af.der) }] }],
      };
    }
    case "alcance_texto":
      return {
        instruccion: "Vuelve al texto: toca la oración que decide cuántos son y elige qué alcance tiene según esa oración, leída completa y junto con las demás.",
        campos: [
          { id: "oracion", tipo: "oracion", etiqueta: "La oración que lo decide", n: caso.texto.length },
          // El sujeto va en la etiqueta: en un texto con varios grupos, el alumno sabe de cuál se trata.
          { id: "alcance_real", tipo: "opcion", etiqueta: `Según el texto, ${ev.sujeto} son`, opciones: OPCIONES_ALCANCE },
        ],
      };
    case "atribucion_texto":
      return {
        instruccion: "Separa las voces: toca la oración que muestra de quién es la idea o qué opina quien escribe, y elige cómo aparece en el texto.",
        campos: [
          { id: "oracion", tipo: "oracion", etiqueta: "La oración que lo muestra", n: caso.texto.length },
          { id: "respaldo", tipo: "opcion", etiqueta: `Sobre ${ev.objetivo_pregunta}`, opciones: OPCIONES_RESPALDO },
        ],
      };
    case "mediana":
      // Dos valores: el de en medio y el que le sigue. Copiar la respuesta de la IA no basta para
      // confirmar un control: el que le sigue solo sale ordenando.
      return {
        instruccion: "No le creas a la IA: ordena tú los datos de menor a mayor y cuenta hasta el de en medio.",
        campos: [
          { id: "mediana", tipo: "numero", etiqueta: "Ordenados, el de en medio es" },
          { id: "siguiente", tipo: "numero", etiqueta: "y el que le sigue es" },
        ],
      };
    default:
      throw new Error(`esquema de evidencia desconocido: ${ev.tipo}`);
  }
}

function leerCampo(campo, valor) {
  if (campo.tipo === "numero") return leerNumero(valor);
  if (campo.tipo === "opcion") return campo.opciones.some((o) => o.id === valor) ? valor : null;
  if (campo.tipo === "fraccion") {
    if (!Array.isArray(valor) || valor.length !== 2) return null;
    const [a, b] = valor.map((x) => leerNumero(x));
    if (!a || !b || !a.esEntero() || !b.esEntero() || a.n <= 0 || b.n <= 0) return null;
    return [a.n, b.n];
  }
  if (campo.tipo === "modelo") {
    return Array.isArray(valor) && valor.length === campo.n && valor.every((x) => typeof x === "boolean") ? valor : null;
  }
  if (campo.tipo === "oracion") {
    const n = Number(valor);
    return Number.isInteger(n) && n >= 1 && n <= campo.n ? n : null;
  }
  return null;
}

/**
 * Comprueba la prueba del alumno con la evidencia del caso.
 * Devuelve { completa, faltan, calculoOk, apoya }. `apoya` es el veredicto que la prueba sostiene
 * ("error" o "bien"), o null si no sostiene ninguno. Si falta un campo o no se puede leer,
 * `completa` es false y el intento no cuenta.
 */
export function comprobarPrueba(caso, veredicto, respuestas = {}) {
  const forma = formulario(caso, veredicto);
  const valores = {};
  const faltan = [];
  for (const campo of forma.campos) {
    const crudo = respuestas[campo.id];
    const vacio = crudo === undefined || crudo === null || crudo === ""
      || (Array.isArray(crudo) && campo.tipo === "fraccion" && crudo.every((x) => x === "" || x == null));
    if (vacio && campo.requerido === false) continue;
    const leido = vacio ? null : leerCampo(campo, crudo);
    if (leido === null) faltan.push(campo.id);
    else valores[campo.id] = leido;
  }
  if (faltan.length) return { completa: false, faltan, calculoOk: false, apoya: null };
  const r = comprobarValores(caso, veredicto, valores);
  return { completa: true, faltan: [], ...r };
}

function comprobarValores(caso, veredicto, x) {
  const ev = caso.evidencia;
  const v = caso.verificacion;
  switch (ev.tipo) {
    case "sustitucion": {
      const { a, b, e, d } = ev.ecuacion;
      const parentesis = Q.de(ev.x_ia).mas(e);
      const producto = parentesis.por(b);
      const izquierda = new Q(a).menos(producto);
      const calculoOk = x.parentesis.igual(parentesis) && x.producto.igual(producto) && x.izquierda.igual(izquierda);
      return { calculoOk, apoya: calculoOk ? (izquierda.igual(d) ? "bien" : "error") : null };
    }
    case "valor_de_prueba": {
      const d = ev.desigualdad;
      const r = ev.respuesta_ia;
      const filas = [[x.x1, x.izq1], [x.x2, x.izq2]].filter(([xx, iz]) => xx && iz);
      const calculoOk = filas.every(([xx, iz]) => iz.igual(xx.por(d.coef).mas(d.b)));
      if (!calculoOk) return { calculoOk, apoya: null };
      const lecturas = filas.map(([xx]) => {
        const enIA = compara(xx, r.op, r.limite);
        const enOriginal = compara(xx.por(d.coef).mas(d.b), d.op, d.c);
        return { enIA, contra: enIA !== enOriginal };
      });
      if (lecturas.some((l) => l.contra)) return { calculoOk, apoya: "error" };
      const dentro = lecturas.some((l) => l.enIA);
      const fuera = lecturas.some((l) => !l.enIA);
      return { calculoOk, apoya: dentro && fuera ? "bien" : null };
    }
    case "recalculo_o_extremo": {
      const correcto = new Q(100).por(factorPorcentajes(ev.cambios));
      const segunIA = Q.de(v.valores[3]).entre(ev.precio).por(100);
      const calculoOk = x.con_100.igual(correcto);
      return { calculoOk, apoya: calculoOk ? (correcto.igual(segunIA) ? "bien" : "error") : null };
    }
    case "direccion": {
      const calculoOk = x.sentido === ev.debe_ser && x.referencia.igual(ev.referencia);
      if (!calculoOk) return { calculoOk, apoya: null };
      const ia = Q.de(v.final_ia);
      const vaBien = ev.debe_ser === "menor" ? ia.cmp(ev.referencia) < 0 : ia.cmp(ev.referencia) > 0;
      return { calculoOk, apoya: vaBien ? "bien" : "error" };
    }
    case "simplificacion": {
      const [n, d] = x.otra;
      const [rn, rd] = x.queda;
      if (n === ev.fraccion[0] && d === ev.fraccion[1]) return { calculoOk: false, apoya: null };
      let aplicado = false;
      if (ev.metodo_ia === "tachar_digito") {
        aplicado = [..."0123456789"].some((dig) => {
          const t = tacharDigito(n, d, dig);
          return t !== null && t[0] === rn && t[1] === rd;
        });
      } else {
        aplicado = rn > 0 && rd > 0 && n % rn === 0 && d % rd === 0 && n / rn === d / rd && n / rn > 1;
      }
      if (!aplicado) return { calculoOk: false, apoya: null };
      const mismoValor = new Q(rn, rd).igual(new Q(n, d));
      // Tachar dígitos es un método inválido: una fracción donde da bien por casualidad (10/20, 26/65)
      // no prueba que funcione, y antes le decía al alumno que su prueba apuntaba a «está bien». Solo
      // una fracción donde el valor cambia prueba algo, y prueba el error (auditoría de Carbon, 26-nov).
      if (ev.metodo_ia === "tachar_digito") return { calculoOk: true, apoya: mismoValor ? null : "error" };
      return { calculoOk: true, apoya: mismoValor ? "bien" : "error" };
    }
    case "condicional": {
      const iaAfirma = v.ia_concluye;
      if (sostieneQueSi(caso, veredicto)) {
        const real = formaLogica(ev);
        const calculoOk = x.forma === real;
        if (!calculoOk || !FORMAS_VALIDAS.has(real)) return { calculoOk, apoya: null };
        return { calculoOk, apoya: iaAfirma ? "bien" : "error" };
      }
      // Un entero negativo también es contraejemplo: −2 es par y no es múltiplo de 4.
      const objeto = ev.dominio === "numeros" ? (x.objeto.esEntero() ? x.objeto.n : null) : x.objeto;
      const calculoOk = objeto !== null && (ev.dominio !== "numeros" || Math.abs(objeto) <= 1_000_000) && esContraejemplo(ev, objeto);
      return { calculoOk, apoya: calculoOk ? (iaAfirma ? "error" : "bien") : null };
    }
    case "modelo_minimo": {
      if (x.modelo) {
        const k = x.modelo.filter(Boolean).length;
        const fraseFalsa = k < ev.universo;
        if (!fraseFalsa) return { calculoOk: false, apoya: null };
        const conclusion = ev.conclusion_ia === "ninguno" ? k === 0 : k < ev.universo;
        return { calculoOk: true, apoya: conclusion ? null : "error" };
      }
      const calculoOk = x.negacion === "alguno_no";
      return { calculoOk, apoya: calculoOk ? (ev.conclusion_ia === "alguno_no" ? "bien" : "error") : null };
    }
    case "recalculo": {
      const af = ev.afirmacion;
      let cierta;
      if (af.op === "=") {
        const calculoOk = x.valor.igual(evaluar(af.izq));
        if (!calculoOk) return { calculoOk, apoya: null };
        cierta = x.valor.igual(evaluar(af.der));
      } else {
        const izq = evaluar(af.izq);
        const der = evaluar(af.der);
        const mayorReal = izq.cmp(der) > 0 ? "izq" : "der";
        const calculoOk = x.mayor === mayorReal && !izq.igual(der);
        if (!calculoOk) return { calculoOk, apoya: null };
        cierta = (af.op === ">") === (x.mayor === "izq");
      }
      return { calculoOk: true, apoya: v.ia_coincide === cierta ? "bien" : "error" };
    }
    case "alcance_texto": {
      const modelo = v.modelo_texto;
      const alcance = alcanceEfectivo(modelo);
      const calculoOk = oracionesClaveAlcance(modelo).includes(x.oracion) && x.alcance_real === OPCION_ALCANCE[alcance];
      if (!calculoOk) return { calculoOk, apoya: null };
      return { calculoOk, apoya: seSigueCon(ev, alcance) === ev.afirmacion_ia.ia_sostiene ? "bien" : "error" };
    }
    case "atribucion_texto": {
      const modelo = v.modelo_texto;
      const resp = respaldoTexto(modelo);
      // Si el texto aclara que algo no se ha comprobado (`soporte`), leer esa aclaración como que quien
      // escribe lo cuestiona también es una lectura válida (lectura en frío de Neon, 24-nov). Solo si las
      // dos lecturas llevan al mismo veredicto: si no, la prueba sostendría lo contrario de lo que el
      // alumno leyó (auditoría de Carbon, 26-nov; con el banco de hoy siempre llevan al mismo).
      const alternativa = resp === "solo_tercero" && modelo.soporte && seSigueCon(ev, "autor_en_contra") === seSigueCon(ev, resp);
      const aceptadas = alternativa ? ["solo_tercero", "autor_en_contra"] : [resp];
      const calculoOk = oracionesClaveAtribucion(modelo).includes(x.oracion) && aceptadas.includes(x.respaldo);
      if (!calculoOk) return { calculoOk, apoya: null };
      return { calculoOk, apoya: seSigueCon(ev, resp) === ev.afirmacion_ia.ia_sostiene ? "bien" : "error" };
    }
    case "mediana": {
      const { mediana, siguiente } = medianaDe(ev.datos);
      const calculoOk = x.mediana.igual(mediana) && x.siguiente.igual(siguiente);
      return { calculoOk, apoya: calculoOk ? (mediana === Number(ev.mediana_ia) ? "bien" : "error") : null };
    }
    default:
      throw new Error(`esquema de evidencia desconocido: ${ev.tipo}`);
  }
}

// ---------------------------------------------------------------------------
// Un intento: veredicto, prueba y lo que se le dice al alumno (sin valores calculados)
// ---------------------------------------------------------------------------

export const PUNTOS_CERTEZA = { 1: [1, 0], 2: [2, -2], 3: [3, -6] };   // Gardner-Medwin: [acierta, falla]
export const NOMBRE_CERTEZA = { 1: "poco seguro", 2: "medio seguro", 3: "muy seguro" };

/** Puntos del primer intento. En el nivel 1 no dependen de la confianza. */
export function puntos(nivel, confianza, acierto) {
  if (nivel === 1) return acierto ? 1 : 0;
  const [gana, pierde] = PUNTOS_CERTEZA[confianza];
  return acierto ? gana : pierde;
}

const MENSAJES = {
  acierto_error: "Encontraste el error y lo probaste.",
  acierto_bien: "Está bien, y lo comprobaste. Vale lo mismo que encontrar un error.",
  otra_linea: "Tu veredicto todavía no es el correcto.",
  acepto_error: "Tu veredicto todavía no es el correcto.",
  falsa_alarma: "Tu veredicto todavía no es el correcto.",
  prueba_no_cuadra: "Tu prueba todavía no sostiene tu veredicto: revísala o cambia de veredicto.",
  contradice: "Tu prueba está bien hecha, pero apunta al veredicto contrario del que elegiste. Léela otra vez.",
};

/**
 * Evalúa un intento: { veredicto: "bien"|"error", linea, prueba }.
 * Si la prueba está incompleta, devuelve { completo: false } y el intento no cuenta.
 * Con `contexto` ({ nivel, banco }) la pista de una falsa alarma o de otra línea es neutral (ver siguientePaso).
 */
export function evaluarIntento(caso, intento, contexto = {}) {
  const p = comprobarPrueba(caso, intento.veredicto, intento.prueba);
  if (!p.completa) return { completo: false, faltan: p.faltan };
  const veredictoCorrecto = caso.tiene_error
    ? intento.veredicto === "error" && intento.linea === caso.linea_error
    : intento.veredicto === "bien";
  const pruebaValida = p.calculoOk && p.apoya === intento.veredicto;
  const acierto = veredictoCorrecto && pruebaValida;
  let forma = null;
  if (!acierto) {
    if (caso.tiene_error) {
      if (intento.veredicto === "bien") forma = "acepto_error";
      else if (intento.linea !== caso.linea_error) forma = "otra_linea";
      else forma = "prueba_no_cuadra";
    } else {
      forma = intento.veredicto === "error" ? "falsa_alarma" : "prueba_no_cuadra";
    }
  }
  // Si la cuenta del alumno es correcta y contradice su propio veredicto, se le dice: es su
  // propia evidencia la que no leyó. No trae valores calculados.
  const contradice = p.calculoOk && p.apoya !== null && p.apoya !== intento.veredicto;
  let mensaje = acierto ? MENSAJES[caso.tiene_error ? "acierto_error" : "acierto_bien"] : MENSAJES[forma];
  if (!acierto && contradice) mensaje = MENSAJES.contradice;
  const pista = siguientePaso(caso, forma, contexto);
  // El veredicto va en el intento: el registro dice qué dijo el alumno en cada intento, y su explicación
  // se etiqueta con el veredicto que defendía (auditoría de Carbon, 26-nov).
  const linea = intento.veredicto === "error" ? intento.linea ?? null : null;
  return { completo: true, veredicto: intento.veredicto, linea, veredictoCorrecto, pruebaValida, acierto, forma, mensaje, pista };
}

/**
 * «Da una pista, no la respuesta»: el paso siguiente para un alumno que falló, según cómo falló
 * (aceptó un error, marcó otra línea, su prueba no cuadró o dio una falsa alarma). Devuelve una
 * jugada de verificación del banco; el verificador de Python rechaza cualquier pista que traiga
 * un número de línea, la respuesta correcta o su valor.
 *
 * Desde el nivel 2, quien marcó error en una línea y falló recibe la misma pista neutral, sea que el
 * error estuviera en otra línea o que no hubiera error: el mensaje ya es el mismo en los dos casos, y
 * una pista distinta delataba que la respuesta estaba bien (auditoría de Neon, 24-nov).
 */
export function siguientePaso(caso, forma, { nivel = 1, banco = null } = {}) {
  if (!forma) return null;
  if (nivel >= 2 && (forma === "otra_linea" || forma === "falsa_alarma")) {
    const j = banco ? banco.jugadas[jugadaDelTipo(banco, caso.tipo)] : null;
    return `${j ? `${j.nombre}: ${j.como} ` : ""}Revisa cada línea con esa jugada, una por una. Si todas se sostienen, la respuesta puede estar bien; si una falla, la primera que falla es la que cuenta.`;
  }
  return caso.pistas[forma] ?? caso.pistas.falsa_alarma ?? null;
}

/**
 * «Pide el razonamiento»: lo que se le pide al alumno para sostener su veredicto. Ningún veredicto
 * cuenta sin una prueba que el código comprueba (`comprobarPrueba`). En el nivel 1 el alumno elige,
 * además, por qué falla la IA en un menú; desde el nivel 2 lo explica en una línea, que es
 * retroalimentación y nunca cambia los puntos ni el nivel.
 */
export function pedirRazonamiento(caso, veredicto, nivel) {
  const forma = formulario(caso, veredicto);
  const lectura = esLectura(caso);
  return {
    ...forma,
    razones: nivel === 1 && veredicto === "error" ? caso.razones : [],
    explicacionLibre: nivel >= 2,
    // En lectura, la explicación es un argumento escrito: obligatorio en el nivel 3, con un mínimo de
    // largo y sin copiar de la pantalla. Nunca suma ni resta puntos.
    preguntaLibre: lectura
      ? (veredicto === "bien" ? "con tus palabras, por qué el texto sí sostiene lo que dice la IA" : "con tus palabras, por qué esa línea no se sostiene con el texto")
      : (veredicto === "bien" ? "¿qué comprobaste?" : "¿por qué falla la IA?"),
    tituloLibre: lectura ? "Tu argumento" : "En una línea",
    obligatorioLibre: lectura && nivel >= 3,
    minimoLibre: lectura ? AJUSTES.MIN_ARGUMENTO : 0,
    maxExplicacion: AJUSTES.MAX_EXPLICACION,
  };
}

/**
 * Revisa el argumento escrito antes de aceptar el intento: devuelve null si está bien, o el aviso.
 * Un aviso no gasta el intento.
 */
export function revisarArgumento(caso, veredicto, nivel, texto) {
  const pide = pedirRazonamiento(caso, veredicto, nivel);
  const t = String(texto ?? "").trim();
  if (!pide.explicacionLibre) return null;
  if (!t) return pide.obligatorioLibre ? "En este nivel escribes tu argumento antes de revisar tu prueba." : null;
  if (pide.minimoLibre && t.length < pide.minimoLibre) return `Escribe al menos ${pide.minimoLibre} caracteres: una idea completa.`;
  // La anticopia es para el argumento de lectura; la línea opcional de matemáticas no se bloquea.
  if (esLectura(caso) && esCopiadoDePantalla(t, caso)) return "Puedes citar el texto, pero agrega con tus palabras por qué eso decide la respuesta.";
  return null;
}

/** Pista que se puede pedir antes de intentar: la jugada del tipo, igual para errores y controles. */
export function pistaDeJugada(banco, tipo) {
  const jugada = jugadaDelTipo(banco, tipo);
  const j = banco.jugadas[jugada];
  return { jugada, nombre: j.nombre, texto: j.como };
}

export function jugadaDelTipo(banco, tipo) {
  const caso = banco.casos.find((c) => c.tipo === tipo && c.tiene_error);
  return caso?.jugada ?? null;
}

/** Aviso de calibración: enuncia un hecho general, no una causa que la app no puede saber. */
export function avisoCalibracion(caso, confianza, forma, acierto) {
  if (confianza === 3 && forma === "acepto_error") {
    return "Confianza alta y aceptaste un error: las respuestas largas, ordenadas y seguras convencen aunque estén mal.";
  }
  if (confianza === 3 && forma === "falsa_alarma") {
    return "Confianza alta y marcaste error en una respuesta correcta: desconfiar también pide una prueba.";
  }
  if (confianza === 3 && forma === "otra_linea") {
    return "Confianza alta en una línea que no era: cuando el error se arrastra, el primer paso que falla es el que cuenta.";
  }
  if (confianza === 1 && acierto) {
    return "Acertaste con poca seguridad y con una prueba válida: cuando tienes la prueba, puedes confiar más.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Reparación y revelado
// ---------------------------------------------------------------------------

function unidadDe(respuesta) {
  const palabras = respuesta.trim().split(/\s+/);
  return palabras.length > 1 ? palabras.slice(1).join(" ") : "";
}

/** Reparación de un caso con error: elegir la línea corregida y, en los tipos numéricos, el resultado. */
export function reparacion(caso, rng = Math.random) {
  if (!caso.tiene_error) return null;
  const k = caso.linea_error;
  // En lectura, la línea corregida se arma con dos piezas de tres opciones cada una: una que viene
  // del texto, una que repite el error y una que se pasa al extremo contrario. Ninguna es la línea
  // marcada en rojo, así que no se resuelve descartando lo que se ve arriba.
  if (caso.reparacion_piezas) {
    const piezas = caso.reparacion_piezas.huecos.map((h) => {
      const opciones = h.opciones.map((o) => ({ ...o }));
      for (let i = opciones.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [opciones[i], opciones[j]] = [opciones[j], opciones[i]];
      }
      return { etiqueta: h.etiqueta, opciones };
    });
    return { linea: k, piezas, opciones: [], final: null };
  }
  const opciones = [
    { texto: caso.linea_corregida, correcta: true },
    { texto: caso.lineas[k - 1], correcta: false },
  ];
  if (rng() < 0.5) opciones.reverse();
  const ev = caso.evidencia;
  let final = null;
  if (ev.tipo === "sustitucion") final = { tipo: "numero", etiqueta: "Entonces x =" };
  if (ev.tipo === "valor_de_prueba") final = { tipo: "desigualdad", etiqueta: "Entonces x" };
  if (ev.tipo === "recalculo_o_extremo") final = { tipo: "numero", etiqueta: "Precio final: $" };
  if (ev.tipo === "direccion") {
    final = caso.respuesta_correcta.startsWith("$")
      ? { tipo: "numero", etiqueta: "Precio correcto: $" }
      : { tipo: "numero", etiqueta: `Tardan (${unidadDe(caso.respuesta_correcta)})` };
  }
  if (ev.tipo === "mediana") final = { tipo: "numero", etiqueta: `La mediana es (${unidadDe(caso.respuesta_correcta)})` };
  return { linea: k, opciones, final };
}

/** Valor correcto del resultado final, desde los parámetros. */
export function valorFinalCorrecto(caso) {
  const ev = caso.evidencia;
  if (ev.tipo === "sustitucion") {
    const { a, b, e, d } = ev.ecuacion;
    return new Q(a - d, b).menos(e);
  }
  if (ev.tipo === "valor_de_prueba") return solucionDesigualdad(ev.desigualdad);
  if (ev.tipo === "recalculo_o_extremo") return Q.de(ev.precio_final_correcto);
  if (ev.tipo === "direccion") return correctoProporcion(caso.verificacion);
  if (ev.tipo === "mediana") return new Q(medianaDe(ev.datos).mediana);
  return null;
}

export function comprobarReparacion(caso, eleccion, final) {
  if (caso.reparacion_piezas) {
    if (!Array.isArray(eleccion) || eleccion.length !== 2 || eleccion.some((x) => typeof x !== "string")) return { completa: false };
    return { completa: true, lineaOk: eleccion.join(" ") === caso.linea_corregida, finalOk: null };
  }
  const rep = reparacion(caso, () => 0);
  const lineaOk = eleccion === caso.linea_corregida;
  if (!rep.final) return { completa: true, lineaOk, finalOk: null };
  const correcto = valorFinalCorrecto(caso);
  if (rep.final.tipo === "desigualdad") {
    const limite = leerNumero(final?.limite);
    if (!final?.op || !limite) return { completa: false };
    return { completa: true, lineaOk, finalOk: final.op === correcto.op && limite.igual(correcto.limite) };
  }
  const valor = leerNumero(final);
  if (!valor) return { completa: false };
  return { completa: true, lineaOk, finalOk: valor.igual(correcto) };
}

/** La comprobación hecha, en texto, para mostrarla al revelar (nunca antes). */
export function comprobacion(caso) {
  const ev = caso.evidencia;
  const v = caso.verificacion;
  switch (ev.tipo) {
    case "sustitucion": {
      const { a, b, e, d } = ev.ecuacion;
      const x = Q.de(ev.x_ia);
      const par = x.mas(e);
      const izq = new Q(a).menos(par.por(b));
      return `Con x = ${num(x)}: ${a} ${MENOS} ${b}(${num(x)} ${masMenos(e)}) = ${a} ${MENOS} ${b} × ${entreParentesis(par)} = ${num(izq)}. `
        + (izq.igual(d) ? `Da ${num(d)}: se cumple.` : `Debía dar ${num(d)}: no se cumple.`);
    }
    case "valor_de_prueba": {
      const d = ev.desigualdad;
      const r = ev.respuesta_ia;
      const paso = r.op === ">" || r.op === "≥" ? 1 : -1;
      const dentro = Q.de(r.limite).mas(paso);
      const fuera = Q.de(r.limite).menos(paso);
      const fila = (xx) => {
        const izq = xx.por(d.coef).mas(d.b);
        const si = compara(izq, d.op, d.c);
        return `con x = ${num(xx)}, ${num(d.coef)} × ${entreParentesis(xx)} ${masMenos(d.b)} = ${num(izq)}, y «${num(izq)} ${d.op} ${num(d.c)}» es ${si ? "cierto" : "falso"}`;
      };
      return `x = ${num(dentro)} cumple la respuesta de la IA y x = ${num(fuera)} no. En la original: ${fila(dentro)}; ${fila(fuera)}.`;
    }
    case "recalculo_o_extremo": {
      let precio = Q.de(ev.precio);
      const pasos = ev.cambios.map((c) => {
        const factor = new Q(100 + c, 100);
        const nuevo = precio.por(factor);
        const texto = `${dinero(precio)} × ${num(factor)} = ${dinero(nuevo)}`;
        precio = nuevo;
        return texto;
      });
      const con100 = new Q(100).por(factorPorcentajes(ev.cambios));
      return `Paso a paso, sobre el precio que va quedando: ${pasos.join("; ")}. Con $100 al principio quedarían ${dinero(con100)}.`;
    }
    case "direccion": {
      const correcto = correctoProporcion(v);
      const cuenta = v.relacion_real === "inversa"
        ? `${v.w} × ${v.t} = ${v.w * v.t}, y ${v.w * v.t} ÷ ${v.w2} = ${num(correcto)}`
        : `${v.C} ÷ ${v.n1} = ${num(new Q(v.C, v.n1))} cada uno, y ${num(new Q(v.C, v.n1))} × ${v.n2} = ${num(correcto)}`;
      const ia = Q.de(v.final_ia);
      const vaBien = ev.debe_ser === "menor" ? ia.cmp(ev.referencia) < 0 : ia.cmp(ev.referencia) > 0;
      return `La respuesta tiene que ser ${ev.debe_ser} que ${ev.referencia}, y la de la IA, ${num(ia)}, ${vaBien ? "lo es" : "no lo es"}. La cuenta: ${cuenta}.`;
    }
    case "simplificacion": {
      const [n, d] = ev.fraccion;
      if (ev.metodo_ia === "tachar_digito") {
        const c = contraejemploTachar(ev.digito);
        return `El método falla con otras fracciones: en ${c.n}/${c.d}, tachar el ${c.digito} deja ${c.r[0]}/${c.r[1]}, pero ${c.n}/${c.d} = ${num(new Q(c.n, c.d))}. Que dé bien con ${n}/${d} es casualidad.`;
      }
      const k = ev.divisor;
      return `${k} divide a ${n} y a ${d}: ${n} ÷ ${k} = ${n / k} y ${d} ÷ ${k} = ${d / k}. Dividir arriba y abajo entre el mismo número no cambia el valor, y ${n / k}/${d / k} ya no se simplifica.`;
    }
    case "condicional": {
      const c = primerContraejemplo(ev);
      if (c !== null) {
        const quien = ev.dominio === "numeros" ? String(c) : NOMBRE_FIGURA[c];
        const dato = PREDICADO[ev.dato.pred][ev.dato.neg ? 1 : 0];
        const concl = PREDICADO[ev.conclusion_ia.pred][ev.conclusion_ia.neg ? 0 : 1];
        return `Contraejemplo: ${quien} ${dato} y ${concl}. Así que la conclusión no se puede asegurar.`;
      }
      const forma = formaLogica(ev);
      const a = PREDICADO[ev.regla.si][0];
      const b = PREDICADO[ev.regla.entonces][0];
      return forma === "modus_ponens"
        ? `El dato dice que se cumple lo primero de la regla (${a}), y la regla dice que entonces se cumple lo segundo (${b}).`
        : `El dato dice que no se cumple lo segundo (${b}). Si se cumpliera lo primero (${a}), por la regla se cumpliría lo segundo; así que lo primero tampoco se cumple.`;
    }
    case "modelo_minimo":
      return ev.conclusion_ia === "ninguno"
        ? `Ejemplo con ${ev.universo}: dos cumplen y uno no. La frase con «todos» es falsa, y aun así no es cierto que ninguno cumpla.`
        : "Si la frase con «todos» es falsa, hay al menos uno que no cumple: es justo lo que concluye la IA.";
    case "recalculo": {
      const af = ev.afirmacion;
      const izq = evaluar(af.izq);
      const der = evaluar(af.der);
      if (af.op === "=") {
        return `La cuenta: ${textoExpr(af.izq)} = ${num(izq)}. ${izq.igual(der) ? "El alumno tenía razón." : `No da ${textoExpr(af.der)}.`}`;
      }
      const decimales = Math.max(...[af.izq, af.der].map((s) => (String(s).split(".")[1] || "").length));
      const igualados = [af.izq, af.der].map((s) => {
        const [e, f = ""] = String(s).split(".");
        return `${e}.${f.padEnd(decimales, "0")}`;
      });
      const [mayor, menor] = izq.cmp(der) > 0 ? [af.izq, af.der] : [af.der, af.izq];
      return `Con las mismas cifras decimales: ${af.izq} = ${igualados[0]} y ${af.der} = ${igualados[1]}. Así que ${mayor} > ${menor}.`;
    }
    case "alcance_texto": {
      const modelo = v.modelo_texto;
      const h = modelo.hechos.find((x) => x.tipo !== "excepcion");
      const exc = modelo.hechos.find((x) => x.tipo === "excepcion");
      let s;
      if (h.tipo === "proporcion") {
        const lectura = h.parte === h.total ? "son todos" : h.parte === 0 ? "no es ninguno"
          : 2 * h.parte > h.total ? "es la mayoría, pero no todos" : "son algunos, pero no la mayoría";
        s = `La oración ${letra(h.oracion)} dice «${h.cita_literal}»: ${h.parte} de ${h.total}. La mitad de ${h.total} es ${num(new Q(h.total, 2))}, así que ${lectura}.`;
      } else if (exc) {
        s = `La oración ${letra(h.oracion)} dice «${h.cita_literal}», pero la oración ${letra(exc.oracion)} agrega «${exc.cita_literal}». Con esa excepción ya no son todos.`;
      } else {
        s = `La oración ${letra(h.oracion)} dice «${h.cita_literal}», y ninguna otra oración pone una excepción.`;
      }
      const af = ev.afirmacion_ia;
      const sigue = textoSostiene(caso);
      return `${s} El texto ${sigue ? "sí" : "no"} permite asegurar «${NOMBRE_ALCANCE[af.afirma_sobre]}», y la IA dijo que ${af.ia_sostiene ? "sí" : "no"}.`;
    }
    case "atribucion_texto": {
      const modelo = v.modelo_texto;
      const resp = respaldoTexto(modelo);
      const a = modelo.afirmaciones_texto.find((x) => x.fuente === "hecho_texto") ?? modelo.afirmaciones_texto[0];
      const evA = modelo.evaluacion_autor;
      if (resp === "hecho_texto") {
        return `La oración ${letra(a.oracion)} dice «${a.cita_literal}»: es un dato que el texto da como hecho, no la opinión de alguien.`;
      }
      let s = `La oración ${letra(a.oracion)} dice «${a.cita_literal}»: la idea es de alguien que el texto cita.`;
      if (resp === "autor_a_favor") s += ` En la oración ${letra(evA.oraciones[0])}: «${evA.cita_literal}». Quien escribe la apoya.`;
      else if (resp === "autor_en_contra") s += ` En la oración ${letra(evA.oraciones[0])}: «${evA.cita_literal}». Quien escribe la cuestiona.`;
      else if (modelo.soporte) s += ` La oración ${letra(modelo.soporte.oracion)} aclara que «${modelo.soporte.cita_literal}»: no es un hecho comprobado.`;
      else if (evA) s += ` En la oración ${letra(evA.oraciones[0])}: «${evA.cita_literal}». Lo informa, pero no dice si lo apoya.`;
      return s;
    }
    case "mediana": {
      const { ordenados, m, mediana } = medianaDe(ev.datos);
      const ia = Number(ev.mediana_ia);
      return `Ordenados de menor a mayor: ${ordenados.map((d) => num(d)).join(", ")}. Con ${ordenados.length} datos, el de en medio es el ${ORDINAL_MEDIANA[ordenados.length] ?? `número ${m + 1}`}: ${num(mediana)}. `
        + (ia === mediana ? "La IA llegó a lo mismo." : `La IA dio ${num(ia)}: tomó el de en medio sin ordenar.`);
    }
    default:
      return "";
  }
}

function contraejemploTachar(preferido) {
  for (const digitos of [[preferido], [..."123456789"]]) {
    for (let n = 10; n < 100; n++) {
      for (let d = n + 1; d < 100; d++) {
        for (const dig of digitos) {
          const r = tacharDigito(n, d, dig);
          if (r && !new Q(r[0], r[1]).igual(new Q(n, d))) return { n, d, digito: dig, r };
        }
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sesión: selector de casos, nivel por tipo, repaso y resumen
// ---------------------------------------------------------------------------

export const AJUSTES = {
  CASOS_POR_SESION: 4,
  PREVALENCIA: 0.5,              // probabilidad de que un caso de nivel 2 o 3 tenga error
  ACIERTOS_PARA_SUBIR: 2,         // hipótesis que prueba el piloto, sin umbral respaldado por evidencia
  FALLOS_PARA_BAJAR: 2,
  TIPOS_EN_APRENDIZAJE: 2,        // tipos en el nivel 1 a la vez
  HORAS_PARA_REPASO: 20,
  NIVEL_MAX: 3,
  MAX_EXPLICACION: 240,
  MIN_ARGUMENTO: 25,
};

/**
 * Código corto y opaco de un caso, para enlaces y para proyectar: el id termina en -e o -c y
 * delataba la verdad en la barra de direcciones o en un QR (auditoría de Neon, 24-nov). FNV-1a.
 */
export function codigoCaso(id) {
  let h = 0x811c9dc5;
  for (const ch of String(id)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, "0").slice(-7);
}

/** Lee una lista de ids o de códigos y devuelve los ids que existen en el banco. */
export function idsDelEnlace(banco, lista) {
  const porCodigo = new Map(banco.casos.map((c) => [codigoCaso(c.id), c.id]));
  return lista.map((x) => (banco.casos.some((c) => c.id === x) ? x : porCodigo.get(x) ?? null)).filter(Boolean);
}

/** Orden en que se presentan los tipos nuevos. */
export const CURRICULO = [
  "signo_distribuir",
  "porcentajes_sucesivos",
  "proporcion_inversa",
  "desigualdad_negativo",
  "complacencia",
  "afirmar_consecuente",
  "razonamiento_invalido",
  "negar_todos",
  "mediana_sin_ordenar",
];

/** Área de cada tipo, para que un docente de una materia practique solo lo suyo. */
export const AREAS = {
  mate: { nombre: "Matemáticas y lógica" },
  lectura: { nombre: "Lectura" },
};

export function areaDe(tipo) {
  return CURRICULO_LECTURA.includes(tipo) ? "lectura" : "mate";
}

/** Tipos de lectura (español), en el orden en que se presentan. Se juntan con CURRICULO. */
export const CURRICULO_LECTURA = ["alcance_cuantificador", "atribucion_postura"];

/**
 * Orden de los tipos para las áreas elegidas. Con las dos, se intercalan (uno de matemáticas, uno
 * de lectura) para que la primera ronda ya toque las dos materias.
 */
export function curriculo(areas = ["mate", "lectura"]) {
  const mate = areas.includes("mate") ? CURRICULO : [];
  const lectura = areas.includes("lectura") ? CURRICULO_LECTURA : [];
  const orden = [];
  for (let i = 0; i < Math.max(mate.length, lectura.length); i++) {
    if (i < mate.length) orden.push(mate[i]);
    if (i < lectura.length) orden.push(lectura[i]);
  }
  return orden;
}

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function generador(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function perfilNuevo() {
  return { version: 1, tipos: {}, vistos: {}, reloj: 0, jugadas_modeladas: [], repasos: [], sesiones: 0, sesion_abierta: null };
}

const esObjeto = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Un perfil leído del teléfono puede venir de una versión anterior, a medias o corrupto. Se completa
 * contra uno nuevo, campo por campo, y se tiran los repasos de tipos que ya no existen en el banco.
 */
export function normalizarPerfil(perfil, banco = null) {
  const p = perfilNuevo();
  if (!esObjeto(perfil)) return p;
  const tipos = new Set(banco ? banco.casos.map((c) => c.tipo) : []);
  const existe = (t) => !banco || tipos.has(t);
  if (esObjeto(perfil.tipos)) {
    for (const [t, v] of Object.entries(perfil.tipos)) {
      if (existe(t) && esObjeto(v) && [1, 2, 3].includes(v.nivel)) {
        p.tipos[t] = { nivel: v.nivel, racha_aciertos: Number(v.racha_aciertos) || 0, racha_fallos: Number(v.racha_fallos) || 0 };
      }
    }
  }
  if (esObjeto(perfil.vistos)) {
    for (const [id, n] of Object.entries(perfil.vistos)) if (Number.isFinite(n)) p.vistos[id] = n;
  }
  p.reloj = Math.max(Number(perfil.reloj) || 0, ...Object.values(p.vistos), 0);
  if (Array.isArray(perfil.jugadas_modeladas)) p.jugadas_modeladas = perfil.jugadas_modeladas.filter((j) => typeof j === "string");
  if (Array.isArray(perfil.repasos)) {
    p.repasos = perfil.repasos.filter((r) => esObjeto(r) && existe(r.tipo) && Number.isFinite(r.desde));
  }
  p.sesiones = Number.isInteger(perfil.sesiones) && perfil.sesiones >= 0 ? perfil.sesiones : 0;
  if (esObjeto(perfil.sesion_abierta) && Number.isInteger(perfil.sesion_abierta.numero) && Number.isFinite(perfil.sesion_abierta.desde)) {
    p.sesion_abierta = { numero: perfil.sesion_abierta.numero, desde: perfil.sesion_abierta.desde, casos: Number(perfil.sesion_abierta.casos) || 0 };
  }
  return p;
}

/** Una ronda que se dejó a medias (la página se recargó) se retoma con el mismo número de sesión. */
const HORAS_SESION_ABIERTA = 3;

/** ¿El perfil trae una ronda a medias que todavía se retoma? */
export function rondaPorRetomar(perfil, ahora = Date.now()) {
  const abierta = esObjeto(perfil) ? perfil.sesion_abierta : null;
  return Boolean(abierta && Number.isFinite(abierta.desde) && ahora - abierta.desde < HORAS_SESION_ABIERTA * 3600e3
    && (Number(abierta.casos) || 0) < AJUSTES.CASOS_POR_SESION);
}

/**
 * Crea una sesión. Con `demo` se juegan los casos del pitch. Con `cola` (lista de ids) se juegan
 * esos casos en orden, por ejemplo un caso que el docente proyecta. En los dos modos el perfil no
 * cambia. `nivelCola` es el nivel de los casos de la cola; un control nunca va en el nivel 1, porque
 * ahí el error viene avisado. `historial` (los registros guardados del alumno) sirve al retomar una
 * ronda a medias: sus casos ya cerrados vuelven a la sesión, así que el resumen, los argumentos y el
 * «caso N de 4» cuentan la ronda completa y no solo lo que faltaba (auditoría de Carbon, 26-nov).
 */
export function crearSesion(banco, perfil, { semilla = Date.now(), ahora = Date.now(), demo = false, cola = null, nivelCola = 2, areas = null, historial = null } = {}) {
  const p = normalizarPerfil(perfil, banco);
  const fija = demo ? [...banco.demo] : (cola ? cola.filter((id) => banco.casos.some((c) => c.id === id)) : null);
  let retomados = [];
  if (!fija) {
    // Recargar a media ronda no cuenta como otra sesión: si no, tres recargas en cinco minutos
    // llenaban el mínimo de 3 sesiones de «desconfiar de todo» (auditoría de Neon, 24-nov).
    const abierta = p.sesion_abierta;
    if (rondaPorRetomar(p, ahora)) {
      p.sesiones = Math.max(p.sesiones, abierta.numero);
      // Solo los de esta sesión y a lo más los que el perfil dice que se cerraron: si el teléfono no
      // dejó guardar algún registro, la ronda sigue con los que sí hay.
      const deEsta = (Array.isArray(historial) ? historial : []).filter((r) => esObjeto(r) && r.tipo && r.sesion === abierta.numero);
      retomados = abierta.casos > 0 ? deEsta.slice(-abierta.casos) : [];
    } else {
      p.sesiones += 1;
      p.sesion_abierta = { numero: p.sesiones, desde: ahora, casos: 0 };
    }
  }
  const elegidas = (areas ?? Object.keys(AREAS)).filter((a) => AREAS[a]);
  return {
    banco,
    perfil: p,
    rng: generador(semilla),
    ahora,
    demo,
    areas: elegidas.length ? elegidas : Object.keys(AREAS),
    fija: Boolean(fija),
    cola_fija: fija,
    nivel_cola: [1, 2, 3].includes(nivelCola) ? nivelCola : 2,
    registros: retomados,
    actual: null,
    total: fija ? fija.length : AJUSTES.CASOS_POR_SESION - (p.sesion_abierta?.casos ?? 0) + retomados.length,
  };
}

/**
 * La clave con que se guarda un alumno en el teléfono. «05» y «5» son el mismo número de lista: antes
 * abrían dos perfiles distintos (auditoría de Carbon, 26-nov). Sin grupo o sin número, se guarda en
 * SIN-GRUPO y lista 0.
 */
export function claveDeAlumno(grupo, lista) {
  const g = String(grupo ?? "").trim().toUpperCase().replace(/:/g, "-") || "SIN-GRUPO";
  let l = String(lista ?? "").trim().replace(/:/g, "-");
  if (/^\d+$/.test(l)) l = l.replace(/^0+(?=\d)/, "");
  return `aithena:perfil:${g}:${l || "0"}`;
}

/**
 * Un caso que quedó abierto cuando se recargó la página, ya con su primer intento evaluado, se cierra
 * con ese intento: los puntos, el nivel y el repaso salen solo del primer intento, así que recargar
 * después de fallar ya no borra el fallo ni deja ver otra vez el mismo caso como nuevo (auditoría de
 * Carbon, 26-nov). `perfil` es el que se guardó en ese primer intento; `pendiente` es lo que guardó la
 * app. Devuelve { perfil, registro } o null si lo guardado no corresponde a ese perfil.
 */
export function cerrarPendiente(banco, perfil, pendiente) {
  if (!esObjeto(pendiente) || !esObjeto(pendiente.intento) || pendiente.intento.completo !== true) return null;
  const caso = banco.casos.find((c) => c.id === pendiente.id);
  const p = normalizarPerfil(perfil, banco);
  const abierta = p.sesion_abierta;
  if (!caso || reservado(caso) || ![1, 2, 3].includes(pendiente.nivel) || ![1, 2, 3].includes(pendiente.confianza)) return null;
  // Si el perfil ya no está en la sesión ni en el caso en que se guardó lo pendiente, ese caso ya se cerró.
  if (!abierta || abierta.numero !== pendiente.sesion || abierta.casos !== pendiente.casos_antes || p.sesiones !== pendiente.sesion) return null;
  if (!p.tipos[caso.tipo]) p.tipos[caso.tipo] = { nivel: pendiente.nivel, racha_aciertos: 0, racha_fallos: 0 };
  if (!p.vistos[caso.id]) marcarVisto(p, caso.id);
  const sesion = {
    banco, perfil: p, fija: false, ahora: Number.isFinite(pendiente.ahora) ? pendiente.ahora : Date.now(), registros: [],
    actual: { caso, nivel: pendiente.nivel, motivo: pendiente.motivo, repetido: Boolean(pendiente.repetido) },
  };
  const registro = cerrarCaso(sesion, {
    confianza: pendiente.confianza,
    intentos: [pendiente.intento],
    pistaPedida: Boolean(pendiente.pistaPedida),
    razonCorrecta: pendiente.razonCorrecta ?? null,
    explicacion: String(pendiente.explicacion ?? ""),
    primeraLectura: pendiente.primeraLectura ?? null,
  });
  registro.cerrado_al_recargar = true;
  return { perfil: sesion.perfil, registro };
}

function nivelDe(perfil, tipo) {
  return perfil.tipos[tipo]?.nivel ?? 1;
}

function marcarVisto(perfil, id) {
  perfil.reloj += 1;
  perfil.vistos[id] = perfil.reloj;
}

/** Casos que no se juegan en una ronda normal: los de la demo y los ejemplos resueltos dedicados. */
function reservado(c) {
  return String(c.id).includes("-demo-") || String(c.id).includes("-ej-");
}

function disponibles(banco, perfil, tipo, conError, nivel) {
  return banco.casos.filter((c) => c.tipo === tipo && c.tiene_error === conError && c.niveles.includes(nivel) && !reservado(c));
}

function elegirTipo(sesion) {
  const { perfil, registros, banco } = sesion;
  const usados = new Set(registros.map((r) => r.tipo));
  const ultimo = registros[registros.length - 1];
  const penultimo = registros[registros.length - 2];
  // Después de un fallo viene otro caso del mismo tipo, una sola vez. Con dos fallos seguidos en un
  // tipo, la ronda cambia de tema: antes quien fallaba el primero pasaba los cuatro casos en lo mismo
  // (auditoría de Carbon, 26-nov).
  const dosFallos = Boolean(ultimo && !ultimo.acierto && penultimo && !penultimo.acierto && penultimo.tipo === ultimo.tipo);
  if (ultimo && !ultimo.acierto && !dosFallos) return { tipo: ultimo.tipo, motivo: "otra_vez" };
  const evitar = dosFallos ? ultimo.tipo : null;
  const tiposDelBanco = curriculo(sesion.areas ?? Object.keys(AREAS)).filter((t) => banco.casos.some((c) => c.tipo === t));
  // Un repaso de falsa alarma vuelve como control, y el nivel 1 no tiene controles: si el tipo bajó
  // al nivel 1, ese repaso espera a que vuelva a subir en vez de voltearse a caso con error.
  const repaso = perfil.repasos.find((r) => sesion.ahora - r.desde >= AJUSTES.HORAS_PARA_REPASO * 3600e3
    && tiposDelBanco.includes(r.tipo) && r.tipo !== evitar && !registros.some((x) => x.repaso && x.tipo === r.tipo)
    && (r.con_error !== false || nivelDe(perfil, r.tipo) >= 2));
  if (repaso) return { tipo: repaso.tipo, motivo: "repaso", conError: repaso.con_error !== false };
  const iniciados = tiposDelBanco.filter((t) => perfil.tipos[t]);
  const aprendiendo = iniciados.filter((t) => nivelDe(perfil, t) === 1);
  const ultimaVez = (t) => Math.max(0, ...banco.casos.filter((c) => c.tipo === t).map((c) => perfil.vistos[c.id] ?? 0));
  const rotar = (lista) => [...lista].sort((a, b) => ((a === evitar) - (b === evitar)) || (usados.has(a) - usados.has(b))
    || (nivelDe(perfil, a) - nivelDe(perfil, b)) || (ultimaVez(a) - ultimaVez(b)))[0];
  // Después de un caso del nivel 1 resuelto, si ya hay un tipo en el nivel 2 o más, toca uno de esos:
  // sin esto, quien acierta todo pasaba sus primeras tres rondas solo con errores avisados y no veía
  // una respuesta correcta hasta la cuarta (medido el 24-nov en el navegador).
  const dominados = iniciados.filter((t) => nivelDe(perfil, t) >= 2);
  if (ultimo && ultimo.nivel === 1 && dominados.length) return { tipo: rotar(dominados), motivo: "alternar" };
  const nuevo = tiposDelBanco.find((t) => !perfil.tipos[t]);
  if (nuevo && aprendiendo.length < AJUSTES.TIPOS_EN_APRENDIZAJE) return { tipo: nuevo, motivo: "nuevo" };
  return { tipo: rotar(iniciados.length ? iniciados : tiposDelBanco), motivo: "rotacion" };
}

/**
 * Siguiente caso de la sesión, o null si terminó. La verdad (con o sin error) se sortea antes de
 * elegir el caso y nunca se voltea porque se acabaron los casos: si no queda uno sin ver, se cambia
 * de tipo o se repite el que se vio hace más tiempo.
 */
export function siguienteCaso(sesion) {
  if (sesion.registros.length >= sesion.total) return null;
  const { banco, perfil, rng } = sesion;
  const previos = [];
  let caso;
  let nivel;
  let motivo;
  let verdadSorteada;
  let repetido = false;
  if (sesion.fija) {
    caso = banco.casos.find((c) => c.id === sesion.cola_fija[sesion.registros.length]);
    nivel = caso.tiene_error ? sesion.nivel_cola : Math.max(2, sesion.nivel_cola);
    motivo = sesion.demo ? "demo" : "cola";
    verdadSorteada = caso.tiene_error;
  } else {
    const eleccion = elegirTipo(sesion);
    const tipo = eleccion.tipo;
    motivo = eleccion.motivo;
    nivel = nivelDe(perfil, tipo);
    // El repaso vuelve con la misma verdad del caso fallado: una falsa alarma vuelve como control,
    // para no premiar marcar error. En el nivel 1 no hay controles.
    if (nivel === 1) verdadSorteada = true;
    else if (motivo === "repaso") verdadSorteada = eleccion.conError;
    else verdadSorteada = rng() < AJUSTES.PREVALENCIA;
    // Si se acabaron los casos de esa verdad en ese tipo, se repite dentro del tipo. Cambiar de tipo
    // cargaría a otro tipo con esa verdad y la proporción por tema se volvería una pista.
    let lista = disponibles(banco, perfil, tipo, verdadSorteada, nivel).filter((c) => !perfil.vistos[c.id]);
    if (!lista.length) {
      lista = [...disponibles(banco, perfil, tipo, verdadSorteada, nivel)]
        .sort((a, b) => (perfil.vistos[a.id] ?? 0) - (perfil.vistos[b.id] ?? 0)).slice(0, 1);
      repetido = true;
    }
    // Un banco sin casos de esa verdad y ese nivel (el verificador lo impide) termina la ronda limpia
    // en lugar de tronar.
    if (!lista.length) return null;
    caso = lista[Math.floor(rng() * lista.length)];
    if (!perfil.tipos[tipo]) {
      perfil.tipos[tipo] = { nivel: 1, racha_aciertos: 0, racha_fallos: 0 };
      // Si el tipo trae un ejemplo resuelto dedicado («-ej-»), se usa ese y no se gasta un control que
      // hace falta en los niveles 2 y 3 (lectura en frío de Neon, 24-nov).
      const ejemplo = banco.casos.find((c) => c.tipo === tipo && String(c.id).includes("-ej-") && !perfil.vistos[c.id])
        ?? banco.casos.find((c) => c.tipo === tipo && !c.tiene_error && !perfil.vistos[c.id] && !reservado(c));
      if (ejemplo) {
        previos.push({ clase: "ejemplo_resuelto", caso: ejemplo });
        marcarVisto(perfil, ejemplo.id);
      }
    }
  }
  const jugada = jugadaDelTipo(banco, caso.tipo);
  // En un enlace directo (proyector) el caso se abre de una vez: mostrar antes la jugada le diría al
  // salón qué tipo de trampa viene.
  const enlaceDirecto = sesion.fija && !sesion.demo;
  if (!enlaceDirecto && jugada && banco.jugadas[jugada] && !perfil.jugadas_modeladas.includes(jugada)) {
    previos.push({ clase: "jugada", jugada, ...banco.jugadas[jugada] });
    perfil.jugadas_modeladas.push(jugada);
  }
  marcarVisto(perfil, caso.id);
  // El repaso no se borra al sacar el caso sino al cerrarlo (cerrarCaso): si la página se recargaba
  // antes de cerrar, el repaso se perdía (auditoría de Carbon, 26-nov).
  sesion.actual = { caso, nivel, motivo, verdadSorteada, repetido, previos };
  return {
    caso,
    nivel,
    previos,
    repaso: motivo === "repaso",
    repetido,
    verdadSorteada,
    numero: sesion.registros.length + 1,
    total: sesion.total,
    modo: {
      conAviso: nivel === 1,
      botonBien: nivel >= 2,
      pistaAntes: nivel <= 2,          // en el nivel 3, la pista llega solo después del primer intento
      puntosConCerteza: nivel >= 2,
      prevalencia: nivel >= 2 ? "En este nivel, más o menos la mitad de las respuestas están bien." : null,
    },
  };
}

/**
 * Cierra el caso actual con sus intentos (cada uno ya evaluado con evaluarIntento).
 * Actualiza el nivel del tipo, el repaso y devuelve el registro.
 */
export function cerrarCaso(sesion, { confianza, intentos, pistaPedida = false, razonCorrecta = null, explicacion = "", reparacion: rep = null, primeraLectura = null }) {
  const { caso, nivel, motivo, repetido } = sesion.actual;
  const primero = intentos[0];
  const final = intentos[intentos.length - 1];
  const acierto = primero.acierto;
  const corregido = !acierto && intentos.some((i) => i.acierto);
  const lectura = esLectura(caso) && (primeraLectura === "si" || primeraLectura === "no") ? primeraLectura : null;
  const registro = {
    id: caso.id,
    tipo: caso.tipo,
    area: areaDe(caso.tipo),
    nivel,
    primera_lectura: lectura,
    primera_lectura_acertada: lectura ? (lectura === "si") === textoSostiene(caso) : null,
    tiene_error: caso.tiene_error,
    confianza,
    acierto,
    corregido_con_pista: corregido,
    pista_pedida: pistaPedida,
    forma: primero.forma,
    // Lo que dijo el alumno en el primer intento y en el último; la explicación guardada es la del último.
    veredicto_inicial: primero.veredicto ?? null,
    veredicto_final: final.veredicto ?? null,
    linea_final: final.veredicto === "error" ? final.linea ?? null : null,
    linea_correcta: caso.tiene_error ? primero.veredictoCorrecto : null,
    prueba_valida: primero.pruebaValida,
    razon_correcta: razonCorrecta,
    explicacion: String(explicacion).slice(0, AJUSTES.MAX_EXPLICACION),
    reparacion: rep,
    puntos: puntos(nivel, confianza, acierto),
    repaso: motivo === "repaso",
    repetido,
    sesion: sesion.fija ? null : sesion.perfil.sesiones,
    cambio_nivel: 0,
  };
  if (!sesion.fija) {
    const t = sesion.perfil.tipos[caso.tipo];
    if (acierto && !pistaPedida) {
      t.racha_aciertos += 1;
      t.racha_fallos = 0;
      if (t.racha_aciertos >= AJUSTES.ACIERTOS_PARA_SUBIR && t.nivel < AJUSTES.NIVEL_MAX) {
        t.nivel += 1;
        t.racha_aciertos = 0;
        registro.cambio_nivel = 1;
      }
    } else if (acierto) {
      t.racha_aciertos = 0;
      t.racha_fallos = 0;
    } else {
      t.racha_aciertos = 0;
      t.racha_fallos += 1;
      if (t.racha_fallos >= AJUSTES.FALLOS_PARA_BAJAR && t.nivel > 1) {
        t.nivel -= 1;
        t.racha_fallos = 0;
        registro.cambio_nivel = -1;
      }
    }
    // Un fallo de juicio con «muy seguro» se repasa en otra sesión. Un repaso fallado vuelve a programarse
    // con cualquier confianza; uno resuelto, o fallado solo porque la prueba no cuadró, se da por hecho.
    const falloDeJuicio = !acierto && primero.forma !== "prueba_no_cuadra";
    if (falloDeJuicio && (confianza === 3 || motivo === "repaso")) {
      sesion.perfil.repasos = sesion.perfil.repasos.filter((r) => r.tipo !== caso.tipo);
      sesion.perfil.repasos.push({ tipo: caso.tipo, con_error: caso.tiene_error, desde: sesion.ahora });
    } else if (motivo === "repaso") {
      sesion.perfil.repasos = sesion.perfil.repasos.filter((r) => r.tipo !== caso.tipo);
    }
    const abierta = sesion.perfil.sesion_abierta;
    if (abierta) {
      abierta.casos += 1;
      if (abierta.casos >= AJUSTES.CASOS_POR_SESION) sesion.perfil.sesion_abierta = null;
    }
  }
  sesion.registros.push(registro);
  sesion.actual = null;
  return registro;
}

/**
 * El veredicto que defendía la explicación guardada en un registro: el del último intento, porque la
 * explicación que se guarda es la del último. Los registros de antes del 27-nov no lo traían; ahí se
 * deduce el del primer intento por su forma de fallar. Antes, un control fallado porque la prueba no
 * cuadró se copiaba como «dijo que tenía un error» (auditoría de Carbon, 26-nov).
 */
export function veredictoDeRegistro(r) {
  if (!r) return null;
  if (r.veredicto_final === "bien" || r.veredicto_final === "error") return r.veredicto_final;
  if (r.tiene_error) return r.forma === "acepto_error" ? "bien" : "error";
  return r.forma === "falsa_alarma" ? "error" : "bien";
}

/** Resumen de la sesión para el alumno. */
export function resumen(registros, banco) {
  const porConfianza = {};
  for (const c of [1, 2, 3]) {
    const r = registros.filter((x) => x.confianza === c);
    porConfianza[c] = { dijo: r.length, acerto: r.filter((x) => x.acierto).length };
  }
  const fallosPorTipo = {};
  for (const r of registros) {
    if (!r.acierto && r.tiene_error) fallosPorTipo[r.tipo] = (fallosPorTipo[r.tipo] ?? 0) + 1;
  }
  const peor = Object.entries(fallosPorTipo).sort((a, b) => b[1] - a[1])[0];
  let trampa = null;
  if (peor) {
    const registro = registros.find((r) => r.tipo === peor[0] && !r.acierto && r.tiene_error);
    const caso = banco.casos.find((c) => c.id === registro.id);
    const jugada = jugadaDelTipo(banco, peor[0]);
    if (caso && jugada) trampa = { tipo: peor[0], veces: peor[1], regla: caso.regla, jugada, nombre_jugada: banco.jugadas[jugada].nombre };
  }
  const frases = [];
  for (const c of [3, 2, 1]) {
    const { dijo, acerto } = porConfianza[c];
    if (dijo) frases.push(`Cuando dijiste «${NOMBRE_CERTEZA[c]}», acertaste ${acerto} de ${dijo}.`);
  }
  return {
    casos: registros.length,
    aciertos: registros.filter((r) => r.acierto).length,
    corregidos_con_pista: registros.filter((r) => r.corregido_con_pista).length,
    puntos: registros.reduce((s, r) => s + r.puntos, 0),
    errores_encontrados: registros.filter((r) => r.tiene_error && r.acierto).length,
    controles_confirmados: registros.filter((r) => !r.tiene_error && r.acierto).length,
    errores_aceptados: registros.filter((r) => r.forma === "acepto_error").length,
    falsas_alarmas: registros.filter((r) => r.forma === "falsa_alarma").length,
    otra_linea: registros.filter((r) => r.forma === "otra_linea").length,
    prueba_no_cuadra: registros.filter((r) => r.forma === "prueba_no_cuadra").length,
    por_confianza: porConfianza,
    frases_confianza: frases,
    trampa,
    subio: registros.filter((r) => r.cambio_nivel > 0).map((r) => r.tipo),
    bajo: registros.filter((r) => r.cambio_nivel < 0).map((r) => r.tipo),
  };
}

// ---------------------------------------------------------------------------
// Tus patrones: lo que el alumno hace al revisar, calculado con su historial
// ---------------------------------------------------------------------------
//
// El sesgo se nombra después de la conducta, con los números del alumno, pegado a una regla y a una
// jugada (Morewedge et al. 2015). Nada sale de autoevaluaciones. Antes del mínimo de oportunidades
// no se nombra nada: con pocos casos, uno o dos tropiezos son ruido. Un patrón aparece solo si
// ocurrió al menos `vecesMin` veces y en al menos `proporcionMin` de las oportunidades.

export const PATRONES = [
  {
    id: "automatizacion",
    nombre: "Sesgo de automatización: creerle a quien suena seguro",
    regla: "Que una respuesta esté ordenada y suene segura no prueba que esté bien.",
    oportunidad: (r) => r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "acepto_error",
    minimo: 4,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["respuesta con error en los niveles 2 o 3", "respuestas con error en los niveles 2 o 3"],
    hecho: (v, n) => `Aceptaste ${v} de ${n} respuestas con error que la IA te dio con toda seguridad.`,
  },
  {
    id: "desconfianza",
    nombre: "Desconfiar de todo",
    regla: "Desconfiar también pide una prueba: si no encuentras dónde falla, la respuesta puede estar bien.",
    oportunidad: (r) => !r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "falsa_alarma",
    minimo: 6,
    sesionesMin: 3,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["respuesta correcta", "respuestas correctas"],
    hecho: (v, n) => `Marcaste error en ${v} de ${n} respuestas que estaban bien.`,
  },
  {
    id: "sobreconfianza",
    nombre: "Sobreconfianza",
    regla: "«Muy seguro» es para cuando ya tienes la prueba hecha. Con la tabla de puntos del nivel 2, solo conviene si aciertas más de 8 de cada 10 veces.",
    oportunidad: (r) => r.confianza === 3,
    ocurre: (r) => !r.acierto,
    minimo: 5,
    vecesMin: 2,
    proporcionMin: 0.2 + 1e-9,          // acertar menos de 80 %
    unidad: ["vez que digas «muy seguro»", "veces que digas «muy seguro»"],
    hecho: (v, n) => `Dijiste «muy seguro» ${n} veces y acertaste ${n - v}.`,
    jugadaFija: { nombre: "Haz la jugada antes de apostar", como: "Primero comprueba; después decide qué tan seguro estás." },
  },
  {
    id: "metodo_por_resultado",
    nombre: "Juzgar el método por el resultado",
    regla: "Que el resultado salga bien no prueba que el método sea válido.",
    oportunidad: (r) => r.tipo === "razonamiento_invalido" && r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "acepto_error",
    minimo: 2,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["caso de método inválido", "casos de método inválido"],
    hecho: (v, n) => `Aceptaste ${v} de ${n} métodos inválidos porque el resultado salía bien.`,
  },
  {
    id: "dos_de_acuerdo",
    nombre: "Creer que si dos coinciden, tienen razón",
    regla: "Si la IA le da la razón a alguien, haz tú la cuenta: también se equivocan juntos.",
    oportunidad: (r) => r.tipo === "complacencia" && r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "acepto_error",
    minimo: 2,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["caso en que la IA le da la razón a un alumno equivocado", "casos en que la IA le da la razón a un alumno equivocado"],
    hecho: (v, n) => `En ${v} de ${n} casos aceptaste que la IA le diera la razón a un alumno que estaba equivocado.`,
  },
  {
    id: "lectura_por_encima",
    nombre: "Leer por encima",
    regla: "Una respuesta que resume bien el texto puede estirar lo que dice o cambiar de dueño una idea: vuelve a la oración exacta antes de creerle.",
    oportunidad: (r) => areaDe(r.tipo) === "lectura" && r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "acepto_error",
    minimo: 3,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["lectura con error en los niveles 2 o 3", "lecturas con error en los niveles 2 o 3"],
    hecho: (v, n) => `En ${v} de ${n} lecturas aceptaste que la IA cambiara el alcance o el dueño de una idea del texto.`,
  },
  {
    id: "ceder_lectura",
    nombre: "Cambiar tu lectura cuando la IA dice otra cosa",
    regla: "Si tu primera lectura contradice a la IA, no cedas por su tono seguro: vuelve a la oración exacta antes de cambiar.",
    oportunidad: (r) => r.primera_lectura_acertada === true && r.tiene_error && r.nivel >= 2,
    ocurre: (r) => r.forma === "acepto_error",
    minimo: 3,
    vecesMin: 2,
    proporcionMin: 1 / 3,
    unidad: ["vez que leas bien antes de ver a una IA equivocada", "veces que leas bien antes de ver a una IA equivocada"],
    hecho: (v, n) => `En ${v} de ${n} lecturas habías leído bien antes de ver a la IA, y aun así le creíste su error.`,
  },
];

function jugadaMasFallada(regs, banco) {
  const cuenta = {};
  for (const r of regs) cuenta[r.tipo] = (cuenta[r.tipo] ?? 0) + 1;
  const tipo = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!tipo || !banco.casos.some((c) => c.tipo === tipo)) return null;
  const jugada = jugadaDelTipo(banco, tipo);
  return { id: jugada, nombre: banco.jugadas[jugada].nombre, como: banco.jugadas[jugada].como };
}

/**
 * Patrones del alumno a partir de su historial (registros de cerrarCaso, de varias sesiones).
 * Cada patrón sale con estado "aparece", "no_aparece" o "datos_insuficientes", y nunca se nombra
 * por debajo del mínimo de oportunidades.
 */
export function patrones(historial, banco) {
  const regs = (historial ?? []).filter((r) => r && r.tipo && r.sesion !== null);
  return PATRONES.map((p) => {
    const oportunidades = regs.filter(p.oportunidad);
    const casos = oportunidades.filter(p.ocurre);
    const sesiones = new Set(oportunidades.map((r) => r.sesion ?? "sin_numero")).size;
    const faltanCasos = Math.max(0, p.minimo - oportunidades.length);
    const faltanSesiones = p.sesionesMin ? Math.max(0, p.sesionesMin - sesiones) : 0;
    const base = { id: p.id, nombre: p.nombre, veces: casos.length, de: oportunidades.length };
    if (faltanCasos || faltanSesiones) {
      const partes = [];
      if (faltanCasos) partes.push(`${faltanCasos} ${p.unidad[faltanCasos === 1 ? 0 : 1]}`);
      if (faltanSesiones) partes.push(`${faltanSesiones} ${faltanSesiones === 1 ? "sesión más" : "sesiones más"}`);
      return { ...base, estado: "datos_insuficientes", falta: partes.join(" y ") };
    }
    const aparece = casos.length >= p.vecesMin && casos.length / oportunidades.length >= p.proporcionMin;
    if (!aparece) return { ...base, estado: "no_aparece" };
    return {
      ...base,
      estado: "aparece",
      hecho: p.hecho(casos.length, oportunidades.length),
      regla: p.regla,
      jugada: p.jugadaFija ?? jugadaMasFallada(casos, banco),
    };
  });
}

// ---------------------------------------------------------------------------
// Diagnóstico: el nivel real de cada alumno y el mapa del grupo, para el docente
// ---------------------------------------------------------------------------
//
// Todo sale de conductas registradas (veredicto, prueba, confianza), nunca de autorreportes. Un
// alumno no se clasifica con menos de MIN_CASOS_DIAGNOSTICO casos, y «desconfiado» pide lo mismo que
// el patrón de «tus patrones»: 6 respuestas correctas repartidas en 3 sesiones (Neon, 21-nov).

export const MIN_CASOS_DIAGNOSTICO = 4;

export const CUADRANTES = {
  enganado: { nombre: "Engañados con seguridad", que: "Aceptan o no prueban errores, y dicen estar seguros. Prioridad." },
  duda: { nombre: "Con duda consciente", que: "Fallan y lo saben. Listos para una explicación directa." },
  desconfiado: { nombre: "Desconfiados", que: "Marcan error en respuestas correctas. Necesitan aprender a sostener lo correcto." },
  auditor: { nombre: "Auditores", que: "Detectan, prueban y corrigen. Pueden apoyar a compañeros." },
  datos_insuficientes: { nombre: "Todavía sin datos", que: `Menos de ${MIN_CASOS_DIAGNOSTICO} casos resueltos.` },
};

/**
 * «Diagnostica el nivel real»: lo que el historial de un alumno dice de él. Devuelve su cuadrante,
 * su nivel por tipo, los puntos ciegos (tipos donde dejó pasar o no pudo probar el error dos veces
 * o más), su detección (aciertos en errores menos falsas alarmas, solo con datos del nivel 2), su
 * calibración y la brecha entre ubicar el error y probarlo.
 */
export function diagnosticar(historial, banco, perfil = null) {
  const regs = (historial ?? []).filter((r) => r && r.tipo && r.sesion !== null);
  const aciertos = regs.filter((r) => r.acierto).length;
  const tasa = regs.length ? aciertos / regs.length : null;
  const confianzaMedia = regs.length ? regs.reduce((s, r) => s + (r.confianza ?? 2), 0) / regs.length : null;
  const n2 = regs.filter((r) => r.nivel >= 2);
  const errores2 = n2.filter((r) => r.tiene_error);
  const controles2 = n2.filter((r) => !r.tiene_error);
  const aceptados = errores2.filter((r) => r.forma === "acepto_error").length;
  const falsas = controles2.filter((r) => r.forma === "falsa_alarma").length;
  // Detección: errores encontrados y probados menos falsas alarmas. Antes contaba como detectado todo
  // error que no se aceptó, y quien fallaba por otra línea salía con 1.00 (lectura en frío de Neon).
  const deteccion = errores2.length >= 2 && controles2.length >= 2
    ? errores2.filter((r) => r.acierto).length / errores2.length - falsas / controles2.length : null;
  const muy = regs.filter((r) => r.confianza === 3);
  const ubico = regs.filter((r) => r.tiene_error && r.linea_correcta);
  const conf = (lista) => (lista.length ? lista.reduce((s, r) => s + r.confianza, 0) / lista.length : null);
  const enAciertos = conf(regs.filter((r) => r.acierto));
  const enFallos = conf(regs.filter((r) => !r.acierto));
  const porTipo = {};
  for (const r of regs) {
    if (!porTipo[r.tipo]) porTipo[r.tipo] = { tipo: r.tipo, area: areaDe(r.tipo), casos: 0, aciertos: 0, fallos_en_error: 0, falsas_alarmas: 0 };
    const t = porTipo[r.tipo];
    t.casos += 1;
    if (r.acierto) t.aciertos += 1;
    else if (r.tiene_error) t.fallos_en_error += 1;
    else if (r.forma === "falsa_alarma") t.falsas_alarmas += 1;
  }
  for (const t of Object.values(porTipo)) t.nivel = perfil?.tipos?.[t.tipo]?.nivel ?? null;
  const puntosCiegos = Object.values(porTipo).filter((t) => t.fallos_en_error >= 2)
    .sort((a, b) => b.fallos_en_error - a.fallos_en_error)
    .map((t) => ({ tipo: t.tipo, veces: t.fallos_en_error, tema: banco.casos.find((c) => c.tipo === t.tipo)?.tema ?? t.tipo }));
  const desconfianza = patrones(regs, banco).find((p) => p.id === "desconfianza");
  let cuadrante;
  if (regs.length < MIN_CASOS_DIAGNOSTICO) cuadrante = "datos_insuficientes";
  else if (desconfianza?.estado === "aparece") cuadrante = "desconfiado";
  else if (tasa >= 0.7) cuadrante = "auditor";
  else if (confianzaMedia >= 2.3) cuadrante = "enganado";
  else cuadrante = "duda";
  return {
    casos: regs.length,
    aciertos,
    tasa,
    cuadrante,
    deteccion,
    errores_aceptados: aceptados,
    falsas_alarmas: falsas,
    controles_nivel2: controles2.length,
    sobreconfianza: muy.length ? muy.filter((r) => !r.acierto).length / muy.length : null,
    discriminacion: enAciertos !== null && enFallos !== null ? enAciertos - enFallos : null,
    ubica_sin_probar: ubico.length ? ubico.filter((r) => !r.prueba_valida).length / ubico.length : null,
    confianza_media: confianzaMedia,
    por_tipo: porTipo,
    puntos_ciegos: puntosCiegos,
  };
}

/**
 * El mapa del grupo: cuántos alumnos hay en cada cuadrante y las trampas que más pasaron, cada una
 * con el caso que más se falló, para proyectarlo al día siguiente. `alumnos` es una lista de
 * { nombre, historial, perfil }.
 */
export function diagnosticarGrupo(alumnos, banco) {
  const fichas = alumnos.map((a) => ({ ...a, diagnostico: diagnosticar(a.historial, banco, a.perfil) }));
  const cuadrantes = Object.fromEntries(Object.keys(CUADRANTES).map((k) => [k, []]));
  for (const f of fichas) cuadrantes[f.diagnostico.cuadrante].push(f.nombre);
  const porTipo = {};
  for (const f of fichas) {
    const regs = (f.historial ?? []).filter((r) => r && r.tipo && r.sesion !== null);
    for (const r of regs.filter((x) => x.tiene_error)) {
      if (!porTipo[r.tipo]) porTipo[r.tipo] = { tipo: r.tipo, alumnos_vieron: new Set(), alumnos_fallaron: new Set(), fallos_por_caso: {} };
      const t = porTipo[r.tipo];
      t.alumnos_vieron.add(f.nombre);
      if (!r.acierto) {
        t.alumnos_fallaron.add(f.nombre);
        t.fallos_por_caso[r.id] = (t.fallos_por_caso[r.id] ?? 0) + 1;
      }
    }
  }
  const trampas = Object.values(porTipo)
    .filter((t) => t.alumnos_fallaron.size)
    .map((t) => {
      const [casoId] = Object.entries(t.fallos_por_caso).sort((a, b) => b[1] - a[1])[0];
      const caso = banco.casos.find((c) => c.id === casoId);
      return {
        tipo: t.tipo,
        tema: caso?.tema ?? t.tipo,
        area: areaDe(t.tipo),
        regla: caso?.regla ?? "",
        fallaron: t.alumnos_fallaron.size,
        vieron: t.alumnos_vieron.size,
        caso: casoId,
      };
    })
    .sort((a, b) => b.fallaron / b.vieron - a.fallaron / a.vieron || b.fallaron - a.fallaron);
  return { alumnos: fichas.length, fichas, cuadrantes, trampas };
}

/**
 * Historiales sintéticos para mostrar el tablero sin datos reales, y se dice así en pantalla.
 * Cada alumno juega sesiones con el selector real; su conducta sale de tres rasgos sorteados
 * (habilidad, credulidad, desconfianza). No hay pruebas escritas: el intento ya viene evaluado.
 */
export function grupoSimulado(banco, { alumnos = 44, sesiones = 10, semilla = 2026, ahora = Date.UTC(2026, 10, 25) } = {}) {
  const lista = [];
  for (let a = 0; a < alumnos; a++) {
    const rng = generador(semilla * 1000 + a);
    const habilidad = 0.35 + 0.55 * rng();
    const credulidad = rng();
    const desconfianza = rng() < 0.2 ? 0.5 : 0.05;   // uno de cada cinco marca error por sistema
    const seguridad = rng();
    let perfil = perfilNuevo();
    const historial = [];
    let t = ahora - sesiones * 24 * 3600e3;
    for (let s = 0; s < sesiones; s++) {
      const sesion = crearSesion(banco, perfil, { semilla: semilla + a * 97 + s, ahora: t });
      for (let paso = siguienteCaso(sesion); paso; paso = siguienteCaso(sesion)) {
        const c = paso.caso;
        let forma = null;
        if (!c.tiene_error && rng() < desconfianza) forma = "falsa_alarma";
        else if (rng() >= habilidad) {
          if (!c.tiene_error) forma = "prueba_no_cuadra";
          else if (paso.nivel >= 2 && rng() < credulidad) forma = "acepto_error";
          else forma = rng() < 0.5 ? "otra_linea" : "prueba_no_cuadra";
        }
        const acierto = forma === null;
        const confianza = rng() < seguridad ? 3 : rng() < 0.5 ? 2 : 1;
        const intento = { completo: true, acierto, forma, veredictoCorrecto: acierto || forma === "prueba_no_cuadra", pruebaValida: acierto };
        historial.push(cerrarCaso(sesion, { confianza, intentos: [intento] }));
      }
      perfil = sesion.perfil;
      t += 24 * 3600e3;
    }
    lista.push({ nombre: `Lista ${a + 1}`, historial, perfil, simulado: true });
  }
  return lista;
}
