import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import { calcular, evaluar, leerNumero } from '../compartido/evaluar.ts';
import { MECANICAS, PLANTILLAS_DISPONIBLES, type Desafio, type Juego } from '../compartido/juego.ts';
import { MODELOS, calcularModelo } from '../compartido/modelos.ts';
import { leerConfig } from '../servidor/config.ts';
import { esquemaDeNivel } from '../servidor/juegos/claude.ts';
import { generadorPorReglas } from '../servidor/juegos/reglas.ts';
import type { Generador } from '../servidor/juegos/tipos.ts';
import { json, levantar, type Entorno } from './ayudas.ts';
import { configuracion, desafiosDe, juegoGenerado, materialConfirmado, publicar, respuestaCorrecta, respuestaIncorrecta } from './ayudas-juego.ts';

const config = leerConfig([], {});
const ejemplo = JSON.parse(readFileSync(config.rutaEsquemaJuego.replace('juego.schema.json', 'ejemplos/juego-fracciones-escape-room.json'), 'utf8')) as Juego;

describe('evaluar respuestas', () => {
  test('la aritmética solo admite aritmética', () => {
    assert.equal(calcular('3*8/4'), 6);
    assert.equal(calcular('2^3 + (1 - 0,5) * 4'), 10);
    assert.equal(calcular('a*b', { a: 3, b: 4 }), 12);
    for (const mala of ["__import__('os')", 'alert(1)', '1;2', 'process.exit()', 'a*b', '1/0', '', '2**3', 'constructor']) {
      assert.throws(() => calcular(mala), Error, mala);
    }
  });

  test('lee lo que escribe un estudiante', () => {
    assert.deepEqual(leerNumero(' 7/8 '), { valor: 0.875, numerador: 7, denominador: 8 });
    assert.equal(leerNumero('0,75')!.valor, 0.75);
    assert.equal(leerNumero('1 1/2')!.valor, 1.5);
    assert.equal(leerNumero('siete'), null);
    assert.equal(leerNumero('3/0'), null);
  });

  test('el juego de ejemplo: cada desafío acepta su respuesta y rechaza una mala', () => {
    for (const d of desafiosDe(ejemplo)) {
      assert.equal(evaluar(d, respuestaCorrecta(d)).correcto, true, `${d.id} (${d.mecanica}) debería aceptar su solución`);
      assert.equal(evaluar(d, respuestaIncorrecta(d)).correcto, false, `${d.id} (${d.mecanica}) no debería aceptar una respuesta mala`);
    }
  });

  test('fracciones: equivalentes solo si el desafío lo permite, y reconoce la confusión típica', () => {
    const d6 = desafiosDe(ejemplo).find((d) => d.id === 'd6') as Extract<Desafio, { mecanica: 'entrada_numerica' }>;
    assert.equal(evaluar(d6, { texto: '14/16' }).correcto, true);
    assert.equal(evaluar({ ...d6, datos: { ...d6.datos, respuesta: { ...d6.datos.respuesta, acepta_equivalentes: false } } }, { texto: '14/16' }).correcto, false);
    const mal = evaluar(d6, { texto: '7/16' });
    assert.deepEqual([mal.correcto, mal.confusion], [false, 'suma_denominadores']);
    assert.match(mal.retroalimentacion!, /denominador no se suma/);
    const d3 = desafiosDe(ejemplo).find((d) => d.id === 'd3')!;
    assert.equal(evaluar(d3, { texto: '6,0' }).correcto, true);
    assert.equal(evaluar(d3, { texto: '7' }).confusion, 'suma_en_lugar_de_multiplicar');
  });

  test('una respuesta deforme es incorrecta, no un error', () => {
    for (const d of desafiosDe(ejemplo)) {
      for (const rara of [null, 'texto', 42, [], { uniones: null, asignacion: 7, orden: 'x', piezas: {}, valores: 'x', texto: {}, camino: 5 }]) {
        assert.equal(evaluar(d, rara as any).correcto, false);
      }
    }
  });

  test('en una simulación el estudiante no puede mover lo que el juego fija', () => {
    const d2 = desafiosDe(ejemplo).find((d) => d.id === 'd2')!;
    assert.equal(evaluar(d2, { valores: { partes_sombreadas: 6 } }).correcto, true);
    // Cambiar el denominador a 4 y sombrear 3 daría 3/4, pero el denominador no es suyo.
    assert.equal(evaluar(d2, { valores: { denominador: 4, partes_sombreadas: 3 } }).correcto, false);
    assert.equal(evaluar(d2, { valores: { partes_sombreadas: 3 } }).confusion, 'copia_el_numerador');
  });
});

describe('esquema de salida para la IA', () => {
  test('cada mecánica produce un esquema cerrado, sin lo que las salidas estructuradas no admiten', () => {
    const esquema = esquemaDeNivel(JSON.parse(readFileSync(config.rutaEsquemaJuego, 'utf8')), [...MECANICAS]);
    assert.equal(esquema.properties.desafios.items.anyOf.length, 11);
    const revisar = (nodo: any, ruta: string) => {
      if (!nodo || typeof nodo !== 'object') return;
      if (nodo.type === 'object') {
        assert.equal(nodo.additionalProperties, false, ruta);
        assert.deepEqual(nodo.required, Object.keys(nodo.properties), ruta);
      }
      for (const clave of ['$ref', 'minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'maxItems', 'pattern', 'if', 'const', 'uniqueItems', 'contains']) {
        assert.ok(!(clave in nodo) || ruta.endsWith('/properties'), `${ruta}: ${clave}`);
      }
      for (const [k, v] of Object.entries(nodo)) revisar(v, `${ruta}/${k}`);
    };
    revisar(esquema, '');
    const simulacion = esquema.properties.desafios.items.anyOf.find((v: any) => v.properties.mecanica.enum[0] === 'simulacion');
    assert.deepEqual(simulacion.properties.datos.properties.modelo.enum, MODELOS.map((m) => m.clave));
    assert.ok(!('validacion' in simulacion.properties), 'la validación la pone el servidor, no la IA');
  });
});

describe('modelos de simulación', () => {
  const cerca = (a: number, b: number, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} debería ser ${b}`);

  test('hay 13 modelos programados y cada uno calcula todas sus variables con sus valores por defecto', () => {
    assert.equal(MODELOS.length, 13);
    for (const m of MODELOS) {
      const v = calcularModelo(m.clave, {});
      for (const x of [...m.entradas, ...m.derivadas]) assert.ok(Number.isFinite(v[x.clave]), `${m.clave}.${x.clave}`);
      assert.ok(m.entradas.length >= 1 && m.nombre && m.descripcion);
    }
    assert.throws(() => calcularModelo('ciclo_agua', {}), /no está programado/);
  });

  test('los cálculos coinciden con valores conocidos', () => {
    cerca(calcularModelo('fracciones_area', { denominador: 8, partes_sombreadas: 6 }).valor_fraccion!, 0.75);
    cerca(calcularModelo('balanza_ecuaciones', { coeficiente: 3, termino: 4, lado_derecho: 19, incognita: 5 }).diferencia!, 0);
    cerca(calcularModelo('movimiento_rectilineo_uniforme', { velocidad: 12, tiempo: 5 }).distancia!, 60);
    const mrua = calcularModelo('movimiento_acelerado', { velocidad_inicial: 2, aceleracion: 3, tiempo: 4 });
    cerca(mrua.distancia!, 32); cerca(mrua.velocidad_final!, 14);
    const caida = calcularModelo('caida_libre', { altura: 20, gravedad: 10 });
    cerca(caida.tiempo!, 2); cerca(caida.velocidad_final!, 20);
    const tiro = calcularModelo('tiro_parabolico', { velocidad_inicial: 20, angulo: 45, gravedad: 10 });
    cerca(tiro.alcance!, 40); cerca(tiro.altura_maxima!, 10);
    const plano = calcularModelo('plano_inclinado', { masa: 2, angulo: 30, rozamiento: 0, gravedad: 10 });
    cerca(plano.aceleracion!, 5); cerca(plano.fuerza_neta!, 10);
    cerca(calcularModelo('plano_inclinado', { masa: 2, angulo: 10, rozamiento: 0.9, gravedad: 10 }).aceleracion!, 0, 0);
    const energia = calcularModelo('energia_mecanica', { masa: 2, altura: 5, velocidad: 3, gravedad: 10 });
    cerca(energia.energia_potencial!, 100); cerca(energia.energia_cinetica!, 9); cerca(energia.energia_total!, 109);
    cerca(calcularModelo('circuito_simple', { voltaje: 9, resistencia: 3 }).corriente!, 3);
    cerca(calcularModelo('mezcla_ph', { volumen_acido: 50, volumen_base: 50 }).ph!, 7);
    cerca(calcularModelo('mezcla_ph', { volumen_acido: 50, volumen_base: 0 }).ph!, 1);
    cerca(calcularModelo('mezcla_ph', { volumen_acido: 0, volumen_base: 50 }).ph!, 13);
    assert.deepEqual([-5, 20, 120].map((t) => calcularModelo('estados_materia', { temperatura: t }).estado), [0, 1, 2]);
    const cadena = calcularModelo('cadena_trofica', { productores: 1000, eficiencia: 0.1 });
    cerca(cadena.consumidores_primarios!, 100); cerca(cadena.consumidores_secundarios!, 10);
  });

  test('una simulación de física se evalúa con su meta, y lo que el juego fija no se puede mover', () => {
    const desafio = {
      id: 'd1', mecanica: 'simulacion', integracion: 'intrinseca', instruccion: 'Ajusta el ángulo para que el proyectil llegue a 40 m.', concepto_ids: ['c1'], objetivo_id: 'obj1',
      dificultad: 3, fuente_bloques: ['p1-b1'], explicacion: 'Con 45° el alcance es máximo.', evento_juego: { al_acertar: 'avanzar', al_fallar: 'reintentar' },
      datos: {
        modelo: 'tiro_parabolico',
        parametros: [
          { clave: 'velocidad_inicial', etiqueta: 'Velocidad', inicial: 20, controlable: false },
          { clave: 'gravedad', etiqueta: 'Gravedad', inicial: 10, controlable: false },
          { clave: 'angulo', etiqueta: 'Ángulo', inicial: 10, min: 0, max: 90, paso: 1, controlable: true },
        ],
        meta: { condiciones: [{ variable: 'alcance', operador: 'mayor_igual', valor: 39.9 }] },
      },
    } as Desafio;
    assert.equal(evaluar(desafio, { valores: { angulo: 45 } }).correcto, true);
    assert.equal(evaluar(desafio, { valores: { angulo: 20 } }).correcto, false);
    assert.equal(evaluar(desafio, { valores: { angulo: 20, velocidad_inicial: 500 } }).correcto, false, 'la velocidad la fija el juego');
    assert.equal(evaluar(desafio, { valores: { angulo: 4500 } }).correcto, false, 'el ángulo se limita a su rango');
  });
});

describe('generar, editar, aprobar y publicar', () => {
  let e: Entorno;
  let materialId: string;
  before(async () => { e = await levantar(); materialId = await materialConfirmado(e); });
  after(() => e.cerrar());

  test('las 15 plantillas programadas están disponibles y las 3 de la fase 3 no', async () => {
    const { plantillas } = (await json(e.app, 'GET', '/api/scan/plantillas')).cuerpo;
    assert.equal(plantillas.length, 18);
    assert.deepEqual(plantillas.filter((p: any) => p.disponible).map((p: any) => p.clave).sort(), [...PLANTILLAS_DISPONIBLES].sort());
    const r = await json(e.app, 'POST', '/api/scan/juegos', { material_id: materialId, configuracion: configuracion({ plantilla: 'aventura_3d' }) });
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'plantilla_no_disponible']);
  });

  test('solo se generan juegos de contenido confirmado, con una configuración válida', async () => {
    const sinConfirmar = (await json(e.app, 'POST', '/api/scan/materiales', { titulo: 'Sin confirmar' })).cuerpo.id;
    const r = await json(e.app, 'POST', '/api/scan/juegos', { material_id: sinConfirmar, configuracion: configuracion() });
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'estado_no_permite']);
    for (const mala of [{ dificultad: 9 }, { numero_niveles: 0 }, { desafios_por_nivel: 40 }, { escenario: 'https://ejemplo.org/x.png' }, { plantilla: 'ruleta' as any }, { grado: { etapa: 'EGB', nivel: 12 } as any }]) {
      assert.equal((await json(e.app, 'POST', '/api/scan/juegos', { material_id: materialId, configuracion: configuracion(mala) })).estado, 400, JSON.stringify(mala));
    }
    assert.equal((await json(e.app, 'POST', '/api/scan/juegos', { material_id: 'no-es-un-id', configuracion: configuracion() })).estado, 404);
  });

  for (const plantilla of PLANTILLAS_DISPONIBLES) {
    test(`genera un juego jugable de «${plantilla}» a partir del cuaderno`, async () => {
      const { creado, detalle } = await juegoGenerado(e, materialId, { plantilla, numero_niveles: 2, desafios_por_nivel: 2 });
      assert.equal(creado.estado, 202);
      assert.equal(creado.cuerpo.estado, 'generando');
      assert.equal(detalle.estado, 'en_revision', detalle.mensaje_estado ?? '');
      assert.equal(detalle.simulado, true);
      const juego = detalle.contenido as Juego;
      assert.deepEqual(e.ctx.validarEsquemaJuego(juego), []);
      assert.deepEqual(detalle.problemas, [], 'un juego recién generado por reglas no trae problemas');
      assert.equal(juego.plantilla.clave, plantilla);
      assert.equal(juego.niveles.length, 2);

      const desafios = desafiosDe(juego);
      const permitidas = e.ctx.catalogo.plantillas.find((p) => p.clave === plantilla)!.mecanicas;
      const bloques = new Set(detalle.fuente.bloques.map((b: any) => b.id));
      for (const d of desafios) {
        assert.ok(permitidas.includes(d.mecanica), `${d.mecanica} no es de ${plantilla}`);
        assert.ok(d.fuente_bloques.length > 0 && d.fuente_bloques.every((b) => bloques.has(b)), `${d.id} debe salir de bloques legibles del material`);
        assert.ok(!d.fuente_bloques.includes('p2-b4'), 'nada sale del bloque ilegible');
        assert.equal(d.validacion?.estado, 'verificado');
        assert.equal(evaluar(d, respuestaCorrecta(d)).correcto, true, `${d.id} (${d.mecanica}) tiene que poder resolverse`);
        assert.equal(evaluar(d, respuestaIncorrecta(d)).correcto, false);
      }
      assert.ok(desafios.filter((d) => d.mecanica === 'seleccion').length <= desafios.length * 0.25);
      assert.ok(desafios.filter((d) => d.integracion === 'intrinseca').length >= desafios.length * 0.6);
      assert.ok(new Set(desafios.map((d) => d.mecanica)).size >= Math.min(2, permitidas.length), 'usa más de una mecánica cuando la plantilla lo permite');
    });
  }

  test('lo que se genera sale del cuaderno: textos, operaciones y explicaciones', async () => {
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', numero_niveles: 2, desafios_por_nivel: 4 });
    const desafios = desafiosDe(detalle.contenido);
    const material = detalle.fuente.bloques.map((b: any) => b.texto).join(' ');
    const numerico = desafios.find((d) => d.mecanica === 'entrada_numerica') as Extract<Desafio, { mecanica: 'entrada_numerica' }> | undefined;
    assert.ok(numerico, 'usa una operación de los ejercicios del cuaderno');
    assert.ok(material.replace(/\s/g, '').includes(numerico.datos.expresion!), 'la operación está escrita en el material');
    assert.equal(calcular(numerico.datos.expresion!), numerico.datos.respuesta.valor);
    for (const d of desafios) assert.ok(material.includes(d.explicacion.replace(/…$/, '').slice(0, 40)), `la explicación de ${d.id} es una frase del cuaderno`);
    assert.match(detalle.contenido.narrativa.premisa, /Maestra Quilla/);
    assert.equal(detalle.contenido.puntuacion.pesos.tiempo, 0.05);
  });

  test('editar: guarda cambios, vuelve a validar y pide probar de nuevo', async () => {
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', desafios_por_nivel: 4 });
    const id = detalle.id;
    await json(e.app, 'POST', `/api/scan/juegos/${id}/probado`);
    const juego = structuredClone(detalle.contenido) as Juego;
    juego.titulo = 'El laboratorio de las fracciones';
    juego.niveles[0]!.desafios[0]!.instruccion = 'Une cada idea con su significado, sin prisa.';
    const guardado = await json(e.app, 'PUT', `/api/scan/juegos/${id}`, { contenido: juego });
    assert.equal(guardado.estado, 200);
    assert.equal(guardado.cuerpo.titulo, 'El laboratorio de las fracciones');
    assert.equal(guardado.cuerpo.probado_por_docente, false, 'un juego que cambia hay que volver a probarlo');
    const [tocado, intacto] = guardado.cuerpo.contenido.niveles[0].desafios;
    assert.deepEqual([tocado.validacion.estado, intacto.validacion.estado], ['corregido_por_docente', 'verificado']);
    assert.equal(guardado.cuerpo.contenido.origen.generado_por, 'ia_editado_por_docente');

    // Una respuesta numérica que no coincide con su cálculo se detecta y bloquea la aprobación.
    const numerico = desafiosDe(juego).find((d) => d.mecanica === 'entrada_numerica') as any;
    numerico.datos.respuesta.numerador = 99;
    numerico.datos.respuesta.valor = 99 / numerico.datos.respuesta.denominador;
    const conError = await json(e.app, 'PUT', `/api/scan/juegos/${id}`, { contenido: juego });
    assert.ok(conError.cuerpo.problemas.some((p: any) => p.desafio_id === numerico.id && /El cálculo da/.test(p.mensaje)));
    await json(e.app, 'POST', `/api/scan/juegos/${id}/probado`);
    const { aulas } = (await json(e.app, 'GET', '/api/scan/aulas')).cuerpo;
    const rechazo = await json(e.app, 'POST', `/api/scan/juegos/${id}/aprobar`, { aula_ids: [aulas[0].id] });
    assert.deepEqual([rechazo.estado, rechazo.cuerpo.error.codigo], [422, 'contenido_incompleto']);

    // Lo que no cabe en el esquema no se guarda: código, direcciones web, campos inventados.
    for (const sabotaje of [
      (j: Juego) => { (j.niveles[0]!.desafios[0] as any).datos.codigo = 'alert(1)'; },
      (j: Juego) => { j.configuracion.escenario = 'https://ejemplo.org/fondo.png'; (j.niveles[0]!.escena as any) = { recurso: 'https://ejemplo.org/x.png' }; },
      (j: Juego) => { (desafiosDe(j).find((d) => d.id === numerico.id) as any).datos.expresion = "require('fs')"; },
      (j: Juego) => { j.niveles[0]!.desafios[0]!.fuente_bloques = []; },
      (j: Juego) => { (j.niveles[0]!.desafios[0] as any).explicacion = ''; },
    ]) {
      const copia = structuredClone(juego);
      sabotaje(copia);
      const r = await json(e.app, 'PUT', `/api/scan/juegos/${id}`, { contenido: copia });
      assert.equal(r.estado, 400, sabotaje.toString());
    }
    // La identidad y la puntuación no se cambian desde el editor.
    const intruso = structuredClone(juego);
    intruso.estado = 'publicado';
    (intruso as any).revision = { aprobado_por: '00000000-0000-4000-8000-000000000001', aprobado_en: new Date().toISOString(), contenido_sha256: 'a'.repeat(64), observaciones_pendientes: 0 };
    const r = await json(e.app, 'PUT', `/api/scan/juegos/${id}`, { contenido: intruso });
    assert.deepEqual([r.cuerpo.estado, r.cuerpo.contenido.estado, r.cuerpo.contenido.revision], ['en_revision', 'en_revision', undefined]);
  });

  test('no se publica sin probar ni sin aula; al publicar queda firmado y aparece en el aula', async () => {
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'construccion' });
    const id = detalle.id;
    const { aulas } = (await json(e.app, 'GET', '/api/scan/aulas')).cuerpo;
    assert.equal(aulas[0].estudiantes, 3);
    const estudiante = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo.estudiantes[0];
    const visibles = async () => (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/juegos`)).cuerpo.juegos.map((j: any) => j.juego_id);

    const sinProbar = await json(e.app, 'POST', `/api/scan/juegos/${id}/aprobar`, { aula_ids: [aulas[0].id] });
    assert.equal(sinProbar.estado, 422);
    assert.match(sinProbar.cuerpo.error.detalles.join(' '), /vista previa/);
    await json(e.app, 'POST', `/api/scan/juegos/${id}/probado`);
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${id}/aprobar`, { aula_ids: [] })).estado, 422);
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${id}/aprobar`, { aula_ids: ['00000000-0000-4000-8000-00000000ffff'] })).estado, 422);
    assert.ok(!(await visibles()).includes(id), 'antes de aprobar, ningún estudiante lo ve');

    const publicado = await json(e.app, 'POST', `/api/scan/juegos/${id}/aprobar`, { aula_ids: [aulas[0].id] });
    assert.equal(publicado.estado, 200);
    assert.equal(publicado.cuerpo.estado, 'publicado');
    assert.deepEqual(publicado.cuerpo.aulas_publicadas.map((a: any) => a.id), [aulas[0].id]);
    const revision = publicado.cuerpo.contenido.revision;
    assert.equal(revision.observaciones_pendientes, 0);
    assert.deepEqual(e.ctx.validarEsquemaJuego(publicado.cuerpo.contenido), []);
    const [fila] = await e.ctx.bd.query('select contenido_sha256, aprobado_sha256, aprobado_por from winay_scan.juegos where id = $1', [id]);
    assert.equal(fila!.aprobado_sha256, fila!.contenido_sha256);
    assert.equal(revision.contenido_sha256, fila!.contenido_sha256);
    assert.ok((await visibles()).includes(id));

    // Editar un juego publicado lo retira del aula hasta que se apruebe de nuevo.
    const cambiado = structuredClone(publicado.cuerpo.contenido) as Juego;
    cambiado.titulo = 'Puente de fracciones, versión 2';
    const editado = await json(e.app, 'PUT', `/api/scan/juegos/${id}`, { contenido: cambiado });
    assert.deepEqual([editado.cuerpo.estado, editado.cuerpo.aulas_publicadas], ['en_revision', []]);
    assert.ok(!(await visibles()).includes(id));
    assert.equal((await publicar(e, id)).cuerpo.estado, 'publicado');
    assert.ok((await visibles()).includes(id));

    assert.equal((await json(e.app, 'DELETE', `/api/scan/juegos/${id}`)).estado, 204);
    assert.ok(!(await visibles()).includes(id));
    assert.equal((await json(e.app, 'GET', `/api/scan/juegos/${id}`)).estado, 404);
  });

  test('un material con el mismo tema en dos páginas no produce fichas idénticas', async () => {
    const { analizar, materialConPaginas, paginaDePrueba } = await import('./ayudas.ts');
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba(), await paginaDePrueba()], { titulo: 'Tres páginas', materia: 'matematicas', grado: { etapa: 'EGB', nivel: 5 } });
    await analizar(e, id);
    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.equal(x.conceptos.filter((c: any) => c.nombre === 'Fracciones equivalentes').length, 2, 'el material de prueba repite un concepto');
    await json(e.app, 'POST', `/api/scan/extracciones/${x.id}/confirmar`);
    for (const plantilla of ['escape_room', 'memoria', 'asociacion'] as const) {
      const { detalle } = await juegoGenerado(e, id, { plantilla, desafios_por_nivel: 4 });
      assert.equal(detalle.estado, 'en_revision', detalle.mensaje_estado ?? '');
      assert.deepEqual(detalle.problemas, []);
      for (const d of desafiosDe(detalle.contenido)) {
        const textos = d.mecanica === 'emparejar' ? d.datos.pares.map((p) => p.izquierda.texto) : d.mecanica === 'memoria_pares' ? d.datos.pares.flatMap((p) => [p.a.texto, p.b.texto]) : [];
        assert.equal(new Set(textos).size, textos.length, `${d.id}: fichas repetidas`);
      }
    }
    // Y si alguien las introduce a mano, el validador lo señala.
    const { detalle } = await juegoGenerado(e, id, { plantilla: 'asociacion' });
    const juego = structuredClone(detalle.contenido) as Juego;
    const emparejar = desafiosDe(juego).find((d) => d.mecanica === 'emparejar') as Extract<Desafio, { mecanica: 'emparejar' }>;
    emparejar.datos.pares[1]!.izquierda = emparejar.datos.pares[0]!.izquierda;
    const r = await json(e.app, 'PUT', `/api/scan/juegos/${detalle.id}`, { contenido: juego });
    assert.ok(r.cuerpo.problemas.some((p: any) => /fichas idénticas/.test(p.mensaje)));
  });

  test('el juego de otro docente no se ve, no se edita y no se publica', async () => {
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'memoria' });
    const [otro] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra docente') returning id");
    await e.ctx.bd.query('update winay_scan.juegos set docente_id = $2 where id = $1', [detalle.id, otro!.id]);
    for (const r of [
      await json(e.app, 'GET', `/api/scan/juegos/${detalle.id}`),
      await json(e.app, 'PUT', `/api/scan/juegos/${detalle.id}`, { contenido: detalle.contenido }),
      await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/aprobar`, { aula_ids: [] }),
      await json(e.app, 'GET', `/api/scan/juegos/${detalle.id}/resultados`),
    ]) assert.equal(r.estado, 404);
    assert.ok(!(await json(e.app, 'GET', '/api/scan/juegos')).cuerpo.juegos.some((j: any) => j.id === detalle.id));
  });
});

describe('lo que entrega un generador no se da por bueno', () => {
  test('desafíos inválidos se descartan y las dudas de la revisión bloquean la aprobación', async () => {
    const reglas = generadorPorReglas();
    const descuidado: Generador = {
      nombre: 'claude',
      async generar(encargo) {
        const juego = await reglas.generar(encargo);
        const base = juego.niveles[0]!.desafios[0]!;
        juego.niveles[0]!.desafios.push(
          { ...base, fuente_bloques: ['p9-b9'] },                                      // cita un bloque que no existe
          { ...base, fuente_bloques: ['p2-b4'] },                                      // se apoya en lo ilegible
          { ...base, concepto_ids: ['c99'] },                                          // concepto inventado
          { ...(base as any), datos: { ...(base as any).datos, script: '<script>' } }, // campo fuera del esquema
          { ...base, mecanica: 'entrada_numerica', integracion: 'puerta', datos: { formato: 'entero', respuesta: { valor: 7 }, expresion: '3*8/4' } } as any, // clave que no coincide con su cálculo
          { ...base, mecanica: 'simulacion', datos: { modelo: 'ciclo_agua', parametros: [{ clave: 'temperatura', etiqueta: 'Temperatura', inicial: 0, controlable: true }], meta: { condiciones: [{ variable: 'evaporacion', operador: 'igual', valor: 10 }] } } } as any, // modelo sin programar
          { ...base, mecanica: 'simulacion', datos: { modelo: 'caida_libre', parametros: [{ clave: 'masa', etiqueta: 'Masa', inicial: 1, controlable: true }], meta: { condiciones: [{ variable: 'tiempo', operador: 'igual', valor: 2 }] } } } as any, // parámetro que el modelo no tiene
        );
        return juego;
      },
      async revisar(desafios) {
        return [{ desafio_id: desafios[0]!.id, veredicto: 'dudoso', nota: 'La segunda pareja admite dos respuestas.' }];
      },
    };
    const e = await levantar({ generador: descuidado });
    const materialId = await materialConfirmado(e);
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', numero_niveles: 1, desafios_por_nivel: 6 });
    assert.equal(detalle.estado, 'en_revision');
    assert.equal(detalle.simulado, false);
    const desafios = desafiosDe(detalle.contenido);
    assert.ok(desafios.every((d) => d.fuente_bloques.every((b) => b !== 'p9-b9' && b !== 'p2-b4') && !d.concepto_ids.includes('c99')));
    assert.ok(!JSON.stringify(detalle.contenido).includes('script') && !JSON.stringify(detalle.contenido).includes('ciclo_agua') && !JSON.stringify(detalle.contenido).includes('caida_libre'));
    assert.ok(desafios.every((d) => d.mecanica !== 'entrada_numerica' || calcular((d.datos as any).expresion) === (d.datos as any).respuesta.valor));

    assert.equal(detalle.observaciones_pendientes, 1);
    assert.deepEqual(detalle.problemas, [{ desafio_id: desafios[0]!.id, mensaje: 'La segunda pareja admite dos respuestas.' }]);
    await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/probado`);
    const { aulas } = (await json(e.app, 'GET', '/api/scan/aulas')).cuerpo;
    const rechazo = await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/aprobar`, { aula_ids: [aulas[0].id] });
    assert.equal(rechazo.estado, 422);
    assert.match(rechazo.cuerpo.error.detalles.join(' '), /dos respuestas/);
    await assert.rejects(e.ctx.bd.query("update winay_scan.juegos set estado = 'publicado' where id = $1", [detalle.id]), /juego_aprobado_por_su_docente/);

    // El docente lo revisa y lo da por bueno: ya se puede publicar.
    const revisado = structuredClone(detalle.contenido) as Juego;
    revisado.niveles[0]!.desafios[0]!.validacion = { estado: 'corregido_por_docente' };
    const guardado = await json(e.app, 'PUT', `/api/scan/juegos/${detalle.id}`, { contenido: revisado });
    assert.deepEqual([guardado.cuerpo.problemas, guardado.cuerpo.observaciones_pendientes], [[], 0]);
    assert.equal((await publicar(e, detalle.id)).cuerpo.estado, 'publicado');
    await e.cerrar();
  });

  test('si la generación falla, el juego lo dice con un mensaje para el docente y se puede reintentar', async () => {
    const reglas = generadorPorReglas();
    let fallar = true;
    const inestable: Generador = {
      nombre: 'claude',
      async generar(encargo) {
        if (fallar) throw new Error('ECONNRESET detalle-interno');
        return reglas.generar(encargo);
      },
      revisar: async () => { throw new Error('la revisión también falla'); },
    };
    const e = await levantar({ generador: inestable });
    const materialId = await materialConfirmado(e);
    const { detalle } = await juegoGenerado(e, materialId);
    assert.equal(detalle.estado, 'generacion_fallida');
    assert.ok(detalle.mensaje_estado && !JSON.stringify(detalle).includes('detalle-interno'));

    fallar = false;
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/regenerar`)).estado, 202);
    await Promise.all(e.ctx.tareas);
    const segundo = (await json(e.app, 'GET', `/api/scan/juegos/${detalle.id}`)).cuerpo;
    assert.equal(segundo.estado, 'en_revision');
    // Sin revisión automática, todo queda marcado para que el docente lo mire.
    assert.equal(segundo.observaciones_pendientes, desafiosDe(segundo.contenido).length);
    await e.cerrar();
  });

  test('sin IA configurada no se generan juegos', async () => {
    const e = await levantar({ generador: null });
    const materialId = await materialConfirmado(e);
    const r = await json(e.app, 'POST', '/api/scan/juegos', { material_id: materialId, configuracion: configuracion() });
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'ia_sin_configurar']);
    await e.cerrar();
  });
});
