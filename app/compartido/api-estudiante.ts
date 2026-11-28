// Contrato de la app del estudiante con aspecto de videojuego: inicio, avatar, tienda y misiones,
// y del panel de inicio del docente. Complementa api.ts y api-juegos.ts (mismas convenciones).
//
// Solo existe una moneda (las monedas que se ganan jugando). No hay gemas ni compras con dinero real.

import type { Materia } from './api.ts';
import type { DominioConcepto } from './api-juegos.ts';

// ------------------------------------------------------------------ nivel

/** Experiencia necesaria para pasar del nivel n al n+1: 100, 150, 200… */
export const xpParaSubir = (nivel: number) => 100 + 50 * (nivel - 1);

export interface Nivel {
  numero: number;
  /** Experiencia acumulada dentro del nivel actual. */
  xp_en_nivel: number;
  /** Experiencia que pide el nivel actual para subir. */
  xp_para_subir: number;
  xp_total: number;
}

export function nivelDe(xpTotal: number): Nivel {
  let numero = 1;
  let resto = Math.max(0, Math.floor(xpTotal));
  while (resto >= xpParaSubir(numero)) {
    resto -= xpParaSubir(numero);
    numero++;
  }
  return { numero, xp_en_nivel: resto, xp_para_subir: xpParaSubir(numero), xp_total: Math.max(0, Math.floor(xpTotal)) };
}

// ------------------------------------------------------------------ avatar y tienda

export const PIELES = ['clara', 'trigo', 'canela', 'morena', 'oscura'] as const;
export const PEINADOS = ['corto', 'puntas', 'rizado', 'coletas', 'largo', 'trenza'] as const;
export const COLORES_PELO = ['negro', 'castano', 'rubio', 'rojo', 'azul', 'morado'] as const;

export type TipoArticulo = 'ropa' | 'accesorio' | 'mascota';
export type Rareza = 'comun' | 'raro' | 'epico' | 'legendario';
export const NOMBRE_RAREZA: Record<Rareza, string> = { comun: 'Común', raro: 'Raro', epico: 'Épico', legendario: 'Legendario' };

export interface Articulo {
  id: string;
  nombre: string;
  tipo: TipoArticulo;
  rareza: Rareza;
  /** Monedas. null = no se vende: solo se gana jugando. */
  precio: number | null;
}

/** Catálogo de la tienda. Los dibujos de cada artículo los pone la interfaz, por id. */
export const ARTICULOS: Articulo[] = [
  { id: 'sudadera_negra', nombre: 'Sudadera negra', tipo: 'ropa', rareza: 'comun', precio: 0 },
  { id: 'camiseta_azul', nombre: 'Camiseta azul', tipo: 'ropa', rareza: 'comun', precio: 80 },
  { id: 'sudadera_blanca', nombre: 'Sudadera blanca', tipo: 'ropa', rareza: 'comun', precio: 120 },
  { id: 'sudadera_roja', nombre: 'Sudadera roja', tipo: 'ropa', rareza: 'raro', precio: 180 },
  { id: 'chaqueta_verde', nombre: 'Chaqueta verde', tipo: 'ropa', rareza: 'raro', precio: 220 },
  { id: 'poncho_andino', nombre: 'Poncho andino', tipo: 'ropa', rareza: 'epico', precio: 380 },
  { id: 'traje_espacial', nombre: 'Traje espacial', tipo: 'ropa', rareza: 'legendario', precio: 700 },
  { id: 'mochila', nombre: 'Mochila', tipo: 'accesorio', rareza: 'comun', precio: 100 },
  { id: 'audifonos', nombre: 'Audífonos', tipo: 'accesorio', rareza: 'raro', precio: 200 },
  { id: 'gorro_gamer', nombre: 'Gorro gamer', tipo: 'accesorio', rareza: 'raro', precio: 250 },
  { id: 'gafas_pro', nombre: 'Gafas pro', tipo: 'accesorio', rareza: 'epico', precio: 350 },
  { id: 'corona', nombre: 'Corona', tipo: 'accesorio', rareza: 'epico', precio: 500 },
  { id: 'alas_dragon', nombre: 'Alas de dragón', tipo: 'accesorio', rareza: 'legendario', precio: 800 },
  { id: 'gafas_alquimista', nombre: 'Gafas de alquimista', tipo: 'accesorio', rareza: 'epico', precio: null },
  { id: 'panda', nombre: 'Mascota panda', tipo: 'mascota', rareza: 'comun', precio: 100 },
  { id: 'zorro', nombre: 'Mascota zorro', tipo: 'mascota', rareza: 'raro', precio: 250 },
  { id: 'robot', nombre: 'Mascota robot', tipo: 'mascota', rareza: 'raro', precio: 300 },
  { id: 'condor', nombre: 'Mascota cóndor', tipo: 'mascota', rareza: 'epico', precio: 450 },
  { id: 'dragoncito', nombre: 'Mascota dragoncito', tipo: 'mascota', rareza: 'legendario', precio: 700 },
];

export const MAX_ACCESORIOS = 3;

export interface Avatar {
  piel: (typeof PIELES)[number];
  peinado: (typeof PEINADOS)[number];
  color_pelo: (typeof COLORES_PELO)[number];
  /** Id de un artículo de tipo ropa que el estudiante tiene. */
  ropa: string;
  /** Hasta MAX_ACCESORIOS artículos de tipo accesorio que tiene. */
  accesorios: string[];
  /** Id de una mascota que tiene, o null. */
  mascota: string | null;
}

export const AVATAR_INICIAL: Avatar = { piel: 'trigo', peinado: 'puntas', color_pelo: 'castano', ropa: 'sudadera_negra', accesorios: [], mascota: null };

export interface ArticuloEnTienda extends Articulo {
  /** Ya es suyo (comprado o ganado). */
  tiene: boolean;
  /** Lo lleva puesto ahora. */
  puesto: boolean;
}

export interface Tienda {
  monedas: number;
  articulos: ArticuloEnTienda[];
}

// ------------------------------------------------------------------ misiones diarias

export interface Mision {
  clave: 'jugar_un_juego' | 'acertar_desafios' | 'hacer_un_repaso' | 'sin_pistas';
  titulo: string;
  /** Avance de hoy. */
  progreso: number;
  meta: number;
  monedas: number;
  xp: number;
  /** cumplida = ya llegó a la meta y puede reclamar el premio. */
  estado: 'en_curso' | 'cumplida' | 'reclamada';
}

// ------------------------------------------------------------------ inicio del estudiante

export interface InicioEstudiante {
  estudiante: { id: string; nombre: string; aula: { id: string; nombre: string } };
  nivel: Nivel;
  monedas: number;
  avatar: Avatar;
  misiones: Mision[];
  /** Una fila por materia con juegos publicados en su aula. */
  materias: { materia: Materia; juegos: number; jugados: number; progreso_pct: number }[];
  /** Promedio de dominio de todos los conceptos que ha trabajado, de 0 a 100. null si aún no ha jugado. */
  progreso_pct: number | null;
  conceptos: DominioConcepto[];
  /** Días seguidos en los que ha terminado al menos una partida, contando hoy o ayer. */
  racha_dias: number;
}

/** Lo que se añade al resultado de una partida para la pantalla de "¡Misión completada!". */
export interface SubidaDeNivel {
  nivel_antes: number;
  nivel_despues: number;
}

// ------------------------------------------------------------------ inicio del docente

export interface ResumenDocente {
  docente: { id: string; nombre: string };
  aulas: {
    id: string;
    nombre: string;
    estudiantes: number;
    /** Precisión media de las partidas del aula, de 0 a 100. null si nadie ha jugado. */
    promedio: number | null;
    /** Estudiantes con algún concepto con dificultad. */
    requieren_refuerzo: { id: string; nombre: string; conceptos: string[] }[];
  }[];
  materiales: number;
  materiales_por_revisar: number;
  juegos_en_revision: number;
  juegos_publicados: number;
}

/*
Rutas

Estudiante (prefijo /api/aula/estudiantes/:id). Modo de demostración: sin inicio de sesión.
  GET  /inicio                                   -> InicioEstudiante
  GET  /tienda                                   -> Tienda
  POST /tienda/comprar   { articulo_id }         -> Tienda
         409 saldo_insuficiente si no le alcanzan las monedas; 409 estado_no_permite si ya lo tiene o no se vende.
  PUT  /avatar           Avatar                  -> Avatar
         400 datos_invalidos si usa algo que no tiene o más de MAX_ACCESORIOS accesorios.
  POST /misiones/:clave/reclamar                 -> InicioEstudiante
         409 estado_no_permite si no está cumplida o ya se reclamó hoy.

  ResultadoPartida (POST /api/aula/partidas/:id/terminar) trae además: subida: SubidaDeNivel | null  y  nivel: Nivel.

Docente
  GET  /api/scan/resumen                         -> ResumenDocente
*/
