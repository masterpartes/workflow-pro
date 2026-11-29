-- 012_cotizaciones.sql  ·  29-nov-2026
-- Guarda cada cotizacion y sus lineas (Alejandro y Santiago) + precio ofertado y adjudicado.
-- Mismos permisos que 011: authenticated y service_role; anon nada.
-- Idempotente. Correr en: Supabase -> SQL Editor -> New query -> Run

begin;

create table if not exists cotizacion (
  id          uuid primary key default gen_random_uuid(),
  ref         text not null unique,          -- C1129-7F3A (quote_list) o S858451 (lote SIPO)
  creada      timestamptz not null default now(),
  origen      text not null default 'Alejandro' check (origen in ('Alejandro','Santiago')),
  cliente     text,
  tier        text,
  clave       text,                          -- clave SIPO / solicitud Audatex
  cierre      timestamptz,
  vehiculo    text,
  vin         text,
  margen_pct  numeric,
  tipo_precio text                           -- auto | oem | ebay | alterno
);

create table if not exists cotizacion_linea (
  id                uuid primary key default gen_random_uuid(),
  cotizacion_id     uuid not null references cotizacion(id) on delete cascade,
  n                 int  not null,           -- numero de fila mostrado
  numero_parte      text,
  descripcion       text,
  cantidad          numeric not null default 1,
  fuente            text,
  moneda            text default 'USD',
  precio_proveedor  numeric,                 -- en `moneda`
  fob_usd           numeric,
  costo_quito_usd   numeric,
  sugerido_usd      numeric,
  motivo            text,                    -- por que no se cotizo
  ofertado_usd      numeric,                 -- unitario
  fecha_oferta      timestamptz,
  adjudicada        boolean,                 -- null = sin resultado
  adjudicado_usd    numeric,
  unique (cotizacion_id, n)
);

create index if not exists idx_cotizacion_clave on cotizacion(clave);
create index if not exists idx_cotlinea_parte   on cotizacion_linea(numero_parte);

alter table cotizacion       enable row level security;
alter table cotizacion_linea enable row level security;
drop policy if exists auth_all on cotizacion;
drop policy if exists auth_all on cotizacion_linea;
create policy auth_all on cotizacion       for all to authenticated using (true) with check (true);
create policy auth_all on cotizacion_linea for all to authenticated using (true) with check (true);
revoke all on cotizacion, cotizacion_linea from anon;
grant select, insert, update, delete on cotizacion, cotizacion_linea to authenticated, service_role;

notify pgrst, 'reload schema';
commit;

-- Verificacion: debe devolver 2 filas
select table_name from information_schema.tables
where table_schema = 'public' and table_name in ('cotizacion','cotizacion_linea');
