-- LAPIS · Cobertura completa e histórico semanal de Coincidencias
-- Ejecutar después de 20261215_lapis_coincidencias.sql.
-- No modifica tablas oficiales de cementerios, bóvedas o fallecidos.

create table if not exists public.lapis_conciliacion_fuente (
  id uuid primary key default gen_random_uuid(),
  base_lote_id uuid not null references public.lapis_conciliacion_lotes(id) on delete cascade,
  fila_excel integer not null,
  datos_origen jsonb not null default '{}'::jsonb,
  variantes_fuente jsonb not null default '{}'::jsonb,
  tiene_variantes boolean not null default false,
  marca_coincidencia boolean not null default false,
  empleado_coincidencia text,
  celdas_marcadas text,
  colores_detectados text,
  numero_celdas_marcadas integer,
  estado_revision text not null default 'sin_revisar'
    check (estado_revision in (
      'sin_revisar',
      'revisada_sin_coincidencia',
      'pendiente_validacion',
      'confirmada',
      'parcial',
      'discrepancia'
    )),
  observacion text,
  revisado_por text,
  revisado_en timestamptz,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  unique(base_lote_id, fila_excel)
);

create index if not exists lapis_conc_fuente_fila_idx
  on public.lapis_conciliacion_fuente(fila_excel);
create index if not exists lapis_conc_fuente_estado_idx
  on public.lapis_conciliacion_fuente(estado_revision);
create index if not exists lapis_conc_fuente_empleado_idx
  on public.lapis_conciliacion_fuente(empleado_coincidencia);

create table if not exists public.lapis_conciliacion_cortes (
  id uuid primary key default gen_random_uuid(),
  base_lote_id uuid references public.lapis_conciliacion_lotes(id) on delete set null,
  etiqueta text not null,
  fecha_corte timestamptz not null default now(),
  creado_por text not null,
  total_excel integer not null default 0,
  coincidencias_marcadas integer not null default 0,
  sin_marca integer not null default 0,
  sin_revisar integer not null default 0,
  revisadas_sin_coincidencia integer not null default 0,
  pendientes_validacion integer not null default 0,
  confirmadas integer not null default 0,
  parciales integer not null default 0,
  discrepancias integer not null default 0,
  por_empleado jsonb not null default '{}'::jsonb,
  notas text
);

create index if not exists lapis_conc_cortes_fecha_idx
  on public.lapis_conciliacion_cortes(fecha_corte desc);

alter table public.lapis_conciliacion_fuente enable row level security;
alter table public.lapis_conciliacion_cortes enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.lapis_conciliacion_fuente,
     public.lapis_conciliacion_cortes
  to service_role;
