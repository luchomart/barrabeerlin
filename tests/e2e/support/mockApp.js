const MOCK_SECTORES = [
  { id: 1, nombre: "Camara" },
  { id: 2, nombre: "Estantes Barra" },
  { id: 3, nombre: "Deposito Cocina" },
];

const MOCK_CATEGORIAS = [
  { id: 1, nombre: "Cervezas" },
  { id: 2, nombre: "Gaseosas" },
  { id: 3, nombre: "Aguas" },
  { id: 4, nombre: "Destilados, licores y aperitivos" },
];

const MOCK_PRODUCTOS = [
  { id: 101, nombre: "IPA", categoria_id: 1, orden: 1 },
  { id: 102, nombre: "Session IPA", categoria_id: 1, orden: 2 },
  { id: 103, nombre: "Mexican Lager", categoria_id: 1, orden: 3 },
  { id: 104, nombre: "Amber", categoria_id: 1, orden: 4 },
  { id: 105, nombre: "Stout", categoria_id: 1, orden: 5 },
  { id: 106, nombre: "Honey", categoria_id: 1, orden: 6 },
  { id: 107, nombre: "Barley Wine", categoria_id: 1, orden: 7 },
  { id: 108, nombre: "Red Ipa", categoria_id: 1, orden: 8 },
  { id: 201, nombre: "Coca Cola", categoria_id: 2, orden: 9 },
  { id: 202, nombre: "Agua", categoria_id: 3, orden: 10 },
  { id: 301, nombre: "Gin", categoria_id: 4, orden: 11 },
  { id: 302, nombre: "Chivas Regal Mizunara", categoria_id: 4, orden: 12 },
  { id: 303, nombre: "Chivas 18", categoria_id: 4, orden: 13 },
  { id: 304, nombre: "Jony Walker Black", categoria_id: 4, orden: 14 },
  { id: 305, nombre: "Jony Walker Red", categoria_id: 4, orden: 15 },
  { id: 306, nombre: "Jameson", categoria_id: 4, orden: 16 },
];

const MOCK_EMPLEADOS = [
  { id: 1, nombre: "Karen" },
  { id: 2, nombre: "Eve" },
  { id: 3, nombre: "Nicolas" },
  { id: 4, nombre: "Luciano" },
  { id: 5, nombre: "Fiorella" },
];

const INVENTARIO_POR_SECTOR = {
  "1": [
    { producto_id: 101, cantidad: 4 },
    { producto_id: 108, cantidad: 2 },
    { producto_id: 201, cantidad: 6 },
  ],
  "2": [
    { producto_id: 201, cantidad: 8 },
    { producto_id: 301, cantidad: 3 },
    { producto_id: 302, cantidad: 1 },
    { producto_id: 303, cantidad: 1 },
    { producto_id: 304, cantidad: 2 },
    { producto_id: 305, cantidad: 2 },
    { producto_id: 306, cantidad: 1 },
  ],
  "3": [
    { producto_id: 202, cantidad: 5 },
  ],
};

// Como en Supabase: `sectores.id` es numero y la RPC de conteos devuelve sector_id como texto.
const HACE_UN_RATO = new Date(Date.now() - 60000).toISOString();
const HACE_UNA_SEMANA = new Date(Date.now() - 7 * 86400000).toISOString();

const CONTEOS = [
  {
    empleado: "Karen",
    sector_id: "1",
    ultima_actualizacion: HACE_UN_RATO,
    sectores: { nombre: "Camara" },
  },
  {
    empleado: "Luciano",
    sector_id: "2",
    ultima_actualizacion: HACE_UNA_SEMANA,
    sectores: { nombre: "Estantes Barra" },
  },
];

const INGRESOS = [
  { ingreso_id: "a", producto_id: 201, sector_id: 1, cantidad: 24, empleado: "Eve", fecha: HACE_UN_RATO },
  { ingreso_id: "a", producto_id: 301, sector_id: 1, cantidad: 6, empleado: "Eve", fecha: HACE_UN_RATO },
];

const INVENTARIO_CON_SECTORES = [
  { producto_id: 101, cantidad: 4, sectores: { nombre: "Camara" } },
  { producto_id: 201, cantidad: 8, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 302, cantidad: 1, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 303, cantidad: 1, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 304, cantidad: 2, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 305, cantidad: 2, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 306, cantidad: 1, sectores: { nombre: "Estantes Barra" } },
  { producto_id: 202, cantidad: 5, sectores: { nombre: "Deposito Cocina" } },
];

const DIFERENCIAS_STOCK = [
  {
    producto_id: 101,
    actual: 4,
    anterior: 10,
    diferencia: -6,
    magnitud: 6,
    tipo: "salida",
    snapshot_actual_fecha: "2026-04-16T19:30:00.000Z",
    snapshot_anterior_fecha: "2026-04-16T18:30:00.000Z",
  },
  {
    producto_id: 201,
    actual: 10,
    anterior: 6,
    diferencia: 4,
    magnitud: 4,
    tipo: "entrada",
    snapshot_actual_fecha: "2026-04-16T19:30:00.000Z",
    snapshot_anterior_fecha: "2026-04-16T18:30:00.000Z",
  },
  {
    producto_id: 104,
    actual: 3,
    anterior: 3,
    diferencia: 0,
    magnitud: 0,
    tipo: "sin_cambio",
    snapshot_actual_fecha: "2026-04-16T19:30:00.000Z",
    snapshot_anterior_fecha: "2026-04-16T18:30:00.000Z",
  },
];

function buildCatalogoServiceMock(options = {}) {
  const {
    failCategorias = false,
    failEmpleados = false,
    failProductos = false,
    failSectores = false,
  } = options;
  // El catalogo vive en globalThis para que el mock de adminService lo modifique.
  const body = `
    const sectores = ${JSON.stringify(MOCK_SECTORES)};
    globalThis.__mockCatalogo ??= {
      productos: ${JSON.stringify(MOCK_PRODUCTOS)},
      categorias: ${JSON.stringify(MOCK_CATEGORIAS)},
      empleados: ${JSON.stringify(MOCK_EMPLEADOS)},
    };
    const catalogo = globalThis.__mockCatalogo;

    function fallarSiSinRed() {
      if (globalThis.__mockSinRed) throw { message: "TypeError: Failed to fetch" };
    }

    export async function getSectores() {
      fallarSiSinRed();

      if (${JSON.stringify(failSectores)}) {
        throw new Error("mock getSectores error");
      }

      return sectores;
    }

    export async function getProductos() {
      fallarSiSinRed();

      if (${JSON.stringify(failProductos)}) {
        throw new Error("mock getProductos error");
      }

      return structuredClone(catalogo.productos);
    }

    export async function getCategorias() {
      fallarSiSinRed();

      if (${JSON.stringify(failCategorias)}) {
        throw new Error("mock getCategorias error");
      }

      return structuredClone(catalogo.categorias);
    }

    export async function getEmpleados() {
      fallarSiSinRed();

      if (${JSON.stringify(failEmpleados)}) {
        throw new Error("mock getEmpleados error");
      }

      return structuredClone(catalogo.empleados);
    }
  `;

  return body;
}

function buildInventarioServiceMock(options = {}) {
  const {
    failCambios = false,
    failConteos = false,
    failGuardar = false,
    failIngresos = false,
    failInventarioConSectores = false,
    failInventarioSector = false,
    failSnapshot = false,
  } = options;
  const body = `
    const inventarioPorSector = ${JSON.stringify(INVENTARIO_POR_SECTOR)};
    const conteos = ${JSON.stringify(CONTEOS)};
    const ingresos = ${JSON.stringify(INGRESOS)};
    const inventarioConSectores = ${JSON.stringify(INVENTARIO_CON_SECTORES)};
    const diferenciasStock = ${JSON.stringify(DIFERENCIAS_STOCK)};
    const inventarioTotal = [
      { producto_id: 101, cantidad: 4 },
      { producto_id: 108, cantidad: 2 },
      { producto_id: 201, cantidad: 14 },
      { producto_id: 202, cantidad: 5 },
      { producto_id: 301, cantidad: 3 },
      { producto_id: 302, cantidad: 1 },
      { producto_id: 303, cantidad: 1 },
      { producto_id: 304, cantidad: 2 },
      { producto_id: 305, cantidad: 2 },
      { producto_id: 306, cantidad: 1 },
    ];

    // Simula un corte de internet como lo reporta supabase-js.
    function fallarSiSinRed() {
      if (globalThis.__mockSinRed) {
        throw { message: "TypeError: Failed to fetch" };
      }
    }

    export async function getInventarioSector(sectorId) {
      fallarSiSinRed();

      const demora = globalThis.__mockDemoraSector?.[String(sectorId)];
      if (demora) await new Promise((resolve) => setTimeout(resolve, demora));

      if (globalThis.__mockInventarioSector?.[String(sectorId)]) {
        return globalThis.__mockInventarioSector[String(sectorId)];
      }

      if (${JSON.stringify(failInventarioSector)}) {
        throw new Error("mock getInventarioSector error");
      }

      return inventarioPorSector[String(sectorId)] || [];
    }

    export async function guardarInventario(registros) {
      fallarSiSinRed();

      if (${JSON.stringify(failGuardar)}) {
        throw new Error("mock guardarInventario error");
      }

      globalThis.__mockUltimoGuardado = registros;
      return [];
    }

    // __mockCorteAlSumar: Supabase lo suma pero la respuesta no llega (mala señal).
    export async function sumarStock(ingreso) {
      fallarSiSinRed();

      const sumados = (globalThis.__mockIngresos ??= new Map());
      const status = sumados.has(ingreso.id) ? "repetido" : "sumado";

      sumados.set(ingreso.id, ingreso);

      if (globalThis.__mockCorteAlSumar) throw new Error("Failed to fetch: sin respuesta");

      return { status };
    }

    export async function getIngresosDesde() {
      if (${JSON.stringify(failIngresos)}) {
        throw new Error("mock getIngresosDesde error");
      }

      return ingresos;
    }

    export async function getInventarioTotal() {
      return inventarioTotal;
    }

    export async function getInventarioDetalle() {
      fallarSiSinRed();

      return Object.entries(inventarioPorSector).flatMap(([sectorId, filas]) =>
        filas.map((fila) => ({
          ...fila,
          sector_id: sectorId,
          ultima_actualizacion: new Date().toISOString(),
        })),
      );
    }

    export async function saveStockSnapshot(stockData) {
      if (${JSON.stringify(failSnapshot)}) {
        throw new Error("mock saveStockSnapshot error");
      }

      globalThis.__mockUltimoSnapshot = stockData;
      return {
        status: "created",
        fecha: "2026-04-16T19:35:00.000Z",
        registros: [],
        resumen: {
          fecha: "2026-04-16T19:35:00.000Z",
          totalProductos: 5,
          totalUnidades: 28,
          fingerprint: "mock",
        },
      };
    }

    export async function getConteosDesde() {
      if (${JSON.stringify(failConteos)}) {
        throw new Error("mock getConteosDesde error");
      }

      return conteos;
    }

    export async function getSupervisorConteosDesde() {
      return getConteosDesde();
    }

    export async function getInventarioConSectores() {
      if (${JSON.stringify(failInventarioConSectores)}) {
        throw new Error("mock getInventarioConSectores error");
      }

      return inventarioConSectores;
    }

    export async function getSupervisorInventarioConSectores() {
      return getInventarioConSectores();
    }

    export async function getDiferenciasStock() {
      if (${JSON.stringify(failCambios)}) {
        throw new Error("mock getDiferenciasStock error");
      }

      return diferenciasStock;
    }

    export async function getSupervisorDiferenciasStock() {
      return getDiferenciasStock();
    }
  `;

  return body;
}

function buildAdminServiceMock() {
  // Imita las validaciones de las RPCs admin_* sobre el catalogo en memoria.
  return `
    const catalogo = () => globalThis.__mockCatalogo;
    const norm = (texto) => String(texto || "").toLowerCase().trim()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const siguienteId = (lista) => Math.max(0, ...lista.map((item) => item.id)) + 1;
    globalThis.__mockAdminLlamadas = [];

    function registrar(nombre, params) {
      globalThis.__mockAdminLlamadas.push({ nombre, params });
    }

    function agregar(lista, nombre, etiqueta, extra = {}) {
      const limpio = String(nombre).trim();
      if (lista.some((item) => norm(item.nombre) === norm(limpio))) {
        throw new Error("Ya existe " + etiqueta + " llamado " + limpio + ".");
      }
      const nuevo = { id: siguienteId(lista), nombre: limpio, ...extra };
      lista.push(nuevo);
      return nuevo;
    }

    function quitar(lista, id) {
      const index = lista.findIndex((item) => String(item.id) === String(id));
      if (index === -1) throw new Error("Ya no existe.");
      return lista.splice(index, 1)[0];
    }

    export async function agregarEmpleado(nombre) {
      registrar("agregarEmpleado", { nombre });
      return agregar(catalogo().empleados, nombre, "un empleado");
    }

    export async function eliminarEmpleado(id) {
      registrar("eliminarEmpleado", { id });
      return quitar(catalogo().empleados, id);
    }

    export async function agregarCategoria(nombre) {
      registrar("agregarCategoria", { nombre });
      return agregar(catalogo().categorias, nombre, "una categoria");
    }

    export async function eliminarCategoria(id) {
      registrar("eliminarCategoria", { id });
      const cantidad = catalogo().productos.filter(
        (producto) => String(producto.categoria_id) === String(id),
      ).length;
      if (cantidad) {
        throw new Error("La categoria tiene " + cantidad + " producto(s). Borralos primero.");
      }
      return quitar(catalogo().categorias, id);
    }

    export async function agregarProducto(nombre, categoriaId) {
      registrar("agregarProducto", { nombre, categoriaId });
      return agregar(catalogo().productos, nombre, "un producto", {
        categoria_id: Number(categoriaId),
        orden: 999,
      });
    }

    export async function eliminarProducto(id) {
      registrar("eliminarProducto", { id });
      return quitar(catalogo().productos, id);
    }

    export async function cambiarAvisoSinStock(id, avisar) {
      registrar("cambiarAvisoSinStock", { id, avisar });
      const producto = catalogo().productos.find((item) => String(item.id) === String(id));
      if (!producto) throw new Error("El producto ya no existe.");
      producto.avisar_sin_stock = Boolean(avisar);
      return { id: producto.id, nombre: producto.nombre, avisar_sin_stock: producto.avisar_sin_stock };
    }

    export async function cambiarContarSiempre(ids, contar) {
      registrar("cambiarContarSiempre", { ids, contar });
      catalogo().productos
        .filter((item) => ids.map(String).includes(String(item.id)))
        .forEach((item) => { item.contar_siempre = contar; });
      return { cambiados: ids.length, contar_siempre: contar };
    }

    export async function cambiarDecimales(id, permitir) {
      registrar("cambiarDecimales", { id, permitir });
      const producto = catalogo().productos.find((item) => String(item.id) === String(id));
      if (!producto) throw new Error("El producto ya no existe.");
      producto.permite_decimales = Boolean(permitir);
      return { id: producto.id, nombre: producto.nombre, permite_decimales: producto.permite_decimales };
    }

    export async function moverProducto(id, categoriaId) {
      registrar("moverProducto", { id, categoriaId });
      const producto = catalogo().productos.find((item) => String(item.id) === String(id));
      if (!producto) throw new Error("El producto ya no existe.");
      producto.categoria_id = Number(categoriaId);
      return { ...producto, movido: true };
    }
  `;
}

function buildAuthServiceMock(options = {}) {
  const {
    authenticatedSupervisor = false,
    failAuth = false,
    supervisorEmail = "supervisor@beerlin.online",
  } = options;

  const initialUser = authenticatedSupervisor
    ? {
        id: "sup-1",
        email: supervisorEmail,
        app_metadata: { role: "supervisor" },
      }
    : null;

  const body = `
    const STORAGE_KEY = "__mock_supervisor_user";

    function leerUsuario() {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY);

      if (!raw) {
        return ${JSON.stringify(initialUser)};
      }

      try {
        return JSON.parse(raw);
      } catch (_error) {
        return ${JSON.stringify(initialUser)};
      }
    }

    function guardarUsuario(user) {
      if (!user) {
        globalThis.localStorage.removeItem(STORAGE_KEY);
        return;
      }

      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    }

    let currentUser = leerUsuario();
    const listeners = new Set();

    function notificar(evento) {
      listeners.forEach((callback) => {
        callback(evento, currentUser ? { user: currentUser } : null);
      });
    }

    export async function getSupervisorUser() {
      return currentUser;
    }

    export async function signInSupervisor({ email }) {
      if (${JSON.stringify(failAuth)}) {
        throw new Error("Invalid login credentials");
      }

      currentUser = {
        id: "sup-1",
        email,
        app_metadata: { role: "supervisor" },
      };

      guardarUsuario(currentUser);
      globalThis.__mockSupervisorUser = currentUser;
      notificar("SIGNED_IN");

      return currentUser;
    }

    export async function signOutSupervisor() {
      currentUser = null;
      guardarUsuario(null);
      globalThis.__mockSupervisorSignedOut = true;
      notificar("SIGNED_OUT");
    }

    export function onSupervisorAuthChange(callback) {
      listeners.add(callback);

      return () => {
        listeners.delete(callback);
      };
    }
  `;

  return body;
}

export async function mockAppServices(page, options = {}) {
  await page.route("**/js/services/catalogoService.js", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: buildCatalogoServiceMock(options),
    });
  });

  await page.route("**/js/services/inventarioService.js", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: buildInventarioServiceMock(options),
    });
  });

  await page.route("**/js/services/adminService.js", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: buildAdminServiceMock(options),
    });
  });

  await page.route("**/js/services/authService.js", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: buildAuthServiceMock(options),
    });
  });
}
