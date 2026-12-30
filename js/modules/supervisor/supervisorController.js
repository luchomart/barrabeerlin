import {
  getProductos,
  getCategorias,
  getSectores,
} from "../../services/catalogoService.js";

import {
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
  renderSupervisorAuthPanel,
  renderSupervisorCambios,
  renderSupervisorConteos,
  renderSupervisorError,
  renderSupervisorEstadoSectores,
  renderSupervisorLoader,
} from "../../ui/renderer.js";

import { initAdminPanel } from "./adminController.js";

const TITULOS_ADMIN = {
  productos: "Productos",
  reglas: "Reglas de conteo",
  equipo: "Equipo y categorías",
};

const SUPERVISOR_EMAIL_STORAGE_KEY = "stock-barra:supervisor-email";

function obtenerInicioDeHoy() {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return hoy.toISOString();
}

function obtenerUltimoConteoPorSector(conteos = []) {
  const conteosPorSector = {};

  conteos.forEach((conteo) => {
    if (!conteosPorSector[conteo.sector_id]) {
      conteosPorSector[conteo.sector_id] = conteo;
    }
  });

  return Object.values(conteosPorSector);
}

function obtenerSectoresContados(conteos = []) {
  return new Set(conteos.map((conteo) => conteo.sector_id));
}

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
  const listaConteos = document.getElementById("lista-conteos");
  const estadoSectores = document.getElementById("estado-sectores");
  const listaCambiosStock = document.getElementById("lista-cambios-stock");
  const btnRecargar = document.getElementById("btn-recargar");
  const btnVolver = document.getElementById("btn-volver");
  const btnWhatsapp = document.getElementById("btn-whatsapp");
  const contenedor = document.querySelector(".container-encargados");
  const contenidoEncargados = document.querySelector(".encargados-contenido");
  const pestanas = document.getElementById("pestanas-encargados");
  const vistaResumen = document.getElementById("vista-resumen");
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
  let cambiosCargados = false;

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

    if (pestana === "resumen") {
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
      if (!supervisorHabilitado || pestanaActual !== "resumen") return;

      actualizarSupervisor();
    }, 30000);
  }

  async function cargarResumen() {
    if (!resumenCargado) {
      renderSupervisorLoader(listaConteos, "Cargando últimos conteos…");
      renderSupervisorLoader(estadoSectores, "Cargando estado de sectores…");
    }

    try {
      const [conteos, sectores] = await Promise.all([
        getSupervisorConteosDesde(obtenerInicioDeHoy()),
        getSectores(),
      ]);

      renderSupervisorConteos(
        listaConteos,
        obtenerUltimoConteoPorSector(Array.isArray(conteos) ? conteos : []),
      );
      renderSupervisorEstadoSectores(
        estadoSectores,
        Array.isArray(sectores) ? sectores : [],
        obtenerSectoresContados(Array.isArray(conteos) ? conteos : []),
      );
      resumenCargado = true;
    } catch (error) {
      console.error(error);
      renderSupervisorError(listaConteos, "Error cargando conteos");
      renderSupervisorError(estadoSectores, "Error cargando sectores");
    }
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

    await Promise.all([cargarResumen(), cargarCambiosStock()]);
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
    cambiosCargados = false;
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

    if (pestana === "resumen") actualizarSupervisor();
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
