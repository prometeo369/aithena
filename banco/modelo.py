"""Contrato de un caso del banco. Es lo que consume la app y lo que revisa el verificador."""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

# Jugadas de verificación que el alumno aprende (ver README y JUGADAS_CATALOGO en exportar.py).
JUGADAS = (
    "sustituir",       # meter el resultado en el enunciado original
    "estimar",         # orden de magnitud y dirección del cambio
    "caso_extremo",    # probar con 0, 1, 100 %
    "contraejemplo",   # un caso que cumple las premisas y no la conclusión
    "releer",          # ¿respondió lo que se preguntó?
    "unidades",        # minutos contra horas, m contra m²
    "recalcular",      # rehacer la cuenta por cuenta propia
    "volver_al_texto", # localizar la oración exacta que fija el alcance y compararla (lectura)
    "separar_voces",   # quién sostiene cada idea y si quien escribe la apoya (lectura)
)

# Tipos de lectura (español): el caso trae un texto corto en `texto`, una oración por elemento.
TIPOS_LECTURA = {"alcance_cuantificador", "atribucion_postura"}

# Tipos cuya respuesta final es correcta aunque el razonamiento no lo sea.
TIPOS_RESPUESTA_CORRECTA = {"razonamiento_invalido"}

FORMAS_DE_FALLAR = ("otra_linea", "acepto_error", "prueba_no_cuadra", "falsa_alarma")

# Un esquema de evidencia por tipo, igual en casos con error y en controles, para que el
# formulario no delate cuál es cuál. Claves obligatorias de cada esquema.
ESQUEMAS_EVIDENCIA = {
    "sustitucion": {"ecuacion", "x_ia"},
    "valor_de_prueba": {"desigualdad", "respuesta_ia"},
    "recalculo_o_extremo": {"precio", "cambios", "precio_final_correcto", "extremo"},
    "direccion": {"referencia", "debe_ser"},
    "simplificacion": {"fraccion", "metodo_ia"},
    "condicional": {"dominio", "dato", "conclusion_ia"},
    "modelo_minimo": {"universo", "conclusion_ia"},
    "recalculo": {"afirmacion", "valor_correcto"},
    "alcance_texto": {"sujeto", "afirmacion_ia"},
    "atribucion_texto": {"objetivo_pregunta", "afirmacion_ia"},
    "mediana": {"datos", "mediana_ia"},
}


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
    linea_error: int | None           # 1 a 4: la PRIMERA línea que falla; None en los controles
    linea_corregida: str | None       # texto correcto de la línea con error
    solucion_correcta: list[str] | None   # las cuatro líneas de la solución correcta (casos con error)
    respuesta_ia: str
    respuesta_correcta: str
    regla: str                        # el concepto, en palabras simples
    jugada: str                       # la jugada que lo detecta (o que confirma un control)
    evidencia: dict                   # lo que el formulario del alumno puede comprobar con código
    razones: list[dict] = field(default_factory=list)   # menú del nivel 1: [{"texto", "correcta"}]
    pistas: dict = field(default_factory=dict)          # por forma de fallar; nunca delatan la línea
    verificacion: dict = field(default_factory=dict)    # datos que el verificador recalcula
    texto: list[str] | None = None                      # lectura: el texto, una oración por elemento
    reparacion_piezas: dict | None = None               # lectura: la línea corregida se arma con dos huecos

    def a_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def de_dict(cls, d: dict) -> "Caso":
        return cls(**d)
