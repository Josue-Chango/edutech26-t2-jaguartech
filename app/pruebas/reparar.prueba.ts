import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { claveDeConfusion, repararDesafio } from '../servidor/juegos/reparar.ts';

// Arreglos de forma de lo que devuelve la IA: cambian cómo vienen escritos los datos, no lo que enseñan.

describe('reparar los desafíos que devuelve la IA', () => {
  test('la clave de una confusión queda en minúsculas, sin tildes ni espacios', () => {
    assert.equal(claveDeConfusion('Confunde numerador y denominador'), 'confunde_numerador_y_denominador');
    assert.equal(claveDeConfusion('Orden cronológico ¡al revés!'), 'orden_cronologico_al_reves');
    assert.match(claveDeConfusion('x'), /^[a-z0-9_]{3,60}$/);
    assert.ok(claveDeConfusion('a'.repeat(90)).length <= 60);
  });

  test('si falta la mecánica se deduce de los datos, solo entre las permitidas y si encaja una sola', () => {
    const d: any = { datos: { elementos: [], orden_correcto: [] } };
    repararDesafio(d, ['ordenar', 'construir']);
    assert.equal(d.mecanica, 'ordenar');

    const dudoso: any = { datos: { pares: [] } };
    repararDesafio(dudoso, ['emparejar', 'memoria_pares']);
    assert.equal(dudoso.mecanica, undefined, 'emparejar y memoria tienen los mismos campos: no se adivina');

    const noPermitida: any = { datos: { opciones: [] } };
    repararDesafio(noPermitida, ['ordenar']);
    assert.equal(noPermitida.mecanica, undefined);
  });

  test('integración por defecto y posiciones en porcentaje pasan a fracción', () => {
    const d: any = { mecanica: 'arrastrar_a_zona', datos: { zonas: [{ region: { x: 25, y: 40, ancho: 0.2, alto: 10 } }] }, errores_comunes: [{ confusion: 'Fecha equivocada' }] };
    repararDesafio(d, ['arrastrar_a_zona']);
    assert.equal(d.integracion, 'intrinseca');
    assert.deepEqual(d.datos.zonas[0].region, { x: 0.25, y: 0.4, ancho: 0.2, alto: 0.1 });
    assert.equal(d.errores_comunes[0].confusion, 'fecha_equivocada');
  });
});
