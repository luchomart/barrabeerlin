import { SECTORES_PLANILLA_DIARIA } from "../../config.js";
import { normalizarTexto } from "../../utils/format.js";
import { buildCatalogoSector } from "../stock/stockCatalog.js";

// Planilla A4 para contar en papel: que va en cada carilla y en que orden (el mismo de la app).

// Medidas en mm. Tienen que coincidir con las de "PLANILLA A4" en style.css.
export const ALTO = { fila: 7.6, categoria: 5.6, nota: 10 };
const ALTO_COLUMNA = 228;
const COLUMNAS = 2;

const alto = (items) => items.reduce((total, item) => total + ALTO[item.tipo], 0);

function buildBloques(categorias, productos, opcional) {
  return categorias
    .map((categoria) => ({
      nombre: categoria.nombre,
      productos: productos.filter(
        (producto) =>
          String(producto.categoria_id) === String(categoria.id) &&
          (producto.contar_siempre === false) === opcional,
      ),
    }))
    .filter((bloque) => bloque.productos.length);
}

// Que planillas se pueden imprimir: la diaria (varios sectores en una hoja) y una por cada otro sector.
export function buildOpcionesPlanilla(sectores = []) {
  const orden = ({ nombre }) => SECTORES_PLANILLA_DIARIA.indexOf(normalizarTexto(nombre));
  const diaria = sectores.filter((s) => orden(s) >= 0).sort((a, b) => orden(a) - orden(b));
  const otras = sectores.filter((s) => orden(s) < 0).map((sector) => [sector]);

  return [diaria, ...otras]
    .filter((grupo) => grupo.length)
    .map((grupo) => ({
      id: grupo.map(({ id }) => id).join("-"),
      nombre: grupo.map(({ nombre }) => nombre).join(" y "),
      sectores: grupo,
    }));
}

// Reparte los bloques en columnas de hasta `limite` mm. Una categoria cortada repite su titulo,
// y un titulo nunca queda solo al pie.
function repartir(bloques, limite) {
  const columnas = [[]];
  const entra = (items) => alto(columnas.at(-1)) + alto(items) <= limite;

  bloques.forEach(({ nombre, productos, nota }) => {
    productos.forEach((producto, indice) => {
      const fila = { tipo: "fila", producto };
      const inicio = [{ tipo: "categoria", nombre }];

      if (nota && indice === 0) inicio.unshift({ tipo: "nota" });

      if (indice === 0 && entra([...inicio, fila])) {
        columnas.at(-1).push(...inicio, fila);
      } else if (indice > 0 && entra([fila])) {
        columnas.at(-1).push(fila);
      } else {
        if (indice > 0) inicio[0].nombre = `${nombre} (sigue)`;
        columnas.push([...inicio, fila]);
      }
    });
  });

  return columnas;
}

// Texto del QR: que hay en cada renglon, para leer bien una planilla vieja aunque cambie el
// catalogo. Sin fecha: se imprimen muchas juntas. Solo usa caracteres del modo alfanumerico
// (mayusculas), que ocupa menos.
//   SB1:sectores (con "-"):carilla:carillas:columna/columna
//   En cada columna, separados por ".": H = titulo, N = nota, id del producto, con U si solo se
//   cuenta en el primer sector y D si lleva decimales (con dos sectores, tambien solo en el primero).
export function textoQr({ sectores, numero, total, columnas }) {
  const codigo = ({ tipo, producto, sectores: enSectores }) => {
    if (tipo === "categoria") return "H";
    if (tipo === "nota") return "N";
    if (producto.permite_decimales) return `${producto.id}D`;
    return `${producto.id}${enSectores < sectores.length ? "U" : ""}`;
  };
  const cuerpo = columnas.map((items) => items.map(codigo).join(".")).join("/");

  return `SB1:${sectores.map(({ id }) => id).join("-")}:${numero}:${total}:${cuerpo}`;
}

// Las carillas de una planilla. Usa la menor cantidad posible y reparte parejo entre ellas.
export function buildPlanilla({ sectores, categorias = [], productos = [] }) {
  const catalogo = buildCatalogoSector(sectores[0].nombre, categorias, productos);
  const idsPorSector = sectores.map(
    ({ nombre }) =>
      new Set(buildCatalogoSector(nombre, categorias, productos).productos.map(({ id }) => id)),
  );
  // Con decimales no entran dos grupos de casilleros en el renglon: van solo en el primer sector.
  const contarSectores = (producto) =>
    producto.permite_decimales ? 1 : idsPorSector.filter((ids) => ids.has(producto.id)).length;
  const bloques = buildBloques(catalogo.categorias, catalogo.productos, false);
  const opcionales = buildBloques(catalogo.categorias, catalogo.productos, true);

  if (opcionales.length) opcionales[0].nota = true;
  bloques.push(...opcionales);

  if (!bloques.length) return [];

  const maximo = Math.ceil(repartir(bloques, ALTO_COLUMNA).length / COLUMNAS) * COLUMNAS;
  let limite = ALTO_COLUMNA;

  while (repartir(bloques, limite - 1).length <= maximo && limite > 60) limite -= 1;

  const columnas = repartir(bloques, limite).map((items) =>
    items.map((item) =>
      item.tipo === "fila" ? { ...item, sectores: contarSectores(item.producto) } : item,
    ),
  );
  const total = Math.ceil(columnas.length / COLUMNAS);

  return Array.from({ length: total }, (_, indice) => {
    const carilla = {
      sectores,
      nombre: sectores.map(({ nombre }) => nombre).join(" y "),
      numero: indice + 1,
      total,
      columnas: columnas.slice(indice * COLUMNAS, (indice + 1) * COLUMNAS),
    };

    return { ...carilla, qr: textoQr(carilla) };
  });
}
