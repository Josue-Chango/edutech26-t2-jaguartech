# Uso de inteligencia artificial declarado

La IA se usó como herramienta, con criterio y con revisión humana en todos
los casos. Nada de lo entregado se subió sin revisión del equipo.

## Durante la preparación (antes del kick-off)

- Agente de IA (asistente conversacional Hermes) para estructurar ideas,
  analizar el dataset oficial y redactar los borradores del kit de
  preparación (documentación y bocetos, sin código del proyecto).

## Durante el evento

| Herramienta | Uso | Verificación humana |
| --- | --- | --- |
| Agente de IA (Hermes) | Redacción de la documentación del repo (README, PRIOR_WORK, AI_USAGE, data/README) y del diagrama simple de arquitectura, siguiendo el diseño que el equipo definió | El equipo revisó y ajustó cada archivo; las reglas de negocio (niveles, monedas, duelos) fueron diseñadas por el equipo |
| [COMPLETAR: OpenAI GPT-x / Gemini] | Síntesis del Radar Semanal (WF2) — producto visible, no solo herramienta de desarrollo | El prompt fija reglas: máximo 80 palabras, citar solo las notas exactas calculadas por código; el equipo revisa las síntesis de la demo |
| [COMPLETAR: IA o script] | Generación del banco de micro-retos (data/retos.csv) y catálogo de accesorios | El equipo revisa cada reto contra el nivel y la materia declarados; la clave de corrección nunca se envía al frontend |

## Límites de la IA en el producto (criterio C4)

- La IA NUNCA calcula señales, monedas, niveles ni ganadores de duelos:
  los computa código determinista (nodos Code de n8n) sobre la base de
  datos. La IA solo redacta textos breves con datos ya verificados.
- El texto generado está acotado: máximo 80 palabras, citar materias y
  notas exactas, sin diagnósticos, terminar en una acción concreta.
- Ruta de falla: si la IA no responde o no hay API key, el aviso sale con
  una plantilla calculada por código. El radar nunca depende solo de la IA.
- Datos de menores: 100 % sintéticos y codificados; la IA no recibe
  nombres completos ni datos sensibles.
