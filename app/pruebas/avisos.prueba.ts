import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { AULA_DEMO, DOCENTE_DEMO } from '../servidor/bd.ts';
import { huellaDeClave } from '../servidor/cuentas.ts';
import { json, levantar, type Entorno } from './ayudas.ts';

// Avisos y recordatorios. Estas pruebas hacen de n8n (WF16): reciben el evento del servidor, piden qué
// hay que repartir y lo guardan por las rutas /internal, igual que hace el workflow.

const PSICOLOGA = '00000000-0000-4000-8000-0000000000d1';
const SECRETO = 'secreto-interno-de-prueba';
const SECRETO_N8N = 'secreto-hacia-n8n-de-prueba';
const conSecreto = { 'x-winay-token': SECRETO };

describe('avisos y recordatorios (lo que reparte n8n)', () => {
  let e: Entorno;
  let n8n: Server;
  const recibidos: { ruta: string; token: string | undefined; cuerpo: any }[] = [];
  const galletas: Record<string, string> = {};
  let amaru: string;
  let sisa: string;

  const como = (quien: string) => ({ cookie: galletas[quien]! });
  const pendientes = async (consulta: string) => (await json(e.app, 'GET', `/internal/avisos/pendientes?${consulta}`, undefined, conSecreto)).cuerpo.avisos as any[];
  const repartir = async (avisos: any[]) => {
    const creadas = [];
    for (const a of avisos) creadas.push((await json(e.app, 'POST', '/internal/notificaciones', a, conSecreto)).cuerpo.creada);
    return creadas;
  };
  const campana = async (quien: string) => (await json(e.app, 'GET', '/api/avisos', undefined, como(quien))).cuerpo;

  before(async () => {
    n8n = createServer((peticion, respuesta) => {
      let texto = '';
      peticion.on('data', (t) => { texto += t; });
      peticion.on('end', () => {
        recibidos.push({ ruta: peticion.url ?? '', token: peticion.headers['x-winay-token'] as string | undefined, cuerpo: JSON.parse(texto || '{}') });
        respuesta.writeHead(202).end('{}');
      });
    });
    await new Promise<void>((listo) => n8n.listen(0, '127.0.0.1', listo));
    const puerto = (n8n.address() as AddressInfo).port;

    e = await levantar({ conCuentas: true, env: { WINAY_TOKEN_INTERNO: SECRETO, WINAY_N8N_URL: `http://127.0.0.1:${puerto}`, WINAY_TOKEN_N8N: SECRETO_N8N } });
    const q = (sql: string, p: unknown[]) => e.ctx.bd.query(sql, p);
    await q('insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3)', [DOCENTE_DEMO, 'docente@winay.demo', await huellaDeClave('clave-docente-1')]);
    await q('insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3)', [PSICOLOGA, 'psicologia@winay.demo', await huellaDeClave('clave-psicologa-1')]);
    const estudiantes = await q("select id, nombre from winay_core.usuarios where rol = 'estudiante' order by nombre", []);
    amaru = estudiantes.find((x) => x.nombre === 'Amaru')!.id;
    sisa = estudiantes.find((x) => x.nombre === 'Sisa')!.id;
    await q('insert into winay_core.cuentas (usuario_id, clave_hash) values ($1, $2)', [amaru, await huellaDeClave('4821')]);
    const codigo = (await q('select codigo from winay_core.aulas where id = $1', [AULA_DEMO]))[0]!.codigo;

    const entrar = async (quien: string, ruta: string, cuerpo: object) => {
      const r = await e.app.inject({ method: 'POST', url: ruta, payload: cuerpo });
      assert.equal(r.statusCode, 200, quien);
      galletas[quien] = String(r.headers['set-cookie']).split(';')[0]!;
    };
    await entrar('docente', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: 'clave-docente-1' });
    await entrar('psicologa', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: 'clave-psicologa-1' });
    await entrar('amaru', '/api/sesion/entrar-estudiante', { codigo_aula: codigo, estudiante_id: amaru, pin: '4821' });
  });
  after(async () => {
    await e.cerrar();
    await new Promise((listo) => n8n.close(listo));
  });

  test('la campana exige sesión y las rutas de reparto exigen el secreto', async () => {
    assert.equal((await json(e.app, 'GET', '/api/avisos')).estado, 401);
    assert.equal((await json(e.app, 'GET', '/internal/avisos/pendientes?que=resumen_semanal')).estado, 401);
    assert.equal((await json(e.app, 'GET', '/internal/avisos/pendientes?que=cualquier_cosa', undefined, conSecreto)).estado, 400);
    assert.deepEqual(await campana('psicologa'), { avisos: [], sin_leer: 0 });
  });

  test('pedir ayuda avisa a n8n, y n8n lo reparte a la psicóloga sin el mensaje del estudiante', async () => {
    const pedido = await json(e.app, 'POST', `/api/aula/estudiantes/${amaru}/ayuda`, { motivo: 'me_siento_mal', mensaje: 'Algo muy privado que solo lee la psicóloga', pronto: true }, como('amaru'));
    assert.equal(pedido.estado, 201);
    await Promise.all(e.ctx.tareas);

    // 1. El servidor avisó a n8n, con su secreto y sin datos privados.
    assert.equal(recibidos.length, 1);
    const evento = recibidos[0]!;
    assert.deepEqual([evento.ruta, evento.token, evento.cuerpo.que], ['/webhook/winay/avisos', SECRETO_N8N, 'ayuda_nueva']);
    assert.deepEqual(Object.keys(evento.cuerpo).sort(), ['que', 'solicitud_id']);

    // 2. n8n pregunta qué repartir: un aviso para la psicóloga, sin motivo ni mensaje.
    const avisos = await pendientes(`que=ayuda_nueva&solicitud_id=${evento.cuerpo.solicitud_id}`);
    assert.equal(avisos.length, 1);
    assert.deepEqual([avisos[0].para, avisos[0].tipo, avisos[0].datos.pronto], [PSICOLOGA, 'ayuda.nueva', true]);
    assert.ok(!JSON.stringify(avisos).includes('privado') && !JSON.stringify(avisos).includes('me_siento_mal'));

    // 3. n8n lo guarda; si el workflow se repite, no se duplica.
    assert.deepEqual(await repartir(avisos), [true]);
    assert.deepEqual(await repartir(avisos), [false]);

    // 4. Llega a la campana de la psicóloga y solo a la suya.
    const suya = await campana('psicologa');
    assert.equal(suya.sin_leer, 1);
    assert.deepEqual([suya.avisos[0].tipo, suya.avisos[0].importante, suya.avisos[0].enlace, suya.avisos[0].leido], ['ayuda.nueva', true, '/bienestar', false]);
    assert.ok(!JSON.stringify(suya).includes('privado'));
    assert.equal((await campana('docente')).avisos.length, 0);

    // 5. Al abrir la campana quedan leídos.
    assert.equal((await json(e.app, 'POST', '/api/avisos/leidos', undefined, como('psicologa'))).estado, 204);
    assert.equal((await campana('psicologa')).sin_leer, 0);
  });

  test('si nadie abre un aviso urgente en una hora, n8n insiste (una vez al día)', async () => {
    assert.deepEqual(await pendientes('que=ayuda_sin_atender'), []);
    await e.ctx.bd.query("update winay_scan.solicitudes_ayuda set creada_en = now() - interval '2 hours'");
    const avisos = await pendientes('que=ayuda_sin_atender');
    assert.equal(avisos.length, 1);
    assert.deepEqual([avisos[0].para, avisos[0].tipo, avisos[0].datos.horas], [PSICOLOGA, 'ayuda.sin_atender', 2]);
    assert.deepEqual(await repartir(avisos), [true]);
    assert.deepEqual(await repartir(await pendientes('que=ayuda_sin_atender')), [false]);

    // En cuanto la psicóloga lo abre, deja de insistir.
    const solicitud = avisos[0].datos.solicitud_id;
    assert.equal((await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${solicitud}`, { estado: 'vista' }, como('psicologa'))).estado, 200);
    assert.deepEqual(await pendientes('que=ayuda_sin_atender'), []);
  });

  test('recordatorio de tareas: solo a quien no ha entregado y solo si vence en menos de un día', async () => {
    const tarea = (fecha: Date, titulo: string) =>
      json(e.app, 'POST', '/api/scan/tareas', { aula_id: AULA_DEMO, titulo, instrucciones: 'Resuelve y sube una foto.', materia: 'matematicas', entrega_hasta: fecha.toISOString() }, como('docente'));
    const enHoras = (h: number) => new Date(Date.now() + h * 3_600_000);
    const pronto = await tarea(enHoras(5), 'Fracciones, página 12');
    await tarea(enHoras(72), 'Lectura de la semana');
    assert.equal(pronto.estado, 201);

    await e.ctx.bd.query('insert into winay_scan.tarea_entregas (tarea_id, estudiante_id, texto) values ($1, $2, $3)', [pronto.cuerpo.id, sisa, 'Ya la hice']);
    const avisos = await pendientes('que=tareas_por_vencer');
    assert.equal(avisos.length, 2, 'tres estudiantes menos la que ya entregó; la tarea lejana no cuenta');
    assert.ok(avisos.every((a) => a.tipo === 'tarea.por_vencer' && a.datos.titulo === 'Fracciones, página 12' && a.para !== sisa));
    assert.deepEqual(await repartir(avisos), [true, true]);
    assert.deepEqual(await repartir(avisos), [false, false]);

    const deAmaru = await campana('amaru');
    const recordatorio = deAmaru.avisos.find((a: any) => a.tipo === 'tarea.por_vencer');
    assert.match(recordatorio.texto, /Fracciones, página 12/);
    assert.equal(recordatorio.enlace, '/estudiante/tareas');
  });

  test('resumen semanal: uno por docente y por semana', async () => {
    const avisos = await pendientes('que=resumen_semanal');
    assert.equal(avisos.length, 1);
    assert.deepEqual([avisos[0].para, avisos[0].tipo, avisos[0].datos.estudiantes], [DOCENTE_DEMO, 'resumen.semanal', 3]);
    assert.match(avisos[0].clave, /^resumen:\d{4}-S\d{2}$/);
    assert.deepEqual(await repartir(avisos), [true]);
    assert.deepEqual(await repartir(avisos), [false]);
    const resumen = (await campana('docente')).avisos.find((a: any) => a.tipo === 'resumen.semanal');
    assert.match(resumen.texto, /3 estudiantes/);
  });

  test('si n8n está caído, pedir ayuda funciona igual: el aviso queda en la bandeja', async () => {
    await new Promise((listo) => n8n.close(listo));
    await e.ctx.bd.query("update winay_scan.solicitudes_ayuda set estado = 'cerrada'");
    const pedido = await json(e.app, 'POST', `/api/aula/estudiantes/${amaru}/ayuda`, { motivo: 'quiero_hablar' }, como('amaru'));
    assert.equal(pedido.estado, 201);
    await Promise.all(e.ctx.tareas);
    const bandeja = await json(e.app, 'GET', '/api/bienestar/solicitudes', undefined, como('psicologa'));
    assert.ok(bandeja.cuerpo.solicitudes.some((s: any) => s.estado === 'nueva'));
    n8n = createServer(); // para que after() tenga algo que cerrar
    await new Promise<void>((listo) => n8n.listen(0, '127.0.0.1', listo));
  });
});
