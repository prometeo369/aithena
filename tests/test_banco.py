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
    cuenta = Counter((c.tipo, c.tiene_error) for c in BANCO if "-ej-" not in c.id)   # el ejemplo resuelto no se juega
    for tipo in {c.tipo for c in BANCO}:
        assert cuenta[(tipo, True)] == cuenta[(tipo, False)] >= 3, tipo


def test_todos_los_casos_tienen_cuatro_lineas():
    assert all(len(c.lineas) == 4 for c in BANCO)


def test_el_nivel_1_no_lleva_controles_y_cada_tipo_tiene_errores_ahi():
    assert all(1 not in c.niveles for c in CONTROLES)
    for tipo in {c.tipo for c in BANCO}:
        assert sum(1 for c in CON_ERROR if c.tipo == tipo and 1 in c.niveles) >= 3, tipo


def test_un_error_en_contexto_directo_no_va_en_el_nivel_1():
    # El ejemplo resuelto del tipo es inverso y usa el producto: no se puede enseñar ese método como
    # correcto y enseguida presentarlo como el error avisado.
    directos = [c for c in CON_ERROR if c.tipo == "proporcion_inversa" and c.verificacion["relacion_real"] == "directa"]
    assert directos and all(1 not in c.niveles for c in directos)


def _verdades(casos, clave):
    vistas = {}
    for c in casos:
        vistas.setdefault(clave(c), set()).add(c.tiene_error)
    return vistas


def test_en_proporcion_ni_el_contexto_ni_el_metodo_delatan_la_verdad():
    prop = [c for c in BANCO if c.tipo == "proporcion_inversa"]
    for nombre, clave in [("contexto", lambda c: c.verificacion["relacion_real"]),
                          ("método", lambda c: c.verificacion["relacion_usada"])]:
        for valor, verdades in _verdades(prop, clave).items():
            assert verdades == {True, False}, f"{nombre} {valor} solo aparece con tiene_error={verdades}"


def test_en_si_entonces_lo_que_concluye_la_ia_no_delata_la_verdad():
    cond = [c for c in BANCO if c.tipo == "afirmar_consecuente"]
    for concluye, verdades in _verdades(cond, lambda c: c.verificacion["ia_concluye"]).items():
        assert verdades == {True, False}, f"ia_concluye={concluye} solo aparece con tiene_error={verdades}"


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


def test_atrapa_un_error_directo_en_el_nivel_1():
    caso = next(c for c in CON_ERROR if c.tipo == "proporcion_inversa" and c.verificacion["relacion_real"] == "directa")
    roto = copy.deepcopy(caso)
    roto.niveles = [1, 2, 3]
    assert any("nivel 1" in p for p in verificar_caso(roto))


def test_atrapa_un_error_directo_que_no_viola_la_direccion():
    caso = next(c for c in CON_ERROR if c.tipo == "proporcion_inversa" and c.verificacion["relacion_real"] == "directa")
    roto = copy.deepcopy(caso)
    roto.verificacion["relacion_usada"] = "directa"
    assert verificar_caso(roto)


# --- Lectura (español): el texto anotado decide la verdad --------------------------------------

LECTURA = [c for c in BANCO if c.texto]


def test_hay_dos_tipos_de_lectura_balanceados():
    assert {c.tipo for c in LECTURA} == {"alcance_cuantificador", "atribucion_postura"}
    for tipo in {"alcance_cuantificador", "atribucion_postura"}:
        e = [c for c in LECTURA if c.tipo == tipo and c.tiene_error]
        k = [c for c in LECTURA if c.tipo == tipo and not c.tiene_error and "-ej-" not in c.id]
        assert len(e) == len(k) >= 4, tipo


def _clave_afirmacion(c):
    a = c.evidencia["afirmacion_ia"]
    return (a.get("afirma_sobre") or a.get("tipo_afirmacion"), a["ia_sostiene"])


def test_en_lectura_ni_la_afirmacion_ni_el_si_o_no_delatan_la_verdad():
    # Lección del 22-nov: si «no se puede asegurar» o «todos» solo aparecen en errores, el alumno caza
    # la palabra y no lee. Cada combinación de afirmación y polaridad aparece con error y sin error.
    for tipo in {c.tipo for c in LECTURA}:
        errores = {_clave_afirmacion(c) for c in LECTURA if c.tipo == tipo and c.tiene_error}
        controles = {_clave_afirmacion(c) for c in LECTURA if c.tipo == tipo and not c.tiene_error}
        assert errores == controles, tipo
        assert {s for _, s in errores} == {True, False}, tipo


@pytest.mark.parametrize("caso", [c for c in LECTURA if c.tiene_error][:3], ids=lambda c: c.id)
def test_lectura_atrapa_un_error_presentado_como_control(caso):
    roto = copy.deepcopy(caso)
    roto.tiene_error, roto.linea_error = False, None
    roto.linea_corregida, roto.solucion_correcta, roto.razones, roto.reparacion_piezas = None, None, [], None
    roto.niveles = [2, 3]
    roto.respuesta_correcta = roto.respuesta_ia
    assert verificar_caso(roto)


def test_lectura_atrapa_una_cita_que_no_esta_en_la_oracion():
    roto = copy.deepcopy(_primero("alcance_cuantificador", True))
    roto.texto[3] = roto.texto[3].replace("Sin embargo, ", "")
    assert any("no dice" in p for p in verificar_caso(roto))


def test_lectura_atrapa_una_proporcion_cambiada_en_el_texto():
    # 22 de 30 es mayoría; si el texto dijera 12 de 30, la verdad cambiaría y el caso ya no sería error.
    roto = copy.deepcopy(next(c for c in LECTURA if c.id == "alcance_cuantificador-02-e"))
    roto.verificacion["modelo_texto"]["hechos"][0]["parte"] = 12
    problemas = verificar_caso(roto)
    assert any("tiene_error" in p for p in problemas) or any("no trae" in p for p in problemas)


def test_lectura_atrapa_una_postura_del_autor_volteada():
    roto = copy.deepcopy(next(c for c in LECTURA if c.id == "atribucion_postura-01-e"))
    roto.verificacion["modelo_texto"]["evaluacion_autor"]["relacion"] = "respalda"
    assert verificar_caso(roto)


def test_lectura_atrapa_una_linea_de_error_mal_declarada():
    roto = copy.deepcopy(next(c for c in LECTURA if c.id == "atribucion_postura-02-e"))
    roto.linea_error = 3
    roto.verificacion["linea_del_paso"] = 3
    assert verificar_caso(roto)


def test_lectura_atrapa_piezas_que_no_arman_la_linea_corregida():
    roto = copy.deepcopy(_primero("atribucion_postura", True))
    roto.reparacion_piezas["huecos"][1]["opciones"][0]["texto"] += " Y algo más."
    assert any("piezas" in p for p in verificar_caso(roto))


def test_lectura_atrapa_una_pista_que_senala_la_oracion():
    roto = copy.deepcopy(_primero("alcance_cuantificador", True))
    roto.pistas["acepto_error"] = "Lee la oración D otra vez."
    assert any("señala una oración" in p for p in verificar_caso(roto))


def test_lectura_atrapa_una_marca_que_no_corresponde():
    roto = copy.deepcopy(next(c for c in LECTURA if c.id == "atribucion_postura-04-c"))
    roto.verificacion["modelo_texto"]["afirmaciones_texto"][0]["estatus"] = "hecho"
    assert verificar_caso(roto)


def test_la_demo_juega_tenis_lectura_y_el_control_de_los_tenis():
    assert a_json(BANCO, SEMILLA)["demo"] == [
        "porcentajes_sucesivos-demo-e", "atribucion_postura-demo-e", "porcentajes_sucesivos-demo-c"]


def test_en_desigualdades_el_signo_del_coeficiente_no_delata_la_verdad():
    # Antes, un coeficiente positivo solo aparecía en controles (auditoría de Neon, 24-nov).
    casos = [c for c in BANCO if c.tipo == "desigualdad_negativo"]
    for signo in (True, False):
        verdades = {c.tiene_error for c in casos if (c.evidencia["desigualdad"]["coef"] > 0) == signo}
        assert verdades == {True, False}, signo
    assert all(1 not in c.niveles for c in casos if c.tiene_error and c.evidencia["desigualdad"]["coef"] > 0)


# --- Mediana sin ordenar (28-nov) ---------------------------------------------

MEDIANA = [c for c in BANCO if c.tipo == "mediana_sin_ordenar"]


def test_mediana_trae_errores_y_controles_y_siempre_pide_ordenar():
    assert Counter(c.tiene_error for c in MEDIANA) == {True: 8, False: 8}
    for c in MEDIANA:
        datos = c.evidencia["datos"]
        m = len(datos) // 2
        assert datos[m] != sorted(datos)[m], c.id          # sin ordenar, el de en medio no es la mediana
        assert c.respuesta_correcta.split()[0] == str(sorted(datos)[m]), c.id
        if c.tiene_error:
            assert c.evidencia["mediana_ia"] == datos[m] and c.linea_error == 2, c.id


def test_mediana_atrapa_una_lista_ordenada_mal_escrita():
    roto = copy.deepcopy(_primero("mediana_sin_ordenar", False))
    roto.lineas[1] = roto.lineas[1].replace(", ", ", 1", 1)   # un dato de la lista ordenada cambia
    assert verificar_caso(roto)


def test_mediana_atrapa_un_error_cuya_ia_si_ordeno():
    roto = copy.deepcopy(_primero("mediana_sin_ordenar", True))
    roto.verificacion["ordena"] = True                        # la IA «ordenó», pero sus líneas no
    assert verificar_caso(roto)


def test_mediana_atrapa_una_mediana_correcta_equivocada():
    roto = copy.deepcopy(_primero("mediana_sin_ordenar", True))
    roto.respuesta_correcta = roto.respuesta_ia
    assert verificar_caso(roto)
