import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { AVATAR_INICIAL, nivelDe } from '../compartido/api-estudiante.ts';
import type { Juego } from '../compartido/juego.ts';
import { json, levantar, type Entorno } from './ayudas.ts';
import { desafiosDe, juegoGenerado, materialConfirmado, publicar, respuestaCorrecta } from './ayudas-juego.ts';

describe('nivel', () => {
  test('cada nivel pide 50 de experiencia más que el anterior', () => {
    assert.deepEqual(nivelDe(0), { numero: 1, xp_en_nivel: 0, xp_para_subir: 100, xp_total: 0 });
    assert.deepEqual(nivelDe(99).numero, 1);
    assert.deepEqual(nivelDe(100), { numero: 2, xp_en_nivel: 0, xp_para_subir: 150, xp_total: 100 });
    assert.deepEqual(nivelDe(260), { numero: 3, xp_en_nivel: 10, xp_para_subir: 200, xp_total: 260 });
    assert.equal(nivelDe(-5).numero, 1);
  });
});

describe('app del estudiante: inicio, misiones, tienda y avatar', () => {
  let e: Entorno;
  let amaru: string;
  let sisa: string;
  let publicacionId: string;
  const ruta = (id: string, resto: string) => `/api/aula/estudiantes/${id}${resto}`;

  before(async () => {
    e = await levantar();
    const materialId = await materialConfirmado(e);
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', numero_niveles: 2, desafios_por_nivel: 3, recompensas: { xp_base: 100, monedas_base: 120 } });
    await publicar(e, detalle.id);
    const { estudiantes } = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo;
    amaru = estudiantes.find((x: any) => x.nombre === 'Amaru').id;
    sisa = estudiantes.find((x: any) => x.nombre === 'Sisa').id;
    publicacionId = (await json(e.app, 'GET', ruta(amaru, '/juegos'))).cuerpo.juegos[0].publicacion_id;
  });
  after(() => e.cerrar());

  async function jugarPerfecto(estudianteId: string) {
    const { partida_id, juego } = (await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: publicacionId, estudiante_id: estudianteId })).cuerpo;
    for (const d of desafiosDe(juego as Juego)) await json(e.app, 'POST', `/api/aula/partidas/${partida_id}/intentos`, { desafio_id: d.id, respuesta: respuestaCorrecta(d), pistas_usadas: 0, tiempo_ms: 2000 });
    return (await json(e.app, 'POST', `/api/aula/partidas/${partida_id}/terminar`, { completo: true })).cuerpo;
  }

  test('quien empieza está en el nivel 1, sin monedas, con el avatar inicial y las misiones del día por hacer', async () => {
    const r = await json(e.app, 'GET', ruta(amaru, '/inicio'));
    assert.equal(r.estado, 200);
    const i = r.cuerpo;
    assert.deepEqual([i.estudiante.nombre, i.nivel.numero, i.monedas, i.progreso_pct, i.racha_dias], ['Amaru', 1, 0, null, 0]);
    assert.deepEqual(i.avatar, AVATAR_INICIAL);
    assert.equal(i.misiones.length, 4);
    assert.ok(i.misiones.every((m: any) => m.estado === 'en_curso' && m.progreso === 0 && m.monedas > 0));
    assert.deepEqual(i.materias, [{ materia: 'matematicas', juegos: 1, jugados: 0, progreso_pct: 0 }]);
    assert.equal((await json(e.app, 'GET', ruta('00000000-0000-4000-8000-00000000ffff', '/inicio'))).estado, 404);
  });

  test('jugar da experiencia, puede subir de nivel y cumple misiones que se cobran una sola vez', async () => {
    const resultado = await jugarPerfecto(amaru);
    assert.deepEqual([resultado.xp_ganado, resultado.monedas_ganadas], [100, 120]);
    assert.deepEqual(resultado.subida, { nivel_antes: 1, nivel_despues: 2 });
    assert.deepEqual([resultado.nivel.numero, resultado.nivel.xp_en_nivel], [2, 0]);

    let i = (await json(e.app, 'GET', ruta(amaru, '/inicio'))).cuerpo;
    assert.deepEqual([i.nivel.numero, i.monedas, i.racha_dias], [2, 120, 1]);
    assert.ok(i.progreso_pct > 0);
    assert.deepEqual(i.materias[0], { materia: 'matematicas', juegos: 1, jugados: 1, progreso_pct: 100 });
    const estado = (clave: string) => i.misiones.find((m: any) => m.clave === clave).estado;
    assert.deepEqual([estado('jugar_un_juego'), estado('acertar_desafios'), estado('sin_pistas'), estado('hacer_un_repaso')], ['cumplida', 'cumplida', 'cumplida', 'en_curso']);

    const sinCumplir = await json(e.app, 'POST', ruta(amaru, '/misiones/hacer_un_repaso/reclamar'));
    assert.deepEqual([sinCumplir.estado, sinCumplir.cuerpo.error.codigo], [409, 'estado_no_permite']);
    assert.equal((await json(e.app, 'POST', ruta(amaru, '/misiones/no_existe/reclamar'))).estado, 404);

    i = (await json(e.app, 'POST', ruta(amaru, '/misiones/jugar_un_juego/reclamar'))).cuerpo;
    assert.deepEqual([i.monedas, i.nivel.xp_total, estado('jugar_un_juego')], [140, 110, 'reclamada']);
    assert.equal((await json(e.app, 'POST', ruta(amaru, '/misiones/jugar_un_juego/reclamar'))).estado, 409, 'el premio de una misión se cobra una vez al día');
    assert.equal((await json(e.app, 'GET', ruta(amaru, '/inicio'))).cuerpo.monedas, 140);
  });

  test('la tienda cobra en monedas, no vende dos veces ni fía, y no vende lo que solo se gana jugando', async () => {
    let t = (await json(e.app, 'GET', ruta(amaru, '/tienda'))).cuerpo;
    assert.equal(t.monedas, 140);
    const de = (id: string) => t.articulos.find((a: any) => a.id === id);
    assert.deepEqual([de('sudadera_negra').tiene, de('sudadera_negra').puesto, de('panda').tiene], [true, true, false]);

    // Dos compras a la vez del mismo artículo: solo una pasa y se cobra una vez.
    const [uno, dos] = await Promise.all([1, 2].map(() => json(e.app, 'POST', ruta(amaru, '/tienda/comprar'), { articulo_id: 'panda' })));
    assert.deepEqual([uno!.estado, dos!.estado].sort(), [200, 409]);
    t = (await json(e.app, 'GET', ruta(amaru, '/tienda'))).cuerpo;
    assert.deepEqual([t.monedas, de('panda').tiene, de('panda').puesto], [40, true, false]);
    const repetido = await json(e.app, 'POST', ruta(amaru, '/tienda/comprar'), { articulo_id: 'panda' });
    assert.deepEqual([repetido.estado, repetido.cuerpo.error.codigo], [409, 'estado_no_permite']);
    const caro = await json(e.app, 'POST', ruta(amaru, '/tienda/comprar'), { articulo_id: 'alas_dragon' });
    assert.deepEqual([caro.estado, caro.cuerpo.error.codigo], [409, 'saldo_insuficiente']);
    assert.match(caro.cuerpo.error.mensaje, /Te faltan 760 monedas/);
    assert.equal((await json(e.app, 'POST', ruta(amaru, '/tienda/comprar'), { articulo_id: 'gafas_alquimista' })).estado, 409);
    assert.equal((await json(e.app, 'POST', ruta(amaru, '/tienda/comprar'), { articulo_id: 'yate' })).estado, 404);
    assert.equal((await json(e.app, 'GET', ruta(amaru, '/tienda'))).cuerpo.monedas, 40, 'los intentos fallidos no cobran');
    // Las monedas gastadas ya no cuentan en el saldo que ven las demás pantallas.
    assert.equal((await json(e.app, 'GET', ruta(amaru, '/progreso'))).cuerpo.estudiante.monedas, 40);
  });

  test('el avatar solo puede llevar lo que el estudiante tiene', async () => {
    const base = { ...AVATAR_INICIAL, piel: 'canela', peinado: 'trenza', color_pelo: 'negro' };
    const ok = await json(e.app, 'PUT', ruta(amaru, '/avatar'), { ...base, mascota: 'panda' });
    assert.equal(ok.estado, 200);
    assert.deepEqual((await json(e.app, 'GET', ruta(amaru, '/inicio'))).cuerpo.avatar, { ...base, mascota: 'panda' });
    assert.equal((await json(e.app, 'GET', ruta(amaru, '/tienda'))).cuerpo.articulos.find((a: any) => a.id === 'panda').puesto, true);

    for (const malo of [
      { ...base, mascota: 'dragoncito' },              // no es suya
      { ...base, ropa: 'traje_espacial' },             // no es suya
      { ...base, accesorios: ['corona'] },             // no es suyo
      { ...base, ropa: 'panda' },                      // una mascota no es ropa
      { ...base, piel: 'verde' },
      { ...base, peinado: '<script>' },
      {},
    ]) assert.equal((await json(e.app, 'PUT', ruta(amaru, '/avatar'), malo)).estado, 400, JSON.stringify(malo));
    // Lo de un estudiante no es de otro.
    assert.equal((await json(e.app, 'PUT', ruta(sisa, '/avatar'), { ...AVATAR_INICIAL, mascota: 'panda' })).estado, 400);
    assert.equal((await json(e.app, 'GET', ruta(sisa, '/tienda'))).cuerpo.monedas, 0);
  });

  test('el docente abre con el resumen de su clase', async () => {
    const r = (await json(e.app, 'GET', '/api/scan/resumen')).cuerpo;
    assert.equal(r.docente.nombre, 'Docente de demostración');
    assert.deepEqual([r.aulas.length, r.aulas[0].estudiantes, r.aulas[0].promedio, r.aulas[0].requieren_refuerzo], [1, 3, 100, []]);
    assert.deepEqual([r.materiales, r.materiales_por_revisar, r.juegos_en_revision, r.juegos_publicados], [1, 0, 0, 1]);
  });
});
