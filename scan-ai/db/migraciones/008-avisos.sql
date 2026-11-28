-- Avisos que reparte la automatización (n8n, WF16): recordatorios, alertas al psicólogo y resumen semanal.
-- "clave" evita repetir el mismo aviso a la misma persona si el workflow se ejecuta dos veces.

alter table winay_core.notificaciones add column clave text check (char_length(clave) <= 120);
create unique index notificaciones_clave_idx on winay_core.notificaciones (para, clave) where clave is not null;
create index notificaciones_para_idx on winay_core.notificaciones (para, creada_en desc);
