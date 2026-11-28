// Pruebas del dibujo de figuras del tutor (web/tlacuache_figuras.js): nada del modelo entra como marcado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHISPAS, claveAlumno, diaDeMexico, escalaCoherente, numeroDeEtiqueta, sugerenciasPara, svgFigura, validarFigura } from "./tlacuache_figuras.js";

test("las etiquetas se escapan: una etiqueta con marcado sale como texto", () => {
  const svg = svgFigura({ tipo: "barras", titulo: "<script>alert(1)</script>", unidad: "", barras: [{ etiqueta: "<img src=x onerror=1>", valor: 3 }] });
  assert.doesNotMatch(svg, /<script|<img/);
  assert.match(svg, /&lt;img src=x onerror=1&gt;/);
  assert.match(svg, /^<svg class="tl-figura" viewBox="0 0 320 210" role="img"/);
});

test("cada tipo de figura dibuja solo elementos conocidos", () => {
  const permitidos = new Set(["svg", "line", "circle", "text", "polyline", "rect"]);
  for (const c of CHISPAS) {
    const svg = svgFigura(c.respuesta.figura);
    const etiquetas = [...svg.matchAll(/<([a-z]+)/g)].map((m) => m[1]);
    assert.ok(etiquetas.length > 3, c.id);
    for (const e of etiquetas) assert.ok(permitidos.has(e), `${c.id}: ${e}`);
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
  }
  assert.equal(svgFigura({ tipo: "ninguna" }), "");
  assert.equal(svgFigura({ tipo: "html", x: 1 }), "");
});

test("la escala de la geometría se revisa por pieza conectada", () => {
  assert.equal(numeroDeEtiqueta("21 000 km"), 21000);
  assert.equal(numeroDeEtiqueta("1.5 m"), 1.5);
  assert.equal(numeroDeEtiqueta("1/2"), null);
  assert.equal(numeroDeEtiqueta("60°"), null);
  const p = [{ id: "A", x: 0, y: 0 }, { id: "B", x: 3, y: 0 }, { id: "C", x: 0, y: 4 }];
  assert.equal(escalaCoherente(p, [{ de: "A", a: "B", etiqueta: "3" }, { de: "A", a: "C", etiqueta: "4" }, { de: "B", a: "C", etiqueta: "5" }]), true);
  assert.equal(escalaCoherente(p, [{ de: "A", a: "B", etiqueta: "3" }, { de: "B", a: "C", etiqueta: "7" }]), false);
  assert.equal(validarFigura(CHISPAS.find((c) => c.id === "sombra").respuesta.figura).ok, true, "dos triángulos a escalas distintas");
});

test("la clave del alumno y el día de México", () => {
  assert.equal(claveAlumno(" 2b ", "07"), "2B:07");
  assert.equal(claveAlumno("", "7"), null);
  assert.equal(claveAlumno("<x>", "7"), "X:7");
  assert.equal(diaDeMexico(Date.parse("2026-11-28T05:59:00Z")), "2026-11-27");
  assert.equal(diaDeMexico(Date.parse("2026-11-28T06:01:00Z")), "2026-11-28");
});

test("las sugerencias salen primero de lo que el alumno ya domina", () => {
  assert.equal(sugerenciasPara(["M20", "I5"], 1)[0], "En un salón de 30, ¿por qué es probable que dos cumplan años el mismo día?");
  assert.equal(sugerenciasPara([], 4).length, 4);
});

test("el sprite en pixel art: solo rectángulos propios, con la brasa y el ojo cerrado para el medidor", async () => {
  const { spriteTlacuatzin, FRASES, CHISPAS: CH } = await import("./tlacuache_figuras.js");
  const s = spriteTlacuatzin({ escala: 4 });
  assert.match(s, /viewBox="0 0 22 13" width="88" height="52" shape-rendering="crispEdges"/);
  for (const g of ["px-llama", "px-brasa", "px-chispa-1", "px-ojo", "px-ojo-cerrado", "px-cola-a", "px-cola-b", "px-cabeza"]) assert.ok(s.includes(g), g);
  assert.deepEqual([...new Set([...s.matchAll(/<([a-z]+)/g)].map((m) => m[1]))].sort(), ["g", "rect", "svg"]);
  // Cada gancho del globo que abre una chispa apunta a una chispa que existe; ninguno pasa de 100 caracteres.
  for (const f of FRASES.ganchos) {
    assert.ok(f.texto.length <= 100, f.texto);
    if (f.chispa) assert.ok(CH.some((c) => c.id === f.chispa), f.chispa);
  }
});

test("cada chispa escrita trae su microlección de historia en escenas cortas, cada una con dibujo o figura", async () => {
  const { HISTORIAS, CHISPAS: CH, svgDibujo, svgFigura: dibuja } = await import("./tlacuache_figuras.js");
  for (const c of CH) {
    const h = HISTORIAS[c.id];
    assert.ok(h && h.titulo && h.epoca, c.id);
    assert.ok(h.escenas.length >= 4, c.id);
    for (const e of h.escenas) {
      // Pausada: cada escena cabe en una pantalla (pedido del dueño: «demasiado texto junto»).
      assert.ok(e.texto.length > 40 && e.texto.length <= 300, `${c.id}: ${e.texto.length}`);
      assert.ok(e.figura ? dibuja(e.figura, { hasta: e.hasta ?? 1 }).startsWith("<svg") : svgDibujo(e.dibujo, e.alt).startsWith("<svg"), `${c.id}: visual`);
    }
    assert.ok(h.fuentes.length >= 3, c.id);
    assert.doesNotMatch(JSON.stringify(h), /https?:|www\./);
  }
  // El tablero de ajedrez: 1 + 2 + 4 + ... + 2^63 = 2^64 - 1, y la casilla 8 tiene 2^7 = 128.
  assert.equal((2n ** 64n - 1n).toLocaleString("en-US"), "18,446,744,073,709,551,615");
  assert.ok(HISTORIAS.hoja.escenas[1].texto.includes("18,446,744,073,709,551,615") && HISTORIAS.hoja.escenas[1].texto.includes("128"));
  assert.equal(10_000 * 10_000, 1e8);
  // Zenón: lo recorrido tras 8 pasos es 1 - 1/256.
  assert.equal(HISTORIAS.fracciones.escenas[4].figura.puntos[7].y, 1 - 1 / 256);
  const tales = HISTORIAS.sombra.escenas.map((e) => e.texto).join(" ");
  assert.match(tales, /no se conserva nada escrito por Tales/);
  assert.match(tales, /llenas de dioses/);
  assert.match(tales, /dudan de que pudiera predecirlo/);
});
