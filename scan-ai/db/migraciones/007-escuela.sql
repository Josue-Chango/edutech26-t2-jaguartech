-- Cuentas e inicio de sesión, perfil del docente, código de curso, tareas con entregas y notas de seguimiento.
-- Las tablas de winay_core siguen siendo provisionales: pertenecen al núcleo de Wiñay.

-- ---------------------------------------------------------------- cuentas y sesiones

create table winay_core.cuentas (
  usuario_id     uuid primary key references winay_core.usuarios (id) on delete cascade,
  correo         text unique,                        -- en minúsculas; null para estudiantes (entran con PIN)
  clave_hash     text not null,                      -- scrypt con sal; nunca la clave ni el PIN legibles
  actualizada_en timestamptz not null default now(),
  constraint correo_en_minusculas check (correo is null or correo = lower(correo))
);

create table winay_core.sesiones (
  token_hash   char(64) primary key,                 -- sha256 del token; el token solo vive en la cookie
  usuario_id   uuid not null references winay_core.usuarios (id) on delete cascade,
  creada_en    timestamptz not null default now(),
  expira_en    timestamptz not null
);
create index sesiones_usuario_idx on winay_core.sesiones (usuario_id);

-- Código con el que los estudiantes encuentran su curso al entrar.
alter table winay_core.aulas add column codigo text;
update winay_core.aulas set codigo = upper(substr(md5(id::text), 1, 6)) where codigo is null;
alter table winay_core.aulas alter column codigo set not null;
alter table winay_core.aulas add constraint aulas_codigo_unico unique (codigo);

-- ---------------------------------------------------------------- perfil del docente

create table winay_core.perfiles_docente (
  docente_id    uuid primary key references winay_core.usuarios (id) on delete cascade,
  institucion   text check (char_length(institucion) <= 120),
  cargo         text check (char_length(cargo) <= 80),
  materias      text[] not null default '{}',
  presentacion  text check (char_length(presentacion) <= 600),
  foto_clave    text,
  foto_huella   char(64),
  actualizado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------- tareas

create table winay_scan.tareas (
  id             uuid primary key default gen_random_uuid(),
  aula_id        uuid not null references winay_core.aulas (id) on delete cascade,
  docente_id     uuid not null references winay_core.usuarios (id),
  titulo         text not null check (char_length(titulo) between 1 and 120),
  instrucciones  text not null check (char_length(instrucciones) <= 4000),
  materia        winay_scan.materia not null,
  entrega_hasta  timestamptz,
  archivada      boolean not null default false,
  creada_en      timestamptz not null default now()
);
create index tareas_aula_idx on winay_scan.tareas (aula_id) where not archivada;

create table winay_scan.tarea_entregas (
  id                 uuid primary key default gen_random_uuid(),
  tarea_id           uuid not null references winay_scan.tareas (id) on delete cascade,
  estudiante_id      uuid not null references winay_core.usuarios (id) on delete cascade,
  estado             text not null default 'entregada' check (estado in ('entregada', 'revisada', 'devuelta')),
  texto              text check (char_length(texto) <= 4000),
  entregada_en       timestamptz not null default now(),
  a_tiempo           boolean not null default true,
  comentario_docente text check (char_length(comentario_docente) <= 2000),
  nota               numeric(3, 1) check (nota between 0 and 10),
  revisada_en        timestamptz,
  unique (tarea_id, estudiante_id)                   -- una entrega por estudiante; volver a entregar la reemplaza
);

create table winay_scan.entrega_archivos (
  id          uuid primary key default gen_random_uuid(),
  entrega_id  uuid not null references winay_scan.tarea_entregas (id) on delete cascade,
  orden       smallint not null,
  clave       text not null,
  huella      char(64) not null
);

-- ---------------------------------------------------------------- seguimiento

-- Notas sobre un estudiante. Las del psicólogo son siempre privadas; las del docente solo las ve
-- el psicólogo si el docente lo marca.
create table winay_scan.seguimiento_notas (
  id             uuid primary key default gen_random_uuid(),
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  autor_id       uuid not null references winay_core.usuarios (id),
  autor_rol      text not null check (autor_rol in ('docente', 'psicologo')),
  texto          text not null check (char_length(texto) between 1 and 2000),
  compartida_con_psicologo boolean not null default false,
  creada_en      timestamptz not null default now(),
  constraint psicologo_no_comparte check (autor_rol = 'docente' or not compartida_con_psicologo)
);
create index seguimiento_notas_estudiante_idx on winay_scan.seguimiento_notas (estudiante_id, creada_en desc);
