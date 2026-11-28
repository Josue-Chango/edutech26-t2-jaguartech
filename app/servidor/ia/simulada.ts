import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import type { PlantillaCatalogo } from '../bd.ts';
import type { Analizador, BloqueLeido, EstructuraIA, PaginaLeida, UsoIA } from './tipos.ts';

// Modo de demostración. NO lee el material: devuelve siempre el cuaderno de fracciones de ejemplo,
// para poder recorrer y probar la aplicación sin clave de IA. Solo se activa a propósito
// (--ia=simulada) y la interfaz lo avisa en todo momento.
//
// Dos comportamientos sí dependen de lo subido, para poder ensayar los caminos de error:
//   · una página casi negra se devuelve como ilegible;
//   · el orden y la estructura se calculan de los bloques recibidos, así que las correcciones
//     del docente se reflejan.

const USO: UsoIA = { modelo: 'simulada', tokens_entrada: null, tokens_salida: null, motivo_parada: null };

export function analizadorSimulado(rutaEjemplo: string): Analizador {
  const ejemplo = JSON.parse(readFileSync(rutaEjemplo, 'utf8')) as { paginas: { bloques: any[] }[] };
  const paginasEjemplo: BloqueLeido[][] = ejemplo.paginas.map((p) =>
    p.bloques.map((b) => ({
      tipo: b.tipo,
      origen: b.origen,
      legible: b.legible,
      confianza: b.confianza,
      texto: b.texto,
      latex: b.latex ?? null,
      descripcion_visual: b.descripcion_visual ?? null,
      elementos: (b.elementos ?? []).map((e: { etiqueta: string; region?: any }) => ({ etiqueta: e.etiqueta, region: e.region ?? null })),
      region: b.region ?? null,
    })),
  );

  return {
    nombre: 'simulada',

    async leerPagina(imagen, numero) {
      const brillo = (await sharp(imagen).greyscale().stats()).channels[0]!.mean;
      if (brillo < 25) {
        const resultado: PaginaLeida = {
          motivo_ilegible: 'oscura',
          contiene_datos_personales: false,
          bloques: [{ tipo: 'texto', origen: 'manuscrito', legible: false, confianza: 0.1, texto: null, latex: null, descripcion_visual: null, elementos: [], region: null }],
        };
        return { resultado, uso: USO };
      }
      const bloques = paginasEjemplo[(numero - 1) % paginasEjemplo.length]!;
      return { resultado: { motivo_ilegible: null, contiene_datos_personales: false, bloques: structuredClone(bloques) }, uso: USO };
    },

    async estructurar(bloques, indicaciones) {
      const estructura: EstructuraIA = {
        idioma: 'es-EC',
        clasificacion: {
          materia: indicaciones.materia ?? 'matematicas',
          materia_confianza: indicaciones.materia ? 1 : 0.6,
          grado_etapa: indicaciones.grado?.etapa ?? 'EGB',
          grado_nivel: indicaciones.grado?.nivel ?? 5,
          grado_confianza: indicaciones.grado ? 1 : 0.45,
          unidad_sugerida: indicaciones.unidad ?? null,
        },
        unidades: [],
        conceptos: [],
        ejercicios: [],
        objetivos: [],
        incidencias: [],
      };

      // Cada título abre un tema; la definición que le sigue da un concepto; los ejercicios se listan tal cual.
      const temas: EstructuraIA['unidades'][number]['temas'] = [];
      let tema: (typeof temas)[number] | null = null;
      let conceptoActual: string | null = null;
      for (const b of bloques) {
        if (b.tipo === 'titulo') {
          tema = { titulo: b.texto, subtemas: [], bloques_fuente: [b.id] };
          temas.push(tema);
          conceptoActual = null;
          continue;
        }
        if (!tema) {
          tema = { titulo: indicaciones.titulo, subtemas: [], bloques_fuente: [] };
          temas.push(tema);
        }
        tema.bloques_fuente.push(b.id);
        if (b.tipo === 'definicion') {
          const clave = `k${estructura.conceptos.length + 1}`;
          estructura.conceptos.push({
            clave,
            nombre: tema.titulo,
            definicion: b.texto,
            prerrequisitos: conceptoActual ? [] : estructura.conceptos.slice(-1).map((c) => c.clave),
            bloques_fuente: [b.id],
          });
          conceptoActual = clave;
          estructura.objetivos.push({ descripcion: `Comprender y aplicar: ${tema.titulo.toLowerCase()}.`, nivel_bloom: 'aplicar', origen: 'inferido', conceptos: [clave] });
        } else if (b.tipo === 'ejercicio') {
          estructura.ejercicios.push({
            enunciado: b.texto,
            tipo: 'ejercicio',
            conceptos: conceptoActual ? [conceptoActual] : [],
            solucion_valor: null,
            solucion_pasos: [],
            solucion_en_material: false,
            bloques_fuente: [b.id],
          });
        } else if (conceptoActual && (b.tipo === 'diagrama' || b.tipo === 'ejemplo')) {
          estructura.conceptos.find((c) => c.clave === conceptoActual)!.bloques_fuente.push(b.id);
        }
      }
      if (temas.length) estructura.unidades.push({ titulo: indicaciones.unidad ?? 'Unidad del material', temas });
      return { resultado: estructura, uso: USO };
    },

    async proponer(estructura, catalogo: PlantillaCatalogo[]) {
      const materia = estructura.clasificacion.materia;
      const afines = catalogo
        .filter((p) => p.materias_afines.includes(materia))
        .sort((a, b) => a.fase - b.fase)
        .slice(0, 3);
      return { resultado: { propuestas: afines.map((p) => ({ plantilla: p.clave, motivo: p.como_ensena })) }, uso: USO };
    },
  };
}
