// Navegación del estudiante: todo cuelga de "#/estudiante".
//   ""          Inicio            "/mundo"   Mundo
//   "/tienda"   Tienda            "/perfil"  Perfil y avatar
//   "/ayuda"    Pedir ayuda (se llega desde Inicio y Perfil)
//   "/tareas"   Tareas (se llega desde Inicio)   "/tareas/<tarea_id>"  una tarea y su entrega
//   "/juego/<publicacion_id>"     jugar ("?repaso=1": repaso a medida)

export type Pestana = 'inicio' | 'mundo' | 'tienda' | 'perfil';

export const RUTA_PESTANA: Record<Pestana, string> = { inicio: '', mundo: '/mundo', tienda: '/tienda', perfil: '/perfil' };

export function enlace(ruta: string): string {
  return `#/estudiante${ruta}`;
}

export function irA(ruta: string): void {
  location.hash = enlace(ruta);
}

/** Qué pestaña corresponde a la ruta. Cualquier ruta desconocida lleva a Inicio. */
export function pestanaDeRuta(ruta: string): Pestana {
  const camino = (ruta.split('?')[0] ?? '').replace(/\/+$/, '');
  if (camino === '/mundo') return 'mundo';
  if (camino === '/tienda') return 'tienda';
  if (camino === '/perfil') return 'perfil';
  return 'inicio';
}

/** "/ayuda": la pantalla para pedir ayuda al psicólogo del colegio. No es una pestaña. */
export function esRutaDeAyuda(ruta: string): boolean {
  return (ruta.split('?')[0] ?? '').replace(/\/+$/, '') === '/ayuda';
}

/** "/tareas" (la lista) y "/tareas/<tarea_id>" (una tarea y su entrega). No es una pestaña: se llega desde Inicio. */
export function rutaTarea(tareaId?: string): string {
  return tareaId ? `/tareas/${encodeURIComponent(tareaId)}` : '/tareas';
}

/** null si la ruta no es de tareas; `tareaId` null en la lista. */
export function tareasDeRuta(ruta: string): { tareaId: string | null } | null {
  const camino = (ruta.split('?')[0] ?? '').replace(/\/+$/, '');
  if (camino === '/tareas') return { tareaId: null };
  const partes = /^\/tareas\/([^/?#]+)$/.exec(camino);
  if (!partes) return null;
  try {
    return { tareaId: decodeURIComponent(partes[1]) };
  } catch {
    return { tareaId: null };
  }
}

/** Con `repaso`, la partida es un repaso a medida: solo los desafíos de lo que al estudiante le cuesta. */
export function rutaJuego(publicacionId: string, repaso = false): string {
  return `/juego/${encodeURIComponent(publicacionId)}${repaso ? '?repaso=1' : ''}`;
}

/** Lee "/juego/<publicacion_id>" y "/juego/<publicacion_id>?repaso=1". null si la ruta no es de un juego. */
export function juegoDeRuta(ruta: string): { publicacionId: string; repaso: boolean } | null {
  const [camino = '', consulta = ''] = ruta.split('?');
  const partes = /^\/juego\/([^/?#]+)\/?$/.exec(camino);
  if (!partes) return null;
  try {
    return { publicacionId: decodeURIComponent(partes[1]), repaso: new URLSearchParams(consulta).get('repaso') === '1' };
  } catch {
    return null;
  }
}

export function publicacionDeRuta(ruta: string): string | null {
  return juegoDeRuta(ruta)?.publicacionId ?? null;
}
