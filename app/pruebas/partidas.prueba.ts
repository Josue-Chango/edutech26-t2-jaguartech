import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { Desafio, Juego } from '../compartido/juego.ts';
import { json, levantar, type Entorno } from './ayudas.ts';
import { desafiosDe, juegoGenerado, materialConfirmado, publicar, respuestaCorrecta, respuestaIncorrecta } from './ayudas-juego.ts';

describe('jugar: partidas, aprendizaje y recompensas', () => {
  let e: Entorno;
  let juegoId: string;
  let publicacionId: string;
  let estudiantes: { id: string; nombre: string }[];

  before(async () => {
    e = await levantar();
    const materialId = await materialConfirmado(e);
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', numero_niveles: 2, desafios_por_nivel: 3 });
    juegoId = detalle.id;
    assert.equal((await publicar(e, juegoId)).cuerpo.estado, 'publicado');
    estudiantes = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo.estudiantes;
    publicacionId = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiantes[0]!.id}/juegos`)).cuerpo.juegos[0].publicacion_id;
  });
  after(() => e.cerrar());

  const empezar = async (estudianteId: string) => (await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: publicacionId, estudiante_id: estudianteId })).cuerpo as { partida_id: string; juego: Juego };
  const intentar = (partidaId: string, d: Desafio, respuesta: unknown, pistas = 0) =>
    json(e.app, 'POST', `/api/aula/partidas/${partidaId}/intentos`, { desafio_id: d.id, respuesta, pistas_usadas: pistas, tiempo_ms: 4000 });
  const terminar = (partidaId: string, completo = true) => json(e.app, 'POST', `/api/aula/partidas/${partidaId}/terminar`, { completo });

  test('hay tres estudiantes de demostración y ven el juego publicado en su aula', async () => {
    assert.deepEqual(estudiantes.map((x) => x.nombre), ['Amaru', 'Killa', 'Sisa']);
    const { juegos } = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiantes[0]!.id}/juegos`)).cuerpo;
    assert.equal(juegos.length, 1);
    assert.deepEqual([juegos[0].juego_id, juegos[0].nombre_plantilla, juegos[0].mejor, juegos[0].recomendado], [juegoId, 'Escape room', null, false]);
  });

  test('solo juega quien es del aula, y solo juegos publicados', async () => {
    const [ajeno] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('estudiante', 'De otra aula') returning id");
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: publicacionId, estudiante_id: ajeno!.id })).estado, 404);
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: juegoId, estudiante_id: estudiantes[0]!.id })).estado, 404);
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: 'x', estudiante_id: 'y' })).estado, 404);
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', {})).estado, 400);
  });

  test('el servidor decide si una respuesta es correcta y cuenta los intentos', async () => {
    const { partida_id, juego } = await empezar(estudiantes[0]!.id);
    const [d1, d2] = desafiosDe(juego);

    const fallo = await intentar(partida_id, d1!, respuestaIncorrecta(d1!));
    assert.deepEqual([fallo.cuerpo.correcto, fallo.cuerpo.intento, fallo.cuerpo.intentos_restantes], [false, 1, 2]);
    // Decir "acerté" desde el navegador no sirve de nada.
    const trampa = await json(e.app, 'POST', `/api/aula/partidas/${partida_id}/intentos`, { desafio_id: d1!.id, respuesta: respuestaIncorrecta(d1!), correcto: true, pistas_usadas: 0, tiempo_ms: 1 });
    assert.equal(trampa.cuerpo.correcto, false);
    const acierto = await intentar(partida_id, d1!, respuestaCorrecta(d1!));
    assert.deepEqual([acierto.cuerpo.correcto, acierto.cuerpo.intento, acierto.cuerpo.intentos_restantes], [true, 3, 0]);
    assert.equal((await intentar(partida_id, d1!, respuestaCorrecta(d1!))).estado, 409, 'un desafío resuelto no se vuelve a puntuar');

    for (let i = 0; i < 3; i++) assert.equal((await intentar(partida_id, d2!, respuestaIncorrecta(d2!))).estado, 200);
    const agotado = await intentar(partida_id, d2!, respuestaCorrecta(d2!));
    assert.deepEqual([agotado.estado, agotado.cuerpo.error.codigo], [409, 'estado_no_permite']);
    assert.equal((await json(e.app, 'POST', `/api/aula/partidas/${partida_id}/intentos`, { desafio_id: 'd999', respuesta: {} })).estado, 404);
    await terminar(partida_id, false);
  });

  test('una partida perfecta: resultado, recompensas y repetición', async () => {
    const estudiante = estudiantes[1]!;
    const { partida_id, juego } = await empezar(estudiante.id);
    for (const d of desafiosDe(juego)) assert.equal((await intentar(partida_id, d, respuestaCorrecta(d))).cuerpo.correcto, true);
    const r = (await terminar(partida_id)).cuerpo;
    assert.deepEqual([r.completo, r.aciertos, r.desafios, r.precision_pct], [true, 6, 6, 100]);
    assert.equal(r.puntaje, 1000);
    assert.deepEqual([r.xp_ganado, r.monedas_ganadas, r.xp_total, r.monedas_total], [100, 40, 100, 40]);
    assert.ok(r.conceptos.length >= 1 && r.conceptos.every((c: any) => c.estado === 'en_progreso' && c.dominio > 0 && c.nombre));
    assert.deepEqual(r.recomendaciones, []);

    // Terminar otra vez (por un corte de red) devuelve lo mismo y no paga dos veces.
    const repetido = (await terminar(partida_id)).cuerpo;
    assert.deepEqual([repetido.xp_ganado, repetido.xp_total], [100, 100]);
    assert.equal((await intentar(partida_id, desafiosDe(juego)[0]!, {})).cuerpo.error.codigo, 'partida_terminada');

    // Jugarlo de nuevo da una cuarta parte (25): se premia aprender, no repetir.
    // En esta segunda partida perfecta los conceptos pasan a dominados y llega, una sola vez, el bono de 50.
    const segunda = await empezar(estudiante.id);
    for (const d of desafiosDe(segunda.juego)) await intentar(segunda.partida_id, d, respuestaCorrecta(d));
    const r2 = (await terminar(segunda.partida_id)).cuerpo;
    assert.deepEqual([r2.monedas_ganadas, r2.xp_ganado, r2.xp_total], [10, 25 + 50, 175]);
    assert.ok(r2.conceptos.every((c: any) => c.estado === 'dominado'));

    const { juegos } = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/juegos`)).cuerpo;
    assert.deepEqual(juegos[0].mejor, { precision_pct: 100, completo: true });
    const progreso = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/progreso`)).cuerpo;
    assert.deepEqual([progreso.estudiante.xp, progreso.partidas_jugadas], [175, 2]);
  });

  test('seguir jugando mantiene el dominio y el bono no se repite', async () => {
    const estudiante = estudiantes[1]!;
    let ultimo: any;
    for (let i = 0; i < 2; i++) {
      const { partida_id, juego } = await empezar(estudiante.id);
      for (const d of desafiosDe(juego)) await intentar(partida_id, d, respuestaCorrecta(d));
      ultimo = (await terminar(partida_id)).cuerpo;
    }
    assert.ok(ultimo.conceptos.every((c: any) => c.estado === 'dominado' && c.dominio >= 0.85), JSON.stringify(ultimo.conceptos));
    const [bono] = await e.ctx.bd.query("select count(*)::int as n, coalesce(sum(xp), 0)::int as xp from winay_scan.recompensas where estudiante_id = $1 and motivo = 'dominio_de_conceptos'", [estudiante.id]);
    assert.deepEqual([bono!.n, bono!.xp], [1, 50], 'el bono por dominar los conceptos se da una sola vez');
  });

  test('quien falla recibe ánimo, queda marcado para refuerzo y el docente ve en qué se confunden', async () => {
    const estudiante = estudiantes[2]!;
    let r: any;
    for (let partida = 0; partida < 3; partida++) {
      const { partida_id, juego } = await empezar(estudiante.id);
      for (const d of desafiosDe(juego)) {
        // En las operaciones con fracciones comete el error típico: sumar también los denominadores.
        const tipica = d.errores_comunes?.[0]?.respuesta;
        await intentar(partida_id, d, tipica ? { texto: tipica } : respuestaIncorrecta(d), 1);
      }
      r = (await terminar(partida_id, false)).cuerpo;
    }
    assert.deepEqual([r.completo, r.aciertos, r.precision_pct, r.xp_ganado, r.xp_total], [false, 0, 0, 0, 0]);
    assert.ok(r.conceptos.every((c: any) => c.estado === 'con_dificultad'));
    assert.ok(r.recomendaciones.length >= 1 && r.recomendaciones.every((x: any) => x.motivo === 'reforzar_dificultad' && x.publicacion_id === publicacionId));
    assert.equal((await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/juegos`)).cuerpo.juegos[0].recomendado, true);

    const resultados = (await json(e.app, 'GET', `/api/scan/juegos/${juegoId}/resultados`)).cuerpo;
    const aula = resultados.aulas[0];
    assert.deepEqual([aula.estudiantes_que_jugaron, aula.estudiantes_total], [3, 3]);
    assert.ok(aula.precision_media >= 0 && aula.precision_media <= 100);
    assert.ok(aula.conceptos.some((c: any) => c.con_dificultad >= 1) && aula.conceptos.some((c: any) => c.dominado >= 1));
    assert.ok(aula.confusiones.some((c: any) => c.confusion === 'suma_denominadores' && c.veces >= 3), JSON.stringify(aula.confusiones));
  });

  test('las imágenes del material solo se sirven si el juego publicado las usa', async () => {
    const juego = (await json(e.app, 'GET', `/api/scan/juegos/${juegoId}`)).cuerpo;
    const archivos = [...new Set(juego.fuente.bloques.map((b: any) => b.archivo_id))] as string[];
    const usados = archivos.filter((a) => JSON.stringify(juego.contenido).includes(`material:${a}`));
    for (const archivo of archivos) {
      const r = await e.app.inject({ url: `/api/aula/recursos/${archivo}?publicacion_id=${publicacionId}` });
      assert.equal(r.statusCode, usados.includes(archivo) ? 200 : 404);
    }
    assert.equal((await e.app.inject({ url: `/api/aula/recursos/${archivos[0]}?publicacion_id=${juegoId}` })).statusCode, 404);
  });

  test('al retirar el juego deja de verse y no se puede empezar', async () => {
    assert.equal((await json(e.app, 'DELETE', `/api/scan/juegos/${juegoId}`)).estado, 204);
    assert.deepEqual((await json(e.app, 'GET', `/api/aula/estudiantes/${estudiantes[0]!.id}/juegos`)).cuerpo.juegos, []);
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: publicacionId, estudiante_id: estudiantes[0]!.id })).estado, 404);
  });
});
