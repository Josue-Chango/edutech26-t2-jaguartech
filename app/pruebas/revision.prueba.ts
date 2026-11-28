import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { analizar, json, levantar, materialConPaginas, paginaDePrueba, type Entorno } from './ayudas.ts';

describe('revisión y confirmación del contenido', () => {
  let e: Entorno;
  before(async () => { e = await levantar(); });
  after(() => e.cerrar());

  async function materialAnalizado() {
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba()]);
    await analizar(e, id);
    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    return { id, x };
  }

  test('escribir a mano un bloque ilegible lo vuelve utilizable, y se puede deshacer', async () => {
    const { id, x } = await materialAnalizado();
    const url = `/api/scan/extracciones/${x.id}/bloques/p2-b4`;

    const corregido = await json(e.app, 'PATCH', url, { texto: '  Tarea: ejercicios de la página 45  ' });
    assert.equal(corregido.estado, 200);
    assert.deepEqual([corregido.cuerpo.texto, corregido.cuerpo.texto_docente, corregido.cuerpo.utilizable, corregido.cuerpo.nivel],
      [null, 'Tarea: ejercicios de la página 45', true, 'ilegible']);
    let actual = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.ok(!actual.incidencias.some((i: any) => i.bloque_id === 'p2-b4'), 'el aviso desaparece al escribirlo');

    assert.equal((await json(e.app, 'PATCH', url, { texto: null })).cuerpo.utilizable, false);
    actual = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.ok(actual.incidencias.some((i: any) => i.bloque_id === 'p2-b4'));

    assert.equal((await json(e.app, 'PATCH', url, { texto: '   ' })).estado, 400);
    assert.equal((await json(e.app, 'PATCH', url, {})).estado, 400);
    assert.equal((await json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}/bloques/p9-b9`, { texto: 'x' })).estado, 404);
  });

  test('también se puede corregir un bloque que sí se leyó', async () => {
    const { x } = await materialAnalizado();
    const r = await json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}/bloques/p1-b1`, { texto: 'Fracciones equivalentes (repaso)' });
    assert.deepEqual([r.cuerpo.texto, r.cuerpo.texto_docente], ['Fracciones equivalentes', 'Fracciones equivalentes (repaso)']);
  });

  test('cambiar materia, grado, conceptos y objetivos', async () => {
    const { x } = await materialAnalizado();
    const url = `/api/scan/extracciones/${x.id}`;

    const c = await json(e.app, 'PATCH', url, { clasificacion: { materia: 'matematicas', grado: { etapa: 'EGB', nivel: 6 }, unidad_sugerida: ' Números racionales ' } });
    assert.deepEqual(c.cuerpo.clasificacion, { materia: { valor: 'matematicas', confianza: 1 }, grado: { valor: { etapa: 'EGB', nivel: 6 }, confianza: 1 }, unidad_sugerida: 'Números racionales' });
    assert.equal((await json(e.app, 'PATCH', url, { clasificacion: { materia: 'matematicas', grado: { etapa: 'EGB', nivel: 11 }, unidad_sugerida: null } })).estado, 400);

    // Un concepto nuevo necesita apoyarse en algún bloque que se pueda usar.
    const sinFuente = await json(e.app, 'PATCH', url, { conceptos: [...x.conceptos, { id: '', nombre: 'Fracción propia', definicion: null, prerrequisitos: [], bloques_fuente: ['p2-b4', 'p9-b9'] }] });
    assert.equal(sinFuente.estado, 400);
    assert.match(sinFuente.cuerpo.error.detalles[0], /Fracción propia/);

    const conFuente = await json(e.app, 'PATCH', url, {
      conceptos: [...x.conceptos, { id: 'no válido', nombre: 'Fracción propia', definicion: null, prerrequisitos: ['c1', 'c99'], bloques_fuente: ['p1-b3'] }],
    });
    assert.deepEqual(conFuente.cuerpo.conceptos.map((k: any) => k.id), ['c1', 'c2', 'c3']);
    assert.deepEqual(conFuente.cuerpo.conceptos[2].prerrequisitos, ['c1']);

    const objetivos = await json(e.app, 'PATCH', url, {
      objetivos_aprendizaje: [{ id: 'obj1', descripcion: 'Comparar fracciones propias.', nivel_bloom: 'analizar', origen: 'explicito', concepto_ids: ['c3', 'c77'] }],
    });
    assert.deepEqual(objetivos.cuerpo.objetivos_aprendizaje, [{ id: 'obj1', descripcion: 'Comparar fracciones propias.', nivel_bloom: 'analizar', origen: 'explicito', concepto_ids: ['c3'] }]);
    assert.equal((await json(e.app, 'PATCH', url, { objetivos_aprendizaje: [{ id: 'obj1', descripcion: 'Sin concepto', nivel_bloom: null, origen: 'explicito', concepto_ids: [] }] })).estado, 400);

    // Quitar un concepto limpia las referencias; el objetivo huérfano se detecta al confirmar.
    const sinC3 = await json(e.app, 'PATCH', url, { conceptos: conFuente.cuerpo.conceptos.slice(0, 2) });
    assert.deepEqual(sinC3.cuerpo.objetivos_aprendizaje[0].concepto_ids, []);
    const intento = await json(e.app, 'POST', `${url}/confirmar`);
    assert.deepEqual([intento.estado, intento.cuerpo.error.codigo], [422, 'contenido_incompleto']);
    assert.match(intento.cuerpo.error.detalles.join(' '), /Comparar fracciones propias/);
  });

  test('confirmar deja el contenido validado, firmado y cerrado', async () => {
    const { id, x } = await materialAnalizado();
    await json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}/bloques/p1-b2`, { texto: 'Dos fracciones son equivalentes si valen lo mismo.' });
    const r = await json(e.app, 'POST', `/api/scan/extracciones/${x.id}/confirmar`);
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.estado, 'confirmada');
    assert.ok(r.cuerpo.confirmado_en);

    const material = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.equal(material.estado, 'contenido_confirmado');
    assert.equal(material.materia, 'matematicas', 'la clasificación confirmada pasa al material');
    assert.deepEqual(material.grado, { etapa: 'EGB', nivel: 5 });

    const [fila] = await e.ctx.bd.query('select contenido, confirmado_por from winay_scan.extracciones where id = $1', [x.id]);
    const doc = fila!.contenido;
    assert.deepEqual(e.ctx.validarContenido(doc), [], 'el documento guardado cumple contenido-extraido.schema.json');
    assert.equal(doc.revision.estado, 'confirmado');
    assert.equal(doc.revision.confirmado_por, fila!.confirmado_por);
    const ilegible = doc.paginas[1].bloques[3];
    assert.deepEqual([ilegible.legible, ilegible.texto], [false, null], 'lo ilegible sigue vacío en el documento final');
    const corregido = doc.paginas[0].bloques[1];
    assert.equal(corregido.correccion_docente.texto, 'Dos fracciones son equivalentes si valen lo mismo.');
    assert.ok(corregido.texto.startsWith('Dos fracciones son equivalentes cuando'), 'se guarda lo que leyó la IA y, aparte, la corrección');

    const conceptos = await e.ctx.bd.query('select clave, bloques_fuente from winay_scan.conceptos where extraccion_id = $1 order by clave', [x.id]);
    assert.deepEqual(conceptos.map((c) => c.clave), ['c1', 'c2']);
    assert.equal((await e.ctx.bd.query('select 1 from winay_scan.objetivos where extraccion_id = $1', [x.id])).length, 2);
    const [rastro] = await e.ctx.bd.query("select accion from winay_scan.auditoria where entidad_id = $1", [x.id]);
    assert.equal(rastro!.accion, 'confirmar_contenido');

    // Una vez confirmado, ya no se cambia.
    for (const intento of [
      json(e.app, 'POST', `/api/scan/extracciones/${x.id}/confirmar`),
      json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}`, { conceptos: [] }),
      json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}/bloques/p1-b1`, { texto: 'otro' }),
    ]) {
      const bloqueado = await intento;
      assert.deepEqual([bloqueado.estado, bloqueado.cuerpo.error.codigo], [409, 'estado_no_permite']);
    }
    // Y se sigue pudiendo consultar.
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo.estado, 'confirmada');
  });

  test('no se confirma un concepto que solo se apoya en partes ilegibles, ni un contenido sin conceptos', async () => {
    const { x } = await materialAnalizado();
    const url = `/api/scan/extracciones/${x.id}`;
    // El docente escribe a mano el bloque ilegible, apoya un concepto solo en él y luego deshace la corrección.
    await json(e.app, 'PATCH', `${url}/bloques/p2-b4`, { texto: 'Fracción mixta: entero y fracción.' });
    const conMixta = await json(e.app, 'PATCH', url, { conceptos: [...x.conceptos, { id: 'c3', nombre: 'Fracción mixta', definicion: null, prerrequisitos: [], bloques_fuente: ['p2-b4'] }] });
    assert.equal(conMixta.estado, 200);
    await json(e.app, 'PATCH', `${url}/bloques/p2-b4`, { texto: null });

    const r = await json(e.app, 'POST', `${url}/confirmar`);
    assert.equal(r.estado, 422);
    assert.match(r.cuerpo.error.detalles.join(' '), /Fracción mixta.*no se pudieron leer/);

    await json(e.app, 'PATCH', url, { conceptos: [] });
    const vacio = await json(e.app, 'POST', `${url}/confirmar`);
    assert.equal(vacio.estado, 422);
    assert.match(vacio.cuerpo.error.detalles.join(' '), /al menos un concepto/);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${x.material_id}`)).cuerpo.estado, 'contenido_por_confirmar');
  });

  test('el contenido extraído de otro docente no se puede ver ni confirmar', async () => {
    const { x } = await materialAnalizado();
    const [otro] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra docente') returning id");
    await e.ctx.bd.query('update winay_scan.materiales set docente_id = $2 where id = $1', [x.material_id, otro!.id]);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${x.material_id}/extraccion`)).estado, 404);
    assert.equal((await json(e.app, 'POST', `/api/scan/extracciones/${x.id}/confirmar`)).estado, 404);
    assert.equal((await json(e.app, 'PATCH', `/api/scan/extracciones/${x.id}/bloques/p1-b1`, { texto: 'x' })).estado, 404);
  });
});
