# CONTEXTO-Y-FRAMEWORK · Guía de contextualización del proyecto

> Documento generado para poner en contexto a cualquier persona (o agente) que llegue al
> repositorio. No modifica nada del proyecto: solo describe qué es, qué usa, cómo fluye,
> cómo está organizado y **qué framework conviene usar para seguir trabajando**.

---

## 1. Qué es este proyecto

**Wiñay** ("crecer", en kichwa) — Módulo 13 · **Wiñay SCAN AI**, del equipo **JaguarTech** (edutech26 T2).

Es una plataforma educativa que convierte la **foto de un cuaderno, libro, ficha o PDF de un
docente** en un **videojuego educativo** que sus estudiantes juegan desde el celular. Incluye
toda la vida escolar alrededor: cursos, tareas, seguimiento por estudiante y un canal de ayuda
con el psicólogo del colegio (DECE).

**Flujo central (5 pasos):**

1. El docente fotografía su cuaderno → la IA lee la página, la ordena en bloques y marca lo
   ilegible en vez de inventarlo.
2. El docente **revisa y confirma** el contenido extraído.
3. La IA **genera un juego** (escape room, carreras, rompecabezas, simulaciones… 15 plantillas).
4. El docente lo prueba, lo edita y lo **publica** en su curso. Nada llega a estudiantes sin
   su aprobación (la aprobación se ata al contenido exacto con huella `sha256`).
5. El estudiante **juega** desde el celular, gana XP y monedas, y la plataforma registra qué
   conceptos le cuestan (aprendizaje adaptativo).

**Roles:** Docente · Estudiante · Psicólogo (bandeja DECE) · Avisos repartidos por n8n.

**Reglas de oro del producto** (impuestas en 4 capas: esquema, base de datos, workflow y API):

- La IA **escribe datos, nunca código** (produce JSON contra `juego.schema.json`).
- La IA **no inventa**: lo ilegible se marca y queda vacío.
- Nada se publica **sin revisión del docente**.
- Los juegos evalúan **conocimiento, no rapidez** (el tiempo pesa ≤ 0.2 en la puntuación).

---

## 2. Stack completo — qué usa

| Capa | Tecnología | Versión | Dónde |
| --- | --- | --- | --- |
| Runtime | Node.js (ejecuta TypeScript directamente, sin compilar) | ≥ 24 | `app/package.json` (`engines`) |
| Lenguaje | TypeScript en TODO el código (servidor, web, compartido, pruebas) | 7 | todo |
| Backend | **Fastify** + `@fastify/multipart` | 5 / 10 | `app/servidor/` |
| Frontend | **React** + **Vite** + `@vitejs/plugin-react` | 19 / 8 / 6 | `app/web/` |
| Base de datos | PostgreSQL (Neon en producción; **PGlite** embebida en desarrollo y pruebas) | — | `app/servidor/bd.ts`, `bd-nube.ts` |
| Migraciones | SQL numerado, se aplican solas al arrancar | — | `scan-ai/db/migraciones/002–008` |
| Imágenes | `sharp` (reduce, quita metadatos, mide legibilidad) | 0.35 | `app/servidor/imagenes.ts` |
| Validación | `ajv` + `ajv-formats` (JSON Schema de lo que devuelve la IA) | 8 | `scan-ai/schemas/` |
| PDF | `pdfjs-dist` (convierte PDF a imágenes **en el navegador**, el servidor nunca abre PDFs) | 6 | `app/web/src/pdf.ts` |
| Archivos | Vercel Blob (privado) / Netlify Blobs / carpeta local | — | `app/servidor/almacen.ts` |
| IA | **OpenCode Go** (`deepseek-v4.1-flash`) — proveedor en uso · Claude `claude-opus-5-5` (SDK oficial, compila pero sin ejecutar) · Modo demo `simulada.ts` (por reglas, sin IA) | — | `app/servidor/ia/`, `app/servidor/juegos/` |
| Automatización | **n8n** — WF16 avisos/recordatorios (en uso, probado real) y WF15 generador (diseñado, sin ejecutar real) | — | `n8n/` |
| Pruebas | `node:test` nativo — 137 pruebas que levantan el servidor completo en memoria, sin IA real | — | `app/pruebas/` (19 archivos) |
| Lint de tipos | `tsc --noEmit` (servidor y web) — `npm run revisar` | — | — |
| Validador de diseño | Python `validar.py` (coherencia esquemas ↔ catálogo ↔ BD ↔ workflow) | — | `scan-ai/herramientas/` |
| Tipografías | Baloo 2 y Nunito (`@fontsource-variable`, embebidas) | 5 | `app/web/` |
| Despliegue | **Vercel** (producción: winay-jade.vercel.app) · Netlify (winay-demo.netlify.app) · GitHub Pages (solo demo) | — | `vercel.json`, `app/netlify.toml`, `.github/workflows/` |

### Cómo correrlo

```powershell
cd app
npm install
npm run servidor:simulada   # servidor en modo demo, sin IA (puerto 5190)
npm run web                 # interfaz en http://localhost:5191
npm run pruebas             # 137 pruebas
npm run revisar             # tipos
```

Variables de entorno clave (ver `.env.example`): `OPENCODE_API_KEY` (IA), `ANTHROPIC_API_KEY`,
`WINAY_IA` (`simulada`/`opencode`/`claude`), `WINAY_PUERTO_API`, `WINAY_TOKEN_INTERNO`
(habilita rutas `/internal` para n8n), `WINAY_N8N_URL`, `WINAY_TOKEN_N8N`, `WINAY_EMERGENCIAS`,
`WINAY_DATOS`. En producción: `DATABASE_URL` (Neon), `BLOB_READ_WRITE_TOKEN`.

---

## 3. Arquitectura

```mermaid
flowchart LR
  D[Docente] -->|fotos y PDF| API[Backend Fastify<br/>API + validadores]
  E[Estudiante] -->|juega| API
  P[Psicólogo] -->|bandeja| API
  API --> BD[(PostgreSQL<br/>Neon / PGlite)]
  API --> BLOB[(Archivos privados<br/>Vercel/Netlify Blob)]
  API -->|webhook| N8N[n8n · WF15 y WF16]
  N8N -->|rutas /internal| API
  N8N -->|visión y JSON estructurado| IA[OpenCode Go / Claude]
  W[Interfaz React + Vite<br/>motor de juegos en cliente] -->|/api| API
```

**Reparto de responsabilidades:**

- **Backend (Fastify)** — dueño de los datos y de todas las reglas: valida archivos, prepara
  páginas para la IA, valida lo que la IA devuelve con Ajv, calcula legibilidad, guarda, y es
  el único que cambia estados. En una partida decide el **servidor**, no el navegador.
- **IA** — lee, estructura, propone y redacta desafíos. Solo produce datos; no decide estados
  ni publica.
- **n8n** — orquesta lo que depende del reloj y de canales externos. Nunca escribe directo en
  la BD; habla con el backend por `/internal` protegidas con `WINAY_TOKEN_INTERNO`.
  - **WF16 (en uso):** aviso al psicólogo, recordatorios de tareas, resumen semanal, reintentos.
  - **WF15 (diseñado):** generador de juegos por tramos A (leer), B (generar/validar),
    C (publicar); contratos de IA servidos por el backend en `/internal/scan/ia/contratos`.
- **Motor de juegos (cliente)** — `app/web/src/juego/` interpreta el JSON del juego. Mismo
  motor en la vista previa del docente y en la partida del estudiante. 11 mecánicas
  (`juego/mecanicas/`) × 15 plantillas programadas (`juego/plantillas/`). Hecho con
  HTML/CSS/SVG **sin motor 2D** (Phaser quedó como idea de diseño, no como código).
- **Compartido** — `app/compartido/`: contrato de la API (`api.ts`, `api-juegos.ts`), forma de
  un juego (`juego.ts`), evaluación de respuestas (`evaluar.ts`) y modelos de simulación
  (`modelos.ts`). Lo usan servidor y navegador **a la vez**, para que una respuesta nunca se
  califique distinto en cada lado.

**Modelo de datos:** dos esquemas PostgreSQL — `winay_core` (cuentas, usuarios, cursos,
avisos) y `winay_scan` (materiales, juegos, partidas, tareas, seguimiento). Modelo completo en
`scan-ai/db/modelo-datos.sql`, con restricciones que respaldan las reglas (p. ej. el disparador
`juego_aprobado_por_su_docente`).

**Estados:** material `subido → analizando → contenido_por_confirmar → contenido_confirmado`
(+ `requiere_imagen_clara`, `error_analisis`); juego `generando → en_revision → aprobado →
publicado` (+ `generacion_fallida`, `archivado`). Editar un juego aprobado lo devuelve a
revisión.

**API (resumen):**

- Docente: `/api/scan/materiales…`, `/api/scan/juegos…` (subir, analizar, confirmar, generar,
  editar, variantes, aprobar/publicar), `/api/escuela…` (cursos, tareas, seguimiento).
- Estudiante: `/api/aula/juegos`, `/api/partidas…` (jugar, intentos, terminar), `/api/bienestar` solo psicólogo.
- Internas solo para n8n: `/internal/scan/…`, `/internal/avisos/pendientes`, `/internal/notificaciones`, `/internal/world/actividades`.

---

## 4. Mapa de carpetas — dónde está cada cosa

```
edutech26-t2-jaguartech/
├── app/                        ← TODA la aplicación (el 90 % del código vive aquí)
│   ├── compartido/   (9 ts)    ← contratos API, forma de juego, evaluar.ts, modelos de simulación
│   ├── servidor/    (35 ts)    ← Fastify: rutas-*, bd, imagenes, cuentas, escuela, bienestar,
│   │   ├── ia/                 ←   proveedores IA: opencode.ts (en uso), claude.ts, simulada.ts,
│   │   │                          contratos.ts (instrucciones por tarea), compatible.ts
│   │   └── juegos/             ←   generar (reglas.ts / claude.ts), validador, partidas, reparar
│   ├── web/src/   (118 ts/tsx) ← ~24.700 líneas, la mayor parte del proyecto
│   │   ├── pantallas/          ← docente: Inicio, Biblioteca, Material, Revision, Cursos,
│   │   │                          Tareas, Estudiantes, Seguimiento, Perfil, Entrar
│   │   ├── material/ juegos/ revision/  ← subir/editar páginas, editor de juegos, revisión IA
│   │   ├── juego/              ← MOTOR: Reproductor, escena, escenarios + mecanicas/ (11) +
│   │   │                          plantillas/ (15)
│   │   ├── estudiante/         ← app del estudiante: Inicio, Mundo, Partida, Tienda, avatar,
│   │   │                          Tareas, Ayuda, Resultado
│   │   ├── bienestar/          ← psicólogo: Bandeja, Ficha, Estudiantes, GraficoActividad
│   │   ├── componentes/        ← Campana (avisos), Dialogo, Ilustraciones, Iconos…
│   │   └── tema.css / estilos.css / textos.ts / rutas.ts / api.ts
│   ├── pruebas/     (19 ts)    ← 137 pruebas node:test + sembrar-demo, medir-nitidez
│   ├── vercel/ netlify/ nube/  ← adaptadores de despliegue (funcion.ts, api.mts, bd-nube)
│   ├── vite.config.ts (+ netlify/pages) · package.json
├── scan-ai/                    ← diseño de datos: schemas/ (contenido-extraido, juego,
│                                  catalogo-plantillas, ejemplos), db/ (modelo-datos.sql,
│                                  migraciones/002–008), herramientas/validar.py
├── n8n/                        ← WF16-avisos (JSON + n8n-cloud), README, arrancar-local.mjs
│                                  (WF15 está citado en docs; el JSON vive en el historial/diseño)
├── docs/                       ← ARQUITECTURA.md (diseño completo), FUNCIONALIDADES.md,
│                                  arquitectura.png, pitch, PDF técnico, capturas, Fallos_V1/
├── data/                       ← CSV de ejemplo (estudiantes, docentes, notas, horarios…)
├── TECNOLOGIAS.md · AI_USAGE.md · PRIOR_WORK.md · README.md · .env.example
└── CONTEXTO-Y-FRAMEWORK.md     ← este documento
```

**Distribución real del código:** interfaz `app/web/src` ≈ 118 archivos / ~24.700 líneas ·
servidor `app/servidor` ≈ 35 archivos / ~6.000 líneas · compartido 9 archivos / ~1.700 líneas ·
pruebas 19 archivos. **La mayoría del proyecto es la interfaz React.**

---

## 5. Framework — qué usa el proyecto y qué conviene usar

### 5.1 En qué framework está hecho HOY (la respuesta corta)

El proyecto **ya está construido sobre dos frameworks**, y la mayoría del código está en uno:

| Parte | Framework | Alcanza |
| --- | --- | --- |
| **Interfaz (la mayoría del código)** | **React 19** + **Vite 8** | `app/web/src` completo: pantallas, motor de juego, estudiante, psicólogo |
| **Servidor** | **Fastify 5** (TypeScript puro en Node 24) | `app/servidor` completo: API, BD, IA, archivos |
| Todo lo demás | **Sin framework** — hecho a mano | Enrutado propio por hash (`rutas.ts`, sin react-router), motor de juegos propio (HTML/CSS/SVG), evaluación de respuestas propia, sin ORM (SQL directo), sin librería de estado |

Es decir: **TypeScript + React (frontend) + Fastify (backend) + PostgreSQL** es el "framework"
donde está la mayoría de las cosas. Para *seguir trabajando* tal como está, eso es lo que hay
que dominar: React con Vite, Fastify, y los contratos de `app/compartido/`.

### 5.2 Si buscas UN framework que contenga casi todo (respuesta completa)

Si la pregunta es "¿existe un framework donde quepa la mayoría del proyecto — interfaz, API,
despliegue — en un solo lugar?", la respuesta para este proyecto es:

> **Recomendación: Next.js (App Router).** Es el único framework full-stack que cubre
> simultáneamente lo que hoy requieren dos frameworks separados + tres adaptadores de
> despliegue, y es nativo del hosting que ya usan (Vercel).

Por qué encaja con **este** proyecto en particular:

| Necesidad del proyecto | Hoy | Con Next.js |
| --- | --- | --- |
| Interfaz React 19 | Vite + React | ✅ React 19 nativo, casi el mismo código |
| API JSON (rutas `/api/...`) | Fastify | ✅ Route Handlers (`app/api/*/route.ts`) |
| Subida de archivos | `@fastify/multipart` | ✅ Route handlers + FormData nativo |
| Despliegue | 3 adaptadores hechos a mano (`vercel/`, `netlify/`, `nube/comun.ts`) | ✅ Un solo despliegue; Vercel lo soporta de fábrica (Netlify también) |
| Trabajos de IA en segundo plano (`waitUntil`) | `@vercel/functions` | ✅ `after()` / Server Actions |
| Clientes IA | SDKs directos | ✅ Igual (o Vercel AI SDK opcional) |
| Motor de juegos cliente | React puro | ✅ Igual (client components) |
| PostgreSQL + migraciones | SQL crudo + PGlite | ⚠️ Fuera del framework; se mantiene igual (opcional: Drizzle) |
| n8n (WF15/WF16) | webhooks a `/internal` | ⚠️ Fuera del framework; se mantiene igual |
| Imágenes con `sharp` | servidor | ✅ igual (server-side) |

**Alternativas evaluadas y por qué no van primero:**

- **React Router 7 / TanStack Start** — cubren algo parecido, pero la integración con Vercel
  y el ecosistema de este equipo ya es de Vercel/Next; menos recorrido documentado para este caso.
- **SvelteKit / Nuxt** — obligarían a reescribir ~24.700 líneas de React que hoy funcionan.
  Descartado.
- **Phaser 3 / React Three Fiber** — no son framework de aplicación sino de juego; solo
  tendrían sentido para la fase 3 (mundo 3D, batallas) y el diseño ya lo contempla como opción.

### 5.3 Recomendación pragmática (lo que yo haría)

1. **Para seguir trabajando ya:** NO migrar. El stack actual (React+Vite / Fastify / Postgres)
   funciona, tiene 137 pruebas y el proyecto ya está publicado en Vercel. La migración a
   Next.js toca el enrutado, los tres adaptadores de despliegue y el arranque del servidor
   (Netlify corre el mismo Fastify como función) — es semanas de trabajo con riesgo de
   romper reglas que hoy están en 4 capas.
2. **Para organizarse mejor sin migrar:** la organización "framework" que el proyecto ya
   pide es la que existe: `compartido` (contratos) → `servidor` (reglas) → `web` (pantallas).
   Trabajar siempre de afuera hacia adentro: tocar una regla ⇒ `servidor/` + su prueba en
   `pruebas/`; tocar una pantalla ⇒ `web/src/`; tocar un dato que viaja ⇒ `compartido/` + ambos.
3. **Si se decide migrar a Next.js:** hacerlo por incrementos — primero rutas API
   (Route Handlers), luego pantallas docente, luego estudiante — manteniendo
   `app/compartido/` intacto, porque es el contrato que hace que todo siga encajando.
4. Fase 3 (multijugador, torneos, 3D): ahí sí evaluar **WebSocket con salas** (el diseño ya lo
   pide) y opcionalmente Phaser/R3F para las 3 plantillas restantes. Eso no depende del
   framework de aplicación.

**Decisión final sugerida:** quedarse con **React 19 + Vite + Fastify** como framework de
trabajo del día a día (es donde está el 100 % del código hoy) y tratar **Next.js como la
opción de consolidación** si algún día se quiere un solo artefacto de despliegue. Cualquiera de
las dos rutas mantiene PostgreSQL, n8n y los proveedores de IA exactamente como están.

---

## 6. Estado del proyecto (para saber dónde retomar)

**Funcionando en línea:** cuentas por rol, cursos, tareas con entregas, seguimiento, bandeja
del psicólogo, avisos (WF16 con n8n real), subida de fotos y lectura de cuadernos con IA real.

**Por comprobar:** creación de juegos con la IA actual en producción, lectura de letra
manuscrita, flujo WF15 en n8n real (WF16 sí se ejecutó).

**Pendiente:** administración de cuentas para el colegio (registro, recuperar contraseña,
cierre por inactividad) y la **fase 3**: multijugador, torneos, batallas y mundo 3D
(plantillas restantes: aventura 3D, defensa de torres, batalla de conocimientos).

**Límites conocidos relevantes:** los juegos llegan completos al navegador (un técnico podría
leer las respuestas), el bloqueo por intentos fallidos vive en memoria, solo 3 plantillas
tienen ilustración rica propia, y el modo demo genera por reglas (poca variedad de
simulaciones: solo fracciones).

**Referencias maestras:** `docs/ARQUITECTURA.md` (diseño íntegro) · `TECNOLOGIAS.md`
(tecnologías explicadas) · `app/README.md` (arranque y despliegue) · `AI_USAGE.md` ·
`docs/FUNCIONALIDADES.md` · `docs/Fallos_V1/Fallos por mejorar.md`.
