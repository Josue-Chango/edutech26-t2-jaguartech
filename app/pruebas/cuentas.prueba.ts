import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { DOCENTE_DEMO } from '../servidor/bd.ts';
import { huellaDeClave } from '../servidor/cuentas.ts';
import { json, levantar, type Entorno } from './ayudas.ts';

// Con cuentas activadas (como arranca el servidor de verdad): nadie entra sin sesión,
// cada rol llega solo a lo suyo y un estudiante solo a sus propios datos.

const PSICOLOGA = '00000000-0000-4000-8000-0000000000d1';
const CLAVE_DOCENTE = 'clave-de-prueba-docente';
const CLAVE_PSICOLOGA = 'clave-de-prueba-psicologa';

describe('cuentas e inicio de sesión', () => {
  let e: Entorno;
  let amaru: string;
  let sisa: string;
  let codigo: string;
  const galletas: Record<string, string> = {};

  const como = (quien: string) => ({ cookie: galletas[quien]! });
  async function entrar(quien: string, ruta: string, cuerpo: unknown) {
    const r = await e.app.inject({ method: 'POST', url: ruta, payload: cuerpo as object });
    if (r.statusCode === 200) galletas[quien] = String(r.headers['set-cookie']).split(';')[0]!;
    return r;
  }

  before(async () => {
    e = await levantar({ conCuentas: true });
    const q = (sql: string, p: unknown[]) => e.ctx.bd.query(sql, p);
    await q('insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3)', [DOCENTE_DEMO, 'docente@winay.demo', await huellaDeClave(CLAVE_DOCENTE)]);
    await q('insert into winay_core.cuentas (usuario_id, correo, clave_hash) values ($1, $2, $3)', [PSICOLOGA, 'psicologia@winay.demo', await huellaDeClave(CLAVE_PSICOLOGA)]);
    const estudiantes = await q("select u.id, u.nombre from winay_core.usuarios u where u.rol = 'estudiante' order by u.nombre", []);
    amaru = estudiantes.find((x) => x.nombre === 'Amaru')!.id;
    sisa = estudiantes.find((x) => x.nombre === 'Sisa')!.id;
    await q('insert into winay_core.cuentas (usuario_id, clave_hash) values ($1, $2)', [amaru, await huellaDeClave('4821')]);
    await q('insert into winay_core.cuentas (usuario_id, clave_hash) values ($1, $2)', [sisa, await huellaDeClave('1357')]);
    codigo = (await q('select codigo from winay_core.aulas limit 1', []))[0]!.codigo;
  });
  after(() => e.cerrar());

  test('sin sesión no se entra a ninguna zona', async () => {
    for (const ruta of ['/api/scan/materiales', '/api/scan/resumen', '/api/scan/juegos', '/api/scan/estudiantes', '/api/scan/perfil', '/api/scan/derivaciones',
      '/api/bienestar/solicitudes', '/api/bienestar/estudiantes', `/api/aula/estudiantes/${amaru}/inicio`, `/api/aula/estudiantes/${amaru}/ayuda`, '/api/aula/estudiantes', '/api/sesion']) {
      const r = await json(e.app, 'GET', ruta);
      assert.deepEqual([r.estado, r.cuerpo.error.codigo], [401, 'sin_sesion'], ruta);
    }
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: 'x', estudiante_id: amaru })).estado, 401);
    assert.equal((await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${amaru}`, { estado: 'vista' })).estado, 401);
  });

  test('entrar con correo y contraseña; los fallos no revelan si el correo existe', async () => {
    const mala = await entrar('nadie', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: 'no-es' });
    const inexistente = await entrar('nadie', '/api/sesion/entrar', { correo: 'fantasma@winay.demo', clave: 'no-es' });
    assert.deepEqual([mala.statusCode, inexistente.statusCode], [401, 401]);
    assert.equal(mala.json().error.mensaje, inexistente.json().error.mensaje);
    assert.equal((await entrar('nadie', '/api/sesion/entrar', {})).statusCode, 400);

    const ok = await entrar('docente', '/api/sesion/entrar', { correo: '  Docente@Winay.Demo ', clave: CLAVE_DOCENTE });
    assert.equal(ok.statusCode, 200);
    assert.deepEqual([ok.json().usuario.rol, ok.json().usuario.nombre], ['docente', 'Docente de demostración']);
    const cookie = String(ok.headers['set-cookie']);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    // En la base no queda el token, solo su huella.
    const token = cookie.split(';')[0]!.split('=')[1]!;
    const [guardado] = await e.ctx.bd.query('select token_hash from winay_core.sesiones limit 1');
    assert.notEqual(guardado!.token_hash, token);
    assert.equal(guardado!.token_hash.length, 64);
    const [cuenta] = await e.ctx.bd.query('select clave_hash from winay_core.cuentas where usuario_id = $1', [DOCENTE_DEMO]);
    assert.ok(cuenta!.clave_hash.startsWith('scrypt$') && !cuenta!.clave_hash.includes(CLAVE_DOCENTE));

    assert.equal((await json(e.app, 'GET', '/api/sesion', undefined, como('docente'))).cuerpo.usuario.rol, 'docente');
    assert.equal((await entrar('psicologa', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: CLAVE_PSICOLOGA })).json().usuario.rol, 'psicologo');
  });

  test('el estudiante entra con el código de su curso, su nombre y su PIN', async () => {
    assert.equal((await json(e.app, 'GET', '/api/sesion/aula/ZZZZZZ')).estado, 404);
    const aula = (await json(e.app, 'GET', `/api/sesion/aula/${codigo.toLowerCase()}`)).cuerpo;
    assert.deepEqual(aula.estudiantes.map((x: any) => x.nombre), ['Amaru', 'Killa', 'Sisa']);
    assert.deepEqual(Object.keys(aula.estudiantes[0]).sort(), ['id', 'nombre'], 'la lista solo trae nombres');

    assert.equal((await entrar('nadie', '/api/sesion/entrar-estudiante', { codigo_aula: codigo, estudiante_id: amaru, pin: '0000' })).statusCode, 401);
    assert.equal((await entrar('nadie', '/api/sesion/entrar-estudiante', { codigo_aula: 'OTRO12', estudiante_id: amaru, pin: '4821' })).statusCode, 401, 'el PIN no vale con el código de otro curso');
    const ok = await entrar('amaru', '/api/sesion/entrar-estudiante', { codigo_aula: codigo, estudiante_id: amaru, pin: '4821' });
    assert.deepEqual([ok.statusCode, ok.json().usuario.rol, ok.json().usuario.aula.nombre], [200, 'estudiante', '5.º A (demostración)']);
    await entrar('sisa', '/api/sesion/entrar-estudiante', { codigo_aula: codigo, estudiante_id: sisa, pin: '1357' });
  });

  test('cada cuenta entra por su formulario: la del psicólogo no abre sesión en el del docente, ni al revés', async () => {
    const cruzada = await entrar('nadie', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: CLAVE_PSICOLOGA, rol: 'docente' });
    assert.deepEqual([cruzada.statusCode, cruzada.json().error.codigo, cruzada.json().error.detalles], [403, 'rol_distinto', ['psicologo']]);
    assert.equal(cruzada.headers['set-cookie'], undefined, 'no se abre sesión');
    const alReves = await entrar('nadie', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: CLAVE_DOCENTE, rol: 'psicologo' });
    assert.deepEqual([alReves.statusCode, alReves.json().error.codigo], [403, 'rol_distinto']);
    // Con la contraseña equivocada no se dice de qué rol es la cuenta.
    const sinClave = await entrar('nadie', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: 'no-es', rol: 'docente' });
    assert.deepEqual([sinClave.statusCode, sinClave.json().error.codigo], [401, 'credenciales_invalidas']);
    // Por su formulario, o sin indicar ninguno, entra con normalidad.
    assert.equal((await entrar('nadie', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: CLAVE_PSICOLOGA, rol: 'psicologo' })).statusCode, 200);
  });

  test('cada rol llega solo a su zona', async () => {
    const zonas: [string, string][] = [['docente', '/api/scan/resumen'], ['psicologa', '/api/bienestar/solicitudes'], ['amaru', `/api/aula/estudiantes/${amaru}/inicio`]];
    for (const [quien] of zonas) {
      for (const [dueno, ruta] of zonas) {
        const r = await json(e.app, 'GET', ruta, undefined, como(quien));
        assert.equal(r.estado, quien === dueno ? 200 : 403, `${quien} en ${ruta}`);
      }
    }
    // El docente no lee la bandeja del psicólogo ni escribe en ella.
    assert.equal((await json(e.app, 'GET', '/api/bienestar/estudiantes', undefined, como('docente'))).estado, 403);
    assert.equal((await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${amaru}`, { estado: 'cerrada' }, como('docente'))).estado, 403);
  });

  test('un estudiante solo llega a sus propios datos', async () => {
    for (const resto of ['/inicio', '/tienda', '/ayuda', '/logros', '/juegos', '/progreso', '/tareas']) {
      assert.equal((await json(e.app, 'GET', `/api/aula/estudiantes/${amaru}${resto}`, undefined, como('amaru'))).estado, 200, resto);
      assert.equal((await json(e.app, 'GET', `/api/aula/estudiantes/${sisa}${resto}`, undefined, como('amaru'))).estado, 403, `${resto} de otra`);
    }
    assert.equal((await json(e.app, 'POST', `/api/aula/estudiantes/${sisa}/ayuda`, { motivo: 'otro', pronto: false }, como('amaru'))).estado, 403);
    assert.equal((await json(e.app, 'POST', `/api/aula/estudiantes/${sisa}/tienda/comprar`, { articulo_id: 'panda' }, como('amaru'))).estado, 403);
    assert.equal((await json(e.app, 'PUT', `/api/aula/estudiantes/${sisa}/avatar`, {}, como('amaru'))).estado, 403);
    assert.equal((await json(e.app, 'GET', '/api/aula/estudiantes', undefined, como('amaru'))).estado, 403, 'ya no hay lista abierta de estudiantes');
    // No puede empezar una partida a nombre de otra, ni tocar una partida ajena.
    assert.equal((await json(e.app, 'POST', '/api/aula/partidas', { publicacion_id: amaru, estudiante_id: sisa }, como('amaru'))).estado, 403);
    assert.equal((await json(e.app, 'POST', `/api/aula/partidas/${sisa}/terminar`, { completo: true }, como('amaru'))).estado, 404);
  });

  test('el aviso de ayuda llega a la psicóloga, que firma con su cuenta lo que atiende', async () => {
    const enviado = await json(e.app, 'POST', `/api/aula/estudiantes/${amaru}/ayuda`, { motivo: 'quiero_hablar', mensaje: 'Necesito conversar.', pronto: false }, como('amaru'));
    assert.equal(enviado.estado, 201);
    const bandeja = (await json(e.app, 'GET', '/api/bienestar/solicitudes', undefined, como('psicologa'))).cuerpo;
    assert.equal(bandeja.psicologo.id, PSICOLOGA);
    assert.equal(bandeja.solicitudes[0].mensaje, 'Necesito conversar.');
    await json(e.app, 'PATCH', `/api/bienestar/solicitudes/${bandeja.solicitudes[0].id}`, { estado: 'vista' }, como('psicologa'));
    const [fila] = await e.ctx.bd.query('select atendida_por from winay_scan.solicitudes_ayuda where id = $1', [bandeja.solicitudes[0].id]);
    assert.equal(fila!.atendida_por, PSICOLOGA);
  });

  test('una petición que cambia datos desde otra página se rechaza', async () => {
    const r = await e.app.inject({ method: 'POST', url: '/api/scan/materiales', payload: { titulo: 'Desde otra web' }, headers: { ...como('docente'), origin: 'https://otra-pagina.example', host: 'localhost:5190' } });
    assert.equal(r.statusCode, 403);
    const propia = await e.app.inject({ method: 'POST', url: '/api/scan/materiales', payload: { titulo: 'Desde la app' }, headers: { ...como('docente'), origin: 'http://localhost:5190', host: 'localhost:5190' } });
    assert.equal(propia.statusCode, 201);
  });

  test('cambiar la contraseña exige la actual y cierra las otras sesiones', async () => {
    const otra = await entrar('docente2', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: CLAVE_DOCENTE });
    assert.equal(otra.statusCode, 200);
    assert.equal((await json(e.app, 'POST', '/api/sesion/cambiar-clave', { actual: 'no-es', nueva: 'una-clave-nueva-larga' }, como('docente'))).estado, 401);
    assert.equal((await json(e.app, 'POST', '/api/sesion/cambiar-clave', { actual: CLAVE_DOCENTE, nueva: 'corta' }, como('docente'))).estado, 400);
    assert.equal((await json(e.app, 'POST', '/api/sesion/cambiar-clave', { actual: CLAVE_DOCENTE, nueva: 'una-clave-nueva-larga' }, como('docente'))).estado, 204);
    assert.equal((await json(e.app, 'GET', '/api/sesion', undefined, como('docente'))).estado, 200);
    assert.equal((await json(e.app, 'GET', '/api/sesion', undefined, como('docente2'))).estado, 401, 'la otra sesión quedó cerrada');
    assert.equal((await entrar('nadie', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: CLAVE_DOCENTE })).statusCode, 401);
    assert.equal((await entrar('docente', '/api/sesion/entrar', { correo: 'docente@winay.demo', clave: 'una-clave-nueva-larga' })).statusCode, 200);
    assert.equal((await json(e.app, 'POST', '/api/sesion/cambiar-clave', { actual: '4821', nueva: 'otra-clave-larga' }, como('amaru'))).estado, 403);
  });

  test('salir cierra la sesión', async () => {
    assert.equal((await json(e.app, 'POST', '/api/sesion/salir', undefined, como('sisa'))).estado, 204);
    assert.equal((await json(e.app, 'GET', `/api/aula/estudiantes/${sisa}/inicio`, undefined, como('sisa'))).estado, 401);
  });

  test('tras varios intentos fallidos seguidos, se bloquea un rato', async () => {
    let ultimo = 0;
    for (let i = 0; i < 8; i++) ultimo = (await entrar('nadie', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: `intento-${i}` })).statusCode;
    assert.equal(ultimo, 429);
    // Ni siquiera la clave correcta pasa mientras dura el bloqueo.
    assert.equal((await entrar('nadie', '/api/sesion/entrar', { correo: 'psicologia@winay.demo', clave: CLAVE_PSICOLOGA })).statusCode, 429);
  });
});
