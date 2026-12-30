-- Stock Barra v0.10.0 - Productos que no hace falta contar siempre (2026-12-29)
-- Ejecutar en Supabase SQL Editor DESPUES de decimales-v0.6.0.sql. Todo junto: si algo falla,
-- no se aplica nada (begin/commit).
--
-- Que hace:
-- 1. Agrega la columna `productos.contar_siempre` (boolean, por defecto true).
--    true  = como hoy: si queda vacio al contar, se guarda 0.
--    false = si queda vacio, conserva el stock que tenia.
--    Con el default true no cambia nada hasta que el supervisor marque alguno.
--    anon/authenticated la pueden LEER igual que el resto de `productos`; no la pueden escribir.
-- 2. Agrega la RPC admin_contar_siempre(producto_ids, contar), para uno o varios productos:
--    - SECURITY DEFINER, solo `authenticated` (se revoca anon) y exige is_supervisor(),
--      igual que las demas admin_*.
--    - Solo modifica `productos.contar_siempre` de esos productos. No toca el stock.

begin;

alter table public.productos
  add column if not exists contar_siempre boolean not null default true;

create or replace function public.admin_contar_siempre(producto_ids integer[], contar boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cambiados integer;
begin
  perform public.admin_exigir_supervisor();

  if contar is null or coalesce(cardinality(producto_ids), 0) = 0 then
    raise exception 'Falta indicar los productos y si se cuentan siempre o no.' using errcode = '22023';
  end if;

  update public.productos p
  set contar_siempre = admin_contar_siempre.contar
  where p.id = any (admin_contar_siempre.producto_ids);

  get diagnostics cambiados = row_count;

  if cambiados = 0 then
    raise exception 'El producto ya no existe.' using errcode = 'P0002';
  end if;

  return jsonb_build_object('cambiados', cambiados, 'contar_siempre', contar);
end;
$$;

revoke all on function public.admin_contar_siempre(integer[], boolean) from public, anon;
grant execute on function public.admin_contar_siempre(integer[], boolean) to authenticated;

commit;

-- =====================================================
-- Verificacion: deberia mostrar
--   columna_ok = true, productos_que_no_se_cuentan = 0, rpc_sin_anon = true
-- =====================================================

select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'productos'
      and column_name = 'contar_siempre' and column_default = 'true' and is_nullable = 'NO'
  ) as columna_ok,
  (select count(*) from public.productos where not contar_siempre) as productos_que_no_se_cuentan,
  (
    select p.proacl::text not like '%anon=%'
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'admin_contar_siempre'
  ) as rpc_sin_anon;

-- =====================================================
-- ROLLBACK (solo si hace falta): borra la RPC y la columna (se pierde que productos estaban
-- marcados). La app sigue andando: sin la columna, todos se cuentan siempre.
-- =====================================================
-- begin;
-- drop function if exists public.admin_contar_siempre(integer[], boolean);
-- alter table public.productos drop column if exists contar_siempre;
-- commit;
