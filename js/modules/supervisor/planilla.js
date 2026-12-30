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
// catalogo. Solo usa caracteres del modo alfanumerico (mayusculas), que ocupa menos.
//   SB1:sector:carilla:carillas:AAAAMMDD:columna/columna
//   En cada columna, separados por ".": H = titulo, N = nota, id del producto (con D si lleva decimales).
export function textoQr({ sectorId, numero, total, fecha, columnas }) {
  const dia = [
    fecha.getFullYear(),
    String(fecha.getMonth() + 1).padStart(2, "0"),
    String(fecha.getDate()).padStart(2, "0"),
  ].join("");
  const codigo = ({ tipo, producto }) => {
    if (tipo === "categoria") return "H";
    if (tipo === "nota") return "N";
    return `${producto.id}${producto.permite_decimales ? "D" : ""}`;
  };
  const cuerpo = columnas.map((items) => items.map(codigo).join(".")).join("/");

  return `SB1:${sectorId}:${numero}:${total}:${dia}:${cuerpo}`;
}

// Las carillas de un sector. Usa la menor cantidad posible y reparte parejo entre ellas.
export function buildPlanilla({ sector, categorias = [], productos = [], fecha = new Date() }) {
  const catalogo = buildCatalogoSector(sector.nombre, categorias, productos);
  const bloques = buildBloques(catalogo.categorias, catalogo.productos, false);
  const opcionales = buildBloques(catalogo.categorias, catalogo.productos, true);

  if (opcionales.length) opcionales[0].nota = true;
  bloques.push(...opcionales);

  if (!bloques.length) return [];

  const maximo = Math.ceil(repartir(bloques, ALTO_COLUMNA).length / COLUMNAS) * COLUMNAS;
  let limite = ALTO_COLUMNA;

  while (repartir(bloques, limite - 1).length <= maximo && limite > 60) limite -= 1;

  const columnas = repartir(bloques, limite);
  const total = Math.ceil(columnas.length / COLUMNAS);

  return Array.from({ length: total }, (_, indice) => {
    const carilla = {
      sectorId: sector.id,
      sector: sector.nombre,
      numero: indice + 1,
      total,
      fecha,
      columnas: columnas.slice(indice * COLUMNAS, (indice + 1) * COLUMNAS),
    };

    return { ...carilla, qr: textoQr(carilla) };
  });
}
