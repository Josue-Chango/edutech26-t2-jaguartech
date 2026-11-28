-- App del estudiante: avatar, tienda y misiones diarias.
-- Provisional en este esquema: cuando exista Wiñay STUDENT, estas tablas son suyas.

create table winay_scan.avatares (
  estudiante_id  uuid primary key references winay_core.usuarios (id) on delete cascade,
  config         jsonb not null,
  actualizado_en timestamptz not null default now()
);

-- Lo que el estudiante tiene: comprado con monedas (precio > 0), de regalo (0) o ganado en un juego (origen 'juego').
create table winay_scan.inventario (
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  articulo_id    text not null,
  precio         integer not null default 0 check (precio >= 0),
  origen         text not null check (origen in ('compra', 'juego', 'inicial')),
  obtenido_en    timestamptz not null default now(),
  primary key (estudiante_id, articulo_id)          -- nada se compra dos veces
);

-- Un premio de misión se cobra una sola vez por día.
create table winay_scan.misiones_reclamadas (
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  clave          text not null,
  dia            date not null,
  monedas        integer not null default 0 check (monedas >= 0),
  xp             integer not null default 0 check (xp >= 0),
  reclamada_en   timestamptz not null default now(),
  primary key (estudiante_id, clave, dia)
);
