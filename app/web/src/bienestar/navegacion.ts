// Subpantallas del psicólogo dentro de #/bienestar, leídas del hash por cuenta propia:
//   #/bienestar                    avisos (la bandeja)      · #/bienestar?aviso=<id> lleva a un aviso concreto
//   #/bienestar/estudiantes        lista de estudiantes
//   #/bienestar/estudiante/<id>    ficha de seguimiento
// Si el enrutador general todavía no deja pasar lo que sigue a "#/bienestar", los enlaces se escriben
// con la forma equivalente "#/bienestar?ver=estudiantes" y "#/bienestar?estudiante=<id>", que sí llega aquí.
import { useMemo, useSyncExternalStore } from 'react';
import { leerRuta } from '../rutas.ts';

export type Vista =
  | { tipo: 'avisos'; aviso: string | null }
  | { tipo: 'estudiantes' }
  | { tipo: 'estudiante'; id: string };

const RAIZ = '#/bienestar';

function descifrar(parte: string): string {
  try {
    return decodeURIComponent(parte);
  } catch {
    return parte;
  }
}

export function leerVista(hash: string): Vista {
  const [camino = '', consulta = ''] = hash.replace(/^#/, '').split('?');
  const partes = camino.split('/').filter(Boolean).map(descifrar).slice(1);
  const parametros = new URLSearchParams(consulta);

  if (partes[0] === 'estudiantes') return { tipo: 'estudiantes' };
  if (partes[0] === 'estudiante' && partes[1]) return { tipo: 'estudiante', id: partes[1] };

  const estudiante = parametros.get('estudiante');
  if (estudiante) return { tipo: 'estudiante', id: estudiante };
  if (parametros.get('ver') === 'estudiantes') return { tipo: 'estudiantes' };
  return { tipo: 'avisos', aviso: parametros.get('aviso') };
}

/** true si el enrutador general entrega a esta pantalla las direcciones que siguen a "#/bienestar/". */
function admiteCaminos(): boolean {
  return (leerRuta(`${RAIZ}/estudiantes`).pantalla as string) === 'bienestar';
}

export const enlacesBienestar = {
  avisos: RAIZ,
  aviso: (id: string) => `${RAIZ}?aviso=${encodeURIComponent(id)}`,
  estudiantes: () => (admiteCaminos() ? `${RAIZ}/estudiantes` : `${RAIZ}?ver=estudiantes`),
  estudiante: (id: string) =>
    admiteCaminos() ? `${RAIZ}/estudiante/${encodeURIComponent(id)}` : `${RAIZ}?estudiante=${encodeURIComponent(id)}`,
  /** Pantalla de inicio de sesión (la hace otra parte de la aplicación). */
  entrar: '#/entrar',
  panelDocente: '#/',
};

function suscribir(aviso: () => void): () => void {
  window.addEventListener('hashchange', aviso);
  return () => window.removeEventListener('hashchange', aviso);
}

export function useVista(): Vista {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash);
  return useMemo(() => leerVista(hash), [hash]);
}
