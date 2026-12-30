// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  desenfocarAlCerrarTeclado,
  leerCantidadInput,
  actualizarAvanceCategoria,
  preguntar,
  renderAvisoGuardar,
  renderComprobante,
  renderConsultaStock,
  renderErrorCarga,
  renderEstadoConexion,
  renderAppVersionBadge,
  renderSupervisorAuthPanel,
  renderProductos,
  renderSupervisorCambios,
  renderSupervisorError,
  renderSupervisorEstadoSectores,
  renderSupervisorIngresos,
  renderStockEncargados,
  renderSupervisorLoader,
  renderSectores,
  validarInputCantidad,
} from "../../js/ui/renderer.js";

describe("renderer", () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="container">
        <div id="lista-productos"></div>
        <div id="lista-cambios-stock"></div>
        <footer></footer>
      </div>
    `;
  });

  it("renderiza productos usando categorias virtuales y handlers de input", () => {
    const onInput = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [
        { id: "barriles", nombre: "Barriles (sin pinchar)" },
        { id: 2, nombre: "Gaseosas" },
      ],
      [
        { id: 1, nombre: "IPA", categoria_id: "barriles" },
        { id: 2, nombre: "Coca Cola", categoria_id: 2 },
      ],
      onInput,
    );

    const categorias = lista.querySelectorAll(".categoria-bloque");
    expect(categorias).toHaveLength(2);
    expect(lista.textContent).toContain("Barriles (sin pinchar)");
    expect(lista.textContent).toContain("IPA");

    const input = lista.querySelector('input[data-id="1"]');
    input.value = "5";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    expect(onInput).toHaveBeenCalledWith(input);
  });

  it("maneja apertura de categoria, teclado + / - y blur vacio", async () => {
    const onInput = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Cervezas" }],
      [{ id: 1, nombre: "IPA", categoria_id: 1 }],
      onInput,
    );

    const titulo = lista.querySelector(".categoria-titulo");
    const productosDiv = lista.querySelector(".categoria-productos");
    const input = lista.querySelector('input[data-id="1"]');

    expect(productosDiv.classList.contains("categoria-cerrada")).toBe(true);

    titulo.click();

    expect(productosDiv.classList.contains("categoria-cerrada")).toBe(false);
    expect(titulo.classList.contains("categoria-abierta")).toBe(true);

    input.value = "1";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
    expect(input.value).toBe("2");

    input.dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true }));
    expect(input.value).toBe("1");

    input.dispatchEvent(new FocusEvent("focus", { bubbles: true }));
    input.value = "";
    input.dispatchEvent(new FocusEvent("blur", { bubbles: true }));

    // Vacio queda vacio: es "no hay", no vuelve al numero anterior.
    expect(input.value).toBe("");
    expect(onInput).toHaveBeenCalledTimes(2);

  });

  it("Listo (Enter) cierra el teclado solo en pantallas tactiles y no toca el valor", () => {
    const onInput = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Cervezas" }],
      [{ id: 1, nombre: "IPA", categoria_id: 1 }],
      onInput,
    );

    const input = lista.querySelector('input[data-id="1"]');
    const apretarEnter = () => {
      const evento = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      input.dispatchEvent(evento);
      return evento;
    };

    expect(input.getAttribute("enterkeyhint")).toBe("done");
    // type="number" haria que Chrome de Android ignore "done" y muestre "Siguiente".
    expect(input.type).toBe("text");
    expect(input.inputMode).toBe("numeric");
    input.value = "4";

    // Con teclado fisico (o sin matchMedia) Enter no saca el foco.
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    input.focus();
    expect(apretarEnter().defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(input);

    // En el celu (pantalla tactil) Enter saca el foco y cierra el teclado.
    vi.stubGlobal("matchMedia", (query) => ({ matches: query === "(pointer: coarse)" }));
    expect(apretarEnter().defaultPrevented).toBe(true);
    expect(document.activeElement).not.toBe(input);
    expect(input.value).toBe("4");
    expect(onInput).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("cerrar el teclado del celu con la flecha saca el foco del campo", () => {
    const viewport = new EventTarget();
    viewport.height = 800;
    viewport.scale = 1;
    vi.stubGlobal("visualViewport", viewport);
    vi.stubGlobal("matchMedia", (query) => ({ matches: query === "(pointer: coarse)" }));

    const input = document.createElement("input");
    document.body.appendChild(input);
    desenfocarAlCerrarTeclado((elemento) => elemento === input);

    const cambiar = (height, scale = 1) => {
      viewport.height = height;
      viewport.scale = scale;
      viewport.dispatchEvent(new Event("resize"));
    };

    input.focus();
    cambiar(450); // se abre el teclado: sigue enfocado
    expect(document.activeElement).toBe(input);

    cambiar(800); // se cierra el teclado: suelta el foco
    expect(document.activeElement).not.toBe(input);

    // Un zoom que agranda el area visible no cuenta como cerrar el teclado.
    input.focus();
    cambiar(400, 2);
    cambiar(800, 1);
    expect(document.activeElement).toBe(input);

    input.remove();
    vi.unstubAllGlobals();
  });

  it("los productos con decimales aceptan coma y suman de a uno", () => {
    const onInput = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Destilados" }],
      [
        { id: 1, nombre: "Fernet", categoria_id: 1, permite_decimales: true },
        { id: 2, nombre: "Gin", categoria_id: 1 },
      ],
      onInput,
    );

    const fernet = lista.querySelector('input[data-id="1"]');
    const gin = lista.querySelector('input[data-id="2"]');

    expect(fernet.type).toBe("text");
    expect(fernet.inputMode).toBe("decimal");
    expect(fernet.dataset.decimales).toBe("1");
    expect(gin.type).toBe("text");
    expect(gin.inputMode).toBe("numeric");
    expect(gin.dataset.decimales).toBeUndefined();

    fernet.value = "1,5";
    fernet.closest(".producto-fila").querySelector('[data-paso="1"]').click();
    expect(fernet.value).toBe("2,5");

    fernet.dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true }));
    expect(fernet.value).toBe("1,5");

    fernet.value = "0.5";
    fernet.closest(".producto-fila").querySelector('[data-paso="-1"]').click();
    expect(fernet.value).toBe("0");

  });

  it("renderiza options de sectores con placeholder inicial", () => {
    const select = document.createElement("select");

    renderSectores(select, [
      { id: "1", nombre: "Camara" },
      { id: "2", nombre: "Estantes Barra" },
    ]);

    const options = select.querySelectorAll("option");

    expect(options).toHaveLength(3);
    expect(options[0].textContent).toBe("Elegí…");
    expect(options[1].value).toBe("1");
    expect(options[2].textContent).toBe("Estantes Barra");
  });

  it("las cantidades arrancan vacias: se cuenta desde 0", () => {
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Cervezas" }],
      [{ id: 1, nombre: "IPA", categoria_id: 1 }],
      vi.fn(),
    );

    expect(lista.querySelector("input").value).toBe("");
  });

  it("preguntar muestra la lista escapada y devuelve la accion elegida o null", async () => {
    const dialogo = document.createElement("dialog");
    // jsdom no implementa showModal/close.
    dialogo.showModal = vi.fn();
    dialogo.close = () => dialogo.dispatchEvent(new Event("close"));

    const opciones = {
      titulo: "Quedan en 0 y antes había",
      lista: ["<b>Gin</b> (3)"],
      acciones: [
        { accion: "revisar", texto: "Revisar" },
        { accion: "guardar-igual", texto: "Guardar igual", principal: true },
      ],
    };

    const respuesta = preguntar(dialogo, opciones);
    expect(dialogo.showModal).toHaveBeenCalled();
    expect(dialogo.querySelector("li").textContent).toBe("<b>Gin</b> (3)");
    dialogo.querySelector('[data-accion="guardar-igual"]').click();
    expect(await respuesta).toBe("guardar-igual");

    const cerrado = preguntar(dialogo, opciones);
    dialogo.close();
    expect(await cerrado).toBeNull();
  });

  it("renderiza loader y error del supervisor", () => {
    const container = document.getElementById("lista-cambios-stock");

    renderSupervisorLoader(container, "Cargando...");
    expect(container.textContent).toContain("Cargando...");

    renderSupervisorError(container, "Error cargando");
    expect(container.textContent).toContain("Error cargando");
    expect(container.textContent).toContain("Reintentá con Actualizar");
  });

  it("renderiza estados de autenticacion del supervisor", () => {
    const container = document.getElementById("lista-cambios-stock");

    renderSupervisorAuthPanel(container, {
      mode: "loading",
      message: "Verificando sesion...",
    });
    expect(container.textContent).toContain("Verificando sesion...");

    renderSupervisorAuthPanel(container, {
      mode: "login",
      email: "supervisor@beerlin.online",
      message: "Email o contrasena incorrectos.",
      loading: false,
    });
    expect(container.textContent).toContain("Ingresar al panel");
    expect(container.querySelector("#supervisor-login-email").value).toBe(
      "supervisor@beerlin.online",
    );
    expect(container.textContent).toContain("Email o contrasena incorrectos.");

    renderSupervisorAuthPanel(container, {
      mode: "session",
      userEmail: "supervisor@beerlin.online",
    });
    expect(container.textContent).toContain("Sesión de supervisor");
    expect(container.textContent).toContain("supervisor@beerlin.online");

    renderSupervisorAuthPanel(container, {
      mode: "error",
      message: "No se pudo verificar la sesion.",
    });
    expect(container.textContent).toContain("No se pudo verificar la sesion.");
    expect(container.querySelector("#btn-reintentar-auth")).toBeTruthy();
  });

  it("escapa contenido sensible en el panel de autenticacion", () => {
    const container = document.getElementById("lista-cambios-stock");

    renderSupervisorAuthPanel(container, {
      mode: "login",
      email: `sup"&'<@beerlin.online`,
      message: `<script>alert("x")</script>`,
      loading: false,
    });

    const emailInput = container.querySelector("#supervisor-login-email");
    expect(emailInput.value).toBe(`sup"&'<@beerlin.online`);
    expect(container.innerHTML).not.toContain("<script>alert");
  });

  it("escapa nombres de empleados, sectores, categorias y productos", () => {
    const ataque = '<img src=x onerror="window.__xss=1">';
    const container = document.getElementById("lista-cambios-stock");
    const lista = document.getElementById("lista-productos");

    const fecha = new Date();
    const producto = {
      nombre: ataque,
      total: 1,
      ultimoConteo: fecha,
      sectores: [{ sector: ataque, cantidad: 1 }],
    };

    renderSupervisorIngresos(container, [
      { sector: ataque, empleado: ataque, fecha, productos: [{ nombre: ataque, cantidad: 1 }] },
    ]);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("h3").textContent).toBe(ataque);

    renderSupervisorEstadoSectores(
      container,
      [{ id: 1, nombre: ataque, contado: true, empleado: ataque, fecha }],
      fecha,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("strong").textContent).toBe(ataque);

    renderStockEncargados(container, [{ id: "1", nombre: ataque, productos: [producto] }]);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".consulta-nombre").textContent).toBe(ataque);

    renderProductos(
      lista,
      [{ id: 2, nombre: ataque }],
      [{ id: 1, nombre: "Gin <Bombay>", categoria_id: 2 }],
      vi.fn(),
    );
    expect(lista.querySelector("img")).toBeNull();
    expect(lista.querySelector(".producto-nombre").textContent).toBe("Gin <Bombay>");
    expect(lista.querySelector(".categoria-titulo").textContent).toContain(ataque);
  });

  it("renderiza estado de sectores con quien conto y cuando", () => {
    const container = document.getElementById("lista-cambios-stock");
    const ahora = new Date(2026, 11, 30, 10, 0);

    renderSupervisorEstadoSectores(
      container,
      [
        { nombre: "Camara", contado: true, empleado: "Karen", fecha: new Date(2026, 11, 30, 0, 42) },
        { nombre: "Estante Cocina", contado: false, empleado: "", fecha: null },
      ],
      new Date(2026, 11, 29, 8, 0),
      ahora,
    );

    const [contado, pendiente] = container.querySelectorAll(".supervisor-status-row");
    expect(container.querySelector(".jornada-nota").textContent).toBe("Conteos desde ayer 08:00");
    expect(contado.textContent).toContain("Karen · hoy 00:42");
    expect(contado.querySelector(".supervisor-status-label").textContent).toBe("Contado");
    expect(pendiente.textContent).toContain("Nunca se contó");
    expect(pendiente.querySelector(".supervisor-status-label").textContent).toBe("Pendiente");
  });

  it("renderiza resumen y grupos de cambios del supervisor", () => {
    const container = document.getElementById("lista-cambios-stock");

    renderSupervisorCambios(container, {
      tieneComparacion: true,
      hayCambios: true,
      totalEntradas: 12,
      totalSalidas: -5,
      entradas: [
        {
          nombre: "Honey",
          diferencia: 12,
          tipo: "entrada",
          icono: "up",
        },
      ],
      salidas: [
        {
          nombre: "IPA",
          diferencia: -5,
          tipo: "salida",
          icono: "down",
        },
      ],
      sinCambios: [
        {
          nombre: "Amber",
          diferencia: 0,
          tipo: "sin_cambio",
          icono: "neutral",
        },
      ],
    });

    expect(container.textContent).toContain("Salida total");
    expect(container.textContent).toContain("-5");
    expect(container.textContent).toContain("Entrada total");
    expect(container.textContent).toContain("+12");
    expect(container.textContent).toContain("SALIDAS");
    expect(container.textContent).toContain("IPA: -5");
    expect(container.textContent).toContain("ENTRADAS");
    expect(container.textContent).toContain("Honey: +12");
    expect(container.textContent).toContain("SIN CAMBIOS");
    expect(container.textContent).toContain("Amber");
  });

  it("renderiza estados especiales de cambios del supervisor", () => {
    const container = document.getElementById("lista-cambios-stock");

    renderSupervisorCambios(container, null);
    expect(container.textContent).toContain("Sin datos de cambios");

    renderSupervisorCambios(container, {
      tieneComparacion: false,
      hayCambios: false,
      entradas: [],
      salidas: [],
      sinCambios: [],
    });
    expect(container.textContent).toContain("Todavía no hay con qué comparar");

    renderSupervisorCambios(container, {
      tieneComparacion: true,
      hayCambios: false,
      totalEntradas: 0,
      totalSalidas: 0,
      entradas: [],
      salidas: [],
      sinCambios: [],
    });
    expect(container.textContent).toContain("Sin cambios desde la última captura");
  });

  it("renderiza badge de version una sola vez y lo actualiza", () => {
    renderAppVersionBadge("0.2.6");
    renderAppVersionBadge("v0.2.7");

    const badges = document.querySelectorAll("[data-app-version]");

    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe("v0.2.7");
    expect(document.querySelector("footer").contains(badges[0])).toBe(true);
  });

  it("abre varias categorias a la vez, abrirlas no las completa y avisa la apertura", () => {
    const onCategoriaAbierta = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [
        { id: 1, nombre: "Cervezas" },
        { id: 2, nombre: "Aguas" },
      ],
      [
        { id: 1, nombre: "IPA", categoria_id: 1 },
        { id: 2, nombre: "Agua", categoria_id: 2 },
      ],
      vi.fn(),
      onCategoriaAbierta,
    );

    const [cervezas, aguas] = lista.querySelectorAll(".categoria-bloque");
    const tituloCervezas = cervezas.querySelector(".categoria-titulo");

    expect(tituloCervezas.tagName).toBe("BUTTON");
    expect(tituloCervezas.getAttribute("aria-expanded")).toBe("false");
    expect(cervezas.querySelector(".categoria-estado").hidden).toBe(true);

    tituloCervezas.click();
    aguas.querySelector(".categoria-titulo").click();

    expect(tituloCervezas.getAttribute("aria-expanded")).toBe("true");
    expect(cervezas.querySelector(".categoria-productos").classList.contains("categoria-cerrada")).toBe(false);
    expect(aguas.querySelector(".categoria-productos").classList.contains("categoria-cerrada")).toBe(false);
    expect(cervezas.classList.contains("categoria-completa")).toBe(false);
    expect(cervezas.querySelector(".categoria-estado").hidden).toBe(true);
    expect(onCategoriaAbierta).toHaveBeenCalledTimes(2);

    // Cerrarla no vuelve a avisar.
    tituloCervezas.click();
    expect(tituloCervezas.getAttribute("aria-expanded")).toBe("false");
    expect(onCategoriaAbierta).toHaveBeenCalledTimes(2);
  });

  it("los botones - y + suman y restan sin bajar de 0 ni pasar de 1000", () => {
    const onInput = vi.fn();
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Cervezas" }],
      [{ id: 1, nombre: "IPA", categoria_id: 1 }],
      onInput,
    );

    const input = lista.querySelector('input[data-id="1"]');
    const menos = lista.querySelector('[data-paso="-1"]');
    const mas = lista.querySelector('[data-paso="1"]');

    expect(input.getAttribute("aria-label")).toBe("Cantidad de IPA");
    expect(mas.getAttribute("aria-label")).toBe("Sumar uno a IPA");

    input.value = "0";
    menos.click();
    expect(input.value).toBe("0");
    expect(onInput).not.toHaveBeenCalled();

    mas.click();
    mas.click();
    expect(input.value).toBe("2");
    expect(onInput).toHaveBeenCalledTimes(2);

    input.value = "1000";
    mas.click();
    expect(input.value).toBe("1000");
    expect(onInput).toHaveBeenCalledTimes(2);
  });

  it("la categoria se completa recien con todas las cantidades cargadas", () => {
    expect(() => actualizarAvanceCategoria(null)).not.toThrow();

    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Cervezas" }],
      [
        { id: 1, nombre: "IPA", categoria_id: 1 },
        { id: 2, nombre: "Honey", categoria_id: 1 },
        { id: 3, nombre: "Malbec", categoria_id: 1, contar_siempre: false },
      ],
      vi.fn(),
    );

    const [bloque, opcional] = lista.querySelectorAll(".categoria-bloque");
    const [ipa, honey] = bloque.querySelectorAll("input[data-id]");
    const contador = bloque.querySelector(".categoria-count");
    const resto = bloque.querySelector(".btn-resto");

    expect(contador.textContent).toBe("2");
    expect(resto.textContent).toBe("Está todo en 0");
    expect(opcional.querySelector(".btn-resto")).toBeNull();

    ipa.value = "4";
    honey.value = "2,,5";
    expect(actualizarAvanceCategoria(bloque)).toBe(false);
    expect(contador.textContent).toBe("1 de 2");
    expect(contador.getAttribute("aria-label")).toBe("1 de 2 productos cargados");
    expect(resto.textContent).toBe("El resto está en 0");

    // El 0 cuenta como cargado.
    honey.value = "0";
    expect(actualizarAvanceCategoria(bloque)).toBe(true);
    expect(bloque.querySelector(".categoria-estado").hidden).toBe(false);
    expect(resto.hidden).toBe(true);
    expect(contador.textContent).toBe("2");

    ipa.value = "";
    expect(actualizarAvanceCategoria(bloque)).toBe(false);
    expect(bloque.querySelector(".categoria-estado").hidden).toBe(true);
  });

  it("renderiza el comprobante de guardado y el de pendiente sin conexion", () => {
    const el = document.createElement("section");

    renderComprobante(el, {
      tipo: "ok",
      sector: "Estantes Barra",
      hora: "21:43",
      empleado: "Karen",
      productos: 16,
    });

    expect(el.hidden).toBe(false);
    expect(el.className).toContain("comprobante-ok");
    expect(el.textContent).toContain("Estantes Barra guardado");
    expect(el.textContent).toContain("21:43 · Karen · 16 productos");
    expect(el.querySelector('[data-accion="whatsapp"]')).not.toBeNull();
    expect(el.querySelector('[data-accion="corregir"]')).not.toBeNull();

    renderComprobante(el, { tipo: "pendiente", sector: "<b>Camara</b>", productos: 1 });

    expect(el.className).toContain("comprobante-pendiente");
    expect(el.textContent).toContain("<b>Camara</b> quedó guardado en este celular");
    expect(el.textContent).toContain("1 producto");
    expect(el.querySelector("b")).toBeNull();

    renderComprobante(el, null);
    expect(el.hidden).toBe(true);
    expect(el.innerHTML).toBe("");
  });

  it("renderiza el aviso junto a Guardar con acciones y lo oculta sin texto", () => {
    const el = document.createElement("div");

    renderAvisoGuardar(el, {
      tipo: "atencion",
      texto: "No abriste <Aguas>",
      acciones: [
        { accion: "revisar", texto: "Revisar" },
        { accion: "guardar-igual", texto: "Guardar igual", principal: true },
      ],
    });

    expect(el.hidden).toBe(false);
    expect(el.className).toContain("aviso-guardar-atencion");
    expect(el.textContent).toContain("No abriste <Aguas>");
    expect(el.querySelectorAll("button[data-accion]")).toHaveLength(2);
    expect(el.querySelector(".aviso-guardar-principal").dataset.accion).toBe("guardar-igual");

    renderAvisoGuardar(el);
    expect(el.hidden).toBe(true);
    expect(el.innerHTML).toBe("");
  });

  it("renderiza estado de conexion y error de carga con reintento", () => {
    const estado = document.createElement("span");

    renderEstadoConexion(estado, "pendiente", "2 sin enviar");
    expect(estado.dataset.estado).toBe("pendiente");
    expect(estado.textContent).toBe("2 sin enviar");

    const lista = document.getElementById("lista-productos");
    renderErrorCarga(lista, "No se pudo cargar la app");

    expect(lista.querySelector('[role="alert"]').textContent).toContain("No se pudo cargar la app");
    expect(lista.querySelector("#btn-reintentar-carga")).not.toBeNull();
  });
});

describe("cantidades ilegibles", () => {
  function crearInput({ decimales = false, valor = "" } = {}) {
    const input = document.createElement("input");

    if (decimales) input.dataset.decimales = "1";
    input.value = valor;

    return input;
  }

  it("leerCantidadInput devuelve NaN si no se entiende y respeta el tipo de input", () => {
    expect(leerCantidadInput(crearInput({ decimales: true, valor: "2,5" }))).toBe(2.5);
    expect(leerCantidadInput(crearInput({ valor: "2.5" }))).toBe(2);
    expect(leerCantidadInput(crearInput({ decimales: true }), "2,,5")).toBeNaN();
    expect(leerCantidadInput(crearInput({ decimales: true, valor: "1.000,5" }))).toBeNaN();
  });

  it("validarInputCantidad marca en rojo lo ilegible y lo desmarca al corregir", () => {
    const input = crearInput({ decimales: true, valor: "2,,5" });

    expect(validarInputCantidad(input)).toBe(false);
    expect(input.classList.contains("input-invalido")).toBe(true);
    expect(input.getAttribute("aria-invalid")).toBe("true");

    input.value = "2,5";
    expect(validarInputCantidad(input)).toBe(true);
    expect(input.classList.contains("input-invalido")).toBe(false);
    expect(input.hasAttribute("aria-invalid")).toBe(false);

    // Vacio no es error: al salir del campo vuelve el valor anterior.
    input.value = "";
    expect(validarInputCantidad(input)).toBe(true);
  });

  it("− reemplaza un texto ilegible en vez de quedar trabado", () => {
    const lista = document.getElementById("lista-productos");

    renderProductos(
      lista,
      [{ id: 1, nombre: "Destilados" }],
      [{ id: 1, nombre: "Fernet", categoria_id: 1, permite_decimales: true }],
      vi.fn(),
    );

    const fernet = lista.querySelector('input[data-id="1"]');

    fernet.value = "2,,5";
    fernet.dispatchEvent(new Event("blur"));
    expect(fernet.classList.contains("input-invalido")).toBe(true);

    fernet.closest(".producto-fila").querySelector('[data-paso="-1"]').click();
    expect(fernet.value).toBe("0");
    expect(fernet.classList.contains("input-invalido")).toBe(false);
  });
  it("renderConsultaStock muestra hay / no hay, sectores y escapa nombres", () => {
    const el = document.createElement("div");
    const ahora = new Date(2026, 10, 23, 22, 0);

    renderConsultaStock(el, { estado: "resultados", texto: "" });
    expect(el.textContent).toContain("Escribí el nombre");

    renderConsultaStock(el, {
      estado: "resultados",
      texto: "ipa",
      ahora,
      cantidad: 4,
      resultados: [
        {
          nombre: "<img src=x>IPA",
          total: 2.5,
          sectores: [{ sector: "Camara", cantidad: 2.5, fecha: new Date(2026, 10, 23, 21, 40) }],
          ultimoConteo: new Date(2026, 10, 23, 21, 40),
        },
        { nombre: "Red Ipa", total: 0, sectores: [], ultimoConteo: new Date(2026, 10, 22, 20, 0) },
        { nombre: "Session Ipa", total: 0, sectores: [], ultimoConteo: null },
      ],
    });

    const items = el.querySelectorAll(".consulta-item");
    expect(items).toHaveLength(3);
    expect(el.querySelector("img")).toBeNull();
    // Sin cantidades: el empleado no tiene de donde copiar el conteo anterior.
    expect(items[0].textContent).toContain("Hay");
    expect(items[0].textContent).toContain("Camara · hoy 21:40");
    expect(items[0].textContent).not.toContain("2,5");
    expect(items[1].textContent).toContain("No hay");
    expect(items[1].textContent).toContain("Último conteo: ayer 20:00");
    // Lo que nunca se conto no se informa como faltante.
    expect(items[2].querySelector(".consulta-estado").textContent).toBe("Sin contar");
    expect(el.textContent).toContain("Y 1 más");

    renderConsultaStock(el, { estado: "resultados", texto: "<b>x</b>", resultados: [] });
    expect(el.textContent).toContain('No hay ningún producto con "<b>x</b>"');
    expect(el.querySelector("b")).toBeNull();

    renderConsultaStock(el, { estado: "error" });
    expect(el.querySelector('[data-accion="reintentar-consulta"]')).not.toBeNull();
  });
});
