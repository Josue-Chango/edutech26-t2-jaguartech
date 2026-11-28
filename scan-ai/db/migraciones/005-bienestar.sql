-- Bienestar: solicitudes de ayuda al psicólogo del colegio (DECE).
-- Provisional en este esquema: cuando exista el núcleo de Wiñay, esto es suyo.

alter table winay_core.usuarios drop constraint usuarios_rol_check;
alter table winay_core.usuarios add constraint usuarios_rol_check check (rol in ('docente', 'estudiante', 'admin', 'psicologo'));

create table winay_scan.solicitudes_ayuda (
  id             uuid primary key default gen_random_uuid(),
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  origen         text not null check (origen in ('estudiante', 'docente')),
  derivada_por   uuid references winay_core.usuarios (id),       -- el docente, cuando origen = 'docente'
  motivo         text not null check (motivo in ('quiero_hablar', 'me_siento_mal', 'problemas_con_companeros', 'problemas_en_casa', 'me_cuesta_estudiar', 'otro')),
  mensaje        text check (char_length(mensaje) <= 1000),      -- solo lo lee el psicólogo
  pronto         boolean not null default false,
  estado         text not null default 'nueva' check (estado in ('nueva', 'vista', 'en_seguimiento', 'cerrada')),
  nota_privada   text check (char_length(nota_privada) <= 4000), -- notas del psicólogo; no salen por ninguna otra ruta
  atendida_por   uuid references winay_core.usuarios (id),
  creada_en      timestamptz not null default now(),
  actualizada_en timestamptz not null default now(),
  constraint derivacion_con_docente check ((origen = 'docente') = (derivada_por is not null))
);

create index solicitudes_ayuda_estado_idx on winay_scan.solicitudes_ayuda (estado, pronto desc, creada_en);
-- Un estudiante tiene como mucho una solicitud propia abierta a la vez.
create unique index solicitud_abierta_por_estudiante on winay_scan.solicitudes_ayuda (estudiante_id) where origen = 'estudiante' and estado <> 'cerrada';
