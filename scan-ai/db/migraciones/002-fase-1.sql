-- Fase 1: generar, publicar y jugar.
-- Se aplica sobre modelo-datos.sql. Cada archivo de esta carpeta se ejecuta una sola vez, en orden.

alter table winay_scan.juegos
  add column mensaje_estado text,                       -- explicación cuando la generación falla
  add column modelo_ia text,                            -- 'reglas' en el modo de demostración
  add column problemas jsonb not null default '[]';     -- lo que impide aprobar, calculado al guardar

-- Retirar un juego de un aula no borra sus partidas.
alter table winay_scan.publicaciones
  add column activa boolean not null default true;

-- Una partida guarda cómo terminó.
alter table winay_scan.partidas
  add column resumen jsonb;

create index publicaciones_aula_idx on winay_scan.publicaciones (aula_id) where activa;
create index partidas_publicacion_idx on winay_scan.partidas (publicacion_id);
