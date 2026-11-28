# Datos

Dataset ficticio oficial del Hackathon EduTech Eight Academy by n8n (2026).
Dominio público (CC0), 100 % sintético: **no corresponde a personas reales**.
Fuente: edutech-hackathon-2026.netlify.app/tracks.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `estudiantes.csv` | 240 estudiantes (códigos EST-###, nombres ficticios) |
| `notas.csv` | 10.080 notas (240 × 7 materias × 3 parciales × 2 quimestres) |
| `asistencia.csv` | 18.480 registros de asistencia (sep–dic 2025) |
| `horarios.csv` | 420 bloques de clase |
| `docentes.csv` | 14 docentes (DOC-##) |
| `pensiones.csv` | Incluido porque viene en el dataset oficial, pero Ñan NO lo usa: cobranza y procesos administrativos son Track 3 (ver README) |

## Notas de uso

- **Fecha de corte de los datos: 2025-12-19 (`NAN_AS_OF`).** Toda
  referencia a "último mes" en la app se deriva de esa fecha, nunca del
  reloj del sistema (los datos terminan en diciembre de 2025).
- `retos.csv` (banco de micro-retos del refuerzo) se genera dentro de la
  ventana oficial y se declara en AI_USAGE.md.
- Nunca se cargan datos reales de estudiantes (LOPDP).
