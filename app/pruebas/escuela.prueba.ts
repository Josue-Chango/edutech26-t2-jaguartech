import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import sharp from 'sharp';
import { MATERIAS, NOMBRE_MATERIA } from '../compartido/api.ts';
import { json, levantar, paginaDePrueba, subir, type Entorno } from './ayudas.ts';

describe('materias', () => {
  test('hay 17 materias, todas con nombre, y la base las acepta', async () => {
    assert.equal(MATERIAS.length, 17);
    assert.ok(MATERIAS.every((m) => NOMBRE_MATERIA[m]));
    const e = await levantar();
    for (const materia of ['biologia', 'historia', 'filosofia', 'educacion_ciudadania', 'emprendimiento', 'educacion_artistica', 'educacion_fisica', 'informatica', 'kichwa']) {
      const r = await json(e.app, 'POST', '/api/scan/materiales', { titulo: `Cuaderno de ${materia}`, materia });
      assert.deepEqual([r.estado, r.cuerpo.materia], [201, materia]);
    }
    assert.equal((await json(e.app, 'GET', '/api/scan/materiales?materia=kichwa')).cuerpo.materiales.length, 1);
    await e.cerrar();
  });
});

describe('perfil del docente y cursos', () => {
  let e: Entorno;
  before(async () => { e = await levantar(); });
  after(() => e.cerrar());

  test('el perfil se edita y guarda una foto sin metadatos', async () => {
    let p = (await json(e.app, 'GET', '/api/scan/perfil')).cuerpo;
    assert.deepEqual([p.nombre, p.institucion, p.materias, p.foto_url, p.aulas, p.estudiantes], ['Docente de demostración', null, [], null, 1, 3]);

    p = (await json(e.app, 'PUT', '/api/scan/perfil', { nombre: ' Valentina Andi ', institucion: 'Unidad Educativa de prueba', cargo: 'Docente de 5.º', materias: ['matematicas', 'kichwa', 'matematicas'], presentacion: 'Me gusta enseñar con juegos.' })).cuerpo;
    assert.deepEqual([p.nombre, p.institucion, p.cargo, p.materias, p.presentacion], ['Valentina Andi', 'Unidad Educativa de prueba', 'Docente de 5.º', ['matematicas', 'kichwa'], 'Me gusta enseñar con juegos.']);
    assert.equal((await json(e.app, 'PUT', '/api/scan/perfil', { materias: ['astrologia'] })).estado, 400);
    assert.equal((await json(e.app, 'PUT', '/api/scan/perfil', { nombre: '   ' })).estado, 400);
    assert.equal((await json(e.app, 'GET', '/api/scan/resumen')).cuerpo.docente.nombre, 'Valentina Andi');

    const conDatos = await sharp(await paginaDePrueba({ ancho: 900, alto: 900 })).withExif({ IFD0: { Artist: 'DatoPrivado' } }).jpeg().toBuffer();
    const conFoto = await subir(e.app, 'PUT', '/api/scan/perfil/foto', [conDatos]);
    assert.equal(conFoto.estado, 200);
    const foto = await e.app.inject({ url: conFoto.cuerpo.foto_url });
    assert.equal(foto.statusCode, 200);
    assert.equal((await sharp(foto.rawPayload).metadata()).width, 512);
    assert.ok(!foto.rawPayload.includes('DatoPrivado'));
    assert.equal((await subir(e.app, 'PUT', '/api/scan/perfil/foto', [Buffer.from('no soy una imagen')])).estado, 415);
    assert.equal((await json(e.app, 'DELETE', '/api/scan/perfil/foto')).cuerpo.foto_url, null);
    assert.equal((await e.app.inject({ url: '/api/scan/perfil/foto' })).statusCode, 404);
  });

  test('cursos: crear, añadir estudiantes con PIN de un solo vistazo, renovar y sacar', async () => {
    const curso = await json(e.app, 'POST', '/api/scan/cursos', { nombre: '6.º B', grado: { etapa: 'EGB', nivel: 6 } });
    assert.equal(curso.estado, 201);
    assert.match(curso.cuerpo.codigo, /^[A-Z2-9]{6}$/);
    assert.equal((await json(e.app, 'POST', '/api/scan/cursos', { nombre: '', grado: { etapa: 'EGB', nivel: 6 } })).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/scan/cursos', { nombre: 'X', grado: { etapa: 'BGU', nivel: 8 } })).estado, 400);

    const nuevo = await json(e.app, 'POST', `/api/scan/cursos/${curso.cuerpo.id}/estudiantes`, { nombre: 'Nayra' });
    assert.equal(nuevo.estado, 201);
    assert.match(nuevo.cuerpo.pin, /^\d{4}$/);
    // El PIN no queda legible en ninguna parte: ni en la base ni en ninguna respuesta posterior.
    const [cuenta] = await e.ctx.bd.query('select clave_hash from winay_core.cuentas where usuario_id = $1', [nuevo.cuerpo.estudiante.id]);
    assert.ok(cuenta!.clave_hash.startsWith('scrypt$') && !cuenta!.clave_hash.includes(nuevo.cuerpo.pin));
    const lista = (await json(e.app, 'GET', '/api/scan/cursos')).cuerpo.aulas;
    assert.ok(!JSON.stringify(lista).includes(`"${nuevo.cuerpo.pin}"`));
    assert.deepEqual(lista.find((a: any) => a.id === curso.cuerpo.id).estudiantes, [{ id: nuevo.cuerpo.estudiante.id, nombre: 'Nayra', tiene_pin: true }]);

    const renovado = await json(e.app, 'POST', `/api/scan/estudiantes/${nuevo.cuerpo.estudiante.id}/pin`);
    assert.match(renovado.cuerpo.pin, /^\d{4}$/);
    const [despues] = await e.ctx.bd.query('select clave_hash from winay_core.cuentas where usuario_id = $1', [nuevo.cuerpo.estudiante.id]);
    assert.notEqual(despues!.clave_hash, cuenta!.clave_hash);

    assert.equal((await json(e.app, 'PATCH', `/api/scan/cursos/${curso.cuerpo.id}`, { nombre: '6.º B (tarde)' })).cuerpo.nombre, '6.º B (tarde)');
    assert.equal((await json(e.app, 'DELETE', `/api/scan/cursos/${curso.cuerpo.id}/estudiantes/${nuevo.cuerpo.estudiante.id}`)).estado, 204);
    assert.equal((await json(e.app, 'POST', `/api/scan/estudiantes/${nuevo.cuerpo.estudiante.id}/pin`)).estado, 404, 'ya no es de sus cursos');

    // El curso de otro docente no se toca.
    const [otro] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('docente', 'Otra') returning id");
    const [ajena] = await e.ctx.bd.query("insert into winay_core.aulas (docente_id, nombre, grado_etapa, grado_nivel, codigo) values ($1, 'Ajena', 'EGB', 2, 'AJENA2') returning id", [otro!.id]);
    assert.equal((await json(e.app, 'POST', `/api/scan/cursos/${ajena!.id}/estudiantes`, { nombre: 'Intruso' })).estado, 404);
    assert.equal((await json(e.app, 'PATCH', `/api/scan/cursos/${ajena!.id}`, { nombre: 'Mío' })).estado, 404);
  });
});

describe('tareas y seguimiento', () => {
  let e: Entorno;
  let aula: string;
  let amaru: string;
  let sisa: string;
  let tareaId: string;
  const del = (id: string, resto: string) => `/api/aula/estudiantes/${id}${resto}`;

  before(async () => {
    e = await levantar();
    aula = (await json(e.app, 'GET', '/api/scan/cursos')).cuerpo.aulas[0].id;
    const { estudiantes } = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo;
    amaru = estudiantes.find((x: any) => x.nombre === 'Amaru').id;
    sisa = estudiantes.find((x: any) => x.nombre === 'Sisa').id;
  });
  after(() => e.cerrar());

  test('el docente crea una tarea y sus estudiantes la ven pendiente', async () => {
    assert.equal((await json(e.app, 'POST', '/api/scan/tareas', { aula_id: aula, titulo: '', instrucciones: 'x', materia: 'matematicas', entrega_hasta: null })).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/scan/tareas', { aula_id: aula, titulo: 'T', instrucciones: 'x', materia: 'magia', entrega_hasta: null })).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/scan/tareas', { aula_id: amaru, titulo: 'T', instrucciones: 'x', materia: 'matematicas', entrega_hasta: null })).estado, 400);
    const manana = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const r = await json(e.app, 'POST', '/api/scan/tareas', { aula_id: aula, titulo: 'Fracciones en la cocina', instrucciones: 'Busca tres fracciones en una receta y dibújalas.', materia: 'matematicas', entrega_hasta: manana });
    assert.equal(r.estado, 201);
    tareaId = r.cuerpo.id;
    assert.deepEqual([r.cuerpo.estudiantes, r.cuerpo.entregadas, r.cuerpo.por_revisar, r.cuerpo.pendientes.length], [3, 0, 0, 3]);

    const suyas = (await json(e.app, 'GET', del(amaru, '/tareas'))).cuerpo.tareas;
    assert.deepEqual([suyas.length, suyas[0].titulo, suyas[0].estado, suyas[0].mi_entrega, suyas[0].docente], [1, 'Fracciones en la cocina', 'pendiente', null, 'Docente de demostración']);
  });

  test('el estudiante entrega con texto y fotos; se limpian los metadatos y se puede reemplazar', async () => {
    const url = del(amaru, `/tareas/${tareaId}/entrega`);
    assert.equal((await subir(e.app, 'PUT', url, [], { texto: '   ' })).estado, 400, 'una entrega vacía no vale');
    assert.equal((await subir(e.app, 'PUT', url, [Buffer.from('<script>alert(1)</script>')], { texto: 'hola' })).estado, 415);
    const foto = await sharp(await paginaDePrueba({ ancho: 900, alto: 1200 })).withExif({ IFD0: { Artist: 'NombreDelNino' } }).jpeg().toBuffer();
    assert.equal((await subir(e.app, 'PUT', url, Array(6).fill(foto), { texto: 'muchas' })).estado, 400);

    const r = await subir(e.app, 'PUT', url, [foto, foto], { texto: 'Encontré 1/2 taza, 3/4 de litro y 1/4 de cucharada.' });
    assert.equal(r.estado, 200);
    assert.deepEqual([r.cuerpo.estado, r.cuerpo.mi_entrega.archivos.length, r.cuerpo.mi_entrega.a_tiempo, r.cuerpo.mi_entrega.nota], ['entregada', 2, true, null]);
    const imagen = await e.app.inject({ url: r.cuerpo.mi_entrega.archivos[0].url });
    assert.equal(imagen.statusCode, 200);
    assert.ok(!imagen.rawPayload.includes('NombreDelNino'));
    // Otro estudiante no puede ver esa foto ni entregar en su nombre.
    const idArchivo = r.cuerpo.mi_entrega.archivos[0].id;
    assert.equal((await e.app.inject({ url: del(sisa, `/entregas/archivos/${idArchivo}`) })).statusCode, 404);

    const otra = await subir(e.app, 'PUT', url, [], { texto: 'Versión corregida.' });
    assert.deepEqual([otra.cuerpo.mi_entrega.texto, otra.cuerpo.mi_entrega.archivos.length], ['Versión corregida.', 0]);
    assert.equal((await e.app.inject({ url: imagen.raw.req.url! })).statusCode, 404, 'las fotos de la entrega anterior se borran');
    const [n] = await e.ctx.bd.query('select count(*)::int as n from winay_scan.tarea_entregas where tarea_id = $1', [tareaId]);
    assert.equal(n!.n, 1, 'volver a entregar no duplica');
  });

  test('el docente revisa: nota y comentario, o devuelve para corregir', async () => {
    let t = (await json(e.app, 'GET', `/api/scan/tareas/${tareaId}`)).cuerpo;
    assert.deepEqual([t.entregadas, t.por_revisar, t.pendientes.map((p: any) => p.nombre)], [1, 1, ['Killa', 'Sisa']]);
    const entrega = t.entregas[0];
    assert.equal(entrega.estudiante.nombre, 'Amaru');

    assert.equal((await json(e.app, 'PATCH', `/api/scan/entregas/${entrega.id}`, { estado: 'revisada', nota: 11 })).estado, 400);
    assert.equal((await json(e.app, 'PATCH', `/api/scan/entregas/${entrega.id}`, { estado: 'aprobadísima' })).estado, 400);
    const devuelta = await json(e.app, 'PATCH', `/api/scan/entregas/${entrega.id}`, { estado: 'devuelta', comentario: 'Falta el dibujo.', nota: 9 });
    assert.deepEqual([devuelta.cuerpo.estado, devuelta.cuerpo.nota], ['devuelta', null], 'una tarea devuelta no lleva nota');
    let suya = (await json(e.app, 'GET', del(amaru, '/tareas'))).cuerpo.tareas[0];
    assert.deepEqual([suya.estado, suya.mi_entrega.comentario_docente], ['devuelta', 'Falta el dibujo.']);

    await subir(e.app, 'PUT', del(amaru, `/tareas/${tareaId}/entrega`), [await paginaDePrueba({ ancho: 800, alto: 1000 })], { texto: 'Ahora con dibujo.' });
    const revisada = await json(e.app, 'PATCH', `/api/scan/entregas/${entrega.id}`, { estado: 'revisada', comentario: 'Muy bien.', nota: 9.26 });
    assert.deepEqual([revisada.cuerpo.estado, revisada.cuerpo.nota], ['revisada', 9.3]);
    suya = (await json(e.app, 'GET', del(amaru, '/tareas'))).cuerpo.tareas[0];
    assert.deepEqual([suya.estado, suya.mi_entrega.nota], ['revisada', 9.3]);
    const cerrada = await subir(e.app, 'PUT', del(amaru, `/tareas/${tareaId}/entrega`), [], { texto: 'Otra vez' });
    assert.deepEqual([cerrada.estado, cerrada.cuerpo.error.codigo], [409, 'estado_no_permite']);
    t = (await json(e.app, 'GET', '/api/scan/tareas')).cuerpo.tareas[0];
    assert.deepEqual([t.entregadas, t.por_revisar], [1, 0]);
  });

  test('una tarea vencida se ve atrasada y lo entregado tarde queda marcado', async () => {
    const ayer = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const vencida = (await json(e.app, 'POST', '/api/scan/tareas', { aula_id: aula, titulo: 'Lectura', instrucciones: '', materia: 'lengua_literatura', entrega_hasta: ayer })).cuerpo;
    const suya = (await json(e.app, 'GET', del(sisa, '/tareas'))).cuerpo.tareas.find((x: any) => x.id === vencida.id);
    assert.equal(suya.estado, 'atrasada');
    const tarde = await subir(e.app, 'PUT', del(sisa, `/tareas/${vencida.id}/entrega`), [], { texto: 'Perdón por la demora.' });
    assert.deepEqual([tarde.cuerpo.estado, tarde.cuerpo.mi_entrega.a_tiempo], ['entregada', false]);
    assert.equal((await json(e.app, 'DELETE', `/api/scan/tareas/${vencida.id}`)).estado, 204);
    assert.ok(!(await json(e.app, 'GET', del(sisa, '/tareas'))).cuerpo.tareas.some((x: any) => x.id === vencida.id));
  });

  test('seguimiento: lista con alertas y ficha de cada estudiante', async () => {
    const { estudiantes } = (await json(e.app, 'GET', '/api/scan/estudiantes')).cuerpo;
    assert.deepEqual(estudiantes.map((x: any) => x.nombre), ['Amaru', 'Killa', 'Sisa']);
    const [a, k] = estudiantes;
    assert.deepEqual([a.tareas_pendientes, a.alerta, a.nivel, a.partidas, a.precision_media], [0, 'ninguna', 1, 0, null], 'Amaru entregó hoy: está activo');
    assert.deepEqual([k.tareas_pendientes, k.alerta, k.ultima_actividad], [1, 'inactivo', null]);

    const ficha = (await json(e.app, 'GET', `/api/scan/estudiantes/${amaru}/seguimiento`)).cuerpo;
    assert.equal(ficha.estudiante.nombre, 'Amaru');
    assert.equal(ficha.actividad.length, 14);
    assert.deepEqual(ficha.tareas.map((t: any) => [t.titulo, t.estado, t.nota]), [['Fracciones en la cocina', 'revisada', 9.3]]);
    assert.deepEqual([ficha.notas, ficha.ayuda], [[], []]);
    assert.equal((await json(e.app, 'GET', '/api/scan/estudiantes/00000000-0000-4000-8000-00000000ffff/seguimiento')).estado, 404);
  });

  test('notas: el psicólogo solo lee las que el docente comparte, y las suyas no las ve nadie más', async () => {
    const privada = await json(e.app, 'POST', `/api/scan/estudiantes/${amaru}/notas`, { texto: 'Nota solo para mí: hablar con la familia.', compartir_con_psicologo: false });
    const compartida = await json(e.app, 'POST', `/api/scan/estudiantes/${amaru}/notas`, { texto: 'Lo noto más callado esta semana.', compartir_con_psicologo: true });
    assert.deepEqual([privada.estado, compartida.estado, compartida.cuerpo.compartida_con_psicologo, compartida.cuerpo.propia], [201, 201, true, true]);
    assert.equal((await json(e.app, 'POST', `/api/scan/estudiantes/${amaru}/notas`, { texto: '  ' })).estado, 400);
    await json(e.app, 'POST', `/api/aula/estudiantes/${amaru}/ayuda`, { motivo: 'me_siento_mal', mensaje: 'No quiero que mi profe lo sepa.', pronto: false });
    await json(e.app, 'POST', `/api/scan/estudiantes/${amaru}/derivar`, { motivo: 'me_cuesta_estudiar' });

    const delPsicologo = await json(e.app, 'POST', `/api/bienestar/estudiantes/${amaru}/notas`, { texto: 'Primera entrevista: nota clínica reservada.', compartir_con_psicologo: true });
    assert.deepEqual([delPsicologo.estado, delPsicologo.cuerpo.compartida_con_psicologo, delPsicologo.cuerpo.autor.rol], [201, false, 'psicologo']);

    // Lo que ve el psicólogo: su nota, la compartida por el docente y todos los avisos.
    const paraPsicologo = (await json(e.app, 'GET', `/api/bienestar/estudiantes/${amaru}/seguimiento`)).cuerpo;
    assert.deepEqual(paraPsicologo.notas.map((n: any) => n.texto).sort(), ['Lo noto más callado esta semana.', 'Primera entrevista: nota clínica reservada.']);
    assert.deepEqual(paraPsicologo.ayuda.map((x: any) => x.origen).sort(), ['docente', 'estudiante']);
    assert.equal(paraPsicologo.tareas.length, 1, 'también ve lo académico');
    assert.equal((await json(e.app, 'GET', '/api/bienestar/estudiantes')).cuerpo.estudiantes.length, 3);

    // Lo que ve el docente: sus dos notas y solo su derivación; nada del psicólogo ni del aviso del estudiante.
    const paraDocente = (await json(e.app, 'GET', `/api/scan/estudiantes/${amaru}/seguimiento`)).cuerpo;
    assert.deepEqual(paraDocente.notas.map((n: any) => n.texto).sort(), ['Lo noto más callado esta semana.', 'Nota solo para mí: hablar con la familia.']);
    assert.deepEqual(paraDocente.ayuda.map((x: any) => [x.origen, x.motivo]), [['docente', 'me_cuesta_estudiar']]);
    const todoLoDelDocente = JSON.stringify([paraDocente, (await json(e.app, 'GET', '/api/scan/estudiantes')).cuerpo, (await json(e.app, 'GET', '/api/scan/derivaciones')).cuerpo]);
    assert.ok(!todoLoDelDocente.includes('clínica') && !todoLoDelDocente.includes('mi profe'));
    // Y el estudiante no ve ninguna nota.
    const deAmaru = JSON.stringify([(await json(e.app, 'GET', del(amaru, '/inicio'))).cuerpo, (await json(e.app, 'GET', del(amaru, '/ayuda'))).cuerpo, (await json(e.app, 'GET', del(amaru, '/tareas'))).cuerpo]);
    assert.ok(!deAmaru.includes('callado') && !deAmaru.includes('clínica') && !deAmaru.includes('familia'));

    // Cada quien borra solo lo suyo.
    assert.equal((await json(e.app, 'DELETE', `/api/scan/notas/${delPsicologo.cuerpo.id}`)).estado, 404);
    assert.equal((await json(e.app, 'DELETE', `/api/bienestar/notas/${privada.cuerpo.id}`)).estado, 404);
    assert.equal((await json(e.app, 'DELETE', `/api/scan/notas/${privada.cuerpo.id}`)).estado, 204);
  });
});
