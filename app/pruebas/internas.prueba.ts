import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { json, levantar, materialConPaginas, paginaDePrueba, type Entorno } from './ayudas.ts';

// Estas pruebas hacen de n8n: recorren el tramo A llamando a las rutas /internal en el mismo
// orden que el workflow WF15, usando la IA de demostración para producir las respuestas.

const SECRETO = 'secreto-de-prueba';
const conSecreto = { 'x-winay-token': SECRETO };

describe('rutas para la automatización (WF15)', () => {
  let e: Entorno;
  before(async () => { e = await levantar({ env: { WINAY_TOKEN_INTERNO: SECRETO } }); });
  after(() => e.cerrar());

  test('sin el secreto correcto no se entra', async () => {
    assert.equal((await json(e.app, 'GET', '/internal/scan/plantillas')).estado, 401);
    assert.equal((await json(e.app, 'GET', '/internal/scan/plantillas', undefined, { 'x-winay-token': 'otro-secreto-xxxxx' })).estado, 401);
    assert.equal((await json(e.app, 'GET', '/internal/scan/plantillas', undefined, conSecreto)).estado, 200);
  });

  test('los contratos de IA traen instrucciones, modelo y un esquema de salida cerrado', async () => {
    const r = await json(e.app, 'GET', '/internal/scan/ia/contratos?tramo=analisis', undefined, conSecreto);
    assert.deepEqual(Object.keys(r.cuerpo), ['extraccion_pagina', 'estructuracion', 'propuesta']);
    for (const contrato of Object.values<any>(r.cuerpo)) {
      assert.equal(contrato.modelo, 'claude-opus-5-5');
      assert.ok(contrato.instrucciones.length > 200);
      // Las salidas estructuradas exigen que todo objeto sea cerrado y con todos sus campos obligatorios.
      const revisar = (nodo: any) => {
        if (!nodo || typeof nodo !== 'object') return;
        if (nodo.type === 'object') {
          assert.equal(nodo.additionalProperties, false);
          assert.deepEqual(nodo.required, Object.keys(nodo.properties));
        }
        for (const clave of ['minimum', 'maximum', 'minLength', 'maxLength', 'minItems', 'pattern']) assert.ok(!(clave in nodo), `${clave} no se admite`);
        Object.values(nodo).forEach(revisar);
      };
      revisar(contrato.esquema_salida);
    }
    assert.equal(r.cuerpo.propuesta.esquema_salida.properties.propuestas.items.properties.plantilla.enum.length, 18);
    assert.equal((await json(e.app, 'GET', '/internal/scan/ia/contratos?tramo=generacion', undefined, conSecreto)).estado, 404);
  });

  test('el tramo A completo dirigido desde fuera', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba()], { titulo: 'Desde n8n' });
    const ia = e.ctx.analizador!;
    const int = (metodo: 'GET' | 'PATCH' | 'PUT' | 'POST', ruta: string, cuerpo?: unknown) => json(e.app, metodo, `/internal/scan${ruta}`, cuerpo, conSecreto);

    assert.equal((await int('PATCH', `/materiales/${id}/estado`, { estado: 'analizando', ejecucion_n8n: 'ej-1' })).estado, 200);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.estado, 'analizando');

    const { paginas } = (await int('GET', `/materiales/${id}/paginas`)).cuerpo;
    assert.deepEqual(paginas.map((p: any) => p.pagina), [1, 2]);
    for (const p of paginas) {
      const { bloque_ia } = (await int('GET', `/archivos/${p.archivo_id}/bloque-ia`)).cuerpo;
      assert.deepEqual([bloque_ia.type, bloque_ia.source.type, bloque_ia.source.media_type], ['image', 'base64', 'image/jpeg']);
      const imagen = Buffer.from(bloque_ia.source.data, 'base64');
      const leida = await ia.leerPagina(imagen, p.pagina);
      const guardada = await int('PUT', `/materiales/${id}/paginas/${p.archivo_id}/extraccion`, { extraccion: leida.resultado, uso: { input_tokens: 1200, output_tokens: 300 }, modelo: 'claude-opus-5-5' });
      assert.equal(guardada.estado, 200);
    }

    const legibilidad = (await int('GET', `/materiales/${id}/legibilidad`)).cuerpo;
    assert.equal(legibilidad.apto, true);
    assert.equal(legibilidad.bloques_utilizables.length, 7);
    assert.ok(legibilidad.bloques_utilizables.every((b: any) => b.texto !== null));

    const estructura = await ia.estructurar(legibilidad.bloques_utilizables, legibilidad.indicaciones_docente);
    const { plantillas } = (await int('GET', '/plantillas')).cuerpo;
    assert.equal(plantillas.length, 18);
    const propuesta = await ia.proponer(estructura.resultado, plantillas);
    assert.equal((await int('PUT', `/materiales/${id}/extraccion`, { contenido: estructura.resultado, propuesta: propuesta.resultado })).estado, 200);
    assert.equal((await json(e.app, 'POST', '/internal/notificaciones', { para: e.ctx.config ? (await json(e.app, 'GET', '/api/scan/sesion')).cuerpo.docente.id : '', tipo: 'scan.contenido_por_confirmar', material_id: id }, conSecreto)).estado, 200);

    const material = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.equal(material.estado, 'contenido_por_confirmar');
    const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
    assert.equal(x.conceptos.length, 2);
    assert.equal(x.simulada, true);
    const [uso] = await e.ctx.bd.query("select tokens_entrada, modelo_ia from winay_scan.trabajos_ia where material_id = $1 and paso = 'extraccion_pagina' limit 1", [id]);
    assert.deepEqual([uso!.tokens_entrada, uso!.modelo_ia], [1200, 'claude-opus-5-5']);
  });

  test('la automatización puede pedir fotos más claras', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    await json(e.app, 'PATCH', `/internal/scan/materiales/${id}/estado`, { estado: 'analizando' }, conSecreto);
    await json(e.app, 'PATCH', `/internal/scan/materiales/${id}/estado`, { estado: 'requiere_imagen_clara', paginas: [1] }, conSecreto);
    const material = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.deepEqual([material.estado, material.paginas_por_repetir], ['requiere_imagen_clara', [1]]);
    assert.match(material.mensaje_estado, /la página 1/);
    assert.equal((await json(e.app, 'PATCH', `/internal/scan/materiales/${id}/estado`, { estado: 'publicado' }, conSecreto)).estado, 400);
  });

  test('si el workflow falla, el material no se queda atascado en "analizando"', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    await json(e.app, 'PATCH', `/internal/scan/materiales/${id}/estado`, { estado: 'analizando', ejecucion_n8n: 'ej-rota' }, conSecreto);
    const r = await json(e.app, 'POST', '/internal/scan/incidencias', { ejecucion_n8n: 'ej-rota', nodo: 'IA: leer página (OCR y visión)', mensaje: 'timeout' }, conSecreto);
    assert.equal(r.cuerpo.materiales_marcados, 1);
    const material = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.equal(material.estado, 'error_analisis');
    assert.ok(!material.mensaje_estado.includes('timeout'));
    // Guardar una página de un material que ya no se está analizando se rechaza.
    const [archivo] = material.archivos;
    assert.equal((await json(e.app, 'PUT', `/internal/scan/materiales/${id}/paginas/${archivo.id}/extraccion`, { extraccion: { bloques: [] } }, conSecreto)).estado, 409);
  });
});
