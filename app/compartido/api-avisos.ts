// Avisos (la campana). Los ve cualquier cuenta: docente, psicólogo o estudiante, cada cual los suyos.
//
// Quién los crea:
//  - El servidor, al momento: tarea nueva, tarea revisada, juego disponible, contenido por confirmar…
//  - La automatización (n8n, workflow WF16), que decide cuándo y por qué canal: aviso al psicólogo cuando
//    alguien pide ayuda, insistencia si nadie lo atiende, recordatorio de tareas que vencen y resumen semanal.
//    Sin n8n en marcha, esos cuatro no llegan.

export interface Aviso {
  id: string;
  tipo: string;
  titulo: string;
  texto: string;
  /** Ruta de la interfaz a la que lleva (sin "#"), o null. */
  enlace: string | null;
  /** true en los que conviene destacar: ayuda urgente o sin atender. */
  importante: boolean;
  leido: boolean;
  creado_en: string;
}

export interface Avisos {
  avisos: Aviso[];
  sin_leer: number;
}

/*
Rutas (cualquier sesión)
  GET  /api/avisos           -> Avisos   (los 30 más recientes)
  POST /api/avisos/leidos    -> 204      (marca todos como leídos)

Rutas internas para n8n (cabecera x-winay-token)
  GET  /internal/avisos/pendientes?que=ayuda_nueva&solicitud_id=…
  GET  /internal/avisos/pendientes?que=ayuda_sin_atender | tareas_por_vencer | resumen_semanal
         -> { avisos: AvisoPorRepartir[] }   El servidor decide a quién y qué; n8n decide cuándo y lo entrega.
  POST /internal/notificaciones   { para, tipo, clave?, ...datos } -> { ok, creada }
         Con "clave", repetir el mismo aviso a la misma persona no lo duplica.

El servidor avisa a n8n de lo que no puede esperar al reloj:
  POST {WINAY_N8N_URL}/webhook/winay/avisos   { que: 'ayuda_nueva', solicitud_id }
*/

export interface AvisoPorRepartir {
  para: string;
  tipo: string;
  clave: string;
  datos: Record<string, unknown>;
}
