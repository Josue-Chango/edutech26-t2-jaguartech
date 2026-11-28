import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { json, levantar, type Entorno } from './ayudas.ts';

describe('pedir ayuda al psicólogo del colegio', () => {
  let e: Entorno;
  let amaru: string;
  let sisa: string;
  const ayuda = (id: string) => `/api/aula/estudiantes/${id}/ayuda`;
  const SECRETO = 'En mi casa hay gritos y no quiero volver.';

  before(async () => {
    e = await levantar();
    const { estudiantes } = (await json(e.app, 'GET', '/api/aula/estudiantes')).cuerpo;
    amaru = estudiantes.find((x: any) => x.nombre === 'Amaru').id;
    sisa = estudiantes.find((x: any) => x.nombre === 'Sisa').id;
  });
  after(() => e.cerrar());

  test('la pantalla de ayuda dice quién atiende y siempre trae el número de emergencias', async () => {
    const r = (await json(e.app, 'GET', ayuda(amaru))).cuerpo;
    assert.match(r.psicologo.nombre, /Psicóloga/);
    assert.deepEqual(r.emergencias, [{ nombre: 'Emergencias (ECU 911)', telefono: '911' }]);
    assert.deepEqual([r.solicitudes, r.puede_pedir], [[], true]);
    assert.equal((await json(e.app, 'GET', ayuda('00000000-0000-4000-8000-00000000ffff'))).estado, 404);
  });

  test('el estudiante envía un aviso; ve su estado, pero no lo que escribió ni notas', async () => {
    assert.equal((await json(e.app, 'POST', ayuda(amaru), { motivo: 'cualquier cosa', pronto: false })).estado, 400);
    assert.equal((await json(e.app, 'POST', ayuda(amaru), { motivo: 'otro', mensaje: 'x'.repeat(1001), pronto: false })).estado, 400);

    const r = await json(e.app, 'POST', ayuda(amaru), { motivo: 'problemas_en_casa', mensaje: SECRETO, pronto: true });
    assert.equal(r.estado, 201);
    assert.equal(r.cuerpo.puede_pedir, false);
    assert.deepEqual(Object.keys(r.cuerpo.solicitudes[0]).sort(), ['creada_en', 'estado', 'id', 'motivo']);
    assert.deepEqual([r.cuerpo.solicitudes[0].motivo, r.cuerpo.solicitudes[0].estado], ['problemas_en_casa', 'nueva']);

    // No se acumulan avisos: mientras haya uno abierto, no se envía otro.
    const otro = await json(e.app, 'POST', ayuda(amaru), { motivo: 'quiero_hablar', pronto: false });
    assert.deepEqual([otro.estado, otro.cuerpo.error.codigo], [409, 'estado_no_permite']);
    assert.match(otro.cuerpo.error.mensaje, /adulto de confianza/);
  });

  test('lo que escribió el estudiante no aparece en ninguna ruta del docente ni de otros estudiantes', async () => {
    const rutas = [
      '/api/scan/resumen', '/api/scan/derivaciones', '/api/scan/materiales', '/api/scan/juegos', '/api/aula/estudiantes',
      ayuda(sisa), ayuda(amaru), `/api/aula/estudiantes/${amaru}/inicio`, `/api/aula/estudiantes/${amaru}/progreso`, `/api/aula/estudiantes/${amaru}/logros`,
    ];
    for (const ruta of rutas) {
      const r = await json(e.app, 'GET', ruta);
      assert.equal(r.estado, 200, ruta);
      assert.ok(!JSON.stringify(r.cuerpo).includes('gritos'), `${ruta} no debe contener el mensaje`);
    }
    assert.deepEqual((await json(e.app, 'GET', ayuda(sisa))).cuerpo.solicitudes, [], 'cada estudiante ve solo lo suyo');
  });

  test('el psicólogo ve el aviso completo, lo atiende y anota; el estudiante solo ve que lo están atendiendo', async () => {
    let b = (await json(e.app, 'GET', '/api/bienestar/solicitudes')).cuerpo;
    assert.equal(b.nuevas, 1);
    const s = b.solicitudes[0];
    assert.deepEqual([s.estudiante.nombre, s.estudiante.aula, s.origen, s.motivo, s.mensaje, s.pronto, s.estado, s.nota_privada],
      ['Amaru', '5.º A (demostración)', 'estudiante', 'problemas_en_casa', SECRETO, true, 'nueva', null]);

    const nota = 'Cita el jueves. Avisar a trabajo social.';
    const r = await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${s.id}`, { estado: 'en_seguimiento', nota_privada: nota });
    assert.deepEqual([r.estado, r.cuerpo.estado, r.cuerpo.nota_privada], [200, 'en_seguimiento', nota]);
    assert.equal((await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${s.id}`, { estado: 'resuelto_magicamente' })).estado, 400);
    // Cambiar solo el estado no borra la nota.
    assert.equal((await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${s.id}`, { estado: 'vista' })).cuerpo.nota_privada, nota);
    await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${s.id}`, { estado: 'en_seguimiento' });

    const suya = (await json(e.app, 'GET', ayuda(amaru))).cuerpo;
    assert.equal(suya.solicitudes[0].estado, 'en_seguimiento');
    assert.ok(!JSON.stringify(suya).includes('trabajo social'));
    assert.equal(suya.puede_pedir, false);

    // Al cerrarla, puede volver a pedir ayuda cuando lo necesite.
    await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${s.id}`, { estado: 'cerrada' });
    assert.equal((await json(e.app, 'GET', ayuda(amaru))).cuerpo.puede_pedir, true);
    b = (await json(e.app, 'GET', '/api/bienestar/solicitudes')).cuerpo;
    assert.equal(b.nuevas, 0);
  });

  test('el docente puede derivar a un estudiante de su aula y después ve solo el estado', async () => {
    const r = await json(e.app, 'POST', `/api/scan/estudiantes/${sisa}/derivar`, { motivo: 'me_cuesta_estudiar', mensaje: 'Lleva dos semanas sin participar.' });
    assert.equal(r.estado, 201);
    assert.deepEqual(Object.keys(r.cuerpo).sort(), ['creada_en', 'estado', 'estudiante', 'id', 'motivo']);
    assert.equal(r.cuerpo.estudiante.nombre, 'Sisa');

    const [ajeno] = await e.ctx.bd.query("insert into winay_core.usuarios (rol, nombre) values ('estudiante', 'De otro colegio') returning id");
    assert.equal((await json(e.app, 'POST', `/api/scan/estudiantes/${ajeno!.id}/derivar`, { motivo: 'otro' })).estado, 404);
    assert.equal((await json(e.app, 'POST', `/api/scan/estudiantes/${sisa}/derivar`, {})).estado, 400);

    const b = (await json(e.app, 'GET', '/api/bienestar/solicitudes')).cuerpo;
    const derivada = b.solicitudes.find((x: any) => x.origen === 'docente');
    assert.deepEqual([derivada.derivada_por, derivada.estudiante.nombre, derivada.mensaje], ['Docente de demostración', 'Sisa', 'Lleva dos semanas sin participar.']);
    await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${derivada.id}`, { estado: 'vista', nota_privada: 'Hablar con la familia.' });

    const { derivaciones } = (await json(e.app, 'GET', '/api/scan/derivaciones')).cuerpo;
    assert.deepEqual(derivaciones.map((d: any) => [d.estudiante.nombre, d.estado]), [['Sisa', 'vista']]);
    assert.ok(!JSON.stringify(derivaciones).includes('familia'), 'las notas del psicólogo no llegan al docente');
    // La derivación del docente no se le muestra a la estudiante, y no le impide pedir ayuda por su cuenta.
    const deSisa = (await json(e.app, 'GET', ayuda(sisa))).cuerpo;
    assert.deepEqual([deSisa.solicitudes, deSisa.puede_pedir], [[], true]);
  });

  test('logros: todos por conseguir al empezar', async () => {
    const { logros } = (await json(e.app, 'GET', `/api/aula/estudiantes/${sisa}/logros`)).cuerpo;
    assert.equal(logros.length, 8);
    assert.ok(logros.every((l: any) => l.conseguido === false && l.titulo && l.descripcion));
  });
});
