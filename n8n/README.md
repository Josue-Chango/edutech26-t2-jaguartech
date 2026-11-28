# n8n en Wiñay

n8n hace en Wiñay lo que no le toca a una aplicación web: lo que depende **del reloj** y lo que sale **por otros canales**. El servidor de Wiñay sigue siendo el dueño de los datos y de las reglas.

| Workflow | Qué hace | Estado |
| --- | --- | --- |
| [WF16 — Avisos y recordatorios](WF16-avisos-y-recordatorios.json) ([versión para n8n Cloud](WF16-avisos-n8n-cloud.json)) | Avisa al psicólogo cuando un estudiante pide ayuda, insiste si nadie lo abre, recuerda a los estudiantes las tareas que vencen y envía a cada docente su resumen semanal | **Ejecutado y comprobado** en n8n 2.49 |
| [WF15 — Generador de juegos desde cuadernos](WF15-generador-juegos-desde-cuadernos.json) | Dirige la lectura del material con la IA, página por página | Diseñado; sin ejecutar (necesita la clave de la IA) |

## WF16: quién hace qué

| | Servidor de Wiñay | n8n |
| --- | --- | --- |
| Decide **a quién** y **qué** se avisa | Sí: consulta la base y aplica la privacidad | No |
| Decide **cuándo** | Solo lo inmediato: avisa a n8n cuando alguien pide ayuda | Sí: cada hora y los lunes a las 7:00 |
| **Entrega** el aviso | Lo guarda cuando n8n se lo pide | Sí: en la campana y, si el colegio lo conecta, por correo u otro canal |

Sin n8n en marcha, la aplicación sigue funcionando, pero estos cuatro avisos **no llegan**: el psicólogo solo se entera si abre su bandeja, nadie recuerda las tareas y no hay resumen semanal.

```mermaid
flowchart LR
  A[Estudiante pide ayuda] --> S[Servidor Wiñay]
  S -->|webhook winay/avisos| N[n8n · WF16]
  R1[Reloj: cada hora] --> N
  R2[Reloj: lunes 7:00] --> N
  N -->|¿qué reparto ahora?| S
  N -->|guardar aviso| S
  S --> C[Campana de cada cuenta]
  N -.->|opcional| M[Correo u otro canal]
```

Lo que cuida:

- **Privacidad.** n8n nunca recibe el mensaje del estudiante ni el motivo: solo "hay un aviso" y para quién.
- **Sin duplicados.** Cada aviso lleva una clave; si el workflow se repite, no se avisa dos veces.
- **Si n8n se cae.** Pedir ayuda funciona igual y queda en la bandeja; en la siguiente pasada de cada hora, n8n reparte lo que se perdió.
- **Secretos.** El servidor y n8n se identifican con una cabecera secreta en los dos sentidos.

## Ponerlo en marcha en este equipo

1. Copia `../.env.example` como `../.env` y rellena `WINAY_TOKEN_INTERNO`, `WINAY_TOKEN_N8N` (dos textos largos al azar) y `WINAY_N8N_URL=http://localhost:5678`.
2. Arranca el servidor de Wiñay (`npm run servidor:simulada` dentro de `app/`).
3. Arranca n8n con el workflow ya importado y activo:

```powershell
node n8n/arrancar-local.mjs
```

La primera vez descarga n8n y tarda varios minutos. Sus datos quedan en `n8n/.datos-local/`, fuera del repositorio.

Para no esperar al reloj en una demostración, se puede lanzar cada reparto a mano, con el secreto en la cabecera `x-winay-token`: un `POST` a `http://localhost:5678/webhook/winay/avisos` con cuerpo `{"que":"tareas_por_vencer"}`, `{"que":"resumen_semanal"}`, `{"que":"ayuda_sin_atender"}` o `{"que":"ayuda_nueva"}`.

## n8n para el sitio publicado

El mismo n8n puede trabajar para el sitio en línea (https://winay-demo.netlify.app) en vez de para el servidor de este equipo:

```powershell
node n8n/arrancar-local.mjs --sitio=https://winay-demo.netlify.app
```

n8n le pregunta al sitio qué avisos repartir y los guarda allí; quien entra al sitio los ve en su campana. Comprobado: aviso de ayuda a la psicóloga, recordatorio de tarea al estudiante y resumen semanal al docente.

Lo que hay que saber:

- n8n sigue corriendo en este equipo: los avisos llegan mientras esté encendido. Para tenerlo siempre activo hace falta un n8n alojado (n8n Cloud o un servidor propio).
- El sitio no puede llamar a un n8n que está en un equipo particular, así que el aviso de ayuda no sale al instante: lo recoge la pasada de cada hora.
- El secreto entre n8n y el sitio se deriva del archivo `app/netlify/.cuentas-iniciales.json` (no se sube al repositorio); no hay que configurarlo en ningún lado.

## n8n Cloud (producción)

Para que los avisos lleguen siempre, sin depender de una computadora encendida, WF16 corre en **n8n Cloud** con el archivo [WF16-avisos-n8n-cloud.json](WF16-avisos-n8n-cloud.json). Es el mismo flujo, adaptado a Cloud:

- **Sin variables de entorno.** n8n Cloud no las ofrece en el plan Starter: la dirección del sitio (`https://winay-demo.netlify.app`) va escrita en los nodos y los secretos van como **credenciales**.
- **Hora de Ecuador.** El flujo trae la zona horaria `America/Guayaquil`, así que el resumen sale los lunes a las 7:00 de Ecuador.
- **Consumo:** unas 750 ejecuciones al mes (una por hora, más la semanal y los avisos al momento). Cabe en el plan Starter (2 500 al mes).

### Pasos (una sola vez)

1. **Los dos secretos.** En `app/`, ejecuta `node netlify/secretos-n8n.mjs`. Escribe `app/netlify/.secretos-n8n.md`, que no se sube al repositorio. El sitio los calcula por su cuenta, así que no hay que ponerlos en Netlify.
2. **Crea la cuenta** en n8n Cloud. Tu instancia tendrá una dirección como `https://<nombre>.app.n8n.cloud`.
3. **Crea dos credenciales** de tipo **Header Auth** (Overview → Credentials → Create credential → Header Auth), con los nombres y valores del archivo del paso 1:
   - `Wiñay → n8n (secreto del sitio)`: Name `x-winay-token` y su valor.
   - `n8n → Wiñay (secreto interno)`: Name `x-winay-token` y su valor.
4. **Importa el flujo:** Create workflow → menú ⋯ → Import from File → `n8n/WF16-avisos-n8n-cloud.json`.
5. **Elige las credenciales** en los tres nodos que las usan: "Evento de Wiñay" (la del sitio) y "Pedir avisos pendientes" y "Guardar aviso en la campana" (la interna).
6. **Actívalo** (Publish / Active). Solo activo funciona la dirección de producción del webhook.
7. **Conecta el sitio:** en Netlify, variable `WINAY_N8N_URL` = la dirección de tu instancia (sin barra final), y vuelve a desplegar. Desde entonces, cuando un estudiante pide ayuda el sitio avisa a n8n al momento.

### Cómo comprobarlo

En n8n, abre el flujo y pulsa **Execute workflow** en "Cada hora": debe terminar en verde. Después, entra como estudiante en el sitio y pide ayuda: el aviso debe aparecer en la campana del psicólogo en pocos segundos, y en n8n verás una ejecución de "Evento de Wiñay".

## Otro canal (correo, WhatsApp, Telegram)

El último nodo de WF16, "Otro canal: correo", está desactivado porque necesita una cuenta del colegio. Para usarlo, actívalo en n8n, ponle la credencial y define `WINAY_CORREO_REMITENTE` y `WINAY_CORREO_AVISOS`. El texto no incluye datos de estudiantes a propósito.
