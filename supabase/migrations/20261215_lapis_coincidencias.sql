-- LAPIS · Módulo Coincidencias
-- Ejecutar manualmente en Supabase SQL Editor. No modifica tablas oficiales.
create extension if not exists pgcrypto;

create table if not exists public.lapis_conciliacion_lotes (
  id uuid primary key default gen_random_uuid(),
  nombre_archivo text not null,
  empleado text not null,
  importado_por text not null,
  total_registros integer not null default 0,
  creado_en timestamptz not null default now(),
  huella_archivo text not null unique
);

create table if not exists public.lapis_conciliacion_registros (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lapis_conciliacion_lotes(id) on delete cascade,
  empleado text not null,
  fila_origen integer,
  celdas_marcadas text,
  colores_detectados text,
  licencia text,
  protocolo text,
  nombre_externo text,
  cementerio_externo text,
  sector_externo text,
  pabellon_externo text,
  galeria_externa text,
  lugar_inh text,
  lugar_no text,
  datos_origen jsonb not null default '{}'::jsonb,
  estado text not null default 'pendiente'
    check (estado in ('pendiente','confirmada','parcial','discrepancia')),
  observacion text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists lapis_conc_registros_lote_idx on public.lapis_conciliacion_registros(lote_id);
create index if not exists lapis_conc_registros_estado_idx on public.lapis_conciliacion_registros(estado);
create index if not exists lapis_conc_registros_empleado_idx on public.lapis_conciliacion_registros(empleado);
create index if not exists lapis_conc_registros_nombre_idx on public.lapis_conciliacion_registros using gin (to_tsvector('simple', coalesce(nombre_externo,'')));

alter table public.lapis_conciliacion_lotes enable row level security;
alter table public.lapis_conciliacion_registros enable row level security;
-- Acceso exclusivo mediante backend con SUPABASE_SECRET_KEY. No crear políticas públicas.
