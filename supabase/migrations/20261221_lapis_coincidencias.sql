-- Tablas auxiliares de Coincidencias LAPIS. No modifica el inventario oficial.
create table if not exists public.lapis_conciliacion_lotes (
 id uuid primary key default gen_random_uuid(),
 nombre_archivo text not null, empleado text not null, importado_por text not null,
 total_registros integer not null default 0 check (total_registros >= 0),
 huella_archivo text not null unique, creado_en timestamptz not null default now()
);
create table if not exists public.lapis_conciliacion_registros (
 id uuid primary key default gen_random_uuid(),
 lote_id uuid not null references public.lapis_conciliacion_lotes(id) on delete cascade,
 empleado text not null default 'Sin asignar', personal text, archivo_origen text, hoja_origen text,
 fila_origen integer, celdas_marcadas text, colores_detectados text,
 numero_celdas_marcadas integer not null default 0, marca_coincidencia boolean not null default false,
 fecha_inh text, licencia text, protocolo text, nombre_externo text, adulto_parvulo text,
 cementerio_externo text, sector_externo text, pabellon_externo text, galeria_externa text,
 lugar_inh text, lugar_no text, fila_externa text, datos_origen jsonb not null default '{}'::jsonb,
 estado text not null default 'pendiente' check (estado in ('pendiente','confirmada','parcial','discrepancia')),
 observacion text not null default '', creado_en timestamptz not null default now(),
 actualizado_en timestamptz not null default now(),
 constraint lapis_conciliacion_lote_fila_uk unique (lote_id, fila_origen)
);
create table if not exists public.lapis_conciliacion_cortes (
 id uuid primary key default gen_random_uuid(), etiqueta text not null,
 fecha_corte timestamptz not null default now(), creado_por text not null,
 total_excel integer not null default 0, coincidencias_marcadas integer not null default 0,
 sin_marca integer not null default 0, sin_revisar integer not null default 0,
 revisadas_sin_coincidencia integer not null default 0, pendientes_validacion integer not null default 0,
 confirmadas integer not null default 0, parciales integer not null default 0,
 discrepancias integer not null default 0, con_variantes integer not null default 0,
 detalle_por_empleado jsonb not null default '{}'::jsonb
);
create index if not exists lapis_conciliacion_registros_lote_idx on public.lapis_conciliacion_registros(lote_id, fila_origen);
create index if not exists lapis_conciliacion_registros_estado_idx on public.lapis_conciliacion_registros(estado);
create index if not exists lapis_conciliacion_cortes_fecha_idx on public.lapis_conciliacion_cortes(fecha_corte desc);
alter table public.lapis_conciliacion_lotes enable row level security;
alter table public.lapis_conciliacion_registros enable row level security;
alter table public.lapis_conciliacion_cortes enable row level security;
