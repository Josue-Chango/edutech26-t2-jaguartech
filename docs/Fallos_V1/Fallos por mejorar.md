# Fallos
1. Correcciones gramaticales (se podria implementar un corrector automatico para las correcciones gramaticales)
2. Se debe agregar un apartado para poder insertar o crear un nuevo desafio en base a los documentos bases
3. Para el login falta editar los campos porque se sobremonta lo que se escribe con el contenido que tiene (iconos)
4. Para el login se debe tener el botoncito para poder observar la contraseña
5. En el apartado de cursos, se debe mejorar los cursos (los cursos deben ser las tarjetitas comprimidas como estan, pero a medida que se agregan los estudiantes aparece el problema de que se van agrandando poco a poco y si son demasiados estudiantes la tarjeta va a estar muy grande) Propuesta de solucion: Se debe implementar un listbox fijo, en donde muestre 3 o 4 estudiantes maximo y con un scroll bar poder observar los demas estudiantes
![alt text](Fallo_ListBox.png)
6. Se encontro texto de notificacion de errores en la pantalla de docente en el apartado de Juegos, Ademas seria mejro poner un boton donde se redirija al apartado de resultados
![alt text](Apartado_Juegos.png)
7. solucionar api caida
8. Al momento de querer entrar en el apartado de docente y pongo credenciales de psicologo se entra como psicologo y no como docente, igualmente al revez, cuando entro al apartado de login del psicologo y pongo credenciales del docente entro como docente
9. Falla en el apartado de psicologo, al momento de que el profesor deriva a un estudiante se crea una ficha, pero si el estudiante tambien pide hablar con alguien se crea otra. Propuesta de solucion: se necesita ambas fichas, pero que se guarde en el historial del mismo estudiante, es decir, el psicologo guarda la ficha con el estado de derivado por el docente y tambien el de solicitud por estudiante, y ambos quedan guardado en el historial del estudiante
# Estado de las correcciones (28 de noviembre de 2026)

| # | Fallo | Estado | Qué se hizo |
| --- | --- | --- | --- |
| 1 | Correcciones gramaticales | Corregido | La IA recibe la instrucción de escribir con tildes, eñes, signos de apertura y buena concordancia aunque el cuaderno no los tenga, sin cambiar lo que enseña. Los textos que escribe el docente (desafíos, conceptos, objetivos, tareas, notas, derivaciones) tienen activado el corrector ortográfico del navegador en español. |
| 2 | Crear un desafío propio a partir del material | Corregido | En el editor del juego, cada nivel tiene "Añadir desafío": se elige el tipo (solo los que admite la plantilla) y el fragmento del material del que sale, que es obligatorio. El desafío nuevo trae textos de ejemplo y no se puede guardar hasta cambiarlos. Se pueden añadir 9 de los 11 tipos; quedan fuera "arrastrar a zona" (necesita una imagen con zonas) y "simulación" (necesita un modelo programado). |
| 3 | En el inicio de sesión el texto se monta sobre los iconos | Corregido | Lo que se escribe empieza después del icono. |
| 4 | Botón para ver la contraseña | Corregido | Botón con un ojo que muestra u oculta la contraseña; se usa con teclado y con lector de pantalla. |
| 5 | Las tarjetas de cursos crecen con cada estudiante | Corregido | La lista de estudiantes tiene altura fija (unos 4) y barra de desplazamiento; el formulario "Añadir estudiante" queda siempre a la vista. |
| 6 | Texto que parecía un error en Juegos y botón a resultados | Corregido | El texto de ayuda ya no muestra código; el consejo para escribir fórmulas está plegado y solo aparece en matemáticas, física, química o si el juego ya tiene fórmulas. Los juegos publicados tienen un botón "Ver resultados" arriba. |
| 7 | API caída | Revisado | En los registros del sitio publicado no aparecen caídas del servidor. Lo que fallaba era la generación de algunos juegos con la IA de Groq (respuestas que no eran JSON válido); para eso se añadió la opción de usar OpenCode (modelos GLM), pendiente de probar con su clave. |
| 8 | Una cuenta de psicólogo entraba por el formulario del docente (y al revés) | Corregido | El servidor comprueba el formulario por el que se entra: si la cuenta es del otro rol, no abre sesión y dice por dónde es, con un botón para ir allí. Hay una prueba automática nueva. |
| 9 | Fichas separadas cuando el docente deriva y el estudiante pide ayuda | Corregido | La bandeja del psicólogo muestra una tarjeta por estudiante con todo su historial: lo que pidió el estudiante y lo que derivó su docente, cada aviso con su propio estado y nota. Los cerrados quedan plegados como historial. |

Además: se revisaron todas las pantallas a 360 px de ancho (celular); la ficha de seguimiento del estudiante se salía del borde y quedó corregida.
