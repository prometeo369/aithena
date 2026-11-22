"""Formato de números para el texto que ve el alumno (signo menos tipográfico, pesos)."""
from __future__ import annotations

from fractions import Fraction

MENOS = "−"  # signo menos tipográfico


def _decimal_finito(x: Fraction) -> tuple[int, int] | None:
    """Si x tiene expansión decimal finita, devuelve (entero_escalado, decimales)."""
    for k in range(0, 7):
        escalado = x * 10**k
        if escalado.denominator == 1:
            return escalado.numerator, k
    return None


def num(x: Fraction | int) -> str:
    """Número exacto en texto: entero, decimal finito o fracción a/b, con signo menos tipográfico."""
    x = Fraction(x)
    signo = MENOS if x < 0 else ""
    a = abs(x)
    if a.denominator == 1:
        return f"{signo}{a.numerator}"
    finito = _decimal_finito(a)
    if finito is None:
        return f"{signo}{a.numerator}/{a.denominator}"
    entero, k = finito
    texto = str(entero).rjust(k + 1, "0")
    parte_entera, parte_decimal = texto[:-k], texto[-k:]
    return f"{signo}{parte_entera}.{parte_decimal}"


def dinero(x: Fraction | int) -> str:
    """Pesos con separador de miles; centavos solo si hacen falta."""
    x = Fraction(x)
    if x < 0:
        raise ValueError("los precios del banco no son negativos")
    centavos = x * 100
    if centavos.denominator != 1:
        raise ValueError(f"{x} no es una cantidad exacta en centavos")
    c = centavos.numerator
    pesos, resto = divmod(c, 100)
    texto = f"{pesos:,}"
    if resto:
        texto += f".{resto:02d}"
    return f"${texto}"


def pct(p: Fraction | int) -> str:
    return f"{num(p)} %"


def mas_menos(x: Fraction | int) -> str:
    """Término sumado: «+ 3» o «− 3»."""
    x = Fraction(x)
    return f"+ {num(x)}" if x >= 0 else f"{MENOS} {num(-x)}"
