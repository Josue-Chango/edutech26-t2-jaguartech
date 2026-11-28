// Palabras claras para lo que el contrato expresa con códigos.
import { MATERIAS } from '../../compartido/api.ts';
import type { EstadoMaterial, Etapa, Grado, Materia, MaterialResumen } from '../../compartido/api.ts';
import type { EstadoEntrega, EstadoTareaEstudiante, EstudianteResumen } from '../../compartido/api-escuela.ts';
import type { EstadoSolicitud, MotivoAyuda } from '../../compartido/api-bienestar.ts';
import type { JuegoResumen } from '../../compartido/api-juegos.ts';
import type { EstadoJuego, MecanicaClave } from '../../compartido/juego.ts';

export const NOMBRE_ETAPA: Record<Etapa, string> = {
  INICIAL: 'Inicial',
  EGB: 'Básica (EGB)',
  BGU: 'Bachillerato (BGU)',
};

export function nombreNivel(etapa: Etapa, nivel: number): string {
  return etapa === 'INICIAL' ? `Inicial ${nivel}` : `${nivel}.º`;
}

export function nombreGrado(grado: Grado | null): string {
  if (!grado) return 'Grado sin indicar';
  return grado.etapa === 'INICIAL' ? `Inicial ${grado.nivel}` : `${grado.nivel}.º de ${grado.etapa}`;
}

export function textoEstado(material: Pick<MaterialResumen, 'estado' | 'paginas'>): string {
  switch (material.estado) {
    case 'subido':
      return material.paginas === 0 ? 'Sin páginas todavía' : 'Listo para analizar';
    case 'analizando':
      return 'Leyendo el material';
    case 'requiere_imagen_clara':
      return 'Hay fotos que repetir';
    case 'contenido_por_confirmar':
      return 'Esperando tu revisión';
    case 'contenido_confirmado':
      return 'Listo para generar juegos';
    case 'error_analisis':
      return 'No se pudo analizar';
    case 'archivado':
      return 'Archivado';
  }
}

export type TonoEstado = 'neutro' | 'proceso' | 'accion' | 'listo' | 'problema';

export function tonoEstado(estado: EstadoMaterial): TonoEstado {
  switch (estado) {
    case 'analizando':
      return 'proceso';
    case 'contenido_por_confirmar':
      return 'accion';
    case 'contenido_confirmado':
      return 'listo';
    case 'requiere_imagen_clara':
    case 'error_analisis':
      return 'problema';
    default:
      return 'neutro';
  }
}

export function textoEstadoJuego(
  juego: Pick<JuegoResumen, 'estado' | 'observaciones_pendientes' | 'probado_por_docente'>,
): string {
  switch (juego.estado) {
    case 'generando':
      return 'Se está generando';
    case 'generacion_fallida':
      return 'No se pudo generar';
    case 'en_revision':
      if (juego.observaciones_pendientes > 0) {
        return `En revisión: ${plural(juego.observaciones_pendientes, 'desafío por mirar', 'desafíos por mirar')}`;
      }
      return juego.probado_por_docente ? 'En revisión: listo para aprobar' : 'En revisión: falta probarlo';
    case 'aprobado':
      return 'Aprobado, todavía sin publicar';
    case 'publicado':
      return 'Publicado';
    case 'archivado':
      return 'Archivado';
  }
}

/** El estado de un juego cuando solo se conoce el estado (por ejemplo, en la lista de versiones). */
export function textoEstadoBreve(estado: EstadoJuego): string {
  switch (estado) {
    case 'generando':
      return 'Se está generando';
    case 'generacion_fallida':
      return 'No se pudo generar';
    case 'en_revision':
      return 'En revisión';
    case 'aprobado':
      return 'Aprobado, todavía sin publicar';
    case 'publicado':
      return 'Publicado';
    case 'archivado':
      return 'Archivado';
  }
}

const ORDEN_ETAPA: Record<Etapa, number> = { INICIAL: 0, EGB: 1, BGU: 2 };

/** Para ordenar de menor a mayor grado. */
export function compararGrados(a: Grado, b: Grado): number {
  return ORDEN_ETAPA[a.etapa] - ORDEN_ETAPA[b.etapa] || a.nivel - b.nivel;
}

export function mismoGrado(a: Grado, b: Grado): boolean {
  return a.etapa === b.etapa && a.nivel === b.nivel;
}

export function tonoEstadoJuego(estado: EstadoJuego): TonoEstado {
  switch (estado) {
    case 'generando':
      return 'proceso';
    case 'generacion_fallida':
      return 'problema';
    case 'en_revision':
      return 'accion';
    case 'aprobado':
    case 'publicado':
      return 'listo';
    case 'archivado':
      return 'neutro';
  }
}

export const NOMBRE_MECANICA: Record<MecanicaClave, string> = {
  emparejar: 'Unir parejas',
  clasificar: 'Clasificar',
  ordenar: 'Ordenar',
  arrastrar_a_zona: 'Arrastrar a su lugar',
  construir: 'Construir',
  entrada_numerica: 'Respuesta numérica',
  entrada_texto: 'Respuesta escrita',
  seleccion: 'Elegir opciones',
  memoria_pares: 'Memoria',
  simulacion: 'Simulación',
  dialogo: 'Diálogo',
};

export const NOMBRE_DIFICULTAD = ['Muy fácil', 'Fácil', 'Media', 'Difícil', 'Muy difícil'] as const;

export function nombreDificultad(dificultad: number): string {
  return NOMBRE_DIFICULTAD[Math.max(1, Math.min(5, Math.round(dificultad))) - 1];
}

/** Convierte una clave interna ("suma_denominadores") en palabras ("Suma denominadores"). */
export function clavePalabras(clave: string): string {
  const texto = clave.replace(/_+/g, ' ').trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function plural(cantidad: number, uno: string, varios: string): string {
  return `${cantidad} ${cantidad === 1 ? uno : varios}`;
}

export function tamano(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Acepta proporciones de 0 a 1 (lo habitual) y también valores ya expresados de 0 a 100. */
export function porcentaje(valor: number): number {
  const numero = valor <= 1 ? valor * 100 : valor;
  return Math.max(0, Math.min(100, Math.round(numero)));
}

export function fechaLegible(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleDateString('es-EC', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "hoy", "ayer", "hace 3 días" o la fecha completa si ya pasó más de una semana. */
export function fechaCercana(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const dia = (momento: Date) => new Date(momento.getFullYear(), momento.getMonth(), momento.getDate()).getTime();
  const dias = Math.round((dia(new Date()) - dia(fecha)) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  return fechaLegible(iso);
}

/** Fecha con hora, para la bandeja del psicólogo: "27 de noviembre de 2026, 10:42". */
export function fechaConHora(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  return `${fechaLegible(iso)}, ${fecha.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}`;
}

// ------------------------------------------------------------------ bienestar

/** El motivo dicho por el docente, en tercera persona (TEXTO_MOTIVO del contrato es la voz del estudiante). */
export const MOTIVO_PARA_DOCENTE: Record<MotivoAyuda, string> = {
  quiero_hablar: 'Necesita hablar con alguien',
  me_siento_mal: 'Se le ve triste, con miedo o enojado',
  problemas_con_companeros: 'Tiene problemas con compañeros',
  problemas_en_casa: 'Puede estar pasando algo en su casa',
  me_cuesta_estudiar: 'Le cuesta estudiar o concentrarse',
  otro: 'Otro motivo',
};

/** Estado de una derivación, como lo lee el docente que la hizo. */
export const ESTADO_DERIVACION: Record<EstadoSolicitud, string> = {
  nueva: 'Enviada, todavía sin leer',
  vista: 'Vista por el psicólogo',
  en_seguimiento: 'En seguimiento',
  cerrada: 'Cerrada',
};

/** Estado de una solicitud en la bandeja del psicólogo. */
export const ESTADO_SOLICITUD: Record<EstadoSolicitud, string> = {
  nueva: 'Nueva',
  vista: 'Vista',
  en_seguimiento: 'En seguimiento',
  cerrada: 'Cerrada',
};

// ------------------------------------------------------------------ cursos, tareas y seguimiento

export const ESTADO_ENTREGA: Record<EstadoEntrega, string> = {
  entregada: 'Por revisar',
  revisada: 'Revisada',
  devuelta: 'Devuelta para corregir',
};

/** Cómo va una tarea para un estudiante, dicho por su docente. */
export const ESTADO_TAREA_ESTUDIANTE: Record<EstadoTareaEstudiante, string> = {
  pendiente: 'Sin entregar',
  atrasada: 'Atrasada',
  entregada: 'Entregada, por revisar',
  revisada: 'Revisada',
  devuelta: 'Devuelta para corregir',
};

export type Alerta = EstudianteResumen['alerta'];

export const TEXTO_ALERTA: Record<Alerta, string> = {
  ninguna: 'Al día',
  refuerzo: 'Requiere refuerzo',
  inactivo: 'Sin actividad reciente',
};

export function esAlerta(valor: string | null): valor is Alerta {
  return valor === 'ninguna' || valor === 'refuerzo' || valor === 'inactivo';
}

/** Tono de ficha estable para cada materia, para que las tareas se reconozcan por color. */
export function tonoMateria(materia: Materia): 'violeta' | 'oro' | 'azul' | 'verde' | 'rosa' | 'cian' {
  const tonos = ['azul', 'violeta', 'verde', 'oro', 'rosa', 'cian'] as const;
  return tonos[Math.max(0, MATERIAS.indexOf(materia)) % tonos.length];
}

/** Nota de 0 a 10 con coma decimal: "8,5", "10". */
export function notaLegible(nota: number): string {
  return (Math.round(nota * 10) / 10).toString().replace('.', ',');
}

export type Plazo = 'sin_fecha' | 'vencida' | 'hoy' | 'pronto' | 'abierta';

/** Cómo está el plazo de una tarea respecto a ahora. "pronto": quedan tres días o menos. */
export function plazoDe(iso: string | null): Plazo {
  if (!iso) return 'sin_fecha';
  const limite = new Date(iso);
  if (Number.isNaN(limite.getTime())) return 'sin_fecha';
  const ahora = new Date();
  if (limite.getTime() < ahora.getTime()) return 'vencida';
  if (limite.toDateString() === ahora.toDateString()) return 'hoy';
  return limite.getTime() - ahora.getTime() <= 3 * 86_400_000 ? 'pronto' : 'abierta';
}

/** "Sin fecha límite", "Venció el 3 de diciembre, 23:59", "Vence hoy, 18:00", "Hasta el 3 de diciembre, 23:59". */
export function textoPlazo(iso: string | null): string {
  const plazo = plazoDe(iso);
  if (plazo === 'sin_fecha' || !iso) return 'Sin fecha límite';
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
  const dia = fecha.toLocaleDateString('es-EC', { day: 'numeric', month: 'long' });
  if (plazo === 'vencida') return `Venció el ${dia}, ${hora}`;
  if (plazo === 'hoy') return `Vence hoy, ${hora}`;
  return `Hasta el ${dia}, ${hora}`;
}

export function prefiereMenosMovimiento(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Lleva un elemento a la vista y, si se pide, le da el foco. */
export function traerALaVista(elemento: HTMLElement | null, enfocar = false): void {
  if (!elemento) return;
  elemento.scrollIntoView({ block: 'center', behavior: prefiereMenosMovimiento() ? 'auto' : 'smooth' });
  if (enfocar) elemento.focus({ preventScroll: true });
}
