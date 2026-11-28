# Uso de IA

Este documento separa dos cosas: la IA que se usó para **construir** Wiñay y la IA que Wiñay **usa** cuando funciona.

## 1. IA usada para construir el proyecto

| Herramienta | Para qué |
| --- | --- |
| Claude Code (modelo Claude Fable 5.2, de Anthropic) | Diseño de la arquitectura, código del servidor y de la interfaz, pruebas, ilustraciones en SVG/CSS, workflow de n8n y documentación |

**Qué hizo la persona:** definió el producto y sus reglas (la especificación del Módulo 13), decidió el alcance de cada fase, eligió el estilo visual con una imagen de referencia, pidió las funciones (tareas, perfil del docente, seguimiento, cuenta del psicólogo, más materias) y rechazó o pidió rehacer lo que no le convencía, como el primer diseño visual.

**Qué hizo la IA:** prácticamente todo el código y los textos de este repositorio se escribieron con el asistente, bajo esas indicaciones.

**Cómo se comprobó:** 133 pruebas automáticas del servidor, revisión de tipos, un validador que comprueba que esquemas, catálogo, base de datos y workflow son coherentes entre sí, y recorridos de la aplicación en el navegador. Lo que no se ha comprobado está dicho abiertamente en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## 2. IA dentro del producto

Wiñay puede usar uno de dos proveedores de IA, con las mismas instrucciones y las mismas reglas:

- **Claude** (modelo `claude-opus-5-5`, API de Anthropic).
- **Modelos abiertos servidos por Groq**: `qwen/qwen3.8-27b` para leer las imágenes y `openai/gpt-oss-120b` para organizar el contenido y generar los juegos.
- **Modelos GLM por OpenCode Go**: `glm-5.3-flash` para leer las imágenes y `glm-5.3` para el resto. Está programado, pero aún no se ha ejecutado con una clave real.

Con cualquiera de los dos, la IA hace tres tareas:

1. **Leer** las fotos del material del docente y devolver su contenido ordenado.
2. **Generar** un juego a partir del contenido que el docente ya confirmó.
3. **Revisar** el juego generado antes de enseñárselo al docente.

Límites que el código impone a esa IA:

- **Solo produce datos.** Devuelve JSON que debe cumplir un esquema; nunca código que se ejecute.
- **No inventa.** Lo ilegible se marca como ilegible, y cada reto del juego cita el fragmento del material del que sale.
- **No publica.** Nada llega a los estudiantes sin que el docente lo revise y lo apruebe; la aprobación queda ligada al contenido exacto que vio.
- **No decide sobre personas.** El seguimiento de estudiantes y los avisos al psicólogo se calculan con reglas, sin IA.

Las instrucciones que recibe la IA están en `app/servidor/ia/contratos.ts` y `app/servidor/juegos/claude.ts`; la conexión con Groq y con OpenCode usa un cliente común, `app/servidor/ia/compatible.ts` y `app/servidor/juegos/compatible.ts`; lo propio de cada uno está en `app/servidor/ia/groq.ts` y `app/servidor/ia/opencode.ts`.

## 3. Lo que hay que saber

- **La IA real se ha ejecutado una vez, con Groq:** una página de prueba sobre el ciclo del agua (texto con tipografía que imita letra a mano, no un cuaderno fotografiado) se leyó en 12 segundos y de ella salió un juego en 60 segundos; de 6 desafíos pedidos, el validador del servidor dejó pasar 3 y descartó el resto. Falta probar con fotos de cuadernos reales escritos a mano, donde estos modelos pueden leer peor. Con Claude no se ha ejecutado.
- **Plan gratuito de Groq:** admite unas 8 000 unidades de texto por minuto. Para caber, a Groq se le envía una versión resumida del esquema del juego; los juegos con muchos niveles o tipos de reto pueden no caber o tardar.
- **Modo de demostración:** sin clave, la aplicación usa un cuaderno de fracciones de ejemplo y arma los juegos por reglas, sin IA.
- **Privacidad.** Con la IA activada, las fotos del material del docente se envían al proveedor elegido (Anthropic, Groq u OpenCode). No se envían nombres, notas ni ningún dato de estudiantes.
- **La clave** se lee de la variable de entorno `ANTHROPIC_API_KEY`, `OPENCODE_API_KEY` o `GROQ_API_KEY`; no está en el código ni llega al navegador.
