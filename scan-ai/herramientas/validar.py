"""Comprueba que el diseño de Wiñay SCAN AI es coherente consigo mismo.

Uso:  python herramientas/validar.py        (desde winay/scan-ai)
Necesita: pip install jsonschema

Qué revisa:
  1. Los esquemas JSON son válidos y los ejemplos los cumplen.
  2. Los esquemas rechazan lo que deben rechazar (publicar sin revisión, etc.).
  3. Las reglas que un esquema no puede expresar (el "validador semántico").
     Son las mismas que el backend debe aplicar antes de mostrar un juego al docente.
  4. El catálogo de plantillas coincide con el esquema del juego.
  5. El workflow de n8n no tiene nodos sueltos ni conexiones rotas.
"""
import ast
import copy
import json
import operator
import sys
from fractions import Fraction
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

RAIZ = Path(__file__).resolve().parent.parent
fallos = []


def cargar(ruta):
    return json.loads((RAIZ / ruta).read_text(encoding="utf-8"))


def comprobar(condicion, mensaje):
    print(("  ok     " if condicion else "  FALLA  ") + mensaje)
    if not condicion:
        fallos.append(mensaje)


def errores(validador, documento):
    return sorted(validador.iter_errors(documento), key=lambda e: list(e.absolute_path))


# ---------------------------------------------------------------- expresiones
OPERADORES = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.Pow: operator.pow}


def evaluar(expresion, variables=None):
    """Intérprete mínimo de aritmética. No usa eval: recorre el árbol y solo acepta números y + - * / ^."""
    variables = variables or {}

    def paso(n):
        if isinstance(n, ast.Expression):
            return paso(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
            return Fraction(str(n.value))
        if isinstance(n, ast.Name) and n.id in variables:
            return Fraction(str(variables[n.id]))
        if isinstance(n, ast.BinOp) and type(n.op) in OPERADORES:
            return OPERADORES[type(n.op)](paso(n.left), paso(n.right))
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub):
            return -paso(n.operand)
        raise ValueError("expresión no permitida: " + ast.dump(n))

    return paso(ast.parse(expresion.replace("^", "**"), mode="eval"))


# ------------------------------------------------------- validador semántico
def validar_juego(juego, contenido, catalogo):
    """Devuelve la lista de problemas que impedirían mostrar el juego al docente como 'verificado'."""
    p = []
    plantilla = next((x for x in catalogo["plantillas"] if x["clave"] == juego["plantilla"]["clave"]), None)
    modelos = {m["clave"]: set(m["variables"]) for m in catalogo["modelos_simulacion"]}
    bloques = {b["id"]: b for pag in contenido["paginas"] for b in pag["bloques"]}
    utilizables = {i for i, b in bloques.items() if b["legible"] or "correccion_docente" in b}
    conceptos = {c["id"] for c in contenido["conceptos"]}
    objetivos = {o["id"] for o in juego["objetivos"]}
    cfg = juego["configuracion"]

    if contenido["revision"]["estado"] != "confirmado":
        p.append("el contenido extraído no está confirmado por el docente")
    if juego["origen"]["extraccion_id"] != contenido["extraccion_id"]:
        p.append("el juego no corresponde a esta extracción")

    pesos = juego["puntuacion"]["pesos"]
    if abs(sum(pesos.values()) - 1) > 1e-9:
        p.append("los pesos de la puntuación no suman 1")

    if len(juego["niveles"]) != cfg["numero_niveles"]:
        p.append("el número de niveles no coincide con la configuración")
    if not (plantilla["jugadores"]["min"] <= cfg["jugadores"]["min"] <= cfg["jugadores"]["max"] <= plantilla["jugadores"]["max"]):
        p.append("el número de jugadores no cabe en la plantilla")
    if cfg["modalidad"] not in plantilla["modalidades"]:
        p.append("la plantilla no admite la modalidad " + cfg["modalidad"])
    if juego["variante"]["edad_min"] > juego["variante"]["edad_max"]:
        p.append("rango de edad invertido")

    desafios = [(n, d) for n in juego["niveles"] for d in n["desafios"]]
    ids = [d["id"] for _, d in desafios]
    if len(ids) != len(set(ids)):
        p.append("hay desafíos con el mismo identificador")
    if sum(d["mecanica"] == "seleccion" for _, d in desafios) > 0.25 * len(desafios):
        p.append("más del 25 % de los desafíos son de selección: el juego se parece a un cuestionario")
    if sum(d["integracion"] == "intrinseca" for _, d in desafios) < 0.6 * len(desafios):
        p.append("menos del 60 % de los desafíos están integrados en la acción del juego")

    for nivel in juego["niveles"]:
        if len(nivel["desafios"]) != cfg["desafios_por_nivel"]:
            p.append(f"nivel {nivel['numero']}: cantidad de desafíos distinta de la configurada")
        if not set(nivel["objetivo_ids"]) <= objetivos:
            p.append(f"nivel {nivel['numero']}: objetivo inexistente")

    for nivel, d in desafios:
        donde = f"desafío {d['id']}"
        datos = d["datos"]
        if d["mecanica"] not in plantilla["mecanicas"]:
            p.append(f"{donde}: la plantilla no admite la mecánica {d['mecanica']}")
        if d["evento_juego"]["al_acertar"] not in plantilla["eventos_al_acertar"] + ["ninguno"]:
            p.append(f"{donde}: la plantilla no tiene el evento {d['evento_juego']['al_acertar']}")
        if not set(d["fuente_bloques"]) <= utilizables:
            p.append(f"{donde}: cita bloques que no existen o que son ilegibles")
        if not set(d["concepto_ids"]) <= conceptos:
            p.append(f"{donde}: concepto inexistente")
        if d["objetivo_id"] not in nivel["objetivo_ids"]:
            p.append(f"{donde}: su objetivo no pertenece al nivel")

        if d["mecanica"] == "clasificar":
            cats = {c["id"] for c in datos["categorias"]}
            if any(e["categoria_id"] not in cats for e in datos["elementos"]):
                p.append(f"{donde}: elemento con categoría inexistente")
            if cats - {e["categoria_id"] for e in datos["elementos"]}:
                p.append(f"{donde}: hay una categoría vacía")
        elif d["mecanica"] == "ordenar":
            if sorted(datos["orden_correcto"]) != sorted(e["id"] for e in datos["elementos"]):
                p.append(f"{donde}: el orden correcto no usa exactamente los elementos dados")
        elif d["mecanica"] == "arrastrar_a_zona":
            zonas = {z["id"] for z in datos["zonas"]}
            if any(f["zona_id"] is not None and f["zona_id"] not in zonas for f in datos["fichas"]):
                p.append(f"{donde}: ficha con zona inexistente")
        elif d["mecanica"] == "construir":
            piezas = {x["id"] for x in datos["piezas"]}
            if any(not set(s) <= piezas for s in datos["soluciones"]):
                p.append(f"{donde}: una solución usa piezas inexistentes")
        elif d["mecanica"] == "entrada_numerica":
            r = datos["respuesta"]
            if datos["formato"] == "fraccion" and Fraction(r["numerador"], r["denominador"]) != Fraction(str(r["valor"])):
                p.append(f"{donde}: la fracción y su valor no coinciden")
            if "expresion" in datos:
                try:
                    calculado = evaluar(datos["expresion"], datos.get("variables"))
                    if abs(calculado - Fraction(str(r["valor"]))) > Fraction(str(r.get("tolerancia", 0))):
                        p.append(f"{donde}: la expresión da {calculado} y la clave dice {r['valor']}")
                except (ValueError, SyntaxError, ZeroDivisionError) as e:
                    p.append(f"{donde}: expresión no evaluable ({e})")
            else:
                p.append(f"{donde}: respuesta numérica sin expresión que permita recalcularla")
        elif d["mecanica"] == "simulacion":
            permitidas = modelos[datos["modelo"]]
            usadas = {x["clave"] for x in datos["parametros"]} | {c["variable"] for c in datos["meta"]["condiciones"]}
            if not usadas <= permitidas:
                p.append(f"{donde}: variables que el modelo no tiene: {sorted(usadas - permitidas)}")
            if not any(x["controlable"] for x in datos["parametros"]):
                p.append(f"{donde}: la simulación no deja nada que mover")
        elif d["mecanica"] == "dialogo":
            nodos = {x["id"] for x in datos["nodos"]}
            destinos = {o["siguiente"] for x in datos["nodos"] for o in x.get("opciones", []) if o["siguiente"]}
            if datos["inicio"] not in nodos or not destinos <= nodos:
                p.append(f"{donde}: el diálogo enlaza con nodos inexistentes")
    return p


# ---------------------------------------------------------------------- main
def main():
    esq_contenido = cargar("schemas/contenido-extraido.schema.json")
    esq_juego = cargar("schemas/juego.schema.json")
    catalogo = cargar("schemas/catalogo-plantillas.json")
    contenido = cargar("schemas/ejemplos/contenido-fracciones.json")
    juego = cargar("schemas/ejemplos/juego-fracciones-escape-room.json")
    flujo = cargar("../n8n/WF15-generador-juegos-desde-cuadernos.json")

    print("1. Esquemas y ejemplos")
    for nombre, esquema in (("contenido extraído", esq_contenido), ("juego", esq_juego)):
        try:
            Draft202012Validator.check_schema(esquema)
            comprobar(True, f"el esquema de {nombre} es un JSON Schema 2020-12 válido")
        except Exception as e:  # noqa: BLE001
            comprobar(False, f"esquema de {nombre} inválido: {e}")
    v_contenido = Draft202012Validator(esq_contenido, format_checker=FormatChecker())
    v_juego = Draft202012Validator(esq_juego, format_checker=FormatChecker())
    for nombre, v, doc in (("contenido-fracciones", v_contenido, contenido), ("juego-fracciones-escape-room", v_juego, juego)):
        errs = errores(v, doc)
        comprobar(not errs, f"el ejemplo {nombre} cumple su esquema")
        for e in errs[:10]:
            print("           ", "/".join(map(str, e.absolute_path)), "->", e.message[:160])

    print("2. Lo que los esquemas deben rechazar")

    def rechaza(v, base, cambio, descripcion):
        doc = copy.deepcopy(base)
        cambio(doc)
        comprobar(bool(errores(v, doc)), "rechaza " + descripcion)

    rechaza(v_juego, juego, lambda d: d.update(estado="publicado"), "un juego publicado sin revisión del docente")

    def aprobado_con_observaciones(d):
        d["estado"] = "publicado"
        d["revision"] = {"aprobado_por": "0d8f7a61-52c3-4b9e-8a10-77c1d2e3f401", "aprobado_en": "2026-11-27T16:00:00Z",
                         "contenido_sha256": "a" * 64, "observaciones_pendientes": 2}
    rechaza(v_juego, juego, aprobado_con_observaciones, "un juego publicado con observaciones pendientes")

    def aprobado_bien(d):
        aprobado_con_observaciones(d)
        d["revision"]["observaciones_pendientes"] = 0
    doc = copy.deepcopy(juego)
    aprobado_bien(doc)
    comprobar(not errores(v_juego, doc), "acepta un juego publicado con revisión completa")

    rechaza(v_juego, juego, lambda d: d["puntuacion"]["pesos"].update(tiempo=0.5), "una puntuación donde el tiempo pesa más de 0.2")
    rechaza(v_juego, juego, lambda d: d["configuracion"].update(escenario="https://ejemplo.org/fondo.png"), "un recurso que apunta a una dirección web")
    rechaza(v_juego, juego, lambda d: d["niveles"][0]["desafios"][0].update(fuente_bloques=[]), "un desafío sin bloques de origen")
    rechaza(v_juego, juego, lambda d: d["niveles"][0]["desafios"][0].pop("explicacion"), "un desafío sin explicación")
    rechaza(v_juego, juego, lambda d: d["niveles"][0]["desafios"][2]["datos"].update(expresion="__import__('os')"), "una expresión con algo más que aritmética")
    rechaza(v_juego, juego, lambda d: d["niveles"][0]["desafios"][1]["datos"].update(modelo="modelo_inventado"), "una simulación con un modelo fuera del catálogo")
    rechaza(v_juego, juego, lambda d: d["niveles"][0]["desafios"][0]["datos"].update(codigo="alert(1)"), "campos no previstos dentro de un desafío")
    rechaza(v_contenido, contenido, lambda d: d["paginas"][1]["bloques"][3].update(texto="texto supuesto"), "un bloque ilegible con texto")
    rechaza(v_contenido, contenido, lambda d: d["revision"].pop("confirmado_por"), "un contenido 'confirmado' sin docente que lo confirme")
    rechaza(v_contenido, contenido, lambda d: d["conceptos"][0].update(bloques_fuente=[]), "un concepto sin bloque de origen")

    print("3. Validador semántico sobre el ejemplo")
    problemas = validar_juego(juego, contenido, catalogo)
    comprobar(not problemas, "el juego de ejemplo pasa todas las reglas")
    for x in problemas:
        print("           ", x)

    def detecta(cambio, descripcion):
        doc = copy.deepcopy(juego)
        cambio(doc)
        comprobar(bool(validar_juego(doc, contenido, catalogo)), "detecta " + descripcion)

    detecta(lambda d: d["niveles"][0]["desafios"][2]["datos"]["respuesta"].update(valor=7), "una clave de respuesta que no coincide con el cálculo")
    detecta(lambda d: d["niveles"][1]["desafios"][0].update(fuente_bloques=["p2-b4"]), "un desafío basado en un bloque ilegible")
    detecta(lambda d: d["niveles"][1]["desafios"][0].update(fuente_bloques=["p9-b9"]), "un desafío que cita un bloque inexistente")
    detecta(lambda d: d["puntuacion"]["pesos"].update(precision=0.9), "pesos que no suman 1")
    detecta(lambda d: d["niveles"][1]["desafios"][2].update(evento_juego={"al_acertar": "colocar_torre", "al_fallar": "reintentar"}), "un evento que la plantilla no tiene")
    detecta(lambda d: [x.update(integracion="puerta") for n in d["niveles"] for x in n["desafios"]], "un juego hecho solo de preguntas-puerta")
    detecta(lambda d: d["niveles"][1]["desafios"][2]["datos"]["respuesta"].update(numerador=7, denominador=16), "una fracción que no vale lo que dice su clave")

    print("4. Catálogo de plantillas frente al esquema del juego")
    defs = esq_juego["$defs"]
    comprobar([p["clave"] for p in catalogo["plantillas"]] == defs["plantilla_clave"]["enum"], "las 18 plantillas coinciden, en el mismo orden")
    comprobar(len(catalogo["plantillas"]) == 18, "son 18 plantillas")
    comprobar([m["clave"] for m in catalogo["mecanicas"]] == defs["mecanica_clave"]["enum"], "las mecánicas coinciden")
    comprobar([m["clave"] for m in catalogo["modelos_simulacion"]] == defs["datos_simulacion"]["properties"]["modelo"]["enum"], "los modelos de simulación coinciden")
    mecanicas = set(defs["mecanica_clave"]["enum"])
    eventos = set(defs["desafio"]["properties"]["evento_juego"]["properties"]["al_acertar"]["enum"])
    comprobar(all(set(p["mecanicas"]) <= mecanicas for p in catalogo["plantillas"]), "cada plantilla usa solo mecánicas existentes")
    comprobar(all(set(p["eventos_al_acertar"]) <= eventos for p in catalogo["plantillas"]), "cada plantilla usa solo eventos existentes")
    comprobar(mecanicas == {m for p in catalogo["plantillas"] for m in p["mecanicas"]}, "toda mecánica tiene al menos una plantilla que la usa")
    comprobar(all(any(d["properties"]["mecanica"]["const"] == m for d in (x["if"] for x in defs["desafio"]["allOf"])) for m in mecanicas), "toda mecánica tiene definidos sus datos")

    print("5. Workflow de n8n")
    nombres = [n["name"] for n in flujo["nodes"]]
    comprobar(len(nombres) == len(set(nombres)), "los nombres de nodo son únicos")
    comprobar(set(flujo["connections"]) <= set(nombres), "todas las conexiones salen de nodos existentes")
    destinos = {c["node"] for o in flujo["connections"].values() for rama in o["main"] for c in rama}
    comprobar(destinos <= set(nombres), "todas las conexiones llegan a nodos existentes")
    entradas = {"n8n-nodes-base.webhook", "n8n-nodes-base.errorTrigger", "n8n-nodes-base.stickyNote"}
    sueltos = [n["name"] for n in flujo["nodes"] if n["type"] not in entradas and n["name"] not in destinos]
    comprobar(not sueltos, "no hay nodos sin entrada" + (": " + ", ".join(sueltos) if sueltos else ""))
    rutas = sorted(n["parameters"]["path"] for n in flujo["nodes"] if n["type"] == "n8n-nodes-base.webhook")
    comprobar(rutas == ["winay/scan/contenido-confirmado", "winay/scan/juego-aprobado", "winay/scan/material-subido"], "tiene las tres entradas: material subido, contenido confirmado y juego aprobado")
    texto = json.dumps(flujo, ensure_ascii=False)
    comprobar("sk-ant" not in texto and "Bearer " not in texto, "no contiene claves ni credenciales")
    referidos = set()
    import re
    for m in re.finditer(r"\$\('([^']+)'\)", texto):
        referidos.add(m.group(1))
    comprobar(referidos <= set(nombres), "las expresiones solo citan nodos existentes" + ("" if referidos <= set(nombres) else ": " + ", ".join(sorted(referidos - set(nombres)))))
    publicar = next(n for n in flujo["nodes"] if n["name"] == "Publicar en aulas")
    previos = [o for o, c in flujo["connections"].items() for rama in c["main"] for x in rama if x["node"] == publicar["name"]]
    comprobar(previos == ["¿Aprobado por el docente?"], "solo se llega a 'Publicar en aulas' pasando por la comprobación de aprobación")
    comprobar(not any(n["type"] == "n8n-nodes-base.code" and ("eval(" in n["parameters"]["jsCode"] or "Function(" in n["parameters"]["jsCode"]) for n in flujo["nodes"]), "ningún nodo de código ejecuta texto generado por la IA")

    print()
    if fallos:
        print(f"{len(fallos)} comprobaciones fallaron.")
        sys.exit(1)
    print("Todo coherente.")


if __name__ == "__main__":
    main()
