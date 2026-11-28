import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { leerConfig } from '../servidor/config.ts';
import { analizadorCompatible } from '../servidor/ia/compatible.ts';
import { MODELOS_OPENCODE, servicioOpenCode, URL_OPENCODE_GO } from '../servidor/ia/opencode.ts';
import { ErrorIA } from '../servidor/ia/tipos.ts';
import { paginaDePrueba } from './ayudas.ts';

// OpenCode Go como proveedor de IA. No se llama a OpenCode: un "fetch" falso hace de su API y deja ver qué se le envía.

const CLAVE = 'clave-falsa-de-prueba';
const SERVICIO = servicioOpenCode();
const config = leerConfig(['--ia=simulada'], {});
const catalogo = JSON.parse(readFileSync(config.rutaCatalogo, 'utf8')).plantillas;

function apiFalsa(respuestas: (() => Response)[]) {
  const peticiones: { url: string; cabeceras: Record<string, string>; cuerpo: any }[] = [];
  const pedir = (async (url: any, opciones: any) => {
    peticiones.push({ url: String(url), cabeceras: opciones.headers, cuerpo: JSON.parse(opciones.body) });
    return respuestas[Math.min(peticiones.length, respuestas.length) - 1]!();
  }) as typeof fetch;
  return { peticiones, pedir };
}
const bien = (contenido: unknown, fin = 'stop') => () =>
  Response.json({ model: 'modelo-x', choices: [{ finish_reason: fin, message: { content: typeof contenido === 'string' ? contenido : JSON.stringify(contenido) } }], usage: { prompt_tokens: 2500, completion_tokens: 300 } });
const error = (estado: number, cabeceras: Record<string, string> = {}) => () => Response.json({ error: { message: 'detalle interno' } }, { status: estado, headers: cabeceras });

const PAGINA = { motivo_ilegible: null, contiene_datos_personales: false, bloques: [] };

describe('OpenCode Go como proveedor de IA', () => {
  test('la configuración elige OpenCode cuando hay su clave, y Claude si están las dos', () => {
    assert.equal(leerConfig([], { OPENCODE_API_KEY: CLAVE }).ia, 'opencode');
    assert.equal(leerConfig([], { OPENCODE_API_KEY: CLAVE, ANTHROPIC_API_KEY: 'otra' }).ia, 'claude');
    assert.equal(leerConfig(['--ia=opencode'], { OPENCODE_API_KEY: CLAVE, ANTHROPIC_API_KEY: 'otra' }).ia, 'opencode');
    assert.equal(leerConfig(['--ia=opencode'], {}).ia, 'sin_configurar');
    assert.equal(leerConfig(['--ia=simulada'], { OPENCODE_API_KEY: CLAVE }).ia, 'simulada');
    assert.equal(leerConfig([], {}).ia, 'sin_configurar', 'sin clave no hay IA');
  });

  test('leer una página: envía la imagen y pide JSON con el esquema del contrato', async () => {
    const api = apiFalsa([bien(PAGINA)]);
    const r = await analizadorCompatible(SERVICIO, catalogo, CLAVE, MODELOS_OPENCODE, api.pedir).leerPagina(await paginaDePrueba(), 3);
    assert.deepEqual(r.resultado, PAGINA);
    assert.deepEqual([r.uso.modelo, r.uso.tokens_entrada, r.uso.tokens_salida], ['opencode:modelo-x', 2500, 300]);

    const [p] = api.peticiones;
    assert.equal(p!.url, URL_OPENCODE_GO);
    assert.equal(p!.cabeceras['user-agent'], 'winay-scan-ai/1.0');
    assert.ok(p!.cabeceras['x-opencode-session'], 'envía un identificador de sesión, como pide OpenCode Go');
    assert.equal(p!.cabeceras.authorization, `Bearer ${CLAVE}`);
    assert.equal(p!.cuerpo.model, MODELOS_OPENCODE.vision);
    assert.deepEqual(p!.cuerpo.response_format, { type: 'json_object' });
    const [sistema, usuario] = p!.cuerpo.messages;
    assert.match(sistema.content, /"motivo_ilegible"/, 'el esquema viaja en las instrucciones');
    assert.match(usuario.content[0].text, /Página 3/);
    assert.match(usuario.content[1].image_url.url, /^data:image\/jpeg;base64,/);
    assert.ok(!JSON.stringify(p!.cuerpo).includes(CLAVE), 'la clave solo va en la cabecera');
  });

  test('organizar el contenido usa el modelo de texto', async () => {
    const api = apiFalsa([bien({ idioma: 'es' })]);
    await analizadorCompatible(SERVICIO, catalogo, CLAVE, MODELOS_OPENCODE, api.pedir).estructurar([], { titulo: 'Fracciones', materia: null, grado: null, unidad: null });
    assert.equal(api.peticiones[0]!.cuerpo.model, MODELOS_OPENCODE.texto);
  });

  test('si el plan pide pausa (429), espera y reintenta; si el JSON llega roto, lo pide otra vez', async () => {
    const conPausa = apiFalsa([error(429, { 'retry-after': '0.01' }), bien(PAGINA)]);
    assert.deepEqual((await analizadorCompatible(SERVICIO, catalogo, CLAVE, MODELOS_OPENCODE, conPausa.pedir).leerPagina(await paginaDePrueba(), 1)).resultado, PAGINA);
    assert.equal(conPausa.peticiones.length, 2);

    const roto = apiFalsa([bien('{"bloques": [ sin cerrar'), bien(PAGINA)]);
    assert.deepEqual((await analizadorCompatible(SERVICIO, catalogo, CLAVE, MODELOS_OPENCODE, roto.pedir).leerPagina(await paginaDePrueba(), 1)).resultado, PAGINA);
    assert.equal(roto.peticiones.length, 2);
  });

  test('los fallos llegan al docente con un mensaje claro y sin detalles internos', async () => {
    const casos: [() => Response, RegExp][] = [
      [error(401), /clave de la IA no es válida/],
      [error(413), /demasiado grande/],
      [bien(PAGINA, 'length'), /demasiado contenido/],
      [error(500), /respondió con un error/],
    ];
    for (const [respuesta, esperado] of casos) {
      const api = apiFalsa([respuesta]);
      await assert.rejects(analizadorCompatible(SERVICIO, catalogo, CLAVE, MODELOS_OPENCODE, api.pedir).leerPagina(await paginaDePrueba(), 1), (e: unknown) => {
        assert.ok(e instanceof ErrorIA);
        assert.match(e.paraElDocente, esperado);
        assert.ok(!e.paraElDocente.includes('detalle interno'));
        return true;
      });
    }
  });
});
