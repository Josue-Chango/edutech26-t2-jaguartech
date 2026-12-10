// Rutas por hash, hechas a mano: #/ (inicio), #/materiales, #/juegos, #/nuevo, #/material/:id, #/material/:id/revision,
// #/material/:id/juego-nuevo, #/juego/:id y #/estudiante… (modo estudiante).
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

export type Ruta =
  | { pantalla: 'inicio' }
  /** `porRevisar`: solo los materiales cuyo contenido espera la revisión del docente. */
  | { pantalla: 'biblioteca'; porRevisar: boolean }
  /** `grupo`: grupo de juegos al que se llega desde el inicio ("revision", "publicados"…). */
  | { pantalla: 'juegos'; grupo: string | null }
  | { pantalla: 'nuevo' }
  | { pantalla: 'material'; id: string; pagina: number | null }
  | { pantalla: 'revision'; id: string }
  | { pantalla: 'juego_nuevo'; id: string }
  | { pantalla: 'juego'; id: string }
  /** `resto` es lo que sigue a "#/estudiante", tal cual: "", "/juego/<publicacion_id>"… */
  | { pantalla: 'estudiante'; resto: string }
  /** Bandeja del psicólogo del colegio (modo de demostración, sin cuentas). */
  | { pantalla: 'bienestar' }
  /** Portada con los tres caminos: docente, psicólogo y estudiante. `rol` trae preseleccionado el formulario. */
  | { pantalla: 'entrar'; rol: 'docente' | 'psicologo' | null }
  | { pantalla: 'perfil' }
  | { pantalla: 'cursos' }
  | { pantalla: 'tareas'; curso: string | null }
  | { pantalla: 'tarea'; id: string }
  /** Lista de seguimiento. `alerta`: "refuerzo", "inactivo" o "ninguna". */
  | { pantalla: 'estudiantes'; curso: string | null; alerta: string | null }
  /** Ficha de seguimiento de un estudiante: #/estudiantes/:id (no choca con #/estudiante, la app del estudiante). */
  | { pantalla: 'seguimiento'; id: string }
  | { pantalla: 'desconocida' };

const RAIZ_ESTUDIANTE = '/estudiante';

export function leerRuta(hash: string): Ruta {
  const limpio = hash.replace(/^#/, '');
  if (limpio === RAIZ_ESTUDIANTE || limpio.startsWith(`${RAIZ_ESTUDIANTE}/`) || limpio.startsWith(`${RAIZ_ESTUDIANTE}?`)) {
    return { pantalla: 'estudiante', resto: limpio.slice(RAIZ_ESTUDIANTE.length) };
  }

  const [camino = '', consulta = ''] = limpio.split('?');
  const partes = camino.split('/').filter(Boolean).map((parte) => {
    try {
      return decodeURIComponent(parte);
    } catch {
      return parte;
    }
  });

  if (partes.length === 0) return { pantalla: 'inicio' };
  if (partes.length === 1 && partes[0] === 'materiales') {
    return { pantalla: 'biblioteca', porRevisar: new URLSearchParams(consulta).get('ver') === 'por-revisar' };
  }
  if (partes.length === 1 && partes[0] === 'juegos') {
    return { pantalla: 'juegos', grupo: new URLSearchParams(consulta).get('ver') };
  }
  if (partes.length === 1 && partes[0] === 'nuevo') return { pantalla: 'nuevo' };
  // Todo lo que cuelga de #/bienestar (subrutas y parámetros) es de la vista del psicólogo, que lee el hash por su cuenta.
  if (partes[0] === 'bienestar') return { pantalla: 'bienestar' };
  if (partes[0] === 'material' && partes[1]) {
    if (partes.length === 2) {
      const pagina = Number(new URLSearchParams(consulta).get('pagina'));
      return { pantalla: 'material', id: partes[1], pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : null };
    }
    if (partes.length === 3 && partes[2] === 'revision') return { pantalla: 'revision', id: partes[1] };
    if (partes.length === 3 && partes[2] === 'juego-nuevo') return { pantalla: 'juego_nuevo', id: partes[1] };
  }
  if (partes.length === 2 && partes[0] === 'juego') return { pantalla: 'juego', id: partes[1] };
  if (partes.length === 1 && partes[0] === 'entrar') {
    const rol = new URLSearchParams(consulta).get('rol');
    return { pantalla: 'entrar', rol: rol === 'docente' || rol === 'psicologo' ? rol : null };
  }
  if (partes.length === 1 && partes[0] === 'perfil') return { pantalla: 'perfil' };
  if (partes.length === 1 && partes[0] === 'cursos') return { pantalla: 'cursos' };
  if (partes.length === 1 && partes[0] === 'tareas') {
    return { pantalla: 'tareas', curso: new URLSearchParams(consulta).get('curso') };
  }
  if (partes.length === 2 && partes[0] === 'tarea' && partes[1]) return { pantalla: 'tarea', id: partes[1] };
  if (partes[0] === 'estudiantes') {
    if (partes.length === 1) {
      const filtros = new URLSearchParams(consulta);
      return { pantalla: 'estudiantes', curso: filtros.get('curso'), alerta: filtros.get('alerta') };
    }
    if (partes.length === 2 && partes[1]) return { pantalla: 'seguimiento', id: partes[1] };
  }
  return { pantalla: 'desconocida' };
}

export const enlaces = {
  inicio: '#/',
  biblioteca: '#/materiales',
  porRevisar: '#/materiales?ver=por-revisar',
  juegos: (grupo?: string) => `#/juegos${grupo ? `?ver=${encodeURIComponent(grupo)}` : ''}`,
  nuevo: '#/nuevo',
  material: (id: string, pagina?: number) =>
    `#/material/${encodeURIComponent(id)}${pagina ? `?pagina=${pagina}` : ''}`,
  revision: (id: string) => `#/material/${encodeURIComponent(id)}/revision`,
  juegoNuevo: (materialId: string) => `#/material/${encodeURIComponent(materialId)}/juego-nuevo`,
  juego: (id: string) => `#/juego/${encodeURIComponent(id)}`,
  estudiante: '#/estudiante',
  bienestar: '#/bienestar',
  entrar: '#/entrar',
  perfil: '#/perfil',
  cursos: '#/cursos',
  tareas: (curso?: string | null) => `#/tareas${curso ? `?curso=${encodeURIComponent(curso)}` : ''}`,
  tarea: (id: string) => `#/tarea/${encodeURIComponent(id)}`,
  estudiantes: (filtros: { curso?: string | null; alerta?: string | null } = {}) => {
    const consulta = new URLSearchParams();
    if (filtros.curso) consulta.set('curso', filtros.curso);
    if (filtros.alerta) consulta.set('alerta', filtros.alerta);
    const cola = consulta.toString();
    return `#/estudiantes${cola ? `?${cola}` : ''}`;
  },
  seguimiento: (estudianteId: string) => `#/estudiantes/${encodeURIComponent(estudianteId)}`,
};

export function ir(hash: string, reemplazar = false): void {
  if (reemplazar) window.location.replace(hash);
  else window.location.hash = hash;
}

// ------------------------------------------------------------------ salir con cambios sin guardar

/** Pantalla que pide confirmación antes de dejarla. Solo puede haber una a la vez. */
let guardia: { hash: string; alIntentar: (destino: string) => void } | null = null;

// Se registra antes que cualquier suscripción de React: si hay guardia, la dirección vuelve a ser la
// de la pantalla protegida antes de que nadie lea la nueva, y la pantalla decide qué hacer.
window.addEventListener('hashchange', () => {
  if (!guardia || window.location.hash === guardia.hash) return;
  const destino = window.location.hash || '#/';
  window.history.replaceState(null, '', guardia.hash);
  guardia.alIntentar(destino);
});

/** Para cuando la propia pantalla decide salir (por ejemplo, tras archivar): no hay nada que preguntar. */
export function irSinPreguntar(hash: string, reemplazar = false): void {
  guardia = null;
  ir(hash, reemplazar);
}

export interface GuardiaDeSalida {
  /** Dirección a la que se intentó ir, o null si nadie ha intentado salir. */
  destino: string | null;
  /** Quedarse en la pantalla. */
  quedarse: () => void;
  /** Dejar la pantalla e ir a donde se quería. */
  salir: () => void;
}

/**
 * Mientras `activa` sea true, salir de la pantalla (enlace, botón atrás) no ocurre: se guarda el destino
 * para que la pantalla pregunte. Cerrar o recargar la pestaña muestra el aviso propio del navegador.
 */
export function useGuardiaDeSalida(activa: boolean): GuardiaDeSalida {
  const [destino, setDestino] = useState<string | null>(null);

  useEffect(() => {
    if (!activa) return;
    const propia = { hash: window.location.hash, alIntentar: setDestino };
    guardia = propia;
    const antesDeCerrar = (evento: BeforeUnloadEvent) => {
      evento.preventDefault();
      evento.returnValue = '';
    };
    window.addEventListener('beforeunload', antesDeCerrar);
    return () => {
      if (guardia === propia) guardia = null;
      window.removeEventListener('beforeunload', antesDeCerrar);
    };
  }, [activa]);

  const quedarse = useCallback(() => setDestino(null), []);
  const salir = useCallback(() => {
    guardia = null;
    setDestino(null);
    if (destino) ir(destino);
  }, [destino]);

  return { destino, quedarse, salir };
}

function suscribir(aviso: () => void): () => void {
  window.addEventListener('hashchange', aviso);
  return () => window.removeEventListener('hashchange', aviso);
}

export function useRuta(): Ruta {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  return useMemo(() => leerRuta(hash), [hash]);
}

export function useTitulo(titulo: string): void {
  useEffect(() => {
    document.title = `${titulo} | Wiñay`;
  }, [titulo]);
}
