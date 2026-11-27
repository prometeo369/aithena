// retos.js: los retos integradores. Cada uno junta español y matemáticas en un problema de una región de
// México: leer un texto corto, revisar la respuesta de una IA, hacer las cuentas, leer con precisión una
// oración y escribir a un lector concreto. Los números cambian con la semilla, así que cada alumno tiene
// los suyos y una respuesta pegada de un chatbot no sirve. La verdad de cada línea la calcula el código.
//
// Como en el resto de AIthena, la respuesta de la IA a veces está bien y a veces no (más o menos la mitad):
// entrenar a discernir, no a sospechar.

import { generador } from "./motor.js";
import { numerosDe } from "./escritura.js";

const MENOS = "−";
export function miles(n) {
  const neg = n < 0;
  const [ent, dec] = Math.abs(n).toFixed(Number.isInteger(n) ? 0 : 1).split(".");
  const conComas = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? MENOS : ""}${conComas}${dec && dec !== "0" ? `.${dec}` : ""}`;
}
const pesos = (n) => (n < 0 ? `${MENOS}$${miles(-n)}` : `$${miles(n)}`);
const elegir = (rng, lista) => lista[Math.floor(rng() * lista.length)];

export const RETOS = [
  { id: "agua", titulo: "El agua del ejido", region: "Comarca Lagunera, Coahuila y Durango", tema: "Porcentajes, área y lectura de quién dice qué" },
  { id: "zapatos", titulo: "El pedido de zapatos", region: "León, Guanajuato", tema: "Costos, ganancia y el alcance de una cláusula" },
  { id: "marea", titulo: "La marea roja", region: "Guaymas, Sonora", tema: "Frecuencias, probabilidad y una instrucción oficial" },
];

// ---------------------------------------------------------------------------
// 1. El agua del ejido
// ---------------------------------------------------------------------------

function retoAgua(rng) {
  const conError = rng() < 0.5;
  let p;
  for (let intento = 0; intento < 200; intento++) {
    const ha0 = elegir(rng, [30, 40, 50]);
    const c0 = elegir(rng, [10000, 12000, 14000]);
    const ah = elegir(rng, [20, 25, 30]);
    const ha1 = ha0 + elegir(rng, [10, 20, 30]);
    const c1 = (c0 * (100 - ah)) / 100;
    const t0 = ha0 * c0;
    const t1 = ha1 * c1;
    let tope;
    if (conError) {
      if (t1 <= t0) continue;                                  // el error necesita que el total suba
      tope = Math.floor((t0 + t1) / 2 / 10000) * 10000;
      if (!(tope >= t0 && tope < t1)) continue;
    } else {
      tope = Math.ceil((Math.max(t0, t1) * 1.06) / 10000) * 10000;
    }
    p = { ha0, c0, ah, ha1, c1, t0, t1, tope };
    break;
  }
  const { ha0, c0, ah, ha1, c1, t0, t1, tope } = p;
  const maxHa = Math.floor(tope / c1);
  const texto = [
    `En el ciclo pasado, el ejido regó ${ha0} hectáreas de alfalfa por inundación y usó ${miles(c0)} metros cúbicos de agua por hectárea.`,
    `El técnico de la asociación de usuarios informó que el riego por goteo reduce en ${ah} % el agua que necesita cada hectárea.`,
    `En la asamblea, tres productores propusieron aprovechar el goteo para ampliar la siembra de ${ha0} a ${ha1} hectáreas.`,
    `La tesorera recordó que el permiso del pozo topa la extracción en ${miles(tope)} metros cúbicos al año y pidió hacer la cuenta completa antes de votar.`,
  ];
  const lineas = [
    `Con goteo, cada hectárea usa ${ah} % menos que ${miles(c0)} m³: ${miles(c1)} m³ por hectárea.`,
    `El ciclo pasado el ejido usó ${ha0} × ${miles(c0)} = ${miles(t0)} m³, dentro del permiso.`,
    conError
      ? `Como el goteo ahorra ${ah} % del agua, con ${ha1} hectáreas el ejido usará menos agua que el año pasado y no pasará del tope de ${miles(tope)} m³.`
      : `Con goteo, ${ha1} hectáreas usan ${ha1} × ${miles(c1)} = ${miles(t1)} m³, que no pasa del tope de ${miles(tope)} m³.`,
    conError
      ? `Por eso la tesorera recomendó ampliar a ${ha1} hectáreas.`
      : `La tesorera pidió hacer la cuenta antes de votar, y la cuenta muestra que sí se puede ampliar.`,
  ];
  // La verdad de cada línea, calculada.
  const verdad = [
    c1 === c0 * (1 - ah / 100),
    t0 === ha0 * c0 && t0 <= tope,
    conError ? (t1 < t0 && t1 <= tope) : t1 <= tope,
    !conError,                       // la tesorera nunca recomendó ampliar: pidió la cuenta (oración D)
  ];
  return {
    texto, lineas, verdad,
    primera: [["si", "Sí, alcanza"], ["no", "No alcanza"], ["nose", "No sé todavía"]],
    pregunta: `¿Puede el ejido ampliar a ${ha1} hectáreas con goteo sin pasarse del permiso del pozo?`,
    respuesta: t1 <= tope ? "Sí: con goteo cabe en el permiso." : `No: con goteo usaría ${miles(t1)} m³ y el permiso es de ${miles(tope)} m³.`,
    regla: "Un porcentaje de ahorro por hectárea no dice nada del total: el total es hectáreas × agua por hectárea, y si las hectáreas crecen más de lo que baja el agua por hectárea, el total sube.",
    cuentas: [
      { id: "total", pregunta: `¿Cuánta agua usarían ${ha1} hectáreas con goteo?`, unidad: "m³", valor: t1 },
      { id: "maximo", pregunta: "¿Cuántas hectáreas completas se pueden regar con goteo sin pasarse del permiso?", unidad: "hectáreas", valor: maxHa },
    ],
    lectura: {
      pregunta: "Según el texto, ¿qué pidió la tesorera?",
      opciones: [
        { id: "ampliar", texto: `Ampliar la siembra a ${ha1} hectáreas.` },
        { id: "cuenta", texto: "Hacer la cuenta completa antes de votar." },
        { id: "pozo", texto: "Dejar de usar el pozo." },
      ],
      correcta: "cuenta",
      oracion: 4,
    },
    escritura: {
      lector: "la asamblea del ejido",
      // Sirve para votar a favor o en contra: en la mitad de los retos ampliar sí cabe en el permiso, y la
      // consigna anterior («reconoce lo que sí tiene de bueno la propuesta») suponía votar en contra
      // (auditoría de Carbon N-04).
      consigna: "Escribe a la asamblea del ejido, en 4 a 6 oraciones, qué conviene votar y por qué. Usa tus cuentas y contesta lo que diría quien piensa votar distinto.",
      numerosClave: [
        { valor: t1, nombre: `el agua que usarían ${ha1} hectáreas con goteo` },
        { valor: maxHa, nombre: "el máximo de hectáreas que cabe en el permiso" },
      ],
      pideContraargumento: true,
      nivel: 3,
    },
    visual: { tipo: "agua", ha0, c0, ha1, c1, tope },
    casa: `Si un riego nuevo gasta ${ah} % menos agua por hectárea, ¿se puede sembrar más sin gastar más agua en total? Pídeme que te explique por qué depende de cuántas hectáreas, con estos números: ${ha0} hectáreas a ${miles(c0)} m³ cada una, o ${ha1} a ${miles(c1)}.`,
  };
}

// ---------------------------------------------------------------------------
// 2. El pedido de zapatos
// ---------------------------------------------------------------------------

function retoZapatos(rng) {
  const conError = rng() < 0.5;
  let p;
  for (let intento = 0; intento < 400; intento++) {
    const F = elegir(rng, [15000, 18000, 20000]);
    const cu = elegir(rng, [140, 150, 160]);
    const pr = elegir(rng, [220, 230, 240]);
    const N = elegir(rng, [250, 300]);
    const pen = elegir(rng, [10, 15]);
    const faltan = elegir(rng, [10, 20, 30]);
    const I = N * pr;
    const G = F + N * cu;
    const gan = I - G;
    if (gan < 3000) continue;
    const penTotal = (pen * I) / 100;
    const penFaltan = (pen * faltan * pr) / 100;
    const ganReal = gan - (conError ? penTotal : penFaltan);
    if (conError && ganReal >= 0) continue;                    // el error debe cambiar la decisión
    if (!conError && ganReal <= 0) continue;
    p = { F, cu, pr, N, pen, faltan, I, G, gan, penTotal, penFaltan, ganReal };
    break;
  }
  const { F, cu, pr, N, pen, faltan, I, G, gan, penTotal, penFaltan, ganReal } = p;
  const penReal = conError ? penTotal : penFaltan;
  const equilibrio = Math.ceil(F / (pr - cu));
  const alcance = conError ? "sobre el importe total del pedido" : "sobre el valor de los pares que falten";
  const texto = [
    `El taller de calzado escolar tiene gastos fijos de ${pesos(F)} al mes, y fabricar cada par le cuesta ${pesos(cu)} en piel, suela y mano de obra.`,
    `Una cadena de zapaterías ofrece comprarle un lote de ${N} pares a ${pesos(pr)} el par.`,
    `Cláusula 7: si al día 20 falta por entregar cualquier parte del lote, se descontará ${pen} % ${alcance}.`,
    `El encargado de corte calcula que al día 20 tendrán ${N - faltan} pares y los últimos ${faltan} el día 22.`,
  ];
  const lineas = [
    `Sin atraso, el taller cobra ${N} × ${pesos(pr)} = ${pesos(I)} y gasta ${pesos(F)} + ${N} × ${pesos(cu)} = ${pesos(G)}: gana ${pesos(gan)}.`,
    `Como solo faltarán ${faltan} pares, el descuento es ${pen} % de ${faltan} × ${pesos(pr)} = ${pesos(penFaltan)}.`,
    `Con ese descuento, al taller le quedan ${pesos(gan - penFaltan)} de ganancia.`,
    "Le conviene firmar el contrato tal como está.",
  ];
  const verdad = [true, !conError, !conError, ganReal > 0];
  return {
    texto, lineas, verdad,
    primera: [["si", "Sí, le conviene"], ["no", "No le conviene"], ["nose", "No sé todavía"]],
    pregunta: "¿Le conviene al taller firmar el contrato tal como está?",
    respuesta: ganReal > 0 ? `Sí: aun con el descuento gana ${pesos(ganReal)}.` : `No: con el descuento sobre el total pierde ${pesos(-ganReal)}.`,
    regla: "En un contrato, unas pocas palabras deciden sobre qué se calcula un porcentaje: «sobre el total» y «sobre lo que falte» pueden ser la diferencia entre ganar y perder.",
    cuentas: [
      { id: "descuento", pregunta: "¿De cuánto es el descuento según la cláusula 7?", unidad: "pesos", valor: penReal },
      // Teclado completo: el de números de iPhone no trae el signo menos (auditoría de Carbon F-02).
      { id: "resultado", pregunta: "¿Cuánto gana el taller con el descuento? (Si pierde, escríbelo con signo menos.)", unidad: "pesos", valor: ganReal, teclado: "text" },
      { id: "equilibrio", pregunta: "Sin descuento, ¿cuántos pares tiene que vender como mínimo para no perder?", unidad: "pares", valor: equilibrio, nombre: "los pares que tiene que vender como mínimo para no perder, sin descuento" },
    ],
    lectura: {
      pregunta: "Según la cláusula 7, ¿sobre qué se calcula el descuento?",
      opciones: [
        { id: "total", texto: "Sobre el importe total del pedido." },
        { id: "faltan", texto: "Sobre el valor de los pares que falten." },
        { id: "ganancia", texto: "Sobre la ganancia del taller." },
      ],
      correcta: conError ? "total" : "faltan",
      oracion: 3,
    },
    escritura: {
      lector: "el dueño del taller",
      consigna: "Escribe al dueño del taller, en 4 a 6 oraciones, si le conviene firmar y por qué; si cambiarías algo de la cláusula 7, di qué. Usa tus cuentas.",
      numerosClave: [
        { valor: penReal, nombre: "el descuento de la cláusula 7" },
        { valor: ganReal, nombre: "lo que gana o pierde el taller" },
      ],
      pideContraargumento: true,
      nivel: 3,
    },
    visual: { tipo: "zapatos", F, cu, pr, N, pen, faltan, conError },
    casa: `En un contrato, ¿no es lo mismo un descuento de ${pen} % «sobre el total» que «sobre lo que falte»? Pídeme que te explique cuánto cambia con un pedido de ${N} pares a ${pesos(pr)} cuando faltan ${faltan}.`,
  };
}

// ---------------------------------------------------------------------------
// 3. La marea roja
// ---------------------------------------------------------------------------

function retoMarea(rng) {
  const conError = rng() < 0.5;
  const T = 200;
  const c = elegir(rng, [10, 20, 30]);
  const sens = elegir(rng, [8, 9]);
  const fp = 10;
  const det = (c * sens) / 10;
  const fpn = ((T - c) * fp) / 100;
  const pos = det + fpn;
  const pct = Math.round((1000 * det) / pos) / 10;
  const texto = [
    `En abril, los muestreos muestran que ${c} de cada ${T} bancos de ostión de la costa tienen toxina de marea roja.`,
    `La tira rápida del muelle detecta ${sens} de cada 10 bancos con toxina.`,
    `Sin embargo, en bancos limpios la tira da falsa alarma en ${fp} % de las pruebas.`,
    "Por eso, el laboratorio estatal indica no tirar la cosecha por una sola tira positiva: hay que guardarla en frío 24 horas y confirmar con la prueba del laboratorio.",
  ];
  // La línea 1 repite datos del texto sin dar los conteos: así las cuentas de los positivos son del alumno
  // (auditoría de Carbon F-07: antes esta línea traía las dos respuestas).
  const lineas = [
    `En abril, ${c} de cada ${T} bancos tienen toxina, y la tira detecta ${sens} de cada 10 de ellos.`,
    conError
      ? `Como la tira acierta ${sens} de cada 10 veces, un banco con tira positiva tiene ${sens * 10} % de probabilidad de tener toxina.`
      : `De esos ${pos} positivos, ${det} tienen toxina: más o menos ${miles(pct)} %.`,
    conError
      ? "Por eso el laboratorio ordena tirar de inmediato toda cosecha con tira positiva."
      : "Por eso el laboratorio pide guardar la cosecha en frío y confirmar antes de decidir.",
    `Una tira negativa tampoco es garantía: ${c - det} de los ${c} bancos con toxina salen negativos.`,
  ];
  const verdad = [true, !conError, !conError, true];
  return {
    texto, lineas, verdad,
    // La pregunta es abierta: «sí/no» no la contesta (auditoría de Carbon F-01).
    primera: [["mucho", "Es muy probable que tenga toxina: hay que tirarla"], ["poco", "Puede ser menos de lo que parece: hay que confirmar"], ["nose", "No sé todavía"]],
    pregunta: "Si la tira de un banco salió positiva, ¿qué tan probable es que tenga toxina, y qué hay que hacer?",
    respuesta: `${det} de cada ${pos} bancos con tira positiva tienen toxina, más o menos ${miles(pct)} %: hay que guardar la cosecha en frío y confirmar.`,
    regla: "«La tira acierta 9 de cada 10 veces con toxina» no es lo mismo que «9 de cada 10 positivos tienen toxina»: cuando casi todos los bancos están limpios, las falsas alarmas son muchas.",
    cuentas: [
      { id: "positivos", pregunta: `De ${T} bancos, ¿cuántos darían tira positiva?`, unidad: "bancos", valor: pos },
      { id: "con_toxina", pregunta: "De los que dan positivo, ¿cuántos tienen toxina de verdad?", unidad: "bancos", valor: det },
      { id: "probabilidad", pregunta: "Si un banco dio positivo, ¿qué tan probable es que tenga toxina? (Escribe un porcentaje o una fracción.)", unidad: "%", valor: (100 * det) / pos, tolerancia: 1.2, porcentaje: true, teclado: "text", nombre: "la probabilidad de que un banco con tira positiva tenga toxina, en %" },
    ],
    lectura: {
      pregunta: "Según el texto, ¿qué indica el laboratorio estatal si una tira sale positiva?",
      opciones: [
        { id: "tirar", texto: "Tirar la cosecha de inmediato." },
        { id: "confirmar", texto: "Guardarla en frío y confirmar con la prueba del laboratorio." },
        { id: "vender", texto: "Venderla rápido antes de que se eche a perder." },
      ],
      correcta: "confirmar",
      oracion: 4,
    },
    escritura: {
      lector: "los socios de la cooperativa",
      consigna: "Escribe el aviso para el pizarrón del muelle, en 3 a 5 oraciones, para los socios de la cooperativa: qué significa una tira positiva y qué hacer con la cosecha. Usa tus números.",
      // El porcentaje resume los dos conteos: un aviso que dice «58.5 %» ya usa sus cuentas (auditoría de
      // Carbon N-03; antes contaba 0 de 2).
      numerosClave: [
        { valor: det, nombre: "los bancos positivos que sí tienen toxina", equivalentes: [{ valor: pct, tolerancia: 1.2 }] },
        { valor: pos, nombre: "el total de bancos que dan positivo", equivalentes: [{ valor: pct, tolerancia: 1.2 }] },
      ],
      pideContraargumento: false,
      nivel: 3,
    },
    visual: { tipo: "marea", T, c, det, fpn },
    casa: `Si una prueba rápida acierta ${sens} de cada 10 veces, ¿un resultado positivo quiere decir que hay ${sens * 10} % de probabilidad? Pídeme que te explique por qué no, con ${T} bancos de ostión de los que ${c} tienen toxina.`,
  };
}

const FABRICAS = { agua: retoAgua, zapatos: retoZapatos, marea: retoMarea };

/** Un reto con sus números, según la semilla. */
export function crearReto(id, semilla) {
  const meta = RETOS.find((r) => r.id === id);
  if (!meta) return null;
  const r = FABRICAS[id](generador(semilla));
  const primeraFalsa = r.verdad.findIndex((v) => !v);
  return {
    ...meta, ...r, semilla,
    tiene_error: primeraFalsa >= 0,
    linea_error: primeraFalsa >= 0 ? primeraFalsa + 1 : null,
  };
}

/**
 * Los datos verificados de un reto para el lector con IA. Los usan igual el servidor (servidor/escritura.mjs)
 * y el teléfono (modulos.js), para que los dos validen lo mismo.
 * - verificados: todas las cuentas que el alumno ve resueltas mientras escribe; van al prompt como dato
 *   confiable. Antes faltaban el punto de equilibrio y la probabilidad, y Claude podía objetar una cifra
 *   correcta (auditoría de Carbon N-03).
 * - protegidos: los que Claude no puede decir si el alumno no los escribió. Se quitan las cifras que ya están
 *   en el texto del reto («9 de cada 10», «24 horas»): nombrarlas no regala ninguna cuenta (auditoría de
 *   Carbon R-05). Las líneas de la IA no cuentan: cuando están bien, traen los resultados.
 */
export function datosDelLector(reto) {
  const clave = reto.escritura.numerosClave;
  const extra = reto.cuentas
    .filter((c) => !clave.some((k) => Math.abs(k.valor - c.valor) < 1e-9))
    .map((c) => ({ valor: Math.round(c.valor * 10) / 10, nombre: c.nombre ?? c.pregunta }));
  const verificados = [...clave.map(({ valor, nombre }) => ({ valor, nombre })), ...extra];
  const delTexto = numerosDe(reto.texto.join(" ")).map(Math.abs);
  const cerca = (x, y) => Math.abs(x - y) <= Math.max(0.5, x * 0.005);
  const protegidos = verificados.filter((d) => !delTexto.some((y) => cerca(Math.abs(d.valor), y)));
  return { verificados, protegidos };
}

/** Lee lo que escribe el alumno en una cuenta: «540,000», «−4,350», «32 %», «9/28». */
export function leerValor(texto, { porcentaje = false } = {}) {
  // Se quitan las palabras de unidad («28 bancos», «−4,350 pesos», «x = 5») y el signo de pesos
  // (auditoría de Carbon F-19 y F-26), también sin tilde («metros cubicos») y «por ciento» como «%»
  // (auditoría de Carbon N-10).
  let s = String(texto ?? "").trim().toLowerCase().replace(/[−–—]/g, "-").replace(/\$/g, "")
    .replace(/\s*por\s*ciento\.?$/, "%")
    .replace(/^[a-z]\s*=\s*/, "")
    .replace(/\s*(m³|m3|metros?\s*c[uú]bicos?|hect[aá]reas?|ha|pesos|pares|bancos|tortillas|kg|°\s*c?|grados?(?:\s*cent[ií]grados?)?)\.?$/, "")
    .replace(/\s+/g, "");
  if (!s) return null;
  const conPorciento = /%$/.test(s);
  s = s.replace(/%$/, "");
  let v;
  const f = s.match(/^(-?\d+)\/(\d+)$/);
  if (f) v = Number(f[2]) ? Number(f[1]) / Number(f[2]) : NaN;
  else {
    // En un porcentaje, «61,364» es decimal con coma, no sesenta y un mil.
    if (porcentaje && /^-?\d{1,2},\d+$/.test(s)) s = s.replace(",", ".");
    else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
    else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
    v = Number(s);
  }
  if (!Number.isFinite(v)) return null;
  if (porcentaje && !conPorciento && (f || Math.abs(v) <= 1)) v *= 100;   // 9/28 o 0.32 se leen como proporción
  return v;
}

/** ¿La cuenta del alumno es la correcta? */
export function comprobarCuenta(reto, id, texto) {
  const c = reto.cuentas.find((x) => x.id === id);
  if (!c) return { ok: false, motivo: "cuenta" };
  const v = leerValor(texto, { porcentaje: c.porcentaje });
  if (v === null) return { ok: false, motivo: "ilegible" };
  // Un entero (metros cúbicos, pesos, pares) se pide exacto; una tolerancia relativa aceptaba 541,000 por
  // 540,000 (recorrido en el navegador, 27-nov). Los porcentajes traen su propia tolerancia.
  const tol = c.tolerancia ?? (Number.isInteger(c.valor) ? 0.5 : Math.max(0.01, Math.abs(c.valor) * 0.001));
  return { ok: Math.abs(v - c.valor) <= tol, valor: v };
}

/** El veredicto del alumno sobre la respuesta de la IA: «bien» o la línea donde empieza el error. */
export function comprobarVeredicto(reto, veredicto, linea) {
  if (veredicto === "bien") return { ok: !reto.tiene_error };
  return { ok: reto.tiene_error && Number(linea) === reto.linea_error };
}

/** La lectura: la opción y la oración que la decide (A = 1). */
export function comprobarLectura(reto, opcion, oracion) {
  return { ok: opcion === reto.lectura.correcta && Number(oracion) === reto.lectura.oracion, opcion: opcion === reto.lectura.correcta, oracion: Number(oracion) === reto.lectura.oracion };
}
