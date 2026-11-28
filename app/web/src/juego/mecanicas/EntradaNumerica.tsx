import type { PropsMecanica } from '../tipos.ts';
import { CampoRespuesta } from './Entradas.tsx';

const AYUDA = {
  entero: 'Escribe un número entero.',
  decimal: 'Puedes usar coma o punto para los decimales.',
  fraccion: 'Escribe la fracción con una barra, por ejemplo 3/5.',
} as const;

export function EntradaNumerica({ desafio, bloqueado, resolverRecurso, alCambiar, alEntregar }: PropsMecanica<'entrada_numerica'>) {
  const { enunciado, formato, respuesta } = desafio.datos;
  return (
    <CampoRespuesta
      enunciado={enunciado}
      etiqueta="Tu respuesta"
      ayuda={AYUDA[formato]}
      unidad={respuesta.unidad}
      // La fracción necesita la barra y los negativos el signo: ahí va el teclado completo.
      teclado={formato === 'fraccion' || respuesta.valor < 0 ? 'text' : formato === 'entero' ? 'numeric' : 'decimal'}
      corto
      bloqueado={bloqueado}
      resolverRecurso={resolverRecurso}
      alCambiar={alCambiar}
      alEntregar={alEntregar}
    />
  );
}
