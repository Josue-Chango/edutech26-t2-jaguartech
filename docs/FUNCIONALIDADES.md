# Wiñay — Funcionalidades principales

Lista de las funcionalidades principales del sistema y, como máximo, sus sub-funcionalidades principales. Para el detalle técnico ver `docs/ARQUITECTURA.md` y `docs/DOCUMENTACION-TECNICA.pdf`.

---

## 1. Cuentas y acceso

- **Inicio de sesión por rol:** docentes y psicólogos con correo y contraseña; estudiantes con código de curso, nombre y PIN.
- **Sesión segura:** cookie `HttpOnly` + `SameSite=Strict`, contraseñas y PIN guardados solo como huella (scrypt), bloqueo temporal tras intentos fallidos.
- **Permisos por rol:** docente, psicólogo y estudiante llegan cada uno solo a lo suyo.
- **Perfil del docente:** datos y foto (sin metadatos).

## 2. Biblioteca de materiales (docente)

- **Subir material:** fotos JPG/PNG o PDF (convertido a imágenes en el navegador).
- **Ajustar páginas:** recortar, rotar, mejorar (contraste y enderezado), reordenar, repetir foto.
- **Clasificar y buscar:** etiquetado por grado, materia y unidad; biblioteca con filtros y lista "por revisar".

## 3. Análisis inteligente del material (IA)

- **Lectura de páginas:** OCR + visión; separa el contenido en bloques (título, texto, definición, fórmula, ejercicio, diagrama, tabla…).
- **Legibilidad:** cada bloque con confianza 0–1; dudosos resaltados; ilegibles quedan vacíos (la IA no inventa).
- **Estructuración:** materia, grado, unidades, temas, conceptos, ejercicios y objetivos de aprendizaje.
- **Control de calidad:** material no apto → pide fotos más claras; detección de datos personales en el material.

## 4. Revisión del contenido (docente)

- **Comparar foto ↔ lectura:** ver el original junto al contenido extraído por bloques.
- **Corregir:** editar bloques, escribir a mano lo ilegible, ajustar clasificación, conceptos y objetivos.
- **Confirmar:** valida el documento contra el esquema y lo bloquea.

## 5. Generador de videojuegos

- **Configurar:** la IA sugiere hasta tres modalidades; el docente elige dificultad, duración, niveles y recompensas.
- **Generar:** con IA real (OpenCode Go o Claude) o por reglas en modo demostración; 15 plantillas × 11 mecánicas.
- **Simulaciones:** 13 modelos programados (física, química, fracciones…); la IA fija parámetros y meta.
- **Versiones por grado:** variantes del mismo juego adaptadas por edad, agrupadas por familia.
- **Generación adaptada:** usa las confusiones frecuentes del aula para dedicarles más desafíos.

## 6. Editor y prueba de juegos (docente)

- **Editar:** el juego nivel por nivel (instrucciones, respuestas, imágenes, dificultad, explicaciones).
- **Probar:** jugar el juego entero en vista previa, igual que lo verá el estudiante.
- **Marcado de problemas:** los desafíos con observaciones hay que resolverlos antes de aprobar.

## 7. Revisión, aprobación y publicación

- **Validación automática:** validador determinista (esquema, fuentes citadas, respuestas recalculadas, topes 25 % selección / 60 % intrínseca).
- **Revisión IA:** compara cada desafío con el material (`correcto` / `dudoso` / `incorrecto`).
- **Aprobar y publicar:** solo el docente dueño publica, elegiendo las aulas; la aprobación va atada a la huella exacta del contenido.
- **Retiro:** editar un juego publicado lo retira de las aulas.

## 8. Vida escolar (docente)

- **Cursos:** crear cursos, añadir estudiantes y darles PIN (se muestra una sola vez).
- **Tareas:** crear por curso; recibir entregas (texto + hasta 5 fotos); calificar con nota y comentario o devolver.
- **Seguimiento:** lista con alertas (refuerzo, inactivo) y ficha por estudiante: actividad, temas, errores frecuentes, juegos, tareas y notas.
- **Resultados por aula:** conceptos dominados, con dificultad y confusiones más frecuentes.

## 9. App del estudiante

- **Inicio de juego:** avatar, nivel por experiencia, monedas y racha; misiones diarias y logros.
- **Mundo:** una isla por materia con los juegos publicados de su aula.
- **Jugar:** los 15 mundos (escape room, carreras, plataformas, simulaciones…); el servidor decide si cada respuesta es correcta.
- **Tienda y avatar:** comprar accesorios con monedas; el avatar solo lleva lo que se tiene.
- **Repaso a medida:** rejugar solo los desafíos de lo que aún no domina (la mitad de XP).
- **Tareas:** ver asignaciones y entregar desde la app.

## 10. Bienestar (buzón de ayuda)

- **Pedir ayuda:** el estudiante envía una solicitud al psicólogo del colegio (DECE), con teléfonos de emergencia configurables.
- **Derivar:** el docente puede derivar un caso de su aula.
- **Bandeja del psicólogo:** atender solicitudes con notas privadas; seguimiento de todo el colegio.
- **Privacidad:** sin chat ni IA; lo del estudiante y las notas no salen por ninguna otra ruta.

## 11. Avisos (campana) y automatización (n8n)

- **Campana por cuenta:** cada rol recibe sus propios avisos.
- **WF16 — Avisos y recordatorios:** aviso al psicólogo (e insistencia si nadie lo abre), recordatorio de tareas por vencer y resumen semanal al docente.
- **WF15 — Generador de juegos:** orquesta la lectura del material con la IA, página por página (diseñado; el análisis también corre dentro del servidor).
- **Sin duplicados ni pérdidas:** cada aviso lleva clave; si n8n estaba apagado, reparte lo que se perdió.

## 12. Aprendizaje adaptativo

- **Dominio por concepto:** se actualiza con cada intento (con o sin pistas); domina / con dificultad.
- **Confusiones detectadas:** los errores típicos (`errores_comunes`) alimentan refuerzos y la próxima generación de juegos.
- **Recompensas:** XP y monedas por precisión y dominio; una partida no paga dos veces; rejugar vale la cuarta parte.
- **Refuerzos:** actividades de repaso para conceptos con dificultad; los dominados abren el siguiente.

## 13. Seguridad y privacidad

- **Archivos:** tipo comprobado por contenido, tope de tamaño/páginas, imágenes sin metadatos, almacenamiento privado.
- **Menores:** datos personales del material no pasan al juego; la salida de la IA nunca se ejecuta como código.
- **Auditoría:** cada acción del docente y cada llamada a la IA quedan registradas.

## 14. Modo de demostración

- **Sin IA:** devuelve un cuaderno de ejemplo y genera juegos por reglas, para recorrer todo el sistema sin clave de IA.
- **Cuentas de prueba:** se crean solas al arrancar y quedan escritas en `app/datos/CUENTAS-DEMO.md`.
