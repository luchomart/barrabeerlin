import { describe, expect, it } from "vitest";

import {
  buildEstadoSectores,
  buildIngresos,
  buildStockEncargados,
  inicioJornada,
} from "../../js/modules/supervisor/supervisorStock.js";

const dia = (d, hora, minuto = 0) => new Date(2026, 11, d, hora, minuto);

describe("inicioJornada", () => {
  it("muestra la jornada de anoche hasta las 20 y despues la nueva", () => {
    expect(inicioJornada(dia(30, 1))).toEqual(dia(29, 8));
    expect(inicioJornada(dia(30, 10))).toEqual(dia(29, 8));
    expect(inicioJornada(dia(30, 19, 59))).toEqual(dia(29, 8));
    expect(inicioJornada(dia(30, 20))).toEqual(dia(30, 8));
    expect(inicioJornada(dia(30, 23, 59))).toEqual(dia(30, 8));
    // Cambio de mes
    expect(inicioJornada(dia(1, 0, 30))).toEqual(new Date(2026, 10, 30, 8));
  });
});

describe("buildEstadoSectores", () => {
  const sectores = [
    { id: 5, nombre: "Camara" },
    { id: 2, nombre: "Estante Cocina" },
    { id: 3, nombre: "Estantes Barra" },
  ];

  it("reconoce lo contado aunque la RPC mande sector_id como texto", () => {
    const conteos = [
      { sector_id: "5", empleado: "Viejo", ultima_actualizacion: dia(28, 1).toISOString() },
      { sector_id: "5", empleado: "Karen", ultima_actualizacion: dia(30, 0, 42).toISOString() },
      { sector_id: "2", empleado: "Eve", ultima_actualizacion: dia(26, 0, 42).toISOString() },
      { sector_id: "3", empleado: "Eve", ultima_actualizacion: null },
    ];

    expect(buildEstadoSectores({ sectores, conteos, desde: dia(29, 8) })).toEqual([
      { id: 5, nombre: "Camara", contado: true, empleado: "Karen", fecha: dia(30, 0, 42) },
      { id: 2, nombre: "Estante Cocina", contado: false, empleado: "Eve", fecha: dia(26, 0, 42) },
      { id: 3, nombre: "Estantes Barra", contado: false, empleado: "", fecha: null },
    ]);
  });
});

describe("buildStockEncargados", () => {
  const fecha = dia(30, 1).toISOString();
  const datos = {
    categorias: [
      { id: 1, nombre: "Vinos" },
      { id: 2, nombre: "Aperitivos" },
    ],
    productos: [
      { id: 10, nombre: "Fernet Branca", categoria_id: 2, orden: 1 },
      { id: 11, nombre: "Malbec", categoria_id: 1, orden: 1 },
    ],
    sectores: [
      { id: 5, nombre: "Camara" },
      { id: 3, nombre: "Estantes Barra" },
    ],
    inventario: [
      { producto_id: 10, sector_id: 5, cantidad: 8, ultima_actualizacion: fecha },
      { producto_id: 10, sector_id: 3, cantidad: 1.5, ultima_actualizacion: fecha },
    ],
  };

  it("agrupa por categoria con total y cantidad por sector", () => {
    const grupos = buildStockEncargados(datos);
    const [fernet] = grupos[0].productos;

    expect(grupos.map(({ nombre }) => nombre)).toEqual(["Aperitivos", "Vinos"]);
    expect(fernet.total).toBe(9.5);
    expect(fernet.sectores.map((s) => [s.sector, s.cantidad])).toEqual([
      ["Camara", 8],
      ["Estantes Barra", 1.5],
    ]);
    expect(grupos[1].productos[0].ultimoConteo).toBeNull();
  });

  it("filtra por sector y por texto", () => {
    const [grupo, ...resto] = buildStockEncargados(datos, { texto: "FÉRNET", sectorId: "3" });

    expect(resto).toEqual([]);
    expect(grupo.productos).toHaveLength(1);
    expect(grupo.productos[0].total).toBe(1.5);
    expect(buildStockEncargados(datos, { texto: "nada" })).toEqual([]);
  });
});

describe("buildIngresos", () => {
  it("junta los productos de cada ingreso, el ultimo primero", () => {
    const base = { sector_id: 5, empleado: "Karen" };
    const ingresos = buildIngresos({
      ingresos: [
        { ...base, ingreso_id: "a", producto_id: 1, cantidad: 6, fecha: dia(28, 18).toISOString() },
        { ...base, ingreso_id: "b", producto_id: 2, cantidad: 24, fecha: dia(29, 18).toISOString() },
        { ...base, ingreso_id: "b", producto_id: 1, cantidad: 12, fecha: dia(29, 18).toISOString() },
      ],
      productos: [
        { id: 1, nombre: "Gin" },
        { id: 2, nombre: "Tonica" },
      ],
      sectores: [{ id: 5, nombre: "Camara" }],
    });

    expect(ingresos.map(({ id }) => id)).toEqual(["b", "a"]);
    expect(ingresos[0]).toMatchObject({
      sector: "Camara",
      empleado: "Karen",
      productos: [
        { nombre: "Gin", cantidad: 12 },
        { nombre: "Tonica", cantidad: 24 },
      ],
    });
  });
});
