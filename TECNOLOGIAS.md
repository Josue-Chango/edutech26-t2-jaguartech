# Tecnologías de Wiñay

Este documento explica, en lenguaje sencillo, qué herramientas usa Wiñay, para qué sirve cada una y cómo se conectan entre sí. Está pensado para quien llega al proyecto por primera vez y quiere entender el código antes de tocarlo.

## Qué es Wiñay en una frase

Convierte la foto de un cuaderno del docente en un videojuego educativo. El docente lo revisa y lo publica en su curso; el estudiante lo juega, y el psicólogo del colegio recibe los avisos de ayuda.

## Mapa general

```mermaid
flowchart LR
  D[Docente] --> W[Interfaz web<br/>React + Vite]
  E[Estudiante] --> W
  P[Psicólogo] --> W
  W -->|/api| S[Servidor<br/>Node + Fastify]
  S --> B[(Base de datos<br/>PostgreSQL / PGlite)]
  S --> F[Archivos e imágenes<br/>sharp]
  S -->|lectura y generación| IA[Modelos de IA<br/>Claude · Groq · OpenCode]
  S <-->|avisos y reparto| N[n8n<br/>workflows WF15 y WF16]
```

- **La interfaz** es lo que ven los tres usuarios, en el navegador y en el celular.
- **El servidor** guarda todas las reglas: quién ve qué, qué se publica y qué se considera correcto.
- **La base de datos** guarda cuentas, materiales, juegos, partidas, tareas y avisos.
- **La IA** lee las fotos del cuaderno y propone el juego. Solo produce datos; nunca ejecuta código.
- **n8n** se encarga de lo que depende del reloj o de otros canales: avisos al psicólogo, recordatorios de tareas y resúmenes semanales.

## Tecnologías por capa

### 1. Entorno de ejecución

| Tecnología | Versión | Para qué se usa |
| --- | --- | --- |
| **Node.js** | 24 o superior | Ejecuta el servidor y las herramientas de compilación. Se exige en `app/package.json` (`engines`). |
| **TypeScript** | 7 | Todo el código está escrito en TypeScript. Node 24 lo ejecuta directamente, sin compilarlo a JavaScript. |

### 2. Servidor (backend)

| Tecnología | Versión | Para qué se usa |
| --- | --- | --- |
| **Fastify** | 5 | Recibe las peticiones de la interfaz y responde con datos en JSON. Las rutas están en `app/servidor/rutas-*.ts`. |
| **@fastify/multipart** | 10 | Recibe archivos subidos (fotos de cuadernos y entregas de tareas). |
| **sharp** | 0.35 | Prepara las imágenes: las reduce, quita los metadatos y mide si el texto se lee bien. |
| **Ajv** y **ajv-formats** | 8 y 3 | Comprueba que lo que devuelve la IA cumple el esquema JSON antes de guardarlo. |
| **scrypt** (de Node) | — | Guarda las contraseñas y los PIN solo como huella, nunca en claro (`app/servidor/cuentas.ts`). |

### 3. Base de datos

| Tecnología | Para qué se usa |
| --- | --- |
| **PostgreSQL** | Es la base de datos del proyecto. El modelo completo está en `scan-ai/db/modelo-datos.sql`. |
| **PGlite** (`@electric-sql/pglite` 0.6) | PostgreSQL que corre dentro del propio servidor. Se usa en desarrollo y en las pruebas, para no tener que instalar nada más. |
| **Migraciones** (`scan-ai/db/migraciones/002` a `008`) | Cambios de la base de datos en archivos numerados. El servidor los aplica solos al arrancar y solo una vez cada uno. |

Los datos se separan en dos esquemas: `winay_core` (cuentas, usuarios, cursos y avisos) y `winay_scan` (materiales, juegos, partidas, tareas y seguimiento).

### 4. Inteligencia artificial

La IA hace tres tareas: **leer** una página del cuaderno, **organizar** el contenido y **generar** el juego. Con cualquiera de los proveedores, las instrucciones y las reglas son las mismas.

| Proveedor | Modelo | Dónde está el código |
| --- | --- | --- |
| **Anthropic (Claude)** | `claude-opus-5-5`, con salida en JSON según un esquema | `app/servidor/ia/claude.ts` y `app/servidor/juegos/claude.ts`. Usa el SDK oficial `@anthropic-ai/sdk`. |
| **Groq** (modelos abiertos) | `qwen/qwen3.8-27b` para leer imágenes; `openai/gpt-oss-120b` para texto | `app/servidor/ia/groq.ts` (dirección y modelos). Usa el cliente común `app/servidor/ia/compatible.ts`, para servicios con API compatible con la de OpenAI. |
| **OpenCode Go** (modelos GLM) | `glm-5.3` para texto; `glm-5.3-flash` para leer imágenes | `app/servidor/ia/opencode.ts`. Usa el mismo cliente común. Añadido sin probar todavía con una clave real. |
| **Modo de demostración** | Ninguno: un cuaderno de ejemplo y juegos armados con reglas | `app/servidor/ia/simulada.ts` y `app/servidor/juegos/reglas.ts`. |

Reglas que el código hace cumplir con la IA:

- Cada reto cita el fragmento del cuaderno del que sale.
- Lo que no se lee se marca como ilegible; no se inventa.
- Nada llega a los estudiantes sin que el docente lo apruebe. La aprobación queda ligada al contenido exacto que revisó.
- La IA no tiene acceso al seguimiento de los estudiantes: ese se calcula con reglas.

El proveedor se elige con la clave que haya en el entorno: `ANTHROPIC_API_KEY`, `OPENCODE_API_KEY` o `GROQ_API_KEY` (en ese orden si hay varias), o a mano con `WINAY_IA`; ver `app/README.md`.

### 5. Automatización con n8n

[n8n](https://n8n.io) es una herramienta de flujos de trabajo. En Wiñay hay dos flujos, guardados como archivos JSON importables:

| Flujo | Qué hace | Archivo |
| --- | --- | --- |
| **WF15 — Generador de juegos desde cuadernos** | Dirige la lectura del material con la IA, página por página. Tiene 55 pasos y tres entradas. | `n8n/WF15-generador-juegos-desde-cuadernos.json` |
| **WF16 — Avisos y recordatorios** | Avisa al psicólogo cuando alguien pide ayuda, recuerda las tareas que vencen, envía el resumen semanal al docente y reintenta lo que se perdió. | `n8n/WF16-avisos-y-recordatorios.json` |

Los flujos se comunican con el servidor por rutas internas protegidas con un secreto (`/internal/...`). El servidor decide a quién y qué se avisa; n8n decide cuándo y por qué canal. Cómo arrancarlo: `n8n/README.md`.

### 6. Interfaz (frontend)

| Tecnología | Versión | Para qué se usa |
| --- | --- | --- |
| **React** | 19 | Construye las pantallas del docente, el estudiante y el psicólogo. |
| **Vite** | 8 | Ejecuta la interfaz en desarrollo y la compila para publicarla. |
| **@vitejs/plugin-react** | 6 | Permite que Vite entienda React. |
| **pdfjs-dist** | 6 | Convierte las páginas de un PDF en imágenes dentro del navegador, antes de subirlas. |
| **Baloo 2** y **Nunito** (`@fontsource-variable`) | 5 | Tipografías de la interfaz. Vienen dentro del proyecto; no se piden a Google en cada visita. |

El motor de juego (`app/web/src/juego/`) interpreta cada juego a partir de sus datos. Tiene once mecánicas (arrastrar, ordenar, emparejar, entrada numérica y otras) y quince plantillas de juego. La interfaz tiene la misma lógica de respuestas que el servidor, para que una respuesta nunca se califique de forma distinta.

### 7. Pruebas y calidad

| Herramienta | Para qué se usa |
| --- | --- |
| **node:test** (incluido en Node) | Ejecuta las pruebas automáticas de los archivos `app/pruebas/*.prueba.ts`. Levantan un servidor completo en memoria y no llaman a la IA real. |
| **TypeScript** (`tsc`) | Revisa tipos en el servidor y en la interfaz (`npm run revisar`). |
| **validar.py** (Python) | Comprueba que los esquemas, el catálogo de plantillas, la base de datos y el flujo WF15 sean coherentes entre sí (`scan-ai/herramientas/validar.py`). |

## Cómo ejecutarlo

Requisitos: Node.js 24 o superior.

```powershell
cd app
npm install
npm run servidor:simulada   # servidor en modo de demostración, sin IA
npm run web                 # interfaz en http://localhost:5191
npm run pruebas             # pruebas automáticas
```

Para usar la IA real, copia `.env.example` como `.env`, pon tu clave de Claude, de OpenCode o de Groq y arranca con `npm run servidor`.

## Estructura de carpetas

| Carpeta | Contenido |
| --- | --- |
| `app/servidor/` | Servidor: rutas, reglas de negocio, IA, base de datos y almacenamiento de archivos. |
| `app/web/` | Interfaz web: pantallas, motor de juego y estilos. |
| `app/compartido/` | Tipos y reglas que usan a la vez el servidor y la interfaz (contratos de la API, evaluación de respuestas). |
| `app/pruebas/` | Pruebas automáticas. |
| `scan-ai/` | Diseño de datos: modelo de base de datos, migraciones, esquemas JSON y catálogo de plantillas. |
| `n8n/` | Flujos de n8n (WF15 y WF16) y cómo arrancarlos. |
| `docs/` | Arquitectura del proyecto, con lo que está comprobado y lo que falta. |
| `data/` | Datos de ejemplo. Ver `data/README.md`. |

## Lo que todavía no está probado

- La lectura con IA se ha probado con páginas de texto limpio, no con fotos de cuadernos escritos a mano. Con letra manuscrita puede leer peor.
- El flujo WF15 solo se ha probado simulando sus llamadas; WF16 sí se ejecutó con n8n real.
- La fase 3 (multijugador, batallas y mundo en 3D) sigue siendo diseño.
- No hay administración de cuentas: las cuentas reales las crearía el colegio, y falta esa pantalla.

Para el detalle de cada decisión, ver [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).
