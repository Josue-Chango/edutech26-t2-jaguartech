# Wiñay · aplicación (fases 0, 1 y 2 de SCAN AI)

El docente sube sus materiales, revisa lo que se leyó, genera un juego, lo edita, lo prueba y lo publica en su aula; el estudiante lo juega y gana experiencia. El diseño completo y los límites conocidos están en [../docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md).

## Ponerla en marcha

Requiere Node 24 o superior.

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

Y abrir http://localhost:5191.

La aplicación pide iniciar sesión. En modo de demostración, las cuentas de prueba (docente, psicóloga y estudiantes) se crean solas la primera vez, con claves aleatorias, y quedan escritas en `datos/CUENTAS-DEMO.md` (o `datos-demo/CUENTAS-DEMO.md` en la vista previa).

`servidor:simulada` arranca en **modo de demostración**: no lee los materiales (devuelve siempre un cuaderno de fracciones de ejemplo) y genera los juegos por reglas, sin IA. Sirve para recorrer la aplicación sin clave, y la interfaz lo avisa.

Para entrar como estudiante: pestaña "Estudiante", o http://localhost:5191/#/estudiante. La bandeja del psicólogo está en http://localhost:5191/#/bienestar (sin control de acceso: solo para demostración).

Para lectura real, define la clave de la API de Claude en la variable de entorno `ANTHROPIC_API_KEY` y arranca con `npm run servidor`. Sin clave y sin modo de demostración, el botón "Analizar" queda desactivado con una explicación.

## Comprobaciones

```powershell
npm run pruebas
```

```powershell
npm run revisar
```

Las pruebas levantan el servidor completo en memoria (PostgreSQL embebido incluido) y no llaman a la IA real.

## Cómo está organizado

| Carpeta | Contenido |
| --- | --- |
| `compartido/api.ts`, `api-juegos.ts` | Contrato entre servidor e interfaz: tipos y lista de rutas |
| `compartido/juego.ts`, `evaluar.ts`, `modelos.ts` | Forma de un juego, la función que decide si una respuesta es correcta y los modelos de simulación (los usan servidor y navegador) |
| `servidor/` | API (Fastify), base de datos, imágenes, análisis y revisión |
| `servidor/ia/` | Lectura de materiales: instrucciones y esquemas de la IA, cliente de Claude y modo de demostración |
| `servidor/juegos/` | Generar (IA o reglas), validar, editar, publicar y partidas |
| `web/src/` | Interfaz del docente; `juego/` es el motor que interpreta un juego; `estudiante/` son las pantallas de quien juega |
| `pruebas/` | Pruebas del servidor y utilidades (`sembrar-demo.ts`, `medir-nitidez.ts`) |

La base de datos es PostgreSQL. En desarrollo corre embebida (PGlite) y ejecuta el mismo `../scan-ai/db/modelo-datos.sql` que usará producción. Los datos quedan en `datos/` (o `datos-demo/` en la vista previa).

## Variables de entorno

| Variable | Para qué |
| --- | --- |
| `ANTHROPIC_API_KEY` | Clave de Claude. Nunca se guarda en el código ni llega al navegador |
| `OPENCODE_API_KEY` | Clave de OpenCode Go (modelos GLM): la IA que lee y genera. Si también hay `ANTHROPIC_API_KEY`, se usa Claude salvo que se elija con `--ia=` o `WINAY_IA` |
| `WINAY_IA` | `simulada` fuerza el modo de demostración; `claude` usa un perfil guardado con `ant auth login` |
| `WINAY_PUERTO_API` | Puerto del servidor (5190 por defecto) |
| `WINAY_EMERGENCIAS` | Teléfonos que muestra la pantalla de pedir ayuda, como JSON: `[{"nombre":"Emergencias","telefono":"911"}]` |
| `WINAY_DATOS` | Carpeta de datos |
| `WINAY_TOKEN_INTERNO` | Secreto para las rutas `/internal` que usa n8n. Sin él, esas rutas no existen |
| `WINAY_N8N_URL`, `WINAY_TOKEN_N8N` | Si se definen, n8n reparte los avisos y recordatorios (WF16) y, con la IA real, dirige el análisis (WF15). Ver [../n8n/README.md](../n8n/README.md) |

## Publicada en Netlify

La aplicación completa está en https://winay-demo.netlify.app. Allí el mismo servidor corre como funciones:

| Pieza | En tu equipo | En Netlify |
| --- | --- | --- |
| Servidor | Node (`npm run servidor`) | Función `api` (`netlify/fuente/api.mts`), que pasa cada petición al mismo servidor |
| Base de datos | PostgreSQL embebido | Netlify Database (PostgreSQL), por `servidor/bd-nube.ts` |
| Fotos | Carpeta `datos/archivos` | Netlify Blobs |
| Lectura y generación con IA | En segundo plano, en el mismo proceso | Función de segundo plano `trabajo-background` (hasta 15 minutos) |
| Avisos con n8n | Sí | Sí, con n8n corriendo aparte y apuntando al sitio (`node n8n/arrancar-local.mjs --sitio=…`); ver [../n8n/README.md](../n8n/README.md) |

Para publicar de nuevo: `npx netlify-cli deploy --prod` dentro de `app/`. El comando `npm run construir:netlify` prepara los recursos, empaqueta las funciones y compila la interfaz.

Variables en Netlify (Project configuration → Environment variables): `OPENCODE_API_KEY` (la clave de la IA; sin ella el botón "Analizar" queda desactivado), `WINAY_IA=opencode`, y `WINAY_CUENTAS_INICIALES`, que lleva las huellas de las primeras cuentas (las genera `node netlify/crear-cuentas.ts`, que deja las claves en `CUENTAS-NETLIFY.md`, fuera del repositorio).

En `/demo.html` sigue la demostración sin cuenta, con datos inventados.

## Publicada en Vercel

La aplicación completa también está en https://winay-jade.vercel.app (proyecto `winay` de Vercel):

| Pieza | En Vercel |
| --- | --- |
| Servidor | Una sola función (`vercel/funcion.ts`), hasta 5 minutos por petición |
| Base de datos | PostgreSQL de Neon (`DATABASE_URL`) |
| Fotos | Vercel Blob, privado (`BLOB_READ_WRITE_TOKEN`) |
| Trabajos de IA | En la misma función, después de responder (`waitUntil`) |

Para publicar de nuevo, dentro de `app/`: `npm run construir:vercel` y luego `npx vercel deploy --prebuilt --prod`. Variables del proyecto: `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `WINAY_IA=opencode`, `WINAY_CUENTAS_INICIALES` y `OPENCODE_API_KEY` (la clave de la IA). Lo común con Netlify está en `nube/comun.ts`.

La demostración sin servidor también se puede publicar en GitHub Pages con el flujo `.github/workflows/pages.yml` (se lanza a mano).

## Lo que aún es provisional

- **No hay registro ni administración de cuentas.** Hay inicio de sesión (`servidor/cuentas.ts`), pero las únicas cuentas son las de demostración; falta crear cuentas reales, recuperar contraseñas y cerrar sesiones por inactividad.
- **La IA real (OpenCode Go) falta probarla con una clave real.** Antes se usó Groq, retirado porque fallaba al generar juegos. Si el servicio rechaza una petición, el motivo exacto queda en el registro del servidor.
- **n8n:** el workflow de avisos (WF16) está ejecutado con n8n real. El de lectura con IA (WF15) solo está probado simulando sus llamadas.
- Los umbrales de legibilidad y de avisos de calidad son valores iniciales por calibrar.
- Los cambios de esquema van como archivos numerados en `../scan-ai/db/migraciones/` y se aplican solos al arrancar.
