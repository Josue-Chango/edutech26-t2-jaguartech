import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { Desafio, Juego } from '../compartido/juego.ts';
import { generadorPorReglas } from '../servidor/juegos/reglas.ts';
import type { Encargo, Generador } from '../servidor/juegos/tipos.ts';
import { json, levantar, type Entorno } from './ayudas.ts';
import { desafiosDe, juegoGenerado, materialConfirmado, publicar, respuestaCorrecta, respuestaIncorrecta } from './ayudas-juego.ts';

describe('versiones de un juego por grado', () => {
  let e: Entorno;
  let materialId: string;
  before(async () => { e = await levantar(); materialId = await materialConfirmado(e); });
  after(() => e.cerrar());

  test('una versión para otro grado es un juego aparte de la misma familia, adaptado y sin publicar', async () => {
    const { detalle: base } = await juegoGenerado(e, materialId, { plantilla: 'secuencias', numero_niveles: 1, desafios_por_nivel: 3, grado: { etapa: 'BGU', nivel: 1 } });
    await publicar(e, base.id);

    const creada = await json(e.app, 'POST', `/api/scan/juegos/${base.id}/variantes`, { grado: { etapa: 'EGB', nivel: 3 } });
    assert.equal(creada.estado, 202);
    assert.deepEqual([creada.cuerpo.estado, creada.cuerpo.familia_id, creada.cuerpo.grado], ['generando', base.familia_id, { etapa: 'EGB', nivel: 3 }]);
    await Promise.all(e.ctx.tareas);
    const variante = (await json(e.app, 'GET', `/api/scan/juegos/${creada.cuerpo.id}`)).cuerpo;
    assert.equal(variante.estado, 'en_revision', 'cada versión pasa por la revisión del docente');
    assert.deepEqual(variante.aulas_publicadas, []);
    assert.equal(variante.probado_por_docente, false);
    assert.deepEqual(variante.versiones.map((v: any) => [v.id, v.estado, v.grado.nivel]), [[base.id, 'publicado', 1]]);
    assert.deepEqual((await json(e.app, 'GET', `/api/scan/juegos/${base.id}`)).cuerpo.versiones.map((v: any) => v.id), [variante.id]);

    const juego = variante.contenido as Juego;
    assert.deepEqual([juego.variante.grado, juego.variante.edad_min, juego.variante.nivel_lectura], [{ etapa: 'EGB', nivel: 3 }, 7, 'inicial']);
    assert.equal(juego.configuracion.accesibilidad?.lectura_en_voz_alta, true, 'a los más pequeños se les lee la instrucción');
    assert.equal((base.contenido as Juego).configuracion.accesibilidad?.lectura_en_voz_alta, false);
    // Mismo contenido, menos piezas por desafío para los pequeños.
    const piezas = (j: Juego) => Math.max(...desafiosDe(j).map((d) => (d.mecanica === 'ordenar' ? d.datos.elementos.length : d.mecanica === 'construir' ? d.datos.soluciones[0]!.length : 0)));
    assert.ok(piezas(juego) <= 3 && piezas(base.contenido) > 3, `${piezas(juego)} frente a ${piezas(base.contenido)}`);
    assert.deepEqual(e.ctx.validarEsquemaJuego(juego), []);
  });

  test('no se repite un grado, se valida el grado y un juego ajeno no se versiona', async () => {
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'memoria' });
    const mismo = await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/variantes`, { grado: { etapa: 'EGB', nivel: 5 } });
    assert.deepEqual([mismo.estado, mismo.cuerpo.error.codigo], [409, 'estado_no_permite']);
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/variantes`, { grado: { etapa: 'BGU', nivel: 9 } })).estado, 400);
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/variantes`, {})).estado, 400);
    const [otro] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra') returning id");
    await e.ctx.bd.query('update winay_scan.juegos set docente_id = $2 where id = $1', [detalle.id, otro!.id]);
    assert.equal((await json(e.app, 'POST', `/api/scan/juegos/${detalle.id}/variantes`, { grado: { etapa: 'EGB', nivel: 6 } })).estado, 404);
  });
});

describe('aprendizaje adaptativo', () => {
  let e: Entorno;
  let materialId: string;
  let juegoId: string;
  let publicacionId: string;
  let estudiantes: { id: string; nombre: string }[];
  const encargos: Encargo[] = [];

  before(async () => {
    const reglas = generadorPorReglas();
    const espia: Generador = { ...reglas, nombre: 'reglas', async generar(encargo) { encargos.push(encargo); return reglas.generar(encargo); } };
    e = await levantar({ generador: espia });
    materialId = await materialConfirmado(e);
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'escape_room', numero_niveles: 2, desafios_por_nivel: 3 });
    juegoId = detalle.id;
    await publicar(e, juegoId);
    estudiantes = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo.estudiantes;
    publicacionId = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiantes[0]!.id}/juegos`)).cuerpo.juegos[0].publicacion_id;
  });
  after(() => e.cerrar());

  const empezar = (estudianteId: string, refuerzo = false) => json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: publicacionId, estudiante_id: estudianteId, ...(refuerzo ? { refuerzo: true } : {}) });
  const intentar = (partidaId: string, d: Desafio, respuesta: unknown) => json(e.app, 'POST', `/api/aula/partidas/${partidaId}/intentos`, { desafio_id: d.id, respuesta, pistas_usadas: 0, tiempo_ms: 3000 });
  const terminar = async (partidaId: string, completo = true) => (await json(e.app, 'POST', `/api/aula/partidas/${partidaId}/terminar`, { completo })).cuerpo;
  const suJuego = async (estudianteId: string) => (await json(e.app, 'GET', `/api/aula/estudiantes/${estudianteId}/juegos`)).cuerpo.juegos[0];

  /** Juega acertando solo los desafíos donde aparece el concepto indicado. */
  async function jugarDominando(estudianteId: string, concepto: string, veces: number) {
    for (let i = 0; i < veces; i++) {
      const { partida_id, juego } = (await empezar(estudianteId)).cuerpo;
      for (const d of desafiosDe(juego as Juego)) await intentar(partida_id, d, d.concepto_ids.includes(concepto) ? respuestaCorrecta(d) : respuestaIncorrecta(d));
      await terminar(partida_id);
    }
  }

  test('quien no ha jugado no tiene repaso', async () => {
    assert.equal((await suJuego(estudiantes[0]!.id)).refuerzo, null);
    const r = await empezar(estudiantes[0]!.id, true);
    assert.deepEqual([r.estado, r.cuerpo.error.codigo], [409, 'estado_no_permite']);
  });

  test('el repaso trae solo los desafíos de lo que aún no domina, ya aprobados por el docente', async () => {
    const estudiante = estudiantes[0]!;
    const completo = (await json(e.app, 'GET', `/api/scan/juegos/${juegoId}`)).cuerpo.contenido as Juego;
    const conceptos = [...new Set(desafiosDe(completo).flatMap((d) => d.concepto_ids))];
    assert.ok(conceptos.length >= 2, 'el juego de prueba trabaja al menos dos conceptos');
    const dominado = conceptos[0]!;
    await jugarDominando(estudiante.id, dominado, 3);

    const progreso = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/progreso`)).cuerpo.conceptos;
    assert.equal(progreso.find((c: any) => c.concepto_id === dominado).estado, 'dominado');
    const pendientes = progreso.filter((c: any) => c.estado !== 'dominado').map((c: any) => c.concepto_id);
    assert.ok(pendientes.length >= 1);

    const tarjeta = await suJuego(estudiante.id);
    const esperados = desafiosDe(completo).filter((d) => d.concepto_ids.some((c) => pendientes.includes(c)));
    assert.equal(tarjeta.refuerzo.desafios, esperados.length);
    assert.ok(tarjeta.refuerzo.conceptos.length >= 1 && tarjeta.refuerzo.conceptos.every((n: string) => typeof n === 'string'));
    assert.ok(esperados.length < desafiosDe(completo).length, 'el repaso es más corto que el juego');

    const repaso = (await empezar(estudiante.id, true)).cuerpo;
    assert.equal(repaso.refuerzo, true);
    const enRepaso = desafiosDe(repaso.juego as Juego);
    assert.deepEqual(enRepaso.map((d) => d.id).sort(), esperados.map((d) => d.id).sort());
    assert.ok((repaso.juego as Juego).niveles.every((n) => n.desafios.length > 0), 'sin niveles vacíos');
    // Cada desafío del repaso es idéntico al que el docente aprobó.
    for (const d of enRepaso) assert.deepEqual(d, desafiosDe(completo).find((x) => x.id === d.id));

    // Un desafío que no es del repaso no se puede puntuar en esta partida.
    const fuera = desafiosDe(completo).find((d) => !enRepaso.some((x) => x.id === d.id))!;
    assert.equal((await intentar(repaso.partida_id, fuera, respuestaCorrecta(fuera))).estado, 404);

    const antes = (await json(e.app, 'GET', `/api/aula/estudiantes/${estudiante.id}/progreso`)).cuerpo.estudiante.xp;
    for (const d of enRepaso) assert.equal((await intentar(repaso.partida_id, d, respuestaCorrecta(d))).cuerpo.correcto, true);
    const resultado = await terminar(repaso.partida_id);
    assert.deepEqual([resultado.aciertos, resultado.desafios, resultado.precision_pct], [enRepaso.length, enRepaso.length, 100], 'se puntúa sobre los desafíos del repaso');
    assert.equal(resultado.xp_ganado >= 50, true, 'un repaso bien hecho vale la mitad del juego (más el bono si con él domina todo)');
    assert.equal(resultado.xp_total, antes + resultado.xp_ganado);
    // El repaso no cuenta como mejor resultado del juego completo.
    assert.ok((await suJuego(estudiante.id)).mejor.precision_pct < 100);
  });

  test('cuando ya domina todo, el repaso desaparece', async () => {
    const estudiante = estudiantes[1]!;
    for (let i = 0; i < 3; i++) {
      const { partida_id, juego } = (await empezar(estudiante.id)).cuerpo;
      for (const d of desafiosDe(juego as Juego)) await intentar(partida_id, d, respuestaCorrecta(d));
      await terminar(partida_id);
    }
    assert.equal((await suJuego(estudiante.id)).refuerzo, null);
    assert.equal((await empezar(estudiante.id, true)).estado, 409);
  });

  test('el docente ve cómo va cada estudiante', async () => {
    await jugarDominando(estudiantes[2]!.id, 'ninguno', 3);
    const { aulas } = (await json(e.app, 'GET', `/api/scan/juegos/${juegoId}/resultados`)).cuerpo;
    const filas = new Map(aulas[0].estudiantes.map((x: any) => [x.nombre, x]));
    assert.deepEqual([...filas.keys()].sort(), ['Amaru', 'Killa', 'Sisa']);
    const [a, b, c] = estudiantes.map((x) => filas.get(x.nombre) as any);
    assert.ok(a.partidas >= 4 && a.conceptos_dominados >= 1);
    assert.deepEqual([b.mejor_precision, b.conceptos_con_dificultad], [100, []]);
    assert.ok(b.conceptos_dominados >= 2);
    assert.deepEqual([c.mejor_precision, c.conceptos_dominados], [0, 0]);
    assert.ok(c.conceptos_con_dificultad.length >= 2 && c.conceptos_con_dificultad.every((n: string) => /fracciones/i.test(n)));
  });

  test('el siguiente juego del docente dedica más desafíos a lo que más cuesta al grupo', async () => {
    encargos.length = 0;
    const { detalle } = await juegoGenerado(e, materialId, { plantilla: 'rompecabezas', numero_niveles: 1, desafios_por_nivel: 4 });
    const encargo = encargos.at(-1)!;
    assert.ok(encargo.conceptos_con_dificultad.length >= 1, 'el generador recibe los conceptos con dificultad');
    assert.ok(encargo.conceptos_con_dificultad.every((c) => /^c\d+$/.test(c)));
    // Sisa falló todo con las respuestas típicas: sus confusiones también llegan al generador.
    assert.ok(Array.isArray(encargo.dificultades_del_grupo));
    const primero = desafiosDe(detalle.contenido)[0]!;
    assert.ok(primero.concepto_ids.some((c) => encargo.conceptos_con_dificultad.includes(c)), 'el primer desafío trabaja un concepto que cuesta');
  });
});
