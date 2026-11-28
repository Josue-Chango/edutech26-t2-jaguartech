# Ñan — el expediente escolar abierto del estudiante

> Tu expediente claro y accesible, con un radar que avisa qué está cayendo
> ANTES de que llegue el boletín — y un camino de refuerzo gamificado:
> micro-retos adaptativos con formatos visuales/auditivos accesibles,
> monedas Ñan que se ganan resolviendo retos (individuales o en duelo VS)
> y se gastan en la tienda del avatar, que se equipa con cada progreso del
> estudiante para recuperar su confianza.
> Hackathon EduTech Eight Academy by n8n · Track 2 · 2026.

Equipo: JaguarTech · Integrantes: Alejandro Obando, Joel Ortiz, Addony
Calero, Alejandro Obando y Josue Chango · Categoría: Open

**Track 2 · Sistemas que el estudiante usa a diario.**
Ñan monta sobre el expediente que el estudiante ya consulta (notas,
asistencia, horario) y lo hace más ÚTIL (interpreta tendencias y avisa a
tiempo, en lugar de esperar el boletín), ABIERTO (esquema JSON público que
funciona sobre cualquier export CSV de Runachay o cualquier LMS) y
CONFIABLE (cálculo determinista en cada flujo — la IA solo redacta, nunca
calcula).

## El problema

En el colegio del dataset oficial (240 estudiantes, 8vo EGB a 3ro BGU):
- **117 de 240 estudiantes (49 %)** cayeron de nota aprobada (≥7) a
  reprobada (<7) en al menos una materia entre el parcial 1 y el parcial 3
  del primer quimestre, y **161 de 240 (67 %)** terminaron ese parcial con
  al menos una materia por debajo de 7.
- **148 (62 %)** tuvieron al menos una materia con caída de un punto o más
  en ese periodo.
- **65 (27 %)** acumularon 5 o más faltas injustificadas entre septiembre y
  diciembre.
- **92 (38 %)** tienen una necesidad educativa específica y usan sistemas
  que no fueron diseñados para ellos.

El sistema lo sabe todo desde el día en que el docente sube la nota. El
estudiante se entera semanas después, cuando llega el boletín. Los portales
que usa a diario (Runachay, LMS) muestran datos crudos pero no interpretan
nada ni avisan a nadie.

## El usuario

Gabriel, 2do BGU (EST-194 en el dataset sintético): estudiante promedio,
sin NEE. En el parcial 1 tenía 7.47 en Lengua y Literatura; en el parcial 3,
4.45. Su promedio general cruzó de 7.26 a 6.71 — bajó la línea de
aprobación — y en diciembre empezó a faltar. Su representante (REP-165)
tiene dos hijos en el colegio y hoy solo ve un PDF al final del quimestre.

Sebastián, 8vo EGB (EST-008, discapacidad visual): buen estudiante, pero la
mayoría de portales escolares no se navegan con lector de pantalla. El panel
de Ñan funciona solo con teclado.

## Evidencia de campo

[COMPLETAR: UNA cita textual de la entrevista, con código y fecha — p. ej.
"ENT-01, estudiante de BGU, 28/11/2026: «me enteré cuando llegó el boletín,
ya no había qué hacer»". No usar nombres reales de menores: solo el código.]

## Arquitectura — n8n como backend

**n8n es el backend de Ñan.** El panel del estudiante consume únicamente
webhooks de n8n: toda la lógica (señales del radar, niveles del refuerzo,
monedas, tienda y duelos) se computa en nodos Code de n8n — nada de la
lógica vive en el frontend.

- **Datos**: dataset oficial sintético en `data/*.csv` (240 estudiantes,
  10.080 notas), cargado desde los CSV.
- **n8n (backend)**: webhooks + nodos Code — API del panel · Radar semanal
  · Refuerzo con monedas Ñan, tienda del avatar y duelos VS.
- **Panel del estudiante**: página web que consume esos webhooks —
  expediente claro + avatar Ñan.

Diagrama: docs/arquitectura.png

**Más adelante** (roadmap): base de datos dedicada en producción,
deployment del panel, aviso al representante y credencial verificable.

## Licencia

MIT
