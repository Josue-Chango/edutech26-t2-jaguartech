# Fallos
1. Correcciones gramaticales (se podria implementar un corrector automatico para las correcciones gramaticales)
2. Se debe agregar un apartado para poder insertar o crear un nuevo desafio en base a los documentos bases
3. Para el login falta editar los campos porque se sobremonta lo que se escribe con el contenido que tiene (iconos)
4. Para el login se debe tener el botoncito para poder observar la contraseña
5. En el apartado de cursos, se debe mejorar los cursos (los cursos deben ser las tarjetitas comprimidas como estan, pero a medida que se agregan los estudiantes aparece el problema de que se van agrandando poco a poco y si son demasiados estudiantes la tarjeta va a estar muy grande) Propuesta de solucion: Se debe implementar un listbox fijo, en donde muestre 3 o 4 estudiantes maximo y con un scroll bar poder observar los demas estudiantes!
[alt text](Fallo_ListBox.png)
6. Se encontro texto de notificacion de errores en la pantalla de docente en el apartado de Juegos, Ademas seria mejro poner un boton donde se redirija al apartado de resultados
![alt text](Apartado_Juegos.png)
7. solucionar api caida
8. Al momento de querer entrar en el apartado de docente y pongo credenciales de psicologo se entra como psicologo y no como docente, igualmente al revez, cuando entro al apartado de login del psicologo y pongo credenciales del docente entro como docente
9. Falla en el apartado de psicologo, al momento de que el profesor deriva a un estudiante se crea una ficha, pero si el estudiante tambien pide hablar con alguien se crea otra. Propuesta de solucion: se necesita ambas fichas, pero que se guarde en el historial del mismo estudiante, es decir, el psicologo guarda la ficha con el estado de derivado por el docente y tambien el de solicitud por estudiante, y ambos quedan guardado en el historial del estudiante