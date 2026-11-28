import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { DOCENTE_DEMO } from '../servidor/bd.ts';
import { levantar, type Entorno } from './ayudas.ts';

// Las reglas que la base de datos impone por sí misma, aunque el código de la aplicación fallara.
// Se ejecutan sobre PostgreSQL real (embebido) con el mismo modelo-datos.sql de producción.

describe('reglas de la base de datos', () => {
  let e: Entorno;
  let materialId: string;
  let archivoId: string;
  let extraccionId: string;
  const q = (sql: string, params: unknown[] = []) => e.ctx.bd.query(sql, params);

  before(async () => {
    e = await levantar();
    materialId = (await q("insert into winay_scan.materiales (docente_id, titulo) values ($1, 'Reglas') returning id", [DOCENTE_DEMO]))[0]!.id;
    archivoId = (await q(
      "insert into winay_scan.material_archivos (material_id, pagina, origen, mime, clave_original, bytes, sha256) values ($1, 1, 'imagen', 'image/jpeg', 'x', 10, $2) returning id",
      [materialId, 'a'.repeat(64)],
    ))[0]!.id;
    extraccionId = (await q('insert into winay_scan.extracciones (material_id) values ($1) returning id', [materialId]))[0]!.id;
  });
  after(() => e.cerrar());

  test('el catálogo de 18 plantillas está cargado y están activas las 15 ya programadas', async () => {
    const [fila] = await q('select count(*)::int as total, count(*) filter (where activa)::int as activas from winay_scan.plantillas');
    assert.deepEqual([fila!.total, fila!.activas], [18, 15]);
  });

  test('un bloque ilegible no puede guardar texto', async () => {
    const insertar = (legible: boolean, texto: string | null, clave: string) => q(
      "insert into winay_scan.extraccion_bloques (extraccion_id, archivo_id, clave, tipo, origen, legible, confianza, texto) values ($1, $2, $3, 'texto', 'manuscrito', $4, 0.2, $5)",
      [extraccionId, archivoId, clave, legible, texto],
    );
    await assert.rejects(insertar(false, 'inventado', 'p1-b1'), /bloque_ilegible_sin_texto/);
    await insertar(false, null, 'p1-b1');
    await insertar(true, 'leído', 'p1-b2');
  });

  test('una extracción no se confirma sin docente, fecha y contenido', async () => {
    await assert.rejects(q("update winay_scan.extracciones set estado = 'confirmada' where id = $1", [extraccionId]), /extraccion_confirmada_con_firma/);
  });

  test('un juego solo nace de contenido confirmado, y no se publica sin la aprobación de su docente', async () => {
    const crearJuego = () => q(
      `insert into winay_scan.juegos (familia_id, material_id, extraccion_id, docente_id, plantilla_clave, titulo, materia, grado_etapa, grado_nivel, configuracion)
       values (gen_random_uuid(), $1, $2, $3, 'escape_room', 'Juego', 'matematicas', 'EGB', 5, '{}') returning id`,
      [materialId, extraccionId, DOCENTE_DEMO],
    );
    await assert.rejects(crearJuego(), /debe estar confirmado por el docente/);
    await q("update winay_scan.extracciones set estado = 'confirmada', confirmado_por = $2, confirmado_en = now(), contenido = '{}' where id = $1", [extraccionId, DOCENTE_DEMO]);
    const juegoId = (await crearJuego())[0]!.id;

    await assert.rejects(q("update winay_scan.juegos set estado = 'publicado' where id = $1", [juegoId]), /juego_aprobado_por_su_docente/);
    await assert.rejects(q('update winay_scan.juegos set contenido = $2 where id = $1', [juegoId, JSON.stringify({ puntuacion: { pesos: { tiempo: 0.5 } } })]), /juego_tiempo_no_domina/);

    const aulaId = (await q("insert into winay_core.aulas (docente_id, nombre, grado_etapa, grado_nivel, codigo) values ($1, '5.º A', 'EGB', 5, 'PRUEBA') returning id", [DOCENTE_DEMO]))[0]!.id;
    const publicar = (quien: string) => q('insert into winay_scan.publicaciones (juego_id, aula_id, publicado_por) values ($1, $2, $3)', [juegoId, aulaId, quien]);
    await assert.rejects(publicar(DOCENTE_DEMO), /Solo el docente que aprobó/);

    // Otro docente no puede aprobar un juego ajeno.
    const otro = (await q("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra') returning id"))[0]!.id;
    const huella = 'b'.repeat(64);
    const aprobar = (quien: string) => q(
      "update winay_scan.juegos set contenido = $2, contenido_sha256 = $3, estado = 'aprobado', aprobado_por = $4, aprobado_en = now(), aprobado_sha256 = $3 where id = $1",
      [juegoId, JSON.stringify({ puntuacion: { pesos: { tiempo: 0.05 } } }), huella, quien],
    );
    await assert.rejects(aprobar(otro), /juego_aprobado_por_su_docente/);
    await aprobar(DOCENTE_DEMO);

    // Cambiar el juego después de aprobarlo anula la aprobación: hay que devolverlo a revisión.
    await assert.rejects(q('update winay_scan.juegos set contenido_sha256 = $2 where id = $1', [juegoId, 'c'.repeat(64)]), /juego_aprobado_por_su_docente/);
    await assert.rejects(q('update winay_scan.juegos set observaciones_pendientes = 1 where id = $1', [juegoId]), /juego_aprobado_por_su_docente/);
    await assert.rejects(publicar(otro), /Solo el docente que aprobó/);
    await publicar(DOCENTE_DEMO);
  });
});
