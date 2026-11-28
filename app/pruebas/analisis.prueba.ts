import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { normalizarPagina } from '../servidor/analisis.ts';
import { leerConfig } from '../servidor/config.ts';
import { analizadorSimulado } from '../servidor/ia/simulada.ts';
import { ErrorIA, type Analizador, type BloqueLeido, type PaginaLeida } from '../servidor/ia/tipos.ts';
import { analizar, json, levantar, materialConPaginas, paginaDePrueba, paginaNegra, subir, type Entorno } from './ayudas.ts';

const bloque = (cambios: Partial<BloqueLeido>): BloqueLeido => ({
  tipo: 'texto', origen: 'manuscrito', legible: true, confianza: 0.9, texto: 'Texto', latex: null, descripcion_visual: null, elementos: [], region: null, ...cambios,
});

describe('reglas de lectura de una página', () => {
  test('lo que la IA no leyó con seguridad queda vacío, diga lo que diga la respuesta', () => {
    const leida: PaginaLeida = {
      motivo_ilegible: null,
      contiene_datos_personales: false,
      bloques: [
        bloque({ texto: 'Fracciones', confianza: 0.95 }),
        bloque({ texto: 'adivinado por la IA', confianza: 0.3 }),            // confianza baja
        bloque({ texto: 'tampoco vale', legible: false, confianza: 0.9 }),    // marcado ilegible pero con texto
        bloque({ texto: '   ', confianza: 0.9 }),                             // legible pero vacío
        bloque({ tipo: 'diagrama', texto: null, descripcion_visual: 'Tres barras', confianza: 0.7 }),
      ],
    };
    const p = normalizarPagina(3, leida);
    assert.deepEqual(p.bloques.map((b) => b.clave), ['p3-b1', 'p3-b2', 'p3-b3', 'p3-b4', 'p3-b5']);
    assert.deepEqual(p.bloques.map((b) => b.legible), [true, false, false, false, true]);
    assert.deepEqual(p.bloques.map((b) => b.texto), ['Fracciones', null, null, null, '']);
    assert.equal(p.estado, 'parcial');
    assert.equal(p.legibilidad, 0.4);
  });

  test('una respuesta deforme no rompe nada: tipos desconocidos, regiones fuera de la página, sin bloques', () => {
    const rara = { motivo_ilegible: 'porque sí', bloques: [{ tipo: 'holograma', origen: 7, legible: true, confianza: 5, texto: 'ok', region: { x: -1, y: 0.5, ancho: 9, alto: 9 } }, null] } as unknown as PaginaLeida;
    const p = normalizarPagina(1, rara);
    assert.equal(p.bloques[0]!.tipo, 'texto');
    assert.equal(p.bloques[0]!.origen, 'manuscrito');
    assert.equal(p.bloques[0]!.confianza, 1);
    assert.deepEqual(p.bloques[0]!.region, { x: 0, y: 0.5, ancho: 1, alto: 0.5 });
    assert.equal(p.bloques[1]!.legible, false);

    const vacia = normalizarPagina(1, {} as PaginaLeida);
    assert.deepEqual([vacia.estado, vacia.legibilidad, vacia.motivo_ilegible], ['ilegible', 0, 'otro']);
  });
});

describe('tramo A: del material al contenido por confirmar', () => {
  let e: Entorno;
  before(async () => { e = await levantar(); });
  after(() => e.cerrar());

  test('recorrido completo en modo de demostración', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba()], { titulo: 'Cuaderno', materia: 'matematicas' });
    const { respuesta, material } = await analizar(e, id);
    assert.equal(respuesta.estado, 202);
    assert.equal(respuesta.cuerpo.estado, 'analizando');
    assert.deepEqual(respuesta.cuerpo.progreso.paginas_total, 2);
    assert.equal(material.estado, 'contenido_por_confirmar');
    assert.equal(material.tiene_extraccion, true);
    assert.equal(material.progreso, null);

    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.equal(x.estado, 'por_confirmar');
    assert.equal(x.simulada, true, 'el modo de demostración siempre se declara');
    assert.equal(x.paginas.length, 2);
    assert.deepEqual(x.paginas[1].bloques.map((b: any) => [b.id, b.nivel]), [['p2-b1', 'seguro'], ['p2-b2', 'seguro'], ['p2-b3', 'seguro'], ['p2-b4', 'ilegible']]);
    const ilegible = x.paginas[1].bloques[3];
    assert.deepEqual([ilegible.texto, ilegible.utilizable], [null, false]);
    assert.equal(x.paginas[0].bloques[2].nivel, 'seguro');

    // Lo que indicó el docente manda sobre lo que deduzca la IA.
    assert.deepEqual(x.clasificacion.materia, { valor: 'matematicas', confianza: 1 });
    assert.ok(x.clasificacion.grado.confianza < 1);
    assert.equal(x.conceptos.length, 2);
    assert.ok(x.conceptos.every((c: any) => c.bloques_fuente.length > 0));
    assert.ok(x.objetivos_aprendizaje.every((o: any) => o.origen === 'inferido'));
    assert.ok(x.incidencias.some((i: any) => i.tipo === 'bloque_ilegible' && i.bloque_id === 'p2-b4'));
    assert.equal(x.propuesta.length, 3);
    assert.ok(x.propuesta.every((p: any) => p.disponible === true && p.nombre && p.motivo), 'las sugeridas en demostración son plantillas ya programadas');

    const [aviso] = await e.ctx.bd.query("select tipo from winay_core.notificaciones where datos->>'material_id' = $1", [id]);
    assert.equal(aviso!.tipo, 'scan.contenido_por_confirmar');
    const trabajos = await e.ctx.bd.query('select paso, estado from winay_scan.trabajos_ia where material_id = $1 order by id', [id]);
    assert.deepEqual(trabajos.map((t) => t.paso), ['extraccion_pagina', 'extraccion_pagina', 'estructuracion', 'propuesta']);
  });

  test('si las fotos no se leen, se piden de nuevo y no se genera contenido', async () => {
    const id = await materialConPaginas(e.app, [await paginaNegra(), await paginaNegra()]);
    const { material } = await analizar(e, id);
    assert.equal(material.estado, 'requiere_imagen_clara');
    assert.deepEqual(material.paginas_por_repetir, [1, 2]);
    assert.match(material.mensaje_estado, /páginas 1 y 2/);
    assert.equal(material.tiene_extraccion, false);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).estado, 404);
  });

  test('una página ilegible entre varias buenas no detiene el análisis, pero se señala', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba(), await paginaDePrueba(), await paginaNegra()]);
    const { material } = await analizar(e, id);
    assert.equal(material.estado, 'contenido_por_confirmar');
    assert.deepEqual(material.paginas_por_repetir, [4]);
    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.deepEqual([x.paginas[3].estado, x.paginas[3].motivo_ilegible], ['ilegible', 'oscura']);
    assert.ok(x.incidencias.some((i: any) => i.tipo === 'pagina_ilegible' && i.pagina === 4));
  });

  test('no se puede analizar un material sin páginas', async () => {
    const vacio = await materialConPaginas(e.app, []);
    const r = await json(e.app, 'POST', `/api/scan/materiales/${vacio}/analizar`);
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'estado_no_permite']);
  });

  test('cambiar las páginas después de analizar obliga a analizar de nuevo', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    await analizar(e, id);
    await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [await paginaDePrueba()], { origen: 'imagen' });
    const material = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.equal(material.estado, 'subido');
    assert.match(material.mensaje_estado, /Analiza el material de nuevo/);
    assert.equal(material.tiene_extraccion, false);
  });
});

describe('tramo A con otras IA', () => {
  test('sin IA configurada, analizar responde con un mensaje claro y el material no cambia', async () => {
    const e = await levantar({ analizador: null });
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    const r = await json(e.app, 'POST', `/api/scan/materiales/${id}/analizar`);
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'ia_sin_configurar']);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.estado, 'subido');
    assert.equal((await json(e.app, 'GET', '/api/scan/sesion')).cuerpo.ia, 'sin_configurar');
    await e.cerrar();
  });

  test('mientras se analiza no se puede analizar otra vez ni cambiar las páginas', async () => {
    const base = analizadorSimulado(leerConfig([], {}).rutaEjemploContenido);
    // La lectura se queda esperando hasta que la prueba la suelta: así el análisis está en curso con certeza.
    let soltar!: () => void;
    const puerta = new Promise<void>((ok) => { soltar = ok; });
    const lenta: Analizador = { ...base, async leerPagina(imagen, numero) { await puerta; return base.leerPagina(imagen, numero); } };
    const e = await levantar({ analizador: lenta });
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);

    const primera = await json(e.app, 'POST', `/api/scan/materiales/${id}/analizar`);
    assert.deepEqual([primera.estado, primera.cuerpo.estado], [202, 'analizando']);
    assert.deepEqual(primera.cuerpo.progreso, { paginas_leidas: 0, paginas_total: 1 });
    const segunda = await json(e.app, 'POST', `/api/scan/materiales/${id}/analizar`);
    assert.deepEqual([segunda.estado, segunda.cuerpo.error.codigo], [409, 'estado_no_permite']);
    assert.equal((await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [await paginaDePrueba()], { origen: 'imagen' })).estado, 409);
    const [archivo] = primera.cuerpo.archivos;
    assert.equal((await json(e.app, 'DELETE', `/api/scan/archivos/${archivo.id}`)).estado, 409);
    assert.equal((await json(e.app, 'DELETE', `/api/scan/materiales/${id}`)).estado, 409);

    soltar();
    await Promise.all(e.ctx.tareas);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.estado, 'contenido_por_confirmar');
    await e.cerrar();
  });

  test('si la IA falla, el material queda en error con un mensaje para el docente y se puede reintentar', async () => {
    const base = analizadorSimulado(leerConfig([], {}).rutaEjemploContenido);
    let fallar = true;
    const inestable: Analizador = {
      ...base,
      async leerPagina(imagen, numero) {
        if (fallar) throw new ErrorIA('La IA está recibiendo demasiadas solicitudes. Espera unos minutos y vuelve a analizar.', new Error('429 secreto-interno'));
        return base.leerPagina(imagen, numero);
      },
    };
    const e = await levantar({ analizador: inestable });
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    let { material } = await analizar(e, id);
    assert.equal(material.estado, 'error_analisis');
    assert.match(material.mensaje_estado, /demasiadas solicitudes/);
    assert.ok(!JSON.stringify(material).includes('secreto-interno'), 'el detalle técnico no sale al docente');
    const [registro] = await e.ctx.bd.query("select detalle from winay_scan.trabajos_ia where material_id = $1 and estado = 'error'", [id]);
    assert.match(registro!.detalle, /429/);

    fallar = false;
    ({ material } = await analizar(e, id));
    assert.equal(material.estado, 'contenido_por_confirmar');
    await e.cerrar();
  });

  test('lo que la IA inventa no llega al docente: fuentes inexistentes, plantillas fuera del catálogo', async () => {
    const base = analizadorSimulado(leerConfig([], {}).rutaEjemploContenido);
    const imaginativa: Analizador = {
      ...base,
      nombre: 'claude',
      async estructurar(bloques, indicaciones) {
        const r = await base.estructurar(bloques, indicaciones);
        r.resultado.conceptos.push({ clave: 'kx', nombre: 'Teorema inventado', definicion: 'No está en el cuaderno.', prerrequisitos: [], bloques_fuente: ['p9-b9'] });
        r.resultado.conceptos.push({ clave: 'ky', nombre: 'Basado en lo ilegible', definicion: null, prerrequisitos: [], bloques_fuente: ['p2-b4'] });
        r.resultado.objetivos.push({ descripcion: 'Dominar el teorema inventado', nivel_bloom: 'crear', origen: 'explicito', conceptos: ['kx'] });
        r.resultado.ejercicios.push({ enunciado: 'Ejercicio sin fuente', tipo: 'problema', conceptos: [], solucion_valor: '42', solucion_pasos: [], solucion_en_material: true, bloques_fuente: [] });
        r.resultado.ejercicios.push({ enunciado: '1/5 + 2/5 =', tipo: 'ejercicio', conceptos: [], solucion_valor: '3/5', solucion_pasos: [], solucion_en_material: false, bloques_fuente: ['p2-b3'] });
        r.resultado.clasificacion.materia = 'alquimia' as any;
        return r;
      },
      async proponer() {
        return { resultado: { propuestas: [{ plantilla: 'ruleta_de_apuestas', motivo: 'x' }, { plantilla: 'escape_room', motivo: 'Las cerraduras se abren con fracciones.' }, { plantilla: 'escape_room', motivo: 'repetida' }] }, uso: { modelo: 'falsa', tokens_entrada: 1, tokens_salida: 1, motivo_parada: 'end_turn' } };
      },
    };
    const e = await levantar({ analizador: imaginativa });
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba()]);
    await analizar(e, id);
    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;

    const nombres = x.conceptos.map((c: any) => c.nombre);
    assert.ok(!nombres.includes('Teorema inventado') && !nombres.includes('Basado en lo ilegible'));
    assert.ok(x.incidencias.some((i: any) => /Teorema inventado/.test(i.mensaje)), 'el descarte se le cuenta al docente');
    assert.ok(!x.objetivos_aprendizaje.some((o: any) => /inventado/.test(o.descripcion)));
    assert.ok(!x.ejercicios.some((ej: any) => ej.enunciado === 'Ejercicio sin fuente'));
    const calculado = x.ejercicios.find((ej: any) => ej.solucion?.valor === '3/5');
    assert.deepEqual([calculado.solucion.origen, calculado.solucion.verificada], ['calculada', false]);
    assert.equal(x.clasificacion.materia.valor, 'otra');
    assert.deepEqual(x.propuesta.map((p: any) => p.plantilla), ['escape_room']);
    assert.equal(x.simulada, false);
    await e.cerrar();
  });

  test('al analizar de nuevo solo se leen las páginas que cambiaron y se conservan las correcciones', async () => {
    const base = analizadorSimulado(leerConfig([], {}).rutaEjemploContenido);
    const leidas: number[] = [];
    const contadora: Analizador = { ...base, async leerPagina(imagen, numero) { leidas.push(numero); return base.leerPagina(imagen, numero); } };
    const e = await levantar({ analizador: contadora });
    const id = await materialConPaginas(e.app, [await paginaDePrueba({ texto: 'Uno' }), await paginaDePrueba({ texto: 'Dos' })]);
    await analizar(e, id);
    assert.deepEqual(leidas, [1, 2]);

    const x1 = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    await json(e.app, 'PATCH', `/api/scan/extracciones/${x1.id}/bloques/p2-b4`, { texto: 'Tarea: página 45' });

    // Se repite solo la foto de la página 1.
    const [primera] = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.archivos;
    await subir(e.app, 'PUT', `/api/scan/archivos/${primera.id}/contenido`, [await paginaDePrueba({ texto: 'Uno bis' })]);
    await analizar(e, id);
    assert.deepEqual(leidas, [1, 2, 1], 'la página 2 no cambió: no se vuelve a leer');

    const x2 = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.equal(x2.version, 2);
    const corregido = x2.paginas[1].bloques[3];
    assert.deepEqual([corregido.texto_docente, corregido.utilizable], ['Tarea: página 45', true]);
    await e.cerrar();
  });
});
