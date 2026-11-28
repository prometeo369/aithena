// Pruebas del motor del alumno contra el banco real. Correr con: npm test (o node --test web/motor.test.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AJUSTES, CURRICULO, CUADRANTES, MIN_CASOS_DIAGNOSTICO, Q, cerrarCaso, comprobacion, comprobarPrueba,
  comprobarReparacion, crearSesion, derivarError, diagnosticar, diagnosticarGrupo, evaluar, evaluarIntento,
  formaLogica, formulario, generador, grupoSimulado, leerNumero, num, pedirRazonamiento, perfilNuevo, lecturaCorrecta,
  esCopiadoDePantalla, normalizarPerfil, textoSostiene, curriculo, CURRICULO_LECTURA, revisarArgumento,
  patrones, primerContraejemplo, puntos, reparacion, resumen, siguienteCaso, siguientePaso, tacharDigito,
  valorFinalCorrecto, cerrarPendiente, claveDeAlumno, rondaPorRetomar, veredictoDeRegistro,
} from "./motor.js";

const BANCO = JSON.parse(readFileSync(new URL("../data/banco.json", import.meta.url), "utf-8"));
const CASOS = BANCO.casos;
const CON_ERROR = CASOS.filter((c) => c.tiene_error);
const CONTROLES = CASOS.filter((c) => !c.tiene_error);

// --- Pruebas «de libro»: lo que escribiría un alumno que hace bien la jugada -------------

function contraejemploTachar(digito) {
  for (let n = 10; n < 100; n++) {
    for (let d = n + 1; d < 100; d++) {
      const r = tacharDigito(n, d, digito);
      if (r && !new Q(r[0], r[1]).igual(new Q(n, d))) return { otra: [n, d], queda: r };
    }
  }
  throw new Error("sin contraejemplo");
}

function pruebaDeLibro(caso, veredicto) {
  const ev = caso.evidencia;
  switch (ev.tipo) {
    case "sustitucion": {
      const { a, b, e } = ev.ecuacion;
      const par = Q.de(ev.x_ia).mas(e);
      return { parentesis: num(par), producto: num(par.por(b)), izquierda: num(new Q(a).menos(par.por(b))) };
    }
    case "valor_de_prueba": {
      const d = ev.desigualdad;
      const r = ev.respuesta_ia;
      const paso = r.op === ">" ? 1 : -1;
      const dentro = Q.de(r.limite).mas(paso);
      const fuera = Q.de(r.limite).menos(paso);
      const izq = (x) => num(x.por(d.coef).mas(d.b));
      const p = { x1: num(dentro), izq1: izq(dentro) };
      if (veredicto === "bien") Object.assign(p, { x2: num(fuera), izq2: izq(fuera) });
      return p;
    }
    case "recalculo_o_extremo":
      return { con_100: num(ev.cambios.reduce((f, c) => f.por(new Q(100 + c, 100)), new Q(100))) };
    case "direccion":
      return { sentido: ev.debe_ser, referencia: String(ev.referencia) };
    case "simplificacion": {
      if (ev.metodo_ia === "tachar_digito") {
        if (veredicto === "error") {
          const c = contraejemploTachar(ev.digito);
          return { otra: c.otra.map(String), queda: c.queda.map(String) };
        }
        return { otra: ["26", "65"], queda: ["2", "5"] };   // tachar el 6 da bien por casualidad
      }
      return { otra: ["6", "8"], queda: ["3", "4"] };
    }
    case "condicional": {
      const sostieneSi = (veredicto === "bien") === caso.verificacion.ia_concluye;
      if (sostieneSi) return { forma: formaLogica(ev) };
      const c = primerContraejemplo(ev);
      return { objeto: c === null ? (ev.dominio === "numeros" ? "1" : "cuadrado") : String(c) };
    }
    case "modelo_minimo":
      return veredicto === "error" ? { modelo: [true, true, false] } : { negacion: "alguno_no" };
    case "recalculo": {
      const af = ev.afirmacion;
      if (af.op === "=") return { valor: num(evaluar(af.izq)) };
      return { mayor: evaluar(af.izq).cmp(evaluar(af.der)) > 0 ? "izq" : "der" };
    }
    case "alcance_texto":
    case "atribucion_texto": {
      // En lectura la prueba es la misma para los dos veredictos: leer bien la oración que lo decide.
      const l = lecturaCorrecta(caso);
      return { oracion: String(l.oraciones[0]), [l.campo]: l.valor };
    }
    case "mediana": {
      const s = [...ev.datos].sort((a, b) => a - b);
      const m = (s.length - 1) / 2;
      return { mediana: String(s[m]), siguiente: String(s[m + 1]) };
    }
    default:
      throw new Error(ev.tipo);
  }
}

function intentoCorrecto(caso) {
  const veredicto = caso.tiene_error ? "error" : "bien";
  return { veredicto, linea: caso.tiene_error ? caso.linea_error : null, prueba: pruebaDeLibro(caso, veredicto) };
}

// --- La verdad -------------------------------------------------------------------------------

test("el motor vuelve a derivar si cada caso tiene error, con aritmética exacta", () => {
  for (const c of CASOS) assert.equal(derivarError(c), c.tiene_error, c.id);
});

test("el banco trae mitad de casos con error y mitad de controles", () => {
  assert.ok(CASOS.length >= 90);
  // Los ejemplos resueltos dedicados («-ej-») no se juegan y no cuentan.
  assert.equal(CON_ERROR.length * 2, CASOS.filter((c) => !c.id.includes("-ej-")).length);
});

// --- Las pruebas del alumno ----------------------------------------------------------------

test("cada caso se resuelve con su formulario: veredicto correcto más prueba de libro", () => {
  for (const c of CASOS) {
    const r = evaluarIntento(c, intentoCorrecto(c));
    assert.ok(r.completo, c.id);
    assert.ok(r.acierto, `${c.id}: ${JSON.stringify(r)}`);
  }
});

test("aceptar un caso con error es «acepto_error», aunque la prueba sea aritmética correcta", () => {
  for (const c of CON_ERROR) {
    const r = evaluarIntento(c, { veredicto: "bien", prueba: pruebaDeLibro(c, "bien") });
    assert.ok(r.completo, c.id);
    assert.equal(r.acierto, false, c.id);
    assert.equal(r.forma, "acepto_error", c.id);
    assert.ok(r.pista, c.id);
  }
});

test("marcar otra línea en un caso con error es «otra_linea»", () => {
  for (const c of CON_ERROR) {
    for (const linea of [1, 2, 3, 4].filter((l) => l !== c.linea_error)) {
      const r = evaluarIntento(c, { veredicto: "error", linea, prueba: pruebaDeLibro(c, "error") });
      assert.equal(r.forma, "otra_linea", `${c.id} línea ${linea}`);
    }
  }
});

test("marcar error en un control es falsa alarma, en cualquier línea", () => {
  for (const c of CONTROLES) {
    for (const linea of [1, 2, 3, 4]) {
      const r = evaluarIntento(c, { veredicto: "error", linea, prueba: pruebaDeLibro(c, "error") });
      assert.ok(r.completo, c.id);
      assert.equal(r.forma, "falsa_alarma", c.id);
      assert.ok(r.pista, c.id);
    }
  }
});

test("una cuenta con un error de uno no pasa como prueba", () => {
  const numericos = ["sustitucion", "valor_de_prueba", "recalculo_o_extremo", "recalculo"];
  for (const c of CASOS.filter((x) => numericos.includes(x.evidencia.tipo))) {
    const bien = intentoCorrecto(c);
    for (const [campo, valor] of Object.entries(bien.prueba)) {
      const q = leerNumero(valor);
      if (!q) continue;
      const roto = { ...bien, prueba: { ...bien.prueba, [campo]: num(q.mas(1)) } };
      const r = evaluarIntento(c, roto);
      if (c.evidencia.tipo === "valor_de_prueba" && campo.startsWith("x")) continue;   // otro x es otra prueba
      assert.equal(r.pruebaValida, false, `${c.id} campo ${campo}`);
    }
  }
});

test("una prueba incompleta o ilegible no cuenta como intento", () => {
  for (const c of CASOS) {
    for (const veredicto of ["bien", "error"]) {
      assert.equal(evaluarIntento(c, { veredicto, linea: 1, prueba: {} }).completo, false, c.id);
      const forma = formulario(c, veredicto);
      const basura = Object.fromEntries(forma.campos.map((f) => [f.id, f.tipo === "fraccion" ? ["a", "b"] : "abc"]));
      assert.equal(evaluarIntento(c, { veredicto, linea: 1, prueba: basura }).completo, false, c.id);
    }
  }
});

test("el formulario no delata la verdad: misma forma en errores y controles de un tipo", () => {
  const firmas = new Map();
  for (const c of CASOS) {
    for (const veredicto of ["bien", "error"]) {
      const f = formulario(c, veredicto);
      // Lo único que puede cambiar la forma, además del tipo y el veredicto, es algo que ya está en
      // pantalla: lo que concluyó la IA y el dominio en «si..., entonces...», y si en complacencia
      // se compara o se calcula. Los dos subtipos traen errores y controles.
      let extra = "";
      if (c.evidencia.tipo === "condicional") {
        extra = `|${(veredicto === "bien") === c.verificacion.ia_concluye}|${c.evidencia.dominio}`;
      }
      if (c.evidencia.tipo === "recalculo") extra = `|${c.evidencia.afirmacion.op === "="}`;
      const clave = `${c.tipo}|${veredicto}${extra}`;
      const firma = f.campos.map((x) => `${x.id}:${x.tipo}:${x.requerido !== false}`).join(",");
      if (!firmas.has(clave)) firmas.set(clave, new Map());
      firmas.get(clave).set(firma, [...(firmas.get(clave).get(firma) ?? []), c.tiene_error]);
    }
  }
  for (const [clave, porFirma] of firmas) {
    assert.equal(porFirma.size, 1, `${clave}: ${[...porFirma.keys()]}`);
    const verdades = new Set([...porFirma.values()][0]);
    // En «si..., entonces...» hay pocos casos por combinación de dominio y conclusión. Ahí la mezcla
    // la vigila tests/test_banco.py: lo que concluye la IA aparece con error y sin error.
    if (!clave.startsWith("afirmar_consecuente")) assert.equal(verdades.size, 2, `${clave} no mezcla errores y controles`);
  }
});

test("antes de revelar, ningún mensaje trae valores calculados", () => {
  for (const c of CASOS) {
    for (const veredicto of ["bien", "error"]) {
      const r = evaluarIntento(c, { veredicto, linea: c.linea_error ?? 2, prueba: pruebaDeLibro(c, veredicto) });
      assert.doesNotMatch(r.mensaje, /\d/, c.id);
    }
  }
});

// --- Confirmar no se logra copiando números de la pantalla ------------------------------------

function numerosVisibles(c) {
  const texto = [c.enunciado, ...c.lineas].join(" ").replace(/[−–]/g, "-");
  const crudos = texto.match(/-?\$?\d[\d,]*(?:\.\d+)?(?:\/\d+)?/g) ?? [];
  const lista = new Map();
  for (const s of crudos) {
    const q = leerNumero(s.replace(/,$/, ""));
    if (!q) continue;
    lista.set(`${q.n}/${q.d}`, num(q));   // tal como aparece, con su signo
  }
  return [...lista.values()];
}

function* combinaciones(listas) {
  if (!listas.length) { yield []; return; }
  const [primera, ...resto] = listas;
  for (const x of primera) for (const r of combinaciones(resto)) yield [x, ...r];
}

// Esquemas cuya prueba de confirmación tiene un valor fijo por caso: ahí se puede intentar copiar.
// En «valor de prueba» el alumno elige sus números y el motor comprueba la cuenta de cada uno, así
// que no hay valor fijo que copiar (probar con x = 0 es elegir un número fácil, no copiar).
const CONFIRMACIONES_FUERTES = ["sustitucion", "recalculo_o_extremo"];

// En un control, la respuesta correcta ya está en pantalla. Confirmarla no debe lograrse copiando:
// la prueba pide al menos una cantidad que no aparece. (En los casos con error, el alumno elige sus
// propios números o calcula algo que la IA no escribió.)
test("en los esquemas fuertes, confirmar un control con números de la pantalla no pasa", () => {
  for (const c of CONTROLES.filter((x) => CONFIRMACIONES_FUERTES.includes(x.evidencia.tipo))) {
    const veredicto = "bien";
    const campos = formulario(c, veredicto).campos.filter((f) => f.requerido !== false);
    const visibles = numerosVisibles(c);
    for (const combo of combinaciones(campos.map(() => visibles))) {
      const prueba = Object.fromEntries(campos.map((f, i) => [f.id, combo[i]]));
      const r = evaluarIntento(c, { veredicto, linea: c.linea_error, prueba });
      assert.equal(r.acierto, false, `${c.id} se confirma copiando: ${JSON.stringify(prueba)}`);
    }
  }
});

// --- Puntos ----------------------------------------------------------------------------------

test("en el nivel 1 los puntos no dependen de la confianza", () => {
  for (const conf of [1, 2, 3]) {
    assert.equal(puntos(1, conf, true), 1);
    assert.equal(puntos(1, conf, false), 0);
  }
});

test("desde el nivel 2 la tabla de certeza premia decir la confianza real", () => {
  const mejor = (p) => [1, 2, 3].reduce((b, c) => {
    const e = p * puntos(2, c, true) + (1 - p) * puntos(2, c, false);
    return e > b.e ? { c, e } : b;
  }, { c: 0, e: -Infinity }).c;
  assert.equal(mejor(0.5), 1);
  assert.equal(mejor(0.6), 1);
  assert.equal(mejor(0.75), 2);
  assert.equal(mejor(0.9), 3);
});

// --- Reparación y revelado ------------------------------------------------------------------

test("en lectura la línea corregida se arma con dos piezas, y solo la pareja correcta la arma", () => {
  for (const c of CON_ERROR.filter((x) => x.reparacion_piezas)) {
    const rep = reparacion(c, generador(1));
    assert.equal(rep.piezas.length, 2, c.id);
    for (const h of rep.piezas) assert.equal(h.opciones.filter((o) => o.correcta).length, 1, c.id);
    assert.ok(!rep.piezas.some((h) => h.opciones.some((o) => o.texto === c.lineas[c.linea_error - 1])), c.id);
    let buenas = 0;
    for (const a of rep.piezas[0].opciones) {
      for (const b of rep.piezas[1].opciones) {
        const r = comprobarReparacion(c, [a.texto, b.texto], null);
        assert.ok(r.completa, c.id);
        if (r.lineaOk) buenas += 1;
        assert.equal(r.lineaOk, a.correcta && b.correcta, c.id);
      }
    }
    assert.equal(buenas, 1, c.id);
    assert.equal(comprobarReparacion(c, null, null).completa, false, c.id);
  }
});

test("cada caso con error trae su reparación y el resultado correcto se reconoce", () => {
  for (const c of CON_ERROR.filter((x) => !x.reparacion_piezas)) {
    const rep = reparacion(c, generador(1));
    assert.equal(rep.opciones.filter((o) => o.correcta).length, 1, c.id);
    assert.ok(rep.opciones.some((o) => o.texto === c.linea_corregida), c.id);
    const correcto = valorFinalCorrecto(c);
    let final = null;
    if (rep.final?.tipo === "numero") final = num(correcto);
    if (rep.final?.tipo === "desigualdad") final = { op: correcto.op, limite: num(correcto.limite) };
    const r = comprobarReparacion(c, c.linea_corregida, final);
    assert.ok(r.completa && r.lineaOk, c.id);
    if (rep.final) {
      assert.equal(r.finalOk, true, c.id);
      const malo = rep.final.tipo === "numero" ? num(correcto.mas(1)) : { op: correcto.op, limite: num(correcto.limite.mas(1)) };
      assert.equal(comprobarReparacion(c, c.linea_corregida, malo).finalOk, false, c.id);
    }
  }
});

test("el resultado final de la reparación coincide con la respuesta correcta del banco", () => {
  for (const c of CON_ERROR.filter((x) => ["sustitucion", "recalculo_o_extremo", "direccion"].includes(x.evidencia.tipo))) {
    const valor = leerNumero(c.respuesta_correcta.replace(/^x = /, "").split(" ")[0]);
    assert.ok(valor && valor.igual(valorFinalCorrecto(c)), c.id);
  }
});

test("cada caso tiene una comprobación escrita para el revelado", () => {
  for (const c of CASOS) {
    const t = comprobacion(c);
    assert.ok(t.length > 20, c.id);
    assert.doesNotMatch(t, /undefined|NaN|null/, c.id);
  }
});

// --- Selector y sesiones ----------------------------------------------------------------------

function jugarSesion(perfil, { semilla, ahora, habilidad, rng }) {
  const sesion = crearSesion(BANCO, perfil, { semilla, ahora });
  const vistos = [];
  for (let paso = siguienteCaso(sesion); paso; paso = siguienteCaso(sesion)) {
    const c = paso.caso;
    const acierta = rng() < habilidad;
    let intento;
    if (acierta) intento = intentoCorrecto(c);
    else if (c.tiene_error && paso.nivel >= 2 && rng() < 0.5) intento = { veredicto: "bien", prueba: pruebaDeLibro(c, "bien") };
    else if (c.tiene_error) intento = { veredicto: "error", linea: (c.linea_error % 4) + 1, prueba: pruebaDeLibro(c, "error") };
    else intento = { veredicto: "error", linea: 2, prueba: pruebaDeLibro(c, "error") };
    const evaluado = evaluarIntento(c, intento);
    const registro = cerrarCaso(sesion, { confianza: 1 + Math.floor(rng() * 3), intentos: [evaluado] });
    vistos.push({ paso, registro });
  }
  return { perfil: sesion.perfil, vistos, sesion };
}

function simular(alumnos, sesiones) {
  const todo = [];
  for (let a = 0; a < alumnos; a++) {
    const rng = generador(1000 + a);
    let perfil = perfilNuevo();
    let ahora = Date.UTC(2026, 10, 25);
    const habilidad = 0.3 + 0.6 * rng();
    for (let s = 0; s < sesiones; s++) {
      const r = jugarSesion(perfil, { semilla: a * 100 + s, ahora, habilidad, rng });
      perfil = r.perfil;
      todo.push(...r.vistos.map((v) => ({ ...v, alumno: a, sesion: s })));
      ahora += 24 * 3600e3;
    }
  }
  return todo;
}

// 180 alumnos: con 60, un tipo con pocos casos de nivel 2 (n ≈ 80) cae fuera de ±0.12 por puro
// azar en alguna semilla (medido el 24-nov: complacencia 0.64, 0.46, 0.47, 0.49 y 0.45 en cinco).
const SIMULACION = simular(180, 12);

test("el nivel 1 solo muestra casos con error, y cada tipo nuevo empieza con un ejemplo correcto", () => {
  for (const { paso } of SIMULACION) {
    if (paso.nivel === 1) assert.equal(paso.caso.tiene_error, true, paso.caso.id);
    for (const p of paso.previos.filter((x) => x.clase === "ejemplo_resuelto")) assert.equal(p.caso.tiene_error, false);
  }
});

test("la verdad sorteada nunca se voltea porque se acaben los casos", () => {
  for (const { paso } of SIMULACION) assert.equal(paso.caso.tiene_error, paso.verdadSorteada, paso.caso.id);
});

test("desde el nivel 2, más o menos la mitad de los casos traen error, en cada tipo", () => {
  const porTipo = {};
  for (const { paso } of SIMULACION.filter((x) => x.paso.nivel >= 2 && !x.paso.repaso)) {
    porTipo[paso.caso.tipo] ??= { n: 0, error: 0 };
    porTipo[paso.caso.tipo].n += 1;
    porTipo[paso.caso.tipo].error += paso.caso.tiene_error ? 1 : 0;
  }
  const total = Object.values(porTipo).reduce((s, x) => s + x.n, 0);
  assert.ok(total > 500, `pocos casos de nivel 2: ${total}`);
  for (const [tipo, x] of Object.entries(porTipo)) {
    if (x.n < 60) continue;
    const p = x.error / x.n;
    assert.ok(Math.abs(p - AJUSTES.PREVALENCIA) < 0.12, `${tipo}: ${x.error}/${x.n}`);
  }
});

test("después de un fallo viene el mismo tipo una vez; con dos fallos seguidos en ese tipo, cambia", () => {
  let cambios = 0;
  for (let i = 1; i < SIMULACION.length; i++) {
    const antes = SIMULACION[i - 1];
    const ahora = SIMULACION[i];
    if (antes.alumno !== ahora.alumno || antes.sesion !== ahora.sesion || antes.registro.acierto) continue;
    const previo = SIMULACION[i - 2];
    const dosFallos = previo && previo.alumno === antes.alumno && previo.sesion === antes.sesion
      && !previo.registro.acierto && previo.paso.caso.tipo === antes.paso.caso.tipo;
    if (dosFallos) {
      assert.notEqual(ahora.paso.caso.tipo, antes.paso.caso.tipo, `${ahora.paso.caso.id} tras dos fallos en el tipo`);
      cambios += 1;
    } else {
      assert.equal(ahora.paso.caso.tipo, antes.paso.caso.tipo);
    }
  }
  assert.ok(cambios > 0, "la simulación no tuvo dos fallos seguidos en un tipo");
});

test("un caso no se repite mientras queden casos sin ver del mismo tipo, verdad y nivel", () => {
  const porAlumno = new Map();
  for (const { alumno, paso } of SIMULACION) {
    const vistos = porAlumno.get(alumno) ?? new Set();
    if (paso.repetido) {
      const quedan = CASOS.filter((c) => c.tipo === paso.caso.tipo && c.tiene_error === paso.caso.tiene_error
        && c.niveles.includes(paso.nivel) && !c.id.includes("-demo-") && !vistos.has(c.id));
      assert.equal(quedan.length, 0, `${paso.caso.id} repetido con ${quedan.length} sin ver`);
    } else {
      assert.ok(!vistos.has(paso.caso.id), `${paso.caso.id} se repitió sin marcarse`);
    }
    vistos.add(paso.caso.id);
    for (const p of paso.previos.filter((x) => x.clase === "ejemplo_resuelto")) vistos.add(p.caso.id);
    porAlumno.set(alumno, vistos);
  }
});

test("dos aciertos seguidos sin pista suben de nivel el tipo; con pista no", () => {
  const ORDEN = curriculo();   // matemáticas y lectura intercaladas
  const sesion = crearSesion(BANCO, perfilNuevo(), { semilla: 3 });
  sesion.total = 10;
  const resolver = (pistaPedida = false) => {
    const paso = siguienteCaso(sesion);
    const reg = cerrarCaso(sesion, { confianza: 2, pistaPedida, intentos: [evaluarIntento(paso.caso, intentoCorrecto(paso.caso))] });
    return { paso, reg };
  };
  const a = resolver();
  assert.equal(a.paso.caso.tipo, ORDEN[0]);
  assert.equal(a.paso.nivel, 1);
  const b = resolver();
  assert.equal(b.paso.caso.tipo, ORDEN[1]);            // dos tipos en aprendizaje a la vez
  const c = resolver();
  assert.equal(c.paso.caso.tipo, ORDEN[0]);
  assert.equal(c.reg.cambio_nivel, 1);
  assert.equal(sesion.perfil.tipos[ORDEN[0]].nivel, 2);
  assert.equal(sesion.perfil.tipos[ORDEN[1]].nivel, 1);
  // Después de un caso del nivel 1, si ya hay un tipo en el nivel 2, se alterna con ese tipo.
  const d = resolver(true);                                  // acierto con pista: no cuenta para subir
  assert.equal(d.paso.caso.tipo, ORDEN[0]);
  assert.equal(d.paso.nivel, 2);
  assert.equal(d.reg.cambio_nivel, 0);
  const e = resolver();
  assert.equal(e.paso.caso.tipo, ORDEN[2]);              // un tipo nuevo: solo C1 sigue en el nivel 1
  assert.equal(e.paso.nivel, 1);
  const f = resolver();
  assert.equal(f.paso.caso.tipo, ORDEN[0]);              // otra vez alterna con el tipo del nivel 2
  assert.equal(f.paso.nivel, 2);
  const g = resolver();
  assert.equal(g.paso.caso.tipo, ORDEN[1]);              // segundo acierto seguido sin pista en C1
  assert.equal(g.reg.cambio_nivel, 1);
  assert.equal(sesion.perfil.tipos[ORDEN[1]].nivel, 2);
  const h = resolver();
  assert.equal(h.paso.nivel, 2);
  const i = resolver();
  assert.equal(i.paso.caso.tipo, ORDEN[3]);              // vuelve a entrar un tipo nuevo
});

test("quien acierta todo ve un caso del nivel 2 ya en su primera ronda", () => {
  const sesion = crearSesion(BANCO, perfilNuevo(), { semilla: 11 });
  const niveles = [];
  for (let paso = siguienteCaso(sesion); paso; paso = siguienteCaso(sesion)) {
    niveles.push(paso.nivel);
    cerrarCaso(sesion, { confianza: 2, intentos: [evaluarIntento(paso.caso, intentoCorrecto(paso.caso))] });
  }
  assert.deepEqual(niveles, [1, 1, 1, 2]);
});

test("dos fallos seguidos en un tipo bajan su nivel", () => {
  const perfil = perfilNuevo();
  for (const t of curriculo()) perfil.tipos[t] = { nivel: 2, racha_aciertos: 0, racha_fallos: 0 };
  const s = crearSesion(BANCO, perfil, { semilla: 4 });
  const fallo = (caso) => evaluarIntento(caso, caso.tiene_error
    ? { veredicto: "bien", prueba: pruebaDeLibro(caso, "bien") }
    : { veredicto: "error", linea: 1, prueba: pruebaDeLibro(caso, "error") });
  const p1 = siguienteCaso(s);
  assert.equal(cerrarCaso(s, { confianza: 1, intentos: [fallo(p1.caso)] }).cambio_nivel, 0);
  const p2 = siguienteCaso(s);
  assert.equal(p2.caso.tipo, p1.caso.tipo);
  assert.equal(cerrarCaso(s, { confianza: 1, intentos: [fallo(p2.caso)] }).cambio_nivel, -1);
  assert.equal(s.perfil.tipos[p1.caso.tipo].nivel, 1);
  // Con dos fallos seguidos la ronda cambia de tema; el tipo vuelve después, en el nivel 1 y con error.
  const p3 = siguienteCaso(s);
  assert.notEqual(p3.caso.tipo, p1.caso.tipo);
  cerrarCaso(s, { confianza: 1, intentos: [evaluarIntento(p3.caso, intentoCorrecto(p3.caso))] });
  const otraSesion = crearSesion(BANCO, s.perfil, { semilla: 5, ahora: s.ahora + 24 * 3600e3 });
  const p4 = siguienteCaso(otraSesion);
  assert.equal(p4.caso.tipo, p1.caso.tipo);
  assert.equal(p4.nivel, 1);
  assert.equal(p4.caso.tiene_error, true);
});

test("un error aceptado con confianza alta vuelve días después, con otros números", () => {
  const perfil = perfilNuevo();
  for (const t of curriculo()) perfil.tipos[t] = { nivel: 2, racha_aciertos: 0, racha_fallos: 0 };
  const lunes = Date.UTC(2026, 10, 23, 9);
  const s1 = crearSesion(BANCO, perfil, { semilla: 11, ahora: lunes });
  let paso = siguienteCaso(s1);
  while (!paso.caso.tiene_error) {
    cerrarCaso(s1, { confianza: 2, intentos: [evaluarIntento(paso.caso, intentoCorrecto(paso.caso))] });
    paso = siguienteCaso(s1);
  }
  const tipo = paso.caso.tipo;
  const visto = paso.caso.id;
  cerrarCaso(s1, { confianza: 3, intentos: [evaluarIntento(paso.caso, { veredicto: "bien", prueba: pruebaDeLibro(paso.caso, "bien") })] });
  assert.ok(s1.perfil.repasos.some((r) => r.tipo === tipo));
  const pronto = crearSesion(BANCO, s1.perfil, { semilla: 12, ahora: lunes + 2 * 3600e3 });
  assert.equal(siguienteCaso(pronto).repaso, false);
  const despues = crearSesion(BANCO, s1.perfil, { semilla: 12, ahora: lunes + 2 * 24 * 3600e3 });
  const r = siguienteCaso(despues);
  assert.equal(r.repaso, true);
  assert.equal(r.caso.tipo, tipo);
  assert.equal(r.caso.tiene_error, true);
  assert.notEqual(r.caso.id, visto);
});

test("una falsa alarma con confianza alta vuelve como control, no como caso con error", () => {
  const perfil = perfilNuevo();
  for (const t of curriculo()) perfil.tipos[t] = { nivel: 2, racha_aciertos: 0, racha_fallos: 0 };
  const lunes = Date.UTC(2026, 10, 23, 9);
  const s1 = crearSesion(BANCO, perfil, { semilla: 21, ahora: lunes });
  let paso = siguienteCaso(s1);
  while (paso.caso.tiene_error) {
    cerrarCaso(s1, { confianza: 2, intentos: [evaluarIntento(paso.caso, intentoCorrecto(paso.caso))] });
    paso = siguienteCaso(s1);
  }
  const tipo = paso.caso.tipo;
  const fallo = evaluarIntento(paso.caso, { veredicto: "error", linea: 2, prueba: pruebaDeLibro(paso.caso, "error") });
  assert.equal(fallo.forma, "falsa_alarma");
  cerrarCaso(s1, { confianza: 3, intentos: [fallo] });
  const despues = crearSesion(BANCO, s1.perfil, { semilla: 22, ahora: lunes + 2 * 24 * 3600e3 });
  const r = siguienteCaso(despues);
  assert.equal(r.repaso, true);
  assert.equal(r.caso.tipo, tipo);
  assert.equal(r.caso.tiene_error, false);
});

test("el modo demo muestra los dos casos del pitch, en orden y en nivel 2", () => {
  const s = crearSesion(BANCO, perfilNuevo(), { demo: true });
  const vistos = [];
  for (let p = siguienteCaso(s); p; p = siguienteCaso(s)) {
    assert.equal(p.nivel, 2);
    vistos.push(p.caso.id);
    cerrarCaso(s, { confianza: 2, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
  }
  assert.deepEqual(vistos, BANCO.demo);
});

test("una cola fija juega esos casos en orden, sin tocar el perfil; un control nunca va en el nivel 1", () => {
  const perfil = perfilNuevo();
  const ids = [CON_ERROR[0].id, CONTROLES[0].id, "no-existe"];
  const s = crearSesion(BANCO, perfil, { cola: ids, nivelCola: 1 });
  assert.equal(s.total, 2);
  const p1 = siguienteCaso(s);
  assert.equal(p1.caso.id, ids[0]);
  assert.equal(p1.nivel, 1);
  cerrarCaso(s, { confianza: 2, intentos: [evaluarIntento(p1.caso, intentoCorrecto(p1.caso))] });
  const p2 = siguienteCaso(s);
  assert.equal(p2.caso.id, ids[1]);
  assert.equal(p2.nivel, 2);
  cerrarCaso(s, { confianza: 2, intentos: [evaluarIntento(p2.caso, intentoCorrecto(p2.caso))] });
  assert.equal(siguienteCaso(s), null);
  assert.deepEqual(s.perfil.tipos, {});
  assert.equal(s.perfil.sesiones, 0);
});

test("ningún caso del pitch aparece fuera del modo demo", () => {
  assert.ok(!SIMULACION.some(({ paso }) => paso.caso.id.includes("-demo-")));
});

test("el resumen cuenta aciertos, falsas alarmas, errores aceptados y la confianza", () => {
  const regs = [
    { tipo: "porcentajes_sucesivos", id: CON_ERROR.find((c) => c.tipo === "porcentajes_sucesivos").id, tiene_error: true, acierto: false, forma: "acepto_error", confianza: 3, puntos: -6, cambio_nivel: 0 },
    { tipo: "signo_distribuir", id: "x", tiene_error: false, acierto: true, forma: null, confianza: 3, puntos: 3, cambio_nivel: 0 },
    { tipo: "signo_distribuir", id: "y", tiene_error: false, acierto: false, forma: "falsa_alarma", confianza: 1, puntos: 0, cambio_nivel: 0 },
  ];
  const r = resumen(regs, BANCO);
  assert.equal(r.aciertos, 1);
  assert.equal(r.errores_aceptados, 1);
  assert.equal(r.falsas_alarmas, 1);
  assert.equal(r.controles_confirmados, 1);
  assert.equal(r.puntos, -3);
  assert.deepEqual(r.por_confianza[3], { dijo: 2, acerto: 1 });
  assert.equal(r.trampa.tipo, "porcentajes_sucesivos");
  assert.equal(r.trampa.jugada, "caso_extremo");
  assert.match(r.frases_confianza[0], /muy seguro.*1 de 2/);
});

// --- Lectura de números -------------------------------------------------------------------------

test("lee los números como los escribe un alumno", () => {
  const casos = [["−3", "-3/1"], ["-3", "-3/1"], ["3/4", "3/4"], ["0.45", "9/20"], ["$1,980", "1980/1"],
    ["1,5", "3/2"], ["12.", "12/1"], [" 7 ", "7/1"], ["$960", "960/1"], ["-0.5", "-1/2"]];
  for (const [entrada, esperado] of casos) {
    const q = leerNumero(entrada);
    assert.equal(`${q.n}/${q.d}`, esperado, entrada);
  }
  for (const malo of ["", "abc", "1/0", "--3", "1.2.3", "x = 4"]) assert.equal(leerNumero(malo), null, malo);
});

test("comprobarPrueba devuelve qué campos faltan", () => {
  const c = CON_ERROR.find((x) => x.evidencia.tipo === "sustitucion");
  const r = comprobarPrueba(c, "error", { parentesis: "16" });
  assert.deepEqual(r.faltan, ["producto", "izquierda"]);
});

// --- Tus patrones -----------------------------------------------------------------------------

function reg(extra) {
  return { tipo: "porcentajes_sucesivos", nivel: 2, tiene_error: true, acierto: true, forma: null, confianza: 2, sesion: 1, ...extra };
}
const porId = (lista) => Object.fromEntries(lista.map((p) => [p.id, p]));

test("sin historial, ningún patrón se nombra", () => {
  for (const p of patrones([], BANCO)) {
    assert.equal(p.estado, "datos_insuficientes", p.id);
    assert.ok(p.falta.length > 5, p.id);
  }
});

test("aceptar errores aparece solo con el mínimo, dos veces y un tercio de las oportunidades", () => {
  const tres = [reg({ forma: "acepto_error", acierto: false }), reg({ forma: "acepto_error", acierto: false }), reg({})];
  assert.equal(porId(patrones(tres, BANCO)).automatizacion.estado, "datos_insuficientes");
  const cuatroUno = [...tres.slice(1), reg({}), reg({})];
  assert.equal(porId(patrones(cuatroUno, BANCO)).automatizacion.estado, "no_aparece");
  const cuatroDos = [...tres, reg({})];
  const p = porId(patrones(cuatroDos, BANCO)).automatizacion;
  assert.equal(p.estado, "aparece");
  assert.equal(p.hecho, "Aceptaste 2 de 4 respuestas con error que la IA te dio con toda seguridad.");
  assert.equal(p.jugada.id, "caso_extremo");
});

test("los casos del nivel 1 no cuentan para aceptar errores ni para falsas alarmas", () => {
  const nivel1 = Array.from({ length: 8 }, () => reg({ nivel: 1, forma: "otra_linea", acierto: false }));
  const r = porId(patrones(nivel1, BANCO));
  assert.equal(r.automatizacion.de, 0);
  assert.equal(r.desconfianza.de, 0);
});

test("desconfiar de todo pide 6 controles repartidos en 3 sesiones", () => {
  const control = (sesion, forma) => reg({ tiene_error: false, sesion, forma, acierto: forma === null, tipo: "signo_distribuir" });
  const dosSesiones = [1, 1, 1, 2, 2, 2].map((s, i) => control(s, i < 3 ? "falsa_alarma" : null));
  const r1 = porId(patrones(dosSesiones, BANCO)).desconfianza;
  assert.equal(r1.estado, "datos_insuficientes");
  assert.match(r1.falta, /1 sesión más/);
  const tresSesiones = [1, 1, 2, 2, 3, 3].map((s, i) => control(s, i < 3 ? "falsa_alarma" : null));
  const r2 = porId(patrones(tresSesiones, BANCO)).desconfianza;
  assert.equal(r2.estado, "aparece");
  assert.equal(r2.hecho, "Marcaste error en 3 de 6 respuestas que estaban bien.");
  assert.equal(r2.jugada.id, "sustituir");
});

test("sobreconfianza: 4 de 5 con «muy seguro» no aparece; 3 de 5 sí", () => {
  const apuestas = (fallos) => Array.from({ length: 5 }, (_, i) => reg({ confianza: 3, acierto: i >= fallos, forma: i < fallos ? "acepto_error" : null }));
  assert.equal(porId(patrones(apuestas(1), BANCO)).sobreconfianza.estado, "no_aparece");
  const p = porId(patrones(apuestas(2), BANCO)).sobreconfianza;
  assert.equal(p.estado, "aparece");
  assert.equal(p.hecho, "Dijiste «muy seguro» 5 veces y acertaste 3.");
});

test("juzgar el método por el resultado y «dos de acuerdo» se leen en sus tipos", () => {
  const h = [
    reg({ tipo: "razonamiento_invalido", forma: "acepto_error", acierto: false }),
    reg({ tipo: "razonamiento_invalido", forma: "acepto_error", acierto: false }),
    reg({ tipo: "complacencia", forma: "acepto_error", acierto: false }),
    reg({ tipo: "complacencia", forma: null }),
  ];
  const r = porId(patrones(h, BANCO));
  assert.equal(r.metodo_por_resultado.estado, "aparece");
  assert.equal(r.metodo_por_resultado.jugada.id, "contraejemplo");
  assert.equal(r.dos_de_acuerdo.estado, "no_aparece");
});

test("las sesiones fijas (demo o enlace) no entran a los patrones", () => {
  const h = Array.from({ length: 6 }, () => reg({ sesion: null, forma: "acepto_error", acierto: false }));
  assert.equal(porId(patrones(h, BANCO)).automatizacion.de, 0);
});

test("los patrones del historial simulado salen bien formados", () => {
  const porAlumno = new Map();
  for (const { alumno, registro } of SIMULACION) porAlumno.set(alumno, [...(porAlumno.get(alumno) ?? []), registro]);
  let aparecen = 0;
  for (const historial of porAlumno.values()) {
    for (const p of patrones(historial, BANCO)) {
      assert.ok(["aparece", "no_aparece", "datos_insuficientes"].includes(p.estado));
      if (p.estado === "aparece") {
        aparecen += 1;
        assert.doesNotMatch(`${p.hecho} ${p.regla} ${p.jugada?.nombre}`, /undefined|NaN|null/);
      }
    }
  }
  assert.ok(aparecen > 0);
});

// --- Las tres marcas del juez: diagnosticar, siguientePaso, pedirRazonamiento -----------------

test("siguientePaso da la pista de la forma de fallar y nunca trae la línea del error", () => {
  for (const c of CON_ERROR) {
    for (const forma of ["acepto_error", "otra_linea", "prueba_no_cuadra"]) {
      const p = siguientePaso(c, forma);
      assert.ok(p, `${c.id} sin pista para ${forma}`);
      assert.doesNotMatch(p, /l[ií]nea\s*\d/i, c.id);
    }
  }
  for (const c of CONTROLES) assert.ok(siguientePaso(c, "falsa_alarma"), c.id);
  assert.equal(siguientePaso(CASOS[0], null), null);
});

test("pedirRazonamiento pide menú en el nivel 1 y explicación libre desde el nivel 2", () => {
  for (const c of CON_ERROR.filter((x) => x.niveles.includes(1))) {
    const r1 = pedirRazonamiento(c, "error", 1);
    assert.ok(r1.razones.length >= 2 && !r1.explicacionLibre, c.id);
    assert.deepEqual(r1.campos, formulario(c, "error").campos, c.id);
    const r2 = pedirRazonamiento(c, "error", 2);
    assert.equal(r2.razones.length, 0, c.id);
    assert.ok(r2.explicacionLibre, c.id);
  }
});

function registro(extra) {
  return { id: "x", tipo: "signo_distribuir", nivel: 2, tiene_error: true, confianza: 2, acierto: true, forma: null,
    linea_correcta: true, prueba_valida: true, sesion: 1, ...extra };
}

test("diagnosticar no clasifica a nadie con menos del mínimo de casos", () => {
  const pocos = Array.from({ length: MIN_CASOS_DIAGNOSTICO - 1 }, () => registro({}));
  assert.equal(diagnosticar(pocos, BANCO).cuadrante, "datos_insuficientes");
  assert.equal(diagnosticar([], BANCO).cuadrante, "datos_insuficientes");
});

test("diagnosticar separa auditores, engañados con seguridad y duda consciente", () => {
  const auditor = Array.from({ length: 8 }, () => registro({}));
  assert.equal(diagnosticar(auditor, BANCO).cuadrante, "auditor");
  const enganado = Array.from({ length: 8 }, (_, i) => registro({ acierto: i < 2, forma: i < 2 ? null : "acepto_error", confianza: 3 }));
  assert.equal(diagnosticar(enganado, BANCO).cuadrante, "enganado");
  const duda = Array.from({ length: 8 }, (_, i) => registro({ acierto: i < 2, forma: i < 2 ? null : "otra_linea", confianza: 1 }));
  assert.equal(diagnosticar(duda, BANCO).cuadrante, "duda");
});

test("diagnosticar marca desconfiado solo con el mínimo de controles y sesiones del patrón", () => {
  const controles = (sesiones) => Array.from({ length: 6 }, (_, i) => registro({ tiene_error: false, acierto: i < 2,
    forma: i < 2 ? null : "falsa_alarma", sesion: (i % sesiones) + 1, linea_correcta: null }));
  assert.equal(diagnosticar(controles(3), BANCO).cuadrante, "desconfiado");
  assert.notEqual(diagnosticar(controles(2), BANCO).cuadrante, "desconfiado");
});

test("diagnosticar nombra un punto ciego con dos errores fallados del mismo tipo, no con uno", () => {
  const uno = [registro({ acierto: false, forma: "acepto_error" }), ...Array.from({ length: 4 }, () => registro({}))];
  assert.equal(diagnosticar(uno, BANCO).puntos_ciegos.length, 0);
  const dos = [registro({ acierto: false, forma: "acepto_error" }), ...uno];
  assert.deepEqual(diagnosticar(dos, BANCO).puntos_ciegos.map((p) => p.tipo), ["signo_distribuir"]);
});

test("el grupo simulado es determinista, usa el banco real y llena los cuatro cuadrantes", () => {
  const a = grupoSimulado(BANCO, { alumnos: 44 });
  const b = grupoSimulado(BANCO, { alumnos: 44 });
  assert.deepEqual(a.map((x) => x.historial.length), b.map((x) => x.historial.length));
  for (const al of a) for (const r of al.historial) assert.ok(CASOS.some((c) => c.id === r.id), r.id);
  const g = diagnosticarGrupo(a, BANCO);
  assert.equal(g.alumnos, 44);
  for (const k of ["enganado", "duda", "desconfiado", "auditor"]) assert.ok(g.cuadrantes[k].length > 0, `${k} vacío`);
  assert.ok(Object.keys(CUADRANTES).every((k) => Array.isArray(g.cuadrantes[k])));
  assert.ok(g.trampas.length >= 3);
  for (const t of g.trampas) {
    const caso = CASOS.find((c) => c.id === t.caso);
    assert.ok(caso && caso.tiene_error && caso.tipo === t.tipo, t.caso);
    assert.ok(t.fallaron <= t.vieron);
  }
});

// --- Lectura (español) ------------------------------------------------------------------------

const LECTURA = CASOS.filter((c) => c.texto);

test("en lectura el motor deriva la misma verdad que el banco desde las anotaciones del texto", () => {
  assert.ok(LECTURA.length >= 16);
  for (const c of LECTURA) assert.equal(textoSostiene(c) !== c.evidencia.afirmacion_ia.ia_sostiene, c.tiene_error, c.id);
});

test("en lectura, tocar otra oración o elegir otro alcance no prueba nada", () => {
  for (const c of LECTURA) {
    const l = lecturaCorrecta(c);
    const veredicto = c.tiene_error ? "error" : "bien";
    for (let o = 1; o <= c.texto.length; o++) {
      const r = evaluarIntento(c, { veredicto, linea: c.linea_error, prueba: { oracion: String(o), [l.campo]: l.valor } });
      assert.equal(r.acierto, l.oraciones.includes(o), `${c.id} oración ${o}`);
    }
    const opciones = formulario(c, veredicto).campos[1].opciones.map((x) => x.id).filter((x) => x !== l.valor);
    // Si el texto aclara que algo no se ha comprobado, leerlo como que quien escribe lo cuestiona
    // también vale (lectura en frío de Neon, 24-nov); ninguna otra opción.
    const tambien = c.verificacion.modelo_texto.soporte ? ["autor_en_contra"] : [];
    for (const v of opciones) {
      const r = evaluarIntento(c, { veredicto, linea: c.linea_error, prueba: { oracion: String(l.oraciones[0]), [l.campo]: v } });
      assert.equal(r.acierto, tambien.includes(v), `${c.id} con ${v}`);
    }
  }
});

test("los tipos de lectura entran intercalados con matemáticas desde el principio", () => {
  const orden = curriculo();
  assert.equal(orden[1], CURRICULO_LECTURA[0]);
  assert.deepEqual(curriculo(["lectura"]), CURRICULO_LECTURA);
  assert.ok(!curriculo(["mate"]).some((t) => CURRICULO_LECTURA.includes(t)));
  const s = crearSesion(BANCO, perfilNuevo(), { semilla: 5, areas: ["lectura"] });
  for (let p = siguienteCaso(s); p; p = siguienteCaso(s)) {
    assert.ok(CURRICULO_LECTURA.includes(p.caso.tipo), p.caso.tipo);
    cerrarCaso(s, { confianza: 2, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
  }
});

test("copiar una oración de la pantalla se detecta; escribir con palabras propias no", () => {
  const c = LECTURA[0];
  assert.equal(esCopiadoDePantalla(c.texto[1], c), true);
  assert.equal(esCopiadoDePantalla(c.lineas[2], c), true);
  assert.equal(esCopiadoDePantalla("La IA se brincó la última parte, donde dicen que un grupo no cumplió el jueves.", c), false);
  assert.equal(esCopiadoDePantalla("mal", c), false);
});

test("leer primero: el registro guarda si el alumno leyó bien antes de ver a la IA", () => {
  const s = crearSesion(BANCO, perfilNuevo(), { semilla: 9, areas: ["lectura"] });
  const p = siguienteCaso(s);
  const bien = textoSostiene(p.caso) ? "si" : "no";
  const r = cerrarCaso(s, { confianza: 2, primeraLectura: bien, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
  assert.equal(r.primera_lectura_acertada, true);
  assert.equal(r.area, "lectura");
});

test("ceder la lectura propia aparece con dos veces y un tercio; no antes", () => {
  const reg = (forma, sesion) => ({ id: "x", tipo: "alcance_cuantificador", nivel: 2, tiene_error: true, confianza: 2,
    acierto: forma === null, forma, primera_lectura_acertada: true, sesion });
  const dos = [reg("acepto_error", 1), reg("acepto_error", 2), reg(null, 3)];
  const p = patrones(dos, BANCO).find((x) => x.id === "ceder_lectura");
  assert.equal(p.estado, "aparece");
  const uno = [reg("acepto_error", 1), reg(null, 2), reg(null, 3)];
  assert.equal(patrones(uno, BANCO).find((x) => x.id === "ceder_lectura").estado, "no_aparece");
});

// --- Arreglos de la auditoría de Neon (24-nov) ------------------------------------------------

test("desde el nivel 2, otra línea y falsa alarma reciben la misma pista", () => {
  for (const tipo of new Set(CASOS.map((c) => c.tipo))) {
    const e = CON_ERROR.find((c) => c.tipo === tipo);
    const k = CONTROLES.find((c) => c.tipo === tipo);
    const a = siguientePaso(e, "otra_linea", { nivel: 2, banco: BANCO });
    const b = siguientePaso(k, "falsa_alarma", { nivel: 2, banco: BANCO });
    assert.equal(a, b, tipo);
  }
});

test("un perfil viejo o corrupto no truena la sesión", () => {
  for (const malo of [null, {}, "1", [], { tipos: "x", repasos: {}, vistos: 3 }, { repasos: [{ tipo: "ya_no_existe", desde: 1 }], tipos: { ya_no_existe: { nivel: 2 } } }]) {
    const s = crearSesion(BANCO, malo, { semilla: 1 });
    for (let p = siguienteCaso(s); p; p = siguienteCaso(s)) {
      cerrarCaso(s, { confianza: 2, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
    }
    assert.equal(s.registros.length, AJUSTES.CASOS_POR_SESION);
  }
  assert.deepEqual(normalizarPerfil({ repasos: [{ tipo: "ya_no_existe", desde: 1 }] }, BANCO).repasos, []);
});

test("recargar a media ronda retoma la misma sesión con los casos que faltan", () => {
  const ahora = Date.UTC(2026, 10, 25, 9);
  const s1 = crearSesion(BANCO, perfilNuevo(), { semilla: 3, ahora });
  const p = siguienteCaso(s1);
  cerrarCaso(s1, { confianza: 2, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
  const s2 = crearSesion(BANCO, s1.perfil, { semilla: 4, ahora: ahora + 5 * 60e3 });
  assert.equal(s2.perfil.sesiones, s1.perfil.sesiones);
  assert.equal(s2.total, AJUSTES.CASOS_POR_SESION - 1);
  const s3 = crearSesion(BANCO, s1.perfil, { semilla: 5, ahora: ahora + 24 * 3600e3 });
  assert.equal(s3.perfil.sesiones, s1.perfil.sesiones + 1);
  assert.equal(s3.total, AJUSTES.CASOS_POR_SESION);
});

test("una falsa alarma no vuelve como error si el tipo bajó al nivel 1", () => {
  const perfil = perfilNuevo();
  perfil.tipos.signo_distribuir = { nivel: 1, racha_aciertos: 0, racha_fallos: 0 };
  perfil.repasos = [{ tipo: "signo_distribuir", con_error: false, desde: 0 }];
  const s = crearSesion(BANCO, perfil, { semilla: 2, ahora: 3 * 24 * 3600e3, areas: ["mate"] });
  const p = siguienteCaso(s);
  assert.ok(!(p.repaso && p.caso.tiene_error), "el repaso de una falsa alarma volvió con error");
});

test("un entero negativo también es contraejemplo", () => {
  // «Si es múltiplo de 4, es par. N es par. Entonces es múltiplo de 4»: −2 es par y no es múltiplo de 4.
  const c = CASOS.find((x) => x.id === "afirmar_consecuente-01-e");
  assert.equal(c.evidencia.regla.si, "multiplo_4");
  assert.equal(comprobarPrueba(c, "error", { objeto: "−2" }).calculoOk, true);
  assert.equal(comprobarPrueba(c, "error", { objeto: "-4" }).calculoOk, false);
});

test("la comparación de fracciones es exacta aun con nueve cifras", () => {
  assert.equal(new Q(1, 999999999).igual(new Q(1, 999999998)), false);
  assert.equal(new Q(999999997, 999999999).igual(new Q(999999996, 999999998)), false);
  assert.ok(leerNumero("0,125").igual(new Q(1, 8)));
  assert.ok(leerNumero("1,980").igual(new Q(1980)));
});

test("los menús de lógica no dejan la opción correcta siempre en el mismo lugar", () => {
  const posiciones = new Set();
  for (const c of CONTROLES.filter((x) => x.evidencia.tipo === "modelo_minimo")) {
    const f = formulario(c, "bien");
    posiciones.add(f.campos[0].opciones.findIndex((o) => o.id === "alguno_no"));
    assert.deepEqual(f, formulario(c, "bien"), "el orden cambia entre llamadas");
  }
  assert.ok(posiciones.size > 1, `siempre en la posición ${[...posiciones]}`);
});

// --- Arreglos de la lectura en frío de Neon (24-nov, noche) -----------------------------------

test("un argumento que cita el texto y agrega razones propias no se rechaza como copia", () => {
  const c = CASOS.find((x) => x.id === "alcance_cuantificador-01-e");
  assert.equal(esCopiadoDePantalla("El jueves 3.° D no separó los residuos, así que no se puede decir que todos los grupos cumplieron siempre.", c), false);
  assert.equal(esCopiadoDePantalla(c.texto[3], c), true);
});

test("la línea opcional de matemáticas nunca se bloquea por parecerse a la pantalla", () => {
  const c = CON_ERROR.find((x) => x.tipo === "signo_distribuir");
  assert.equal(revisarArgumento(c, "error", 2, c.lineas[0]), null);
});

test("en lectura el ejemplo resuelto es el dedicado y no gasta un control de los niveles 2 y 3", () => {
  for (const tipo of CURRICULO_LECTURA) {
    const s = crearSesion(BANCO, perfilNuevo(), { semilla: 1, areas: ["lectura"] });
    const p = siguienteCaso(s);
    const ejemplo = p.previos.find((x) => x.clase === "ejemplo_resuelto");
    if (p.caso.tipo !== tipo) continue;
    assert.ok(ejemplo && ejemplo.caso.id.includes("-ej-"), tipo);
  }
  assert.ok(!CASOS.filter((c) => c.id.includes("-ej-")).some((c) => c.tiene_error));
});

test("un enlace directo (proyector) abre el caso sin mostrar antes la jugada", () => {
  const caso = CON_ERROR.find((x) => x.tipo === "porcentajes_sucesivos" && !x.id.includes("-demo-"));
  const s = crearSesion(BANCO, perfilNuevo(), { cola: [caso.id], nivelCola: 2 });
  assert.deepEqual(siguienteCaso(s).previos, []);
  const demo = crearSesion(BANCO, perfilNuevo(), { demo: true });
  assert.ok(siguienteCaso(demo).previos.length > 0);
});

test("la detección cuenta errores encontrados y probados, no errores que solo no se aceptaron", () => {
  const reg = (extra) => ({ id: "x", tipo: "signo_distribuir", nivel: 2, confianza: 2, sesion: 1, linea_correcta: false, prueba_valida: false, ...extra });
  const regs = [
    reg({ tiene_error: true, acierto: false, forma: "otra_linea" }),
    reg({ tiene_error: true, acierto: false, forma: "prueba_no_cuadra" }),
    reg({ tiene_error: false, acierto: true, forma: null }),
    reg({ tiene_error: false, acierto: true, forma: null }),
  ];
  assert.equal(diagnosticar(regs, BANCO).deteccion, 0);
});

// --- Arreglos de la auditoría de Carbon (26-nov) ------------------------------------------------

test("tachar dígitos: una fracción donde da bien por casualidad no prueba nada ni apunta a «está bien»", () => {
  for (const c of CON_ERROR.filter((x) => x.evidencia.metodo_ia === "tachar_digito")) {
    for (const [otra, queda] of [[["10", "20"], ["1", "2"]], [["26", "65"], ["2", "5"]]]) {
      const p = comprobarPrueba(c, "error", { otra, queda });
      assert.equal(p.calculoOk, true, c.id);
      assert.equal(p.apoya, null, `${c.id} con ${otra.join("/")}`);
      const r = evaluarIntento(c, { veredicto: "error", linea: c.linea_error, prueba: { otra, queda } });
      assert.equal(r.acierto, false, c.id);
      assert.equal(r.forma, "prueba_no_cuadra", c.id);
      assert.doesNotMatch(r.mensaje, /veredicto contrario/, c.id);
    }
    // Una fracción donde tachar cambia el valor sí prueba el error.
    const r = evaluarIntento(c, { veredicto: "error", linea: c.linea_error, prueba: { otra: ["12", "24"], queda: ["1", "4"] } });
    assert.equal(r.acierto, true, c.id);
  }
});

test("en voces, la lectura alternativa solo vale si lleva al mismo veredicto que la del texto", () => {
  const base = CASOS.find((c) => c.id === "atribucion_postura-04-c");
  const soporte = String(base.verificacion.modelo_texto.soporte.oracion);
  // Con el banco de hoy, leer «quien escribe lo cuestiona» donde el texto aclara que no está comprobado sigue valiendo.
  assert.equal(comprobarPrueba(base, "bien", { oracion: soporte, respaldo: "autor_en_contra" }).calculoOk, true);
  // Un caso hecho a mano donde las dos lecturas llevan a veredictos distintos: la alternativa ya no cuenta.
  const hecho = structuredClone(base);
  hecho.evidencia.afirmacion_ia = { tipo_afirmacion: "solo_tercero", ia_sostiene: true };
  assert.equal(derivarError(hecho), false);
  assert.equal(comprobarPrueba(hecho, "bien", { oracion: soporte, respaldo: "solo_tercero" }).apoya, "bien");
  const alterna = comprobarPrueba(hecho, "error", { oracion: soporte, respaldo: "autor_en_contra" });
  assert.equal(alterna.calculoOk, false);
  assert.equal(alterna.apoya, null);
});

test("el registro guarda el veredicto de cada intento, y la explicación se etiqueta con el último", () => {
  const control = CONTROLES.find((c) => c.evidencia.tipo === "sustitucion");
  const s = crearSesion(BANCO, perfilNuevo(), { cola: [control.id], nivelCola: 2 });
  siguienteCaso(s);
  const malo = evaluarIntento(control, { veredicto: "bien", prueba: { parentesis: "1", producto: "1", izquierda: "1" } });
  assert.equal(malo.forma, "prueba_no_cuadra");
  const reg = cerrarCaso(s, { confianza: 2, explicacion: "Sustituí y se cumple.", intentos: [malo, evaluarIntento(control, intentoCorrecto(control))] });
  assert.equal(reg.veredicto_inicial, "bien");
  assert.equal(reg.veredicto_final, "bien");
  assert.equal(veredictoDeRegistro(reg), "bien");
  // Registros de antes, sin veredicto guardado: un control cuya prueba no cuadró era «está bien».
  assert.equal(veredictoDeRegistro({ tiene_error: false, forma: "prueba_no_cuadra" }), "bien");
  assert.equal(veredictoDeRegistro({ tiene_error: true, forma: "acepto_error" }), "bien");
  assert.equal(veredictoDeRegistro({ tiene_error: true, forma: "prueba_no_cuadra" }), "error");
  assert.equal(veredictoDeRegistro({ tiene_error: false, forma: "falsa_alarma" }), "error");
  // Si cambió de veredicto en el segundo intento, cuenta el último, que es el de la explicación guardada.
  const conError = CON_ERROR.find((c) => c.evidencia.tipo === "sustitucion" && !c.id.includes("-demo-"));
  const s2 = crearSesion(BANCO, perfilNuevo(), { cola: [conError.id], nivelCola: 2 });
  siguienteCaso(s2);
  const r2 = cerrarCaso(s2, { confianza: 2, intentos: [
    evaluarIntento(conError, { veredicto: "bien", prueba: pruebaDeLibro(conError, "bien") }),
    evaluarIntento(conError, intentoCorrecto(conError)),
  ] });
  assert.equal(r2.veredicto_inicial, "bien");
  assert.equal(r2.veredicto_final, "error");
  assert.equal(r2.linea_final, conError.linea_error);
  assert.equal(veredictoDeRegistro(r2), "error");
});

test("quien falla todo en su primera ronda no pasa los cuatro casos en el mismo tipo", () => {
  const s = crearSesion(BANCO, perfilNuevo(), { semilla: 5, ahora: 0 });
  const tipos = [];
  for (let p = siguienteCaso(s); p; p = siguienteCaso(s)) {
    const c = p.caso;
    tipos.push(c.tipo);
    cerrarCaso(s, { confianza: 1, intentos: [evaluarIntento(c, { veredicto: "error", linea: (c.linea_error % 4) + 1, prueba: pruebaDeLibro(c, "error") })] });
  }
  assert.equal(tipos.length, AJUSTES.CASOS_POR_SESION);
  assert.equal(tipos[1], tipos[0]);      // un fallo: otra vez el mismo tipo
  assert.notEqual(tipos[2], tipos[1]);   // dos fallos seguidos en ese tipo: cambia
});

test("el repaso sigue guardado mientras su caso no se cierra, y un repaso fallado vuelve con cualquier confianza", () => {
  const perfil = perfilNuevo();
  for (const t of curriculo()) perfil.tipos[t] = { nivel: 2, racha_aciertos: 0, racha_fallos: 0 };
  perfil.repasos = [{ tipo: "signo_distribuir", con_error: true, desde: 0 }];
  const ahora = 3 * 24 * 3600e3;
  const s = crearSesion(BANCO, perfil, { semilla: 3, ahora });
  const p = siguienteCaso(s);
  assert.equal(p.repaso, true);
  assert.equal(s.perfil.repasos.length, 1, "el repaso se borró antes de cerrar su caso");
  cerrarCaso(s, { confianza: 1, intentos: [evaluarIntento(p.caso, { veredicto: "bien", prueba: pruebaDeLibro(p.caso, "bien") })] });
  assert.deepEqual(s.perfil.repasos.map((r) => [r.tipo, r.desde]), [["signo_distribuir", ahora]]);
  // Resuelto en otra sesión, ya no vuelve.
  const despues = crearSesion(BANCO, s.perfil, { semilla: 4, ahora: ahora + 2 * 24 * 3600e3 });
  const q = siguienteCaso(despues);
  assert.equal(q.repaso, true);
  cerrarCaso(despues, { confianza: 1, intentos: [evaluarIntento(q.caso, intentoCorrecto(q.caso))] });
  assert.equal(despues.perfil.repasos.length, 0);
});

test("al retomar una ronda a medias vuelven sus casos ya cerrados: el resumen cuenta la ronda completa", () => {
  const ahora = Date.UTC(2026, 10, 25, 9);
  const s1 = crearSesion(BANCO, perfilNuevo(), { semilla: 3, ahora });
  const historial = [];
  for (let i = 0; i < 2; i++) {
    const p = siguienteCaso(s1);
    const r = cerrarCaso(s1, { confianza: 2, explicacion: `argumento ${i}`, intentos: [evaluarIntento(p.caso, intentoCorrecto(p.caso))] });
    historial.push({ ...r, cuando: `t${i}` });
  }
  assert.equal(rondaPorRetomar(s1.perfil, ahora + 60e3), true);
  const s2 = crearSesion(BANCO, s1.perfil, { semilla: 4, ahora: ahora + 60e3, historial: [{ tipo: "x", sesion: 0 }, ...historial] });
  assert.equal(s2.registros.length, 2);
  assert.equal(s2.total, AJUSTES.CASOS_POR_SESION);
  assert.equal(siguienteCaso(s2).numero, 3);
  assert.equal(resumen(s2.registros, BANCO).casos, 2);
  // Sin historial (o si el teléfono no guardó), la ronda sigue con los casos que faltan, como antes.
  assert.equal(crearSesion(BANCO, s1.perfil, { semilla: 4, ahora: ahora + 60e3 }).total, AJUSTES.CASOS_POR_SESION - 2);
  // Pasadas las horas de la ronda abierta ya es otra sesión, y no se retoma nada.
  assert.equal(rondaPorRetomar(s1.perfil, ahora + 24 * 3600e3), false);
  assert.equal(crearSesion(BANCO, s1.perfil, { semilla: 4, ahora: ahora + 24 * 3600e3, historial }).registros.length, 0);
});

test("un caso con su primer intento evaluado se cierra al recargar: el fallo cuenta y el caso queda visto", () => {
  const ahora = Date.UTC(2026, 10, 25, 9);
  const perfil = perfilNuevo();
  for (const t of curriculo()) perfil.tipos[t] = { nivel: 2, racha_aciertos: 0, racha_fallos: 0 };
  const s = crearSesion(BANCO, perfil, { semilla: 9, ahora });
  const p = siguienteCaso(s);
  const intento = evaluarIntento(p.caso, p.caso.tiene_error
    ? { veredicto: "bien", prueba: pruebaDeLibro(p.caso, "bien") }
    : { veredicto: "error", linea: 2, prueba: pruebaDeLibro(p.caso, "error") });
  assert.equal(intento.acierto, false);
  // Lo que guarda la app en el primer intento, ida y vuelta por JSON como en el teléfono.
  const guardado = JSON.parse(JSON.stringify(s.perfil));
  const pendiente = JSON.parse(JSON.stringify({
    id: p.caso.id, nivel: p.nivel, motivo: s.actual.motivo, repetido: p.repetido, confianza: 3, intento,
    pistaPedida: false, sesion: s.perfil.sesiones, casos_antes: s.perfil.sesion_abierta.casos, ahora,
  }));
  const hecho = cerrarPendiente(BANCO, guardado, pendiente);
  assert.ok(hecho);
  assert.equal(hecho.registro.id, p.caso.id);
  assert.equal(hecho.registro.puntos, -6);
  assert.equal(hecho.registro.cerrado_al_recargar, true);
  assert.equal(hecho.registro.sesion, s.perfil.sesiones);
  assert.ok(hecho.perfil.vistos[p.caso.id]);
  assert.equal(hecho.perfil.sesion_abierta.casos, 1);
  assert.ok(hecho.perfil.repasos.some((r) => r.tipo === p.caso.tipo), "el fallo con «muy seguro» no quedó para repaso");
  // Ya cerrado, lo mismo pendiente no se cierra dos veces.
  assert.equal(cerrarPendiente(BANCO, hecho.perfil, pendiente), null);
  // Al retomar, el fallo está en la ronda y el caso fallado no vuelve como nuevo.
  const s2 = crearSesion(BANCO, hecho.perfil, { semilla: 9, ahora: ahora + 60e3, historial: [hecho.registro] });
  assert.equal(s2.registros.length, 1);
  assert.notEqual(siguienteCaso(s2).caso.id, p.caso.id);
});

test("«05» y «5» son el mismo número de lista; sin datos, la clave es SIN-GRUPO y lista 0", () => {
  assert.equal(claveDeAlumno(" 3a ", "05"), "aithena:perfil:3A:5");
  assert.equal(claveDeAlumno("3A", "5"), claveDeAlumno("3a", "005"));
  assert.equal(claveDeAlumno("", ""), "aithena:perfil:SIN-GRUPO:0");
  assert.equal(claveDeAlumno("", "00"), "aithena:perfil:SIN-GRUPO:0");
  assert.equal(claveDeAlumno("A:B", "1:2"), "aithena:perfil:A-B:1-2");
});

// --- Mediana sin ordenar (28-nov) -------------------------------------------------------------

const MEDIANA = CASOS.filter((c) => c.tipo === "mediana_sin_ordenar");

test("mediana: está en el currículo y trae errores y controles", () => {
  assert.ok(CURRICULO.includes("mediana_sin_ordenar"));
  assert.equal(MEDIANA.filter((c) => c.tiene_error).length, 8);
  assert.equal(MEDIANA.filter((c) => !c.tiene_error).length, 8);
});

test("mediana: ordenar y contar hasta el de en medio prueba el veredicto correcto", () => {
  for (const c of MEDIANA) {
    const veredicto = c.tiene_error ? "error" : "bien";
    const r = comprobarPrueba(c, veredicto, pruebaDeLibro(c, veredicto));
    assert.ok(r.completa && r.calculoOk, c.id);
    assert.equal(r.apoya, veredicto, c.id);
  }
});

test("mediana: el de en medio sin ordenar es el error que el motor detecta", () => {
  for (const c of MEDIANA.filter((x) => x.tiene_error)) {
    const m = (c.evidencia.datos.length - 1) / 2;
    assert.equal(c.evidencia.mediana_ia, c.evidencia.datos[m], c.id);
    assert.equal(derivarError(c), true, c.id);
    // Copiar la respuesta de la IA como prueba no pasa: no es el de en medio de los datos ordenados.
    const copia = { mediana: String(c.evidencia.mediana_ia), siguiente: pruebaDeLibro(c, "error").siguiente };
    assert.equal(comprobarPrueba(c, "bien", copia).calculoOk, false, c.id);
  }
});

test("mediana: una mediana mal escrita no cuenta como prueba", () => {
  for (const c of MEDIANA) {
    const bien = pruebaDeLibro(c, "bien");
    for (const campo of ["mediana", "siguiente"]) {
      const mala = { ...bien, [campo]: String(Number(bien[campo]) + 1) };
      const r = comprobarPrueba(c, "bien", mala);
      assert.equal(r.calculoOk, false, `${c.id} ${campo}`);
      assert.equal(r.apoya, null, `${c.id} ${campo}`);
    }
  }
});
