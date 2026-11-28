"""Generadores de la tanda 1: casos con error sembrado y controles, de las mismas plantillas.

Cada generador elige parámetros, calcula la solución correcta con aritmética exacta
(fractions) y redacta las cuatro líneas de dos formas: la correcta y, si toca, la que
lleva una sola mutación en una línea declarada, con las líneas siguientes recalculadas a
partir de la línea alterada, como haría un chatbot que arrastra su error. La solución
correcta completa se guarda en los casos con error. El verificador (verificar.py) vuelve
a calcular todo desde los parámetros, sin usar este archivo.
"""
from __future__ import annotations

import random
from fractions import Fraction as F

from .formato import MENOS, dinero, mas_menos, num, pct
from .modelo import Caso


def _s(x) -> str:
    """Fracción como texto exacto para el JSON («-7/2», «5»)."""
    return str(F(x))


def _niveles(con_error: bool) -> list[int]:
    # El nivel 1 no lleva controles: ahí el error siempre viene avisado.
    return [1, 2, 3] if con_error else [2, 3]


def _sufijo(con_error: bool) -> str:
    return "e" if con_error else "c"


# ---------------------------------------------------------------------------
# Ecuación lineal: signo al distribuir un negativo,  a − b(x + e) = d
# ---------------------------------------------------------------------------

def _parentesis(e: int) -> str:
    return f"(x + {e})" if e > 0 else f"(x {MENOS} {-e})"


def _lineas_signo(a: int, b: int, e: int, d: int, con_error: bool) -> tuple[list[str], list, F]:
    termino = b * e if con_error else -b * e      # la mutación: no cambiar el signo de b·e
    k = a + termino
    izq = f"{MENOS}{b}x" if k == 0 else f"{num(k)} {MENOS} {b}x"
    if k > 0:
        paso = f"Resto {num(k)} en ambos lados"
    elif k < 0:
        paso = f"Sumo {num(-k)} en ambos lados"
    else:
        paso = "No hay número que pasar al otro lado"
    x_final = F(d - k, -b)
    lineas = [
        f"Distribuyo el {MENOS}{b}: {a} {MENOS} {b}x {mas_menos(termino)} = {num(d)}.",
        f"Simplifico: {izq} = {num(d)}.",
        f"{paso}: {MENOS}{b}x = {num(d - k)}.",
        f"Divido entre {MENOS}{b}: x = {num(x_final)}.",
    ]
    ecuaciones = [(-b, k, d), (-b, k, d), (-b, 0, d - k), (1, 0, x_final)]
    return lineas, ecuaciones, x_final


def signo_distribuir(rng: random.Random, con_error: bool, i: int) -> Caso:
    a = rng.randint(3, 25)
    b = rng.randint(2, 5)
    e = rng.choice([-5, -4, -3, -2, -1, 1, 2, 3, 4, 5])
    x = rng.randint(-4, 8)
    d = a - b * (x + e)
    lineas, ecuaciones, x_ia = _lineas_signo(a, b, e, d, con_error)
    correctas, _, _ = _lineas_signo(a, b, e, d, False)

    caso = Caso(
        id=f"signo_distribuir-{i + 1:02d}-{_sufijo(con_error)}",
        tipo="signo_distribuir",
        tanda=1,
        tema="ecuaciones lineales",
        niveles=_niveles(con_error),
        enunciado=f"Resuelve {a} {MENOS} {b}{_parentesis(e)} = {num(d)}.",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=1 if con_error else None,
        linea_corregida=correctas[0] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=f"x = {num(x_ia)}",
        respuesta_correcta=f"x = {num(x)}",
        regla=(f"Un signo menos delante del paréntesis cambia el signo de todo lo de adentro: "
               f"{MENOS}{b}{_parentesis(e)} = {MENOS}{b}x {mas_menos(-b * e)}."),
        jugada="sustituir",
        evidencia={"tipo": "sustitucion", "ecuacion": {"a": a, "b": b, "e": e, "d": d}, "x_ia": _s(x_ia)},
        verificacion={"a": a, "b": b, "e": e, "d": d,
                      "ecuaciones": [[_s(p), _s(q), _s(r)] for p, q, r in ecuaciones]},
    )
    if con_error:
        caso.razones = [
            {"texto": (f"Al distribuir, {MENOS}{b} por {num(e)} da {num(-b * e)}, "
                       f"no {num(b * e)}."), "correcta": True},
            {"texto": "Al pasar un número al otro lado de la igualdad no se le cambia el signo.",
             "correcta": False},
            {"texto": f"Para despejar x había que multiplicar por {MENOS}{b} en vez de dividir.",
             "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": (f"Antes de creerle, sustituye x = {num(x_ia)} en la ecuación original. "
                             f"¿Te da {num(d)}?"),
            "otra_linea": ("Sustituye el resultado de la IA en la ecuación original y luego revisa "
                           "cada paso en orden: busca el primero que ya no dice lo mismo que el anterior."),
            "prueba_no_cuadra": ("Al sustituir, resuelve primero el paréntesis, luego multiplica y al "
                                 "final compara con el lado derecho."),
        }
    else:
        caso.pistas = {
            "falsa_alarma": (f"Sustituye x = {num(x)} en la ecuación original. Si se cumple, "
                             "la respuesta está bien."),
        }
    return caso


# ---------------------------------------------------------------------------
# Desigualdad: dividir entre un negativo sin invertir el signo
# ---------------------------------------------------------------------------

_VOLTEAR = {">": "<", "<": ">"}


def desigualdad_negativo(rng: random.Random, con_error: bool, i: int) -> Caso:
    a = rng.randint(2, 6)
    b = rng.randint(1, 12)
    v = rng.randint(-3, 5)
    op = rng.choice([">", "<"])
    # Uno de cada tres casos divide entre un positivo, con error y sin error: en los errores con
    # positivo la IA invierte el signo sin deber hacerlo. Así el signo del coeficiente no delata la
    # verdad (auditoría de Neon, 24-nov). Todos los casos usan la misma frase («Divido ambos lados
    # entre…»): ninguna frase delata cuál está mal.
    positivo = i % 3 == 2
    coef = a if positivo else -a
    c = coef * v + b               # coef·x + b op c  ⇔  x op' v
    op_ok = op if positivo else _VOLTEAR[op]
    op_ia = _VOLTEAR[op_ok] if con_error else op_ok
    t_coef = f"{a}x" if positivo else f"{MENOS}{a}x"
    divisor = f"{a}" if positivo else f"({MENOS}{a})"
    cociente = f"{num(c - b)} ÷ {divisor}"
    entre = f"{a}" if positivo else f"{MENOS}{a}"

    def lineas_con(op3: str) -> list[str]:
        return [
            f"Parto de {t_coef} + {b} {op} {num(c)}.",
            f"Resto {b} en ambos lados: {t_coef} {op} {num(c - b)}.",
            f"Divido ambos lados entre {entre}: x {op3} {cociente}.",
            f"Entonces x {op3} {num(v)}.",
        ]

    lineas = lineas_con(op_ia)
    correctas = lineas_con(op_ok)
    correctas[2] = (f"Divido ambos lados entre {entre} y, como es negativo, invierto el signo: "
                    f"x {op_ok} {cociente}.") if not positivo else correctas[2]
    desigualdades = [(coef, b, op, c), (coef, 0, op, c - b), (1, 0, op_ia, v), (1, 0, op_ia, v)]
    prueba = v + 1 if op_ia == ">" else v - 1   # un valor que cumple la respuesta de la IA

    caso = Caso(
        id=f"desigualdad_negativo-{i + 1:02d}-{_sufijo(con_error)}",
        tipo="desigualdad_negativo",
        tanda=1,
        tema="desigualdades",
        # Invertir sin deber hacerlo no va en el nivel 1: ahí el ejemplo resuelto enseña a invertir
        # con un negativo, y el error avisado tiene que ser ese.
        niveles=[2, 3] if (con_error and positivo) else _niveles(con_error),
        enunciado=f"Resuelve la desigualdad {t_coef} + {b} {op} {num(c)}.",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=3 if con_error else None,
        linea_corregida=correctas[2] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=f"x {op_ia} {num(v)}",
        respuesta_correcta=f"x {op_ok} {num(v)}",
        regla=("Al dividir una desigualdad entre un número positivo el signo se queda igual; "
               "entre un número negativo, el signo se invierte."),
        jugada="sustituir",
        evidencia={"tipo": "valor_de_prueba", "desigualdad": {"coef": coef, "b": b, "op": op, "c": c},
                   "respuesta_ia": {"op": op_ia, "limite": v}},
        verificacion={"coef": coef, "b": b, "op": op, "c": c,
                      "desigualdades": [[_s(p), _s(q), o, _s(r)] for p, q, o, r in desigualdades]},
    )
    if con_error:
        caso.razones = [
            {"texto": ("Al dividir entre un número positivo el signo se queda igual: solo se invierte con un negativo."
                       if positivo else "Al dividir una desigualdad entre un número negativo hay que invertir el signo."),
             "correcta": True},
            {"texto": "Al restar el mismo número en ambos lados hay que invertir el signo.",
             "correcta": False},
            {"texto": "La división está mal calculada.", "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": (f"Toma un número que cumpla la respuesta de la IA, como x = {num(prueba)}, "
                             "y sustitúyelo en la desigualdad original. ¿Se cumple?"),
            "otra_linea": ("Prueba un número en la desigualdad original y en cada paso: busca el primer "
                           "paso donde ese número deja de dar lo mismo."),
            "prueba_no_cuadra": ("Elige un número que cumpla la respuesta de la IA, sustitúyelo en la "
                                 "desigualdad original y fíjate si lo de la izquierda queda de verdad "
                                 "mayor o menor que lo de la derecha."),
        }
    else:
        otro = v - 1 if op_ok == ">" else v + 1
        caso.pistas = {
            "falsa_alarma": (f"Un solo número no basta para un intervalo. Prueba x = {num(v)}: en la "
                             f"desigualdad original debe dar justo la igualdad. Luego prueba x = "
                             f"{num(prueba)} y x = {num(otro)}: uno debe cumplir la original y el otro no, "
                             "y el que la cumple debe ser el que cumple la respuesta."),
        }
    return caso


# ---------------------------------------------------------------------------
# Porcentajes sucesivos: «se cancelan» o «se suman»
# ---------------------------------------------------------------------------

# (sujeto, verbo «costar», verbo «tener», pronombre)
_ARTICULOS = [("unos tenis", "cuestan", "Tienen", "les"), ("una chamarra", "cuesta", "Tiene", "le"),
              ("una bicicleta", "cuesta", "Tiene", "le"), ("un celular", "cuesta", "Tiene", "le"),
              ("una mochila", "cuesta", "Tiene", "le")]


def porcentajes_sucesivos(rng: random.Random, con_error: bool, i: int, fijos: dict | None = None) -> Caso:
    fijos = fijos or {}
    P = F(fijos.get("precio") or rng.choice([200, 400, 500, 800, 1000, 1200, 1500, 2000]))
    articulo, cuesta, tiene, pron = fijos.get("articulo") or rng.choice(_ARTICULOS)
    variante = fijos.get("variante") or ("sube_baja" if i % 2 == 0 else "dos_descuentos")
    cap = articulo[0].upper() + articulo[1:]
    ident = fijos.get("id") or f"porcentajes_sucesivos-{i + 1:02d}-{_sufijo(con_error)}"

    if variante == "sube_baja":
        p = fijos.get("p") or rng.choice([10, 20, 25, 30, 40, 50])
        f1, f2 = F(100 + p, 100), F(100 - p, 100)
        P1, P2 = P * f1, P * f1 * f2
        final_ia = P if con_error else P2
        l3_ok = f"Con la bajada de {pct(p)}, sobre el precio nuevo: {dinero(P1)} × {num(f2)} = {dinero(P2)}."
        l3_mal = (f"La bajada de {pct(p)} cancela la subida de {pct(p)}, así que el precio regresa "
                  "al original.")
        cuerpo = [f"Precio original: {dinero(P)}.",
                  f"Con la subida de {pct(p)}: {dinero(P)} × {num(f1)} = {dinero(P1)}."]
        lineas = cuerpo + [l3_mal if con_error else l3_ok, f"Precio final: {dinero(final_ia)}."]
        correctas = cuerpo + [l3_ok, f"Precio final: {dinero(P2)}."]
        valores = [P, P1, None if con_error else P2, final_ia]
        linea_error = 3
        enunciado = (f"{cap} {cuesta} {dinero(P)}. Su precio sube {pct(p)} y al mes siguiente baja "
                     f"{pct(p)}. ¿Cuánto {cuesta} al final?")
        cambios = [p, -p]
        extremo = {"cambios": [100, -100], "factor_final": "0"}
        razon = "El segundo porcentaje se calcula sobre el precio que ya subió, no sobre el original."
        distractores = ["La subida está mal calculada.",
                        "Los porcentajes sí se cancelan; el error está en el precio original."]
        pista_extremo = ("Prueba un caso extremo: si algo sube 100 % y luego baja 100 %, ¿vuelve a "
                         "su precio o queda en $0?")
    else:
        d1 = fijos.get("d1") or rng.choice([10, 20, 25, 30])
        d2 = fijos.get("d2") or rng.choice([10, 20, 25, 30])
        f1, f2 = F(100 - d1, 100), F(100 - d2, 100)
        P1, P2 = P * f1, P * f1 * f2
        f_suma = F(100 - d1 - d2, 100)
        P_suma = P * f_suma
        final_ia = P_suma if con_error else P2
        l2_ok = f"Con el primer descuento, de {pct(d1)}: {dinero(P)} × {num(f1)} = {dinero(P1)}."
        l3_ok = (f"Con el segundo descuento, de {pct(d2)}, sobre el precio ya rebajado: "
                 f"{dinero(P1)} × {num(f2)} = {dinero(P2)}.")
        if con_error:
            l2 = f"Los dos descuentos juntos son {pct(d1)} + {pct(d2)} = {pct(d1 + d2)}."
            l3 = f"Precio con {pct(d1 + d2)} de descuento: {dinero(P)} × {num(f_suma)} = {dinero(P_suma)}."
        else:
            l2, l3 = l2_ok, l3_ok
        lineas = [f"Precio original: {dinero(P)}.", l2, l3, f"Precio final: {dinero(final_ia)}."]
        correctas = [f"Precio original: {dinero(P)}.", l2_ok, l3_ok, f"Precio final: {dinero(P2)}."]
        valores = [P, None if con_error else P1, P_suma if con_error else P2, final_ia]
        linea_error = 2
        enunciado = (f"{cap} {cuesta} {dinero(P)}. {tiene} {pct(d1)} de descuento y en caja {pron} "
                     f"hacen otro {pct(d2)} sobre el precio ya rebajado. ¿Cuánto se paga?")
        cambios = [-d1, -d2]
        extremo = {"cambios": [-50, -50], "factor_final": "1/4"}
        razon = ("El segundo descuento se aplica sobre el precio ya rebajado; los porcentajes no "
                 "se suman.")
        distractores = ["El primer descuento está mal calculado.",
                        "Los descuentos se suman al precio en lugar de restarse."]
        pista_extremo = ("Prueba un caso extremo: dos descuentos seguidos de 50 %, ¿dejan el precio "
                         "en $0 o en la cuarta parte?")

    caso = Caso(
        id=ident,
        tipo="porcentajes_sucesivos",
        tanda=1,
        tema="porcentajes",
        niveles=_niveles(con_error),
        enunciado=enunciado,
        lineas=lineas,
        tiene_error=con_error,
        linea_error=linea_error if con_error else None,
        linea_corregida=correctas[linea_error - 1] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=dinero(final_ia),
        respuesta_correcta=dinero(P2),
        regla="Cada porcentaje se calcula sobre el precio que hay en ese momento.",
        jugada="caso_extremo",
        evidencia={"tipo": "recalculo_o_extremo", "precio": _s(P), "cambios": cambios,
                   "precio_final_correcto": _s(P2), "extremo": extremo},
        verificacion={"variante": variante, "precio": _s(P), "cambios": cambios,
                      "valores": [None if x is None else _s(x) for x in valores]},
    )
    if con_error:
        caso.razones = [{"texto": razon, "correcta": True}] + [
            {"texto": t, "correcta": False} for t in distractores]
        caso.pistas = {
            "acepto_error": pista_extremo,
            "otra_linea": ("Calcula tú cada paso con el precio que va quedando y compara con lo que "
                           "escribió la IA, renglón por renglón."),
            "prueba_no_cuadra": ("Cada porcentaje se aplica al precio que hay en ese momento: "
                                 "multiplica paso por paso."),
        }
    else:
        caso.pistas = {
            "falsa_alarma": ("Rehaz las cuentas paso por paso con el precio que va quedando. Si te da "
                             "lo mismo, la respuesta está bien."),
        }
    return caso


# ---------------------------------------------------------------------------
# Proporción inversa tratada como directa (con controles inversos y directos)
# ---------------------------------------------------------------------------

# (plural, tarea, unidad plural, unidad singular, artículo de la unidad)
_INVERSAS = [("albañiles", "construir la barda", "días", "día", "los"),
             ("pintores", "pintar la escuela", "días", "día", "los"),
             ("máquinas", "terminar el pedido", "horas", "hora", "las"),
             ("llaves", "llenar el tinaco", "horas", "hora", "las")]
_DIRECTAS = [("cuadernos", "cuestan"), ("lápices", "cuestan"), ("boletos", "cuestan")]


def _unidad(n, singular: str, plural: str) -> str:
    return singular if F(n) == 1 else plural


def _combos_inversos() -> list[tuple[int, int, int]]:
    combos = []
    for w in range(2, 7):
        for w2 in range(2, 11):
            if w2 == w:
                continue
            for t in range(2, 25):
                if (w * t) % w2 == 0 and (w2 * t) % w == 0 and (w * t) // w2 > 1:
                    combos.append((w, t, w2))
    return combos


_COMBOS = _combos_inversos()


def proporcion_inversa(rng: random.Random, con_error: bool, i: int) -> Caso:
    # Uno de cada cuatro casos, con error o sin él, es de proporción directa. Así las dos relaciones
    # y los dos métodos aparecen con error y sin error, y ni el contexto ni la frase delatan la verdad:
    # hay que saber qué relación corresponde.
    directo = i % 4 == 3
    ident = f"proporcion_inversa-{i + 1:02d}-{_sufijo(con_error)}"
    if directo:
        return _proporcion_directa(rng, ident, con_error)

    w, t, w2 = rng.choice(_COMBOS)
    nombres, tarea, upl, usg, art = rng.choice(_INVERSAS)
    correcto = F(w * t, w2)
    final_ia = F(w2 * t, w) if con_error else correcto

    def lineas_con(directa: bool, final: F) -> list[str]:
        if directa:
            l2 = f"Planteo la proporción: {w}/{t} = {w2}/x."
            l3 = f"Despejo: x = ({w2} × {t}) ÷ {w} = {num(final)}."
        else:
            l2 = f"El producto se mantiene: {w} × {t} = {w2} × x."
            l3 = f"Despejo: x = ({w} × {t}) ÷ {w2} = {num(final)}."
        return [f"{w} {nombres} tardan {t} {upl} en {tarea}.", l2, l3,
                f"{w2} {nombres} tardan {num(final)} {_unidad(final, usg, upl)}."]

    lineas = lineas_con(con_error, final_ia)
    correctas = lineas_con(False, correcto)
    mas_o_menos = "más" if w2 > w else "menos"

    caso = Caso(
        id=ident,
        tipo="proporcion_inversa",
        tanda=1,
        tema="proporcionalidad",
        niveles=_niveles(con_error),
        enunciado=(f"Si {w} {nombres} tardan {t} {upl} en {tarea}, ¿cuánto tardan {w2} {nombres} "
                   "trabajando al mismo ritmo?"),
        lineas=lineas,
        tiene_error=con_error,
        linea_error=2 if con_error else None,
        linea_corregida=correctas[1] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=f"{num(final_ia)} {_unidad(final_ia, usg, upl)}",
        respuesta_correcta=f"{num(correcto)} {_unidad(correcto, usg, upl)}",
        regla=(f"Si cambia el número de {nombres}, el tiempo cambia al revés: el producto "
               f"{nombres} × {upl} se mantiene. Es proporción inversa."),
        jugada="estimar",
        evidencia={"tipo": "direccion", "referencia": t, "debe_ser": "menor" if w2 > w else "mayor"},
        verificacion={"relacion_real": "inversa", "relacion_usada": "directa" if con_error else "inversa",
                      "w": w, "t": t, "w2": w2, "final_ia": _s(final_ia)},
    )
    if con_error:
        caso.razones = [
            {"texto": (f"Con {mas_o_menos} {nombres} el tiempo cambia al revés: el producto "
                       f"{nombres} × {upl} se mantiene."), "correcta": True},
            {"texto": "La división está mal hecha.", "correcta": False},
            {"texto": f"Faltaba convertir {art} {upl} a otra unidad.", "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": (f"Antes de hacer cuentas: con {mas_o_menos} {nombres}, ¿debería tardar "
                             f"más o menos de {t} {upl}?"),
            "otra_linea": (f"Revisa cada paso preguntándote si respeta lo que pasa en la realidad: con "
                           f"más {nombres}, ¿el tiempo sube o baja?"),
            "prueba_no_cuadra": (f"Compara la respuesta con {art} {t} {upl} originales: ¿va en la "
                                 "dirección que tiene sentido?"),
        }
    else:
        caso.pistas = {
            "falsa_alarma": (f"Con {mas_o_menos} {nombres}, el tiempo debe ir al revés. Revisa si la "
                             "respuesta va en esa dirección y si el producto se mantiene."),
        }
    return caso


def _proporcion_directa(rng: random.Random, ident: str, con_error: bool = False) -> Caso:
    """Proporción directa. El caso con error usa el producto constante, como si fuera inversa.

    El error directo no va en el nivel 1: el ejemplo resuelto del tipo es inverso y usa el producto,
    y no se puede enseñar un método como correcto y enseguida presentarlo como el error avisado.
    """
    cosas, verbo = rng.choice(_DIRECTAS)
    while True:
        n1 = rng.randint(2, 6)
        u = rng.choice([12, 15, 18, 20, 25])
        n2 = rng.choice([n for n in range(2, 11) if n != n1])
        C, C2 = n1 * u, n2 * u
        final_ia = F(n1 * C, n2) if con_error else F(C2)
        if (final_ia * 100).denominator == 1:
            break

    def lineas_con(producto: bool, final: F) -> list[str]:
        if producto:
            l2 = f"El producto se mantiene: {n1} × {C} = {n2} × x."
            l3 = f"Despejo: x = ({n1} × {C}) ÷ {n2} = {num(final)}."
        else:
            l2 = f"Planteo la proporción: {n1}/{C} = {n2}/x."
            l3 = f"Despejo: x = ({n2} × {C}) ÷ {n1} = {num(final)}."
        return [f"{n1} {cosas} {verbo} {dinero(C)}.", l2, l3, f"{n2} {cosas} {verbo} {dinero(final)}."]

    lineas = lineas_con(con_error, final_ia)
    correctas = lineas_con(False, F(C2))
    mas_o_menos = "más" if n2 > n1 else "menos"
    caso = Caso(
        id=ident,
        tipo="proporcion_inversa",
        tanda=1,
        tema="proporcionalidad",
        niveles=[2, 3],
        enunciado=f"Si {n1} {cosas} {verbo} {dinero(C)}, ¿cuánto {verbo} {n2} {cosas} iguales?",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=2 if con_error else None,
        linea_corregida=correctas[1] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=dinero(final_ia),
        respuesta_correcta=dinero(C2),
        regla=(f"Si cada uno cuesta lo mismo, el precio crece igual que la cantidad de {cosas}: "
               "es proporción directa."),
        jugada="estimar",
        evidencia={"tipo": "direccion", "referencia": C, "debe_ser": "mayor" if n2 > n1 else "menor"},
        verificacion={"relacion_real": "directa", "relacion_usada": "inversa" if con_error else "directa",
                      "n1": n1, "C": C, "n2": n2, "final_ia": _s(final_ia)},
    )
    if con_error:
        caso.razones = [
            {"texto": (f"Con {mas_o_menos} {cosas} se paga {mas_o_menos}: el precio crece igual que la "
                       "cantidad, es proporción directa."), "correcta": True},
            {"texto": "La división está mal hecha.", "correcta": False},
            {"texto": "Faltaba sumar lo que cuesta uno solo.", "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": (f"Antes de hacer cuentas: con {mas_o_menos} {cosas}, ¿deberías pagar más o "
                             f"menos de {dinero(C)}?"),
            "otra_linea": (f"Revisa cada paso preguntándote si respeta lo que pasa en la realidad: con "
                           f"más {cosas}, ¿el precio sube o baja?"),
            "prueba_no_cuadra": (f"Compara la respuesta con los {dinero(C)} originales: ¿va en la "
                                 "dirección que tiene sentido?"),
        }
    else:
        caso.pistas = {"falsa_alarma": (f"Piensa si con {mas_o_menos} {cosas} el precio sube o baja, y "
                                        "si la respuesta va en esa dirección.")}
    return caso


# ---------------------------------------------------------------------------
# Estadística: la mediana se busca con los datos ordenados (28-nov)
# ---------------------------------------------------------------------------
#
# El error es el de muchos chatbots y alumnos: tomar el dato de en medio de la lista tal como viene.
# Los datos son números inventados para el problema (no son estadísticas reales) y siempre traen un
# dato atípico, para que el alumno vea que la mediana no se mueve con él. En todos los casos, con error
# y sin él, el de en medio de la lista desordenada no es la mediana: el caso siempre pide ordenar.

ORDINAL_MEDIANA = {7: "cuarto", 9: "quinto"}
# (quién anotó qué, unidad, rango típico, rango del dato atípico)
_MEDIANAS = [
    ("alumnos de una secundaria de Oaxaca anotaron cuántos minutos tardan en llegar a la escuela",
     "minutos", (6, 40), (75, 120)),
    ("parcelas de un ejido de Veracruz reportaron cuántos kilos de café cosecharon el sábado",
     "kilos", (30, 90), (180, 260)),
    ("puestos de un tianguis de Puebla contaron cuántos elotes vendieron el domingo",
     "elotes", (20, 70), (150, 220)),
    ("familias de una colonia de Monterrey anotaron cuántos litros de agua usaron en un día",
     "litros", (90, 250), (600, 900)),
]


def _lista(datos: list[int]) -> str:
    return ", ".join(num(x) for x in datos)


def lineas_mediana(datos: list[int], ordena: bool, unidad: str) -> tuple[list[str], int]:
    """Las cuatro líneas de la IA: con `ordena`, la solución correcta; sin él, el de en medio sin ordenar."""
    n = len(datos)
    m = n // 2
    ordenados = sorted(datos)
    usada = ordenados if ordena else datos
    valor = usada[m]
    l2 = (f"Los ordeno de menor a mayor: {_lista(ordenados)}." if ordena
          else f"Tomo los datos en el orden en que vienen: {_lista(datos)}.")
    return [f"Hay {n} datos: {_lista(datos)}.", l2,
            f"Con {n} datos, el de en medio es el {ORDINAL_MEDIANA[n]}: {num(valor)}.",
            f"La mediana es {num(valor)} {unidad}."], valor


def mediana_sin_ordenar(rng: random.Random, con_error: bool, i: int) -> Caso:
    ident = f"mediana_sin_ordenar-{i + 1:02d}-{_sufijo(con_error)}"
    quienes, unidad, (lo, hi), (alo, ahi) = rng.choice(_MEDIANAS)
    n = rng.choice([7, 9])
    m = n // 2
    while True:
        datos = rng.sample(range(lo, hi + 1), n - 1) + [rng.randint(alo, ahi)]
        rng.shuffle(datos)
        if datos[m] != sorted(datos)[m]:
            break
    mediana = sorted(datos)[m]
    lineas, valor_ia = lineas_mediana(datos, not con_error, unidad)
    correctas, _ = lineas_mediana(datos, True, unidad)
    ordinal = ORDINAL_MEDIANA[n]
    caso = Caso(
        id=ident,
        tipo="mediana_sin_ordenar",
        tanda=1,
        tema="estadística",
        niveles=_niveles(con_error),
        enunciado=f"{n} {quienes}: {_lista(datos)}. ¿Cuál es la mediana de estos datos?",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=2 if con_error else None,
        linea_corregida=correctas[1] if con_error else None,
        solucion_correcta=correctas if con_error else None,
        respuesta_ia=f"{num(valor_ia)} {unidad}",
        respuesta_correcta=f"{num(mediana)} {unidad}",
        regla=("La mediana es el dato de en medio cuando los datos están ordenados de menor a mayor. "
               "Sin ordenar, el de en medio de la lista puede ser cualquiera."),
        jugada="recalcular",
        evidencia={"tipo": "mediana", "datos": datos, "mediana_ia": valor_ia},
        verificacion={"datos": datos, "ordena": not con_error, "mediana_ia": valor_ia, "unidad": unidad},
    )
    if con_error:
        caso.razones = [
            {"texto": ("La mediana se busca con los datos ordenados de menor a mayor, y la IA tomó el de "
                       "en medio sin ordenar."), "correcta": True},
            {"texto": f"Con {n} datos, el de en medio no es el {ordinal}.", "correcta": False},
            {"texto": f"La mediana se saca sumando todos los datos y dividiendo entre {n}.", "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": ("Si escribes los mismos datos en otro orden, ¿la mediana debería cambiar? "
                             "Fíjate qué hizo la IA con el orden."),
            "otra_linea": ("Antes de contar hasta el de en medio, revisa en qué orden estaban los datos "
                           "que usó la IA."),
            "prueba_no_cuadra": "Ordena tú los datos de menor a mayor, uno por uno, y luego cuenta hasta el de en medio.",
        }
    else:
        caso.pistas = {"falsa_alarma": ("Revisa si la IA ordenó los datos antes de buscar el de en medio, y "
                                        "cuenta tú hasta el de en medio.")}
    return caso


GENERADORES = {
    "signo_distribuir": signo_distribuir,
    "desigualdad_negativo": desigualdad_negativo,
    "porcentajes_sucesivos": porcentajes_sucesivos,
    "proporcion_inversa": proporcion_inversa,
    "mediana_sin_ordenar": mediana_sin_ordenar,
}

# Casos fijos para el pitch y el modo demo (el ejemplo de los tenis del guion).
DEMO = [
    ("porcentajes_sucesivos", True, {"id": "porcentajes_sucesivos-demo-e", "precio": 1000, "p": 20,
                                     "variante": "sube_baja",
                                     "articulo": ("unos tenis", "cuestan", "Tienen", "les")}),
    ("porcentajes_sucesivos", False, {"id": "porcentajes_sucesivos-demo-c", "precio": 1000, "p": 20,
                                      "variante": "sube_baja",
                                      "articulo": ("una chamarra", "cuesta", "Tiene", "le")}),
]
