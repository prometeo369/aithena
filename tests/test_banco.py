"""Pruebas del banco: todo caso pasa el verificador, y el verificador atrapa casos rotos."""
from __future__ import annotations

import copy
import json
from collections import Counter

import pytest

from banco.exportar import SALIDA, SALIDA_WEB, SEMILLA, a_json, construir
from banco.verificar import verificar_banco, verificar_caso

BANCO = construir()
CON_ERROR = [c for c in BANCO if c.tiene_error]
CONTROLES = [c for c in BANCO if not c.tiene_error]


def _primero(tipo, con_error, condicion=lambda c: True):
    return next(c for c in BANCO if c.tipo == tipo and c.tiene_error == con_error and condicion(c))


# --- El banco tal como está -------------------------------------------------

def test_el_banco_completo_pasa_el_verificador():
    assert verificar_banco(BANCO) == []


def test_el_archivo_publicado_es_el_que_genera_el_codigo():
    publicado = json.loads(SALIDA.read_text(encoding="utf-8"))
    assert publicado == json.loads(json.dumps(a_json(BANCO, SEMILLA), ensure_ascii=False))


def test_la_pagina_carga_el_mismo_banco():
    assert SALIDA_WEB.read_bytes() == SALIDA.read_bytes()


def test_mitad_de_controles_por_tipo():
    cuenta = Counter((c.tipo, c.tiene_error) for c in BANCO)
    for tipo in {c.tipo for c in BANCO}:
        assert cuenta[(tipo, True)] == cuenta[(tipo, False)] >= 3, tipo


def test_todos_los_casos_tienen_cuatro_lineas():
    assert all(len(c.lineas) == 4 for c in BANCO)


def test_el_nivel_1_no_lleva_controles_y_si_todos_los_errores():
    assert all(1 not in c.niveles for c in CONTROLES)
    assert all(1 in c.niveles for c in CON_ERROR)


def test_los_errores_traen_la_solucion_completa():
    assert all(c.solucion_correcta and len(c.solucion_correcta) == 4 for c in CON_ERROR)


def test_es_determinista():
    assert [c.a_dict() for c in construir(7)] == [c.a_dict() for c in construir(7)]


def test_la_razon_correcta_no_siempre_va_primero():
    posiciones = {next(i for i, r in enumerate(c.razones) if r["correcta"]) for c in CON_ERROR}
    assert len(posiciones) > 1


def test_ningun_control_repite_el_enunciado_de_un_error():
    assert not [k for k, n in Counter((c.tipo, c.enunciado) for c in BANCO).items() if n > 1]


def test_la_evidencia_usa_el_mismo_esquema_en_errores_y_controles():
    for tipo in {c.tipo for c in BANCO}:
        esquemas = {c.evidencia["tipo"] for c in BANCO if c.tipo == tipo}
        assert len(esquemas) == 1, (tipo, esquemas)


def test_el_caso_del_pitch_esta_en_el_banco():
    tenis = next(c for c in BANCO if c.id == "porcentajes_sucesivos-demo-e")
    assert tenis.enunciado.startswith("Unos tenis cuestan $1,000") and tenis.respuesta_correcta == "$960"


# --- El verificador atrapa casos rotos --------------------------------------

@pytest.mark.parametrize("caso", CON_ERROR, ids=lambda c: c.id)
def test_atrapa_una_linea_de_error_mal_declarada(caso):
    for otra in (1, 2, 3, 4):
        if otra == caso.linea_error:
            continue
        roto = copy.deepcopy(caso)
        roto.linea_error = otra
        assert verificar_caso(roto), f"no detectó linea_error={otra}"


@pytest.mark.parametrize("caso", CON_ERROR, ids=lambda c: c.id)
def test_atrapa_un_error_presentado_como_control(caso):
    roto = copy.deepcopy(caso)
    roto.tiene_error, roto.linea_error, roto.linea_corregida = False, None, None
    roto.solucion_correcta, roto.razones, roto.niveles = None, [], [2, 3]
    roto.respuesta_correcta = roto.respuesta_ia
    assert verificar_caso(roto)


@pytest.mark.parametrize("caso", CONTROLES, ids=lambda c: c.id)
def test_atrapa_un_control_presentado_como_error(caso):
    roto = copy.deepcopy(caso)
    roto.tiene_error, roto.linea_error, roto.niveles = True, 3, [1, 2, 3]
    roto.linea_corregida, roto.solucion_correcta = roto.lineas[2], list(roto.lineas)
    roto.razones = [{"texto": "a", "correcta": True}, {"texto": "b", "correcta": False}]
    assert verificar_caso(roto)


@pytest.mark.parametrize("tipo,con_error,linea,viejo,nuevo", [
    ("signo_distribuir", False, 3, "x = ", "x = 1"),            # «x = −4» pasa a «x = 1−4»
    ("signo_distribuir", False, 0, " + ", " − "),          # signo cambiado en el texto
    ("desigualdad_negativo", False, 3, "x ", "x ≠ "),       # sentido cambiado
    ("porcentajes_sucesivos", False, 1, "= $", "= $1"),         # cantidad con un dígito de más
    ("proporcion_inversa", True, 2, "÷", "×"),                  # operación escrita distinta
    ("complacencia", False, 3, ">", "<"),                       # conclusión volteada
    ("razonamiento_invalido", False, 1, "entre", "entre 1"),    # divisor escrito distinto
])
def test_atrapa_texto_que_no_dice_lo_calculado(tipo, con_error, linea, viejo, nuevo):
    roto = copy.deepcopy(_primero(tipo, con_error, lambda c: viejo in c.lineas[linea]))
    roto.lineas[linea] = roto.lineas[linea].replace(viejo, nuevo, 1)
    assert verificar_caso(roto)


def test_atrapa_un_resultado_con_un_digito_de_mas():
    caso = _primero("signo_distribuir", False)
    roto = copy.deepcopy(caso)
    roto.lineas[3] = roto.lineas[3][:-1] + "0."      # «x = −6.» → «x = −60.»
    assert any("texto de la línea 4" in p for p in verificar_caso(roto))


@pytest.mark.parametrize("tipo", ["signo_distribuir", "desigualdad_negativo", "porcentajes_sucesivos",
                                  "proporcion_inversa", "complacencia", "razonamiento_invalido",
                                  "afirmar_consecuente", "negar_todos"])
def test_atrapa_una_solucion_correcta_equivocada(tipo):
    roto = copy.deepcopy(_primero(tipo, True))
    k = roto.linea_error - 1
    roto.solucion_correcta[k] = roto.lineas[k]       # la solución «correcta» repite el error
    roto.linea_corregida = roto.lineas[k]
    assert verificar_caso(roto)


def test_atrapa_un_precio_intermedio_alterado_despues_del_error():
    caso = _primero("porcentajes_sucesivos", True,
                    lambda c: c.verificacion["variante"] == "dos_descuentos")
    roto = copy.deepcopy(caso)
    roto.verificacion["valores"][2] = "999999"
    assert verificar_caso(roto)


def test_atrapa_una_simplificacion_que_no_termina():
    caso = _primero("razonamiento_invalido", False)
    roto = copy.deepcopy(caso)
    roto.verificacion["divisor"] = 1
    assert any("máximo común divisor" in p for p in verificar_caso(roto))


def test_atrapa_una_pista_que_delata_la_linea():
    roto = copy.deepcopy(CON_ERROR[0])
    roto.pistas["otra_linea"] = "Revisa bien la línea 2."
    assert any("delata" in p for p in verificar_caso(roto))


def test_atrapa_una_pista_con_la_respuesta_correcta():
    caso = _primero("proporcion_inversa", True)
    roto = copy.deepcopy(caso)
    valor = caso.respuesta_correcta.split()[0]
    roto.pistas["acepto_error"] = f"Debería darte {valor}."
    assert any("valor correcto" in p or "respuesta correcta" in p for p in verificar_caso(roto))


def test_atrapa_evidencia_incompleta_o_ajena():
    caso = _primero("complacencia", True)
    sin_dato = copy.deepcopy(caso)
    del sin_dato.evidencia["valor_correcto"]
    assert any("evidencia" in p for p in verificar_caso(sin_dato))
    ajena = copy.deepcopy(_primero("signo_distribuir", True))
    ajena.evidencia["x_ia"] = "12345"
    assert any("evidencia" in p for p in verificar_caso(ajena))


def test_atrapa_un_control_que_repite_el_enunciado_de_un_error():
    error = _primero("negar_todos", True)
    copia = copy.deepcopy(_primero("negar_todos", False))
    copia.enunciado = error.enunciado
    banco = [c for c in BANCO if c.id != copia.id] + [copia]
    assert any("enunciados repetidos" in p for p in verificar_banco(banco))
