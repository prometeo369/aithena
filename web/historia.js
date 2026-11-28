// historia.js: microlecciones de historia para cada tema de la práctica (pedido del dueño, 28-nov: «una
// microlección de historia, perfectamente narrada y construida, para que además de aprender matemáticas lean y
// aprendan historia... desde que era comerciante hasta tratar de explicar cómo pensó y desarrolló su teoría»).
//
// Cada una sigue el mismo arco: quién era y de qué vivía, el problema real que tenía, cómo lo pensó, qué dejó
// y qué tiene que ver con lo que el alumno acaba de resolver. Lo que solo cuentan fuentes tardías o leyendas va
// como «cuentan que»; las fechas son las que aceptan los historiadores, sin precisión inventada.

import { esc, svg, texto, linea } from "./cuadros.js";
import { balanzaCuadro, barraPorcentaje, barrasFraccion, lupaDecimal, modeloArea, rectaSalto, tablaLineal } from "./explicar.js";

/** Tales: los rayos del sol llegan paralelos; cuando el bastón y su sombra miden igual, la pirámide y la suya también. */
function figuraTales() {
  const piso = 132;
  let s = "";
  for (let k = 0; k < 4; k++) s += `<line x1="${8 + k * 26}" y1="${6}" x2="${8 + k * 26 + 46}" y2="${52}" style="stroke: var(--marca-oro); stroke-width: 2; stroke-dasharray: 5 4"/>`;
  s += texto(14, 70, "rayos del sol", { ancla: "start", tam: 13, clase: "v-suave-t" });
  s += linea(6, piso, 314, piso);
  // Bastón de 34 y su sombra de 34.
  const bx = 52, bh = 34;
  s += `<line x1="${bx}" y1="${piso - bh}" x2="${bx}" y2="${piso}" class="v-viga"/>`;
  s += `<line x1="${bx}" y1="${piso - bh}" x2="${bx + bh}" y2="${piso}" style="stroke: var(--marca-oro); stroke-width: 2; stroke-dasharray: 5 4"/>`;
  s += `<rect x="${bx}" y="${piso - 3}" width="${bh}" height="6" style="fill: var(--tinta-suave); opacity: 0.55"/>`;
  s += texto(bx - 6, piso - bh / 2 + 5, "bastón", { ancla: "end", tam: 13, peso: "700" }) + texto(bx + bh / 2, piso + 20, "su sombra", { tam: 13, peso: "700" });
  // Pirámide: altura 92 sobre el centro de su base; la sombra desde el centro mide 92.
  const cx = 196, hp = 92, media = 46;
  s += `<polygon points="${cx - media},${piso} ${cx},${piso - hp} ${cx + media},${piso}" class="v-neutro"/>`;
  s += `<line x1="${cx}" y1="${piso - hp}" x2="${cx + hp}" y2="${piso}" style="stroke: var(--marca-oro); stroke-width: 2; stroke-dasharray: 5 4"/>`;
  s += `<polygon points="${cx + media},${piso} ${cx},${piso - hp} ${cx + hp},${piso}" style="fill: var(--tinta-suave); opacity: 0.35"/>`;
  s += `<line x1="${cx}" y1="${piso - hp}" x2="${cx}" y2="${piso}" style="stroke: var(--acento); stroke-width: 2.5; stroke-dasharray: 4 3"/>`;
  s += texto(cx - 8, piso - hp / 2, "altura", { ancla: "end", tam: 13, peso: "700", clase: "v-acento-t" });
  s += `<line x1="${cx}" y1="${piso + 8}" x2="${cx + hp}" y2="${piso + 8}" style="stroke: var(--acento); stroke-width: 2.5"/>`;
  s += texto(cx + hp / 2, piso + 24, "la misma medida", { tam: 13, peso: "700", clase: "v-acento-t" });
  return svg(320, piso + 32, "Un bastón y su sombra miden lo mismo; con los mismos rayos, la altura de la pirámide mide lo mismo que su sombra desde el centro", s);
}

/** Mayas: el punto vale uno, la barra cinco, y un piso más arriba todo vale veinte veces más; la concha es el cero. */
function figuraMayas() {
  const punto = (x, y) => `<circle cx="${x}" cy="${y}" r="6" style="fill: var(--tinta)"/>`;
  const barra = (x, y) => `<rect x="${x - 22}" y="${y - 5}" width="44" height="10" rx="4" style="fill: var(--tinta)"/>`;
  const concha = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="20" ry="11" style="fill: var(--superficie); stroke: var(--tinta); stroke-width: 2"/>` +
    `<path d="M ${x - 14} ${y - 2} Q ${x} ${y - 10} ${x + 14} ${y - 2} M ${x - 12} ${y + 4} Q ${x} ${y - 3} ${x + 12} ${y + 4}" style="fill: none; stroke: var(--tinta); stroke-width: 1.6"/>`;
  const piso1 = 92, piso2 = 50;
  let s = `<line x1="16" y1="71" x2="304" y2="71" class="v-guia"/>` + texto(16, 46, "piso de los veintes", { ancla: "start", tam: 12, clase: "v-suave-t" }) + texto(16, 118, "piso de las unidades", { ancla: "start", tam: 12, clase: "v-suave-t" });
  s += punto(50, piso1) + texto(50, 140, "1", { tam: 15, peso: "700" });
  s += barra(118, piso1) + texto(118, 140, "5", { tam: 15, peso: "700" });
  s += punto(186, piso2) + concha(186, piso1) + texto(186, 140, "20", { tam: 15, peso: "700", clase: "v-acento-t" });
  s += punto(254, piso2) + barra(254, piso1) + texto(254, 140, "25", { tam: 15, peso: "700" });
  s += texto(186, 22, "la concha guarda el lugar vacío", { tam: 13, peso: "700", clase: "v-acento-t" });
  return svg(320, 150, "Números mayas: un punto es 1, una barra es 5; un punto arriba de la concha es 20 y arriba de una barra es 25", s);
}

const MAYAS = {
  titulo: "Los mayas y el signo que guarda el lugar",
  figura: { despues: 1, svg: figuraMayas, pie: "Un punto vale 1 y una barra 5. Un piso arriba, todo vale veinte veces más. Para escribir 20 hace falta decir que abajo no hay nada: la concha." },
  lugar: "Mesoamérica, hace más de 1,500 años",
  parrafos: [
    "En las ciudades mayas había escribas que llevaban la cuenta de los días: cuándo sembrar, cuándo celebrar, cuándo volvería a salir Venus. Su trabajo era anotar números enormes en piedra y en libros de papel de corteza.",
    "Contaban de veinte en veinte. Un punto valía uno y una barra valía cinco, pero el mismo punto valía veinte si subía un piso. Al contar cosas, el piso siguiente valía 400; en el calendario, 360 días, casi un año. El lugar decidía el valor.",
    "Ahí apareció un problema: ¿cómo se escribe un número cuando un piso queda vacío? Si lo dejaban en blanco, el lector podía bajar todo un piso y leer otro número. Los escribas inventaron un signo para el lugar vacío, con forma de concha.",
    "Ese signo es un cero. Pocos pueblos en la historia llegaron a él por su cuenta, y los mayas lo usaban en sus fechas de la Cuenta Larga.",
    "Cuando comparas 4,062 con 4,602, haces lo mismo que un escriba maya: miras qué hay en cada lugar, y el cero te avisa que las centenas están vacías.",
  ],
};

const FIBONACCI = {
  titulo: "Leonardo de Pisa y los números de los comerciantes",
  lugar: "Del puerto de Bugía a Pisa, alrededor de 1200",
  parrafos: [
    "Leonardo, a quien hoy llamamos Fibonacci, creció entre mercancías. Su padre trabajaba en la aduana de Bugía, un puerto del norte de África donde los comerciantes de Pisa compraban y vendían, y llevó a su hijo para que aprendiera a hacer cuentas.",
    "Allí Leonardo vio a los comerciantes árabes calcular con nueve cifras y un cero, los números que venían de la India. En Europa todavía se usaban números romanos y tableros con fichas, y una multiplicación grande era un trabajo lento.",
    "Leonardo viajó por el Mediterráneo comparando métodos y se convenció de que el sistema indio era mejor. En 1202 escribió el Liber Abaci, un libro para comerciantes: cómo multiplicar, cómo repartir ganancias, cómo cambiar monedas.",
    "Una de sus ideas es la que usas tú: partir un número en decenas y unidades, multiplicar cada parte y juntar. Con números romanos ese truco casi no se puede escribir; con cifras y cero sale solo.",
    "Su libro tardó siglos en ganar, pero ganó: las cuentas que haces hoy en el mercado vienen de ese viaje.",
  ],
};

const STEVIN = {
  titulo: "Simon Stevin y los décimos para todos",
  lugar: "De Brujas a Leiden, 1585",
  parrafos: [
    "Simon Stevin empezó como cajero y tenedor de libros en Amberes: contaba dinero, calculaba intereses y revisaba cuentas ajenas. Más tarde fue ingeniero de diques y de fortificaciones.",
    "En su trabajo veía el mismo estorbo todos los días: las fracciones como 7/12 o 13/16 hacían cada cuenta lenta y fácil de equivocar. Sumar dos precios con denominadores distintos era trabajo lento.",
    "Stevin pensó: ¿y si todas las partes fueran décimos, centésimos, milésimos? Entonces sumar 3.45 y 2.6 sería como sumar enteros, columna por columna. En 1585 publicó un librito, La Disme, para explicarlo a comerciantes y agrimensores.",
    "Su notación era incómoda, con números encerrados en círculos; el punto decimal llegó poco después. Pero la idea era la buena, y hasta propuso medir y acuñar monedas en décimos.",
    "Cuando escribes 3.6 como 3.60 para ver que entre 3.60 y 3.70 caben 3.61, 3.62 y los demás, usas exactamente la idea de Stevin.",
  ],
};

const AHMES = {
  titulo: "Ahmes y los panes del papiro Rhind",
  lugar: "Egipto, hacia 1550 a. C.",
  parrafos: [
    "Hace unos 3,500 años, un escriba llamado Ahmes copió en un rollo de papiro decenas de problemas resueltos de un texto todavía más antiguo. Hoy se llama papiro Rhind y casi todo está en el Museo Británico.",
    "Sus problemas hablan de graneros y de raciones de pan y cerveza. Muchos son repartos: nueve panes entre diez hombres, por ejemplo, y que a todos les toque igual.",
    "Los egipcios escribían casi toda fracción como una suma de fracciones de numerador uno: un medio, un tercio, un quinto. En sus problemas, los panes se reparten en pedazos de esos tamaños.",
    "Para sumar 1/3 y 1/4, los escribas anotaban en tinta roja cuánto valía cada parte sobre una medida común, como 12: cuatro más tres son siete. No escribían 7/12, sino 1/2 más 1/12.",
    "Cuando conviertes 1/3 y 1/4 a doceavos antes de sumar, usas la misma medida común que ellos anotaban en rojo. Ellos la escribían de otra manera; tú la escribes 7/12.",
  ],
};

const CENTESIMA = {
  titulo: "La centésima: de los impuestos de Roma al signo %",
  lugar: "Roma, siglo I, y los comerciantes italianos, siglo XV",
  parrafos: [
    "El emperador Augusto cobró un impuesto llamado la centésima: de cada cien monedas de lo que se vendía en las subastas, una iba al tesoro. Para los romanos era natural pensar en partes de cien.",
    "Siglos después, los comerciantes de Venecia, Florencia y Génova calculaban intereses, ganancias y descuentos «por ciento» todos los días. Lo escribían tanto que la frase se fue abreviando en sus libros de cuentas.",
    "De esas abreviaturas, a mano y con prisa, salió poco a poco el signo %: dos ceros y una raya, un recuerdo de «por cien».",
    "La idea es poderosa porque convierte cualquier fracción en una escala común. Un tres cuartos y un setenta y cinco por ciento son la misma cantidad dicha de dos maneras.",
    "Cuando pasas una fracción a porcentaje, o calculas cuánto se descuenta de unos tenis, haces la misma cuenta que un comerciante italiano con su libro abierto.",
  ],
};

const TALES = {
  titulo: "Tales de Mileto y la sombra de la pirámide",
  figura: { despues: 2, svg: figuraTales, pie: "Los rayos del sol llegan paralelos. Si el bastón y su sombra miden igual, la altura de la pirámide mide lo mismo que su sombra contada desde el centro de la base: la mitad de la base más la sombra que se ve." },
  lugar: "Mileto y Egipto, siglo VI a. C.",
  parrafos: [
    "Tales vivió en Mileto, un puerto griego en la costa de lo que hoy es Turquía. Cuentan que fue comerciante y que viajó a Egipto, donde conoció la manera egipcia de medir terrenos después de cada crecida del Nilo.",
    "De él se cuentan historias que muestran cómo pensaba. Aristóteles recoge una que se le atribuía: por lo que sabía de los astros, previó una gran cosecha de aceitunas, rentó antes que nadie las prensas de aceite y ganó mucho dinero, para demostrar que un filósofo podía hacerse rico si quería.",
    "La historia más famosa es la de la pirámide. Por fuera solo se mide la cara inclinada; la altura queda escondida dentro de la piedra. Cuentan que Tales clavó un bastón en la arena y esperó la hora en que la sombra del bastón medía lo mismo que el bastón. Entonces la altura de la pirámide medía lo mismo que su sombra contada desde el centro de la base: la mitad de la base más la sombra que salía.",
    "Esa es la idea de proporción: si dos cosas se iluminan con el mismo sol, la razón entre altura y sombra es la misma para las dos. Con un bastón chico se mide algo enorme.",
    "Cuando calculas el precio de un kilo y con él el de varios kilos, usas esa misma razón constante: lo que vale para uno vale, multiplicado, para todos.",
  ],
};

const BRAHMAGUPTA = {
  titulo: "Brahmagupta, las fortunas y las deudas",
  lugar: "India, año 628",
  parrafos: [
    "Brahmagupta era astrónomo en el norte de la India. En el año 628 escribió un libro de astronomía con un capítulo de cálculo que cambió las matemáticas.",
    "Los comerciantes de su tiempo ya llevaban cuentas de lo que tenían y de lo que debían. Brahmagupta tomó esa idea y le dio reglas: a las cantidades que se tienen las llamó fortunas, y a las que se deben, deudas.",
    "Escribió reglas que hoy parecen simples y entonces eran nuevas: una deuda menos cero es una deuda; una fortuna menos cero es una fortuna; cero menos una deuda es una fortuna. Fue de los primeros en tratar al cero y a los negativos como números con los que se puede operar.",
    "Antes que él, en China, los calculistas ya usaban varillas rojas y negras para separar ganancias de pérdidas en sus tableros.",
    "Cuando partes de 5 grados bajo cero y la temperatura sube, primero pagas la deuda hasta llegar a cero y lo que sobra es ganancia: la misma cuenta que pensó Brahmagupta.",
  ],
};

const JUARISMI = {
  titulo: "Al-Juarismi y el libro que dio nombre al álgebra",
  lugar: "Bagdad, alrededor del año 820",
  parrafos: [
    "Muhammad al-Juarismi trabajó en la Casa de la Sabiduría de Bagdad, donde se traducían y estudiaban libros de Grecia, Persia y la India.",
    "El califa al-Ma'mun le pidió un manual práctico: herencias, reparto de terrenos, pleitos y cuentas de comercio. Todos esos problemas escondían una cantidad desconocida, que él llamaba «la cosa».",
    "Ordenó el método en dos pasos. Al-jabr, restaurar: si a una cantidad le estaban restando algo, se completaba y lo mismo se agregaba del otro lado. Al-muqabala, confrontar: lo que aparece del mismo tipo en los dos lados se compara y queda solo la diferencia.",
    "Escribió todo en palabras, sin letras ni signos, y ordenó prácticas de calculistas anteriores en un método para cualquier problema de ese tipo. De al-jabr viene la palabra álgebra; de su nombre, por la traducción latina de otro libro suyo sobre los números indios, la palabra algoritmo.",
    "Cuando quitas el 4 de los dos lados de 3x + 4 = 16, confrontas como en al-muqabala; cuando sumas 7 a los dos lados de 2x − 7 = −1, restauras como en al-jabr. La balanza que ves en la app es una imagen de hoy para esa misma idea.",
  ],
};

const DESCARTES = {
  titulo: "Descartes y la letra x",
  lugar: "Francia y Países Bajos, 1637",
  parrafos: [
    "Durante siglos, las ecuaciones se escribían con palabras: «una cosa más tres cosas da veinte». Era lento y difícil de ver de un vistazo.",
    "René Descartes, filósofo y matemático francés, buscaba un método claro para pensar cualquier problema paso a paso. En 1637 publicó La Geometría, donde usó las primeras letras del alfabeto para lo que se conoce y las últimas, x, y, z, para lo que se busca.",
    "Con letras, una regla entera cabe en una línea: lo que cobra un taxi, lo que crece una tabla, cómo cambia una cantidad cuando cambia otra.",
    "Descartes también unió el álgebra con la geometría: cada regla como y = 3x + 2 se puede dibujar como una línea recta.",
    "Cuando escribes 25 + 8x para el taxi, o encuentras la regla de una tabla, usas el lenguaje que Descartes volvió costumbre.",
  ],
};

/** Microlección por nodo del grafo. Los nodos sin una historia sólida no llevan ninguna. */
export const HISTORIA = {
  M1: MAYAS,
  M3: FIBONACCI,
  M4: STEVIN,
  M6: AHMES,
  M8: AHMES,
  M7: CENTESIMA,
  M11: CENTESIMA,
  M10: TALES,
  M12: BRAHMAGUPTA,
  M13: JUARISMI,
  M15: JUARISMI,
  M14: DESCARTES,
  M16: DESCARTES,
};

// La figura de la última escena: el mismo concepto con números de ejemplo, para cerrar la historia en lo que el
// alumno acaba de hacer (el dueño, 28-nov: «es demasiado texto junto... lecciones más pausadas, quizá con
// imágenes y figuras intermedias»).
const FINAL = {
  [FIBONACCI.titulo]: () => modeloArea(7, 24),
  [STEVIN.titulo]: () => lupaDecimal(3, 6),
  [AHMES.titulo]: () => barrasFraccion([[1, 3], [1, 4]], { suma: [7, 12] }),
  [CENTESIMA.titulo]: () => barraPorcentaje(800, 25),
  [BRAHMAGUPTA.titulo]: () => rectaSalto(-5, 8),
  [JUARISMI.titulo]: () => balanzaCuadro(7, 5, 6, 6),
  [DESCARTES.titulo]: () => tablaLineal(3, 2, 10),
};

/**
 * El bloque HTML de la microlección del nodo, o "" si no tiene. Una escena por pantalla (un párrafo corto y, si
 * toca, su figura), con Anterior y Siguiente y puntos de avance; el manejador está abajo.
 */
export function microHistoria(nodo) {
  const h = HISTORIA[nodo];
  if (!h) return "";
  // Un párrafo de más de 45 palabras se parte en dos escenas en el punto más cercano a la mitad.
  const trozos = [];
  h.parrafos.forEach((p, i) => {
    const oraciones = p.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [p];
    if (p.split(/\s+/).length <= 45 || oraciones.length < 2) { trozos.push({ texto: p, de: i }); return; }
    let corte = 1, mejor = Infinity, acum = 0;
    const total = p.length;
    oraciones.forEach((o, k) => { acum += o.length; if (k < oraciones.length - 1 && Math.abs(acum - total / 2) < mejor) { mejor = Math.abs(acum - total / 2); corte = k + 1; } });
    trozos.push({ texto: oraciones.slice(0, corte).join("").trim(), de: i }, { texto: oraciones.slice(corte).join("").trim(), de: i });
  });
  const n = trozos.length;
  const escenas = trozos.map((t, k) => {
    const ultimoDelParrafo = k === n - 1 || trozos[k + 1].de !== t.de;
    let fig = "";
    if (ultimoDelParrafo && h.figura && h.figura.despues === t.de) fig = `<figure class="mh-figura">${h.figura.svg()}<figcaption>${esc(h.figura.pie)}</figcaption></figure>`;
    else if (k === n - 1 && FINAL[h.titulo]) fig = `<figure class="mh-figura">${FINAL[h.titulo]()}</figure>`;
    return `<div class="mh-escena"${k ? " hidden" : ""}><p>${esc(t.texto)}</p>${fig}</div>`;
  }).join("");
  const puntos = trozos.map((_, i) => `<i${i ? "" : ' class="activo"'}></i>`).join("");
  return `<details class="microhistoria"><summary><span class="mh-eti">Un poco de historia</span><strong>${esc(h.titulo)}</strong><span class="mh-lugar">${esc(h.lugar)}</span></summary>` +
    `<div class="mh-cuerpo" data-mh-i="0"><div class="mh-puntos" aria-hidden="true">${puntos}</div>${escenas}` +
    `<div class="mh-nav"><button type="button" class="boton" data-mh="atras" disabled>Anterior</button><span class="mh-cuenta" aria-live="polite">1 de ${n}</span>` +
    `<button type="button" class="boton principal" data-mh="sig">Siguiente</button></div></div></details>`;
}

/** Avanza o retrocede una escena dentro de su microlección. Exportada para probarla sin navegador. */
export function moverEscena(cuerpo, paso) {
  const escenas = [...cuerpo.querySelectorAll(".mh-escena")];
  const i = Math.max(0, Math.min(escenas.length - 1, Number(cuerpo.dataset.mhI || 0) + paso));
  cuerpo.dataset.mhI = String(i);
  escenas.forEach((e, k) => { e.hidden = k !== i; });
  cuerpo.querySelectorAll(".mh-puntos i").forEach((p, k) => p.classList.toggle("activo", k === i));
  cuerpo.querySelector(".mh-cuenta").textContent = `${i + 1} de ${escenas.length}`;
  cuerpo.querySelector('[data-mh="atras"]').disabled = i === 0;
  const sig = cuerpo.querySelector('[data-mh="sig"]');
  sig.disabled = i === escenas.length - 1;
  sig.textContent = i === escenas.length - 1 ? "Fin" : "Siguiente";
}

// Un solo manejador para todas las microlecciones de la página; no se cruza con data-p ni data-accion.
if (typeof document !== "undefined" && !globalThis.__aithenaMicroHistoria) {
  globalThis.__aithenaMicroHistoria = true;
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("[data-mh]");
    if (!b) return;
    const cuerpo = b.closest(".mh-cuerpo");
    if (cuerpo) moverEscena(cuerpo, b.dataset.mh === "sig" ? 1 : -1);
  });
}
