-- Stock Barra - Fusionar sectores: quedan Deposito Superior, Camara y Barra delante (2026-12-30)
-- Ejecutar en Supabase SQL Editor, a la tarde y sin nadie contando. Todo junto: si algo falla,
-- no se aplica nada (begin/commit).
--
-- Que hace:
--   Estante Cocina (2) pasa a Camara (5)
--   Estantes Barra (3) pasa a Exhibidoras (4), que pasa a llamarse "Barra delante"
-- 1. Guarda una copia de los sectores, el stock y los ingresos en 3 tablas `respaldo_fusion_*` (sin acceso
--    desde la app), para poder volver atras.
-- 2. Suma el stock de cada producto al sector que queda. No cambia quien conto ni cuando.
-- 3. Pasa tambien el historial de "Llegó mercadería" (si no, se borraria con el sector).
-- 4. Borra los dos sectores que ya no se usan y le cambia el nombre a Exhibidoras.
-- Deposito Superior no se toca. El total de cada producto tiene que dar igual que antes: si no, se cancela.

begin;

lock table public.sectores, public.inventario, public.ingresos_stock in share row exclusive mode;

do $$
begin
  if (
    select count(*) from public.sectores s
    where (s.id, s.nombre) in ((2, 'Estante Cocina'), (3, 'Estantes Barra'), (4, 'Exhibidoras'), (5, 'Camara'))
  ) <> 4 then
    raise exception 'Los sectores no estan como se esperaba (¿ya se fusionaron?): no se cambio nada.';
  end if;

  if exists (
    select 1 from pg_constraint c
    where c.contype = 'f' and c.confrelid = 'public.sectores'::regclass
      and c.conrelid not in ('public.inventario'::regclass, 'public.ingresos_stock'::regclass)
  ) then
    raise exception 'Hay otra tabla que depende de los sectores: no se cambio nada.';
  end if;
end;
$$;

create table public.respaldo_fusion_sectores as select * from public.sectores;
create table public.respaldo_fusion_inventario as select * from public.inventario;
create table public.respaldo_fusion_ingresos as select * from public.ingresos_stock;

alter table public.respaldo_fusion_sectores enable row level security;
alter table public.respaldo_fusion_inventario enable row level security;
alter table public.respaldo_fusion_ingresos enable row level security;
revoke all on public.respaldo_fusion_sectores, public.respaldo_fusion_inventario, public.respaldo_fusion_ingresos
  from anon, authenticated;

insert into public.inventario as i (producto_id, sector_id, cantidad, ultima_actualizacion, empleado)
select o.producto_id, case o.sector_id when 2 then 5 else 4 end, o.cantidad, o.ultima_actualizacion, o.empleado
from public.inventario o
where o.sector_id in (2, 3) and o.cantidad <> 0
on conflict (producto_id, sector_id)
do update set cantidad = coalesce(i.cantidad, 0) + excluded.cantidad;

update public.ingresos_stock
set sector_id = case sector_id when 2 then 5 else 4 end
where sector_id in (2, 3);

delete from public.inventario where sector_id in (2, 3);
delete from public.sectores where id in (2, 3);
update public.sectores set nombre = 'Barra delante' where id = 4;

do $$
begin
  if exists (
    select 1
    from (select producto_id, sum(cantidad) as total from public.respaldo_fusion_inventario group by 1) antes
    full join (select producto_id, sum(cantidad) as total from public.inventario group by 1) ahora
      using (producto_id)
    where coalesce(antes.total, 0) <> coalesce(ahora.total, 0)
  ) then
    raise exception 'El total de algun producto no coincide: no se cambio nada.';
  end if;
end;
$$;

commit;

-- =====================================================
-- Verificacion: deberia mostrar quedan = "Barra delante, Camara, Deposito Superior" y lo demas en true
-- =====================================================

select
  (select string_agg(nombre, ', ' order by nombre) from public.sectores) as quedan,
  (select coalesce(sum(cantidad), 0) from public.inventario)
    = (select coalesce(sum(cantidad), 0) from public.respaldo_fusion_inventario) as mismo_total,
  not exists (select 1 from public.inventario where sector_id in (2, 3)) as sin_restos,
  (select count(*) from public.ingresos_stock)
    = (select count(*) from public.respaldo_fusion_ingresos) as ingresos_completos,
  not has_table_privilege('anon', 'public.respaldo_fusion_inventario', 'select') as respaldo_protegido;

-- =====================================================
-- ROLLBACK (solo si hace falta, y antes de volver a contar): deja los sectores, el stock y los ingresos
-- como estaban al fusionar. Lo que se haya contado o ingresado despues en Camara y Barra delante se pierde.
-- =====================================================
-- begin;
-- insert into public.sectores overriding system value select * from public.respaldo_fusion_sectores where id in (2, 3);
-- update public.sectores set nombre = 'Exhibidoras' where id = 4;
-- delete from public.inventario where sector_id in (4, 5);
-- insert into public.inventario overriding system value select * from public.respaldo_fusion_inventario where sector_id in (2, 3, 4, 5);
-- update public.ingresos_stock i set sector_id = r.sector_id from public.respaldo_fusion_ingresos r
--   where r.ingreso_id = i.ingreso_id and r.producto_id = i.producto_id;
-- drop table public.respaldo_fusion_sectores, public.respaldo_fusion_inventario, public.respaldo_fusion_ingresos;
-- commit;
--
-- LIMPIEZA (dentro de unas semanas, si todo esta bien):
-- drop table public.respaldo_fusion_sectores, public.respaldo_fusion_inventario, public.respaldo_fusion_ingresos;
