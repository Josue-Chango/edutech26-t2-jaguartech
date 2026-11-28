# Wiñay

Plataforma educativa que convierte los cuadernos, libros, fichas y PDF de un docente en videojuegos que sus estudiantes juegan para aprender. Este repositorio contiene el **Módulo 13 — Wiñay SCAN AI** y la vida escolar que lo rodea.

## Qué hace

- **Docente:** sube fotos o PDF de su material, revisa lo que se leyó, genera un juego, lo edita, lo prueba y lo publica en su curso. Además lleva sus cursos, tareas con entregas y el seguimiento de cada estudiante.
- **Estudiante:** entra con el código de su curso y un PIN, juega, gana experiencia, personaliza su avatar, entrega tareas y puede pedir ayuda.
- **Psicólogo:** recibe los avisos de ayuda y ve el seguimiento de los estudiantes del colegio.
- **Avisos (campana):** cada cuenta recibe los suyos. Los que dependen del reloj los reparte n8n.

Reglas que el diseño hace cumplir: la IA no inventa lo que no se lee, nada se publica sin que el docente lo revise, la IA solo produce datos (nunca código) y los juegos evalúan conocimiento, no rapidez.

## Ponerlo en marcha

Requiere Node 24 o superior.

```powershell
cd app
```

```powershell
npm install
```

Hacen falta dos procesos, cada uno en su terminal:

```powershell
npm run servidor:simulada
```

```powershell
npm run web
```

Y abrir http://localhost:5191. Las cuentas de prueba se crean solas y quedan escritas en `app/datos/CUENTAS-DEMO.md`.

`servidor:simulada` es el **modo de demostración**: no usa IA (devuelve un cuaderno de fracciones de ejemplo y genera los juegos por reglas). Para la lectura real, copia `.env.example` como `.env`, pon una clave de IA (`ANTHROPIC_API_KEY` para Claude o `GROQ_API_KEY` para Groq) y arranca con `npm run servidor`.

Comprobaciones (133 pruebas; no llaman a la IA real):

```powershell
npm run pruebas
```

## En línea

La aplicación completa está publicada en **https://winay-demo.netlify.app**, con cuentas reales de docente, psicólogo y estudiante. En `/demo.html` hay una demostración que no pide cuenta. Cómo está montada, en [app/README.md](app/README.md).

## Qué resuelven la IA y n8n

- **La IA** resuelve el corazón del problema: leer la foto de un cuaderno y convertirla en un juego. Sin ella, el docente tendría que escribir cada juego a mano. Funciona con dos proveedores, con las mismas instrucciones y las mismas reglas: Claude (Anthropic) o modelos abiertos servidos por Groq. **Ejecutada de verdad con Groq**: una página de prueba sobre el ciclo del agua (texto con tipografía que imita letra a mano, no un cuaderno fotografiado) se leyó en 12 segundos y de ella salió un juego en 60 segundos; de 6 desafíos pedidos, el validador del servidor dejó pasar 3 y descartó el resto. Con Claude no se ha ejecutado, y falta probar con fotos de cuadernos reales.
- **n8n** se ocupa de lo que depende del tiempo y de otros canales: avisar al psicólogo cuando un estudiante pide ayuda e insistir si nadie lo abre, recordar las tareas que vencen y enviar a cada docente su resumen semanal. **Está ejecutado y comprobado** con n8n real. Detalle en [n8n/README.md](n8n/README.md).

## Qué hay en cada carpeta

| Carpeta o archivo | Contenido |
| --- | --- |
| [app/](app/README.md) | La aplicación: servidor (Fastify + PostgreSQL embebido), interfaz (React) y pruebas |
| [docs/](docs/ARQUITECTURA.md) | Diseño y arquitectura, con lo que está comprobado y los límites conocidos |
| [n8n/](n8n/README.md) | Workflows de n8n: WF16 "Avisos y recordatorios" (en uso) y WF15 "Generador de juegos desde cuadernos" (diseñado) |
| [scan-ai/](scan-ai/) | Esquemas de datos, catálogo de plantillas de juego, modelo de base de datos y validador |
| [data/](data/README.md) | Qué datos usa el proyecto y de dónde salen |
| [.env.example](.env.example) | Variables de entorno, sin valores reales |
| [PRIOR_WORK.md](PRIOR_WORK.md) | Qué existía antes y qué es de terceros |
| [AI_USAGE.md](AI_USAGE.md) | Cómo se usó la IA para construirlo y cómo la usa el producto |

## Estado

Construido y probado: subida y revisión de materiales, 15 plantillas de juego, simulaciones, versiones por grado, tienda y avatar, buzón de ayuda, cuentas por rol, cursos, tareas y seguimiento.

Con n8n real: el workflow WF16 de avisos y recordatorios, importado y ejecutado de punta a punta.

Con IA real (Groq): leer una página y generar un juego, de punta a punta.

Sin probar todavía: fotos de cuadernos reales escritos a mano, la IA con Claude (hace falta su clave) y el workflow WF15, que dirige la lectura desde n8n. Falta la administración de cuentas reales y la fase 3 (multijugador, batallas, mundo 3D). El detalle está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Licencia

[MIT](LICENSE).
