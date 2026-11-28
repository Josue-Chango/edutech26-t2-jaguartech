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
- **OpenCode Go** con `deepseek-v4.1-flash` (lee imágenes y genera; razonamiento bajo para responder rápido). Está programado, pero aún no se ha ejecutado con una clave real.

Con cualquiera de los dos, la IA hace tres tareas:

1. **Leer** las fotos del material del docente y devolver su contenido ordenado.
2. **Generar** un juego a partir del contenido que el docente ya confirmó.
3. **Revisar** el juego generado antes de enseñárselo al docente.

Límites que el código impone a esa IA:

- **Solo produce datos.** Devuelve JSON que debe cumplir un esquema; nunca código que se ejecute.
- **No inventa.** Lo ilegible se marca como ilegible, y cada reto del juego cita el fragmento del material del que sale.
- **No publica.** Nada llega a los estudiantes sin que el docente lo revise y lo apruebe; la aprobación queda ligada al contenido exacto que vio.
- **No decide sobre personas.** El seguimiento de estudiantes y los avisos al psicólogo se calculan con reglas, sin IA.

Las instrucciones que recibe la IA están en `app/servidor/ia/contratos.ts` y `app/servidor/juegos/claude.ts`; la conexión con OpenCode usa un cliente para servicios compatibles con OpenAI, `app/servidor/ia/compatible.ts` y `app/servidor/juegos/compatible.ts`; lo propio de OpenCode está en `app/servidor/ia/opencode.ts`.

## 3. Lo que hay que saber

- **Proveedor actual: OpenCode Go.** Antes se probó con Groq, que leía bien pero fallaba al generar juegos largos; se retiró. OpenCode Go está programado y falta probarlo con una clave real.
- **Modo de demostración:** sin clave, la aplicación usa un cuaderno de fracciones de ejemplo y arma los juegos por reglas, sin IA.
- **Privacidad.** Con la IA activada, las fotos del material del docente se envían al proveedor elegido (OpenCode o Anthropic). No se envían nombres, notas ni ningún dato de estudiantes.
- **La clave** se lee de la variable de entorno `OPENCODE_API_KEY` (o `ANTHROPIC_API_KEY`); no está en el código ni llega al navegador.
