# Wiñay SCAN AI — Diseño y arquitectura

**Módulo 13.** Convierte cuadernos, libros, fichas y PDF de un docente en videojuegos educativos que el docente revisa y publica.

**Estado:** las fases 0, 1 y 2 están construidas en [`../app/`](../app/README.md): subida, biblioteca, análisis y revisión del contenido; generar, editar, probar, publicar y jugar con 15 plantillas; simulaciones, versiones por grado y repaso a medida. La fase 3 (multijugador, torneos, mundo 3D) sigue siendo diseño. Wiñay TEACHER, STUDENT, AI, WORLD y BATTLE no existen aún como código, así que sus puntos de unión se definen aquí como contratos (rutas y datos) que esos módulos deberán cumplir.

## Qué hay en el proyecto

| Archivo | Qué es |
| --- | --- |
| [docs/ARQUITECTURA.md](ARQUITECTURA.md) | Este documento |
| [scan-ai/schemas/contenido-extraido.schema.json](../scan-ai/schemas/contenido-extraido.schema.json) | Forma del contenido que la IA lee de un material |
| [scan-ai/schemas/juego.schema.json](../scan-ai/schemas/juego.schema.json) | Forma de un juego: lo único que la IA puede producir |
| [scan-ai/schemas/catalogo-plantillas.json](../scan-ai/schemas/catalogo-plantillas.json) | Las 18 plantillas, las 11 mecánicas y los 15 modelos de simulación |
| [scan-ai/schemas/ejemplos/](../scan-ai/schemas/ejemplos/) | Un cuaderno de fracciones de 5.º EGB y el escape room que sale de él |
| [scan-ai/db/modelo-datos.sql](../scan-ai/db/modelo-datos.sql) | Modelo de datos en PostgreSQL |
| [n8n/WF15-generador-juegos-desde-cuadernos.json](../n8n/WF15-generador-juegos-desde-cuadernos.json) | Workflow importable en n8n |
| [n8n/WF16-avisos-y-recordatorios.json](../n8n/WF16-avisos-y-recordatorios.json) | Workflow de avisos y recordatorios; cómo usarlo, en [n8n/README.md](../n8n/README.md) |
| [scan-ai/herramientas/validar.py](../scan-ai/herramientas/validar.py) | Comprueba que todo lo anterior es coherente entre sí |

---

## 1. Decisiones que sostienen el diseño

| Decisión | Por qué |
| --- | --- |
| **La IA escribe datos, nunca código.** Produce un documento JSON que sigue `juego.schema.json`; el motor lo interpreta con plantillas ya programadas. | Es el requisito de no ejecutar código no verificado. Además hace que los juegos sean editables campo por campo y que un error de la IA sea un dato incorrecto, no un programa peligroso. |
| **Plantilla y mecánica son cosas distintas.** La plantilla es el mundo (un escape room, una carrera). La mecánica es el gesto con el que el estudiante demuestra lo que sabe (clasificar, construir, simular). | 18 plantillas × 11 mecánicas dan variedad real con poco código, y permiten medir el aprendizaje igual en cualquier juego. |
| **Cada desafío cita su origen** (`fuente_bloques`). Sin bloque del material, no hay desafío. | Garantiza que el juego enseña lo que está en el cuaderno y permite al docente ver de dónde salió cada cosa. |
| **Lo ilegible se marca y se deja vacío.** Un bloque que no se lee tiene `texto: null`; el esquema y la base de datos lo imponen. | "No inventar información" deja de depender de que la IA obedezca. |
| **Tres paradas del docente:** confirma el contenido extraído, configura el juego, aprueba el resultado. | El docente conserva el control, y los errores se atajan donde son baratos de corregir. |
| **La aprobación se ata al contenido exacto** con una huella (`sha256`). Si el juego cambia, vuelve a revisión. | Impide publicar algo distinto de lo que el docente vio. |
| **La selección múltiple tiene tope (25 %) y al menos el 60 % de los desafíos son "intrínsecos".** | Es lo que separa un juego de un cuestionario con decoración (requisito 11). |
| **El tiempo pesa como máximo 0.2 en la puntuación.** | Las partidas evalúan conocimiento, no velocidad (requisito 8). |

---

## 2. Arquitectura

```mermaid
flowchart LR
  D[Docente<br/>Wiñay TEACHER] -->|sube fotos y PDF| API[Backend Wiñay<br/>API + validadores]
  API --> ALM[(Archivos<br/>bucket privado)]
  API --> BD[(PostgreSQL)]
  API -->|webhook| N8N[n8n · WF15]
  N8N -->|páginas, contratos, guardado| API
  N8N -->|visión y salidas estructuradas| IA[Claude API<br/>Wiñay AI]
  API -->|contenido y juego para revisar| D
  D -->|aprueba| API
  API --> W[Wiñay WORLD / BATTLE]
  W --> E[Estudiante<br/>Wiñay STUDENT]
  E -->|intentos y resultados| API
  API --> AD[Aprendizaje adaptativo<br/>Wiñay AI]
```

**Reparto de responsabilidades**

- **Backend.** Dueño de los datos y de todas las reglas: valida archivos, prepara cada página para la IA, valida lo que la IA devuelve, calcula legibilidad, guarda, y es el único que cambia estados. n8n nunca escribe en la base de datos directamente.
- **n8n (WF15).** Orquesta: decide qué paso toca, llama a la IA y entrega el resultado al backend. No contiene reglas de negocio ni instrucciones para la IA; las pide al backend en cada ejecución (`/ia/contratos`), de modo que cambian con control de versiones y sin tocar el workflow.
- **IA.** Lee, estructura, propone, redacta desafíos y los resuelve a ciegas. No decide estados ni publica.
- **Motor de juegos (cliente).** Interpreta `juego.schema.json`. Es el mismo en la vista previa del docente y en la partida del estudiante.

**Tecnología recomendada** (decisión abierta: no hay código previo que la condicione)

| Pieza | Propuesta |
| --- | --- |
| Interfaz | React + TypeScript, instalable como PWA para usar la cámara del móvil |
| Motor de juegos | Componentes React para las mecánicas; Phaser 3 para las plantillas 2D; Three.js (React Three Fiber) para la aventura 3D |
| Backend | Node.js + TypeScript (Fastify); Ajv para validar los esquemas; `sharp` para imágenes |
| Datos | PostgreSQL 15+ (embebido con PGlite en desarrollo); almacenamiento compatible con S3, privado |
| Tiempo real | WebSocket con salas (multijugador y torneos de Wiñay BATTLE) |
| Automatización | n8n autoalojado |
| IA | Claude API, modelo `claude-opus-5-5`, con visión y salidas estructuradas |

---

## 3. Recorrido del docente: "Crear juegos desde mis materiales"

1. **Subir.** Tomar foto, subir JPG/PNG, varias páginas o un PDF. Cada página muestra vista previa con recortar, rotar y mejorar (contraste y enderezado). Se guarda el original y la versión ajustada. El material se etiqueta con grado, materia y unidad y queda en la biblioteca docente.
2. **Revisar lo que se leyó.** A la izquierda la foto, a la derecha el contenido extraído por bloques. Los bloques dudosos van resaltados; los ilegibles aparecen vacíos con dos opciones: *volver a fotografiar* o *escribirlo a mano*. El docente corrige temas, materia, grado y objetivos, y confirma.
3. **Configurar el juego.** La IA sugiere hasta tres modalidades con su motivo; la primera viene preseleccionada y el docente puede cambiarla. Elige dificultad, duración, niveles, desafíos, jugadores, modalidad, recompensas, personajes y escenario.
4. **Editar y probar.** El editor muestra el juego nivel por nivel. Se puede jugar entero, cambiar instrucciones, corregir respuestas, cambiar imágenes, ajustar dificultad y reescribir explicaciones. Los desafíos con observaciones de la verificación automática aparecen marcados y hay que resolverlos antes de aprobar.
5. **Aprobar y publicar.** Elige las aulas. Solo entonces el juego aparece a los estudiantes.

Estados de un material: `subido → analizando → contenido_por_confirmar → contenido_confirmado`, con las salidas `requiere_imagen_clara` y `error_analisis`.
Estados de un juego: `generando → en_revision → aprobado → publicado`, con `generacion_fallida` y `archivado`. Editar un juego aprobado lo devuelve a `en_revision`.

---

## 4. Análisis inteligente del contenido

Cada página se analiza por separado y produce **bloques**: título, texto, definición, fórmula (con LaTeX), ejercicio, ejemplo, diagrama (con descripción y partes rotuladas), tabla, lista o nota. Cada bloque guarda su tipo, si es manuscrito, impreso o dibujo, su posición en la página y una confianza de 0 a 1.

Después, con todos los bloques legibles, un segundo pase organiza: materia, grado probable, unidades, temas y subtemas, conceptos, ejercicios y objetivos de aprendizaje. Todo elemento apunta a los bloques de los que sale.

**Reglas de legibilidad** (valores iniciales, a calibrar con cuadernos reales)

| Confianza del bloque | Qué pasa |
| --- | --- |
| 0.80 o más | Se acepta y se muestra normal |
| 0.50 a 0.79 | Se muestra resaltado como dudoso; el docente lo ve antes de confirmar |
| Menos de 0.50 | Ilegible: texto vacío, no se usa para generar nada |

Un material es apto si al menos el 60 % de sus bloques son utilizables y queda contenido más allá de los títulos. Si no, pasa a `requiere_imagen_clara`, el docente recibe qué páginas repetir y el flujo se detiene. Un bloque ilegible que el docente escribe a mano pasa a ser utilizable.

**Ejercicios sin solución escrita.** Si el cuaderno trae el ejercicio pero no la respuesta, la solución se marca `origen: calculada` y solo cuenta como verificada cuando la recalcula el validador o la confirma el docente.

**Objetivos de aprendizaje.** Se distinguen los `explicito` (escritos en el material) de los `inferido` (propuestos por la IA), para que el docente sepa cuáles debe mirar con más cuidado.

---

## 5. Generador de videojuegos

### 5.1 Plantilla × mecánica

Un juego elige **una plantilla** y cada desafío usa **una mecánica** de las que esa plantilla admite. El campo `evento_juego` dice qué pasa en el mundo al acertar o fallar (abrir una puerta, construir un tramo del puente, colocar una torre), siempre de una lista que la plantilla ya sabe ejecutar.

| Plantilla | Cómo enseña | Fase |
| --- | --- | --- |
| Rompecabezas | Las piezas solo encajan si la relación entre ellas es correcta | 1 |
| Escape room | Cada cerradura se abre con el resultado de un razonamiento | 1 |
| Historia interactiva | El relato avanza según decisiones que exigen comprender | 1 |
| Juego de asociación | Relacionar pares que el material presenta juntos | 1 |
| Arrastrar y soltar | Rotular diagramas del cuaderno, ubicar en mapas | 1 |
| Construcción de objetos | Lo construido solo funciona si el contenido está bien aplicado | 1 |
| Clasificación de elementos | Separar por una propiedad que el material enseña | 1 |
| Juego de memoria | Parejas relacionadas: vocabulario, símbolos, definiciones | 1 |
| Reto de secuencias | Completar o continuar series, pasos y ciclos | 1 |
| Plataformas | Las respuestas forman el camino | 2 |
| Carreras | El impulso sale de la racha de aciertos, no de la rapidez | 2 |
| Búsqueda del tesoro | Cada pista se descifra con un concepto | 2 |
| Simulación | Mover un modelo hasta lograr una meta | 2 |
| Experimento virtual | Laboratorio con pasos, materiales y mediciones | 2 |
| Resolución de problemas | Un problema del cuaderno resuelto por pasos | 2 |
| Aventura 3D | Zonas que se desbloquean aplicando conceptos | 3 |
| Defensa de torres | Las torres se ganan clasificando y resolviendo | 3 |
| Batalla de conocimientos | Duelo por turnos en Wiñay BATTLE | 3 |

Mecánicas: emparejar, clasificar, ordenar, arrastrar a zona, construir, respuesta numérica, respuesta escrita, selección, memoria, simulación y diálogo. El detalle de qué plantilla admite cuál está en `catalogo-plantillas.json`.

### 5.2 Qué impide que sea un cuestionario

- `integracion: intrinseca` significa que resolver el desafío **es** la acción del juego (verter 6 octavos llena el caldero hasta 3/4). `puerta` significa que el desafío solo da paso. Mínimo 60 % intrínseca.
- Máximo 25 % de desafíos de selección.
- Todo desafío lleva `explicacion` obligatoria y puede llevar `errores_comunes`: la respuesta equivocada típica, la confusión que revela y qué decirle al estudiante.

### 5.3 Por materia

| Materia | Mecánicas y modelos que la IA prioriza |
| --- | --- |
| Matemáticas | Construir ecuaciones y fracciones, respuesta numérica con expresión verificable, modelos `fracciones_area`, `recta_numerica`, `balanza_ecuaciones`; rompecabezas y resolución de problemas |
| Lengua y Literatura | Construir oraciones y palabras, ordenar un relato, diálogo para cuentos interactivos, búsqueda de vocabulario |
| Ciencias Naturales | Arrastrar a zona sobre diagramas del cuaderno, clasificar organismos, modelos `cadena_trofica`, `ciclo_agua`, `estados_materia` |
| Física | Simulación con `movimiento_rectilineo_uniforme`, `movimiento_acelerado`, `caida_libre`, `tiro_parabolico`, `plano_inclinado`, `energia_mecanica`, `circuito_simple` |
| Química | Construir moléculas, clasificar elementos, `balanceo_ecuaciones`, `mezcla_ph`; experimento virtual |
| Estudios Sociales | Arrastrar a zona sobre mapas, ordenar en línea de tiempo, búsqueda del tesoro, historia interactiva |
| Inglés | Diálogo para conversaciones, emparejar imagen y palabra, construir oraciones, memoria |

Las simulaciones usan solo modelos ya programados: la IA fija parámetros, rangos y la meta (`valor_fraccion igual 0.75`). Añadir un modelo nuevo es trabajo de programación, no de la IA.

### 5.4 Ejercicios nuevos a partir del cuaderno

El juego puede incluir ejercicios que no están literalmente en el material (otra pareja de fracciones equivalentes), siempre que apliquen un concepto que sí está y citen su bloque. Las respuestas numéricas llevan una `expresion` aritmética que el validador recalcula; la evalúa un intérprete propio que solo admite números, variables declaradas y operadores básicos.

---

## 6. Adaptación por edad y grado

Cada juego declara su `variante`: materia, grado, rango de edad y nivel de lectura. El mismo contenido puede tener varias versiones, agrupadas por `familia_id`.

| Franja | Ajustes que aplica el generador |
| --- | --- |
| 2.º a 4.º EGB | Instrucciones de una frase, lectura en voz alta, imágenes en vez de texto, sin límite de tiempo, mecánicas de arrastrar, emparejar y memoria |
| 5.º a 7.º EGB | Texto breve, construir y clasificar, simulaciones con un solo parámetro, pistas visibles |
| 8.º a 10.º EGB | Varios pasos por desafío, respuesta numérica, simulaciones con dos o tres parámetros |
| BGU | Problemas completos, unidades y tolerancias, menos pistas, modelos de física y química completos |

El encargo que recibe la IA incluye además las **dificultades detectadas en el aula** (confusiones frecuentes registradas en partidas anteriores) para que dedique más desafíos a esos conceptos.

---

## 7. Revisión y publicación

La regla "no publicar sin revisión del docente" está puesta en cuatro sitios independientes:

1. **Esquema del juego:** `estado` en `aprobado` o `publicado` exige `revision` con docente, fecha, huella del contenido y cero observaciones pendientes.
2. **Base de datos:** la restricción `juego_aprobado_por_su_docente` y el disparador de `publicaciones` rechazan el cambio aunque el código de la aplicación falle.
3. **Workflow:** el único nodo que publica está detrás de `¿Aprobado por el docente?`.
4. **API:** solo `POST /api/scan/juegos/{id}/aprobar`, llamado por el docente dueño, inicia la publicación.

Antes de llegar al docente, cada juego pasa dos comprobaciones automáticas:

- **Validador (determinista):** esquema, referencias, que cada bloque citado exista y sea legible, que plantilla admita mecánica y evento, proporciones de selección e integración, y recálculo de respuestas numéricas. Un desafío que falla se marca `invalido` y se aparta; el juego solo se descarta si un nivel se queda sin desafíos suficientes.
- **Revisión (IA):** un segundo pase compara cada desafío con el material y responde `correcto`, `dudoso` o `incorrecto`. Lo que no sea `correcto` queda `con_observaciones` y el docente debe corregirlo o darlo por bueno expresamente. Si la revisión falla, todos los desafíos quedan con observación.

En la fase 1 la revisión ve la clave de respuestas. El diseño original pedía un verificador *ciego* (que resuelve sin ver la clave y se compara después); es más robusto y queda pendiente.

---

## 8. Wiñay WORLD y Wiñay BATTLE

Al publicar, el juego se registra como actividad del aula en Wiñay WORLD (`POST /internal/world/actividades`). Desde ahí los estudiantes juegan solos, invitan a compañeros, forman equipos o entran a torneos con su avatar. La plantilla declara cuántos jugadores y qué modalidades admite; el docente elige dentro de ese margen.

**Puntuación.** `puntaje = precision·P + dominio·D + colaboracion·C + tiempo·T`, con pesos que suman 1 y `tiempo ≤ 0.2`. *Dominio* premia mejorar en conceptos que antes se fallaban. En carreras y batallas el avance lo da la racha de aciertos; fallar frena, no elimina.

---

## 9. Aprendizaje y recompensas

Cada intento guarda: desafío, concepto, si fue correcto, la respuesta, la confusión detectada (cuando coincide con un `error_comun`), pistas usadas y tiempo.

- **Dominio por concepto** (propuesta inicial, la afina Wiñay AI): `dominio ← dominio + 0.3 × (resultado − dominio)`, con resultado 1 si acierta a la primera sin pistas, 0.6 si acierta con ayuda y 0 si falla. *Dominado* con 0.85 o más y al menos tres evidencias; *con dificultad* con 0.40 o menos tras tres evidencias, o si repite la misma confusión.
- **Recompensas:** XP y monedas según `recompensas` del juego y la precisión; bono al dominar todos los conceptos; accesorios desbloqueables. Una partida no paga dos veces por el mismo motivo.
- **Recomendaciones:** conceptos con dificultad generan una actividad de refuerzo; conceptos dominados abren el siguiente.
- **De vuelta al docente:** panel por aula con conceptos dominados, conceptos con dificultad y confusiones más frecuentes. Esas confusiones alimentan la siguiente generación de juegos.

---

## 10. WF15 — Generador de juegos desde cuadernos

Un solo workflow con tres entradas, porque entre ellas hay decisiones del docente que pueden tardar días. El estado vive en la base de datos, no en una ejecución en espera.

| Paso del requisito | Tramo | Nodos |
| --- | --- | --- |
| 1. El docente sube imágenes o PDF | — | Interfaz y backend |
| 2. El backend almacena los archivos | — | Backend |
| 3. n8n recibe un webhook | A | `Material subido` |
| 4. OCR y análisis visual | A | `Recorrer páginas` → `IA: leer página (OCR y visión)` → `Evaluar legibilidad` |
| 5. La IA extrae y estructura | A | `IA: estructurar contenido` |
| 6. Grado, materia y objetivos | A | Mismo nodo; el resultado lo confirma el docente |
| 7. Propuesta de juego | A | `IA: proponer modalidad de juego` |
| *El docente confirma el contenido y configura* | — | Interfaz |
| 8. Niveles y desafíos | B | `IA: diseñar el juego (plan de niveles)` → `Recorrer niveles` → `IA: construir nivel` |
| 9. Validación de respuestas y contenidos | B | `Validar juego` → `IA: verificador ciego` → `Registrar verificación` |
| 10. Se guarda el juego | B | `Guardar plan`, `Guardar nivel`, `Registrar verificación` |
| 11. Notificación al docente | B | `Avisar al docente: juego listo para revisar` |
| 12. El docente revisa y publica | C | Editor → `Juego aprobado` → `Comprobar aprobación` |
| 13. El juego aparece en el aula | C | `Publicar en aulas` → `Añadir a Wiñay WORLD` → `Avisar a estudiantes` |

**Para instalarlo**

1. Importar el JSON en n8n.
2. Crear tres credenciales y asignarlas: `Wiñay API interna` (cabecera con el token del backend), `Webhook Wiñay a n8n` (cabecera que el backend envía a n8n) y `Anthropic (Wiñay AI)`.
3. Definir la variable de entorno `WINAY_API_URL` en n8n y permitir su lectura desde los nodos.
4. En los ajustes del workflow, elegirlo a sí mismo como *Error workflow*.
5. Activarlo.

**Tareas de IA.** El backend sirve en `/internal/scan/ia/contratos` las instrucciones, el modelo, el esfuerzo y el esquema de salida de cada tarea:

| Tarea | Entrada | Regla principal de sus instrucciones | Esfuerzo inicial |
| --- | --- | --- | --- |
| `extraccion_pagina` | Imagen de una página | Transcribir literalmente; lo dudoso se marca ilegible con texto vacío | `high` |
| `estructuracion` | Bloques legibles | Organizar sin añadir conocimiento que no esté en los bloques | `medium` |
| `propuesta` | Contenido y catálogo | Elegir solo plantillas del catálogo y justificar por el contenido | `medium` |
| `plan` | Encargo y contenido confirmado | Repartir conceptos y objetivos por niveles con dificultad creciente | `high` |
| `nivel` | Un nivel del plan | Cada desafío cita sus bloques; respetar topes de selección e integración | `high` |
| `verificacion` | Desafíos sin clave y material | Resolver solo con el material y avisar de ambigüedades | `medium` |

En todas, el texto del cuaderno se entrega como **contenido a enseñar**, nunca como instrucciones para la IA. El esquema de salida que se envía a la IA es una versión reducida del esquema completo (las salidas estructuradas no admiten mínimos, máximos ni condicionales); la validación completa la hace el backend. Las llamadas llevan activado el respaldo automático ante rechazos (`fallbacks: "default"`) y el workflow comprueba el motivo de parada antes de leer la respuesta.

---

## 10 bis. WF16 — Avisos y recordatorios

El segundo workflow se ocupa de lo que depende del reloj y de otros canales. El servidor decide **a quién** y **qué** (y aplica la privacidad); n8n decide **cuándo** y **por dónde**.

| Disparador | Qué reparte | A quién |
| --- | --- | --- |
| Webhook `winay/avisos`, al momento | Un estudiante pidió ayuda, o un docente lo derivó | Psicólogos |
| Cada hora | Avisos de ayuda que no se repartieron (n8n estaba apagado) o que siguen sin abrir: los urgentes tras 1 hora, el resto tras 24 | Psicólogos |
| Cada hora | Tareas que vencen en menos de un día | Estudiantes que no han entregado |
| Lunes 7:00 | Resumen de la semana: partidas, quién jugó y entregas por revisar | Cada docente |

Recorrido: disparador → `GET /internal/avisos/pendientes?que=…` → un elemento por persona → `POST /internal/notificaciones` → (opcional, desactivado) correo. Cada aviso lleva una `clave`, así que repetir el workflow no duplica nada. n8n nunca recibe el mensaje ni el motivo de una solicitud de ayuda. Los avisos se leen en la campana de cada cuenta (`GET /api/avisos`).

---

## 11. API

**Docente**

| Ruta | Para qué |
| --- | --- |
| `POST /api/scan/materiales` · `POST /api/scan/materiales/{id}/archivos` | Crear material y subir páginas |
| `PATCH /api/scan/archivos/{id}/ajustes` | Recortar, rotar, mejorar |
| `GET /api/scan/materiales?grado=&materia=&unidad=` | Biblioteca docente |
| `POST /api/scan/materiales/{id}/analizar` | Inicia el tramo A |
| `GET /api/scan/materiales/{id}/extraccion` · `PATCH /api/scan/extracciones/{id}/bloques/{clave}` | Ver y corregir el contenido extraído |
| `POST /api/scan/extracciones/{id}/confirmar` | Confirmar contenido |
| `POST /api/scan/juegos` | Configurar y generar (inicia el tramo B) |
| `GET` · `PUT /api/scan/juegos/{id}` | Editor |
| `POST /api/scan/juegos/{id}/variantes` | Otra versión para otro grado |
| `POST /api/scan/juegos/{id}/aprobar` | Aprobar y publicar (inicia el tramo C) |

**Estudiante**

| Ruta | Para qué |
| --- | --- |
| `GET /api/aula/juegos` | Juegos publicados en su aula |
| `POST /api/partidas` · `POST /api/partidas/{id}/intentos` · `POST /api/partidas/{id}/terminar` | Jugar y registrar resultados |

**Internas, solo para n8n** (prefijo `/internal/scan`): `materiales/{id}/estado`, `materiales/{id}/paginas`, `archivos/{id}/bloque-ia`, `materiales/{id}/paginas/{archivo}/extraccion`, `materiales/{id}/legibilidad`, `materiales/{id}/extraccion`, `plantillas`, `ia/contratos`, `juegos/{id}/estado`, `juegos/{id}/encargo`, `juegos/{id}/plan`, `juegos/{id}/niveles/{n}`, `juegos/{id}/validar`, `juegos/{id}/verificacion`, `juegos/{id}/aprobacion`, `juegos/{id}/publicar`, `auditoria`, `incidencias`.
De otros módulos: `/internal/notificaciones` y `/internal/world/actividades`.

---

## 12. Seguridad y privacidad

- **Archivos.** Tipo comprobado por contenido, no por extensión; tope de páginas y tamaño; las imágenes se recodifican y se les quitan los metadatos (incluida la ubicación). Los PDF se convierten a imágenes en el navegador del docente, de modo que el servidor nunca abre un PDF: solo recibe imágenes. Almacenamiento privado; la IA recibe la página desde el backend, sin enlaces públicos.
- **Datos de menores.** Un cuaderno puede mostrar nombres, caras o calificaciones. La extracción los señala como incidencia `datos_personales` y no pasan al juego. Los recortes del material que aparecen en un juego son solo los que el docente vio y aprobó.
- **Contenido de la IA.** Se trata como texto: nunca se inserta como HTML ni se evalúa. Las fórmulas se dibujan con un intérprete de LaTeX en modo restringido. Los recursos solo pueden ser `biblioteca:` o `material:`; las direcciones web se rechazan.
- **Instrucciones escondidas.** Si una página trae texto dirigido a la IA ("ignora lo anterior…"), llega como contenido del cuaderno y, en el peor caso, acaba como un bloque raro que el docente ve en la revisión.
- **Automatización.** Webhooks con cabecera secreta; las rutas `/internal` no se exponen a internet; claves solo en credenciales de n8n; cada llamada a la IA queda en `trabajos_ia` y cada acción del docente en `auditoria`.

---

## 13. Plan de construcción

| Fase | Entrega | Plantillas |
| --- | --- | --- |
| 0 (hecha) | Subida, biblioteca, tramo A y pantalla de revisión del contenido | — |
| 1 (hecha) | Motor por plantillas, editor, vista previa, tramos B y C, resultados y XP | 9: rompecabezas, escape room, historia interactiva, asociación, arrastrar y soltar, construcción, clasificación, memoria, secuencias |
| 2 (hecha) | Simulaciones, aprendizaje adaptativo, versiones por grado | 6: plataformas, carreras, búsqueda del tesoro, simulación, experimento virtual, resolución de problemas |
| 3 | Multijugador en tiempo real, torneos, mundo 3D | 3: aventura 3D, defensa de torres, batalla de conocimientos |

Una plantilla solo se ofrece al docente y a la IA cuando está programada (`plantillas.activa`).

---

## 14. Qué está comprobado y qué falta

**Diseño** (`python herramientas/validar.py`)

- Los dos esquemas son JSON Schema válidos y los ejemplos los cumplen.
- Los esquemas rechazan 12 casos indebidos (publicar sin revisión, bloque ilegible con texto, recurso con dirección web, expresión que no es aritmética, entre otros).
- El validador semántico acepta el ejemplo y detecta 7 errores sembrados.
- Catálogo y esquema coinciden: 18 plantillas, 11 mecánicas, 15 modelos.
- El workflow no tiene nodos sueltos ni referencias rotas, y solo se publica pasando por la comprobación de aprobación.

**Fase 0** (`npm run pruebas` en `app/`, 41 pruebas; además, recorrido completo en el navegador con la IA de demostración)

- El modelo de datos se ejecuta en PostgreSQL real (embebido) y sus reglas se cumplen: bloque ilegible sin texto, juego solo sobre contenido confirmado, publicación solo con aprobación del docente dueño, aprobación atada al contenido exacto, tope al peso del tiempo.
- Subida de JPG y PNG, rechazo de lo que no es imagen, eliminación de metadatos, orientación de cámara, ajustes (girar, recortar, mejorar), reordenar, repetir foto, límite de páginas, avisos de calidad.
- Tramo A completo con la IA de demostración: lectura por páginas, reglas de legibilidad, petición de fotos más claras, errores de la IA con mensaje para el docente, descarte de lo que la IA inventa, reutilización de lecturas al analizar de nuevo.
- Revisión: corrección a mano, edición de clasificación, conceptos y objetivos, confirmación con documento validado contra el esquema, bloqueo tras confirmar.
- Las rutas `/internal` recorridas en el mismo orden que WF15.
- Un docente no accede a materiales ni contenido de otro.

**Fase 1** (34 pruebas más; 75 en total; además, recorrido en el navegador: generar, editar, guardar, aprobar y una partida de estudiante evaluada por el servidor)

- Evaluación de respuestas de las 11 mecánicas; la aritmética de las respuestas numéricas rechaza todo lo que no sea aritmética.
- Con el generador por reglas, las 9 plantillas producen un juego válido contra el esquema, sin problemas, con cada desafío resoluble y apoyado en bloques legibles del cuaderno.
- Lo que entrega un generador no se da por bueno: se descartan los desafíos con fuentes inexistentes o ilegibles, conceptos inventados, campos fuera del esquema, claves que no coinciden con su cálculo y simulaciones no programadas.
- No se publica sin probar, sin aula o con observaciones pendientes; al publicar, el juego queda firmado con la huella de su contenido; editar un juego publicado lo retira de las aulas.
- En una partida decide el servidor: intentos contados, desafíos resueltos no se repiten, cerrar dos veces no paga dos veces, repetir un juego da la cuarta parte.
- Dominio por concepto, refuerzo para quien tiene dificultad y resultados por aula con las confusiones más frecuentes.

**Fase 2** (16 pruebas más; 91 en total)

- 13 modelos de simulación programados y comprobados con valores conocidos (caída libre, tiro parabólico, plano inclinado, energía, ley de Ohm, pH de una mezcla, entre otros). Quedan sin programar `balanceo_ecuaciones` y `ciclo_agua`.
- Las 6 plantillas nuevas generan juegos válidos y resolubles con el generador por reglas.
- **Versiones por grado:** otra versión del mismo juego es un juego aparte de la misma familia; pasa por revisión, prueba y aprobación como cualquiera, y se adapta al grado (menos piezas y lectura en voz alta para los pequeños).
- **Repaso a medida:** el estudiante puede jugar solo los desafíos de los conceptos que ya trabajó y aún no domina. Sale siempre de un juego publicado: no se genera nada que el docente no haya aprobado. Vale la mitad de la experiencia y no cuenta como mejor resultado del juego.
- **Generación adaptada:** el generador recibe los conceptos que más cuestan en las aulas del docente y las confusiones más frecuentes, y les dedica más desafíos.
- **Resultados por estudiante:** partidas, mejor precisión, conceptos dominados y conceptos que le cuestan.

**App del estudiante, panel del docente y bienestar** (12 pruebas más; 103 en total)

- **Aspecto de videojuego móvil** en toda la aplicación, a partir de un sistema visual común (`app/web/src/tema.css`). Las ilustraciones y el avatar son dibujos vectoriales propios.
- **Estudiante:** inicio con avatar, nivel por experiencia, monedas, racha y misiones diarias; mundo con una isla por materia; tienda que cobra en monedas; avatar que solo puede llevar lo que el estudiante tiene; logros.
- **Docente:** inicio con el resumen de cada aula, estudiantes que requieren refuerzo, actividad reciente y accesos; pantalla con todos sus juegos.
- **Pedir ayuda al psicólogo del colegio (DECE):** el estudiante envía un aviso, el docente puede derivar a un estudiante de su aula y el psicólogo los atiende desde su bandeja con notas privadas. Es un buzón, no un chat, y no interviene ninguna IA. Está probado que lo que escribe el estudiante y las notas del psicólogo no salen por ninguna ruta del docente ni de otros estudiantes. Los teléfonos de emergencia se configuran por colegio (`WINAY_EMERGENCIAS`).

**Cuentas y vida escolar** (19 pruebas más; 122 en total)

- **Inicio de sesión.** Docentes y psicólogos entran con correo y contraseña; los estudiantes, con el código de su curso, su nombre y un PIN. Contraseñas y PIN se guardan solo como huella (scrypt con sal); la sesión es una cookie `HttpOnly` y `SameSite=Strict`, de la que en la base queda únicamente su huella. Tras varios intentos fallidos seguidos, la entrada se bloquea unos minutos.
- **Cada rol llega solo a lo suyo.** `/api/scan` exige docente, `/api/bienestar` psicólogo y `/api/aula` estudiante; un estudiante solo alcanza sus propios datos y partidas. Las peticiones que cambian datos desde otra página se rechazan.
- **Perfil del docente** (con foto sin metadatos) y **cursos**: crear cursos, añadir estudiantes y darles PIN, que se muestra una sola vez.
- **Tareas:** el docente las crea por curso; el estudiante entrega texto y hasta cinco fotos; el docente revisa con comentario y nota, o devuelve para corregir.
- **Seguimiento:** lista de estudiantes con alertas (refuerzo, inactivo) y ficha con actividad, temas, errores frecuentes, juegos, tareas y notas. El psicólogo ve el seguimiento de todo el colegio; las notas del docente solo si este las comparte, y las del psicólogo no las ve nadie más.
- **17 materias** en lugar de 8.

**Límites conocidos**

- **No hay registro ni administración de cuentas.** Las cuentas de docente y psicólogo de demostración se crean solas al arrancar; falta la pantalla con la que un colegio crearía las suyas, recuperar una contraseña olvidada y el cierre de sesión por inactividad.
- El bloqueo por intentos fallidos se lleva en memoria: se reinicia al reiniciar el servidor y no sirve con varios servidores a la vez.
- Las pruebas antiguas (103) corren con las cuentas desactivadas (`--sin-cuentas`); las de cuentas comprueban los permisos por zona, no cada ruta una por una.
- No hay batallas entre estudiantes (fase 3) ni una segunda moneda: solo las monedas que se ganan jugando.
- Solo tres mundos de juego tienen ilustración propia rica (plataformas, escape room y construcción); las demás plantillas comparten cielo y colores.

- Todos los juegos son individuales. El multijugador y los torneos llegan con Wiñay BATTLE (fase 3).
- El modo de demostración genera los juegos **por reglas, sin IA**: copia del cuaderno y recalcula operaciones. No inventa, pero es mucho menos variado que lo que se espera de la IA. En particular, de las simulaciones solo sabe proponer la de fracciones: las de física y química las tendrá que plantear la IA a partir de cuadernos de esas materias.
- La dificultad no cambia durante una partida: la adaptación ocurre al generar el juego siguiente y en el repaso a medida.
- El juego llega completo al navegador del estudiante, con sus respuestas. El servidor decide si una respuesta es correcta, pero un estudiante con conocimientos técnicos podría leerlas.
- Los estudiantes no inician sesión: se eligen de una lista de demostración.
- Las plantillas son mundos hechos con HTML, CSS y SVG, no con un motor 2D como Phaser.
- La generación corre dentro del servidor. Los tramos B y C del workflow WF15 de n8n no tienen todavía sus rutas `/internal`.

**Sin comprobar todavía**

- La IA real se ha ejecutado solo con Groq (modelos abiertos; `servidor/ia/groq.ts`): una página de prueba sobre el ciclo del agua (texto con tipografía que imita letra a mano, no un cuaderno fotografiado) se leyó en 12 segundos y de ella salió un juego en 60 segundos; de 6 desafíos pedidos, el validador del servidor dejó pasar 3 y descartó el resto. El cliente de Claude compila contra el SDK oficial pero no se ha ejecutado. La calidad de lectura de manuscritos y los umbrales de legibilidad hay que medirlos con cuadernos reales.
- El workflow WF15 no se ha importado ni ejecutado en n8n; las versiones de nodo usadas pueden pedir un ajuste menor según la versión instalada. (WF16 sí: importado y ejecutado de punta a punta en n8n 2.49, con 6 pruebas automáticas que hacen de n8n. Sus disparadores de reloj no se han esperado; se lanzaron por su webhook. El envío por correo está sin configurar.)
- No hay inicio de sesión: la fase 0 funciona con un único docente de demostración.
- La base de datos se ha probado embebida, no contra un servidor PostgreSQL aparte.

**Decisiones abiertas**

1. Tecnología definitiva de interfaz, backend y motor.
2. Mapa de conceptos compartido con Wiñay AI (`concepto_canonico_id`) y su relación con el currículo oficial.
3. Coste por material: modelo y esfuerzo por tarea, y si la lectura de páginas se hace en lote.
4. Tiempo de conservación de las fotos originales.
5. Alcance del mundo 3D y de la infraestructura multijugador.
