"""Contrato de un caso del banco. Es lo que consume la app y lo que revisa el verificador."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

# Jugadas de verificación que el alumno aprende (ver README).
JUGADAS = (
    "sustituir",       # meter el resultado en el enunciado original
    "estimar",         # orden de magnitud y dirección del cambio
    "caso_extremo",    # probar con 0, 1, 100 %
    "contraejemplo",   # un caso que cumple las premisas y no la conclusión
    "releer",          # ¿respondió lo que se preguntó?
    "unidades",        # minutos contra horas, m contra m²
    "comprobar",       # comprobar por cuenta propia lo que alguien afirma
)

# Tipos cuya respuesta final es correcta aunque el razonamiento no lo sea.
TIPOS_RESPUESTA_CORRECTA = {"razonamiento_invalido"}

FORMAS_DE_FALLAR = ("otra_linea", "acepto_error", "prueba_no_cuadra", "falsa_alarma")


@dataclass
class Caso:
    id: str
    tipo: str
    tanda: int
    tema: str
    niveles: list[int]
    enunciado: str
    lineas: list[str]                 # exactamente cuatro
    tiene_error: bool
    linea_error: int | None           # 1 a 4; None en los controles
    linea_corregida: str | None       # texto correcto de la línea con error
    respuesta_ia: str
    respuesta_correcta: str
    regla: str                        # el concepto, en palabras simples
    jugada: str                       # la jugada que lo detecta
    evidencia: dict                   # lo que el formulario del alumno puede comprobar con código
    razones: list[dict] = field(default_factory=list)   # menú del nivel 1: [{"texto", "correcta"}]
    pistas: dict = field(default_factory=dict)          # por forma de fallar; nunca delatan la línea
    verificacion: dict = field(default_factory=dict)    # datos que el verificador recalcula

    def a_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def de_dict(cls, d: dict) -> "Caso":
        return cls(**d)
