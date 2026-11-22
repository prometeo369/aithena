"""Generadores de la tanda 1: casos con error sembrado y controles, de las mismas plantillas.

Cada generador calcula la solución correcta con aritmética exacta (fractions), aplica a
lo más una mutación en una línea declarada y recalcula las líneas siguientes a partir de
la línea alterada, como haría un chatbot que arrastra su error. El verificador
(verificar.py) vuelve a calcular todo desde los parámetros, sin usar este archivo.
"""
from __future__ import annotations

import random
from fractions import Fraction as F

from .formato import MENOS, dinero, num, pct
from .modelo import Caso


def _s(x) -> str:
    """Fracción como texto exacto para el JSON («-7/2», «5»)."""
    return str(F(x))


def _niveles(con_error: bool) -> list[int]:
    # El nivel 1 no lleva controles: ahí el error siempre viene avisado.
    return [1, 2, 3] if con_error else [2, 3]


# ---------------------------------------------------------------------------
# Ecuación lineal: signo al distribuir un negativo
# ---------------------------------------------------------------------------

def signo_distribuir(rng: random.Random, con_error: bool, i: int) -> Caso:
    a = rng.randint(3, 12)
    b = rng.randint(2, 5)
    c = rng.randint(1, 5)
    x = rng.randint(-4, 8)
    d = a - b * (x - c)                       # a − b(x − c) = d tiene solución x
    k = a - b * c if con_error else a + b * c  # término independiente tras distribuir
    x_ia = F(d - k, -b)

    signo_bc = MENOS if con_error else "+"
    izq = f"{MENOS}{b}x" if k == 0 else f"{num(k)} {MENOS} {b}x"
    if k > 0:
        paso = f"Resto {num(k)} en ambos lados"
    elif k < 0:
        paso = f"Sumo {num(-k)} en ambos lados"
    else:
        paso = "No hay número que pasar al otro lado"

    lineas = [
        f"Distribuyo el {MENOS}{b}: {a} {MENOS} {b}x {signo_bc} {b * c} = {num(d)}.",
        f"Simplifico: {izq} = {num(d)}.",
        f"{paso}: {MENOS}{b}x = {num(d - k)}.",
        f"Divido entre {MENOS}{b}: x = {num(x_ia)}.",
    ]
    # Cada línea como ecuación p·x + q = r.
    ecuaciones = [(-b, k, d), (-b, k, d), (-b, 0, d - k), (1, 0, x_ia)]

    caso = Caso(
        id=f"signo_distribuir-{i + 1:02d}-{'e' if con_error else 'c'}",
        tipo="signo_distribuir",
        tanda=1,
        tema="ecuaciones lineales",
        niveles=_niveles(con_error),
        enunciado=f"Resuelve {a} {MENOS} {b}(x {MENOS} {c}) = {num(d)}.",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=1 if con_error else None,
        linea_corregida=(f"Distribuyo el {MENOS}{b}: {a} {MENOS} {b}x + {b * c} = {num(d)}."
                         if con_error else None),
        respuesta_ia=f"x = {num(x_ia)}",
        respuesta_correcta=f"x = {num(x)}",
        regla=(f"Un signo menos delante del paréntesis cambia el signo de todo lo de adentro: "
               f"{MENOS}{b}(x {MENOS} {c}) = {MENOS}{b}x + {b * c}."),
        jugada="sustituir",
        evidencia={"tipo": "sustitucion", "a": a, "b": b, "c": c, "lado_derecho": d,
                   "valor_ia": _s(x_ia)},
        verificacion={"a": a, "b": b, "c": c, "d": d,
                      "ecuaciones": [[_s(p), _s(q), _s(r)] for p, q, r in ecuaciones]},
    )
    if con_error:
        caso.razones = [
            {"texto": f"Al distribuir, {MENOS}{b} por {MENOS}{c} da +{b * c}, no {MENOS}{b * c}.",
             "correcta": True},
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
    a = rng.randint(2, 5)
    b = rng.randint(1, 12)
    v = rng.randint(-3, 5)
    op = rng.choice([">", "<"])
    # Uno de cada tres controles divide entre un positivo con la misma frase que el error
    # («Divido ambos lados entre…»), para que la frase no delate cuál está mal.
    positivo = (not con_error) and i == 2
    coef = a if positivo else -a
    c = coef * v + b               # coef·x + b op c  ⇔  x op' v
    op_ok = op if positivo else _VOLTEAR[op]
    op_ia = op if con_error else op_ok
    t_coef = f"{a}x" if positivo else f"{MENOS}{a}x"
    divisor = f"{a}" if positivo else f"({MENOS}{a})"
    cociente = f"{num(c - b)} ÷ {divisor}"

    l3_ok = (f"Divido ambos lados entre {a}: x {op_ok} {cociente}." if positivo else
             f"Divido entre {MENOS}{a} y, como es negativo, invierto el signo: x {op_ok} {cociente}.")
    lineas = [
        f"Parto de {t_coef} + {b} {op} {num(c)}.",
        f"Resto {b} en ambos lados: {t_coef} {op} {num(c - b)}.",
        f"Divido ambos lados entre {MENOS}{a}: x {op} {cociente}." if con_error else l3_ok,
        f"Entonces x {op_ia} {num(v)}.",
    ]
    desigualdades = [(coef, b, op, c), (coef, 0, op, c - b), (1, 0, op_ia, v), (1, 0, op_ia, v)]
    prueba = v + 1 if op_ia == ">" else v - 1   # un valor que cumple la respuesta de la IA

    caso = Caso(
        id=f"desigualdad_negativo-{i + 1:02d}-{'e' if con_error else 'c'}",
        tipo="desigualdad_negativo",
        tanda=1,
        tema="desigualdades",
        niveles=_niveles(con_error),
        enunciado=f"Resuelve la desigualdad {t_coef} + {b} {op} {num(c)}.",
        lineas=lineas,
        tiene_error=con_error,
        linea_error=3 if con_error else None,
        linea_corregida=l3_ok if con_error else None,
        respuesta_ia=f"x {op_ia} {num(v)}",
        respuesta_correcta=f"x {op_ok} {num(v)}",
        regla=("Al multiplicar o dividir una desigualdad entre un número negativo, el signo de "
               "la desigualdad se invierte."),
        jugada="sustituir",
        evidencia={"tipo": "valor_de_prueba", "coef": coef, "b": b, "op": op, "c": c,
                   "op_ia": op_ia, "limite": v},
        verificacion={"coef": coef, "b": b, "op": op, "c": c,
                      "desigualdades": [[_s(p), _s(q), o, _s(r)] for p, q, o, r in desigualdades]},
    )
    if con_error:
        caso.razones = [
            {"texto": "Al dividir una desigualdad entre un número negativo hay que invertir el signo.",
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
        caso.pistas = {
            "falsa_alarma": (f"Toma un número que cumpla la respuesta, como x = {num(prueba)}, y "
                             "sustitúyelo en la desigualdad original. Si se cumple, la respuesta está bien."),
        }
    return caso


# ---------------------------------------------------------------------------
# Porcentajes sucesivos: «se cancelan» o «se suman»
# ---------------------------------------------------------------------------

_ARTICULOS = [("unos tenis", "cuestan"), ("una chamarra", "cuesta"), ("una bicicleta", "cuesta"),
              ("un celular", "cuesta"), ("una mochila", "cuesta")]


def porcentajes_sucesivos(rng: random.Random, con_error: bool, i: int) -> Caso:
    P = F(rng.choice([200, 400, 500, 800, 1000, 1200, 1500, 2000]))
    articulo, verbo = rng.choice(_ARTICULOS)
    variante = "sube_baja" if i % 2 == 0 else "dos_descuentos"

    if variante == "sube_baja":
        p = rng.choice([10, 20, 25, 30, 40, 50])
        f1, f2 = F(100 + p, 100), F(100 - p, 100)
        P1, P2 = P * f1, P * f1 * f2
        final_ia = P if con_error else P2
        lineas = [
            f"Precio original: {dinero(P)}.",
            f"Sube {pct(p)}: {dinero(P)} × {num(f1)} = {dinero(P1)}.",
            (f"Baja {pct(p)}: como la subida y la bajada son del mismo porcentaje, se cancelan."
             if con_error else
             f"Baja {pct(p)} sobre el nuevo precio: {dinero(P1)} × {num(f2)} = {dinero(P2)}."),
            f"Precio final: {dinero(final_ia)}.",
        ]
        valores = [P, P1, None if con_error else P2, final_ia]
        linea_error = 3
        corregida = f"Baja {pct(p)} sobre el nuevo precio: {dinero(P1)} × {num(f2)} = {dinero(P2)}."
        cap = articulo[0].upper() + articulo[1:]
        enunciado = (f"{cap} {verbo} {dinero(P)}. Su precio sube {pct(p)} y al mes siguiente baja "
                     f"{pct(p)}. ¿Cuánto {verbo} al final?")
        cambios = [p, -p]
        razon = "El segundo porcentaje se calcula sobre el precio que ya subió, no sobre el original."
        distractores = ["La subida está mal calculada.",
                        "Los porcentajes sí se cancelan; el error está en el precio original."]
        pista_extremo = ("Prueba un caso extremo: si algo sube 100 % y luego baja 100 %, ¿vuelve a "
                         "su precio o queda en $0?")
    else:
        d1 = rng.choice([10, 20, 25, 30])
        d2 = rng.choice([10, 20, 25, 30])
        f1, f2 = F(100 - d1, 100), F(100 - d2, 100)
        P1, P2 = P * f1, P * f1 * f2
        f_suma = F(100 - d1 - d2, 100)
        P_suma = P * f_suma
        final_ia = P_suma if con_error else P2
        if con_error:
            l2 = f"Los descuentos se suman: {pct(d1)} + {pct(d2)} = {pct(d1 + d2)}."
            l3 = f"Descuento total: {dinero(P)} × {num(f_suma)} = {dinero(P_suma)}."
        else:
            l2 = f"Primer descuento: {dinero(P)} × {num(f1)} = {dinero(P1)}."
            l3 = f"Segundo descuento, sobre el nuevo precio: {dinero(P1)} × {num(f2)} = {dinero(P2)}."
        lineas = [f"Precio original: {dinero(P)}.", l2, l3, f"Precio final: {dinero(final_ia)}."]
        valores = [P, None if con_error else P1, P_suma if con_error else P2, final_ia]
        linea_error = 2
        corregida = f"Primer descuento: {dinero(P)} × {num(f1)} = {dinero(P1)}."
        enunciado = (f"{articulo[0].upper() + articulo[1:]} {verbo} {dinero(P)}. Tiene {pct(d1)} de "
                     f"descuento y en caja le hacen otro {pct(d2)} sobre el precio ya rebajado. "
                     f"¿Cuánto se paga?")
        cambios = [-d1, -d2]
        razon = ("El segundo descuento se aplica sobre el precio ya rebajado; los porcentajes no "
                 "se suman.")
        distractores = ["El primer descuento está mal calculado.",
                        "Los descuentos se suman al precio en lugar de restarse."]
        pista_extremo = ("Prueba un caso extremo: dos descuentos seguidos de 50 %, ¿dejan la prenda "
                         "gratis o a la cuarta parte de su precio?")

    caso = Caso(
        id=f"porcentajes_sucesivos-{i + 1:02d}-{'e' if con_error else 'c'}",
        tipo="porcentajes_sucesivos",
        tanda=1,
        tema="porcentajes",
        niveles=_niveles(con_error),
        enunciado=enunciado,
        lineas=lineas,
        tiene_error=con_error,
        linea_error=linea_error if con_error else None,
        linea_corregida=corregida if con_error else None,
        respuesta_ia=dinero(final_ia),
        respuesta_correcta=dinero(P2),
        regla="Cada porcentaje se calcula sobre el precio que hay en ese momento.",
        jugada="caso_extremo",
        evidencia={"tipo": "recalculo", "precio": _s(P), "cambios": cambios},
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
# Proporción inversa tratada como directa
# ---------------------------------------------------------------------------

_CONTEXTOS = [("albañiles", "construir la barda", "días"),
              ("pintores", "pintar la escuela", "días"),
              ("máquinas", "terminar el pedido", "horas"),
              ("llaves", "llenar el tinaco", "horas")]


def _combinaciones_proporcion() -> list[tuple[int, int, int]]:
    combos = []
    for w in range(2, 7):
        for w2 in range(2, 11):
            if w2 == w:
                continue
            for t in range(2, 25):
                if (w * t) % w2 == 0 and (w2 * t) % w == 0:
                    combos.append((w, t, w2))
    return combos


_COMBOS = _combinaciones_proporcion()


def proporcion_inversa(rng: random.Random, con_error: bool, i: int) -> Caso:
    w, t, w2 = rng.choice(_COMBOS)
    nombres, tarea, unidad = rng.choice(_CONTEXTOS)
    correcto = F(w * t, w2)
    final_ia = F(w2 * t, w) if con_error else correcto

    if con_error:
        l2 = f"Planteo la proporción: {w}/{t} = {w2}/x."
        l3 = f"Despejo: x = ({w2} × {t}) ÷ {w} = {num(final_ia)}."
    else:
        l2 = f"El trabajo total es el mismo: {w} × {t} = {w2} × x."
        l3 = f"Despejo: x = ({w} × {t}) ÷ {w2} = {num(final_ia)}."
    lineas = [f"{w} {nombres} tardan {t} {unidad} en {tarea}.", l2, l3,
              f"{w2} {nombres} tardan {num(final_ia)} {unidad}."]
    mas_o_menos = "más" if w2 > w else "menos"

    caso = Caso(
        id=f"proporcion_inversa-{i + 1:02d}-{'e' if con_error else 'c'}",
        tipo="proporcion_inversa",
        tanda=1,
        tema="proporcionalidad",
        niveles=_niveles(con_error),
        enunciado=(f"Si {w} {nombres} tardan {t} {unidad} en {tarea}, ¿cuánto tardan {w2} {nombres} "
                   "trabajando al mismo ritmo?"),
        lineas=lineas,
        tiene_error=con_error,
        linea_error=2 if con_error else None,
        linea_corregida=f"El trabajo total es el mismo: {w} × {t} = {w2} × x." if con_error else None,
        respuesta_ia=f"{num(final_ia)} {unidad}",
        respuesta_correcta=f"{num(correcto)} {unidad}",
        regla=(f"Si cambia el número de {nombres}, el tiempo cambia al revés: el producto "
               f"{nombres} × {unidad} se mantiene. Es proporción inversa."),
        jugada="estimar",
        evidencia={"tipo": "direccion", "referencia": t, "debe_ser": "menor" if w2 > w else "mayor"},
        verificacion={"w": w, "t": t, "w2": w2, "relacion_linea_2": "directa" if con_error else "inversa",
                      "final_ia": _s(final_ia)},
    )
    if con_error:
        caso.razones = [
            {"texto": (f"Con {mas_o_menos} {nombres} el tiempo cambia al revés: el producto "
                       f"{nombres} × {unidad} se mantiene."), "correcta": True},
            {"texto": "La división está mal hecha.", "correcta": False},
            {"texto": f"Faltaba convertir los {unidad} a otra unidad.", "correcta": False},
        ]
        caso.pistas = {
            "acepto_error": (f"Antes de hacer cuentas: con {mas_o_menos} {nombres}, ¿debería tardar "
                             f"más o menos de {t} {unidad}?"),
            "otra_linea": ("Revisa cada paso preguntándote si respeta lo que pasa en la realidad: con "
                           "más trabajadores, ¿el tiempo sube o baja?"),
            "prueba_no_cuadra": (f"Compara la respuesta con los {t} {unidad} originales: ¿va en la "
                                 "dirección que tiene sentido?"),
        }
    else:
        caso.pistas = {
            "falsa_alarma": (f"Con {mas_o_menos} {nombres}, el tiempo debe ir al revés. Revisa si la "
                             "respuesta va en esa dirección y si el producto se mantiene."),
        }
    return caso


GENERADORES = {
    "signo_distribuir": signo_distribuir,
    "desigualdad_negativo": desigualdad_negativo,
    "porcentajes_sucesivos": porcentajes_sucesivos,
    "proporcion_inversa": proporcion_inversa,
}
