// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { ALTO, buildOpcionesPlanilla, buildPlanilla } from "../../js/modules/supervisor/planilla.js";
import { renderPlanillas } from "../../js/ui/planillaRenderer.js";

const categorias = [
  { id: 1, nombre: "Aguas" },
  { id: 2, nombre: "Gaseosas" },
  { id: 7, nombre: "Vinos" },
  { id: 26, nombre: "Barriles" },
];
const lista = (desde, cantidad, categoria_id, extra = {}) =>
  Array.from({ length: cantidad }, (_, i) => ({
    id: desde + i,
    nombre: `Producto ${desde + i}`,
    categoria_id,
    ...extra,
  }));
const productos = [
  ...lista(100, 3, 1),
  ...lista(200, 30, 2),
  ...lista(300, 60, 7),
  ...lista(400, 8, 26),
];
const camara = { id: 5, nombre: "Camara" };
const deposito = { id: 1, nombre: "Deposito Superior" };
const barraDelante = { id: 4, nombre: "Barra delante" };
const items = (carillas) => carillas.flatMap((carilla) => carilla.columnas.flat());
const ids = (carillas) =>
  items(carillas).filter(({ tipo }) => tipo === "fila").map(({ producto }) => producto.id);

describe("buildPlanilla", () => {
  it("trae cada producto una sola vez, con los barriles solo en Camara", () => {
    const enCamara = ids(buildPlanilla({ sectores: [camara], categorias, productos }));
    const enDeposito = ids(buildPlanilla({ sectores: [deposito], categorias, productos }));

    expect([...enCamara].sort()).toEqual(productos.map(({ id }) => id).sort());
    expect(enCamara[0]).toBe(400);
    expect(enDeposito).toHaveLength(93);
    expect(enDeposito).not.toContain(400);
  });

  it("entra en dos carillas con unos 100 productos, sin pasarse ni dejar un titulo al pie", () => {
    const carillas = buildPlanilla({ sectores: [camara], categorias, productos });

    expect(carillas.map(({ numero, total }) => [numero, total])).toEqual([[1, 2], [2, 2]]);

    carillas.flatMap(({ columnas }) => columnas).forEach((columna) => {
      expect(columna.reduce((total, { tipo }) => total + ALTO[tipo], 0)).toBeLessThanOrEqual(228);
      expect(columna[0].tipo).toBe("categoria");
      expect(columna.at(-1).tipo).toBe("fila");
    });
    expect(items(carillas).some(({ nombre }) => nombre === "Vinos (sigue)")).toBe(true);
  });

  it("agrega carillas si el catalogo crece y ninguna si esta vacio", () => {
    const muchos = [...productos, ...lista(500, 60, 7)];

    expect(buildPlanilla({ sectores: [camara], categorias, productos: muchos })).toHaveLength(3);
    expect(buildPlanilla({ sectores: [camara], categorias, productos: [] })).toEqual([]);
  });

  it("deja al final, con su nota, los que no hace falta contar siempre", () => {
    const carillas = buildPlanilla({
      sectores: [deposito],
      categorias,
      productos: [...lista(1, 1, 1, { contar_siempre: false }), ...lista(2, 1, 7)],
    });

    expect(items(carillas).map(({ tipo }) => tipo)).toEqual([
      "categoria", "fila", "nota", "categoria", "fila",
    ]);
    expect(ids(carillas)).toEqual([2, 1]);
  });

  it("el QR dice sector, carilla y cada renglon", () => {
    const [carilla] = buildPlanilla({
      sectores: [deposito],
      categorias,
      productos: [...lista(1, 1, 1), ...lista(2, 1, 1, { permite_decimales: true })],
    });

    expect(carilla.qr).toBe("SB2:1:1:1:H.1.2D");
  });
});

describe("planilla diaria", () => {
  const sectores = [camara, barraDelante];

  it("junta Camara y la barra de adelante, y deja los otros sectores aparte", () => {
    const nombres = (lista) => buildOpcionesPlanilla(lista).map(({ id, nombre }) => [id, nombre]);

    expect(nombres([deposito, barraDelante, camara])).toEqual([
      ["5-4", "Camara y Barra delante"],
      ["1", "Deposito Superior"],
    ]);
    expect(nombres([])).toEqual([]);
  });

  it("entra en una hoja doble faz; barriles y decimales van solo en Camara", () => {
    const carillas = buildPlanilla({ sectores, categorias, productos });

    expect(carillas).toHaveLength(2);
    expect(ids(carillas)).toHaveLength(productos.length);

    const [corta] = buildPlanilla({
      sectores,
      categorias,
      productos: [
        ...lista(1, 1, 1),
        ...lista(2, 1, 1, { permite_decimales: true }),
        ...lista(3, 1, 26),
      ],
    });
    const contenedor = document.createElement("div");
    renderPlanillas(contenedor, [corta]);

    expect(corta.qr).toBe("SB2:5-4:1:1:H.3U.H.1.2D");
    expect(
      [...contenedor.querySelectorAll(".planilla-fila")].map((fila) =>
        [...fila.querySelectorAll(".planilla-grupos > div")].map((g) => g.children.length),
      ),
    ).toEqual([[3], [3, 3], [3, 1]]);
  });

  it("lo que no tiene sector lleva una sola cantidad, con ½, unidad u opciones", () => {
    const conSinSector = [...categorias, { id: 27, nombre: "Produccion" }];
    const datos = {
      categorias: conSinSector,
      productos: [
        ...lista(1, 1, 27, { unidad: "cajon", permite_decimales: true }),
        ...lista(2, 1, 27, { unidad: "bolsa" }),
        ...lista(3, 1, 27, { unidad: "nivel" }),
      ],
    };
    const [carilla] = buildPlanilla({ sectores, ...datos });
    const contenedor = document.createElement("div");
    renderPlanillas(contenedor, [carilla]);

    expect(carilla.qr).toBe("SB2:5-4:1:1:H.1D.2U.3V");
    expect(contenedor.querySelector(".planilla-categoria .planilla-grupos").textContent).toBe(
      "Cantidad total",
    );
    expect(
      [...contenedor.querySelectorAll(".planilla-fila")].map((fila) => [
        fila.querySelectorAll("i").length,
        fila.querySelector(".planilla-grupos").textContent.trim(),
      ]),
    ).toEqual([[4, "½cajones"], [3, "bolsas"], [3, "NadaPocosBien"]]);
    expect(buildPlanilla({ sectores: [deposito], ...datos })).toEqual([]);
  });
});

describe("renderPlanillas", () => {
  it("dibuja 3 casilleros, uno mas si lleva medio, y escapa los nombres", () => {
    const contenedor = document.createElement("div");

    renderPlanillas(
      contenedor,
      buildPlanilla({
        sectores: [deposito],
        categorias,
        productos: [
          { id: 1, nombre: "<b>Soda</b>", categoria_id: 1 },
          { id: 2, nombre: "Limon", categoria_id: 1, permite_decimales: true },
        ],
        }),
    );

    const filas = [...contenedor.querySelectorAll(".planilla-fila")];
    expect(filas.map((fila) => fila.querySelectorAll("i").length)).toEqual([3, 4]);
    expect(filas[0].querySelector("span").textContent).toBe("<b>Soda</b>");
    expect(contenedor.querySelectorAll(".planilla-marca")).toHaveLength(4);
    expect(contenedor.querySelector(".planilla-qr path").getAttribute("d")).toMatch(/^M/);
    expect(contenedor.textContent).toContain("1 de 1");
  });
});
