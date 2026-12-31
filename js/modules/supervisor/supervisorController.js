import {
  getProductos,
  getCategorias,
  getSectores,
} from "../../services/catalogoService.js";

import {
  getIngresosDesde,
  getInventarioDetalle,
  getSupervisorConteosDesde,
  getSupervisorDiferenciasStock,
  getSupervisorInventarioConSectores,
} from "../../services/inventarioService.js";

import {
  getSupervisorUser,
  onSupervisorAuthChange,
  signInSupervisor,
  signOutSupervisor,
} from "../../services/authService.js";

import {
  buildStockChangesReport,
  buildStockData,
  formatWhatsappText,
} from "../stock/stockFormatter.js";
import { buildCatalogoStockTotal } from "../stock/stockCatalog.js";

import {
  cerrarTecladoConEnter,
  renderStockEncargados,
  renderSupervisorAuthPanel,
  renderSupervisorCambios,
  renderSupervisorError,
  renderSupervisorEstadoSectores,
  renderSupervisorIngresos,
  renderSupervisorLoader,
} from "../../ui/renderer.js";

import { renderPlanillas } from "../../ui/planillaRenderer.js";
import { initAdminPanel } from "./adminController.js";
import { buildOpcionesPlanilla, buildPlanilla } from "./planilla.js";
import {
  buildEstadoSectores,
  buildIngresos,
  buildStockEncargados,
  inicioJornada,
} from "./supervisorStock.js";

const TITULOS_ADMIN = {
  productos: "Productos",
  reglas: "Reglas de conteo",
  equipo: "Equipo y categorías",
};

const SUPERVISOR_EMAIL_STORAGE_KEY = "stock-barra:supervisor-email";

// Alcanza para traer el ultimo conteo de cada sector, por viejo que sea.
const DESDE_SIEMPRE = new Date(0).toISOString();
const DIAS_INGRESOS = 7;

function leerEmailSupervisorGuardado() {
  return localStorage.getItem(SUPERVISOR_EMAIL_STORAGE_KEY) || "";
}

function guardarEmailSupervisor(email) {
  const value = String(email || "").trim();

  if (!value) {
    localStorage.removeItem(SUPERVISOR_EMAIL_STORAGE_KEY);
    return;
  }

  localStorage.setItem(SUPERVISOR_EMAIL_STORAGE_KEY, value);
}

function obtenerMensajeAuth(error) {
  const mensaje = String(error?.message || "").toLowerCase();

  if (!mensaje) {
    return "No se pudo iniciar sesión de supervisor.";
  }

  if (
    mensaje.includes("invalid login credentials") ||
    mensaje.includes("invalid_credentials")
  ) {
    return "Email o contraseña incorrectos.";
  }

  if (mensaje.includes("email not confirmed")) {
    return "La cuenta de supervisor todavía no confirmó su email.";
  }

  if (mensaje.includes("network")) {
    return "No se pudo conectar con el servicio de autenticación.";
  }

  return "No se pudo iniciar sesión de supervisor.";
}

export function initSupervisorApp() {
  const authShellExistente = document.getElementById("supervisor-auth-shell");
  const accionesSupervisor = document.querySelector(".acciones-supervisor");
  const listaIngresos = document.getElementById("lista-ingresos");
  const estadoSectores = document.getElementById("estado-sectores");
  const listaCambiosStock = document.getElementById("lista-cambios-stock");
  const btnRecargar = document.getElementById("btn-recargar");
  const btnVolver = document.getElementById("btn-volver");
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  const contenedor = document.querySelector(".container-encargados");
  const contenidoEncargados = document.querySelector(".encargados-contenido");
  const pestanas = document.getElementById("pestanas-encargados");
  const vistaResumen = document.getElementById("vista-resumen");
  const vistaStock = document.getElementById("vista-stock");
  const listaStock = document.getElementById("lista-stock");
  const buscarStock = document.getElementById("buscar-stock");
  const filtroSector = document.getElementById("filtro-sector");
  const vistaPlanillas = document.getElementById("vista-planillas");
  const planillaSector = document.getElementById("planilla-sector");
  const planillasResumen = document.getElementById("planillas-resumen");
  const btnImprimirPlanillas = document.getElementById("btn-imprimir-planillas");
  const planillasImpresion = document.getElementById("planillas-impresion");
  const adminTitulo = document.getElementById("admin-titulo");
  const adminPanel = initAdminPanel({
    section: document.getElementById("seccion-admin"),
    contenido: document.getElementById("admin-contenido"),
  });

  const authShell =
    authShellExistente ||
    (() => {
      const section = document.createElement("section");
      section.id = "supervisor-auth-shell";
      section.className = "supervisor-auth-shell";
      accionesSupervisor?.before(section);
      return section;
    })();

  let autoRefreshId = null;
  let authListenerCleanup = null;
  let authLoading = false;
  let supervisorHabilitado = false;
  let emailSupervisor = leerEmailSupervisorGuardado();
  let pestanaActual = "resumen";
  // Al refrescar no se tapa lo que ya se ve con "Cargando…".
  let resumenCargado = false;
  let ingresosCargados = false;
  let cambiosCargados = false;
  let datosStock = null;
  let datosPlanillas = null;
  const categoriasAbiertas = new Set();

  function mostrarPestana(pestana) {
    pestanaActual = pestana;
    contenedor.dataset.vista = pestana;

    pestanas.querySelectorAll("[data-pestana]").forEach((boton) => {
      if (boton.dataset.pestana === pestana) {
        boton.setAttribute("aria-current", "page");
      } else {
        boton.removeAttribute("aria-current");
      }
    });

    vistaResumen.hidden = pestana !== "resumen";
    vistaStock.hidden = pestana !== "stock";
    vistaPlanillas.hidden = pestana !== "planillas";
    limpiarImpresion();

    if (!TITULOS_ADMIN[pestana]) {
      adminPanel.ocultar();
      return;
    }

    adminTitulo.textContent = TITULOS_ADMIN[pestana];
    adminPanel.mostrar(pestana);
  }

  function actualizarVisibilidadSupervisor(visible) {
    supervisorHabilitado = visible;

    contenedor.classList.toggle("con-sesion", visible);
    pestanas.hidden = !visible;

    if (visible) {
      mostrarPestana(pestanaActual);
    } else {
      vistaResumen.hidden = true;
      vistaStock.hidden = true;
      vistaPlanillas.hidden = true;
      limpiarImpresion();
      adminPanel.ocultar();
    }

    [btnRecargar, btnWhatsapp].forEach((button) => {
      if (!button) return;

      button.hidden = !visible;
      button.disabled = !visible;
    });

    accionesSupervisor?.classList.toggle("acciones-supervisor-bloqueado", !visible);
  }

  function renderAuthLogin(message = "") {
    renderSupervisorAuthPanel(authShell, {
      mode: "login",
      email: emailSupervisor,
      message,
      loading: authLoading,
    });
  }

  function renderAuthActiva(user) {
    renderSupervisorAuthPanel(authShell, {
      mode: "session",
      userEmail: user?.email || "",
    });
  }

  function renderAuthError(message) {
    renderSupervisorAuthPanel(authShell, {
      mode: "error",
      message,
    });
  }

  function detenerAutoRefresh() {
    if (!autoRefreshId) return;

    clearInterval(autoRefreshId);
    autoRefreshId = null;
  }

  function iniciarAutoRefresh() {
    detenerAutoRefresh();
    autoRefreshId = window.setInterval(() => {
      if (!supervisorHabilitado) return;

      actualizarSupervisor();
    }, 30000);
  }

  async function cargarEstadoSectores() {
    if (!resumenCargado) {
      renderSupervisorLoader(estadoSectores, "Cargando estado de sectores…");
    }

    try {
      const [conteos, sectores] = await Promise.all([
        getSupervisorConteosDesde(DESDE_SIEMPRE),
        getSectores(),
      ]);
      const desde = inicioJornada();

      renderSupervisorEstadoSectores(
        estadoSectores,
        buildEstadoSectores({ sectores, conteos, desde }),
        desde,
      );
      resumenCargado = true;
    } catch (error) {
      console.error(error);
      renderSupervisorError(estadoSectores, "Error cargando sectores");
    }
  }

  async function cargarIngresos() {
    if (!ingresosCargados) {
      renderSupervisorLoader(listaIngresos, "Cargando mercadería…");
    }

    try {
      const desde = new Date();
      desde.setDate(desde.getDate() - DIAS_INGRESOS);

      const [ingresos, productos, sectores] = await Promise.all([
        getIngresosDesde(desde.toISOString()),
        getProductos(),
        getSectores(),
      ]);

      renderSupervisorIngresos(listaIngresos, buildIngresos({ ingresos, productos, sectores }));
      ingresosCargados = true;
    } catch (error) {
      console.error(error);
      renderSupervisorError(listaIngresos, "Error cargando mercadería");
    }
  }

  function dibujarStock() {
    if (!datosStock) return;

    const texto = buscarStock.value.trim();
    const sector = filtroSector.value;

    renderStockEncargados(
      listaStock,
      buildStockEncargados(datosStock, { texto, sectorId: sector }),
      { buscando: Boolean(texto), sector, abiertas: categoriasAbiertas },
    );
  }

  async function cargarStock() {
    if (!datosStock) {
      renderSupervisorLoader(listaStock, "Cargando stock…");
    }

    try {
      const [categorias, productos, sectores, inventario] = await Promise.all([
        getCategorias(),
        getProductos(),
        getSectores(),
        getInventarioDetalle(),
      ]);

      // La lista de sectores se arma una sola vez: si no, el refresco cerraria el desplegable.
      if (filtroSector.options.length === 1) {
        sectores.forEach(({ id, nombre }) => filtroSector.add(new Option(nombre, id)));
      }

      datosStock = { categorias, productos, sectores, inventario };
      dibujarStock();
    } catch (error) {
      console.error(error);
      datosStock = null;
      renderSupervisorError(
        listaStock,
        "Error cargando stock",
        "Revisá la conexión. Se vuelve a intentar solo en unos segundos.",
      );
    }
  }

  function armarPlanillas() {
    const { categorias, productos, opciones } = datosPlanillas;
    const opcion = opciones.find(({ id }) => id === planillaSector.value);

    return opcion ? buildPlanilla({ sectores: opcion.sectores, categorias, productos }) : [];
  }

  function mostrarResumenPlanillas() {
    if (!datosPlanillas) return;

    const cantidad = armarPlanillas().length;

    btnImprimirPlanillas.disabled = cantidad === 0;
    planillasResumen.textContent = cantidad
      ? `${cantidad === 1 ? "Sale 1 carilla" : `Salen ${cantidad} carillas`}. Elegí papel A4 (el celu suele poner Carta)${cantidad > 1 ? ", doble faz" : ""}, al 100%, sin "ajustar a la página".`
      : "No hay productos para imprimir.";
  }

  async function cargarPlanillas() {
    try {
      const [categorias, productos, sectores] = await Promise.all([
        getCategorias(),
        getProductos(),
        getSectores(),
      ]);

      const opciones = buildOpcionesPlanilla(sectores);

      if (!planillaSector.options.length) {
        opciones.forEach(({ id, nombre }) => planillaSector.add(new Option(nombre, id)));
      }

      datosPlanillas = { categorias, productos, opciones };
      mostrarResumenPlanillas();
    } catch (error) {
      console.error(error);
      datosPlanillas = null;
      btnImprimirPlanillas.disabled = true;
      planillasResumen.textContent =
        "No se pudieron cargar los productos. Se vuelve a intentar solo en unos segundos.";
    }
  }

  // Las hojas quedan armadas despues de imprimir: en Android print() no espera a que termine.
  function imprimirPlanillas() {
    if (!datosPlanillas) return;

    renderPlanillas(planillasImpresion, armarPlanillas());
    document.body.classList.add("con-planillas");
    window.print();
  }

  function limpiarImpresion() {
    document.body.classList.remove("con-planillas");
    planillasImpresion.innerHTML = "";
  }

  async function cargarCambiosStock() {
    if (!cambiosCargados) {
      renderSupervisorLoader(listaCambiosStock, "Calculando cambios de stock…");
    }

    try {
      const [diferencias, productos] = await Promise.all([
        getSupervisorDiferenciasStock(),
        getProductos(),
      ]);

      const cambios = buildStockChangesReport(diferencias, productos);

      renderSupervisorCambios(listaCambiosStock, cambios);
      cambiosCargados = true;
    } catch (error) {
      console.error(error);
      renderSupervisorError(listaCambiosStock, "Error cargando cambios");
    }
  }

  async function actualizarSupervisor() {
    if (!supervisorHabilitado) {
      return;
    }

    // Productos, Reglas y Equipo los carga adminPanel.
    if (pestanaActual === "resumen") {
      await Promise.all([cargarEstadoSectores(), cargarIngresos(), cargarCambiosStock()]);
    } else if (pestanaActual === "stock") {
      await cargarStock();
    } else if (pestanaActual === "planillas") {
      await cargarPlanillas();
    }
  }

  async function detectarErrores() {
    if (!supervisorHabilitado) {
      return;
    }

    try {
      const data = await getSupervisorInventarioConSectores();
      const productos = {};

      (Array.isArray(data) ? data : []).forEach((item) => {
        if (!productos[item.producto_id]) {
          productos[item.producto_id] = [];
        }

        productos[item.producto_id].push(item);
      });

      Object.values(productos).forEach((lista) => {
        if (lista.length < 2) return;

        const cantidades = lista.map((item) => item.cantidad);
        const promedio =
          cantidades.reduce((acumulado, valor) => acumulado + valor, 0) /
          cantidades.length;

        lista.forEach((item) => {
          if (item.cantidad > promedio * 3) {
            console.warn(
              "Posible error en",
              item.sectores?.nombre,
              "cantidad:",
              item.cantidad,
            );
          }
        });
      });
    } catch (error) {
      console.error(error);
    }
  }

  async function enviarStockWhatsapp() {
    if (!supervisorHabilitado) {
      return;
    }

    try {
      const [productos, categorias] = await Promise.all([
        getProductos(),
        getCategorias(),
      ]);

      const catalogo = buildCatalogoStockTotal(categorias, productos);
      const data = await buildStockData(catalogo.productos, catalogo.categorias);
      const texto = formatWhatsappText(data, catalogo.productos);
      // api.whatsapp.com y no wa.me: la redireccion de wa.me rompe los emojis (salen como "?").
      const url = "https://api.whatsapp.com/send?text=" + encodeURIComponent(texto);

      window.open(url, "_blank");
    } catch (error) {
      console.error(error);
      alert("Error generando el stock");
    }
  }

  function salirDelPanel() {
    pestanaActual = "resumen";
    resumenCargado = false;
    ingresosCargados = false;
    cambiosCargados = false;
    datosStock = null;
    listaStock.innerHTML = "";
    actualizarVisibilidadSupervisor(false);
  }

  async function resolverAccesoSupervisor({ mostrarLoader = true } = {}) {
    detenerAutoRefresh();

    // Con el panel abierto (ej. al volver a la ventana) se verifica sin taparlo.
    if (mostrarLoader || !supervisorHabilitado) {
      actualizarVisibilidadSupervisor(false);
    }

    if (mostrarLoader) {
      renderSupervisorAuthPanel(authShell, {
        mode: "loading",
        message: "Verificando sesión de supervisor…",
      });
    }

    try {
      const user = await getSupervisorUser();

      authLoading = false;

      if (!user) {
        salirDelPanel();
        renderAuthLogin();
        return;
      }

      if (user.email) {
        emailSupervisor = user.email;
        guardarEmailSupervisor(user.email);
      }

      renderAuthActiva(user);
      actualizarVisibilidadSupervisor(true);
      iniciarAutoRefresh();

      await actualizarSupervisor();
      await detectarErrores();
    } catch (error) {
      console.error(error);
      authLoading = false;
      actualizarVisibilidadSupervisor(false);
      renderAuthError("No se pudo verificar la sesión del supervisor.");
    }
  }

  authShell.addEventListener("submit", async (event) => {
    if (event.target.id !== "supervisor-login-form") {
      return;
    }

    event.preventDefault();

    if (authLoading) {
      return;
    }

    const formData = new FormData(event.target);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    emailSupervisor = email;
    guardarEmailSupervisor(email);
    authLoading = true;
    renderAuthLogin();

    try {
      await signInSupervisor({ email, password });
      await resolverAccesoSupervisor({ mostrarLoader: false });
    } catch (error) {
      console.error(error);
      authLoading = false;
      renderAuthLogin(obtenerMensajeAuth(error));
    }
  });

  authShell.addEventListener("click", async (event) => {
    const logoutButton = event.target.closest("#btn-cerrar-sesion-supervisor");
    const retryButton = event.target.closest("#btn-reintentar-auth");

    if (retryButton) {
      await resolverAccesoSupervisor();
      return;
    }

    if (!logoutButton || authLoading) {
      return;
    }

    authLoading = true;
    renderSupervisorAuthPanel(authShell, {
      mode: "loading",
      message: "Cerrando sesión de supervisor…",
    });

    try {
      await signOutSupervisor();
      authLoading = false;
      salirDelPanel();
      renderAuthLogin();
    } catch (error) {
      console.error(error);
      authLoading = false;
      renderAuthError("No se pudo cerrar la sesión del supervisor.");
    }
  });

  btnVolver.addEventListener("click", () => {
    window.location.href = "index.html";
  });

  pestanas.addEventListener("click", (event) => {
    const pestana = event.target.closest("[data-pestana]")?.dataset.pestana;

    if (!pestana || pestana === pestanaActual) return;

    mostrarPestana(pestana);

    // Si estaba scrolleado, la seccion nueva arranca desde arriba.
    if (contenidoEncargados.getBoundingClientRect().top < 0) {
      contenidoEncargados.scrollIntoView({ block: "start" });
    }

    actualizarSupervisor();
  });

  buscarStock.addEventListener("input", () => {
    dibujarStock();

    // En el celu el teclado tapa media pantalla: sube el buscador para que se vean los resultados.
    if (globalThis.matchMedia?.("(pointer: coarse)").matches) {
      buscarStock.closest(".admin-bloque").classList.toggle("buscando", Boolean(buscarStock.value));
      buscarStock.closest(".buscador-wrapper").scrollIntoView({ block: "start" });
    }
  });
  cerrarTecladoConEnter(buscarStock);
  filtroSector.addEventListener("change", dibujarStock);
  planillaSector.addEventListener("change", mostrarResumenPlanillas);
  btnImprimirPlanillas.addEventListener("click", imprimirPlanillas);

  // Que categorias dejo abiertas. Buscando estan todas desplegadas: eso no cuenta.
  // El click llega antes de que cambie `open`: queda abierta si todavia esta cerrada.
  listaStock.addEventListener("click", (event) => {
    const categoria = event.target.closest("summary")?.parentElement;

    if (!categoria || buscarStock.value.trim()) return;

    if (categoria.open) {
      categoriasAbiertas.delete(categoria.dataset.categoria);
    } else {
      categoriasAbiertas.add(categoria.dataset.categoria);
    }
  });

  btnRecargar.addEventListener("click", async () => {
    btnRecargar.disabled = true;
    btnRecargar.textContent = "Actualizando…";

    try {
      await Promise.all([actualizarSupervisor(), adminPanel.recargar()]);
    } finally {
      btnRecargar.disabled = !supervisorHabilitado;
      btnRecargar.textContent = "Actualizar";
    }
  });
  btnWhatsapp.addEventListener("click", enviarStockWhatsapp);

  authListenerCleanup = onSupervisorAuthChange((event) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "TOKEN_REFRESHED") {
      return;
    }

    window.setTimeout(() => {
      resolverAccesoSupervisor({ mostrarLoader: false });
    }, 0);
  });

  window.addEventListener("beforeunload", () => {
    detenerAutoRefresh();
    authListenerCleanup?.();
  });

  resolverAccesoSupervisor();
}
