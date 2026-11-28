# Wiñay

**Wiñay** ("crecer", en kichwa) es una plataforma educativa que convierte la foto del cuaderno, libro, ficha o PDF de un docente en un **videojuego educativo** que sus estudiantes juegan desde el celular. Incluye la vida escolar alrededor del juego: cursos, tareas, seguimiento de cada estudiante y un canal de ayuda con el psicólogo del colegio.

Este repositorio contiene el **Módulo 13 — Wiñay SCAN AI** y todo lo que lo rodea.

## Pruébalo

| Qué | Dónde |
| --- | --- |
| **Aplicación completa** (cuentas, IA, juegos, tareas) | https://winay-jade.vercel.app |
| **Demostración sin cuenta** (juegos y app del estudiante con datos de ejemplo) | https://winay-jade.vercel.app/demo.html |
| Código | https://github.com/Josue-Chango/edutech26-t2-jaguartech |

Para entrar a la aplicación completa:

- **Docente:** "Soy docente", con `docente@winay.demo`.
- **Psicólogo:** "Soy psicólogo o psicóloga", con `psicologia@winay.demo`.
- **Estudiante:** "Soy estudiante", código de curso `DEMO5A`, elegir a Amaru.

Las contraseñas y el PIN no se publican en el repositorio: los tiene el equipo.

## El problema

Muchos estudiantes tienen poca motivación, les cuesta mantener la atención y se enfrentan con poca confianza a contenidos que sienten largos, abstractos o difíciles. La enseñanza tradicional suele dar la retroalimentación tarde y con actividades poco interactivas, y eso lleva a postergar, frustrarse y rendir menos.

## La solución

Wiñay transforma el material que el docente **ya tiene** en micro-retos jugables, con retroalimentación inmediata y seguimiento del progreso de cada estudiante.

1. **El docente fotografía su cuaderno.** La IA lee la página, la ordena en conceptos, ejercicios y objetivos, y marca lo que no se lee en vez de inventarlo.
2. **El docente revisa y confirma** el contenido.
3. **La IA genera un juego** con ese contenido: escape room, búsqueda del tesoro, rompecabezas, carreras, simulaciones y hasta 15 tipos más.
4. **El docente lo prueba, lo edita** (puede añadir o quitar retos) **y lo publica** en su curso. Nada llega a los estudiantes sin su aprobación.
5. **El estudiante juega** desde el celular, gana experiencia y monedas, y la plataforma registra qué conceptos le cuestan.

## Qué puede hacer cada uno

- **Docente:** materiales y juegos, cursos con código y PIN para sus estudiantes, tareas con entregas y nota, seguimiento por estudiante (actividad, temas difíciles, errores frecuentes) y derivación al psicólogo.
- **Estudiante:** juegos de su curso, misiones, avatar y tienda, tareas para entregar con fotos, y un botón para pedir ayuda.
- **Psicólogo:** una bandeja con una tarjeta por estudiante, que reúne lo que pidió el estudiante y lo que derivó su docente, con estado y notas privadas.
- **Avisos:** cada cuenta tiene su campana. Los avisos que dependen del reloj (recordatorios de tareas, resumen semanal, insistir si nadie abre un pedido de ayuda) los reparte **n8n**.

Reglas que el sistema hace cumplir: la IA no inventa lo que no se lee, la IA solo produce datos (nunca código), nada se publica sin revisión del docente y los juegos evalúan conocimiento, no rapidez.

## Cómo está hecho

![Arquitectura](docs/arquitectura.png)

| Parte | Tecnología |
| --- | --- |
| Interfaz | React 19 + Vite, pensada primero para celular |
| Servidor | Node.js 24 + Fastify (TypeScript) |
| Base de datos | PostgreSQL (Neon en producción; PGlite embebido en desarrollo) |
| Fotos | Vercel Blob, privado |
| IA | OpenCode Go con `deepseek-v4.1-flash`; Claude (Anthropic) como alternativa |
| Automatización | n8n (flujo WF16 de avisos y recordatorios) |
| Publicación | Vercel (también preparado para Netlify) |

El detalle de cada tecnología está en [TECNOLOGIAS.md](TECNOLOGIAS.md) y el diseño completo en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Ejecutarlo en tu equipo

Requiere Node.js 24 o superior.

```powershell
cd app
npm install
npm run servidor:simulada   # servidor en modo demostración, sin IA
npm run web                 # interfaz en http://localhost:5191
```

Las cuentas de prueba se crean solas y quedan escritas en `app/datos/CUENTAS-DEMO.md`. Para usar la IA real, copia `.env.example` como `.env`, pon tu clave en `OPENCODE_API_KEY` y arranca con `npm run servidor`.

Pruebas automáticas (137; no llaman a la IA real):

```powershell
npm run pruebas
```

Cómo publicar en Vercel o en Netlify: [app/README.md](app/README.md).

## Estado

- **Funciona en línea:** cuentas por rol, cursos, tareas con entregas, seguimiento, bandeja del psicólogo, avisos, subida de fotos y lectura de cuadernos con IA real.
- **Con n8n real:** el flujo WF16 de avisos y recordatorios, probado de punta a punta.
- **Por comprobar:** la creación de juegos con el modelo actual en producción, la lectura de cuadernos escritos a mano y el flujo WF15.
- **Pendiente:** administración de cuentas para el colegio y la fase 3 (multijugador, batallas y mundo 3D).

Los fallos encontrados en las pruebas de la primera versión y cómo se corrigieron están en [docs/Fallos_V1/Fallos por mejorar.md](docs/Fallos_V1/Fallos%20por%20mejorar.md).

## Qué hay en cada carpeta

| Carpeta o archivo | Contenido |
| --- | --- |
| [app/](app/README.md) | La aplicación: servidor, interfaz, pruebas y publicación en Vercel y Netlify |
| [docs/](docs/ARQUITECTURA.md) | Arquitectura, funcionalidades, documentación técnica, pitch y capturas |
| [n8n/](n8n/README.md) | Flujos de n8n: WF16 "Avisos y recordatorios" (en uso) y WF15 "Generador de juegos" (diseñado) |
| [scan-ai/](scan-ai/) | Esquemas de datos, catálogo de plantillas de juego, modelo de base de datos y validador |
| [data/](data/README.md) | Datos de ejemplo y de dónde salen |
| [TECNOLOGIAS.md](TECNOLOGIAS.md) | Las tecnologías del proyecto, explicadas |
| [AI_USAGE.md](AI_USAGE.md) | Cómo se usó la IA para construirlo y cómo la usa el producto |
| [PRIOR_WORK.md](PRIOR_WORK.md) | Qué existía antes y qué es de terceros |
| [.env.example](.env.example) | Variables de entorno, sin valores reales |

## Licencia

[MIT](LICENSE).
