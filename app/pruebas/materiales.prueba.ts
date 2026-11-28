import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import sharp from 'sharp';
import { nitidez } from '../servidor/imagenes.ts';
import { json, levantar, materialConPaginas, paginaDePrueba, paginaNegra, subir, type Entorno } from './ayudas.ts';

describe('biblioteca docente y páginas', () => {
  let e: Entorno;
  before(async () => { e = await levantar(); });
  after(() => e.cerrar());

  test('la sesión dice quién es el docente, el modo de IA y los límites', async () => {
    const r = await json(e.app, 'GET', '/api/scan/sesion');
    assert.equal(r.estado, 200);
    assert.equal(r.cuerpo.ia, 'simulada');
    assert.equal(r.cuerpo.limites.max_paginas, 20);
    assert.ok(r.cuerpo.docente.nombre);
  });

  test('crear un material exige título y valida materia y grado', async () => {
    assert.equal((await json(e.app, 'POST', '/api/scan/materiales', { titulo: '   ' })).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/scan/materiales', { titulo: 'X', materia: 'astrologia' })).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/scan/materiales', { titulo: 'X', grado: { etapa: 'BGU', nivel: 7 } })).estado, 400);
    const ok = await json(e.app, 'POST', '/api/scan/materiales', { titulo: ' Fracciones ', materia: 'matematicas', grado: { etapa: 'EGB', nivel: 5 }, unidad: 'Unidad 3' });
    assert.equal(ok.estado, 201);
    assert.equal(ok.cuerpo.titulo, 'Fracciones');
    assert.equal(ok.cuerpo.estado, 'subido');
    assert.deepEqual(ok.cuerpo.grado, { etapa: 'EGB', nivel: 5 });
    assert.deepEqual(ok.cuerpo.archivos, []);
  });

  test('la biblioteca filtra por grado, materia, unidad y título', async () => {
    await json(e.app, 'POST', '/api/scan/materiales', { titulo: 'El ciclo del agua', materia: 'ciencias_naturales', grado: { etapa: 'EGB', nivel: 4 }, unidad: 'Unidad 1' });
    await json(e.app, 'POST', '/api/scan/materiales', { titulo: 'Sumas con 100%', materia: 'matematicas', grado: { etapa: 'EGB', nivel: 4 }, unidad: 'Unidad 1' });
    const todos = await json(e.app, 'GET', '/api/scan/materiales');
    assert.ok(todos.cuerpo.materiales.length >= 3);
    assert.ok(todos.cuerpo.unidades.includes('Unidad 1'));

    const ciencias = await json(e.app, 'GET', '/api/scan/materiales?materia=ciencias_naturales');
    assert.deepEqual(ciencias.cuerpo.materiales.map((m: any) => m.titulo), ['El ciclo del agua']);
    const cuarto = await json(e.app, 'GET', '/api/scan/materiales?etapa=EGB&nivel=4&unidad=Unidad%201');
    assert.equal(cuarto.cuerpo.materiales.length, 2);
    const busqueda = await json(e.app, 'GET', '/api/scan/materiales?q=AGUA');
    assert.deepEqual(busqueda.cuerpo.materiales.map((m: any) => m.titulo), ['El ciclo del agua']);
    // El signo % del texto buscado se trata como texto, no como comodín.
    assert.deepEqual((await json(e.app, 'GET', '/api/scan/materiales?q=100%25')).cuerpo.materiales.map((m: any) => m.titulo), ['Sumas con 100%']);
    assert.equal((await json(e.app, 'GET', '/api/scan/materiales?q=%25')).cuerpo.materiales.length, 1);
  });

  test('subir páginas JPG y PNG: se numeran, se guardan en JPEG y se pueden ver', async () => {
    const id = await materialConPaginas(e.app, []);
    const r = await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [await paginaDePrueba(), await paginaDePrueba({ formato: 'png' })], { origen: 'camara' });
    assert.equal(r.estado, 201);
    assert.deepEqual(r.cuerpo.archivos.map((a: any) => a.pagina), [1, 2]);
    assert.equal(r.cuerpo.archivos[0].origen, 'camara');
    assert.deepEqual(r.cuerpo.archivos[0].avisos, []);

    const imagen = await e.app.inject({ url: r.cuerpo.archivos[1].url_procesada });
    assert.equal(imagen.statusCode, 200);
    assert.equal(imagen.headers['content-type'], 'image/jpeg');
    assert.match(String(imagen.headers['cache-control']), /private/);
    assert.equal((await sharp(imagen.rawPayload).metadata()).format, 'jpeg');

    const reducida = await e.app.inject({ url: r.cuerpo.archivos[0].url_procesada + '&ancho=240' });
    assert.equal((await sharp(reducida.rawPayload).metadata()).width, 240);

    const material = await json(e.app, 'GET', `/api/scan/materiales/${id}`);
    assert.equal(material.cuerpo.paginas, 2);
    assert.ok(material.cuerpo.miniatura_url.includes(r.cuerpo.archivos[0].id));
  });

  test('lo que no es una imagen JPG o PNG se rechaza y no deja nada guardado', async () => {
    const id = await materialConPaginas(e.app, []);
    const texto = await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [await paginaDePrueba(), Buffer.from('<script>alert(1)</script>')], { origen: 'imagen' });
    assert.equal(texto.estado, 415);
    assert.equal(texto.cuerpo.error.codigo, 'archivo_no_admitido');
    const webp = await sharp(await paginaDePrueba()).webp().toBuffer();
    assert.equal((await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [webp], { origen: 'imagen' })).estado, 415);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.paginas, 0);
    // Sin indicar el origen tampoco se acepta.
    assert.equal((await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, [await paginaDePrueba()])).estado, 400);
  });

  test('los metadatos de la foto (ubicación, cámara) no se conservan', async () => {
    const conDatos = await sharp(await paginaDePrueba())
      .withExif({ IFD0: { Make: 'TelefonoDelDocente', Artist: 'Nombre Apellido' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '1/1 2/1 3/1' } })
      .jpeg()
      .toBuffer();
    assert.ok((await sharp(conDatos).metadata()).exif, 'la imagen de prueba debe traer metadatos');
    const id = await materialConPaginas(e.app, [conDatos]);
    const { archivos } = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    for (const url of [archivos[0].url_original, archivos[0].url_procesada]) {
      const guardada = (await e.app.inject({ url })).rawPayload;
      assert.equal((await sharp(guardada).metadata()).exif, undefined);
      assert.ok(!guardada.includes('TelefonoDelDocente'));
    }
  });

  test('una foto tomada de lado se endereza según la orientación de la cámara', async () => {
    const apaisada = await sharp(await paginaDePrueba({ ancho: 1600, alto: 1200 })).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const id = await materialConPaginas(e.app, [apaisada]);
    const [archivo] = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.archivos;
    assert.deepEqual([archivo.ancho_px, archivo.alto_px], [1200, 1600]);
  });

  test('avisos de calidad: oscura, poca resolución y borrosa', async () => {
    const nitida = await paginaDePrueba();
    const borrosa = await sharp(nitida).blur(6).jpeg().toBuffer();
    assert.ok((await nitidez(nitida)) > 3 * (await nitidez(borrosa)), 'la medida de nitidez debe separar con margen una página nítida de una borrosa');
    const pocoTexto = await paginaDePrueba({ lineas: 1, renglones: false });
    const enBlanco = await paginaDePrueba({ lineas: 0, renglones: false });
    const id = await materialConPaginas(e.app, [await paginaNegra(), await paginaDePrueba({ ancho: 500, alto: 650 }), borrosa, nitida, pocoTexto, enBlanco]);
    const avisos = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.archivos.map((a: any) => a.avisos);
    assert.deepEqual(avisos[0], ['oscura']);
    assert.deepEqual(avisos[1], ['baja_resolucion']);
    assert.deepEqual(avisos[2], ['borrosa']);
    assert.deepEqual(avisos[3], []);
    assert.deepEqual(avisos[4], [], 'una página con poco texto pero enfocada no es borrosa');
    assert.deepEqual(avisos[5], [], 'una página en blanco no es borrosa');
  });

  test('ajustes: girar cambia las proporciones, recortar reduce y la huella cambia', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba()]);
    const [archivo] = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.archivos;

    const girada = await json(e.app, 'PATCH', `/api/scan/archivos/${archivo.id}/ajustes`, { rotacion: 90, recorte: null, mejora: false });
    assert.equal(girada.estado, 200);
    assert.notEqual(girada.cuerpo.url_procesada, archivo.url_procesada);
    let meta = await sharp((await e.app.inject({ url: girada.cuerpo.url_procesada })).rawPayload).metadata();
    assert.deepEqual([meta.width, meta.height], [1600, 1200]);

    const recortada = await json(e.app, 'PATCH', `/api/scan/archivos/${archivo.id}/ajustes`, { rotacion: 90, recorte: { x: 0.25, y: 0.5, ancho: 0.5, alto: 0.5 }, mejora: true });
    meta = await sharp((await e.app.inject({ url: recortada.cuerpo.url_procesada })).rawPayload).metadata();
    assert.deepEqual([meta.width, meta.height], [800, 600]);
    assert.deepEqual(recortada.cuerpo.ajustes, { rotacion: 90, recorte: { x: 0.25, y: 0.5, ancho: 0.5, alto: 0.5 }, mejora: true });
    // La imagen original no se toca: se puede volver atrás.
    meta = await sharp((await e.app.inject({ url: recortada.cuerpo.url_original })).rawPayload).metadata();
    assert.deepEqual([meta.width, meta.height], [1200, 1600]);

    for (const malo of [{ rotacion: 45, recorte: null, mejora: false }, { rotacion: 0, recorte: { x: 0, y: 0, ancho: 0.01, alto: 0.5 }, mejora: false }, { rotacion: 0, recorte: null }, null]) {
      assert.equal((await json(e.app, 'PATCH', `/api/scan/archivos/${archivo.id}/ajustes`, malo)).estado, 400);
    }
  });

  test('reordenar, repetir la foto de una página y eliminar', async () => {
    const id = await materialConPaginas(e.app, [await paginaDePrueba({ texto: 'Uno' }), await paginaDePrueba({ texto: 'Dos' }), await paginaDePrueba({ texto: 'Tres' })]);
    const [a, b, c] = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.archivos;

    const reordenado = await json(e.app, 'PUT', `/api/scan/materiales/${id}/orden`, { archivo_ids: [c.id, a.id, b.id] });
    assert.deepEqual(reordenado.cuerpo.archivos.map((x: any) => [x.id, x.pagina]), [[c.id, 1], [a.id, 2], [b.id, 3]]);
    assert.equal((await json(e.app, 'PUT', `/api/scan/materiales/${id}/orden`, { archivo_ids: [a.id, b.id] })).estado, 400);
    assert.equal((await json(e.app, 'PUT', `/api/scan/materiales/${id}/orden`, { archivo_ids: [a.id, a.id, b.id] })).estado, 400);

    const repetida = await subir(e.app, 'PUT', `/api/scan/archivos/${a.id}/contenido`, [await paginaDePrueba({ ancho: 900, alto: 1200 })]);
    assert.equal(repetida.estado, 200);
    assert.deepEqual([repetida.cuerpo.pagina, repetida.cuerpo.ancho_px], [2, 900]);
    assert.notEqual(repetida.cuerpo.url_original, a.url_original);

    assert.equal((await json(e.app, 'DELETE', `/api/scan/archivos/${c.id}`)).estado, 204);
    const final = (await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo;
    assert.deepEqual(final.archivos.map((x: any) => [x.id, x.pagina]), [[a.id, 1], [b.id, 2]]);
    assert.equal((await e.app.inject({ url: c.url_procesada })).statusCode, 404);
  });

  test('un material admite como máximo 20 páginas', async () => {
    const pagina = await paginaDePrueba({ ancho: 800, alto: 1000 });
    const id = await materialConPaginas(e.app, Array(12).fill(pagina));
    const r = await subir(e.app, 'POST', `/api/scan/materiales/${id}/archivos`, Array(9).fill(pagina), { origen: 'pdf' });
    assert.equal(r.estado, 409);
    assert.equal(r.cuerpo.error.codigo, 'demasiadas_paginas');
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).cuerpo.paginas, 12);
  });

  test('archivar saca el material de la biblioteca', async () => {
    const id = await materialConPaginas(e.app, [], { titulo: 'Para archivar' });
    assert.equal((await json(e.app, 'DELETE', `/api/scan/materiales/${id}`)).estado, 204);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${id}`)).estado, 404);
    assert.ok(!(await json(e.app, 'GET', '/api/scan/materiales')).cuerpo.materiales.some((m: any) => m.id === id));
  });

  test('un docente no ve ni toca los materiales de otro', async () => {
    const [otro] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra docente') returning id");
    const [ajeno] = await e.ctx.bd.query("insert into winay_scan.materiales (docente_id, titulo) values ($1, 'Material ajeno') returning id", [otro!.id]);
    assert.equal((await json(e.app, 'GET', `/api/scan/materiales/${ajeno!.id}`)).estado, 404);
    assert.equal((await json(e.app, 'PATCH', `/api/scan/materiales/${ajeno!.id}`, { titulo: 'Mío' })).estado, 404);
    assert.equal((await json(e.app, 'POST', `/api/scan/materiales/${ajeno!.id}/analizar`)).estado, 404);
    assert.equal((await subir(e.app, 'POST', `/api/scan/materiales/${ajeno!.id}/archivos`, [await paginaDePrueba()], { origen: 'imagen' })).estado, 404);
    assert.ok(!(await json(e.app, 'GET', '/api/scan/materiales')).cuerpo.materiales.some((m: any) => m.id === ajeno!.id));
  });

  test('identificadores mal formados y rutas inexistentes responden 404 con el formato de error', async () => {
    const r = await json(e.app, 'GET', "/api/scan/materiales/1' or '1'='1");
    assert.equal(r.estado, 404);
    assert.equal(r.cuerpo.error.codigo, 'no_encontrado');
    assert.equal((await json(e.app, 'GET', '/api/scan/no-existe')).cuerpo.error.codigo, 'no_encontrado');
    // Sin secreto configurado, las rutas internas no existen.
    assert.equal((await json(e.app, 'GET', '/internal/scan/plantillas')).estado, 404);
  });
});
