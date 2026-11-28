// Bienestar: pedir ayuda al psicólogo o psicóloga del colegio (en Ecuador, el DECE) y logros del estudiante.
//
// Qué es y qué no es:
//   · Es un buzón: el estudiante (o su docente) avisa de que quiere hablar, y la persona del colegio
//     encargada lo ve y lo atiende en persona. No es un chat, no responde nadie al instante y
//     no interviene ninguna IA.
//   · Lo que escribe el estudiante solo lo ve el psicólogo. El docente no lo ve.
//   · No sustituye a una emergencia: la pantalla siempre recuerda avisar a un adulto y el número de emergencias.

export const MOTIVOS_AYUDA = ['quiero_hablar', 'me_siento_mal', 'problemas_con_companeros', 'problemas_en_casa', 'me_cuesta_estudiar', 'otro'] as const;
export type MotivoAyuda = (typeof MOTIVOS_AYUDA)[number];

/** Cómo lo lee un estudiante. */
export const TEXTO_MOTIVO: Record<MotivoAyuda, string> = {
  quiero_hablar: 'Quiero hablar con alguien',
  me_siento_mal: 'Me siento triste, con miedo o enojado',
  problemas_con_companeros: 'Tengo problemas con compañeros',
  problemas_en_casa: 'Algo pasa en mi casa',
  me_cuesta_estudiar: 'Me cuesta estudiar o concentrarme',
  otro: 'Otra cosa',
};

export type EstadoSolicitud = 'nueva' | 'vista' | 'en_seguimiento' | 'cerrada';

/** Teléfono o recurso que se muestra siempre en la pantalla de ayuda. Lo configura el colegio. */
export interface ContactoDeEmergencia {
  nombre: string;
  telefono: string;
}

/** Lo que ve el estudiante de una solicitud suya. Nunca incluye las notas del psicólogo. */
export interface MiSolicitud {
  id: string;
  motivo: MotivoAyuda;
  estado: EstadoSolicitud;
  creada_en: string;
}

export interface AyudaEstudiante {
  /** Quién atiende. null si el colegio aún no tiene a nadie asignado: la pantalla lo dice y sugiere hablar con su docente. */
  psicologo: { nombre: string } | null;
  emergencias: ContactoDeEmergencia[];
  solicitudes: MiSolicitud[];
  /** false si ya tiene una solicitud abierta: no hace falta enviar otra. */
  puede_pedir: boolean;
}

export interface NuevaSolicitud {
  motivo: MotivoAyuda;
  /** Opcional. Hasta 1000 caracteres. */
  mensaje?: string;
  /** El estudiante marca que quiere hablar lo antes posible. */
  pronto: boolean;
}

/** Derivación hecha por el docente. El docente ve después solo su estado, no lo que el psicólogo anote. */
export interface Derivacion {
  id: string;
  estudiante: { id: string; nombre: string };
  motivo: MotivoAyuda;
  estado: EstadoSolicitud;
  creada_en: string;
}

/** Lo que ve el psicólogo en su bandeja. */
export interface SolicitudParaPsicologo {
  id: string;
  estudiante: { id: string; nombre: string; aula: string };
  /** estudiante: la pidió él o ella. docente: lo derivó su docente. */
  origen: 'estudiante' | 'docente';
  derivada_por: string | null;
  motivo: MotivoAyuda;
  mensaje: string | null;
  pronto: boolean;
  estado: EstadoSolicitud;
  /** Notas privadas del psicólogo. Nadie más las ve. */
  nota_privada: string | null;
  creada_en: string;
  actualizada_en: string;
}

export interface BandejaPsicologo {
  psicologo: { id: string; nombre: string };
  solicitudes: SolicitudParaPsicologo[];
  nuevas: number;
}

// ------------------------------------------------------------------ logros

export interface Logro {
  clave: 'primera_partida' | 'juego_perfecto' | 'cinco_partidas' | 'racha_3' | 'primer_concepto' | 'repaso' | 'nivel_3' | 'coleccionista';
  titulo: string;
  descripcion: string;
  conseguido: boolean;
}

/*
Rutas

Estudiante (modo de demostración, sin inicio de sesión)
  GET   /api/aula/estudiantes/:id/ayuda                 -> AyudaEstudiante
  POST  /api/aula/estudiantes/:id/ayuda   NuevaSolicitud -> AyudaEstudiante (201)
          409 estado_no_permite si ya tiene una solicitud abierta.
  GET   /api/aula/estudiantes/:id/logros                -> { logros: Logro[] }

Docente
  POST  /api/scan/estudiantes/:id/derivar   { motivo, mensaje? } -> Derivacion (201)   (el estudiante debe ser de un aula suya)
  GET   /api/scan/derivaciones                          -> { derivaciones: Derivacion[] }

Psicólogo (modo de demostración: una única "Psicóloga de demostración", sin inicio de sesión)
  GET   /api/bienestar/solicitudes                      -> BandejaPsicologo   (primero las nuevas y las marcadas "pronto")
  PATCH /api/bienestar/solicitudes/:id   { estado?: EstadoSolicitud, nota_privada?: string | null } -> SolicitudParaPsicologo

IMPORTANTE: mientras no haya inicio de sesión, cualquiera que abra la bandeja la puede leer. Sirve para
enseñar el recorrido con datos de prueba; no debe usarse con estudiantes reales hasta tener cuentas.
*/
