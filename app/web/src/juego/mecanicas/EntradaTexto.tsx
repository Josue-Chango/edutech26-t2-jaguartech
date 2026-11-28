import type { PropsMecanica } from '../tipos.ts';
import { CampoRespuesta } from './Entradas.tsx';

export function EntradaTexto({ desafio, bloqueado, resolverRecurso, alCambiar, alEntregar }: PropsMecanica<'entrada_texto'>) {
  const { enunciado, distingue_mayusculas, distingue_tildes } = desafio.datos;
  const avisos = [distingue_mayusculas && 'las mayúsculas', distingue_tildes && 'las tildes'].filter(Boolean);
  return (
    <CampoRespuesta
      enunciado={enunciado}
      etiqueta="Tu respuesta"
      ayuda={avisos.length ? `Cuida ${avisos.join(' y ')}.` : undefined}
      teclado="text"
      corto={false}
      bloqueado={bloqueado}
      resolverRecurso={resolverRecurso}
      alCambiar={alCambiar}
      alEntregar={alEntregar}
    />
  );
}
