import { appState } from "../../core/appState.js";

import {
  CATEGORIA_VIRTUAL_BARRILES,
  NOMBRE_CATEGORIA_BARRILES,
  ORDEN_CATEGORIAS_SECTOR,
  PRODUCTOS_BARRILES_CAMARA,
} from "../../config.js";

import {
  getSectores,
  getProductos,
  getCategorias,
  getEmpleados,
} from "../../services/catalogoService.js";

import {
  getInventarioDetalle,
  getInventarioSector,
  guardarInventario,
  saveStockSnapshot,
} from "../../services/inventarioService.js";

import {
  actualizarAvanceCategoria,
  renderAvisoGuardar,
  renderAvisoStock,
  renderComprobante,
  renderConsultaStock,
  renderErrorCarga,
  renderEstadoConexion,
  renderSectores,
  renderProductos,
  cerrarTecladoConEnter,
  desenfocarAlCerrarTeclado,
  leerCantidadInput,
  preguntar,
  validarInputCantidad,
  valorInputCantidad,
} from "../../ui/renderer.js";
import { esNivel, formatearFechaConteo, formatearStock, normalizarTexto } from "../../utils/format.js";
import {
  buildCatalogoRenderizable,
  buildCatalogoStockTotal,
  obtenerIdsSinSector,
  obtenerIdsCategoriasBarriles,
} from "./stockCatalog.js";
import {
  agregarPendiente,
  borrarBorrador,
  enviarPendientes,
  esBorradorViejo,
  esErrorDeRed,
  guardarBorrador,
  guardarCatalogoCache,
  guardarEmpleadosCache,
  guardarSinBorrados,
  guardarStockVisto,
  leerBorrador,
  leerCatalogoCache,
  leerEmpleadosCache,
  leerStockVisto,
  leerUltimoBorrador,
  leerPendientes,
  quitarPendientesDelSector,
  sumarDePendientes,
} from "./stockBorrador.js";

import { buildStockData, formatWhatsappText } from "./stockFormatter.js";
import { configurarMercaderia } from "./stockMercaderia.js";
import { buildConsultaStock, buscarEnConsulta } from "./stockConsulta.js";

// Al guardar, cuanto se espera el stock anterior si todavia no llego.
const ESPERA_STOCK_ANTERIOR_MS = 4000;
// Al abrir con señal mala, cuanto se espera la lista nueva antes de usar la copia del celular.
const ESPERA_CATALOGO_MS = 4000;
// Al volver a la app despues de este rato con algo sin guardar, se pregunta que hacer.
const AUSENCIA_PARA_PREGUNTAR_MS = 60000;

const BARRILES = PRODUCTOS_BARRILES_CAMARA.map((nombre) =>
  normalizarTexto(nombre),
);

function esperar(ms) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(null), ms);
  });
}

export function initStockApp() {
  const selectSector = document.getElementById("select-sector");
  const selectEmpleado = document.getElementById("select-empleado");
  const listaProductos = document.getElementById("lista-productos");
  const buscador = document.getElementById("buscar-producto");
  const tituloApp = document.getElementById("titulo-app");
  const avisoStock = document.getElementById("aviso-stock");
  const avisoGuardar = document.getElementById("aviso-guardar");
  const progresoConteo = document.getElementById("progreso-conteo");
  const comprobante = document.getElementById("comprobante-conteo");
  const sinGuardar = document.getElementById("sin-guardar");
  const dialogoPregunta = document.getElementById("dialogo-pregunta");
  const estadoConexion = document.getElementById("estado-conexion");
  const contenedor = document.querySelector(".container-conteo");
  const seleccionTexto = document.getElementById("seleccion-texto");
  const btnCambiarSeleccion = document.getElementById("btn-cambiar-seleccion");

  const btnGuardar = document.getElementById("btn-guardar");
  const btnCopiarStock = document.getElementById("btn-copiar-stock");
  const btnWppStock = document.getElementById("btn-wpp-stock");

  let contadorToques = 0;
  let snapshotGuardado = false;
  let ultimoEnvioWhatsapp = 0;
  // { sector, promesa } con lo que habia antes de este conteo.
  let stockAnterior = null;
  // Lo ultimo que se guardo en este celular, para "Corregir". Se pierde al empezar otro conteo.
  let ultimoGuardado = null;
  let ocultaDesde = null;
  // Sector cuyos productos y stock ya estan en pantalla (null si no hay ninguno).
  let sectorRenderizado = null;
  let guardando = false;
  let enviandoPendientes = false;
  let timerAviso = null;
  let errorCarga = false;
  // Fecha de la copia del catalogo si se esta usando esa (sin internet), o null.
  let fechaCopia = null;
  let bajandoCatalogo = false;
  const TEXTO_GUARDAR = btnGuardar.textContent.trim() || "Guardar conteo";

  function formatearHora(fechaIso) {
    const fecha = new Date(fechaIso);

    return Number.isNaN(fecha.getTime())
      ? ""
      : fecha.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  }

  // Los avisos temporales desaparecen solos y vuelve a verse el de pendientes (si hay).
  function mostrarAviso(tipo, texto) {
    clearTimeout(timerAviso);
    renderAvisoStock(avisoStock, { tipo, texto });
    timerAviso = setTimeout(actualizarAvisoPendientes, 8000);
  }

  function actualizarEstadoConexion() {
    if (errorCarga) {
      renderEstadoConexion(estadoConexion, "error", "Sin datos");
      return;
    }

    const pendientes = leerPendientes().length;

    if (pendientes) {
      renderEstadoConexion(estadoConexion, "pendiente", `${pendientes} sin enviar`);
    } else if (navigator.onLine === false || fechaCopia) {
      renderEstadoConexion(estadoConexion, "sin-conexion", "Sin conexión");
    } else {
      renderEstadoConexion(estadoConexion, "en-linea", "En línea");
    }
  }

  function actualizarAvisoPendientes() {
    clearTimeout(timerAviso);
    actualizarEstadoConexion();

    const cantidad = leerPendientes().length;

    if (!cantidad && fechaCopia) {
      const cuando = formatearFechaConteo(fechaCopia);

      renderAvisoStock(avisoStock, {
        tipo: "info",
        texto:
          `Sin conexión: podés contar igual, con la lista de productos ${cuando ? `de ${cuando}` : "guardada"}. ` +
          "Lo que guardes se envía solo cuando vuelva internet.",
      });
      return;
    }

    if (!cantidad) {
      renderAvisoStock(avisoStock);
      return;
    }

    renderAvisoStock(avisoStock, {
      tipo: "pendiente",
      texto:
        (cantidad === 1
          ? "1 conteo sin enviar por falta de conexión."
          : `${cantidad} conteos sin enviar por falta de conexión.`) +
        " Se envía solo cuando vuelva internet, con la app abierta: no hace falta volver a contar.",
    });
  }

  // ---------- Progreso del conteo y aviso junto a Guardar ----------

  function actualizarProgreso() {
    const bloques = [
      ...listaProductos.querySelectorAll(".categoria-bloque:not(.categoria-opcional)"),
    ];
    const total = bloques.length;

    if (!sectorRenderizado || !total) {
      progresoConteo.hidden = true;
      return;
    }

    const completas = bloques.filter((bloque) =>
      bloque.classList.contains("categoria-completa"),
    ).length;
    const completo = completas === total;

    progresoConteo.hidden = false;
    progresoConteo.classList.toggle("progreso-completo", completo);
    progresoConteo.textContent = completo
      ? "Todas las categorías completas"
      : `${completas} de ${total} categorías completas`;
  }

  function ocultarAvisoGuardar() {
    renderAvisoGuardar(avisoGuardar);
  }

  function manejarCategoriaAbierta() {
    ocultarAvisoGuardar();
    actualizarProgreso();
  }

  // Confirmacion breve en el propio boton (reemplaza al alert).
  function confirmarEnBoton(boton, texto) {
    const original = boton.dataset.textoOriginal || boton.innerHTML;

    boton.dataset.textoOriginal = original;
    boton.textContent = texto;
    boton.classList.add("boton-confirmado");

    clearTimeout(boton._timerConfirmacion);
    boton._timerConfirmacion = setTimeout(() => {
      boton.innerHTML = original;
      boton.classList.remove("boton-confirmado");
      delete boton.dataset.textoOriginal;
    }, 2000);
  }

  function nombreSector(sectorId) {
    return (
      (appState.sectores || []).find((sector) => String(sector.id) === String(sectorId))
        ?.nombre || ""
    );
  }

  function obtenerEmpleadoSeleccionado() {
    return selectEmpleado.value;
  }

  function obtenerSectorSeleccionado() {
    return selectSector.value;
  }

  function obtenerNombreSectorSeleccionado() {
    return selectSector.options[selectSector.selectedIndex]?.text || "";
  }

  function obtenerSectorNormalizado() {
    return normalizarTexto(
      selectSector.options[selectSector.selectedIndex]?.text,
    );
  }

  function reflejarSectorActual() {
    selectSector.value = appState.sector;
  }

  // En el celu, mientras se cuenta, empleado y sector quedan en una linea (el resto es CSS).
  function abrirSeleccion(abierta) {
    contenedor?.classList.toggle("cambiando-seleccion", abierta);
    btnCambiarSeleccion?.setAttribute("aria-expanded", String(abierta));
    if (btnCambiarSeleccion) btnCambiarSeleccion.textContent = abierta ? "Listo" : "Cambiar";
  }

  function actualizarSeleccion() {
    const { empleado, sector } = appState;

    contenedor?.classList.toggle("contando", Boolean(empleado && sector));
    if (seleccionTexto) seleccionTexto.textContent = `${empleado} · ${nombreSector(sector)}`;
    abrirSeleccion(false);
  }

  function validarSeleccion() {
    const { empleado, sector } = appState;

    actualizarSeleccion();

    if (!empleado || !sector) {
      listaProductos.style.display = "none";
      btnGuardar.disabled = true;
      actualizarProgreso();
      return false;
    }

    listaProductos.style.display = "block";
    btnGuardar.disabled = guardando;

    return true;
  }

  function cargarEmpleados(empleados = []) {
    selectEmpleado.innerHTML = "";

    const optionInicial = document.createElement("option");
    optionInicial.value = "";
    optionInicial.textContent = "Elegí…";

    selectEmpleado.appendChild(optionInicial);

    (Array.isArray(empleados) ? empleados : []).forEach(({ nombre }) => {
      if (!nombre) return;

      const option = document.createElement("option");
      option.value = nombre;
      option.textContent = nombre;

      selectEmpleado.appendChild(option);
    });
  }

  function leerEmpleadoGuardado() {
    try {
      return localStorage.getItem("empleado") || "";
    } catch {
      return "";
    }
  }

  function guardarEmpleadoLocal() {
    try {
      localStorage.setItem("empleado", appState.empleado);
    } catch (error) {
      console.error(error);
    }
  }

  function cargarEmpleadoLocal() {
    const empleadoGuardado = leerEmpleadoGuardado();

    if (!empleadoGuardado) return;

    // Si el empleado guardado fue eliminado por el admin, se ignora.
    const existe = Array.from(selectEmpleado.options).some(
      (option) => option.value && option.value === empleadoGuardado,
    );

    if (!existe) {
      try {
        localStorage.removeItem("empleado");
      } catch (error) {
        console.error(error);
      }
      return;
    }

    appState.setEmpleado(empleadoGuardado);
    selectEmpleado.value = empleadoGuardado;
  }

  function obtenerCatalogoRenderizable() {
    const catalogo = buildCatalogoRenderizable({
      sectorNombre: obtenerSectorNormalizado(),
      categorias: appState.categorias,
      productos: appState.productos,
      ordenCategoriasSector: ORDEN_CATEGORIAS_SECTOR,
      categoriaVirtualBarriles: CATEGORIA_VIRTUAL_BARRILES,
      nombresBarrilesNormalizados: BARRILES,
      idsCategoriasBarriles: obtenerIdsCategoriasBarriles(
        appState.categorias,
        NOMBRE_CATEGORIA_BARRILES,
      ),
    });

    if (catalogo.sinBarrilesConfigurados) {
      console.warn("No se encontraron barriles configurados para Camara.");
    }

    return {
      categorias: catalogo.categorias,
      productos: catalogo.productos,
    };
  }

  function manejarCambioInput(input) {
    input.classList.toggle("input-modificado", input.value.trim() !== "");
    actualizarAvanceCategoria(input.closest(".categoria-bloque"));
    appState.setCambiosPendientes(inputsCargados().length > 0);
    actualizarBorrador();
    ocultarAvisoGuardar();
    actualizarProgreso();
    actualizarSinGuardar();
  }

  // Guarda en el celular lo tipeado en el sector actual (sobrevive a cierres y recargas).
  function actualizarBorrador() {
    if (!sectorRenderizado || sectorRenderizado !== appState.sector) return;

    const cantidades = {};

    listaProductos.querySelectorAll("input.input-modificado").forEach((input) => {
      cantidades[input.dataset.id] = input.value;
    });

    guardarBorrador({
      sector_id: appState.sector,
      sector_nombre: obtenerNombreSectorSeleccionado(),
      empleado: appState.empleado,
      cantidades,
    });
  }

  // Completa las cantidades con lo que habia quedado sin guardar en este sector.
  function aplicarBorrador() {
    const borrador = leerBorrador(appState.sector);

    // El borrador de otro empleado no se mezcla: queda guardado para cuando vuelva.
    if (!borrador || (borrador.empleado && borrador.empleado !== appState.empleado)) {
      return null;
    }

    let aplicados = 0;

    listaProductos.querySelectorAll("input[data-id]").forEach((input) => {
      const valor = borrador.cantidades[input.dataset.id];

      if (valor === undefined || valor === "") return;

      // Con el formato del input: si en el admin cambio "con decimales", "2,5" no queda vacio.
      const cantidad = leerCantidadInput(input, valor);

      input.value = Number.isNaN(cantidad) ? valor : valorInputCantidad(input, cantidad);
      validarInputCantidad(input);
      input.classList.add("input-modificado");
      actualizarAvanceCategoria(input.closest(".categoria-bloque"));
      aplicados += 1;
    });

    if (!aplicados) return null;

    appState.setCambiosPendientes(true);

    return borrador;
  }

  function resetSnapshotGuardado() {
    snapshotGuardado = false;
  }

  function puedeGuardarSnapshot(data) {
    if (!data || typeof data !== "object") {
      return false;
    }

    const { stockPorProducto = {} } = data;

    if (!stockPorProducto || typeof stockPorProducto !== "object") {
      return false;
    }

    return Object.keys(stockPorProducto).length > 0;
  }

  async function guardarSnapshotSiCorresponde(data) {
    if (snapshotGuardado || !puedeGuardarSnapshot(data)) {
      return null;
    }

    const resultado = await saveStockSnapshot(data);

    if (
      resultado?.status === "created" ||
      resultado?.status === "deduplicated"
    ) {
      snapshotGuardado = true;
    }

    return resultado;
  }

  function debounceWhatsapp() {
    const ahora = Date.now();

    if (ahora - ultimoEnvioWhatsapp < 1500) {
      return false;
    }

    ultimoEnvioWhatsapp = ahora;

    return true;
  }

  // Los productos con decimales (marcados en el admin) guardan hasta 2; el resto, enteros.
  function normalizarCantidad(input) {
    const cantidad = leerCantidadInput(input);

    if (!Number.isFinite(cantidad)) {
      return 0;
    }

    if (cantidad < 0) {
      return 0;
    }

    if (cantidad > 1000) {
      return 1000;
    }

    return cantidad;
  }

  // Stock que habia antes de este conteo. No se muestra al contar (se cuenta desde 0): solo
  // sirve para avisar, al guardar, que productos pasan a 0. Se pide de fondo y no frena nada.
  function pedirStockAnterior(sector) {
    stockAnterior = {
      sector,
      promesa: getInventarioSector(sector).then(
        (filas) => {
          const lista = Array.isArray(filas) ? filas : [];

          guardarStockVisto(lista.map((fila) => ({ ...fila, sector_id: sector })));

          return {
            cantidades: new Map(
              lista.map((fila) => [String(fila.producto_id), Number(fila.cantidad) || 0]),
            ),
          };
        },
        (error) => {
          console.error(error);
          return null;
        },
      ),
    };

    return stockAnterior.promesa;
  }

  // { cantidades: Map producto -> cantidad, fecha }. Con fecha: no se pudo traer (sin conexion o
  // señal muy lenta) y es lo ultimo que vio este celular. null si tampoco hay eso.
  async function leerStockAnterior(sector) {
    const cargar = async () =>
      (stockAnterior?.sector === sector ? await stockAnterior.promesa : null) ??
      (await pedirStockAnterior(sector));

    return (
      (await Promise.race([cargar(), esperar(ESPERA_STOCK_ANTERIOR_MS)])) ?? leerStockVisto(sector)
    );
  }

  function inputsCargados() {
    return [...listaProductos.querySelectorAll("input[data-id]")].filter(
      (input) => input.value.trim() !== "",
    );
  }

  function textoProductos(cantidad) {
    return `${cantidad} ${cantidad === 1 ? "producto" : "productos"}`;
  }

  // Cartel fijo del pie: lo contado que todavia no se guardo.
  function actualizarSinGuardar() {
    const visible = appState.cambiosPendientes && sectorRenderizado === appState.sector;

    sinGuardar.hidden = !visible;
    sinGuardar.textContent = visible
      ? `Sin guardar: ${obtenerNombreSectorSeleccionado()}, ${textoProductos(inputsCargados().length)}`
      : "";
  }

  function renderizarSector() {
    sectorRenderizado = null;
    ultimoGuardado = null;
    renderComprobante(comprobante, null);
    ocultarAvisoGuardar();

    const { categorias, productos } = obtenerCatalogoRenderizable();

    renderProductos(
      listaProductos,
      categorias,
      productos,
      manejarCambioInput,
      manejarCategoriaAbierta,
    );

    sectorRenderizado = appState.sector;
    appState.setCambiosPendientes(false);
    resetSnapshotGuardado();
    pedirStockAnterior(appState.sector);
  }

  // Muestra el sector con las cantidades vacias (se cuenta desde 0) y, si habia un conteo sin
  // guardar, lo recupera. alAbrir: se acaba de abrir la app, se pregunta que hacer con el.
  async function renderizarYCargar({ alAbrir = false } = {}) {
    if (!validarSeleccion()) return;

    renderizarSector();

    const recuperado = aplicarBorrador();

    actualizarProgreso();
    actualizarSinGuardar();

    if (!recuperado) return;

    if (alAbrir || esBorradorViejo(recuperado)) {
      await preguntarSinGuardar();
      return;
    }

    mostrarAviso(
      "info",
      `Se recuperó el conteo sin guardar de ${recuperado.sector_nombre || "este sector"}` +
        ` (${formatearHora(recuperado.actualizado)}). Revisalo y tocá Guardar.`,
    );
  }

  // "No guardaste Camara": al abrir la app o volver a ella con un conteo sin guardar.
  async function preguntarSinGuardar() {
    const borrador = leerBorrador(appState.sector);

    if (!borrador || dialogoPregunta.open || guardando) return;

    const viejo = esBorradorViejo(borrador);
    const cargados = inputsCargados().length;
    const cuando = formatearFechaConteo(borrador.actualizado);
    const accion = await preguntar(dialogoPregunta, {
      titulo: `No guardaste ${borrador.sector_nombre || "el conteo"}`,
      texto:
        `${borrador.empleado || "Alguien"} cargó ${textoProductos(cargados)}` +
        `${cuando ? ` (${cuando})` : ""} y todavía no ${cargados === 1 ? "está" : "están"} en el stock.` +
        (viejo ? " Es de hace varias horas: si vas a contar de nuevo, empezá de cero." : ""),
      acciones: viejo
        ? [
            { accion: "cero", texto: "Empezar de cero", principal: true },
            { accion: "seguir", texto: "Seguir contando" },
          ]
        : [
            { accion: "guardar", texto: "Guardar ahora", principal: true },
            { accion: "seguir", texto: "Seguir contando" },
          ],
    });

    if (accion === "guardar") await guardar();

    if (accion === "cero") {
      borrarBorrador(borrador.sector_id);
      await renderizarYCargar();
    }
  }

  // Antes de salir del sector o mandar el stock con algo sin guardar.
  // Devuelve "guardado", "sin-guardar" (sigue igual, queda el borrador) o null (no seguir).
  async function resolverSinGuardar({ texto, sinGuardar: textoSinGuardar }) {
    if (!appState.cambiosPendientes || sectorRenderizado !== appState.sector) return "guardado";
    if (dialogoPregunta.open || guardando) return null;

    const accion = await preguntar(dialogoPregunta, {
      titulo: `${obtenerNombreSectorSeleccionado()} está sin guardar`,
      texto,
      acciones: [
        { accion: "guardar", texto: "Guardar", principal: true },
        { accion: "seguir", texto: "Seguir contando" },
        ...(textoSinGuardar ? [{ accion: "sin-guardar", texto: textoSinGuardar }] : []),
      ],
    });

    if (accion === "sin-guardar") return "sin-guardar";
    if (accion !== "guardar") return null;

    return (await guardar()) ? "guardado" : null;
  }

  // Deja la pantalla lista para el proximo conteo, con el comprobante del que se guardo.
  function finalizarConteo(datosComprobante) {
    resetSnapshotGuardado();
    sectorRenderizado = null;
    appState.resetSector();
    reflejarSectorActual();
    actualizarSinGuardar();
    listaProductos.style.display = "none";
    buscador.value = "";
    ocultarAvisoGuardar();
    validarSeleccion();
    renderComprobante(comprobante, datosComprobante);
    window.scrollTo({ top: 0 });
  }

  function marcarGuardando(activo) {
    guardando = activo;
    btnGuardar.disabled = activo || !appState.empleado || !appState.sector;
    btnGuardar.textContent = activo ? "Guardando…" : TEXTO_GUARDAR;
    btnGuardar.setAttribute("aria-busy", String(activo));
  }

  function irAProducto(input) {
    const titulo = input.closest(".categoria-bloque")?.querySelector(".categoria-titulo");

    if (buscador.value) {
      buscador.value = "";
      buscador.dispatchEvent(new Event("input"));
    }

    if (titulo && !titulo.classList.contains("categoria-abierta")) titulo.click();

    // Los que se eligen con botones ("Pocos") tienen el campo oculto.
    const destino = input.type === "hidden" ? input.parentElement.querySelector("button") : input;

    destino.focus({ preventScroll: true });
    destino.scrollIntoView({ block: "center" });
  }

  function nombreProducto(input) {
    const nombre = input.closest(".producto-fila")?.querySelector(".producto-nombre");

    // Solo el nombre: al lado puede estar la unidad.
    return nombre?.firstChild?.textContent.trim() || "un producto";
  }

  // Lo que queda vacio se guarda como 0: si antes habia, se pregunta. true = guardar.
  async function confirmarCeros(todos, anterior) {
    // Los que no se cuentan siempre no pasan a 0 por quedar vacios.
    const inputs = todos.filter((input) => !input.dataset.opcional);
    const vacios = inputs.filter((input) => input.value.trim() === "");
    const sectorNombre = obtenerNombreSectorSeleccionado();

    if (vacios.length && !inputsCargados().length) {
      const accion = await preguntar(dialogoPregunta, {
        titulo: "No cargaste ninguna cantidad",
        texto:
          `Si guardás así, todo ${sectorNombre} queda en 0` +
          `${inputs.length < todos.length ? ", menos lo que no hace falta contar siempre" : ""}.`,
        acciones: [
          { accion: "seguir", texto: "Seguir contando", principal: true },
          { accion: "guardar-igual", texto: "Guardar todo en 0" },
        ],
      });

      return accion === "guardar-igual";
    }

    return confirmarPasanACero(vacios, anterior, "Guardar igual");
  }

  // Avisa que productos vacios van a quedar en 0 teniendo stock antes. true = seguir.
  async function confirmarPasanACero(vacios, anterior, textoSeguir) {
    if (!vacios.length) return true;

    const sectorNombre = obtenerNombreSectorSeleccionado();
    const guardarIgual = { accion: "guardar-igual", texto: textoSeguir };

    if (!anterior) {
      const accion = await preguntar(dialogoPregunta, {
        titulo: `${textoProductos(vacios.length)} sin cantidad`,
        texto:
          "Se guardan en 0. Ahora no se puede comparar con el conteo anterior porque no hay " +
          "buena conexión: fijate que no te falte ninguno.",
        acciones: [{ accion: "revisar", texto: "Revisar", principal: true }, guardarIgual],
      });

      return accion === "guardar-igual";
    }

    const enCero = vacios.filter((input) => anterior.cantidades.get(input.dataset.id) > 0);

    if (!enCero.length) return true;

    const cuando = anterior.fecha ? formatearFechaConteo(anterior.fecha) : "";
    const aclaracion = cuando
      ? ` Sin conexión se compara con lo último que vio este celular (${cuando}).`
      : "";

    const accion = await preguntar(dialogoPregunta, {
      titulo: "Quedan en 0 y antes había",
      texto:
        `No cargaste ${enCero.length === 1 ? "este producto" : "estos productos"} en ${sectorNombre}. ` +
        `Si ya no hay, tocá «${textoSeguir}».` +
        aclaracion,
      lista: enCero.map(
        (input) =>
          `${nombreProducto(input)} (${formatearStock(anterior.cantidades.get(input.dataset.id), input.dataset.unidad)})`,
      ),
      acciones: [{ accion: "revisar", texto: "Revisar", principal: true }, guardarIgual],
    });

    if (accion === "revisar") irAProducto(enCero[0]);

    return accion === "guardar-igual";
  }

  // "El resto está en 0": completa con 0 lo vacio de la categoria. Como despues ya no queda
  // vacio, la pregunta por lo que antes habia se hace aca y no al guardar.
  async function ponerRestoEnCero(boton) {
    if (guardando || dialogoPregunta.open) return;

    const bloque = boton.closest(".categoria-bloque");
    const sector = appState.sector;
    const buscarVacios = () =>
      [...bloque.querySelectorAll("input[data-id]")].filter((input) => input.value.trim() === "");

    boton.disabled = true;

    const anterior = await leerStockAnterior(sector);

    boton.disabled = false;

    // Mientras se esperaba se pudo cambiar de sector o cargar algo mas.
    if (!bloque.isConnected || appState.sector !== sector || dialogoPregunta.open) return;
    if (!(await confirmarPasanACero(buscarVacios(), anterior, "Poner en 0"))) return;

    buscarVacios().forEach((input) => {
      input.value = "0";
      input.classList.add("input-modificado");
    });

    manejarCambioInput(bloque.querySelector("input[data-id]"));
  }

  // Devuelve true si el conteo quedo guardado (en Supabase o en la cola de este celular).
  async function guardar() {
    if (guardando || dialogoPregunta.open) return false;

    const sector = appState.sector;
    const inputs = [...listaProductos.querySelectorAll("input[data-id]")];

    if (!inputs.length || sectorRenderizado !== sector) {
      renderAvisoGuardar(avisoGuardar, {
        tipo: "atencion",
        texto: "Todavía se están cargando los productos del sector. Esperá un momento.",
      });
      return false;
    }

    ocultarAvisoGuardar();
    marcarGuardando(true);

    const anterior = await leerStockAnterior(sector);

    marcarGuardando(false);

    // Mientras se esperaba se pudo elegir otro sector.
    if (sectorRenderizado !== sector || appState.sector !== sector) return false;

    // Un numero ilegible ("2,,5") no se guarda como 0: se marca y se lleva hasta el.
    const invalido = inputs.filter((input) => !validarInputCantidad(input))[0];

    if (invalido) {
      // Primero ir al producto: abrir su categoria oculta el aviso.
      irAProducto(invalido);
      renderAvisoGuardar(avisoGuardar, {
        tipo: "atencion",
        texto: `No se entiende la cantidad de ${nombreProducto(invalido)} («${invalido.value}»). Corregila para guardar.`,
      });
      return false;
    }

    if (!(await confirmarCeros(inputs, anterior))) return false;

    const aGuardar = inputs.filter(
      (input) => !input.dataset.opcional || input.value.trim() !== "",
    );

    if (!aGuardar.length) {
      renderAvisoGuardar(avisoGuardar, {
        tipo: "atencion",
        texto: "No cargaste ninguna cantidad: no hay nada para guardar.",
      });
      return false;
    }

    const cantidades = Object.fromEntries(
      inputsCargados().map((input) => [input.dataset.id, input.value]),
    );
    const guardado = {
      sector_id: sector,
      sector_nombre: obtenerNombreSectorSeleccionado(),
      empleado: appState.empleado,
      cantidades,
    };
    const contados = Object.keys(cantidades).length;

    let registros = [];
    const ultimaActualizacion = new Date().toISOString();
    const sectorNombre = obtenerNombreSectorSeleccionado();
    const empleado = appState.empleado;

    marcarGuardando(true);

    try {
      aGuardar.forEach((input) => {
        const cantidad = normalizarCantidad(input);

        registros.push({
          producto_id: input.dataset.id,
          sector_id: appState.sector,
          cantidad,
          empleado: appState.empleado,
          ultima_actualizacion: ultimaActualizacion,
        });
      });

      registros = sumarDePendientes(registros, appState.sector);

      await guardarSinBorrados(registros, guardarInventario, getProductos);

      guardarStockVisto(registros);
      borrarBorrador(appState.sector);
      quitarPendientesDelSector(appState.sector);
      actualizarAvisoPendientes();
      marcarGuardando(false);
      finalizarConteo({
        tipo: "ok",
        sector: sectorNombre,
        hora: formatearHora(ultimaActualizacion),
        empleado,
        productos: contados,
      });
      ultimoGuardado = guardado;

      return true;
    } catch (error) {
      console.error(error);

      // Sin conexion: el conteo pasa a la cola local y se reenvia solo.
      const pendiente =
        registros.length && esErrorDeRed(error)
          ? agregarPendiente({
              registros,
              sector_id: appState.sector,
              sector_nombre: sectorNombre,
              empleado,
              creado: ultimaActualizacion,
            })
          : null;

      marcarGuardando(false);

      if (pendiente) {
        guardarStockVisto(registros);
        borrarBorrador(appState.sector);
        finalizarConteo({
          tipo: "pendiente",
          sector: pendiente.sector_nombre,
          hora: formatearHora(ultimaActualizacion),
          empleado,
          productos: contados,
        });
        ultimoGuardado = guardado;
        actualizarAvisoPendientes();
        return true;
      }

      // Lo tipeado sigue en pantalla y en el borrador: se puede reintentar.
      renderAvisoGuardar(avisoGuardar, {
        tipo: "error",
        texto: "No se pudo guardar el conteo. Lo cargado no se perdió: tocá Guardar de nuevo.",
      });

      return false;
    } finally {
      if (guardando) marcarGuardando(false);
    }
  }

  async function procesarPendientes() {
    if (enviandoPendientes || !leerPendientes().length) return;

    enviandoPendientes = true;

    try {
      const { enviados, descartados, fallidos, error } = await enviarPendientes({
        getInventarioSector,
        guardarInventario,
        getProductos,
      });

      if (error) console.error(error);

      actualizarAvisoPendientes();

      if (descartados.length) {
        alert(
          descartados
            .map(
              (item) =>
                `No se envió el conteo de ${item.sector_nombre} (${item.empleado}, ${formatearHora(item.creado)}): ` +
                "ese sector ya tiene un conteo más nuevo.",
            )
            .join("\n"),
        );
      }

      if (fallidos.length) {
        alert(
          fallidos
            .map(
              (item) =>
                `No se pudo enviar el conteo de ${item.sector_nombre} (${item.empleado}, ${formatearHora(item.creado)}): ` +
                `${item.motivo}. Hay que volver a contarlo.`,
            )
            .join("\n"),
        );
      }

      if (enviados.length && !leerPendientes().length) {
        mostrarAviso(
          "ok",
          enviados.length === 1
            ? `Se envió el conteo pendiente de ${enviados[0].sector_nombre}.`
            : `Se enviaron ${enviados.length} conteos pendientes.`,
        );
      }
    } finally {
      enviandoPendientes = false;
    }
  }

  async function manejarCambioEmpleado() {
    appState.setEmpleado(obtenerEmpleadoSeleccionado());
    guardarEmpleadoLocal();

    if (!validarSeleccion()) return;

    // Cambiar de empleado con el sector ya cargado no recarga (no se pierden cambios).
    if (sectorRenderizado === appState.sector) {
      actualizarBorrador();
      return;
    }

    await renderizarYCargar();
  }

  async function manejarCambioSector() {
    const sectorNuevo = obtenerSectorSeleccionado();
    const sectorAnterior = appState.sector;
    const nombreAnterior = nombreSector(sectorAnterior);
    const habiaCambios = appState.cambiosPendientes && sectorRenderizado === sectorAnterior;

    // Hasta que se resuelva lo que quedo sin guardar, se sigue en el sector anterior.
    if (habiaCambios) {
      reflejarSectorActual();

      const resultado = await resolverSinGuardar({
        texto: `Guardalo antes de pasar a ${nombreSector(sectorNuevo)}.`,
        sinGuardar: "Cambiar sin guardar",
      });

      if (!resultado) return;

      // "Cambiar sin guardar" lo deja como borrador: vuelve al elegir de nuevo ese sector.
      mostrarAviso(
        resultado === "guardado" ? "ok" : "info",
        resultado === "guardado"
          ? `${nombreAnterior} guardado.`
          : `Lo que contaste en ${nombreAnterior} NO se guardó: volvé a ese sector para terminarlo.`,
      );
    }

    appState.setSector(sectorNuevo);
    reflejarSectorActual();
    await renderizarYCargar();
  }

  // El stock total sale de lo guardado: con un conteo sin guardar o sin enviar iria viejo.
  async function listoParaCompartir() {
    const resultado = await resolverSinGuardar({
      texto: "El stock total todavía no incluye lo que estás contando.",
    });

    if (!resultado) return false;

    const pendientes = leerPendientes();

    if (!pendientes.length) return true;
    if (dialogoPregunta.open) return false;

    const accion = await preguntar(dialogoPregunta, {
      titulo: "Hay conteos sin enviar",
      texto: "El stock total no los incluye hasta que vuelva internet:",
      lista: pendientes.map((item) => item.sector_nombre || "Un sector"),
      acciones: [
        { accion: "esperar", texto: "Esperar", principal: true },
        { accion: "igual", texto: "Seguir igual" },
      ],
    });

    return accion === "igual";
  }

  // Reabre lo que se acaba de guardar para arreglar un numero sin contar todo de nuevo.
  async function corregirUltimo() {
    if (!ultimoGuardado) return;

    const { empleado, sector_id: sectorId } = ultimoGuardado;

    guardarBorrador(ultimoGuardado);
    appState.setEmpleado(empleado);
    selectEmpleado.value = empleado;
    guardarEmpleadoLocal();
    appState.setSector(sectorId);
    reflejarSectorActual();

    if (!validarSeleccion()) return;

    await renderizarYCargar();
    mostrarAviso("info", "Corregí lo que haga falta y tocá Guardar de nuevo.");
  }

  function textoErrorCompartir(error, destino) {
    return esErrorDeRed(error)
      ? "Sin internet no se puede mandar el stock: se arma con lo que guardaron todos los celulares. Probá cuando vuelva la señal."
      : `No se pudo armar el stock para ${destino}. Probá de nuevo.`;
  }

  async function compartirStock(abrirWhatsapp) {
    const { categorias, productos } = buildCatalogoStockTotal(
      appState.categorias,
      appState.productos,
    );
    const data = await buildStockData(productos, categorias);
    const texto = formatWhatsappText(data, productos);

    if (abrirWhatsapp) {
      const url =
        "https://api.whatsapp.com/send?text=" + encodeURIComponent(texto);

      window.open(url, "_blank");
      return;
    }

    await navigator.clipboard.writeText(texto);
    confirmarEnBoton(btnCopiarStock, "Copiado");
  }

  function configurarBuscador() {
    cerrarTecladoConEnter(buscador);

    buscador.addEventListener("input", () => {
      const texto = normalizarTexto(buscador.value);
      const categorias = document.querySelectorAll(".categoria-bloque");
      let algunaCoincidencia = false;

      categorias.forEach((categoria) => {
        const productos = categoria.querySelectorAll(".producto-fila");
        const productosDiv = categoria.querySelector(".categoria-productos");
        const titulo = categoria.querySelector(".categoria-titulo");

        let hayCoincidencias = false;

        productos.forEach((producto) => {
          const nombre = producto.dataset.nombre;

          if (nombre.includes(texto)) {
            producto.style.display = "flex";
            hayCoincidencias = true;
          } else {
            producto.style.display = "none";
          }
        });

        if (texto === "") {
          categoria.style.display = "block";
          productosDiv.classList.add("categoria-cerrada");
          titulo.classList.remove("categoria-abierta");
          titulo.setAttribute("aria-expanded", "false");

          productos.forEach((producto) => {
            producto.style.display = "flex";
          });
        } else if (hayCoincidencias) {
          categoria.style.display = "block";
          productosDiv.classList.remove("categoria-cerrada");
          titulo.classList.add("categoria-abierta");
          titulo.setAttribute("aria-expanded", "true");
          algunaCoincidencia = true;
        } else {
          categoria.style.display = "none";
        }
      });

      let sinResultados = listaProductos.querySelector(".busqueda-vacia");

      if (texto && !algunaCoincidencia && categorias.length) {
        if (!sinResultados) {
          sinResultados = document.createElement("p");
          sinResultados.className = "busqueda-vacia";
          listaProductos.appendChild(sinResultados);
        }

        sinResultados.textContent = `No hay productos con "${buscador.value.trim()}" en este sector.`;
      } else {
        sinResultados?.remove();
      }

      // Lleva la lista hasta el primer resultado, justo debajo del buscador.
      listaProductos.classList.toggle("buscando", Boolean(texto));

      if (texto) {
        const primero = Array.from(categorias).find(
          (categoria) => categoria.style.display !== "none",
        );

        (primero || listaProductos).scrollIntoView({ block: "start" });
      }
    });
  }

  // "¿Hay en stock?": busca en todos los sectores. Trae el stock cada vez que se abre,
  // asi muestra los ultimos conteos guardados (tambien los de otros celulares).
  function configurarConsultaStock() {
    const dialogo = document.getElementById("dialogo-consulta");
    const btnAbrir = document.getElementById("btn-consulta-stock");
    const btnCerrar = document.getElementById("btn-cerrar-consulta");
    const input = document.getElementById("buscar-consulta");
    const resultados = document.getElementById("resultados-consulta");

    if (!dialogo || !btnAbrir) return;

    cerrarTecladoConEnter(input);

    let items = null;
    let pedido = 0;

    function mostrar() {
      if (!items) return;

      renderConsultaStock(resultados, {
        estado: "resultados",
        texto: input.value,
        ...buscarEnConsulta(items, input.value),
      });
    }

    async function cargar() {
      const estePedido = ++pedido;

      items = null;
      renderConsultaStock(resultados, { estado: "cargando" });

      try {
        const inventario = await getInventarioDetalle();

        guardarStockVisto(inventario);

        if (estePedido !== pedido) return;

        items = buildConsultaStock({
          categorias: appState.categorias,
          productos: buildCatalogoStockTotal(appState.categorias, appState.productos).productos,
          sectores: appState.sectores,
          inventario,
        });
        mostrar();
      } catch (error) {
        if (estePedido !== pedido) return;

        console.error(error);
        renderConsultaStock(resultados, { estado: "error" });
      }
    }

    btnAbrir.addEventListener("click", () => {
      // Si ya se estaba buscando algo en el conteo, arranca con ese texto.
      input.value = buscador.value.trim();
      dialogo.showModal();
      input.focus();
      cargar();
    });

    btnCerrar.addEventListener("click", () => dialogo.close());

    // Tocar afuera del panel lo cierra.
    dialogo.addEventListener("click", (event) => {
      if (event.target === dialogo) dialogo.close();
    });

    resultados.addEventListener("click", (event) => {
      if (event.target.closest('[data-accion="reintentar-consulta"]')) cargar();
    });

    input.addEventListener("input", mostrar);
  }

  function datosParaMercaderia() {
    const { categorias, productos } = buildCatalogoStockTotal(
      appState.categorias,
      appState.productos,
    );

    const idsSinSector = obtenerIdsSinSector(categorias);

    return {
      // "Pocos" o "Bien" no se suman: esos se actualizan al contar.
      productos: productos.filter(
        (producto) =>
          !esNivel(producto) &&
          categorias.some(({ id }) => String(id) === String(producto.categoria_id)),
      ),
      idsSinSector: new Set(
        productos
          .filter(({ categoria_id: id }) => idsSinSector.has(String(id)))
          .map(({ id }) => String(id)),
      ),
      idsBarriles: new Set(
        productos
          .filter(({ categoria_id: id }) => id === CATEGORIA_VIRTUAL_BARRILES.id)
          .map(({ id }) => String(id)),
      ),
      sectores: appState.sectores,
      sector: appState.sector,
      empleados: [...selectEmpleado.options].map(({ value }) => value).filter(Boolean),
      empleado: appState.empleado,
    };
  }

  // Un conteo anterior sin enviar pisaria lo que se sume ahora: tiene que salir primero.
  async function enviarPendientesDelSector(sectorId) {
    await procesarPendientes();

    return !leerPendientes().some((item) => String(item.sector_id) === String(sectorId));
  }

  function avisarMercaderiaSumada({ sector_id: sectorId, sector_nombre: sectorNombre, productos }) {
    const contando = appState.cambiosPendientes && String(sectorRenderizado) === String(sectorId);

    mostrarAviso(
      "ok",
      `Se sumó la mercadería a ${sectorNombre}: ${textoProductos(Object.keys(productos).length)}.` +
        (contando ? " Estás contando ese sector: contá también lo que llegó." : ""),
    );
    resetSnapshotGuardado();
    getInventarioDetalle().then(guardarStockVisto).catch(console.error);

    // Lo que habia antes cambio: que el aviso de "antes habia" lo tenga en cuenta.
    if (String(sectorRenderizado) === String(sectorId)) pedirStockAnterior(appState.sector);
  }

  // Mientras se escribe (buscador o cantidad) el pie fijo se oculta en el celu para que
  // el teclado no tape los productos. Vuelve al salir del campo.
  function configurarModoEscritura() {
    const esCampoDeTexto = (elemento) =>
      elemento?.matches?.("#buscar-producto, #lista-productos input");

    document.addEventListener("focusin", (event) => {
      if (esCampoDeTexto(event.target)) {
        document.body.classList.add("escribiendo");
      }
    });

    document.addEventListener("focusout", (event) => {
      if (esCampoDeTexto(event.target) && !esCampoDeTexto(event.relatedTarget)) {
        document.body.classList.remove("escribiendo");
      }
    });

    desenfocarAlCerrarTeclado(esCampoDeTexto);
  }

  function configurarAccesoSupervisor() {
    tituloApp.addEventListener("click", () => {
      contadorToques += 1;

      if (contadorToques < 5) return;

      contadorToques = 0;
      window.location.href = "supervisor.html";
    });
  }

  // Si fallan los empleados se usa la ultima lista guardada en el celular
  // (mas el empleado que ya estaba elegido), asi se puede contar igual.
  function empleadosDeRespaldo() {
    const empleados = leerEmpleadosCache();
    const guardado = leerEmpleadoGuardado();

    if (guardado && !empleados.some(({ nombre }) => nombre === guardado)) {
      empleados.push({ nombre: guardado });
    }

    return empleados;
  }

  // Al abrir la app, vuelve al sector que quedo con un conteo sin guardar.
  async function restaurarBorrador() {
    const borrador = leerUltimoBorrador();

    if (!borrador) return;

    const existeSector = (appState.sectores || []).some(
      (sector) => String(sector.id) === borrador.sector_id,
    );

    if (!existeSector) {
      borrarBorrador(borrador.sector_id);
      return;
    }

    const existeEmpleado = Array.from(selectEmpleado.options).some(
      (option) => option.value && option.value === borrador.empleado,
    );

    // Se retoma con el empleado que lo estaba contando.
    if (existeEmpleado && appState.empleado !== borrador.empleado) {
      appState.setEmpleado(borrador.empleado);
      selectEmpleado.value = borrador.empleado;
      guardarEmpleadoLocal();
    }

    appState.setSector(borrador.sector_id);
    reflejarSectorActual();

    // Sin empleado elegido, el borrador se aplica cuando lo elijan.
    if (!validarSeleccion()) return;

    await renderizarYCargar({ alAbrir: true });
  }

  async function bajarCatalogo() {
    const [sectores, productos, categorias] = await Promise.all([
      getSectores(),
      getProductos(),
      getCategorias(),
    ]);

    guardarCatalogoCache({ sectores, productos, categorias });

    // De fondo: el stock de todos los sectores, para comparar aunque despues no haya señal.
    getInventarioDetalle().then(guardarStockVisto).catch(console.error);

    return { sectores, productos, categorias };
  }

  // Volvio internet: reemplaza la copia. Lo que se esta contando en pantalla no se toca.
  function usarCatalogoNuevo(catalogo) {
    fechaCopia = null;
    appState.setCatalogo(catalogo);

    if (!sectorRenderizado) {
      renderSectores(selectSector, appState.sectores);
      reflejarSectorActual();
    }

    actualizarAvisoPendientes();
  }

  async function reintentarCatalogo() {
    if (!fechaCopia || bajandoCatalogo) return;

    bajandoCatalogo = true;

    try {
      usarCatalogoNuevo(await bajarCatalogo());
    } catch {
      // Sigue sin internet: queda la copia y se vuelve a probar.
    } finally {
      bajandoCatalogo = false;
    }
  }

  // El catalogo de Supabase o, si no llega, la copia de este celular.
  async function obtenerCatalogo() {
    const copia = leerCatalogoCache();
    const bajada = bajarCatalogo();

    if (!copia) return bajada;

    const nuevo = await Promise.race([
      bajada.catch((error) => {
        console.error(error);
        return null;
      }),
      esperar(ESPERA_CATALOGO_MS),
    ]);

    if (nuevo) return nuevo;

    fechaCopia = copia.fecha || new Date(0).toISOString();
    // Si era lentitud y termina llegando, se usa.
    bajada.then(usarCatalogoNuevo, () => {});

    return copia;
  }

  async function init() {
    let cargado = false;

    try {
      errorCarga = false;
      listaProductos.style.display = "none";
      renderEstadoConexion(estadoConexion, "cargando", "Cargando");

      const empleadosPromesa = getEmpleados().then(
        (lista) => {
          guardarEmpleadosCache(lista);
          return lista;
        },
        (error) => {
          console.error(error);
          return null;
        },
      );

      const catalogo = await obtenerCatalogo();
      // Si el catalogo salio de la copia, los empleados tampoco se esperan.
      const empleados = await (fechaCopia
        ? Promise.race([empleadosPromesa, esperar(0)])
        : empleadosPromesa);

      cargarEmpleados(empleados ?? empleadosDeRespaldo());
      cargarEmpleadoLocal();

      appState.setCatalogo(catalogo);

      renderSectores(selectSector, appState.sectores);
      validarSeleccion();

      if (!empleados && !fechaCopia) {
        mostrarAviso(
          "info",
          "No se pudo actualizar la lista de empleados: se muestra la ultima guardada.",
        );
      }

      cargado = true;
    } catch (error) {
      console.error(error);
      errorCarga = true;
      btnGuardar.disabled = true;
      listaProductos.style.display = "block";
      renderErrorCarga(listaProductos, "No se pudo cargar la app");
    }

    // Si ya hay un aviso temporal, el de pendientes aparece cuando ese se va.
    if (!avisoStock || avisoStock.hidden) {
      actualizarAvisoPendientes();
    }

    procesarPendientes();

    // Al final: puede quedar esperando una respuesta y no tiene que frenar lo anterior.
    if (cargado) await restaurarBorrador();
  }

  window.addEventListener("online", () => {
    actualizarEstadoConexion();
    procesarPendientes();
    reintentarCatalogo();
  });
  window.addEventListener("offline", actualizarEstadoConexion);
  setInterval(() => {
    procesarPendientes();
    reintentarCatalogo();
  }, 30000);

  btnGuardar.addEventListener("click", () => guardar());

  // El navegador muestra su propio aviso (el texto no se puede cambiar). No aparece si se
  // cierra Chrome desde las apps recientes: para eso esta el cartel al volver.
  window.addEventListener("beforeunload", (event) => {
    if (appState.cambiosPendientes) event.preventDefault();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      ocultaDesde = Date.now();
      return;
    }

    const ausencia = ocultaDesde === null ? 0 : Date.now() - ocultaDesde;

    ocultaDesde = null;

    if (ausencia >= AUSENCIA_PARA_PREGUNTAR_MS && appState.cambiosPendientes) {
      preguntarSinGuardar();
    }
  });

  comprobante.addEventListener("click", (event) => {
    if (event.target.closest('button[data-accion="whatsapp"]')) {
      btnWppStock.click();
    }

    if (event.target.closest('button[data-accion="corregir"]')) {
      corregirUltimo();
    }
  });

  listaProductos.addEventListener("click", (event) => {
    const resto = event.target.closest('[data-accion="resto-en-cero"]');

    if (resto) {
      ponerRestoEnCero(resto);
      return;
    }

    if (!event.target.closest("#btn-reintentar-carga")) return;

    listaProductos.innerHTML = '<div class="loader">Cargando productos…</div>';
    init();
  });

  btnCopiarStock.addEventListener("click", async () => {
    if (!(await listoParaCompartir())) return;

    try {
      await compartirStock(false);
    } catch (error) {
      console.error(error);
      renderAvisoGuardar(avisoGuardar, {
        tipo: "error",
        texto: textoErrorCompartir(error, "copiar"),
      });
    }
  });

  btnWppStock.addEventListener("click", async () => {
    if (!debounceWhatsapp()) {
      return;
    }

    if (!(await listoParaCompartir())) return;

    try {
      const { categorias, productos } = buildCatalogoStockTotal(
        appState.categorias,
        appState.productos,
      );
      const data = await buildStockData(productos, categorias);

      try {
        await guardarSnapshotSiCorresponde(data);
      } catch (error) {
        console.error(error);
      }

      const texto = formatWhatsappText(data, productos);
      const url =
        "https://api.whatsapp.com/send?text=" + encodeURIComponent(texto);

      window.open(url, "_blank");
    } catch (error) {
      console.error(error);
      renderAvisoGuardar(avisoGuardar, {
        tipo: "error",
        texto: textoErrorCompartir(error, "WhatsApp"),
      });
    }
  });

  selectEmpleado.addEventListener("change", manejarCambioEmpleado);
  selectSector.addEventListener("change", manejarCambioSector);
  btnCambiarSeleccion?.addEventListener("click", () => {
    abrirSeleccion(btnCambiarSeleccion.getAttribute("aria-expanded") !== "true");
  });

  configurarBuscador();
  configurarConsultaStock();
  configurarMercaderia({
    dialogoPregunta,
    obtenerDatos: datosParaMercaderia,
    antesDeSumar: enviarPendientesDelSector,
    alSumar: avisarMercaderiaSumada,
  });
  configurarModoEscritura();
  configurarAccesoSupervisor();

  init();

  // Para actualizar la app: true si recargar no pierde ni corta nada.
  function estaLibre() {
    if (appState.cambiosPendientes || guardando || enviandoPendientes) return false;
    if (document.querySelector("dialog[open]")) return false;

    // Con un sector abierto o el comprobante a la vista, recien cuando dejan de mirar la app.
    return ocultaDesde !== null
      ? Date.now() - ocultaDesde >= AUSENCIA_PARA_PREGUNTAR_MS
      : !sectorRenderizado && comprobante.hidden;
  }

  return { estaLibre };
}
