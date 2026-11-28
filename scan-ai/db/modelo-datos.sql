-- =====================================================================
-- Wiñay SCAN AI (Módulo 13) · Modelo de datos
-- PostgreSQL 15 o superior.
--
-- Dos esquemas:
--   winay_core  Tablas mínimas que pertenecen a otros módulos (TEACHER,
--               STUDENT). Aquí solo se declaran para que las claves
--               foráneas funcionen; cuando esos módulos existan, se
--               sustituyen por las suyas.
--   winay_scan  Todo lo propio de este módulo.
--
-- Reglas que la base de datos impone por sí misma (no dependen del
-- código de la aplicación):
--   1. Un bloque ilegible no puede tener texto.
--   2. Un juego solo nace de una extracción confirmada por el docente.
--   3. Un juego no pasa a aprobado/publicado sin aprobación del docente
--      dueño, sobre el contenido exacto que aprobó y sin observaciones.
--   4. Un juego solo se publica en un aula si está aprobado.
--   5. El peso del tiempo en la puntuación no supera 0.2.
-- =====================================================================

-- gen_random_uuid() viene incluido desde PostgreSQL 13: no hace falta ninguna extensión.

create schema if not exists winay_core;
create schema if not exists winay_scan;

-- ---------------------------------------------------------------------
-- winay_core · mínimos compartidos (provisional)
-- ---------------------------------------------------------------------

create table winay_core.usuarios (
  id          uuid primary key default gen_random_uuid(),
  rol         text not null check (rol in ('docente', 'estudiante', 'admin')),
  nombre      text not null,
  creado_en   timestamptz not null default now()
);

create table winay_core.aulas (
  id           uuid primary key default gen_random_uuid(),
  docente_id   uuid not null references winay_core.usuarios (id),
  nombre       text not null,
  grado_etapa  text not null check (grado_etapa in ('INICIAL', 'EGB', 'BGU')),
  grado_nivel  smallint not null check (grado_nivel between 1 and 10),
  creado_en    timestamptz not null default now()
);

create table winay_core.aula_estudiantes (
  aula_id        uuid not null references winay_core.aulas (id) on delete cascade,
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  primary key (aula_id, estudiante_id)
);

-- Avisos para docentes y estudiantes. Provisional: el módulo de notificaciones
-- pertenece al núcleo de Wiñay.
create table winay_core.notificaciones (
  id          bigint generated always as identity primary key,
  para        uuid not null references winay_core.usuarios (id) on delete cascade,
  tipo        text not null,                        -- scan.contenido_por_confirmar, scan.requiere_imagen_clara…
  datos       jsonb not null default '{}',
  leida       boolean not null default false,
  creada_en   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------

create type winay_scan.materia as enum (
  'matematicas', 'lengua_literatura', 'ciencias_naturales', 'fisica',
  'quimica', 'estudios_sociales', 'ingles', 'otra'
);

create type winay_scan.estado_material as enum (
  'subido', 'analizando', 'requiere_imagen_clara', 'contenido_por_confirmar',
  'contenido_confirmado', 'error_analisis', 'archivado'
);

create type winay_scan.estado_extraccion as enum (
  'en_proceso', 'por_confirmar', 'confirmada', 'descartada'
);

create type winay_scan.estado_juego as enum (
  'generando', 'generacion_fallida', 'en_revision', 'aprobado', 'publicado', 'archivado'
);

create type winay_scan.modalidad as enum ('individual', 'cooperativo', 'competitivo', 'equipos');

-- ---------------------------------------------------------------------
-- 1. Biblioteca docente: materiales y archivos
-- ---------------------------------------------------------------------

create table winay_scan.materiales (
  id            uuid primary key default gen_random_uuid(),
  docente_id    uuid not null references winay_core.usuarios (id),
  titulo        text not null,
  materia       winay_scan.materia,                 -- la elige el docente o la propone la IA
  grado_etapa   text check (grado_etapa in ('INICIAL', 'EGB', 'BGU')),
  grado_nivel   smallint check (grado_nivel between 1 and 10),
  unidad        text,
  estado        winay_scan.estado_material not null default 'subido',
  mensaje_estado text,                              -- explicación para el docente (fotos por repetir, error)
  paginas_por_repetir smallint[] not null default '{}',
  ejecucion_n8n text,                               -- última ejecución de WF15 que lo procesó
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index materiales_biblioteca_idx
  on winay_scan.materiales (docente_id, grado_etapa, grado_nivel, materia, unidad);

create table winay_scan.material_archivos (
  id               uuid primary key default gen_random_uuid(),
  material_id      uuid not null references winay_scan.materiales (id) on delete cascade,
  pagina           smallint not null check (pagina >= 1),
  origen           text not null check (origen in ('camara', 'imagen', 'pdf')),
  mime             text not null check (mime in ('image/jpeg', 'image/png', 'application/pdf')),
  clave_original   text not null,                   -- imagen subida, ya orientada y sin metadatos
  clave_procesada  text,                            -- tras recortar, rotar y mejorar
  ajustes          jsonb not null default '{}',     -- {recorte, rotacion, mejora} aplicados por el docente
  avisos           text[] not null default '{}',    -- oscura, baja_resolucion, borrosa
  bytes            integer not null check (bytes > 0),
  sha256           char(64) not null,               -- huella de lo que subió el docente
  huella_procesada char(64),                        -- huella de la imagen que se analiza; si no cambia, no se vuelve a leer
  ancho_px         integer,
  alto_px          integer,
  creado_en        timestamptz not null default now(),
  -- Diferible para poder reordenar las páginas dentro de una transacción.
  unique (material_id, pagina) deferrable initially deferred
);

-- ---------------------------------------------------------------------
-- 2. Análisis: extracción, bloques, conceptos y objetivos
-- ---------------------------------------------------------------------

create table winay_scan.extracciones (
  id                 uuid primary key default gen_random_uuid(),
  material_id        uuid not null references winay_scan.materiales (id) on delete cascade,
  version            integer not null default 1,
  estado             winay_scan.estado_extraccion not null default 'en_proceso',
  legibilidad_global numeric(4, 3) check (legibilidad_global between 0 and 1),
  borrador           jsonb,                         -- contenido en revisión: lo que el docente va corrigiendo
  contenido          jsonb,                         -- documento final validado (contenido-extraido.schema.json); solo al confirmar
  propuesta          jsonb,                         -- modalidades de juego sugeridas por la IA
  modelo_ia          text,
  confirmado_por     uuid references winay_core.usuarios (id),
  confirmado_en      timestamptz,
  creado_en          timestamptz not null default now(),
  unique (material_id, version),
  constraint extraccion_confirmada_con_firma check (
    estado <> 'confirmada' or (confirmado_por is not null and confirmado_en is not null and contenido is not null)
  )
);

-- Resultado de leer cada página.
create table winay_scan.extraccion_paginas (
  extraccion_id   uuid not null references winay_scan.extracciones (id) on delete cascade,
  archivo_id      uuid not null references winay_scan.material_archivos (id) on delete cascade,
  numero          smallint not null check (numero >= 1),
  legibilidad     numeric(4, 3) not null check (legibilidad between 0 and 1),
  estado          text not null check (estado in ('legible', 'parcial', 'ilegible')),
  motivo_ilegible text check (motivo_ilegible in ('borrosa', 'oscura', 'recortada', 'inclinada', 'baja_resolucion', 'tachada', 'reflejo', 'otro')),
  datos_personales boolean not null default false,
  huella_imagen   char(64),                         -- imagen que se leyó (material_archivos.huella_procesada)
  primary key (extraccion_id, archivo_id)
);

create table winay_scan.extraccion_bloques (
  id              uuid primary key default gen_random_uuid(),
  extraccion_id   uuid not null references winay_scan.extracciones (id) on delete cascade,
  archivo_id      uuid not null references winay_scan.material_archivos (id) on delete cascade,
  orden           smallint not null default 1,
  clave           text not null check (clave ~ '^p[0-9]{1,3}-b[0-9]{1,3}$'),
  tipo            text not null check (tipo in ('titulo', 'texto', 'definicion', 'formula', 'ejercicio', 'ejemplo', 'diagrama', 'tabla', 'lista', 'nota')),
  origen          text not null check (origen in ('manuscrito', 'impreso', 'dibujo')),
  legible         boolean not null,
  confianza       numeric(4, 3) not null check (confianza between 0 and 1),
  texto           text,                             -- transcripción de la IA
  latex           text,
  descripcion_visual text,
  elementos       jsonb not null default '[]',      -- partes rotuladas de un diagrama
  region          jsonb,
  texto_docente   text,                             -- corrección manual; tiene prioridad sobre "texto"
  corregido_por   uuid references winay_core.usuarios (id),
  corregido_en    timestamptz,
  unique (extraccion_id, clave),
  -- Regla 1: lo que no se lee no se rellena.
  constraint bloque_ilegible_sin_texto check (legible or texto is null)
);

-- Un bloque sirve para generar juegos si la IA lo leyó o el docente lo escribió.
create view winay_scan.bloques_utilizables as
  select b.*, coalesce(b.texto_docente, b.texto) as texto_final
  from winay_scan.extraccion_bloques b
  where b.legible or b.texto_docente is not null;

create table winay_scan.conceptos (
  id                   uuid primary key default gen_random_uuid(),
  extraccion_id        uuid not null references winay_scan.extracciones (id) on delete cascade,
  clave                text not null,               -- c1, c2… dentro de la extracción
  nombre               text not null,
  definicion           text,
  bloques_fuente       text[] not null check (cardinality(bloques_fuente) >= 1),
  concepto_canonico_id uuid,                        -- enlace al mapa de conceptos de Wiñay AI (clave lógica)
  unique (extraccion_id, clave)
);

create index conceptos_canonico_idx on winay_scan.conceptos (concepto_canonico_id);

create table winay_scan.objetivos (
  id             uuid primary key default gen_random_uuid(),
  extraccion_id  uuid not null references winay_scan.extracciones (id) on delete cascade,
  clave          text not null,                     -- obj1, obj2…
  descripcion    text not null,
  nivel_bloom    text check (nivel_bloom in ('recordar', 'comprender', 'aplicar', 'analizar', 'evaluar', 'crear')),
  origen         text not null check (origen in ('explicito', 'inferido')),
  unique (extraccion_id, clave)
);

-- ---------------------------------------------------------------------
-- 3. Catálogo: plantillas de juego
-- ---------------------------------------------------------------------

create table winay_scan.plantillas (
  clave        text primary key,                    -- escape_room, aventura_3d…
  nombre       text not null,
  version      text not null default '1.0',
  motor        text not null check (motor in ('ui', '2d', '3d')),
  mecanicas    text[] not null check (cardinality(mecanicas) >= 1),
  eventos      text[] not null,
  jugadores_min smallint not null default 1,
  jugadores_max smallint not null default 1,
  activa       boolean not null default false       -- solo las plantillas ya programadas se ofrecen
);

-- ---------------------------------------------------------------------
-- 4. Juegos
-- ---------------------------------------------------------------------

create table winay_scan.juegos (
  id               uuid primary key default gen_random_uuid(),
  familia_id       uuid not null,                   -- agrupa versiones del mismo contenido por grado
  material_id      uuid not null references winay_scan.materiales (id),
  extraccion_id    uuid not null references winay_scan.extracciones (id),
  docente_id       uuid not null references winay_core.usuarios (id),
  plantilla_clave  text not null references winay_scan.plantillas (clave),
  titulo           text not null,
  materia          winay_scan.materia not null,
  grado_etapa      text not null check (grado_etapa in ('INICIAL', 'EGB', 'BGU')),
  grado_nivel      smallint not null check (grado_nivel between 1 and 10),
  modalidad        winay_scan.modalidad not null default 'individual',
  estado           winay_scan.estado_juego not null default 'generando',
  configuracion    jsonb not null,                  -- lo que eligió el docente (sección 6)
  contenido        jsonb,                           -- documento completo (juego.schema.json)
  contenido_sha256 char(64),                        -- huella del contenido vigente
  observaciones_pendientes integer not null default 0 check (observaciones_pendientes >= 0),
  probado_por_docente boolean not null default false,
  aprobado_por     uuid references winay_core.usuarios (id),
  aprobado_en      timestamptz,
  aprobado_sha256  char(64),                        -- huella del contenido que el docente aprobó
  publicado_en     timestamptz,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),

  -- Regla 3: sin revisión del docente no hay publicación.
  constraint juego_aprobado_por_su_docente check (
    estado not in ('aprobado', 'publicado')
    or (
      aprobado_por is not null
      and aprobado_por = docente_id
      and aprobado_en is not null
      and contenido is not null
      and aprobado_sha256 is not null
      and aprobado_sha256 = contenido_sha256
      and observaciones_pendientes = 0
    )
  ),
  -- Regla 5: se evalúa conocimiento, no velocidad.
  constraint juego_tiempo_no_domina check (
    contenido is null
    or coalesce((contenido #>> '{puntuacion,pesos,tiempo}')::numeric, 0) <= 0.2
  )
);

create index juegos_docente_idx on winay_scan.juegos (docente_id, estado);
create index juegos_familia_idx on winay_scan.juegos (familia_id, grado_etapa, grado_nivel);

-- Regla 2: un juego solo nace de contenido que el docente ya confirmó.
create function winay_scan.exigir_extraccion_confirmada() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1 from winay_scan.extracciones e
    where e.id = new.extraccion_id and e.estado = 'confirmada'
  ) then
    raise exception 'El contenido extraído debe estar confirmado por el docente antes de generar un juego';
  end if;
  return new;
end;
$$;

create trigger juegos_extraccion_confirmada
  before insert on winay_scan.juegos
  for each row execute function winay_scan.exigir_extraccion_confirmada();

-- Historial de ediciones del docente en el editor.
create table winay_scan.juego_versiones (
  id            bigint generated always as identity primary key,
  juego_id      uuid not null references winay_scan.juegos (id) on delete cascade,
  version       integer not null,
  autor         text not null check (autor in ('ia', 'docente')),
  autor_id      uuid references winay_core.usuarios (id),
  contenido     jsonb not null,
  contenido_sha256 char(64) not null,
  resumen_cambios text,
  creado_en     timestamptz not null default now(),
  unique (juego_id, version)
);

-- Desafíos desnormalizados para analítica y aprendizaje adaptativo.
create table winay_scan.juego_desafios (
  id            uuid primary key default gen_random_uuid(),
  juego_id      uuid not null references winay_scan.juegos (id) on delete cascade,
  clave         text not null,                      -- d1, d2…
  nivel         smallint not null,
  mecanica      text not null,
  integracion   text not null check (integracion in ('intrinseca', 'puerta')),
  dificultad    smallint not null check (dificultad between 1 and 5),
  concepto_id   uuid not null references winay_scan.conceptos (id),
  objetivo_id   uuid references winay_scan.objetivos (id),
  bloques_fuente text[] not null check (cardinality(bloques_fuente) >= 1),
  validacion    text not null default 'con_observaciones'
                check (validacion in ('verificado', 'con_observaciones', 'invalido', 'corregido_por_docente')),
  unique (juego_id, clave)
);

-- ---------------------------------------------------------------------
-- 5. Publicación y partidas (Wiñay WORLD / Wiñay BATTLE)
-- ---------------------------------------------------------------------

create table winay_scan.publicaciones (
  id              uuid primary key default gen_random_uuid(),
  juego_id        uuid not null references winay_scan.juegos (id),
  aula_id         uuid not null references winay_core.aulas (id),
  publicado_por   uuid not null references winay_core.usuarios (id),
  disponible_desde timestamptz not null default now(),
  disponible_hasta timestamptz,
  en_winay_world  boolean not null default true,
  permite_torneo  boolean not null default false,
  creado_en       timestamptz not null default now(),
  unique (juego_id, aula_id)
);

-- Regla 4: solo se publica lo aprobado.
create function winay_scan.exigir_juego_aprobado() returns trigger
language plpgsql as $$
begin
  if not exists (
    select 1 from winay_scan.juegos j
    where j.id = new.juego_id
      and j.estado in ('aprobado', 'publicado')
      and j.docente_id = new.publicado_por
  ) then
    raise exception 'Solo el docente que aprobó el juego puede publicarlo en un aula';
  end if;
  return new;
end;
$$;

create trigger publicaciones_juego_aprobado
  before insert on winay_scan.publicaciones
  for each row execute function winay_scan.exigir_juego_aprobado();

create table winay_scan.partidas (
  id              uuid primary key default gen_random_uuid(),
  publicacion_id  uuid not null references winay_scan.publicaciones (id),
  modalidad       winay_scan.modalidad not null,
  torneo_id       uuid,                             -- clave lógica a Wiñay BATTLE
  estado          text not null default 'en_curso' check (estado in ('en_espera', 'en_curso', 'terminada', 'abandonada')),
  iniciada_en     timestamptz not null default now(),
  terminada_en    timestamptz
);

create table winay_scan.partida_jugadores (
  partida_id     uuid not null references winay_scan.partidas (id) on delete cascade,
  estudiante_id  uuid not null references winay_core.usuarios (id),
  equipo         text,
  invitado_por   uuid references winay_core.usuarios (id),
  avatar         jsonb,                             -- copia del avatar con el que jugó
  precision_pct  numeric(5, 2),
  puntaje        integer,
  completo       boolean not null default false,
  primary key (partida_id, estudiante_id)
);

create table winay_scan.intentos (
  id             bigint generated always as identity primary key,
  partida_id     uuid not null references winay_scan.partidas (id) on delete cascade,
  estudiante_id  uuid not null references winay_core.usuarios (id),
  desafio_id     uuid not null references winay_scan.juego_desafios (id),
  numero         smallint not null check (numero >= 1),
  correcto       boolean not null,
  respuesta      jsonb not null,
  confusion      text,                              -- clave de errores_comunes cuando coincide
  pistas_usadas  smallint not null default 0,
  tiempo_ms      integer check (tiempo_ms >= 0),
  creado_en      timestamptz not null default now()
);

create index intentos_estudiante_idx on winay_scan.intentos (estudiante_id, desafio_id);
create index intentos_confusion_idx on winay_scan.intentos (confusion) where confusion is not null;

-- ---------------------------------------------------------------------
-- 6. Aprendizaje y recompensas
-- ---------------------------------------------------------------------

create table winay_scan.dominio_conceptos (
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  concepto_id    uuid not null references winay_scan.conceptos (id) on delete cascade,
  dominio        numeric(4, 3) not null default 0 check (dominio between 0 and 1),
  evidencias     integer not null default 0,
  estado         text not null default 'en_progreso' check (estado in ('en_progreso', 'dominado', 'con_dificultad')),
  ultima_confusion text,
  actualizado_en timestamptz not null default now(),
  primary key (estudiante_id, concepto_id)
);

create table winay_scan.recompensas (
  id             bigint generated always as identity primary key,
  partida_id     uuid not null references winay_scan.partidas (id) on delete cascade,
  estudiante_id  uuid not null references winay_core.usuarios (id),
  xp             integer not null default 0 check (xp >= 0),
  monedas        integer not null default 0 check (monedas >= 0),
  accesorios     text[] not null default '{}',
  motivo         text not null check (motivo in ('partida_completada', 'dominio_de_conceptos', 'mejora', 'torneo', 'colaboracion')),
  otorgada_en    timestamptz not null default now(),
  unique (partida_id, estudiante_id, motivo)        -- una partida no paga dos veces por lo mismo
);

create table winay_scan.recomendaciones (
  id             bigint generated always as identity primary key,
  estudiante_id  uuid not null references winay_core.usuarios (id) on delete cascade,
  concepto_id    uuid not null references winay_scan.conceptos (id) on delete cascade,
  juego_id       uuid references winay_scan.juegos (id) on delete set null,
  motivo         text not null check (motivo in ('reforzar_dificultad', 'siguiente_concepto', 'repaso')),
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'aceptada', 'completada', 'descartada')),
  creada_en      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 7. Trazabilidad de la automatización (n8n WF15) y de la IA
-- ---------------------------------------------------------------------

create table winay_scan.trabajos_ia (
  id             bigint generated always as identity primary key,
  material_id    uuid references winay_scan.materiales (id) on delete cascade,
  juego_id       uuid references winay_scan.juegos (id) on delete cascade,
  tramo          text not null check (tramo in ('analisis', 'generacion', 'publicacion')),
  paso           text not null,                     -- extraccion_pagina, estructuracion, propuesta, plan, nivel, verificacion
  ejecucion_n8n  text,
  modelo_ia      text,
  tokens_entrada integer,
  tokens_salida  integer,
  motivo_parada  text,
  estado         text not null check (estado in ('ok', 'reintento', 'error', 'rechazado')),
  detalle        text,
  creado_en      timestamptz not null default now()
);

create table winay_scan.auditoria (
  id          bigint generated always as identity primary key,
  actor_id    uuid references winay_core.usuarios (id),
  accion      text not null,                        -- confirmar_contenido, editar_juego, aprobar, publicar, despublicar…
  entidad     text not null,
  entidad_id  uuid not null,
  detalle     jsonb,
  creado_en   timestamptz not null default now()
);
