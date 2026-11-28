# Trabajo previo

## Qué existía antes

Nada de código. Wiñay se empezó desde cero en este repositorio el 27 de noviembre de 2026. Lo único anterior era la especificación escrita del "Módulo 13 — Wiñay SCAN AI" (la idea, los 18 tipos de juego y las reglas que debía cumplir), que sirvió de punto de partida.

No se reutilizó código de otros proyectos propios ni de versiones anteriores.

## Qué es de terceros

Todo lo demás son bibliotecas de código abierto, instaladas con npm y sin modificar. La lista completa y sus versiones están en [app/package.json](app/package.json). Las principales:

| Biblioteca | Para qué se usa |
| --- | --- |
| Fastify y @fastify/multipart | Servidor y subida de archivos |
| PGlite (PostgreSQL embebido) | Base de datos en desarrollo y pruebas |
| sharp | Preparar las imágenes y medir su legibilidad |
| Ajv | Validar que los juegos cumplen el esquema |
| @anthropic-ai/sdk | Llamar a Claude para leer materiales y generar juegos |
| React y Vite | Interfaz web |
| pdfjs-dist | Convertir PDF en imágenes en el navegador |
| Baloo 2 y Nunito (Fontsource) | Tipografías |

## Material de referencia

- [app/web/referencia/](app/web/referencia/) contiene una imagen de una aplicación móvil que se usó solo como referencia de estilo visual. No forma parte del producto y no se muestra en él.
- Las ilustraciones de los juegos, el avatar y los iconos están dibujados con código (SVG y CSS) para este proyecto; no se tomaron de bancos de imágenes.

## Datos

No se parte de ningún conjunto de datos previo. Ver [data/README.md](data/README.md).
