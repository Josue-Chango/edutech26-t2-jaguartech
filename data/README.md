# Datos

Wiñay no parte de ningún conjunto de datos externo y este repositorio **no contiene datos de personas reales**.

## Datos de ejemplo (incluidos)

| Dónde | Qué es | Origen |
| --- | --- | --- |
| [../scan-ai/schemas/ejemplos/](../scan-ai/schemas/ejemplos/) | Un cuaderno de fracciones de 5.º EGB ya leído y el juego que sale de él | Escritos a mano para este proyecto |
| `app/servidor/bd.ts` (datos iniciales) | Un docente, una psicóloga, un curso y tres estudiantes de demostración (Amaru, Sisa, Killa) | Inventados; no corresponden a nadie |

El modo de demostración (`npm run servidor:simulada`) usa ese cuaderno de fracciones en lugar de leer lo que se sube.

## Datos que se crean al usar la aplicación (no incluidos)

Se guardan en `app/datos/` (o `app/datos-demo/` en la vista previa). Esas carpetas están excluidas del repositorio.

| Qué | Dónde |
| --- | --- |
| Base de datos (PostgreSQL embebido): cuentas, cursos, materiales, juegos, partidas, tareas, avisos de ayuda, notas de seguimiento | `bd/` |
| Fotos subidas por docentes y estudiantes, sin metadatos | `archivos/` |
| Cuentas de prueba con sus claves aleatorias | `CUENTAS-DEMO.md` |

Para empezar de cero basta con borrar la carpeta de datos: se vuelve a crear al arrancar.

## Forma de los datos

- Modelo de la base de datos: [../scan-ai/db/modelo-datos.sql](../scan-ai/db/modelo-datos.sql) y las migraciones numeradas de `../scan-ai/db/migraciones/`.
- Contenido leído de un material y forma de un juego: los esquemas de [../scan-ai/schemas/](../scan-ai/schemas/).

## Cuidado con datos reales

La aplicación maneja datos de menores (nombres, resultados, entregas y avisos al psicólogo). Antes de usarla con estudiantes reales hacen falta, como mínimo, la administración de cuentas del colegio, copias de seguridad y el permiso de las familias. Contraseñas y PIN se guardan solo como huella, nunca legibles.
