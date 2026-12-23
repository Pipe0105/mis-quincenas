-- Qué secciones quiere ver cada persona en Inicio y en qué orden (null = las de siempre).
alter table public.perfiles add column if not exists inicio jsonb
  check (inicio is null or (jsonb_typeof(inicio) = 'array' and pg_column_size(inicio) < 1000));
