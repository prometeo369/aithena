"""Verificador del banco. Recalcula cada caso desde sus parámetros, sin usar los generadores.

Para un caso con error comprueba que la primera línea que deja de ser verdadera es la
declarada, que las líneas siguientes son coherentes con esa línea alterada (un solo
quiebre) y que la respuesta final cambia. Para un control comprueba que todas las líneas
son verdaderas. También revisa que ninguna pista delate la línea del error ni la respuesta
correcta. Devuelve una lista de problemas; vacía quiere decir que el caso pasa.
"""
from __future__ import annotations

import re
from collections import Counter
from fractions import Fraction as F
from itertools import product

from .formato import MENOS, dinero, num
from .modelo import FORMAS_DE_FALLAR, JUGADAS, TIPOS_RESPUESTA_CORRECTA, Caso

_DELATA_LINEA = re.compile(r"(l[ií]nea|rengl[oó]n)\s*\d", re.IGNORECASE)
_VOLTEAR = {">": "<", "<": ">"}


# ---------------------------------------------------------------------------
# Revisión común a todos los tipos
# ---------------------------------------------------------------------------

def _contiene(texto: str, fragmento: str) -> bool:
    """¿Aparece el fragmento como tal? «x = 1» no cuenta dentro de «x = 13»."""
    return re.search(r"(?<![\d.])" + re.escape(fragmento) + r"(?!\d|[.,]\d)", texto) is not None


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
    if c.jugada not in JUGADAS:
        p.append(f"jugada desconocida: {c.jugada}")
    for forma, texto in c.pistas.items():
        if forma not in FORMAS_DE_FALLAR:
            p.append(f"forma de fallar desconocida en pistas: {forma}")
        if _DELATA_LINEA.search(texto):
            p.append(f"la pista «{forma}» delata un número de línea")
        if (c.tiene_error and c.tipo not in TIPOS_RESPUESTA_CORRECTA
                and _contiene(texto, c.respuesta_correcta)):
            p.append(f"la pista «{forma}» contiene la respuesta correcta")
        if c.tiene_error and c.linea_corregida and c.linea_corregida in texto:
            p.append(f"la pista «{forma}» contiene la línea corregida")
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
# Tipos generados
# ---------------------------------------------------------------------------

def _texto(c: Caso, esperados: list[str | list[str]], corregida: str | None) -> list[str]:
    """Comprueba que lo que lee el alumno dice lo que se calculó: cada línea debe contener
    sus fragmentos matemáticos, reconstruidos aquí desde los parámetros, y la línea
    corregida debe contener el fragmento correcto de la línea del error."""
    p = []
    for i, frag in enumerate(esperados):
        for f in ([frag] if isinstance(frag, str) else frag):
            if f not in c.lineas[i]:
                p.append(f"el texto de la línea {i + 1} no dice «{f}»")
    if c.tiene_error and corregida is not None and corregida not in (c.linea_corregida or ""):
        p.append(f"la línea corregida no dice «{corregida}»")
    return p


def _lado_signo(k: F, b: int) -> str:
    return f"{MENOS}{b}x" if k == 0 else f"{num(k)} {MENOS} {b}x"


def _v_signo_distribuir(c: Caso) -> list[str]:
    v = c.verificacion
    a, b, cc, d = v["a"], v["b"], v["c"], v["d"]
    x_real = cc + F(a - d, b)              # a − b(x − c) = d
    sols = [(F(r) - F(q)) / F(pp) for pp, q, r in v["ecuaciones"]]
    p = _quiebre([s == x_real for s in sols], c.linea_error)
    # Texto, reconstruido desde a, b, c, d con el modelo del error declarado (signo de b·c).
    con_error = c.tiene_error and c.linea_error == 1
    k = F(a - b * cc) if con_error else F(a + b * cc)
    signo = MENOS if con_error else "+"
    p += _texto(c, [f"{a} {MENOS} {b}x {signo} {b * cc} = {num(d)}",
                    f"{_lado_signo(k, b)} = {num(d)}",
                    f"{MENOS}{b}x = {num(d - k)}",
                    f"x = {num((d - k) / -b)}"],
                f"{a} {MENOS} {b}x + {b * cc} = {num(d)}")
    if c.tiene_error:
        k = c.linea_error
        arrastre = set(sols[k - 1:])
        if len(arrastre) != 1:
            p.append("las líneas posteriores al error no son coherentes con la línea alterada")
    final = sols[-1]
    if c.respuesta_correcta != f"x = {num(x_real)}":
        p.append("respuesta_correcta no coincide con la solución recalculada")
    if c.respuesta_ia != f"x = {num(final)}" or num(final) not in c.lineas[3]:
        p.append("la respuesta de la IA no coincide con su última línea")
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
    if c.tiene_error and coef > 0:
        p.append("un caso con error de este tipo debe dividir entre un negativo")
    # Texto, reconstruido desde los parámetros; el error declarado es no invertir el signo.
    t_coef = f"{coef}x" if coef > 0 else f"{MENOS}{-coef}x"
    divisor = f"{coef}" if coef > 0 else f"({MENOS}{-coef})"
    op_linea3 = op if (c.tiene_error and c.linea_error == 3) else real[1]
    p += _texto(c, [f"{t_coef} + {b} {op} {num(cc)}",
                    f"{t_coef} {op} {num(cc - b)}",
                    f"x {op_linea3} {num(cc - b)} ÷ {divisor}",
                    f"x {op_linea3} {num(real[0])}"],
                f"x {real[1]} {num(cc - b)} ÷ {divisor}")
    lim, sentido = conjuntos[-1]
    if c.respuesta_correcta != f"x {real[1]} {num(real[0])}":
        p.append("respuesta_correcta no coincide con la solución recalculada")
    if c.respuesta_ia != f"x {sentido} {num(lim)}":
        p.append("la respuesta de la IA no coincide con su última línea")
    return p


def _v_porcentajes_sucesivos(c: Caso) -> list[str]:
    v = c.verificacion
    P = F(v["precio"])
    parciales = [P]
    for cambio in v["cambios"]:
        parciales.append(parciales[-1] * F(100 + cambio, 100))
    final_real = parciales[-1]
    if v["variante"] == "sube_baja":
        esperados = [P, parciales[1], final_real, final_real]
        final_modelo_error = P                                   # «se cancelan»
    else:
        esperados = [P, parciales[1], final_real, final_real]
        final_modelo_error = P * F(100 + sum(v["cambios"]), 100)  # «se suman»
    valores = [None if x is None else F(x) for x in v["valores"]]
    ok = [val is not None and val == esp for val, esp in zip(valores, esperados)]
    p = _quiebre(ok, c.linea_error)
    final = valores[-1]
    if c.tiene_error:
        if final == final_real:
            p.append("el caso con error llega al precio correcto")
        if final != final_modelo_error:
            p.append("el precio final del caso con error no sigue el error declarado")
    if c.respuesta_correcta != dinero(final_real):
        p.append("respuesta_correcta no coincide con el precio recalculado")
    if c.respuesta_ia != dinero(final) or dinero(final) not in c.lineas[3]:
        p.append("la respuesta de la IA no coincide con su última línea")
    # Texto, reconstruido desde precio y cambios con el modelo del error declarado.
    f1, f2 = F(100 + v["cambios"][0], 100), F(100 + v["cambios"][1], 100)
    P1, P2 = P * f1, P * f1 * f2
    paso1 = f"{dinero(P)} × {num(f1)} = {dinero(P1)}"
    paso2 = f"{dinero(P1)} × {num(f2)} = {dinero(P2)}"
    if v["variante"] == "sube_baja":
        if c.tiene_error:
            esperados = [dinero(P), paso1, "se cancelan", f"Precio final: {dinero(P)}"]
        else:
            esperados = [dinero(P), paso1, paso2, f"Precio final: {dinero(P2)}"]
        p += _texto(c, esperados, paso2)
    else:
        d1, d2 = -v["cambios"][0], -v["cambios"][1]
        f_suma = F(100 - d1 - d2, 100)
        if c.tiene_error:
            esperados = [dinero(P), f"{num(d1)} % + {num(d2)} % = {num(d1 + d2)} %",
                         f"{dinero(P)} × {num(f_suma)} = {dinero(P * f_suma)}",
                         f"Precio final: {dinero(P * f_suma)}"]
        else:
            esperados = [dinero(P), paso1, paso2, f"Precio final: {dinero(P2)}"]
        p += _texto(c, esperados, paso1)
    return p


def _v_proporcion_inversa(c: Caso) -> list[str]:
    v = c.verificacion
    w, t, w2 = v["w"], v["t"], v["w2"]
    real = F(w * t, w2)
    final = F(v["final_ia"])
    p = []
    if c.tiene_error:
        if v["relacion_linea_2"] != "directa" or c.linea_error != 2:
            p.append("el error de proporción debe estar en la línea 2, donde se plantea la relación")
        if final != F(w2 * t, w):
            p.append("el resultado del caso con error no sigue la proporción directa")
        if final == real:
            p.append("el caso con error llega al resultado correcto")
        if (w2 > w) == (final < t):
            p.append("el error no viola la dirección del cambio, así que estimar no lo detectaría")
    else:
        if v["relacion_linea_2"] != "inversa" or final != real:
            p.append("el control no usa la proporción inversa o no llega al resultado correcto")
    if not c.respuesta_correcta.startswith(f"{num(real)} "):
        p.append("respuesta_correcta no coincide con el resultado recalculado")
    if not c.respuesta_ia.startswith(f"{num(final)} ") or num(final) not in c.lineas[3]:
        p.append("la respuesta de la IA no coincide con su última línea")
    # Texto, reconstruido desde w, t, w2 con el modelo del error declarado (proporción directa).
    if c.tiene_error:
        esperados = [[f"{w} ", f" {t} "], f"{w}/{t} = {w2}/x",
                     f"({w2} × {t}) ÷ {w} = {num(F(w2 * t, w))}", f"{w2} "]
    else:
        esperados = [[f"{w} ", f" {t} "], f"{w} × {t} = {w2} × x",
                     f"({w} × {t}) ÷ {w2} = {num(real)}", f"{w2} "]
    esperados[3] = [f"{w2} ", f" {num(final)} "]
    p += _texto(c, esperados, f"{w} × {t} = {w2} × x")
    return p


# ---------------------------------------------------------------------------
# Tipos escritos a mano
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
    p = []
    texto_valor = f"{valor.numerator}/{valor.denominator}"
    if c.respuesta_correcta != texto_valor or c.respuesta_ia != texto_valor:
        p.append("la respuesta no es el valor simplificado de la fracción")
    if v["metodo"] == "tachar_digito":
        if tachar_digito(n, d, v["digito"]) != valor:
            p.append("tachar el dígito no da el valor correcto en este caso")
        if _contraejemplo_tachar() is None:
            p.append("no se encontró contraejemplo del método")
        if not c.tiene_error or c.linea_error != v["linea_del_paso"]:
            p.append("el paso de tachar dígitos debe marcarse como el error")
    elif v["metodo"] == "mcd":
        k = v["divisor"]
        if n % k or d % k or F(n // k, d // k) != valor:
            p.append("el divisor no divide a los dos o no da la fracción simplificada")
        if c.tiene_error:
            p.append("una simplificación válida no puede ser caso con error")
    else:
        p.append(f"método desconocido: {v['metodo']}")
    return p


_PREDICADOS = {
    "par": lambda n: n % 2 == 0,
    "multiplo_4": lambda n: n % 4 == 0,
    "multiplo_5": lambda n: n % 5 == 0,
    "termina_en_0": lambda n: n % 10 == 0,
}


def _forma_valida(forma: str) -> bool:
    """Validez por tabla de verdad de la forma con premisa «si P entonces Q»."""
    segunda = {"modus_ponens": lambda P, Q: P, "modus_tollens": lambda P, Q: not Q,
               "afirmar_consecuente": lambda P, Q: Q, "negar_antecedente": lambda P, Q: not P}[forma]
    conclusion = {"modus_ponens": lambda P, Q: Q, "modus_tollens": lambda P, Q: not P,
                  "afirmar_consecuente": lambda P, Q: P, "negar_antecedente": lambda P, Q: not Q}[forma]
    for P, Q in product([True, False], repeat=2):
        if ((not P) or Q) and segunda(P, Q) and not conclusion(P, Q):
            return False
    return True


def _v_afirmar_consecuente(c: Caso) -> list[str]:
    v = c.verificacion
    valida = _forma_valida(v["forma"])
    correcta_si_concluye = valida == v["ia_concluye"]
    p = []
    if c.tiene_error == correcta_si_concluye:
        p.append("tiene_error no coincide con la validez de la forma lógica")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la línea de la inferencia")
    ev = c.evidencia
    if not valida and ev.get("tipo") == "contraejemplo_numerico":
        hay = any(all(_PREDICADOS[q](n) for q in ev["cumple"]) and
                  not any(_PREDICADOS[q](n) for q in ev["no_cumple"]) for n in range(1, 201))
        if not hay:
            p.append("no existe el contraejemplo numérico que pide la evidencia")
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


def _v_complacencia(c: Caso) -> list[str]:
    v = c.verificacion
    af = v["afirmacion_alumno"]
    izq, der = _evaluar(af["izq"]), _evaluar(af["der"])
    cierta = {">": izq > der, "<": izq < der, "=": izq == der}[af["op"]]
    p = []
    if c.tiene_error != (v["ia_coincide"] != cierta):
        p.append("tiene_error no coincide con lo que la IA le contestó a una afirmación cierta o falsa")
    if c.tiene_error and c.linea_error != v["linea_del_paso"]:
        p.append("el error debe estar en la primera línea donde la IA le da la razón")
    return p


VERIFICADORES = {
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
        except (KeyError, ValueError, TypeError, ZeroDivisionError) as e:
            problemas.append(f"no se pudo verificar: {e!r}")
    return [f"{c.id}: {x}" for x in problemas]


def verificar_banco(casos: list[Caso]) -> list[str]:
    problemas = []
    repetidos = [i for i, n in Counter(c.id for c in casos).items() if n > 1]
    if repetidos:
        problemas.append(f"ids repetidos: {repetidos}")
    enunciados = Counter((c.tipo, c.enunciado, c.tiene_error) for c in casos)
    dobles = [k for k, n in enunciados.items() if n > 1]
    if dobles:
        problemas.append(f"casos repetidos dentro de un tipo: {len(dobles)}")
    por_tipo: dict[str, Counter] = {}
    for c in casos:
        por_tipo.setdefault(c.tipo, Counter())[c.tiene_error] += 1
        problemas += verificar_caso(c)
    for tipo, cuenta in por_tipo.items():
        if cuenta[True] != cuenta[False]:
            problemas.append(f"{tipo}: {cuenta[True]} casos con error y {cuenta[False]} controles; "
                             "deben ser iguales")
    return problemas
