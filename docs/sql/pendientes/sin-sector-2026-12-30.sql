-- Stock Barra - Unidades y productos sin sector (2026-12-30)
-- Ejecutar en Supabase SQL Editor antes de publicar la version nueva, sin nadie contando. Todo
-- junto: si algo falla, no se aplica nada (begin/commit). Se puede correr de nuevo sin problema.
--
-- Que hace:
-- 1. Agrega la columna `productos.unidad` (texto, puede quedar vacia). La app vieja la ignora.
-- 2. Le pone unidad a los 17 productos de Cafeteria, Produccion y Deposito, y les saca la unidad del nombre
--    ("azucar KG" pasa a "Azúcar", en kg). Banana pasa a contarse por unidad. Azúcar, Banana y Menta dejan de llevar medios.
-- 3. Lo que haya de esos productos en otros sectores se suma a Camara, donde se guardan ahora.
-- 4. Vasos descartables queda sin stock hasta el proximo conteo: habia 200 vasos y ahora se cuentan tiras.
-- No toca ningun otro producto ni el historial de mercaderia.

begin;

lock table public.productos, public.inventario in share row exclusive mode;

alter table public.productos add column if not exists unidad text;

create temporary table cambios_unidad (id integer, antes text, ahora text, unidad text) on commit drop;

insert into cambios_unidad values
  (136, 'Frutilla', 'Frutilla', 'kg'),
  (137, 'Frutos rojos', 'Frutos rojos', 'kg'),
  (134, 'menta x mazo', 'Menta', 'mazo'),
  (130, 'lata ananá', 'Ananá', 'lata'),
  (131, 'lata durazno', 'Durazno', 'lata'),
  (127, 'Cajon naranja', 'Naranja', 'cajon'),
  (128, 'cajon limon', 'Limón', 'cajon'),
  (138, 'Hielo', 'Hielo', 'bolsa'),
  (139, 'Maracuya', 'Maracuyá', 'placa'),
  (132, 'azucar KG', 'Azúcar', 'kg'),
  (133, 'banana KG', 'Banana', 'unidad'),
  (129, 'bolsa sutil', 'Bolsa sutil', 'bolsa'),
  (140, 'Sorbetes', 'Sorbetes', 'nivel'),
  (141, 'Vasos descartables', 'Vasos descartables', 'tira'),
  (142, 'Café x KG', 'Café', 'kg'),
  (143, 'Leche', 'Leche', 'caja'),
  (144, 'Chocolates', 'Chocolates', 'unidad');

do $$
begin
  if (
    select count(*) from public.productos p
    join cambios_unidad c on c.id = p.id and p.nombre in (c.antes, c.ahora)
  ) <> 17 then
    raise exception 'Los productos no estan como se esperaba: no se cambio nada.';
  end if;

  if not exists (select 1 from public.sectores where id = 5 and nombre = 'Camara') then
    raise exception 'No esta el sector Camara: no se cambio nada.';
  end if;
end;
$$;

-- Solo la primera vez: despues ya son tiras.
update public.inventario set cantidad = 0
where producto_id = 141 and (select unidad from public.productos where id = 141) is null;

update public.productos p
set nombre = c.ahora, unidad = c.unidad, permite_decimales = p.permite_decimales and c.id not in (132, 133, 134)
from cambios_unidad c
where c.id = p.id;

insert into public.inventario as i (producto_id, sector_id, cantidad, ultima_actualizacion, empleado)
select o.producto_id, 5, sum(o.cantidad), max(o.ultima_actualizacion), max(o.empleado)
from public.inventario o
join cambios_unidad c on c.id = o.producto_id
where o.sector_id <> 5 and o.cantidad <> 0
group by o.producto_id
on conflict (producto_id, sector_id)
do update set cantidad = coalesce(i.cantidad, 0) + excluded.cantidad;

delete from public.inventario o
using cambios_unidad c
where c.id = o.producto_id and o.sector_id <> 5;

commit;

-- =====================================================
-- Verificacion: deberia mostrar con_unidad = 17, fuera_de_camara = 0, latas = "25 y 12" si nadie
-- conto desde el 31/12, y la_app_puede_leer = true
-- =====================================================

select
  (select count(*) from public.productos where unidad is not null) as con_unidad,
  (select count(*) from public.inventario i join public.productos p on p.id = i.producto_id
    where p.unidad is not null and i.sector_id <> 5) as fuera_de_camara,
  (select string_agg(trim_scale(i.cantidad::numeric)::text, ' y ' order by i.producto_id)
    from public.inventario i where i.producto_id in (130, 131)) as latas,
  has_column_privilege('anon', 'public.productos', 'unidad', 'select') as la_app_puede_leer;

-- =====================================================
-- ROLLBACK (solo si hace falta): vuelve los nombres y saca las unidades. El stock queda en Camara.
-- =====================================================
-- begin;
-- update public.productos p set nombre = v.nombre
-- from (values (134, 'menta x mazo'), (130, 'lata ananá'), (131, 'lata durazno'), (127, 'Cajon naranja'),
--   (128, 'cajon limon'), (139, 'Maracuya'), (132, 'azucar KG'), (133, 'banana KG'), (129, 'bolsa sutil'),
--   (142, 'Café x KG')) v(id, nombre)
-- where p.id = v.id;
-- update public.productos set permite_decimales = true where id in (132, 133, 134);
-- alter table public.productos drop column unidad;
-- commit;
