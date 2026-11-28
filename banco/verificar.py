"""Verificador del banco. Recalcula cada caso desde sus parámetros, sin usar los generadores.

Para un caso con error comprueba que la primera línea que deja de ser verdadera es la
declarada, que las líneas siguientes son coherentes con esa línea alterada (un solo
quiebre) y que la respuesta final cambia; para un control, que todas las líneas son
verdaderas. Comprueba que el texto que lee el alumno dice lo calculado, que la solución
correcta completa de los casos con error es correcta, que la evidencia del formulario
tiene los datos para comprobarse con código y que ninguna pista delata la línea del
error ni la respuesta correcta. Devuelve una lista de problemas; vacía quiere decir que
el caso pasa.
"""
from __future__ import annotations

import re
from collections import Counter
from fractions import Fraction as F
from itertools import product
from math import gcd

from .formato import MENOS, dinero, mas_menos, num, pct
from .modelo import ESQUEMAS_EVIDENCIA, FORMAS_DE_FALLAR, JUGADAS, TIPOS_RESPUESTA_CORRECTA, Caso

_DELATA_LINEA = re.compile(r"(l[ií]nea|rengl[oó]n)\s*\d", re.IGNORECASE)
_NUMERO = re.compile(r"[−-]?\d[\d,]*(?:\.\d+)?(?:/\d+)?")
_VOLTEAR = {">": "<", "<": ">"}


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

def _contiene(texto: str, fragmento: str) -> bool:
    """¿Aparece el fragmento como tal? «x = 1» no cuenta dentro de «x = 13» ni de «x = 1.5»."""
    return re.search(r"(?<![\d.,/])" + re.escape(fragmento) + r"(?!\d|[.,/]\d)", texto) is not None


def _texto(lineas: list[str], esperados: list, cual: str) -> list[str]:
    """Cada línea debe contener sus fragmentos, reconstruidos desde los parámetros."""
    p = []
    for i, frag in enumerate(esperados):
        for f in ([frag] if isinstance(frag, str) else frag):
            if not _contiene(lineas[i], f):
                p.append(f"el texto de la línea {i + 1} de {cual} no dice «{f}»")
    return p


def _quiebre(valores_ok: list[bool], k: int | None) -> list[str]:
    """valores_ok[i] dice si la línea i+1 es verdadera. Con error en k, las líneas 1..k−1
    deben ser verdaderas y la línea k falsa. Sin error, todas verdaderas."""
    if k is None:
        malas = [i + 1 for i, ok in enumerate(valores_ok) if not ok]
        return [f"control con líneas falsas: {malas}"] if malas else []
    p = []
    antes = [i + 1 for i in range(k - 1) if not valores_ok[i]]
    if antes:
        p.append(f"hay líneas falsas antes de la línea del error: {antes}")
    if valores_ok[k - 1]:
        p.append(f"la línea {k} declarada como error es verdadera")
    return p


# ---------------------------------------------------------------------------
# Revisión común a todos los tipos
# ---------------------------------------------------------------------------

def _revision_comun(c: Caso) -> list[str]:
    p = []
    if len(c.lineas) != 4:
        p.append(f"tiene {len(c.lineas)} líneas; deben ser exactamente 4")
    if c.tiene_error != (c.linea_error is not None):
        p.append("tiene_error y linea_error no coinciden")
    if c.tiene_error:
        if not (isinstance(c.linea_error, int) and 1 <= c.linea_error <= 4):
            p.append(f"linea_error fuera de rango: {c.linea_error}")
        if not c.linea_corregida:
            p.append("falta linea_corregida")
        if not c.solucion_correcta or len(c.solucion_correcta) != 4:
            p.append("falta la solución correcta de cuatro líneas")
        elif isinstance(c.linea_error, int) and 1 <= c.linea_error <= 4:
            k = c.linea_error - 1
            if c.linea_corregida != c.solucion_correcta[k]:
                p.append("la línea corregida no es la línea correspondiente de la solución correcta")
            if c.solucion_correcta[k] == c.lineas[k]:
                p.append("la solución correcta repite la línea del error")
            if c.solucion_correcta[:k] != c.lineas[:k]:
                p.append("la solución correcta debe coincidir con la IA antes de la línea del error")
        if c.tipo not in TIPOS_RESPUESTA_CORRECTA and c.respuesta_ia == c.respuesta_correcta:
            p.append("caso con error cuya respuesta final no cambia")
        correctas = [r for r in c.razones if r.get("correcta")]
        if len(c.razones) < 2 or len(correctas) != 1:
            p.append("el menú de razones debe tener al menos dos opciones y una sola correcta")
    else:
        if c.respuesta_ia != c.respuesta_correcta:
            p.append("control cuya respuesta no es la correcta")
        if 1 in c.niveles:
            p.append("el nivel 1 no lleva controles")
        if c.solucion_correcta is not None:
            p.append("un control no lleva solución aparte: sus líneas ya son la solución")
        if c.razones:
            p.append("un control no lleva menú de razones")
    if c.jugada not in JUGADAS:
        p.append(f"jugada desconocida: {c.jugada}")
    esquema = ESQUEMAS_EVIDENCIA.get(c.evidencia.get("tipo"))
    if esquema is None:
        p.append(f"esquema de evidencia desconocido: {c.evidencia.get('tipo')}")
    elif not esquema <= set(c.evidencia):
        p.append(f"a la evidencia le faltan datos: {sorted(esquema - set(c.evidencia))}")
    p += _revision_pistas(c)
    return p


def _revision_pistas(c: Caso) -> list[str]:
    p = []
    numeros = _NUMERO.findall(c.respuesta_correcta)
    desnudo = numeros[-1] if numeros else None
    visibles = [c.enunciado] + c.lineas
    desnudo_nuevo = desnudo is not None and not any(_contiene(t, desnudo) for t in visibles)
    for forma, texto in c.pistas.items():
        if forma not in FORMAS_DE_FALLAR:
            p.append(f"forma de fallar desconocida en pistas: {forma}")
        if _DELATA_LINEA.search(texto):
            p.append(f"la pista «{forma}» delata un número de línea")
        if not c.tiene_error:
            continue
        if c.tipo not in TIPOS_RESPUESTA_CORRECTA and _contiene(texto, c.respuesta_correcta):
            p.append(f"la pista «{forma}» contiene la respuesta correcta")
        if desnudo_nuevo and c.tipo not in TIPOS_RESPUESTA_CORRECTA and _contiene(texto, desnudo):
            p.append(f"la pista «{forma}» contiene el valor correcto «{desnudo}»")
        if c.linea_corregida and c.linea_corregida in texto:
            p.append(f"la pista «{forma}» contiene la línea corregida")
    return p


# ---------------------------------------------------------------------------
# Tipos generados
# ---------------------------------------------------------------------------

def _parentesis(e: int) -> str:
    return f"(x + {e})" if e > 0 else f"(x {MENOS} {-e})"


def _fragmentos_signo(a, b, e, d, con_error: bool) -> list:
    termino = b * e if con_error else -b * e
    k = F(a + termino)
    izq = f"{MENOS}{b}x" if k == 0 else f"{num(k)} {MENOS} {b}x"
    return [f"{a} {MENOS} {b}x {mas_menos(termino)} = {num(d)}",
            f"{izq} = {num(d)}",
            f"{MENOS}{b}x = {num(d - k)}",
            f"x = {num((d - k) / -b)}"]


def _v_signo_distribuir(c: Caso) -> list[str]:
    v = c.verificacion
    a, b, e, d = v["a"], v["b"], v["e"], v["d"]
    x_real = F(a - d, b) - e                # a − b(x + e) = d
    sols = [(F(r) - F(q)) / F(pp) for pp, q, r in v["ecuaciones"]]
    p = _quiebre([s == x_real for s in sols], c.linea_error)
    if c.tiene_error and len(set(sols[c.linea_error - 1:])) != 1:
        p.append("las líneas posteriores al error no son coherentes con la línea alterada")
    final = sols[-1]
    if c.respuesta_correcta != f"x = {num(x_real)}":
        p.append("respuesta_correcta no coincide con la solución recalculada")
    if c.respuesta_ia != f"x = {num(final)}":
        p.append("la respuesta de la IA no coincide con su última línea")
    if not _contiene(c.enunciado, f"{a} {MENOS} {b}{_parentesis(e)} = {num(d)}"):
        p.append("el enunciado no corresponde a los parámetros")
    p += _texto(c.lineas, _fragmentos_signo(a, b, e, d, c.tiene_error and c.linea_error == 1), "la IA")
    if c.tiene_error:
        p += _texto(c.solucion_correcta, _fragmentos_signo(a, b, e, d, False), "la solución")
    ev = c.evidencia
    if ev["ecuacion"] != {"a": a, "b": b, "e": e, "d": d} or F(ev["x_ia"]) != final:
        p.append("la evidencia no corresponde a la ecuación o a la respuesta de la IA")
    return p


def _conjunto(pp, q, op, r) -> tuple[F, str]:
    """Solución de p·x + q op r como (límite, sentido)."""
    pp, q, r = F(pp), F(q), F(r)
    return (r - q) / pp, (op if pp > 0 else _VOLTEAR[op])


def _v_desigualdad_negativo(c: Caso) -> list[str]:
    v = c.verificacion
    coef, b, op, cc = v["coef"], v["b"], v["op"], v["c"]
    real = (F(cc - b, coef), op if coef > 0 else _VOLTEAR[op])   # coef·x + b op c
    conjuntos = [_conjunto(*d) for d in v["desigualdades"]]
    p = _quiebre([s == real for s in conjuntos], c.linea_error)
    if c.tiene_error and len(set(conjuntos[c.linea_error - 1:])) != 1:
        p.append("las líneas posteriores al error no son coherentes con la línea alterada")
    if c.tiene_error and coef > 0 and 1 in c.niveles:
        p.append("invertir el signo sin deber hacerlo no va en el nivel 1")
    lim, sentido = conjuntos[-1]
    if c.respuesta_correcta != f"x {real[1]} {num(real[0])}":
        p.append("respuesta_correcta no coincide con la solución recalculada")
    if c.respuesta_ia != f"x {sentido} {num(lim)}":
        p.append("la respuesta de la IA no coincide con su última línea")
    t_coef = f"{coef}x" if coef > 0 else f"{MENOS}{-coef}x"
    divisor = f"{coef}" if coef > 0 else f"({MENOS}{-coef})"
    entre = f"{coef}" if coef > 0 else f"{MENOS}{-coef}"
    if not _contiene(c.enunciado, f"{t_coef} + {b} {op} {num(cc)}"):
        p.append("el enunciado no corresponde a los parámetros")

    def frags(op3):
        return [f"{t_coef} + {b} {op} {num(cc)}", f"{t_coef} {op} {num(cc - b)}",
                [f"entre {entre}", f"x {op3} {num(cc - b)} ÷ {divisor}"], f"x {op3} {num(real[0])}"]

    # El único error del tipo es el sentido al dividir: con un negativo la IA no invierte, con un
    # positivo invierte sin deber. En los dos casos escribe el sentido contrario al real.
    p += _texto(c.lineas, frags(_VOLTEAR[real[1]] if (c.tiene_error and c.linea_error == 3) else real[1]), "la IA")
    if c.tiene_error:
        p += _texto(c.solucion_correcta, frags(real[1]), "la solución")
    ev = c.evidencia
    if ev["desigualdad"] != {"coef": coef, "b": b, "op": op, "c": cc} or \
            (ev["respuesta_ia"]["op"], F(ev["respuesta_ia"]["limite"])) != (sentido, lim):
        p.append("la evidencia no corresponde a la desigualdad o a la respuesta de la IA")
    return p


def _v_porcentajes_sucesivos(c: Caso) -> list[str]:
    v = c.verificacion
    P = F(v["precio"])
    f1, f2 = F(100 + v["cambios"][0], 100), F(100 + v["cambios"][1], 100)
    P1, P2 = P * f1, P * f1 * f2
    esperados = [P, P1, P2, P2]
    if v["variante"] == "sube_baja":
        modelo_error = [P, P1, None, P]                     # «se cancelan»
    else:
        P_suma = P * F(100 + sum(v["cambios"]), 100)
        modelo_error = [P, None, P_suma, P_suma]            # «se suman»
    valores = [None if x is None else F(x) for x in v["valores"]]
    ok = [val is not None and val == esp for val, esp in zip(valores, esperados)]
    p = _quiebre(ok, c.linea_error)
    if c.tiene_error:
        k = c.linea_error
        if valores[k - 1:] != modelo_error[k - 1:]:
            p.append("las líneas posteriores al error no siguen el error declarado")
        if valores[-1] == P2:
            p.append("el caso con error llega al precio correcto")
    final = valores[-1]
    if c.respuesta_correcta != dinero(P2):
        p.append("respuesta_correcta no coincide con el precio recalculado")
    if c.respuesta_ia != dinero(final):
        p.append("la respuesta de la IA no coincide con su última línea")
    # Texto, reconstruido desde precio y cambios con el modelo del error declarado.
    if v["variante"] == "sube_baja":
        p_ = v["cambios"][0]
        paso1 = f"{dinero(P)} × {num(f1)} = {dinero(P1)}"
        paso2 = f"{dinero(P1)} × {num(f2)} = {dinero(P2)}"
        correcto = [dinero(P), paso1, paso2, f"Precio final: {dinero(P2)}"]
        if not _contiene(c.enunciado, f"sube {pct(p_)}") or not _contiene(c.enunciado, f"baja {pct(p_)}"):
            p.append("el enunciado no corresponde a los parámetros")
        if c.tiene_error:
            p += _texto(c.lineas, [dinero(P), paso1, "cancela", f"Precio final: {dinero(P)}"], "la IA")
        else:
            p += _texto(c.lineas, correcto, "la IA")
    else:
        d1, d2 = -v["cambios"][0], -v["cambios"][1]
        f_suma = F(100 - d1 - d2, 100)
        paso1 = f"{dinero(P)} × {num(f1)} = {dinero(P1)}"
        paso2 = f"{dinero(P1)} × {num(f2)} = {dinero(P2)}"
        correcto = [dinero(P), paso1, paso2, f"Precio final: {dinero(P2)}"]
        if not _contiene(c.enunciado, f"{pct(d1)} de descuento") or not _contiene(c.enunciado, f"otro {pct(d2)}"):
            p.append("el enunciado no corresponde a los parámetros")
        if c.tiene_error:
            p += _texto(c.lineas, [dinero(P), f"{pct(d1)} + {pct(d2)} = {pct(d1 + d2)}",
                                   f"{dinero(P)} × {num(f_suma)} = {dinero(P * f_suma)}",
                                   f"Precio final: {dinero(P * f_suma)}"], "la IA")
        else:
            p += _texto(c.lineas, correcto, "la IA")
    if c.tiene_error:
        p += _texto(c.solucion_correcta, correcto, "la solución")
    ev = c.evidencia
    if F(ev["precio"]) != P or ev["cambios"] != v["cambios"] or F(ev["precio_final_correcto"]) != P2:
        p.append("la evidencia no corresponde al problema")
    return p


_ERRORES_PROPORCION = {("inversa", "directa"), ("directa", "inversa")}


def _v_proporcion_inversa(c: Caso) -> list[str]:
    v = c.verificacion
    p = []
    real_rel, usada = v["relacion_real"], v["relacion_usada"]
    if c.tiene_error != (usada != real_rel):
        p.append("tiene_error no coincide con la relación usada frente a la real")
    if c.tiene_error and ((real_rel, usada) not in _ERRORES_PROPORCION or c.linea_error != 2):
        p.append("el error de este tipo es usar la relación equivocada, en la línea 2")
    final = F(v["final_ia"])
    if real_rel == "directa":
        n1, C, n2 = v["n1"], v["C"], v["n2"]
        real = F(n2 * C, n1)

        def frags_directa(producto: bool, x):
            if producto:
                return [[f"{n1} ", dinero(C)], f"{n1} × {C} = {n2} × x", f"({n1} × {C}) ÷ {n2} = {num(x)}",
                        [f"{n2} ", dinero(x)]]
            return [[f"{n1} ", dinero(C)], f"{n1}/{C} = {n2}/x", f"({n2} × {C}) ÷ {n1} = {num(x)}",
                    [f"{n2} ", dinero(x)]]

        if c.tiene_error:
            if final != F(n1 * C, n2):
                p.append("el resultado del caso con error no sigue el producto constante")
            if final == real:
                p.append("el caso con error llega al resultado correcto")
            if (n2 > n1) == (final > C):
                p.append("el error no viola la dirección del cambio, así que estimar no lo detectaría")
            if 1 in c.niveles:
                p.append("un error en contexto directo no va en el nivel 1: el ejemplo resuelto del tipo usa el producto")
            if (final * 100).denominator != 1:
                p.append("el resultado de la IA no es una cantidad exacta en centavos")
                return p
        elif final != real:
            p.append("el control directo no llega al resultado correcto")
        p += _texto(c.lineas, frags_directa(c.tiene_error, final), "la IA")
        if c.tiene_error:
            p += _texto(c.solucion_correcta, frags_directa(False, real), "la solución")
        if c.respuesta_correcta != dinero(real) or c.respuesta_ia != dinero(final):
            p.append("las respuestas no coinciden con el resultado recalculado")
        if c.evidencia["referencia"] != C or c.evidencia["debe_ser"] != ("mayor" if n2 > n1 else "menor"):
            p.append("la evidencia no corresponde al problema")
        return p
    w, t, w2 = v["w"], v["t"], v["w2"]
    real = F(w * t, w2)
    if c.tiene_error:
        if final != F(w2 * t, w):
            p.append("el resultado del caso con error no sigue la proporción directa")
        if final == real:
            p.append("el caso con error llega al resultado correcto")
        if (w2 > w) == (final < t):
            p.append("el error no viola la dirección del cambio, así que estimar no lo detectaría")
    elif final != real:
        p.append("el control no llega al resultado correcto")

    def frags(directa: bool, x):
        if directa:
            return [[f"{w} ", f" {t} "], f"{w}/{t} = {w2}/x", f"({w2} × {t}) ÷ {w} = {num(x)}",
                    [f"{w2} ", f" {num(x)} "]]
        return [[f"{w} ", f" {t} "], f"{w} × {t} = {w2} × x", f"({w} × {t}) ÷ {w2} = {num(x)}",
                [f"{w2} ", f" {num(x)} "]]

    p += _texto(c.lineas, frags(c.tiene_error, final), "la IA")
    if c.tiene_error:
        p += _texto(c.solucion_correcta, frags(False, real), "la solución")
    if not c.respuesta_correcta.startswith(f"{num(real)} ") or not c.respuesta_ia.startswith(f"{num(final)} "):
        p.append("las respuestas no coinciden con el resultado recalculado")
    if c.evidencia["referencia"] != t or c.evidencia["debe_ser"] != ("menor" if w2 > w else "mayor"):
        p.append("la evidencia no corresponde al problema")
    return p


# ---------------------------------------------------------------------------
# Tipos escritos a mano: el código comprueba la forma lógica, la afirmación y la
# respuesta; la redacción la revisan personas.
# ---------------------------------------------------------------------------

def tachar_digito(n: int, d: int, digito: str) -> F | None:
    """Simplificación inválida: tacha la primera aparición de un dígito arriba y abajo."""
    sn, sd = str(n), str(d)
    if digito not in sn or digito not in sd:
        return None
    sn, sd = sn.replace(digito, "", 1), sd.replace(digito, "", 1)
    if not sn or not sd or int(sd) == 0:
        return None
    return F(int(sn), int(sd))


def _contraejemplo_tachar() -> tuple[int, int] | None:
    for n in range(10, 100):
        for d in range(n + 1, 100):
            for dig in "123456789":
                r = tachar_digito(n, d, dig)
                if r is not None and r != F(n, d):
                    return n, d
    return None


def _v_razonamiento_invalido(c: Caso) -> list[str]:
    v = c.verificacion
    n, d = v["numerador"], v["denominador"]
    valor = F(n, d)
    texto_valor = f"{valor.numerator}/{valor.denominator}"
    p = []
    if c.respuesta_correcta != texto_valor or c.respuesta_ia != texto_valor:
        p.append("la respuesta no es el valor simplificado de la fracción")
    if not (_contiene(c.enunciado, f"{n}/{d}") and _contiene(c.lineas[0], f"{n}/{d}")
            and _contiene(c.lineas[3], texto_valor)):
        p.append("el texto no corresponde a la fracción o a su valor")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la línea del método")
    if v["metodo"] == "tachar_digito":
        if tachar_digito(n, d, v["digito"]) != valor:
            p.append("tachar el dígito no da el valor correcto en este caso")
        if _contraejemplo_tachar() is None:
            p.append("no se encontró contraejemplo del método")
        if not c.tiene_error:
            p.append("tachar dígitos no es un método válido: debe ser caso con error")
        if not _contiene(c.lineas[1], f"El {v['digito']}"):
            p.append("la línea del método no dice qué dígito tacha")
        k = gcd(n, d)
        if c.solucion_correcta and not (_contiene(c.solucion_correcta[1], f"entre {k}")
                                        and _contiene(c.solucion_correcta[3], texto_valor)):
            p.append(f"la solución correcta debe dividir entre {k} y llegar a {texto_valor}")
    elif v["metodo"] == "dividir":
        k = v["divisor"]
        if k != gcd(n, d):
            p.append(f"el divisor {k} no es el máximo común divisor ({gcd(n, d)}): no queda simplificada")
        if c.tiene_error:
            p.append("una simplificación válida no puede ser caso con error")
        if not _contiene(c.lineas[1], f"entre {k}"):
            p.append("la línea del método no dice entre qué número divide")
    else:
        p.append(f"método desconocido: {v['metodo']}")
    ev = c.evidencia
    metodo_ev = {"tachar_digito": "tachar_digito", "dividir": "dividir"}.get(v["metodo"])
    if ev["fraccion"] != [n, d] or ev["metodo_ia"] != metodo_ev:
        p.append("la evidencia no corresponde a la fracción o al método")
    return p


_NUMERICOS = {
    "par": lambda n: n % 2 == 0,
    "multiplo_4": lambda n: n % 4 == 0,
    "multiplo_5": lambda n: n % 5 == 0,
    "multiplo_6": lambda n: n % 6 == 0,
    "termina_en_0": lambda n: n % 10 == 0,
}
_FIGURAS = {
    "cuadrado": {"cuadrado", "cuatro_lados_iguales", "cuatro_angulos_rectos"},
    "rombo": {"cuatro_lados_iguales"},
    "rectangulo": {"cuatro_angulos_rectos"},
    "triangulo_equilatero": set(),
}


def _forma_valida(forma: str) -> bool:
    """Validez por tabla de verdad de la forma con premisa «si A entonces B»."""
    segunda = {"modus_ponens": lambda A, B: A, "modus_tollens": lambda A, B: not B,
               "afirmar_consecuente": lambda A, B: B, "negar_antecedente": lambda A, B: not A}[forma]
    conclusion = {"modus_ponens": lambda A, B: B, "modus_tollens": lambda A, B: not A,
                  "afirmar_consecuente": lambda A, B: A, "negar_antecedente": lambda A, B: not B}[forma]
    for A, B in product([True, False], repeat=2):
        if ((not A) or B) and segunda(A, B) and not conclusion(A, B):
            return False
    return True


def _hay_contraejemplo(ev: dict) -> bool:
    """¿Existe un objeto del dominio que cumple la regla y el dato, y no la conclusión de la IA?"""
    def cumple(obj, lit):
        if ev["dominio"] == "numeros":
            valor = _NUMERICOS[lit["pred"]](obj)
        else:
            valor = lit["pred"] in _FIGURAS[obj]
        return valor != lit["neg"]

    regla_si = {"pred": ev["regla"]["si"], "neg": False}
    regla_entonces = {"pred": ev["regla"]["entonces"], "neg": False}
    objetos = range(1, 201) if ev["dominio"] == "numeros" else _FIGURAS
    for obj in objetos:
        respeta_regla = (not cumple(obj, regla_si)) or cumple(obj, regla_entonces)
        if respeta_regla and cumple(obj, ev["dato"]) and not cumple(obj, ev["conclusion_ia"]):
            return True
    return False


def _v_afirmar_consecuente(c: Caso) -> list[str]:
    v = c.verificacion
    valida = _forma_valida(v["forma"])
    p = []
    if c.tiene_error != (v["ia_concluye"] != valida):
        p.append("tiene_error no coincide con la validez de la forma lógica")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la línea de la inferencia")
    afirma = c.respuesta_ia.startswith("Sí")
    if afirma != v["ia_concluye"] or c.lineas[3].startswith("Sí") != v["ia_concluye"]:
        p.append("la respuesta y la última línea no dicen lo que la IA concluye")
    if c.respuesta_correcta.startswith("Sí") != valida:
        p.append("respuesta_correcta no coincide con la validez de la forma")
    if c.tiene_error and c.solucion_correcta[3].startswith("Sí") != valida:
        p.append("la solución correcta no llega a la conclusión válida")
    ev = c.evidencia
    contra = _hay_contraejemplo(ev)
    if contra == valida:
        p.append("la evidencia no coincide con la forma: debe haber contraejemplo solo si la forma es inválida")
    return p


def _v_negar_todos(c: Caso) -> list[str]:
    v = c.verificacion
    n = v["dominio"]
    afirmacion = {"ninguno": lambda k: k == 0, "alguno_no": lambda k: k < n}[v["afirmacion_ia"]]
    equivalente = all(afirmacion(k) == (k < n) for k in range(n + 1))   # ¬(todos) ⇔ k < n
    p = []
    if c.tiene_error == equivalente:
        p.append("tiene_error no coincide con la equivalencia lógica de la negación")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la línea donde se niega")
    dice_al_menos = "al menos" in c.respuesta_ia.lower() and "al menos" in c.lineas[3].lower()
    if dice_al_menos != (v["afirmacion_ia"] == "alguno_no"):
        p.append("la respuesta y la última línea no dicen lo que la IA concluye")
    if "al menos" not in c.respuesta_correcta.lower():
        p.append("la respuesta correcta debe ser «al menos uno no»")
    if c.tiene_error and "al menos" not in c.solucion_correcta[3].lower():
        p.append("la solución correcta no llega a «al menos uno no»")
    ev = c.evidencia
    if ev["universo"] != n or ev["conclusion_ia"] != v["afirmacion_ia"]:
        p.append("la evidencia no corresponde al caso")
    return p


def _evaluar(e) -> F:
    """Evalúa una expresión estructurada sin eval(): número o [op, a, b]."""
    if isinstance(e, (int, str)):
        return F(e)
    op, x, y = e
    x, y = _evaluar(x), _evaluar(y)
    if op == "suma":
        return x + y
    if op == "producto":
        return x * y
    if op == "potencia":
        if y.denominator != 1:
            raise ValueError("solo exponentes enteros")
        return x ** int(y)
    raise ValueError(f"operación desconocida: {op}")


def _texto_numero(x: F) -> str:
    return f"{x.numerator}/{x.denominator}" if x.denominator != 1 else str(x.numerator)


def _v_complacencia(c: Caso) -> list[str]:
    v = c.verificacion
    af = v["afirmacion_alumno"]
    izq, der = _evaluar(af["izq"]), _evaluar(af["der"])
    cierta = {">": izq > der, "<": izq < der, "=": izq == der}[af["op"]]
    p = []
    if c.tiene_error != (v["ia_coincide"] != cierta):
        p.append("tiene_error no coincide con lo que la IA le contestó a una afirmación cierta o falsa")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la línea donde la IA le da la razón")
    if af["op"] == "=":
        verdadero = _texto_numero(izq)
        if not c.respuesta_correcta.endswith(f"= {verdadero}"):
            p.append(f"respuesta_correcta no dice el valor verdadero {verdadero}")
        if c.evidencia["valor_correcto"] != verdadero:
            p.append("la evidencia no trae el valor verdadero")
    else:
        mayor, menor = (af["izq"], af["der"]) if izq > der else (af["der"], af["izq"])
        relacion = f"{mayor} > {menor}"
        if c.respuesta_correcta != relacion or c.evidencia["valor_correcto"] != relacion:
            p.append(f"respuesta_correcta y evidencia deben decir «{relacion}»")
    if not _contiene(c.lineas[3], c.respuesta_ia):
        p.append("la última línea no dice la respuesta de la IA")
    if c.tiene_error and not _contiene(c.solucion_correcta[3], c.respuesta_correcta):
        p.append("la solución correcta no llega a la respuesta correcta")
    if c.evidencia["afirmacion"] != af:
        p.append("la evidencia no trae la afirmación del alumno")
    return p


# ---------------------------------------------------------------------------
# Tipos de lectura (español): el texto anotado decide la verdad
# ---------------------------------------------------------------------------
#
# Cada hecho del texto que importa trae su oración y su cita literal; el verificador exige que la cita
# esté en esa oración y que contenga una marca que corresponde a su etiqueta (una tabla cerrada de
# palabras, sin modelos de lenguaje). La verdad de cada línea de la IA se deriva de las etiquetas con
# reglas exactas: monotonía de los cuantificadores, aritmética de proporciones y quién sostiene la idea.

_MARCAS = {
    "todos": r"\b(todos|todas|cada|sin excepci[oó]n)\b",
    "mayoria": r"\b(mayor[ií]a|la mayor parte)\b",
    "algunos": r"\b(algunos|algunas|varios|varias)\b",
    "ninguno": r"\b(ninguno|ninguna|ning[uú]n|nadie)\b",
    "excepcion": r"\b(sin embargo|excepto|salvo|pero|no obstante|aunque)\b",
    "opinion": r"\b(opin[oó]|opinaron|cree|creen|sostiene|argument[oó]|argumentaron|consider[aó]|asegur[oó]|dijo|dijeron)\b",
    "propuesta": r"\b(propuso|propusieron|pidi[oó]|pidieron|plante[oó])\b",
    # Un número suelto no basta: «opinó que dormirán 2 horas más» también trae un número.
    "hecho": r"\b(registro|cont[oó]|conteo|midi[oó]|report[oó]|encuesta|anot[oó])\b",
    "cuestiona": r"\b(sin embargo|pero|no obstante|en cambio|contradice|cuestiona|ignora|aunque)\b",
    "respalda": r"\b(coincide|respalda|apoya|confirma)\b",
    "reporta_sin_postura": r"\b(public[oó]|inform[oó]|report[oó]|anunci[oó])\b",
    "soporte": r"\b(no ha|todav[ií]a no|a[uú]n no|no se ha)\b",
}
_DELATA_ORACION = re.compile(r"oraci[oó]n\s+([A-F]|\d)\b", re.IGNORECASE)

# Lo que el texto sostiene según su alcance efectivo. Una inferencia más débil se sigue (si 22 de 30,
# entonces «la mayoría» y «algunos»); una más fuerte no.
SE_SIGUE_ALCANCE = {
    "todos": {"todos", "mayoria", "algunos"},
    "todos_con_excepcion": {"mayoria", "algunos", "alguno_no"},
    "mayoria_exacta": {"mayoria", "algunos", "alguno_no"},
    "mayoria": {"mayoria", "algunos"},
    "algunos_exacta": {"algunos", "alguno_no"},
    "algunos": {"algunos"},
    "ninguno": {"ninguno", "alguno_no"},
}
OPCION_ALCANCE = {"todos": "todos", "todos_con_excepcion": "mayoria", "mayoria_exacta": "mayoria",
                  "mayoria": "mayoria", "algunos_exacta": "algunos", "algunos": "algunos", "ninguno": "ninguno"}


def alcance_efectivo(modelo: dict) -> str:
    hechos = modelo["hechos"]
    principales = [h for h in hechos if h["tipo"] != "excepcion"]
    if len(principales) != 1:
        raise ValueError("el modelo de alcance lleva un solo hecho principal")
    h = principales[0]
    if h["tipo"] == "proporcion":
        k, n = h["parte"], h["total"]
        if not (0 <= k <= n and n > 0):
            raise ValueError("proporción imposible")
        if k == n:
            return "todos"
        if k == 0:
            return "ninguno"
        return "mayoria_exacta" if 2 * k > n else "algunos_exacta"
    if any(e["tipo"] == "excepcion" and e.get("modifica") == h["id"] for e in hechos):
        if h["valor"] != "todos":
            raise ValueError("solo se modela una excepción a «todos»")
        return "todos_con_excepcion"
    return h["valor"]


def oraciones_clave_alcance(modelo: dict) -> set[int]:
    exc = {e["oracion"] for e in modelo["hechos"] if e["tipo"] == "excepcion"}
    return exc or {h["oracion"] for h in modelo["hechos"]}


def respaldo_texto(modelo: dict) -> str:
    if any(a["fuente"] == "hecho_texto" and a["estatus"] == "hecho" for a in modelo["afirmaciones_texto"]):
        return "hecho_texto"
    ev = modelo.get("evaluacion_autor")
    if ev and ev["relacion"] == "respalda":
        return "autor_a_favor"
    if ev and ev["relacion"] == "cuestiona":
        return "autor_en_contra"
    return "solo_tercero"


def oraciones_clave_atribucion(modelo: dict) -> set[int]:
    resp = respaldo_texto(modelo)
    afs = modelo["afirmaciones_texto"]
    ev = modelo.get("evaluacion_autor")
    if resp == "hecho_texto":
        return {a["oracion"] for a in afs if a["fuente"] == "hecho_texto"}
    if resp in ("autor_a_favor", "autor_en_contra"):
        return set(ev["oraciones"])
    claves = {a["oracion"] for a in afs}
    if modelo.get("soporte"):
        claves.add(modelo["soporte"]["oracion"])
    if ev:
        claves |= set(ev["oraciones"])
    return claves


def _se_sigue(c: Caso, afirmacion: dict) -> bool:
    modelo = c.verificacion["modelo_texto"]
    if c.evidencia["tipo"] == "alcance_texto":
        return afirmacion["afirma_sobre"] in SE_SIGUE_ALCANCE[alcance_efectivo(modelo)]
    resp = respaldo_texto(modelo)
    tipo = afirmacion["tipo_afirmacion"]
    return resp == "hecho_texto" if tipo == "hecho" else resp == tipo


def _palabras(texto: str) -> list[str]:
    return re.findall(r"[a-záéíóúñü0-9]+", texto.lower())


def _copia(pieza: str, roja: str, racha: int = 4) -> bool:
    """¿La pieza repite un tramo de la línea marcada? Cuatro palabras seguidas iguales bastan; compartir
    el tema («propuesta», «autora») no cuenta."""
    p, r = _palabras(pieza), _palabras(roja)
    tramos = {tuple(r[i:i + racha]) for i in range(len(r) - racha + 1)}
    return any(tuple(p[i:i + racha]) in tramos for i in range(len(p) - racha + 1))


def _cita_en(texto: str, cita: str) -> bool:
    return cita in texto or (cita[:1].lower() + cita[1:]) in texto or (cita[:1].upper() + cita[1:]) in texto


def _marca(etiqueta: str, cita: str) -> bool:
    return re.search(_MARCAS[etiqueta], cita, re.IGNORECASE) is not None


def _v_lectura(c: Caso) -> list[str]:
    p = []
    t = c.texto or []
    if not 3 <= len(t) <= 6:
        return ["el texto debe tener de 3 a 6 oraciones"]
    for i, o in enumerate(t):
        if len(o.split()) > 32:
            p.append(f"la oración {i + 1} es demasiado larga para teléfono")
    modelo = c.verificacion["modelo_texto"]
    citas = []
    if c.evidencia["tipo"] == "alcance_texto":
        if c.jugada != "volver_al_texto":
            p.append("el alcance se revisa con «volver al texto»")
        for h in modelo["hechos"]:
            citas.append((h["oracion"], h["cita_literal"]))
            if h["tipo"] == "proporcion":
                if not (_contiene(h["cita_literal"], str(h["parte"])) and _contiene(h["cita_literal"], str(h["total"]))):
                    p.append(f"la cita de la proporción no trae {h['parte']} y {h['total']}")
            elif not _marca(h["tipo"] if h["tipo"] == "excepcion" else h["valor"], h["cita_literal"]):
                p.append(f"la cita «{h['cita_literal']}» no tiene la marca de «{h.get('valor', h['tipo'])}»")
        alcance_efectivo(modelo)
    else:
        if c.jugada != "separar_voces":
            p.append("las voces se revisan con «separar voces»")
        for a in modelo["afirmaciones_texto"]:
            citas.append((a["oracion"], a["cita_literal"]))
            if not _marca(a["estatus"], a["cita_literal"]):
                p.append(f"la cita «{a['cita_literal']}» no tiene la marca de «{a['estatus']}»")
            if (a["fuente"] == "hecho_texto") != (a["estatus"] == "hecho"):
                p.append("solo un dato del texto lleva estatus «hecho»")
        ev = modelo.get("evaluacion_autor")
        if ev:
            for o in ev["oraciones"]:
                if not 1 <= o <= len(t):
                    p.append(f"oración fuera del texto: {o}")
            citas.append((ev["oraciones"][0], ev["cita_literal"]))
            if not _marca(ev["relacion"], ev["cita_literal"]):
                p.append(f"la cita «{ev['cita_literal']}» no tiene la marca de «{ev['relacion']}»")
        if modelo.get("soporte"):
            s = modelo["soporte"]
            citas.append((s["oracion"], s["cita_literal"]))
            if not _marca("soporte", s["cita_literal"]):
                p.append(f"la cita «{s['cita_literal']}» no dice que falte comprobarlo")
    for o, cita in citas:
        if not 1 <= o <= len(t):
            p.append(f"oración fuera del texto: {o}")
        elif not _cita_en(t[o - 1], cita):
            p.append(f"la oración {o} no dice «{cita}»")
    # Las cuatro líneas: las de contexto citan el texto; las que afirman algo se juzgan con el modelo.
    anot = c.verificacion["lineas"]
    if len(anot) != 4:
        return p + ["la verificación anota las cuatro líneas"]
    ok = []
    afirmaciones = []
    for i, a in enumerate(anot):
        if not _contiene(c.lineas[i], a["cita_linea"]) and a["cita_linea"] not in c.lineas[i]:
            p.append(f"la línea {i + 1} no dice «{a['cita_linea']}»")
        if a["rol"] == "contexto":
            if not 1 <= a["oracion_ref"] <= len(t):
                p.append(f"la línea {i + 1} se refiere a una oración que no existe")
            ok.append(True)
            afirmaciones.append(None)
        else:
            clave = "afirma_sobre" if c.evidencia["tipo"] == "alcance_texto" else "tipo_afirmacion"
            afirmacion = {clave: a[clave], "ia_sostiene": a["ia_sostiene"]}
            ok.append(_se_sigue(c, afirmacion) == a["ia_sostiene"])
            afirmaciones.append(afirmacion)
    if anot[3]["rol"] != "conclusion":
        p.append("la línea 4 es la conclusión")
    elif afirmaciones[3] != c.evidencia["afirmacion_ia"]:
        p.append("la evidencia no dice lo que concluye la IA en la línea 4")
    p += _quiebre(ok, c.linea_error if c.tiene_error else None)
    if c.tiene_error:
        k = c.linea_error
        if c.verificacion["linea_del_paso"] != k:
            p.append("el error debe estar en el paso declarado")
        for i in range(k, 4):
            if afirmaciones[i] is not None and afirmaciones[i] != afirmaciones[k - 1]:
                p.append(f"la línea {i + 1} no sigue coherente con el error")
            if afirmaciones[i] is None:
                p.append(f"después del error, la línea {i + 1} debe seguir el error, no resumir el texto")
    afirma = c.evidencia["afirmacion_ia"]
    se_sigue = _se_sigue(c, afirma)
    if c.tiene_error == (se_sigue == afirma["ia_sostiene"]):
        p.append("tiene_error no coincide con lo que el texto sostiene")
    si = lambda s: s.strip().lower().startswith("sí")
    if si(c.respuesta_ia) != afirma["ia_sostiene"] or si(c.lineas[3]) != afirma["ia_sostiene"]:
        p.append("la respuesta de la IA no dice «sí» o «no» según lo que sostiene")
    if si(c.respuesta_correcta) != se_sigue:
        p.append("la respuesta correcta no dice lo que el texto sostiene")
    if c.tiene_error and si(c.solucion_correcta[3]) != se_sigue:
        p.append("la solución correcta no llega a lo que el texto sostiene")
    # La reparación se arma con dos huecos: una opción correcta en cada uno y ninguna igual a la línea mala.
    rp = c.reparacion_piezas
    if c.tiene_error:
        huecos = (rp or {}).get("huecos", [])
        if len(huecos) != 2 or any(len(h["opciones"]) != 3 or sum(o["correcta"] for o in h["opciones"]) != 1 for h in huecos):
            p.append("la reparación lleva dos huecos de tres opciones con una sola correcta")
        else:
            armada = " ".join(next(o["texto"] for o in h["opciones"] if o["correcta"]) for h in huecos)
            if armada != c.linea_corregida:
                p.append("las piezas correctas no arman la línea corregida")
            roja = c.lineas[c.linea_error - 1]
            if any(f"{a['texto']} {b['texto']}" == roja for a in huecos[0]["opciones"] for b in huecos[1]["opciones"]):
                p.append("una combinación de piezas arma la línea del error")
            # La correcta no se puede delatar por el largo (lectura en frío de Neon, 24-nov).
            for i, h in enumerate(huecos):
                largos = [len(o["texto"]) for o in h["opciones"]]
                if max(largos) > 1.5 * min(largos):
                    p.append(f"en el hueco {i + 1} las opciones tienen largos muy distintos: {largos}")
                # Copiar un tramo de la línea marcada delata al distractor solo si la correcta no lo comparte.
                buena = next(o["texto"] for o in h["opciones"] if o["correcta"])
                if not _copia(buena, roja) and any(_copia(o["texto"], roja) for o in h["opciones"] if not o["correcta"]):
                    p.append(f"en el hueco {i + 1} un distractor copia la línea del error")
    elif rp is not None:
        p.append("un control no lleva reparación")
    for forma, texto in c.pistas.items():
        if _DELATA_ORACION.search(texto):
            p.append(f"la pista «{forma}» señala una oración")
    return p


# ---------------------------------------------------------------------------
# Estadística: la mediana con los datos ordenados (28-nov)
# ---------------------------------------------------------------------------

_ORDINAL_MEDIANA = {7: "cuarto", 9: "quinto"}


def _v_mediana_sin_ordenar(c: Caso) -> list[str]:
    v = c.verificacion
    datos = [int(x) for x in v["datos"]]
    n = len(datos)
    p = []
    if n not in _ORDINAL_MEDIANA:
        return [f"la mediana se pide con 7 o 9 datos, no con {n}"]
    m = n // 2
    ordenados = sorted(datos)
    mediana = ordenados[m]
    usada = ordenados if v["ordena"] else datos
    valor_ia = usada[m]
    lista = ", ".join(num(x) for x in datos)
    lista_ord = ", ".join(num(x) for x in ordenados)
    if int(v["mediana_ia"]) != valor_ia:
        p.append("mediana_ia no es el de en medio de la lista que usó la IA")
    if c.tiene_error != (valor_ia != mediana):
        p.append("tiene_error no coincide con la mediana recalculada")
    if datos[m] == mediana:
        p.append("sin ordenar, el de en medio ya es la mediana: el caso no obliga a ordenar")
    if c.evidencia["datos"] != datos or int(c.evidencia["mediana_ia"]) != valor_ia:
        p.append("la evidencia no trae los datos y la mediana de la IA")
    if not _contiene(c.enunciado, lista):
        p.append("el enunciado no trae los datos")
    # La verdad de cada línea, desde el texto: la línea 2 vale si la lista que usa está ordenada.
    ordenada_en_l2 = _contiene(c.lineas[1], lista_ord)
    valores_ok = [_contiene(c.lineas[0], lista), ordenada_en_l2, valor_ia == mediana, valor_ia == mediana]
    p += _quiebre(valores_ok, c.linea_error)
    ordinal = _ORDINAL_MEDIANA[n]
    esperados = [[f"{n} datos", lista], lista_ord if v["ordena"] else lista,
                 [f"el {ordinal}", num(valor_ia)], f"La mediana es {num(valor_ia)}"]
    p += _texto(c.lineas, esperados, "la IA")
    if not c.respuesta_ia.startswith(f"{num(valor_ia)} "):
        p.append("respuesta_ia no es el valor de la IA")
    if not c.respuesta_correcta.startswith(f"{num(mediana)} "):
        p.append(f"respuesta_correcta no es la mediana {mediana}")
    if c.tiene_error:
        correctos = [[f"{n} datos", lista], lista_ord, [f"el {ordinal}", num(mediana)], f"La mediana es {num(mediana)}"]
        p += _texto(c.solucion_correcta, correctos, "la solución correcta")
    return p


VERIFICADORES = {
    "mediana_sin_ordenar": _v_mediana_sin_ordenar,
    "alcance_cuantificador": _v_lectura,
    "atribucion_postura": _v_lectura,
    "signo_distribuir": _v_signo_distribuir,
    "desigualdad_negativo": _v_desigualdad_negativo,
    "porcentajes_sucesivos": _v_porcentajes_sucesivos,
    "proporcion_inversa": _v_proporcion_inversa,
    "razonamiento_invalido": _v_razonamiento_invalido,
    "afirmar_consecuente": _v_afirmar_consecuente,
    "negar_todos": _v_negar_todos,
    "complacencia": _v_complacencia,
}


def verificar_caso(c: Caso) -> list[str]:
    problemas = _revision_comun(c)
    verificador = VERIFICADORES.get(c.tipo)
    if verificador is None:
        problemas.append(f"tipo sin verificador: {c.tipo}")
    else:
        try:
            problemas += verificador(c)
        except (KeyError, ValueError, TypeError, ZeroDivisionError, IndexError) as e:
            problemas.append(f"no se pudo verificar: {e!r}")
    return [f"{c.id}: {x}" for x in problemas]


def verificar_banco(casos: list[Caso]) -> list[str]:
    problemas = []
    repetidos = [i for i, n in Counter(c.id for c in casos).items() if n > 1]
    if repetidos:
        problemas.append(f"ids repetidos: {repetidos}")
    # Un control no puede repetir el enunciado de un caso con error: el alumno lo reconocería.
    dobles = [k for k, n in Counter((c.tipo, c.enunciado) for c in casos).items() if n > 1]
    if dobles:
        problemas.append(f"enunciados repetidos dentro de un tipo: {[e for _, e in dobles]}")
    por_tipo: dict[str, Counter] = {}
    for c in casos:
        # Un ejemplo resuelto dedicado («-ej-») no se juega: no cuenta para el balance.
        if "-ej-" not in c.id:
            por_tipo.setdefault(c.tipo, Counter())[c.tiene_error] += 1
        elif c.tiene_error:
            problemas.append(f"{c.id}: un ejemplo resuelto es una respuesta correcta")
        problemas += verificar_caso(c)
    # Cada tipo de la tanda 1 necesita casos con error en el nivel 1, donde el error viene avisado.
    for tipo in {c.tipo for c in casos if c.tanda == 1}:
        en_nivel_1 = sum(1 for c in casos if c.tipo == tipo and c.tiene_error and 1 in c.niveles)
        if en_nivel_1 < 3:
            problemas.append(f"{tipo}: solo {en_nivel_1} casos con error en el nivel 1; hacen falta 3")
    for tipo, cuenta in por_tipo.items():
        if cuenta[True] != cuenta[False]:
            problemas.append(f"{tipo}: {cuenta[True]} casos con error y {cuenta[False]} controles; "
                             "deben ser iguales")
    return problemas
