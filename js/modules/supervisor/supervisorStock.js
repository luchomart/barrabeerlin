import { redondearCantidad } from "../../utils/format.js";
import { agruparProductosPorCategoria } from "../../ui/adminRenderer.js";
import { buildConsultaStock, coincideConsulta } from "../stock/stockConsulta.js";

// Datos del panel de encargados: estado de cada sector, stock con cantidades y mercaderia.

// Desde cuando un conteo vale como "Contado". La jornada va de 8 a 8 (cuentan entre las 23:59
// y las 2). De 8 a 20 se sigue mostrando la de anoche; a las 20 pasa a la que empezo ese dia.
export function inicioJornada(ahora = new Date()) {
  const inicio = new Date(ahora);

  if (ahora.getHours() < 20) inicio.setDate(inicio.getDate() - 1);
  inicio.setHours(8, 0, 0, 0);

  return inicio;
}

// Un item por sector con su ultimo conteo, aunque sea de otra jornada.
export function buildEstadoSectores({ sectores = [], conteos = [], desde = inicioJornada() } = {}) {
  const ultimos = new Map();

  conteos.forEach((conteo) => {
    // La RPC devuelve sector_id como texto y la tabla sectores como numero.
    const id = String(conteo?.sector_id ?? "");
    const fecha = Date.parse(conteo?.ultima_actualizacion);

    if (!id || Number.isNaN(fecha) || fecha <= ultimos.get(id)?.fecha) return;

    ultimos.set(id, { fecha, empleado: conteo.empleado || "" });
  });

  return sectores.map((sector) => {
    const ultimo = ultimos.get(String(sector.id));

    return {
      id: sector.id,
      nombre: sector.nombre,
      contado: Boolean(ultimo) && ultimo.fecha >= desde.getTime(),
      empleado: ultimo?.empleado || "",
      fecha: ultimo ? new Date(ultimo.fecha) : null,
    };
  });
}

// Categorias con sus productos, total y cantidad por sector. Con sectorId, solo ese sector.
export function buildStockEncargados(
  { categorias = [], productos = [], sectores = [], inventario = [] } = {},
  { texto = "", sectorId = "" } = {},
) {
  const filas = sectorId
    ? inventario.filter((fila) => String(fila?.sector_id) === String(sectorId))
    : inventario;
  const items = new Map(
    buildConsultaStock({ categorias, productos, sectores, inventario: filas }).map((item) => [
      String(item.id),
      item,
    ]),
  );

  return agruparProductosPorCategoria(categorias, productos)
    .map((grupo) => ({
      id: grupo.id,
      nombre: grupo.nombre,
      productos: grupo.productos
        .map((producto) => items.get(String(producto.id)))
        .filter((item) => coincideConsulta(item, texto)),
    }))
    .filter((grupo) => grupo.productos.length);
}

// Junta las filas de `ingresos_stock` (una por producto) en un item por ingreso, el ultimo primero.
export function buildIngresos({ ingresos = [], productos = [], sectores = [] } = {}) {
  const nombres = (lista) => new Map(lista.map((item) => [String(item.id), item.nombre]));
  const nombresProducto = nombres(productos);
  const unidades = new Map(productos.map(({ id, unidad }) => [String(id), unidad || ""]));
  const nombresSector = nombres(sectores);
  const porIngreso = new Map();

  ingresos.forEach((fila) => {
    if (!porIngreso.has(fila.ingreso_id)) {
      porIngreso.set(fila.ingreso_id, {
        id: fila.ingreso_id,
        empleado: fila.empleado || "",
        sector: nombresSector.get(String(fila.sector_id)) || "Otro sector",
        fecha: new Date(fila.fecha),
        productos: [],
      });
    }

    porIngreso.get(fila.ingreso_id).productos.push({
      nombre: nombresProducto.get(String(fila.producto_id)) || `Producto ${fila.producto_id}`,
      cantidad: redondearCantidad(fila.cantidad),
      unidad: unidades.get(String(fila.producto_id)) || "",
    });
  });

  return [...porIngreso.values()]
    .map((ingreso) => ({
      ...ingreso,
      productos: ingreso.productos.sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    }))
    .sort((a, b) => b.fecha - a.fecha);
}
