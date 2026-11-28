-- Fase 2: repaso a medida y versiones por grado.

-- Un repaso a medida juega solo algunos desafíos del juego publicado: aquí queda cuáles.
-- null = partida normal, con todos los desafíos.
alter table winay_scan.partidas
  add column desafios text[];

-- Para encontrar rápido las versiones de un mismo juego.
create index if not exists juegos_familia_estado_idx on winay_scan.juegos (familia_id) where estado <> 'archivado';
