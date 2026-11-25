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

from .generadores import DEMO, GENERADORES
from .modelo import Caso
from .verificar import verificar_banco

RAIZ = Path(__file__).resolve().parent.parent
A_MANO = Path(__file__).resolve().parent / "a_mano"
SALIDA = RAIZ / "data" / "banco.json"
SALIDA_WEB = RAIZ / "web" / "banco.json"   # copia idéntica que carga la página publicada
SEMILLA = 2026
POR_TIPO = 8          # casos con error por tipo generado; los controles son los mismos
INTENTOS = 200        # para no repetir un enunciado dentro de un tipo

# Las jugadas, con un ejemplo resuelto que las modela antes de pedirlas por primera vez.
JUGADAS_CATALOGO = {
    "sustituir": {
        "nombre": "Sustituir de vuelta",
        "como": "Mete el resultado en el enunciado original y revisa si se cumple.",
        "ejemplo": ["Problema: 2x + 1 = 7. Una IA dice que x = 3.",
                    "Sustituyo: 2 × 3 + 1 = 7.",
                    "Se cumple, así que x = 3 está bien."],
    },
    "estimar": {
        "nombre": "Estimar",
        "como": "Antes de hacer cuentas, piensa cuánto debería dar más o menos y hacia dónde debería cambiar.",
        "ejemplo": ["Si 2 personas pintan una barda en 6 horas, ¿4 personas tardan más o menos?",
                    "Con más personas debe tardar menos: la respuesta tiene que ser menor que 6 horas.",
                    "Si alguien dice 12 horas, ya sé que está mal sin hacer la cuenta."],
    },
    "caso_extremo": {
        "nombre": "Caso extremo",
        "como": "Prueba la regla con un número exagerado (0, 1, 100 %) donde el resultado sea obvio.",
        "ejemplo": ["¿Subir un precio 50 % y luego bajarlo 50 % lo deja igual?",
                    "Pruebo con 100 %: $100 sube 100 % a $200 y luego baja 100 % a $0.",
                    "No regresa a $100, así que la regla «se cancelan» es falsa."],
    },
    "contraejemplo": {
        "nombre": "Contraejemplo",
        "como": "Busca un solo caso que cumpla lo que se sabe y no cumpla lo que se concluye.",
        "ejemplo": ["Alguien afirma: «todo número par es múltiplo de 4».",
                    "Pruebo con 6: es par y no es múltiplo de 4.",
                    "Un solo caso basta para saber que la afirmación es falsa."],
    },
    "releer": {
        "nombre": "Releer la pregunta",
        "como": "Antes de aceptar una respuesta, revisa si contesta lo que se preguntó.",
        "ejemplo": ["Pregunta: si 3 boletos cuestan $90, ¿cuánto cuesta cada uno?",
                    "Una IA calcula 3 × 90 = 270.",
                    "No respondió lo que se preguntó: se pedía el precio de uno, que es $30."],
    },
    "unidades": {
        "nombre": "Revisar unidades",
        "como": "Revisa que todas las cantidades estén en la misma unidad antes de operar.",
        "ejemplo": ["Un coche va a 60 km por hora durante 30 minutos.",
                    "Hacer 60 × 30 = 1,800 km mezcla horas con minutos.",
                    "30 minutos son media hora: recorre 30 km."],
    },
    "recalcular": {
        "nombre": "Rehacer la cuenta",
        "como": "Haz tú la operación, sin copiar la de nadie, y compara.",
        "ejemplo": ["Alguien dice que 1/2 + 1/4 = 2/6.",
                    "Con común denominador: 2/4 + 1/4 = 3/4.",
                    "No coinciden, así que 2/6 está mal."],
    },
    "volver_al_texto": {
        "nombre": "Volver al texto",
        "como": "Busca la oración exacta del texto que habla de eso, léela completa y compara su alcance con lo que afirma la IA.",
        "ejemplo": ["Texto: «(A) De los 30 inscritos al club de lectura, 18 terminaron la novela. (B) Nadie dejó el club antes de octubre.»",
                    "Una IA afirma: «Todos los del club terminaron la novela». Vuelvo a la oración A: dice 18 de 30.",
                    "18 de 30 es la mayoría, pero no todos: la IA estiró lo que dice el texto."],
    },
    "separar_voces": {
        "nombre": "Separar voces",
        "como": "Antes de creer qué «dice el texto», revisa quién sostiene cada idea: el autor, otra persona o un dato, y si quien escribe la apoya o la cuestiona.",
        "ejemplo": ["Texto: «(A) Algunos vecinos pidieron cerrar la cancha a las seis. (B) Sin embargo, el comité dice que el ruido viene de la avenida.»",
                    "Una IA afirma: «El comité propone cerrar la cancha». Separo las voces: lo pidieron los vecinos (A) y el comité lo cuestiona (B).",
                    "La IA le atribuyó al comité la idea de otros: es falso."],
    },
}

# Casos del modo demo, en el orden en que se juegan: el de los tenis con error, uno de lectura con
# error y el control de los tenis (para mostrar que «está bien, y lo comprobé» también cuenta).
DEMO_LECTURA = "atribucion_postura-demo-e"


def construir(semilla: int = SEMILLA) -> list[Caso]:
    rng = random.Random(semilla)
    demo = [GENERADORES[tipo](rng, con_error, 0, fijos) for tipo, con_error, fijos in DEMO]
    casos: list[Caso] = []
    for tipo, generador in GENERADORES.items():
        vistos: set[str] = {c.enunciado for c in demo if c.tipo == tipo}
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
                    caso.id = caso.id[:-4] + f"{POR_TIPO + i + 1:02d}-c"   # «…-01-c» → «…-09-c»
                casos.append(caso)
        casos += [c for c in demo if c.tipo == tipo]
    for archivo in sorted(A_MANO.glob("*.json")):
        with open(archivo, encoding="utf-8") as f:
            casos += [Caso.de_dict(d) for d in json.load(f)]
    _barajar_razones(casos, rng)
    return casos


def _barajar_razones(casos: list[Caso], rng: random.Random) -> None:
    """La opción correcta de un menú no puede estar siempre en el mismo lugar."""
    for c in casos:
        rng.shuffle(c.razones)


def _orden_demo() -> list[str]:
    ids = [fijos["id"] for _, _, fijos in DEMO]
    return ids[:1] + [DEMO_LECTURA] + ids[1:]


def a_json(casos: list[Caso], semilla: int) -> dict:
    conteo = Counter((c.tipo, "con_error" if c.tiene_error else "control") for c in casos)
    return {
        "version": 2,
        "semilla": semilla,
        "total": len(casos),
        "conteos": {f"{t}/{k}": n for (t, k), n in sorted(conteo.items())},
        "demo": _orden_demo(),
        "jugadas": JUGADAS_CATALOGO,
        "casos": [c.a_dict() for c in casos],
    }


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
    texto = json.dumps(a_json(casos, semilla), ensure_ascii=False, indent=2) + "\n"
    for salida in (SALIDA, SALIDA_WEB):
        salida.parent.mkdir(parents=True, exist_ok=True)
        salida.write_bytes(texto.encode("utf-8"))
    errores = sum(c.tiene_error for c in casos)
    print(f"Banco verificado: {len(casos)} casos ({errores} con error, {len(casos) - errores} controles)"
          f" -> {SALIDA.relative_to(RAIZ)} y {SALIDA_WEB.relative_to(RAIZ)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
