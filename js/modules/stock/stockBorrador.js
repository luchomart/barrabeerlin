// Conteo a prueba de cortes de internet.
// - Borradores: lo que se va tipeando en cada sector se guarda en el celular, asi un
//   cierre o recarga de la pagina no pierde el conteo.
// - Pendientes: si "Guardar" falla por falta de conexion, el conteo queda en una
//   cola local y se reenvia cuando vuelve internet.
// - Empleados: copia de la ultima lista cargada, por si falla la carga.
// - Catalogo y stock visto: ultima copia que bajo este celular, para contar sin internet.

const CLAVE_BORRADORES = "stock-borradores";
const CLAVE_PENDIENTES = "stock-pendientes";
const CLAVE_EMPLEADOS = "stock-empleados";
const CLAVE_CATALOGO = "stock-catalogo";
const CLAVE_STOCK_VISTO = "stock-visto";

// Version 2 (v0.8.0): se cuenta desde 0. Los borradores anteriores solo guardaban lo que se
// habia cambiado sobre el stock viejo: usarlos ahora dejaria en 0 todo lo demas, se descartan.
const VERSION_BORRADOR = 2;
const HORAS_BORRADOR_VIEJO = 6;

function almacenPorDefecto() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function leer(clave, storage) {
  try {
    const texto = storage?.getItem(clave);
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

// Devuelve false si no se pudo guardar (almacenamiento lleno, bloqueado o ausente).
function escribir(clave, valor, storage) {
  try {
    if (!storage) return false;

    if (valor === null || valor === undefined) {
      storage.removeItem(clave);
    } else {
      storage.setItem(clave, JSON.stringify(valor));
    }

    return true;
  } catch {
    return false;
  }
}

// ---------- Borradores (uno por sector) ----------

function leerTodosLosBorradores(storage) {
  const borradores = leer(CLAVE_BORRADORES, storage);

  return borradores && typeof borradores === "object" && !Array.isArray(borradores)
    ? borradores
    : {};
}

// Un borrador de otra noche: conviene preguntar antes de seguirlo.
export function esBorradorViejo(borrador, ahora = Date.now()) {
  const fecha = Date.parse(borrador?.actualizado);

  return Number.isNaN(fecha) || ahora - fecha > HORAS_BORRADOR_VIEJO * 60 * 60 * 1000;
}

function esBorradorValido(borrador) {
  return Boolean(
    borrador?.version === VERSION_BORRADOR &&
      borrador.sector_id &&
      borrador.cantidades &&
      typeof borrador.cantidades === "object" &&
      Object.keys(borrador.cantidades).length,
  );
}

export function leerBorrador(sectorId, storage = almacenPorDefecto()) {
  const borrador = leerTodosLosBorradores(storage)[String(sectorId)];

  return esBorradorValido(borrador) ? borrador : null;
}

// El borrador tocado mas recientemente (para retomarlo al abrir la app).
export function leerUltimoBorrador(storage = almacenPorDefecto()) {
  return (
    Object.values(leerTodosLosBorradores(storage))
      .filter(esBorradorValido)
      .sort((a, b) => String(b.actualizado).localeCompare(String(a.actualizado)))[0] ||
    null
  );
}

export function guardarBorrador(
  { sector_id, sector_nombre = "", empleado = "", cantidades = {} } = {},
  storage = almacenPorDefecto(),
) {
  if (!sector_id) return false;

  if (!Object.keys(cantidades).length) {
    return borrarBorrador(sector_id, storage);
  }

  return escribir(
    CLAVE_BORRADORES,
    {
      ...leerTodosLosBorradores(storage),
      [String(sector_id)]: {
        version: VERSION_BORRADOR,
        sector_id: String(sector_id),
        sector_nombre,
        empleado,
        cantidades,
        actualizado: new Date().toISOString(),
      },
    },
    storage,
  );
}

export function borrarBorrador(sectorId, storage = almacenPorDefecto()) {
  const borradores = leerTodosLosBorradores(storage);

  delete borradores[String(sectorId)];

  return escribir(
    CLAVE_BORRADORES,
    Object.keys(borradores).length ? borradores : null,
    storage,
  );
}

// ---------- Cola de conteos sin enviar ----------

export function leerPendientes(storage = almacenPorDefecto()) {
  const pendientes = leer(CLAVE_PENDIENTES, storage);

  return Array.isArray(pendientes)
    ? pendientes.filter((item) => item?.id && Array.isArray(item.registros))
    : [];
}

// Un conteo nuevo del mismo sector reemplaza al que estaba esperando (ej. "Corregir").
export function agregarPendiente(
  { registros = [], sector_id, sector_nombre = "", empleado = "", creado } = {},
  storage = almacenPorDefecto(),
) {
  const pendiente = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    registros,
    sector_id: String(sector_id),
    sector_nombre,
    empleado,
    creado: creado || new Date().toISOString(),
  };

  const guardado = escribir(
    CLAVE_PENDIENTES,
    [
      ...leerPendientes(storage).filter((item) => String(item.sector_id) !== pendiente.sector_id),
      pendiente,
    ],
    storage,
  );

  return guardado ? pendiente : null;
}

export function quitarPendiente(id, storage = almacenPorDefecto()) {
  const restantes = leerPendientes(storage).filter((item) => item.id !== id);

  return escribir(CLAVE_PENDIENTES, restantes.length ? restantes : null, storage);
}

// Los productos que no se cuentan siempre pueden faltar en el conteo nuevo: si estaban en uno
// sin enviar de este sector, se suman para no perderlos cuando el nuevo lo reemplaza.
export function sumarDePendientes(registros, sectorId, storage = almacenPorDefecto()) {
  const incluidos = new Set(registros.map((registro) => String(registro.producto_id)));
  const faltan = leerPendientes(storage)
    .filter((item) => String(item.sector_id) === String(sectorId))
    .flatMap((item) => item.registros)
    .filter((registro) => !incluidos.has(String(registro.producto_id)));

  return [...registros, ...faltan];
}

// Al guardar un sector con conexion, lo que esperaba de ese sector ya quedo viejo.
export function quitarPendientesDelSector(sectorId, storage = almacenPorDefecto()) {
  leerPendientes(storage)
    .filter((item) => String(item.sector_id) === String(sectorId))
    .forEach((item) => quitarPendiente(item.id, storage));
}

// ---------- Copia de la lista de empleados ----------

export function guardarEmpleadosCache(empleados, storage = almacenPorDefecto()) {
  if (!Array.isArray(empleados)) return false;

  return escribir(
    CLAVE_EMPLEADOS,
    empleados.filter((e) => e?.nombre).map(({ id, nombre }) => ({ id, nombre })),
    storage,
  );
}

export function leerEmpleadosCache(storage = almacenPorDefecto()) {
  const empleados = leer(CLAVE_EMPLEADOS, storage);

  return Array.isArray(empleados) ? empleados.filter((e) => e?.nombre) : [];
}

// ---------- Copia del catalogo ----------

export function guardarCatalogoCache(
  { sectores, productos, categorias } = {},
  storage = almacenPorDefecto(),
) {
  // Una lista vacia no sirve para contar: no pisa una copia buena.
  if (![sectores, productos, categorias].every((lista) => Array.isArray(lista) && lista.length)) {
    return false;
  }

  return escribir(
    CLAVE_CATALOGO,
    { fecha: new Date().toISOString(), sectores, productos, categorias },
    storage,
  );
}

export function leerCatalogoCache(storage = almacenPorDefecto()) {
  const copia = leer(CLAVE_CATALOGO, storage);

  return [copia?.sectores, copia?.productos, copia?.categorias].every(
    (lista) => Array.isArray(lista) && lista.length,
  )
    ? copia
    : null;
}

// ---------- Ultimo stock que vio este celular ----------

function leerTodoElStockVisto(storage) {
  const visto = leer(CLAVE_STOCK_VISTO, storage);

  return visto && typeof visto === "object" && !Array.isArray(visto) ? visto : {};
}

// filas: las de `inventario`, de un sector o de varios. Reemplaza cada sector que aparece.
export function guardarStockVisto(filas, storage = almacenPorDefecto()) {
  if (!Array.isArray(filas) || !filas.length) return false;

  const fecha = new Date().toISOString();
  const nuevos = {};

  filas.forEach((fila) => {
    if (!fila?.sector_id || !fila.producto_id) return;

    const sector = (nuevos[String(fila.sector_id)] ??= { fecha, cantidades: {} });

    sector.cantidades[String(fila.producto_id)] = Number(fila.cantidad) || 0;
  });

  return escribir(CLAVE_STOCK_VISTO, { ...leerTodoElStockVisto(storage), ...nuevos }, storage);
}

// { fecha, cantidades: Map producto -> cantidad } o null.
export function leerStockVisto(sectorId, storage = almacenPorDefecto()) {
  const sector = leerTodoElStockVisto(storage)[String(sectorId)];

  return sector?.cantidades && typeof sector.cantidades === "object"
    ? { fecha: sector.fecha, cantidades: new Map(Object.entries(sector.cantidades)) }
    : null;
}

// ---------- Reglas ----------

// Supabase no lanza excepciones de red: devuelve un error con el mensaje del fetch
// ("TypeError: Failed to fetch" en Chrome, "NetworkError..." en Firefox,
// "Load failed" en Safari).
export function esErrorDeRed(error, online = globalThis.navigator?.onLine) {
  if (online === false) return true;

  const mensaje = String(error?.message || error || "");

  return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(
    mensaje,
  );
}

// El conteo tiene algo que la base no acepta: reintentar tal cual no lo arregla.
// Cualquier otra cosa (Supabase caido, sesion vencida) puede pasar sola: se reintenta.
function esErrorDeDatos(error) {
  return (
    /^2[23]/.test(String(error?.code || "")) ||
    /violates .*constraint/i.test(String(error?.message || ""))
  );
}

// Contando sin internet pueden haber borrado un producto: se envia el resto del conteo.
export async function guardarSinBorrados(registros, guardarInventario, getProductos) {
  try {
    await guardarInventario(registros);
  } catch (error) {
    if (!getProductos || !esErrorDeDatos(error) || esErrorDeRed(error)) throw error;

    const existentes = new Set((await getProductos()).map(({ id }) => String(id)));
    const vigentes = registros.filter(({ producto_id: id }) => existentes.has(String(id)));

    if (!vigentes.length || vigentes.length === registros.length) throw error;

    await guardarInventario(vigentes);
  }
}

// true si el sector ya tiene un conteo guardado despues de `creado`.
export function hayConteoMasNuevo(filasSector = [], creado) {
  const limite = Date.parse(creado);

  if (Number.isNaN(limite)) return false;

  return (Array.isArray(filasSector) ? filasSector : []).some((fila) => {
    const fecha = Date.parse(fila?.ultima_actualizacion);
    return !Number.isNaN(fecha) && fecha > limite;
  });
}

// Envia la cola en orden. Si falla por red, corta y deja ese y los siguientes para
// el proximo intento. Ojo: entre el chequeo de "conteo mas nuevo" y el envio hay una
// ventana minima en la que otro guardado del mismo sector podria quedar pisado.
export async function enviarPendientes({
  getInventarioSector,
  guardarInventario,
  getProductos,
  storage = almacenPorDefecto(),
} = {}) {
  const resultado = { enviados: [], descartados: [], fallidos: [], error: null };

  for (const pendiente of leerPendientes(storage)) {
    try {
      const filas = await getInventarioSector(pendiente.sector_id);

      if (hayConteoMasNuevo(filas, pendiente.creado)) {
        resultado.descartados.push(pendiente);
      } else {
        await guardarSinBorrados(pendiente.registros, guardarInventario, getProductos);
        resultado.enviados.push(pendiente);
      }

      quitarPendiente(pendiente.id, storage);
    } catch (error) {
      // Sin red: se corta y se reintenta despues.
      if (esErrorDeRed(error)) {
        resultado.error = error;
        break;
      }

      // Supabase con problemas: queda en la cola y se sigue con los demas.
      if (!esErrorDeDatos(error)) {
        resultado.error = error;
        continue;
      }

      // Reintentar no lo arregla: sale de la cola para no molestar siempre y se avisa.
      quitarPendiente(pendiente.id, storage);
      resultado.fallidos.push({ ...pendiente, motivo: error?.message || String(error) });
    }
  }

  return resultado;
}
