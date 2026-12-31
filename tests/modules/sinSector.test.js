import { describe, expect, it } from "vitest";
import { buildCatalogoSector, buildCatalogoStockTotal } from "../../js/modules/stock/stockCatalog.js";
import { buildConsultaStock } from "../../js/modules/stock/stockConsulta.js";
import { buildStockChangesReport, formatWhatsappText } from "../../js/modules/stock/stockFormatter.js";
import { formatearStock } from "../../js/utils/format.js";

const categorias = [
  { id: 2, nombre: "Gaseosas" },
  { id: 27, nombre: "Producción" },
  { id: 29, nombre: "Cafetería" },
  { id: 28, nombre: "Deposito" },
];
const productos = [
  { id: 1, nombre: "Coca Cola", categoria_id: 2 },
  { id: 127, nombre: "Naranja", categoria_id: 27, unidad: "cajon" },
  { id: 142, nombre: "Café", categoria_id: 29 },
  { id: 138, nombre: "Hielo", categoria_id: 27, unidad: "bolsa" },
  { id: 140, nombre: "Sorbetes", categoria_id: 28, unidad: "nivel" },
];
const nombres = (catalogo) => catalogo.productos.map(({ nombre }) => nombre);

describe("productos sin sector", () => {
  it("se cuentan solo en Camara y estan en el stock total", () => {
    expect(nombres(buildCatalogoSector("Cámara", categorias, productos))).toHaveLength(5);
    expect(nombres(buildCatalogoSector("Barra delante", categorias, productos))).toEqual(["Coca Cola"]);
    expect(nombres(buildCatalogoSector("Deposito Superior", categorias, productos))).toEqual(["Coca Cola"]);
    expect(nombres(buildCatalogoStockTotal(categorias, productos))).toHaveLength(5);
  });

  it("la cantidad lleva su unidad, en singular o plural", () => {
    expect(formatearStock(2.5, "cajon")).toBe("2,5 cajones");
    expect(formatearStock(0.5, "cajon")).toBe("0,5 cajón");
    expect(formatearStock(0, "bolsa")).toBe("0 bolsas");
    expect(formatearStock(12, "")).toBe("12");
    expect(formatearStock(3, "pallets")).toBe("3 pallets");
    expect([0, 1, 2, 9].map((valor) => formatearStock(valor, "nivel"))).toEqual([
      "Nada", "Pocos", "Bien", "Bien",
    ]);
  });

  it("el mensaje de WhatsApp no suma unidades distintas", () => {
    const texto = formatWhatsappText(
      { categoriasOrdenadas: categorias, stockPorProducto: { 1: 5, 127: 2.5, 138: 15, 140: 1 } },
      productos,
    );

    expect(texto).toContain("*GASEOSAS* · 5");
    expect(texto).toMatch(/\*PRODUCCIÓN\*\nNaranja: 2,5 cajones\nHielo: 15 bolsas/);
    expect(texto).toMatch(/\*DEPOSITO\*\nSorbetes: Pocos/);
  });

  it("la consulta dice «En el bar» y los cambios no muestran las opciones", () => {
    const [, naranja] = buildConsultaStock({
      categorias,
      productos,
      sectores: [{ id: 5, nombre: "Camara" }],
      inventario: [{ producto_id: 127, sector_id: 5, cantidad: 2 }],
    });
    const reporte = buildStockChangesReport(
      [{ producto_id: 140, diferencia: 1 }, { producto_id: 138, diferencia: 3 }],
      productos,
    );

    expect(naranja.unidad).toBe("cajon");
    expect(naranja.sectores[0].sector).toBe("En el bar");
    expect(reporte.items.map(({ producto_id: id }) => id)).toEqual([138]);
  });
});
