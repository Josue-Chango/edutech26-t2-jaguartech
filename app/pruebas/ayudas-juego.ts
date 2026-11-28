import type { ConfiguracionJuego } from '../compartido/api-juegos.ts';
import { evaluar } from '../compartido/evaluar.ts';
import type { Desafio, Juego, Respuesta } from '../compartido/juego.ts';
import { analizar, json, materialConPaginas, paginaDePrueba, type Entorno } from './ayudas.ts';

/** Material analizado y confirmado, listo para generar juegos. */
export async function materialConfirmado(e: Entorno): Promise<string> {
  const id = await materialConPaginas(e.app, [await paginaDePrueba(), await paginaDePrueba()], { titulo: 'Cuaderno de fracciones', materia: 'matematicas', grado: { etapa: 'EGB', nivel: 5 } });
  await analizar(e, id);
  const x = (await json(e.app, 'GET', `/api/scan/materiales/${id}/extraccion`)).cuerpo;
  const r = await json(e.app, 'POST', `/api/scan/extracciones/${x.id}/confirmar`);
  if (r.estado !== 200) throw new Error('No se pudo confirmar el contenido de prueba');
  return id;
}

export const configuracion = (cambios: Partial<ConfiguracionJuego> = {}): ConfiguracionJuego => ({
  plantilla: 'escape_room', dificultad: 2, duracion_min: 15, numero_niveles: 2, desafios_por_nivel: 3, objetivo_ids: [],
  escenario: 'laboratorio', nombre_guia: 'Maestra Quilla', recompensas: { xp_base: 100, monedas_base: 40 }, grado: { etapa: 'EGB', nivel: 5 }, ...cambios,
});

/** Crea un juego y espera a que termine de generarse. */
export async function juegoGenerado(e: Entorno, materialId: string, cambios: Partial<ConfiguracionJuego> = {}) {
  const creado = await json(e.app, 'POST', '/api/scan/juegos', { material_id: materialId, configuracion: configuracion(cambios) });
  await Promise.all(e.ctx.tareas);
  const detalle = creado.estado === 202 ? (await json(e.app, 'GET', `/api/scan/juegos/${creado.cuerpo.id}`)).cuerpo : null;
  return { creado, detalle };
}

/** La respuesta que resuelve un desafío, deducida de sus datos. */
export function respuestaCorrecta(d: Desafio): Respuesta {
  switch (d.mecanica) {
    case 'emparejar': return { uniones: Object.fromEntries(d.datos.pares.map((p) => [p.id, p.id])) };
    case 'clasificar': return { asignacion: Object.fromEntries(d.datos.elementos.map((x) => [x.id, x.categoria_id])) };
    case 'ordenar': return { orden: d.datos.orden_correcto };
    case 'arrastrar_a_zona': return { colocacion: Object.fromEntries(d.datos.fichas.map((f) => [f.id, f.zona_id])) };
    case 'construir': return { piezas: d.datos.soluciones[0]! };
    case 'entrada_numerica': {
      const r = d.datos.respuesta;
      return { texto: d.datos.formato === 'fraccion' ? `${r.numerador}/${r.denominador}` : String(r.valor).replace('.', ',') };
    }
    case 'entrada_texto': return { texto: d.datos.respuestas_aceptadas[0]!.toUpperCase() };
    case 'seleccion': return { opciones: d.datos.opciones.filter((o) => o.correcta).map((o) => o.id) };
    case 'memoria_pares': return { completado: true, volteos: d.datos.pares.length * 2 };
    case 'simulacion': {
      const p = d.datos.parametros.find((x) => x.controlable)!;
      for (let v = p.min ?? 0; v <= (p.max ?? 100); v += p.paso ?? 1) {
        const respuesta = { valores: { [p.clave]: v } };
        if (evaluar(d, respuesta).correcto) return respuesta;
      }
      throw new Error(`La simulación ${d.id} no tiene solución`);
    }
    case 'dialogo': {
      const camino: string[] = [];
      let indice = d.datos.nodos.findIndex((n) => n.id === d.datos.inicio);
      for (let i = 0; indice >= 0 && indice < d.datos.nodos.length && i < 50; i++) {
        const nodo = d.datos.nodos[indice]!;
        const buena = nodo.opciones?.find((o) => o.valoracion !== 'incorrecta');
        if (!buena) { indice += 1; continue; }
        camino.push(buena.id);
        if (buena.siguiente === null) break;
        indice = d.datos.nodos.findIndex((n) => n.id === buena.siguiente);
      }
      return { camino };
    }
  }
}

/** Una respuesta que seguro está mal. */
export function respuestaIncorrecta(d: Desafio): Respuesta {
  switch (d.mecanica) {
    case 'emparejar': return { uniones: {} };
    case 'clasificar': return { asignacion: {} };
    case 'ordenar': return { orden: [...d.datos.orden_correcto].reverse() };
    case 'arrastrar_a_zona': return { colocacion: {} };
    case 'construir': return { piezas: [] };
    case 'entrada_numerica': return { texto: '987654' };
    case 'entrada_texto': return { texto: 'zzzz' };
    case 'seleccion': return { opciones: d.datos.opciones.filter((o) => !o.correcta).map((o) => o.id).slice(0, 1) };
    case 'memoria_pares': return { completado: false, volteos: 1 };
    case 'simulacion': return { valores: {} };
    case 'dialogo': return { camino: ['no-existe'] };
  }
}

export const desafiosDe = (juego: Juego) => juego.niveles.flatMap((n) => n.desafios);

/** Deja un juego probado y publicado en el aula de demostración. */
export async function publicar(e: Entorno, juegoId: string) {
  await json(e.app, 'POST', `/api/scan/juegos/${juegoId}/probado`);
  const { aulas } = (await json(e.app, 'GET', '/api/scan/aulas')).cuerpo;
  return json(e.app, 'POST', `/api/scan/juegos/${juegoId}/aprobar`, { aula_ids: [aulas[0].id] });
}
