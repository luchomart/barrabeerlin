-- Stock Barra v0.11.0 - Llego mercaderia: sumar al stock de un sector (2026-12-30)
-- Ejecutar en Supabase SQL Editor DESPUES de decimales-v0.6.0.sql. Todo junto: si algo falla,
-- no se aplica nada (begin/commit).
--
-- Que hace:
-- 1. Crea la tabla `ingresos_stock`: que llego, cuanto, a que sector, quien lo cargo y cuando.
--    Solo la lee el supervisor. Nadie la escribe directo: solo la RPC.
-- 2. Agrega la RPC sumar_stock(ingreso_id, sector_id, empleado, productos):
--    - SECURITY DEFINER. La pueden ejecutar anon y authenticated, porque los empleados cuentan
--      sin iniciar sesion (igual que hoy guardan un conteo).
--    - Solo SUMA a `inventario.cantidad` de los productos enviados, en un solo sector, y anota
--      el ingreso. No resta, no borra y no toca el resto del sector.
--    - Si el mismo ingreso_id llega dos veces (reintento con mala señal), no vuelve a sumar.
--    - No cambia `ultima_actualizacion` ni `empleado`: recibir mercaderia no es haber contado.

begin;

create table if not exists public.ingresos_stock (
  ingreso_id uuid not null,
  producto_id integer not null references public.productos (id) on delete cascade,
  sector_id integer not null references public.sectores (id) on delete cascade,
  cantidad numeric(10,2) not null check (cantidad > 0),
  empleado text not null,
  fecha timestamptz not null default now(),
  primary key (ingreso_id, producto_id)
);

create index if not exists ingresos_stock_fecha_idx on public.ingresos_stock (fecha desc);

alter table public.ingresos_stock enable row level security;

revoke all on public.ingresos_stock from anon, authenticated;
grant select on public.ingresos_stock to authenticated;

drop policy if exists "supervisor select ingresos_stock" on public.ingresos_stock;
create policy "supervisor select ingresos_stock"
on public.ingresos_stock
for select
to authenticated
using (public.is_supervisor());

create or replace function public.sumar_stock(
  ingreso_id uuid,
  sector_id integer,
  empleado text,
  productos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  item record;
  permite boolean;
  cantidad_nueva numeric(10,2);
  total integer := 0;
  conteo_fecha timestamptz;
  conteo_empleado text;
begin
  if sumar_stock.ingreso_id is null
    or productos is null or jsonb_typeof(productos) <> 'object'
    or productos = '{}'::jsonb
    or (select count(*) from jsonb_object_keys(productos)) > 200
  then
    raise exception 'No hay productos para sumar.' using errcode = '22023';
  end if;

  if not exists (select 1 from public.sectores s where s.id = sumar_stock.sector_id) then
    raise exception 'El sector no existe.' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.empleados e where e.nombre = sumar_stock.empleado) then
    raise exception 'El empleado no existe.' using errcode = 'P0002';
  end if;

  -- Dos envios del mismo ingreso a la vez: el segundo espera y despues ve que ya esta.
  perform pg_advisory_xact_lock(hashtextextended(sumar_stock.ingreso_id::text, 0));

  if exists (select 1 from public.ingresos_stock i where i.ingreso_id = sumar_stock.ingreso_id) then
    return jsonb_build_object('status', 'repetido');
  end if;

  -- Un producto sin fila en el sector la estrena con los datos del ultimo conteo de ese sector.
  select i.ultima_actualizacion, i.empleado
  into conteo_fecha, conteo_empleado
  from public.inventario i
  where i.sector_id = sumar_stock.sector_id
  order by i.ultima_actualizacion desc nulls last
  limit 1;

  -- En orden por id: dos ingresos a la vez no se traban entre si.
  for item in
    select key, value #>> '{}' as valor from jsonb_each(productos) order by lpad(key, 12, '0')
  loop
    if item.key !~ '^[0-9]{1,9}$' or coalesce(item.valor, '') !~ '^[0-9]{1,4}(\.[0-9]{1,2})?$' then
      raise exception 'Hay una cantidad que no se entiende.' using errcode = '22023';
    end if;

    cantidad_nueva := item.valor::numeric(10,2);

    select p.permite_decimales into permite from public.productos p where p.id = item.key::integer;

    if not found then
      raise exception 'Uno de los productos ya no existe. Volvé a abrir la app.' using errcode = 'P0002';
    end if;

    if cantidad_nueva <= 0 or cantidad_nueva > 1000
      or (not permite and cantidad_nueva <> trunc(cantidad_nueva))
    then
      raise exception 'Hay una cantidad que no se entiende.' using errcode = '22023';
    end if;

    insert into public.ingresos_stock (ingreso_id, producto_id, sector_id, cantidad, empleado)
    values (
      sumar_stock.ingreso_id, item.key::integer, sumar_stock.sector_id, cantidad_nueva,
      sumar_stock.empleado
    );

    insert into public.inventario as i (producto_id, sector_id, cantidad, ultima_actualizacion, empleado)
    values (
      item.key::integer, sumar_stock.sector_id, cantidad_nueva,
      coalesce(conteo_fecha, now()), coalesce(conteo_empleado, sumar_stock.empleado)
    )
    on conflict (producto_id, sector_id)
    do update set cantidad = coalesce(i.cantidad, 0) + excluded.cantidad;

    total := total + 1;
  end loop;

  return jsonb_build_object('status', 'sumado', 'productos', total);
end;
$$;

revoke all on function public.sumar_stock(uuid, integer, text, jsonb) from public;
grant execute on function public.sumar_stock(uuid, integer, text, jsonb) to anon, authenticated;

commit;

-- =====================================================
-- Verificacion: deberia mostrar todo en true
-- =====================================================

select
  (select relrowsecurity from pg_class where oid = 'public.ingresos_stock'::regclass) as tabla_protegida,
  not has_table_privilege('anon', 'public.ingresos_stock', 'select') as anon_no_lee_ingresos,
  not has_table_privilege('authenticated', 'public.ingresos_stock', 'insert') as nadie_escribe_directo,
  has_function_privilege('anon', 'public.sumar_stock(uuid, integer, text, jsonb)', 'execute') as rpc_ok;

-- =====================================================
-- ROLLBACK (solo si hace falta): borra la RPC y el historial de ingresos. El stock ya sumado queda.
-- =====================================================
-- begin;
-- drop function if exists public.sumar_stock(uuid, integer, text, jsonb);
-- drop table if exists public.ingresos_stock;
-- commit;
