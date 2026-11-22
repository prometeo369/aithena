"""Pruebas del banco: todo caso pasa el verificador, y el verificador atrapa casos rotos."""
from __future__ import annotations

import copy
from collections import Counter

import pytest

from banco.exportar import construir
from banco.verificar import verificar_banco, verificar_caso

BANCO = construir()
CON_ERROR = [c for c in BANCO if c.tiene_error]
CONTROLES = [c for c in BANCO if not c.tiene_error]


def test_el_banco_completo_pasa_el_verificador():
    assert verificar_banco(BANCO) == []


def test_mitad_de_controles_por_tipo():
    cuenta = Counter((c.tipo, c.tiene_error) for c in BANCO)
    for tipo in {c.tipo for c in BANCO}:
        assert cuenta[(tipo, True)] == cuenta[(tipo, False)] >= 3, tipo


def test_todos_los_casos_tienen_cuatro_lineas():
    assert all(len(c.lineas) == 4 for c in BANCO)


def test_el_nivel_1_no_lleva_controles():
    assert all(1 not in c.niveles for c in CONTROLES)


def test_es_determinista():
    assert [c.a_dict() for c in construir(7)] == [c.a_dict() for c in construir(7)]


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
    roto.niveles = [2, 3]
    assert verificar_caso(roto)


@pytest.mark.parametrize("caso", CONTROLES, ids=lambda c: c.id)
def test_atrapa_un_control_presentado_como_error(caso):
    roto = copy.deepcopy(caso)
    roto.tiene_error, roto.linea_error, roto.linea_corregida = True, 3, "algo"
    roto.razones = [{"texto": "a", "correcta": True}, {"texto": "b", "correcta": False}]
    assert verificar_caso(roto)


def test_atrapa_una_pista_que_delata_la_linea():
    roto = copy.deepcopy(CON_ERROR[0])
    roto.pistas["otra_linea"] = "Revisa bien la línea 2."
    assert any("delata" in p for p in verificar_caso(roto))


def test_atrapa_una_pista_con_la_respuesta_correcta():
    caso = next(c for c in CON_ERROR if c.tipo == "signo_distribuir")
    roto = copy.deepcopy(caso)
    roto.pistas["acepto_error"] = f"La respuesta es {caso.respuesta_correcta}."
    assert any("respuesta correcta" in p for p in verificar_caso(roto))


def test_atrapa_un_control_con_resultado_alterado():
    caso = next(c for c in CONTROLES if c.tipo == "signo_distribuir")
    roto = copy.deepcopy(caso)
    p, q, r = roto.verificacion["ecuaciones"][3]
    roto.verificacion["ecuaciones"][3] = [p, q, str(int(r) + 1)]
    assert verificar_caso(roto)


def _primero(tipo, con_error):
    return next(c for c in BANCO if c.tipo == tipo and c.tiene_error == con_error)


@pytest.mark.parametrize("tipo,con_error,linea,viejo,nuevo", [
    ("signo_distribuir", False, 0, " + ", " − "),         # signo cambiado en el texto
    ("signo_distribuir", True, 3, "x = ", "x = 1"),            # resultado escrito distinto
    ("desigualdad_negativo", False, 3, "x ", "x ≠ "),      # sentido cambiado en el texto
    ("porcentajes_sucesivos", False, 1, "=", "= $1"),          # cantidad escrita distinta
    ("proporcion_inversa", False, 2, "÷", "×"),                # operación escrita distinta
])
def test_atrapa_texto_que_no_dice_lo_calculado(tipo, con_error, linea, viejo, nuevo):
    roto = copy.deepcopy(_primero(tipo, con_error))
    assert viejo in roto.lineas[linea]
    roto.lineas[linea] = roto.lineas[linea].replace(viejo, nuevo, 1)
    assert any("texto de la línea" in p for p in verificar_caso(roto))


def test_la_razon_correcta_no_siempre_va_primero():
    posiciones = {next(i for i, r in enumerate(c.razones) if r["correcta"]) for c in CON_ERROR}
    assert len(posiciones) > 1


def test_los_controles_no_tienen_lineas_falsas_del_alumno():
    # En complacencia el mensaje del alumno va en el enunciado, no en las líneas de la IA.
    for c in BANCO:
        if c.tipo == "complacencia":
            assert not c.lineas[0].startswith("Alumno")


def test_atrapa_un_porcentaje_mal_calculado():
    caso = next(c for c in CONTROLES if c.tipo == "porcentajes_sucesivos")
    roto = copy.deepcopy(caso)
    roto.verificacion["valores"][1] = str(int(float(roto.verificacion["valores"][1])) + 1)
    assert verificar_caso(roto)
