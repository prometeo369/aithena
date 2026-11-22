"""Construye el banco, lo verifica y lo escribe en data/banco.json.

    python -m banco.exportar            # semilla por omisión
    python -m banco.exportar 7          # otra semilla

Si algún caso no pasa el verificador, no escribe nada y termina con código 1.
"""
from __future__ import annotations

import json
import random
import sys
from collections import Counter
from pathlib import Path

from .generadores import GENERADORES
from .modelo import Caso
from .verificar import verificar_banco

RAIZ = Path(__file__).resolve().parent.parent
A_MANO = Path(__file__).resolve().parent / "a_mano"
SALIDA = RAIZ / "data" / "banco.json"
SEMILLA = 2026
POR_TIPO = 3          # casos con error por tipo; los controles son los mismos
INTENTOS = 200        # para no repetir un enunciado dentro de un tipo


def construir(semilla: int = SEMILLA) -> list[Caso]:
    rng = random.Random(semilla)
    casos: list[Caso] = []
    for tipo, generador in GENERADORES.items():
        vistos: set[str] = set()
        for con_error in (True, False):
            for i in range(POR_TIPO):
                for _ in range(INTENTOS):
                    caso = generador(rng, con_error, i)
                    if caso.enunciado not in vistos:
                        break
                else:
                    raise RuntimeError(f"{tipo}: no se encontró un enunciado nuevo")
                vistos.add(caso.enunciado)
                if not con_error:
                    caso.id = caso.id[:-4] + f"{POR_TIPO + i + 1:02d}-c"   # «…-01-c» → «…-04-c»
                casos.append(caso)
    for archivo in sorted(A_MANO.glob("*.json")):
        with open(archivo, encoding="utf-8") as f:
            casos += [Caso.de_dict(d) for d in json.load(f)]
    _barajar_opciones(casos, rng)
    return casos


def _barajar_opciones(casos: list[Caso], rng: random.Random) -> None:
    """La opción correcta de un menú no puede estar siempre en el mismo lugar."""
    for c in casos:
        rng.shuffle(c.razones)
        ev = c.evidencia
        if ev.get("tipo") == "contraejemplo_menu":
            correcta = ev["opciones"][ev["correcta"]]
            rng.shuffle(ev["opciones"])
            ev["correcta"] = ev["opciones"].index(correcta)


def main(argv: list[str]) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    semilla = int(argv[1]) if len(argv) > 1 else SEMILLA
    casos = construir(semilla)
    problemas = verificar_banco(casos)
    if problemas:
        print(f"{len(problemas)} problema(s); no se escribió el banco:")
        for p in problemas:
            print(" -", p)
        return 1
    conteo = Counter((c.tipo, "con_error" if c.tiene_error else "control") for c in casos)
    salida = {
        "version": 1,
        "semilla": semilla,
        "total": len(casos),
        "conteos": {f"{t}/{k}": n for (t, k), n in sorted(conteo.items())},
        "casos": [c.a_dict() for c in casos],
    }
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_bytes((json.dumps(salida, ensure_ascii=False, indent=2) + "\n").encode("utf-8"))
    errores = sum(c.tiene_error for c in casos)
    print(f"Banco verificado: {len(casos)} casos ({errores} con error, {len(casos) - errores} controles)"
          f" -> {SALIDA.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
