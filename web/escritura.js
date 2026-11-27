// escritura.js: el lector sin conexión. Analiza el texto del alumno en el teléfono y devuelve preguntas
// de lector, nunca una versión corregida. Diseño: research_notes/final_2026-11-26/02 (secciones 3.1 a 3.7).
//
// Reglas que no se rompen:
// - Nada aquí escribe, completa ni parafrasea una oración del alumno.
// - Las métricas son tendencias para el alumno y el docente, no una calificación: ninguna está validada
//   con adolescentes mexicanos (nota 02, H33). La lista de frases genéricas es una hipótesis local (H21).
// - Como mucho dos señales por ronda, en el orden fijo de la rúbrica: propósito, evidencia, coherencia,
//   precisión, voz propia, convenciones (nota 02, 3.2).

export const DIMENSIONES = [
  { id: "proposito", nombre: "Claridad del propósito", logrado: "El lector entiende en la primera lectura qué afirmas o explicas." },
  { id: "evidencia", nombre: "Evidencia y razonamiento", logrado: "Cada afirmación tiene una razón o un dato; en un argumento, también lo que diría quien no está de acuerdo." },
  { id: "coherencia", nombre: "Coherencia", logrado: "Las ideas van en orden y los conectores dicen cómo se relacionan." },
  { id: "precision", nombre: "Precisión", logrado: "Palabras exactas, cifras y términos correctos en vez de «cosas» o «mucho»." },
  { id: "voz", nombre: "Voz propia", logrado: "Hay al menos un detalle que solo tú podías escribir, y una postura." },
  { id: "convenciones", nombre: "Convenciones", logrado: "Ortografía y puntuación que no estorban la lectura." },
];

/** Los seis niveles de la escalera de escritura (nota 02, 3.1). */
export const NIVELES = [
  { n: 1, nombre: "Oración precisa", producto: "1 a 3 oraciones", palabras: [8, 70], estrategia: "Junta las ideas en una oración y cambia cada palabra general por una exacta.", meta: "Una cifra o un nombre propio." },
  { n: 2, nombre: "Párrafo", producto: "5 a 8 oraciones", palabras: [50, 160], estrategia: "Una oración que diga de qué trata, dos detalles que se puedan comprobar y un cierre que no sea moraleja.", meta: "Dos datos que tú observaste." },
  { n: 3, nombre: "Explicación", producto: "80 a 150 palabras", palabras: [80, 170], estrategia: "Qué hice, por qué funciona y dónde fallaría.", meta: "Un ejemplo con números tuyos." },
  { n: 4, nombre: "Argumento", producto: "150 a 300 palabras", palabras: [150, 320], estrategia: "Postura, razón, evidencia, lo que diría quien no está de acuerdo, y tu respuesta.", meta: "El contraargumento que diría un vecino." },
  { n: 5, nombre: "Síntesis de fuentes", producto: "200 a 400 palabras", palabras: [200, 420], estrategia: "Resume cada fuente y luego compáralas.", meta: "Dos datos de fuentes distintas." },
  { n: 6, nombre: "Texto integrador", producto: "400 a 700 palabras", palabras: [400, 720], estrategia: "Un problema real que pide leer, calcular y argumentar.", meta: "Tus cuentas dentro del argumento." },
];

// Frases que podrían ir en cualquier texto. Lista local y editable: dispara una pregunta, nunca una sanción.
export const FRASES_GENERICAS = [
  "es importante destacar", "es importante mencionar", "es importante señalar", "es importante resaltar",
  "cabe destacar", "cabe mencionar", "cabe señalar", "cabe resaltar", "en conclusión", "en resumen",
  "en definitiva", "a modo de conclusión", "hoy en día", "en la actualidad", "en el mundo actual",
  "en la sociedad actual", "juega un papel fundamental", "juega un papel crucial", "juega un papel importante",
  "desempeña un papel", "es fundamental", "es crucial", "es esencial", "resulta fundamental",
  "de suma importancia", "sin lugar a dudas", "sin duda alguna", "en el marco de", "a lo largo de la historia",
  "un sinfín de", "una amplia gama de", "una gran variedad de", "en este sentido", "es por ello que",
  "dicho lo anterior", "en el ámbito de", "de manera significativa", "de forma integral", "nos invita a reflexionar",
  "en última instancia", "fomentar", "potenciar", "clave para el éxito",
];

export const PALABRAS_VAGAS = ["cosas", "cosa", "algo", "mucho", "mucha", "muchos", "muchas", "bastante", "bastantes",
  "etc", "etcétera", "varios", "varias", "y así", "mucha gente", "las personas"];

const CONECTORES = {
  causa: ["porque", "ya que", "puesto que", "debido a", "dado que", "pues"],
  consecuencia: ["por eso", "por lo tanto", "así que", "entonces", "en consecuencia", "de modo que", "por lo que", "por ello"],
  contraste: ["aunque", "sin embargo", "pero", "a pesar de", "si bien", "no obstante", "en cambio", "mientras que"],
  condicion: ["si", "siempre que", "solo si", "sólo si", "a menos que", "en caso de que"],
  ejemplo: ["por ejemplo", "es decir", "como en"],
  adicion: ["además", "también", "asimismo"],
};
const SUBORDINANTES = ["porque", "aunque", "cuando", "si", "para que", "donde", "mientras", "ya que", "puesto que"];

const UNIDADES = /(m³|m3|metros? cúbicos?|hect[aá]reas?|\bha\b|pesos|\$|%|por ciento|kg|kilos?|litros?|\bkm\b|kil[oó]metros?|d[ií]as?|horas?|minutos?|pares|bancos|toneladas?|metros?)/gi;

const normal = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const palabrasDe = (s) => normal(s).replace(/[^a-z0-9ñ\s]/g, " ").split(/\s+/).filter(Boolean);

// «no» ya no está aquí: «Conviene votar que no.» y «No.» terminan oración (auditoría de Carbon R-04). El «No.»
// de número («calle No. 5») se reconoce aparte, por la cifra que sigue.
const ABREVIATURAS = /(^|\s)(sr|sra|srta|dr|dra|lic|ing|prof|profa|mtro|mtra|núm|num|etc|p\.\s?ej|aprox|av|col|cp|tel|pág|vol|ud|uds)\.$/i;

/**
 * Oraciones del texto. No corta en decimales («0.45»), en «3.° A», en abreviaturas («Sr.», «etc.», «p. ej.»),
 * en «No. 5» ni después de una viñeta «1.». Sí corta aunque el alumno siga en minúscula (auditoría de Carbon
 * F-18) o empiece la oración siguiente con una cifra o con «$» (auditoría de Carbon R-04).
 */
export function oraciones(texto) {
  const t = String(texto ?? "").replace(/\s+/g, " ").trim();
  const partes = [];
  let ini = 0;
  for (const m of t.matchAll(/[.!?…]+\s+(?=[¿¡«"(]?[A-Za-zÁÉÍÓÚÑáéíóúñ0-9$])/g)) {
    const fin = m.index + m[0].trimEnd().length;
    const previo = t.slice(ini, fin);
    const sigue = t.slice(m.index + m[0].length);
    if (ABREVIATURAS.test(previo)) continue;
    if (/(^|\s)p\.$/i.test(previo) && /^ej\./i.test(sigue)) continue;      // la «p.» de «p. ej.»
    if (/\sNo\.$/.test(previo) && /^\d/.test(sigue)) continue;            // «la calle No. 5»
    if (/^\d{1,2}\.$/.test(previo.trim())) continue;                       // una viñeta «1.» sola
    partes.push(previo);
    ini = m.index + m[0].length;
  }
  partes.push(t.slice(ini));
  return partes.map((o) => o.trim()).filter((o) => palabrasDe(o).length > 0);
}

/**
 * Números que escribió el alumno, ya normalizados: «540,000», «$5,310», «32.1 %», «9/28». Un espacio normal
 * separa números («540 000» da 540 y 0); para comparar con cifras conocidas, candidatosDe sí los une.
 */
export function numerosDe(texto) {
  const s = String(texto ?? "").replace(/[−–—]/g, "-").replace(/\$/g, "");
  const out = [];
  // Miles con coma («540,000») o con espacio fino; un espacio normal separa números («día 20 300»).
  const re = /-?\d{1,3}(?:[,  ]\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?(?:\/\d+)?/g;
  for (const m of s.matchAll(re)) {
    let t = m[0].trim();
    if (/^-?\d+\/\d+$/.test(t)) {
      const [a, b] = t.split("/").map(Number);
      if (b) out.push(a / b);
      continue;
    }
    if (/[,  ]\d{3}/.test(t)) t = t.replace(/[,  ]/g, "");
    const v = Number(t);
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

/**
 * Los números del alumno más otras lecturas posibles, solo para compararlos con cifras conocidas (auditoría
 * de Carbon R-02): «540 000» con espacio normal también como 540000 (así separan miles los libros de la SEP)
 * y «24/41» también como 24 y 41. Una lectura de más («el día 20 300 pares» también da 20300) solo cuenta si
 * coincide con una cifra verificada.
 */
export function candidatosDe(texto) {
  const s = String(texto ?? "").replace(/[−–—]/g, "-").replace(/\$/g, "");
  const extra = [];
  for (const m of s.matchAll(/(?<![\d.,])-?\d{1,3}(?: \d{3})+(?!\d)/g)) extra.push(Number(m[0].replace(/ /g, "")));
  for (const m of s.matchAll(/(?<![\d.,])(-?\d+)\/(\d+)(?!\d)/g)) extra.push(Number(m[1]), Number(m[2]));
  return [...numerosDe(texto), ...extra];
}

function contiene(textoNormal, frase) {
  const f = normal(frase);
  const re = new RegExp(`(^|[^a-z0-9ñ])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9ñ]|$)`, "g");
  return [...textoNormal.matchAll(re)].length;
}

/** ¿Copió de la pantalla? Rachas de 4 palabras iguales a las fuentes; solo avisa. */
export function proporcionCopiada(texto, fuentes = []) {
  const mias = palabrasDe(texto);
  if (mias.length < 4) return 0;
  const cuatro = new Set();
  for (const f of fuentes.map(palabrasDe)) for (let i = 0; i + 4 <= f.length; i++) cuatro.add(f.slice(i, i + 4).join(" "));
  const cub = new Array(mias.length).fill(false);
  for (let i = 0; i + 4 <= mias.length; i++) if (cuatro.has(mias.slice(i, i + 4).join(" "))) for (let j = i; j < i + 4; j++) cub[j] = true;
  return cub.filter(Boolean).length / mias.length;
}

/**
 * Análisis del texto. `numerosClave`: [{ valor, nombre, tolerancia?, equivalentes? }] que el texto debería
 * usar (los que el alumno calculó); `equivalentes` son otras formas que cuentan igual, como el porcentaje
 * que resume dos conteos. `fuentes`: lo que está en pantalla, para la copia.
 */
export function analizar(texto, { numerosClave = [], fuentes = [] } = {}) {
  const t = String(texto ?? "");
  const tn = ` ${normal(t)} `;
  // «sí» con tilde afirma; solo «si» sin tilde es condición. Se cuenta sobre el texto con sus tildes, porque
  // normal() las quita (auditoría de Carbon N-07).
  const conTildes = ` ${t.normalize("NFC").toLowerCase()} `;
  const cuenta = (c) => (c === "si" ? (conTildes.match(/(?<![\p{L}\p{N}])si(?![\p{L}\p{N}])/gu) ?? []).length : contiene(tn, c));
  const ors = oraciones(t);
  const palabras = palabrasDe(t);
  const largos = ors.map((o) => palabrasDe(o).length);
  const conectores = {};
  for (const [cat, lista] of Object.entries(CONECTORES)) conectores[cat] = lista.reduce((n, c) => n + cuenta(c), 0);
  const subordinantes = SUBORDINANTES.reduce((n, c) => n + cuenta(c), 0);
  const genericas = FRASES_GENERICAS.filter((f) => contiene(tn, f) > 0);
  const vagas = PALABRAS_VAGAS.filter((f) => contiene(tn, f) > 0);
  const numeros = numerosDe(t);
  const candidatos = candidatosDe(t);
  const usados = [];
  const faltan = [];
  for (const k of numerosClave) {
    const formas = [{ valor: k.valor, tolerancia: k.tolerancia }, ...(k.equivalentes ?? [])];
    // Por valor absoluto: «pierde $4,500» usa el −4,500 que calculó (auditoría de Carbon F-08).
    const usado = formas.some((f) => {
      const tol = f.tolerancia ?? Math.max(0.011, Math.abs(f.valor) * 0.011);
      return candidatos.some((x) => Math.abs(Math.abs(x) - Math.abs(f.valor)) <= tol);
    });
    (usado ? usados : faltan).push(k);
  }
  const unidades = (t.match(UNIDADES) ?? []).length;
  const propios = ors.flatMap((o) => o.split(/\s+/).slice(1)).filter((w) => /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}/.test(w)).length;
  const sinComa = ors.filter((o) => palabrasDe(o).length > 35 && !o.includes(",")).map((o) => o);
  const minus = ors.filter((o) => /^[a-záéíóúñ]/.test(o)).length;
  return {
    palabras: palabras.length,
    oraciones: ors.length,
    promedioOracion: ors.length ? palabras.length / ors.length : 0,
    oracionMasLarga: largos.length ? Math.max(...largos) : 0,
    conectores,
    categoriasConectores: Object.values(conectores).filter((n) => n > 0).length,
    subordinantes,
    genericas,
    vagas,
    numeros,
    numerosUsados: usados,
    numerosFaltantes: faltan,
    detalle: numeros.length + unidades + propios,
    oracionesLargasSinComa: sinComa,
    oracionesSinMayuscula: minus,
    copiado: proporcionCopiada(t, fuentes),
  };
}

/**
 * Las preguntas del lector sin conexión: como mucho dos, en el orden de la rúbrica. Cada una cita lo que
 * escribió el alumno (o dice qué falta) y termina en pregunta. Nunca propone cómo debe quedar.
 */
export function preguntasDelLector(texto, analisis, { nivel = 3, pideContraargumento = false } = {}) {
  const a = analisis;
  const out = [];
  const rango = NIVELES[Math.min(Math.max(nivel, 1), 6) - 1].palabras;
  if (a.palabras < Math.min(rango[0], 25)) {
    out.push({ dimension: "proposito", cita: null, pregunta: "Tu lector todavía no sabe qué piensas. ¿Qué quieres que entienda o decida después de leerte?" });
  }
  if (a.copiado >= 0.6) {
    out.push({ dimension: "voz", cita: null, pregunta: "Casi todo viene de la pantalla. ¿Cómo lo dirías tú, con tus palabras, a alguien que no ha leído el texto?" });
  }
  if (a.numerosFaltantes.length) {
    const k = a.numerosFaltantes[0];
    out.push({ dimension: "evidencia", cita: null, pregunta: `Tu lector va a decidir con números, y en tu texto falta uno que calculaste: ${k.nombre}. ¿Dónde lo pondrías?` });
  } else if (a.conectores.causa + a.conectores.consecuencia === 0 && a.oraciones >= 2) {
    out.push({ dimension: "evidencia", cita: null, pregunta: "Dices qué piensas, pero no por qué. ¿Qué dato o razón lo sostiene?" });
  }
  if (pideContraargumento && a.conectores.contraste === 0) {
    out.push({ dimension: "evidencia", cita: null, pregunta: "¿Qué diría alguien que no está de acuerdo contigo, y qué le respondes?" });
  }
  if (a.oraciones >= 4 && a.categoriasConectores <= 1) {
    out.push({ dimension: "coherencia", cita: null, pregunta: "Tus ideas van una tras otra sin decir cómo se relacionan. ¿Cuál es la causa, cuál la consecuencia y cuál el «pero»?" });
  }
  if (a.vagas.length) {
    const v = a.vagas[0];
    const cita = fragmentoCon(texto, v);
    out.push({ dimension: "precision", cita, pregunta: `«${v}» deja a tu lector adivinando. ¿Qué es exactamente, o cuánto?` });
  }
  if (a.genericas.length) {
    const g = a.genericas[0];
    const cita = fragmentoCon(texto, g);
    out.push({ dimension: "voz", cita, pregunta: `«${g}» podría ir en cualquier texto. ¿Qué quieres decir tú, con quién, qué o cuánto?` });
  } else if (a.detalle === 0 && a.palabras >= 30) {
    out.push({ dimension: "voz", cita: null, pregunta: "No hay ni un dato, lugar o nombre que solo tú pudieras poner. ¿Qué viste o calculaste que lo haga tuyo?" });
  }
  if (a.oracionesLargasSinComa.length) {
    const o = a.oracionesLargasSinComa[0];
    out.push({ dimension: "convenciones", cita: o.split(/\s+/).slice(0, 8).join(" ") + "…", pregunta: `Esa oración tiene ${palabrasDe(o).length} palabras sin una pausa. ¿Dónde se puede partir para que se lea de corrido?` });
  }
  const orden = DIMENSIONES.map((d) => d.id);
  return out.sort((x, y) => orden.indexOf(x.dimension) - orden.indexOf(y.dimension)).slice(0, 2);
}

/** El fragmento exacto del alumno que contiene la frase (para citarlo tal cual), o null. */
export function fragmentoCon(texto, frase) {
  const t = String(texto ?? "");
  // Palabra completa: buscar «algo» no debe citar «algodón» (auditoría de Carbon F-27).
  const f = normal(frase).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = normal(t).match(new RegExp(`(^|[^a-z0-9ñ])${f}([^a-z0-9ñ]|$)`));
  if (!m) return null;
  const i = m.index + m[1].length;
  const ini = Math.max(0, t.lastIndexOf(" ", Math.max(0, i - 25)) + 1);
  const finBase = i + frase.length;
  const fin = t.indexOf(" ", Math.min(t.length, finBase + 20));
  return t.slice(ini, fin < 0 ? t.length : fin).trim();
}

/** Cuánto cambió entre el borrador 1 y la revisión: proporción de palabras distintas (Jaccard de bolsas). */
export function cambioEntreBorradores(b1, b2) {
  const cuenta = (s) => palabrasDe(s).reduce((m, w) => m.set(w, (m.get(w) ?? 0) + 1), new Map());
  const a = cuenta(b1);
  const b = cuenta(b2);
  let comun = 0;
  let total = 0;
  for (const w of new Set([...a.keys(), ...b.keys()])) {
    comun += Math.min(a.get(w) ?? 0, b.get(w) ?? 0);
    total += Math.max(a.get(w) ?? 0, b.get(w) ?? 0);
  }
  return total ? 1 - comun / total : 0;
}

/** Correos y teléfonos fuera antes de mandar el texto de un menor (auditoría de Carbon F-17). */
export function quitarDatosPersonales(s) {
  return String(s ?? "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[correo]")
    .replace(/(\+?52[\s-]?)?(\(?\d{2,3}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g, (m) => (m.replace(/\D/g, "").length >= 10 ? "[teléfono]" : m));
}

/**
 * El texto del alumno tal como lo lee Claude: sin correos ni teléfonos y sin «<» ni «>», que podrían cerrar
 * la etiqueta del prompt. El servidor lo manda así y el validador compara las citas contra esto mismo en los
 * dos lados; antes el teléfono comparaba contra el texto crudo y rechazaba una cita de «560,000 › 530,000»
 * que el servidor sí aceptaba (auditoría de Carbon R-08).
 */
export function textoParaLector(s) {
  return quitarDatosPersonales(s).replace(/</g, "‹").replace(/>/g, "›").trim();
}

/**
 * ¿La tarea le dicta al alumno una oración entera? «diciendo/escribe/pon/agrega/añade/di que» seguido de 8 o
 * más palabras; «debería ser/decir/quedar», «deberías poner/decir/escribir»; o, tras dos puntos, una oración
 * de 8 o más palabras que empieza con mayúscula y no es pregunta. «qué» con tilde (pregunta) no cuenta.
 */
export function esDictado(tarea) {
  const t = String(tarea ?? "");
  if (/(^|[^\p{L}])(diciendo|escribe|escribir|pon|poner|agrega|agregar|añade|añadir|di|decir)\s+que\s+(\S+\s+){7,}\S/iu.test(t)) return true;
  if (/(^|[^\p{L}])deber[ií]a\s+(ser|decir|quedar|empezar)([^\p{L}]|$)|(^|[^\p{L}])deber[ií]as\s+(poner|decir|escribir)([^\p{L}]|$)/iu.test(t)) return true;
  for (const m of t.matchAll(/:\s*([A-ZÁÉÍÓÚÑ][^?¿]*)$/gu)) if (palabrasDe(m[1]).length >= 8) return true;
  return false;
}

/**
 * Valida la respuesta del tutor (Claude) antes de mostrarla (nota 02, 3.2). Rechaza (motivo entre paréntesis):
 * - una dimensión que no es de la rúbrica (dimension);
 * - una cita que no es un fragmento exacto del texto del alumno tal como lo leyó Claude (cita_no_literal);
 * - una pregunta que no termina en «?» o una tarea vacía (sin_pregunta, sin_tarea);
 * - en la pregunta, la tarea o el porqué de la fortaleza, una cita entre comillas de 5 o más palabras que el
 *   alumno no escribió, o una frase como «podrías escribir» (reescribe);
 * - una tarea que dicta una oración entera sin comillas (dicta; ver esDictado);
 * - un valor de `datosVerificados` que el alumno no escribió (da_valor). Quien llama pasa solo los valores
 *   protegidos: retos.js datosDelLector ya quitó los que están en el texto del reto (auditoría de Carbon R-05).
 */
export function validarTutor(resp, textoAlumno, { datosVerificados = [] } = {}) {
  if (!resp || typeof resp !== "object") return { ok: false, motivo: "sin_json" };
  const { dimension, cita_del_alumno: cita, pregunta, tarea_de_revision: tarea } = resp;
  const alumno = textoParaLector(textoAlumno);
  if (!DIMENSIONES.some((d) => d.id === dimension)) return { ok: false, motivo: "dimension" };
  if (typeof cita !== "string" || !cita.trim() || !alumno.includes(cita.trim())) return { ok: false, motivo: "cita_no_literal" };
  if (typeof pregunta !== "string" || !/[?]\s*$/.test(pregunta.trim())) return { ok: false, motivo: "sin_pregunta" };
  if (typeof tarea !== "string" || !tarea.trim()) return { ok: false, motivo: "sin_tarea" };
  // Lo que el alumno va a leer: pregunta, tarea y el porqué de la fortaleza (auditoría de Carbon F-16).
  const leido = [pregunta, tarea, resp.fortaleza?.por_que ?? ""].join(" ");
  const delAlumno = ` ${palabrasDe(alumno).join(" ")} `;
  // Una cita de 5 o más palabras que el alumno no escribió es una oración puesta en su boca. Una cita de
  // una o dos palabras («cosas», «mucho») es señalar, y se permite. También entre comillas simples
  // (auditoría de Carbon R-05).
  for (const m of leido.matchAll(/[«"“‘']([^»"”’']+)[»"”’']/g)) {
    const ws = palabrasDe(m[1]);
    if (ws.length >= 5 && !delAlumno.includes(` ${ws.join(" ")} `)) return { ok: false, motivo: "reescribe" };
  }
  if (/podr[ií]as escribir|quedar[ií]a (as[ií]|mejor)|escr[ií]belo as[ií]|tu (p[aá]rrafo|texto) (mejorado|corregido)|versi[oó]n mejorada/i.test(leido)) {
    return { ok: false, motivo: "reescribe" };
  }
  // Una oración dictada sin comillas también es escribir por el alumno. Medido el 27-nov: tres tareas pasaban
  // («Empieza tu texto diciendo que la propuesta no cabe…», «Tu primera oración debería ser: La propuesta…» y
  // «Escribe que no conviene ampliar porque…»). Se mira la tarea, que es donde Claude da una instrucción; una
  // pregunta con una oración dictada no se detecta (límite conocido).
  if (esDictado(tarea)) return { ok: false, motivo: "dicta" };
  // Claude no da el valor correcto de un número que el alumno no escribió. En los dos lados cuentan los miles
  // con espacio y las partes de una fracción (auditoría de Carbon R-02).
  const cerca = (x, y) => Math.abs(x - y) <= Math.max(0.5, x * 0.005);
  const delTexto = candidatosDe(alumno).map(Math.abs);
  for (const x of candidatosDe(leido).map(Math.abs)) {
    const verificado = datosVerificados.some((d) => cerca(x, Math.abs(Number(d.valor))));
    if (verificado && !delTexto.some((y) => cerca(x, y))) return { ok: false, motivo: "da_valor" };
  }
  return { ok: true };
}
