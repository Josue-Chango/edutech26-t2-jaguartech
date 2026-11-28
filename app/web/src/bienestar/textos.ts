// Palabras y formatos de la vista del psicólogo.
import type { SolicitudParaPsicologo } from '../../../compartido/api-bienestar.ts';
import type { EstadoTareaEstudiante, EstudianteResumen, Seguimiento } from '../../../compartido/api-escuela.ts';
import type { DominioConcepto } from '../../../compartido/api-juegos.ts';
import { plural } from '../textos.ts';

export type Alerta = EstudianteResumen['alerta'];

export const TEXTO_ALERTA: Record<Alerta, string> = {
  ninguna: 'Sin alerta',
  refuerzo: 'Necesita refuerzo',
  inactivo: 'Sin actividad reciente',
};

export const EXPLICACION_ALERTA: Record<Alerta, string> = {
  ninguna: 'No tiene temas con dificultad y ha estado activo en los últimos 7 días.',
  refuerzo: 'Tiene temas con dificultad.',
  inactivo: 'Lleva más de 7 días sin actividad, o todavía no ha jugado.',
};

export const TEXTO_TAREA: Record<EstadoTareaEstudiante, string> = {
  pendiente: 'Pendiente',
  atrasada: 'Atrasada',
  entregada: 'Entregada',
  revisada: 'Revisada',
  devuelta: 'Devuelta para corregir',
};

export const TEXTO_DOMINIO: Record<DominioConcepto['estado'], string> = {
  con_dificultad: 'Con dificultad',
  en_progreso: 'En progreso',
  dominado: 'Dominado',
};

/** Para buscar sin que importen mayúsculas ni tildes. */
export function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Precisión de 0 a 100 como "82 %". */
export function textoPrecision(valor: number | null): string {
  return valor === null ? 'Sin partidas' : `${Math.round(valor)} %`;
}

/** Nota de 0 a 10 con coma decimal: "8,5". */
export function textoNota(nota: number): string {
  return nota.toLocaleString('es-EC', { maximumFractionDigits: 1 });
}

/**
 * Un día del contrato ("2026-11-27") como fecha local. `new Date('2026-11-27')` lo leería en hora universal
 * y en Ecuador caería en el día anterior.
 */
export function fechaDeDia(dia: string): Date {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(dia);
  return partes ? new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])) : new Date(dia);
}

export function diaCorto(dia: string): string {
  const fecha = fechaDeDia(dia);
  if (Number.isNaN(fecha.getTime())) return dia;
  return fecha.toLocaleDateString('es-EC', { day: 'numeric', month: 'short' }).replace('.', '');
}

export function diaLargo(dia: string): string {
  const fecha = fechaDeDia(dia);
  if (Number.isNaN(fecha.getTime())) return dia;
  return fecha.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Las confusiones pueden llegar como clave interna ("suma_denominadores"): se muestran con palabras. */
export function textoConfusion(confusion: string): string {
  if (!/^[a-z0-9]+(_[a-z0-9]+)+$/.test(confusion)) return confusion;
  const texto = confusion.replace(/_+/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function estaAbierta(solicitud: Pick<SolicitudParaPsicologo, 'estado'>): boolean {
  return solicitud.estado !== 'cerrada';
}

type Origen = SolicitudParaPsicologo['origen'];

/** De dónde viene un aviso, con las mismas palabras en la bandeja y en la ficha. */
export function textoOrigen(origen: Origen, derivadaPor?: string | null): string {
  if (origen === 'estudiante') return 'La pidió el estudiante';
  return derivadaPor ? `Derivado por su docente, ${derivadaPor}` : 'Derivado por su docente';
}

/** Los avisos de un estudiante contados por origen: "2 avisos: 1 pedido por el estudiante, 1 derivado por su docente". */
export function resumenDeOrigenes(avisos: readonly { origen: Origen }[]): string {
  const deEstudiante = avisos.filter((aviso) => aviso.origen === 'estudiante').length;
  const deDocente = avisos.length - deEstudiante;
  const total = plural(avisos.length, 'aviso', 'avisos');
  if (deDocente === 0) return `${total}, ${deEstudiante === 1 ? 'pedido' : 'pedidos'} por el estudiante`;
  if (deEstudiante === 0) return `${total}, ${deDocente === 1 ? 'derivado' : 'derivados'} por su docente`;
  return `${total}: ${plural(deEstudiante, 'pedido', 'pedidos')} por el estudiante, ${plural(deDocente, 'derivado', 'derivados')} por su docente`;
}

type AvisoDeFicha = Seguimiento['ayuda'][number];

/**
 * El historial de avisos de la ficha no trae el identificador de cada aviso: se busca en la bandeja el del
 * mismo estudiante creado en el mismo momento. Si el servidor llega a enviar `id`, se usa ese.
 */
export function buscarEnBandeja(
  aviso: AvisoDeFicha,
  estudianteId: string,
  solicitudes: SolicitudParaPsicologo[],
): SolicitudParaPsicologo | null {
  const id = (aviso as AvisoDeFicha & { id?: unknown }).id;
  if (typeof id === 'string') return solicitudes.find((solicitud) => solicitud.id === id) ?? null;
  const momento = new Date(aviso.creada_en).getTime();
  return (
    solicitudes.find(
      (solicitud) =>
        solicitud.estudiante.id === estudianteId &&
        solicitud.origen === aviso.origen &&
        solicitud.motivo === aviso.motivo &&
        new Date(solicitud.creada_en).getTime() === momento,
    ) ?? null
  );
}
