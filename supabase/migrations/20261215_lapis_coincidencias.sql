-- LAPIS · Esquema auxiliar del módulo Coincidencias
-- Seguro para ejecutar: solo crea dos tablas nuevas y sus índices.
-- No altera ni actualiza cementerios, sepulturas o fallecidos.
create table if not exists public.lapis_conciliacion_lotes (
  id uuid primary key default gen_random_uuid(),
  nombre_archivo text not null,
  empleado text not null,
  importado_por text not null,
  total_registros integer not null default 0 check (total_registros >= 0),
  huella_archivo text not null unique,
  creado_en timestamptz not null default now()
);

create table if not exists public.lapis_conciliacion_registros (
  id uuid primary key default gen_random_uuid(),
  lote_id uuid not null references public.lapis_conciliacion_lotes(id) on delete cascade,

  -- Quién hizo la revisión y de qué archivo/fila provino el dato.
  empleado text not null,
  personal text,
  archivo_origen text,
  hoja_origen text,
  fila_origen integer,

  -- Evidencia de la coincidencia marcada en Excel.
  celdas_marcadas text,
  colores_detectados text,
  numero_celdas_marcadas integer,
  marca_coincidencia boolean not null default true,

  -- Campos de referencia del archivo externo (se conservan como texto
  -- para respetar ceros a la izquierda y formatos originales).
  fecha_inh text,
  licencia text,
  protocolo text,
  nombre_externo text,
  adulto_parvulo text,
  cementerio_externo text,
  sector_externo text,
  pabellon_externo text,
  galeria_externa text,
  lugar_inh text,
  lugar_no text,
  fila_externa text,

  -- Fila completa original: conserva también las demás columnas del Excel.
  datos_origen jsonb not null default '{}'::jsonb,

  estado text not null default 'pendiente'
    check (estado in ('pendiente','confirmada','parcial','discrepancia')),
  observacion text,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index if not exists lapis_conc_registros_lote_idx
  on public.lapis_conciliacion_registros(lote_id);
create index if not exists lapis_conc_registros_estado_idx
  on public.lapis_conciliacion_registros(estado);
create index if not exists lapis_conc_registros_empleado_idx
  on public.lapis_conciliacion_registros(empleado);
create index if not exists lapis_conc_registros_nombre_idx
  on public.lapis_conciliacion_registros using gin
  (to_tsvector('simple', coalesce(nombre_externo,'')));

alter table public.lapis_conciliacion_lotes enable row level security;
alter table public.lapis_conciliacion_registros enable row level security;

-- No se crean políticas públicas. El acceso se realiza desde el backend
-- autenticado de LAPIS mediante la clave de servicio ya configurada en Vercel.
