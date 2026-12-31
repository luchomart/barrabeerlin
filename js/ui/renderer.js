import { CATEGORIAS_SIN_SECTOR, NIVELES } from "../config.js";
import {
  esNivel,
  formatearCantidad,
  formatearFechaConteo,
  formatearStock,
  leerCantidad,
  nombreUnidad,
  normalizarTexto,
  redondearCantidad,
} from "../utils/format.js";

const TRAZO_CAMBIO = {
  entrada: "M8 13V3M4 7l4-4 4 4",
  salida: "M8 3v10M4 9l4 4 4-4",
  sin_cambio: "M3.5 6h9M3.5 10h9",
};

function iconoCambio(tipo) {
  return (
    '<svg class="icono" viewBox="0 0 16 16" focusable="false">' +
    `<path d="${TRAZO_CAMBIO[tipo] || TRAZO_CAMBIO.sin_cambio}" fill="none" stroke="currentColor" ` +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
}

export function escapeHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

function formatearDiferencia(valor) {
  const numero = redondearCantidad(valor);

  return `${numero > 0 ? "+" : ""}${formatearCantidad(numero)}`;
}

// Valor del input de cantidad: con decimales se muestra con coma ("1,5").
export function valorInputCantidad(input, cantidad) {
  return input.dataset.decimales === "1"
    ? formatearCantidad(cantidad)
    : String(cantidad);
}

// Cantidad segun el tipo de input (con decimales: hasta 2; el resto, entero).
// NaN si el texto no se entiende ("2,,5", "abc").
export function leerCantidadInput(input, texto = input.value) {
  const valor = leerCantidad(texto);

  if (!Number.isFinite(valor)) return NaN;

  return input.dataset.decimales === "1"
    ? redondearCantidad(valor)
    : Math.trunc(valor);
}

function leerInputCantidad(input) {
  const valor = leerCantidadInput(input);

  return Number.isFinite(valor) ? valor : 0;
}

// Marca en rojo un input con texto que no es un numero (vacio se entiende: es 0).
// Devuelve true si el valor se entiende.
export function validarInputCantidad(input) {
  const invalido = input.value.trim() !== "" && Number.isNaN(leerCantidadInput(input));

  input.classList.toggle("input-invalido", invalido);

  if (invalido) {
    input.setAttribute("aria-invalid", "true");
  } else {
    input.removeAttribute("aria-invalid");
  }

  return !invalido;
}

function crearFilaCambio(item) {
  const div = document.createElement("div");
  const nombre = escapeHtml(item.nombre);
  let texto = nombre;
  let claseExtra = "supervisor-change-neutral";

  if (item.tipo === "entrada") {
    texto = `${nombre}: +${escapeHtml(formatearCantidad(item.diferencia))}`;
    claseExtra = "supervisor-change-up";
  } else if (item.tipo === "salida") {
    texto = `${nombre}: ${escapeHtml(formatearCantidad(item.diferencia))}`;
    claseExtra = "supervisor-change-down";
  }

  div.className = `supervisor-change-row ${claseExtra}`;
  div.innerHTML = `
    <span class="supervisor-change-icon" aria-hidden="true">${iconoCambio(item.tipo)}</span>
    <span class="supervisor-change-text">${texto}</span>
  `;

  return div;
}

function crearGrupoCambios(titulo, claseTitulo, items = [], { plegable = false, abierto = false } = {}) {
  const bloque = document.createElement(plegable ? "details" : "div");
  bloque.className = "supervisor-change-group";

  const encabezado = document.createElement(plegable ? "summary" : "div");
  encabezado.className = `supervisor-change-group-title ${claseTitulo}`;
  encabezado.textContent = plegable ? `${titulo} (${items.length})` : titulo;

  if (plegable) bloque.open = abierto;

  const lista = document.createElement("div");
  lista.className = "supervisor-change-group-list";

  items.forEach((item) => {
    lista.appendChild(crearFilaCambio(item));
  });

  bloque.appendChild(encabezado);
  bloque.appendChild(lista);

  return bloque;
}

function perteneceACategoria(producto, categoria) {
  return String(producto?.categoria_id) === String(categoria?.id);
}

export function renderSectores(selectSector, sectores) {
  selectSector.innerHTML = "";

  const optionInicial = document.createElement("option");
  optionInicial.value = "";
  optionInicial.textContent = "Elegí…";
  optionInicial.disabled = true;
  optionInicial.selected = true;

  selectSector.appendChild(optionInicial);

  (Array.isArray(sectores) ? sectores : []).forEach((sector) => {
    const option = document.createElement("option");

    option.value = sector.id;
    option.textContent = sector.nombre;

    selectSector.appendChild(option);
  });
}

const ICONO_CHECK =
  '<svg class="icono" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
  '<path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round"/></svg>';

const CANTIDAD_MAXIMA = 1000;

const ICONO_MENOS =
  '<svg class="icono" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
  '<path d="M3.5 8h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const ICONO_MAS =
  '<svg class="icono" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
  '<path d="M3.5 8h9M8 3.5v9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const ICONO_FLECHA =
  '<svg class="icono categoria-arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
  '<path d="M6 3.5l4.5 4.5L6 12.5" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Refleja el valor guardado en los botones Nada / Pocos / Bien (cambia tambien al recuperar un
// borrador o al poner el resto en 0).
function marcarNivel(input) {
  input.parentElement.querySelectorAll("[data-nivel]").forEach((boton) => {
    boton.setAttribute("aria-pressed", String(boton.dataset.nivel === input.value.trim()));
  });
}

// Producto que no se cuenta: se elige una opcion. El valor va en un campo oculto, asi se guarda,
// se recupera y se valida igual que las cantidades.
function crearFilaNivel(fila, producto, { onInput, opcional }) {
  const nombre = escapeHtml(producto.nombre);

  fila.classList.add("producto-nivel");
  fila.innerHTML = `
    <span class="producto-nombre">${nombre}</span>
    <span class="nivel-control" role="group" aria-label="Cuánto hay de ${nombre}">
      ${NIVELES.map((nivel, valor) => `<button type="button" class="btn-nivel" data-nivel="${valor}" aria-pressed="false">${nivel}</button>`).join("")}
      <input type="hidden" value="" data-unidad="${escapeHtml(producto.unidad)}"${opcional ? ' data-opcional="1"' : ""} data-id="${escapeHtml(producto.id)}">
    </span>
  `;

  const input = fila.querySelector("input");

  fila.querySelectorAll("[data-nivel]").forEach((boton) => {
    boton.addEventListener("click", () => {
      // Tocar de nuevo la elegida la saca.
      input.value = input.value === boton.dataset.nivel ? "" : boton.dataset.nivel;
      marcarNivel(input);
      onInput(input);
    });
  });

  return fila;
}

// Cuanto falta en la categoria: "8" sin empezar, "3 de 8" a medias y "Completa" solo cuando
// todos los productos tienen una cantidad (el 0 cuenta; vacio o ilegible, no).
export function actualizarAvanceCategoria(bloque) {
  if (!bloque) return false;

  const inputs = [...bloque.querySelectorAll("input[data-id]")];
  inputs.forEach(marcarNivel);

  const total = inputs.length;
  const cargados = inputs.filter(
    (input) => input.value.trim() !== "" && !Number.isNaN(leerCantidadInput(input)),
  ).length;
  const completa = total > 0 && cargados === total;
  const contador = bloque.querySelector(".categoria-count");
  const estado = bloque.querySelector(".categoria-estado");
  const resto = bloque.querySelector(".btn-resto");

  bloque.classList.toggle("categoria-completa", completa);

  if (contador) {
    // Completa ya lo dice el tilde: repetir "8 de 8" parte los nombres largos en el celu.
    contador.textContent = cargados && !completa ? `${cargados} de ${total}` : String(total);
    contador.setAttribute(
      "aria-label",
      cargados ? `${cargados} de ${total} productos cargados` : `${total} productos`,
    );
  }

  if (estado) estado.hidden = !completa;

  if (resto) {
    resto.hidden = completa;
    resto.textContent = cargados ? "El resto está en 0" : "Está todo en 0";
  }

  return completa;
}

// Fila de un producto con su cantidad y los botones − / +.
export function crearFilaProducto(producto, { onInput = () => {}, opcional = false } = {}) {
  const nombre = escapeHtml(producto.nombre);
  const fila = document.createElement("div");
  fila.className = "producto-fila";
  // Sin mayusculas ni tildes: "levite" encuentra "Levité".
  fila.dataset.nombre = normalizarTexto(String(producto.nombre || ""));
  // Los productos con decimales (admin) usan teclado decimal: acepta "1,5" y "1.5".
  // Todos son type="text": en type="number" Chrome de Android ignora enterkeyhint y la
  // tecla del teclado pasa al producto siguiente en vez de decir "Listo".
  if (esNivel(producto)) return crearFilaNivel(fila, producto, { onInput, opcional });

  const unidad = escapeHtml(nombreUnidad(producto.unidad));
  const conDecimales = producto.permite_decimales === true;
  const atributosInput = conDecimales
    ? 'type="text" inputmode="decimal" data-decimales="1"'
    : 'type="text" inputmode="numeric"';
  fila.innerHTML = `
    <span class="producto-nombre">${nombre}${unidad ? ` <small class="producto-unidad">${unidad}</small>` : ""}</span>
    <span class="cantidad-control">
      <button type="button" class="btn-cantidad" data-paso="-1" aria-label="Restar uno a ${nombre}">${ICONO_MENOS}</button>
      <input ${atributosInput} value="" placeholder="–" autocomplete="off" enterkeyhint="done"${opcional ? ' data-opcional="1"' : ""}
        data-unidad="${escapeHtml(producto.unidad || "")}" data-id="${escapeHtml(producto.id)}" aria-label="Cantidad de ${nombre}${unidad ? `, en ${unidad}` : ""}">
      <button type="button" class="btn-cantidad" data-paso="1" aria-label="Sumar uno a ${nombre}">${ICONO_MAS}</button>
    </span>
  `;

  const input = fila.querySelector("input");

  fila.querySelectorAll(".btn-cantidad").forEach((boton) => {
    boton.addEventListener("click", () => {
      const actual = leerInputCantidad(input);
      const siguiente = redondearCantidad(
        Math.min(CANTIDAD_MAXIMA, Math.max(0, actual + Number(boton.dataset.paso))),
      );

      // Compara con el texto: si habia algo ilegible ("2,,5"), − / + lo reemplazan.
      const texto = valorInputCantidad(input, siguiente);

      if (texto === input.value) return;

      input.value = texto;
      validarInputCantidad(input);
      onInput(input);
    });
  });

  input.addEventListener("focus", () => {
    // select() vuelve a enfocar: si ya se salio del campo, dejaria el pie con Guardar oculto.
    setTimeout(() => {
      if (document.activeElement === input) input.select();
    }, 0);
  });

  input.addEventListener("input", () => {
    // Mientras tipea solo se saca el rojo; se vuelve a marcar al salir del campo.
    if (input.classList.contains("input-invalido")) validarInputCantidad(input);
    onInput(input);
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();

      const valor = redondearCantidad(
        Math.min(CANTIDAD_MAXIMA, leerInputCantidad(input) + 1),
      );

      input.value = valorInputCantidad(input, valor);
      validarInputCantidad(input);
      onInput(input);
      input.select();
    }

    if (event.key === "-") {
      event.preventDefault();

      const valor = redondearCantidad(Math.max(0, leerInputCantidad(input) - 1));

      input.value = valorInputCantidad(input, valor);
      validarInputCantidad(input);
      onInput(input);
      input.select();
    }
  });

  cerrarTecladoConEnter(input);

  input.addEventListener("blur", () => {
    validarInputCantidad(input);
  });

  return fila;
}

export function renderProductos(
  listaProductos,
  categorias,
  productos,
  onInput,
  onCategoriaAbierta = () => {},
) {
  listaProductos.innerHTML = "";

  const bloques = (opcional) =>
    (Array.isArray(categorias) ? categorias : [])
      .map((categoria) => ({
        categoria,
        opcional,
        productosCategoria: (Array.isArray(productos) ? productos : []).filter(
          (producto) =>
            perteneceACategoria(producto, categoria) &&
            (producto.contar_siempre === false) === opcional,
        ),
      }))
      .filter(({ productosCategoria }) => productosCategoria.length);
  // Al final, los que no hace falta contar siempre (admin): vacios conservan su stock.
  const opcionales = bloques(true);

  const esSinSector = ({ nombre }) => CATEGORIAS_SIN_SECTOR.includes(normalizarTexto(nombre));
  const todos = [...bloques(false), ...opcionales];
  const primeroSinSector = todos.find(({ categoria }) => esSinSector(categoria));

  todos.forEach((datosBloque) => {
    const { categoria, opcional, productosCategoria } = datosBloque;

    if (datosBloque === primeroSinSector) {
      const nota = document.createElement("p");
      nota.className = "nota-opcionales nota-sin-sector";
      nota.innerHTML =
        "<strong>Sin sector.</strong> Contá todo lo que hay en el bar, esté donde esté.";
      listaProductos.appendChild(nota);
    }

    if (opcional && categoria === opcionales[0].categoria) {
      const nota = document.createElement("p");
      nota.className = "nota-opcionales";
      nota.innerHTML =
        "<strong>No hace falta contarlos siempre.</strong> Si los dejás vacíos, siguen como estaban. " +
        "Si no hay más, poné 0.";
      listaProductos.appendChild(nota);
    }

    const contenedor = document.createElement("div");
    contenedor.className = `categoria-bloque${opcional ? " categoria-opcional" : ""}`;

    const titulo = document.createElement("button");
    titulo.type = "button";
    titulo.className = "categoria-titulo";
    titulo.setAttribute("aria-expanded", "false");
    titulo.innerHTML = `
      <span class="categoria-left">
        ${ICONO_FLECHA}
        <span class="categoria-nombre">${escapeHtml(categoria.nombre)}</span>
        <span class="categoria-count" aria-label="${productosCategoria.length} productos">${productosCategoria.length}</span>
      </span>
      <span class="categoria-estado" hidden>${ICONO_CHECK}<span>Completa</span></span>
    `;

    const productosDiv = document.createElement("div");
    productosDiv.className = "categoria-productos categoria-cerrada";

    titulo.addEventListener("click", () => {
      const abierta = titulo.classList.contains("categoria-abierta");

      productosDiv.classList.toggle("categoria-cerrada", abierta);
      titulo.classList.toggle("categoria-abierta", !abierta);
      titulo.setAttribute("aria-expanded", String(!abierta));

      if (!abierta) {
        onCategoriaAbierta(contenedor);
      }
    });

    productosCategoria.forEach((producto) => {
      productosDiv.appendChild(crearFilaProducto(producto, { onInput, opcional }));
    });

    // Los opcionales vacios conservan su stock: ahi no se ofrece ponerlos en 0.
    if (!opcional) {
      const resto = document.createElement("button");
      resto.type = "button";
      resto.className = "btn-resto";
      resto.dataset.accion = "resto-en-cero";
      productosDiv.appendChild(resto);
    }

    contenedor.appendChild(titulo);
    contenedor.appendChild(productosDiv);
    actualizarAvanceCategoria(contenedor);

    listaProductos.appendChild(contenedor);
  });
}

// La tecla "Listo" (o la lupa) del teclado del celu cierra el teclado: sin esto queda abierto
// y hay que tocar en otro lado. Solo en pantallas tactiles: con teclado fisico Enter no saca
// el foco, asi se puede seguir con + / -.
export function cerrarTecladoConEnter(input) {
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !esPantallaTactil()) return;

    event.preventDefault();
    input.blur();
  });
}

// En Android, cerrar el teclado con la flecha o el boton "atras" no saca el foco: la fila
// queda resaltada y el pie con Guardar sigue oculto. Se detecta porque el area visible
// vuelve a crecer (sin zoom de por medio) y ahi se saca el foco del campo.
const CRECIMIENTO_TECLADO_PX = 100;

export function desenfocarAlCerrarTeclado(esCampoDeTexto) {
  const viewport = globalThis.visualViewport;
  if (!viewport) return;

  let alturaAnterior = viewport.height;
  let escalaAnterior = viewport.scale;

  viewport.addEventListener("resize", () => {
    const crecio = viewport.height - alturaAnterior > CRECIMIENTO_TECLADO_PX;
    const huboZoom = viewport.scale !== escalaAnterior;

    alturaAnterior = viewport.height;
    escalaAnterior = viewport.scale;

    if (!crecio || huboZoom || !esPantallaTactil()) return;

    const activo = document.activeElement;
    if (esCampoDeTexto(activo)) activo.blur();
  });
}

function esPantallaTactil() {
  return globalThis.matchMedia?.("(pointer: coarse)").matches === true;
}

// Aviso de la pantalla de conteo. tipo: "ok" | "info" | "pendiente" | "error". Sin texto, se oculta.
export function renderAvisoStock(elemento, { tipo = "info", texto = "" } = {}) {
  if (!elemento) return;

  elemento.textContent = texto;
  elemento.className = `aviso-stock aviso-stock-${tipo}`;
  elemento.hidden = !texto;
}

// Indicador del header: "cargando" | "en-linea" | "sin-conexion" | "pendiente" | "error".
export function renderEstadoConexion(elemento, estado, texto) {
  if (!elemento) return;

  elemento.dataset.estado = estado;
  elemento.textContent = texto;
}

// Aviso junto a Guardar. acciones: [{ accion, texto, principal }] (botones con data-accion).
// Sin texto, se oculta.
export function renderAvisoGuardar(
  elemento,
  { tipo = "atencion", texto = "", acciones = [] } = {},
) {
  if (!elemento) return;

  elemento.hidden = !texto;
  elemento.className = `aviso-guardar aviso-guardar-${tipo}`;

  if (!texto) {
    elemento.innerHTML = "";
    return;
  }

  const botones = acciones
    .map(
      ({ accion, texto: etiqueta, principal }) =>
        `<button type="button" data-accion="${escapeHtml(accion)}"${
          principal ? ' class="aviso-guardar-principal"' : ""
        }>${escapeHtml(etiqueta)}</button>`,
    )
    .join("");

  elemento.innerHTML = `
    <p>${escapeHtml(texto)}</p>
    ${botones ? `<div class="aviso-guardar-acciones">${botones}</div>` : ""}
  `;
}

// Comprobante que queda en pantalla despues de guardar. tipo: "ok" | "pendiente". Sin datos, se oculta.
export function renderComprobante(elemento, datos = null) {
  if (!elemento) return;

  if (!datos) {
    elemento.hidden = true;
    elemento.innerHTML = "";
    return;
  }

  const { tipo = "ok", sector = "", hora = "", empleado = "", productos = 0 } = datos;
  const pendiente = tipo === "pendiente";
  const detalle = [hora, empleado, `${productos} ${productos === 1 ? "producto" : "productos"}`]
    .filter(Boolean)
    .map(escapeHtml)
    .join(" · ");

  elemento.className = `comprobante comprobante-${pendiente ? "pendiente" : "ok"}`;
  elemento.hidden = false;
  elemento.innerHTML = `
    <div class="comprobante-cabecera">
      <span class="comprobante-icono">${ICONO_CHECK}</span>
      <div>
        <strong>${escapeHtml(sector)} ${pendiente ? "quedó guardado en este celular" : "guardado"}</strong>
        <span class="comprobante-detalle">${detalle}</span>
      </div>
    </div>
    ${
      pendiente
        ? '<p class="comprobante-nota">Se envía solo cuando vuelva internet. No hace falta volver a contar.</p>'
        : ""
    }
    <div class="comprobante-acciones">
      <button type="button" data-accion="whatsapp">Enviar stock por WhatsApp</button>
      <button type="button" data-accion="corregir">Corregir</button>
      <span class="comprobante-siguiente">Para seguir, elegí otro sector.</span>
    </div>
  `;
}

// Pregunta en un cartel que tapa la pantalla. acciones: [{ accion, texto, principal }].
// Devuelve la accion elegida, o null si se cierra sin elegir (boton "atras" o Escape).
export function preguntar(dialogo, { titulo, texto = "", lista = [], acciones = [] }) {
  dialogo.innerHTML = `
    <h2 id="pregunta-titulo">${escapeHtml(titulo)}</h2>
    ${texto ? `<p>${escapeHtml(texto)}</p>` : ""}
    ${
      lista.length
        ? `<ul class="pregunta-lista">${lista.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
        : ""
    }
    <div class="pregunta-acciones">
      ${acciones
        .map(
          ({ accion, texto: etiqueta, principal }) =>
            `<button type="button" data-accion="${escapeHtml(accion)}"${
              principal ? ' class="pregunta-principal"' : ""
            }>${escapeHtml(etiqueta)}</button>`,
        )
        .join("")}
    </div>
  `;

  return new Promise((resolve) => {
    let elegida = null;

    // El evento "close" llega despues de cerrar: si ya se abrio otra pregunta, es de la anterior.
    const terminar = () => {
      if (dialogo.open) return;

      dialogo.removeEventListener("close", terminar);
      resolve(elegida);
    };

    dialogo.querySelectorAll("button[data-accion]").forEach((boton) => {
      boton.addEventListener("click", () => {
        elegida = boton.dataset.accion;
        dialogo.close();
        terminar();
      });
    });
    dialogo.addEventListener("close", terminar);
    dialogo.showModal();
  });
}

// Panel "¿Hay en stock?" de los empleados: dice si hay y donde, sin cantidades (para que no
// copien el conteo anterior). estado: "inicio" | "cargando" | "error" | "resultados".
export function renderConsultaStock(
  elemento,
  { estado = "inicio", texto = "", resultados = [], cantidad = 0, ahora = new Date() } = {},
) {
  if (!elemento) return;

  if (estado === "cargando") {
    elemento.innerHTML = '<div class="loader">Cargando stock…</div>';
    return;
  }

  if (estado === "error") {
    elemento.innerHTML = `
      <div class="error-carga">
        <span>No se pudo consultar el stock. Necesita internet: revisá la conexión.</span>
        <button type="button" data-accion="reintentar-consulta" class="btn-texto">Reintentar</button>
      </div>
    `;
    return;
  }

  const buscado = String(texto).trim();

  if (!buscado) {
    elemento.innerHTML =
      '<p class="consulta-vacia">Escribí el nombre de una bebida para ver si hay y en qué sector.</p>';
    return;
  }

  if (!resultados.length) {
    elemento.innerHTML = `<p class="consulta-vacia">No hay ningún producto con "${escapeHtml(buscado)}".</p>`;
    return;
  }

  const items = resultados
    .map((item) => {
      const hay = item.total > 0;
      // Nunca contado no es lo mismo que "No hay": no se sabe.
      const estado = hay
        ? { clase: "hay", texto: "Hay" }
        : item.ultimoConteo
          ? { clase: "no-hay", texto: "No hay" }
          : { clase: "sin-contar", texto: "Sin contar" };
      const detalle = hay
        ? item.sectores
            .map((s) => {
              const fecha = formatearFechaConteo(s.fecha, ahora);

              return `<li>${escapeHtml(s.sector)}${
                fecha ? ` <span class="consulta-fecha">· ${escapeHtml(fecha)}</span>` : ""
              }</li>`;
            })
            .join("")
        : `<li class="consulta-fecha">${
            item.ultimoConteo
              ? `Último conteo: ${escapeHtml(formatearFechaConteo(item.ultimoConteo, ahora))}`
              : "Todavía no se contó en ningún sector"
          }</li>`;

      return `
        <li class="consulta-item">
          <div class="consulta-item-cabecera">
            <span class="consulta-nombre">${escapeHtml(item.nombre)}</span>
            <span class="consulta-estado consulta-${estado.clase}">${estado.texto}</span>
          </div>
          <ul class="consulta-sectores">${detalle}</ul>
        </li>
      `;
    })
    .join("");

  const resto = cantidad - resultados.length;

  elemento.innerHTML = `
    <ul class="consulta-lista">${items}</ul>
    ${resto > 0 ? `<p class="consulta-vacia">Y ${resto} más: escribí más letras para achicar la búsqueda.</p>` : ""}
  `;
}

export function renderErrorCarga(elemento, texto) {
  if (!elemento) return;

  elemento.innerHTML = `
    <div class="error-carga" role="alert">
      <strong>${escapeHtml(texto)}</strong>
      <p>Revisá la conexión del celular y volvé a intentar. La primera vez hace falta internet.</p>
      <button type="button" id="btn-reintentar-carga">Reintentar</button>
    </div>
  `;
}

export function renderSupervisorLoader(container, texto) {
  container.innerHTML = `
    <div class="supervisor-loader">
      <span class="supervisor-loader-spinner"></span>
      <span>${escapeHtml(texto)}</span>
    </div>
  `;
}

export function renderSupervisorError(
  container,
  texto,
  detalle = "Reintentá con Actualizar o volvé a cargar la página.",
) {
  container.innerHTML = `
    <div class="supervisor-empty supervisor-empty-error">
      <strong>${escapeHtml(texto)}</strong>
      <p>${escapeHtml(detalle)}</p>
    </div>
  `;
}

export function renderSupervisorAuthPanel(container, state = {}) {
  const {
    mode = "login",
    email = "",
    message = "",
    loading = false,
    userEmail = "",
  } = state;

  if (mode === "loading") {
    container.innerHTML = `
      <div class="supervisor-auth-card">
        <div class="supervisor-loader">
          <span class="supervisor-loader-spinner"></span>
          <span>${escapeHtml(message || "Verificando acceso...")}</span>
        </div>
      </div>
    `;
    return;
  }

  if (mode === "error") {
    container.innerHTML = `
      <div class="supervisor-auth-card supervisor-auth-card-error">
        <div class="supervisor-auth-copy">
          <h2>No se pudo validar la sesión</h2>
          <p>${escapeHtml(message || "Reintentá en unos segundos.")}</p>
        </div>
        <div class="supervisor-auth-actions">
          <button id="btn-reintentar-auth" type="button">Reintentar</button>
        </div>
      </div>
    `;
    return;
  }

  if (mode === "session") {
    container.innerHTML = `
      <div class="supervisor-auth-card supervisor-auth-card-session">
        <div class="supervisor-auth-copy">
          <h2>Sesión de supervisor</h2>
          <p>${escapeHtml(userEmail || "Cuenta de supervisor activa")}</p>
        </div>
        <div class="supervisor-auth-actions">
          <button id="btn-cerrar-sesion-supervisor" type="button">
            Cerrar sesión
          </button>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="supervisor-auth-card">
      <div class="supervisor-auth-copy">
        <h2>Ingresar al panel</h2>
        <p>Entrá con la cuenta de supervisor.</p>
      </div>
      <form id="supervisor-login-form" class="supervisor-auth-form" autocomplete="on">
        <label class="supervisor-auth-field" for="supervisor-login-email">
          <span>Email</span>
          <input
            id="supervisor-login-email"
            name="email"
            type="email"
            inputmode="email"
            autocomplete="username"
            placeholder="supervisor@tu-dominio.com"
            value="${escapeHtml(email)}"
            ${loading ? "disabled" : ""}
            required
          />
        </label>
        <label class="supervisor-auth-field" for="supervisor-login-password">
          <span>Contraseña</span>
          <input
            id="supervisor-login-password"
            name="password"
            type="password"
            autocomplete="current-password"
            ${loading ? "disabled" : ""}
            required
          />
        </label>
        ${
          message
            ? `<div class="supervisor-auth-message supervisor-auth-message-error">${escapeHtml(message)}</div>`
            : ""
        }
        <button id="supervisor-login-submit" type="submit" ${loading ? "disabled" : ""}>
          ${loading ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
    </div>
  `;
}

// Lo ultimo que llego con "Llegó mercadería" (ver buildIngresos).
export function renderSupervisorIngresos(container, ingresos = [], ahora = new Date()) {
  if (!ingresos.length) {
    container.innerHTML = `
      <div class="supervisor-empty">
        <strong>No llegó mercadería en los últimos 7 días</strong>
        <p>Acá aparece lo que se carga con «Llegó mercadería» en la pantalla de conteo.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = ingresos
    .map(
      (ingreso) => `
        <div class="supervisor-card">
          <div class="supervisor-card-header">
            <h3>${escapeHtml(ingreso.sector)}</h3>
            <span class="supervisor-time">${escapeHtml(formatearFechaConteo(ingreso.fecha, ahora))}</span>
          </div>
          <p class="ingreso-empleado">Lo cargó ${escapeHtml(ingreso.empleado || "alguien sin nombre")}</p>
          <ul class="ingreso-productos">
            ${ingreso.productos
              .map(
                ({ nombre, cantidad, unidad }) =>
                  `<li><span>${escapeHtml(nombre)}</span> <b>+${escapeHtml(formatearStock(cantidad, unidad))}</b></li>`,
              )
              .join("")}
          </ul>
        </div>
      `,
    )
    .join("");
}

// estados: ver buildEstadoSectores. desde: inicio de la jornada que se muestra.
export function renderSupervisorEstadoSectores(container, estados = [], desde, ahora = new Date()) {
  const contados = estados.filter(({ contado }) => contado).length;
  const jornada = formatearFechaConteo(desde, ahora);

  const filas = estados
    .map(({ nombre, contado, empleado, fecha }) => {
      const cuando = formatearFechaConteo(fecha, ahora);
      const detalle = cuando ? [empleado, cuando].filter(Boolean).join(" · ") : "Nunca se contó";

      return `
        <div class="supervisor-status-row ${contado ? "supervisor-status-ok" : "supervisor-status-pending"}">
          <div class="supervisor-status-main">
            <span class="supervisor-status-icon" aria-hidden="true"></span>
            <div>
              <strong>${escapeHtml(nombre)}</strong>
              <p class="supervisor-status-detalle">${escapeHtml(detalle)}</p>
            </div>
          </div>
          <span class="supervisor-status-label">${contado ? "Contado" : "Pendiente"}</span>
        </div>
      `;
    })
    .join("");

  container.innerHTML = `
    <p class="jornada-nota">Conteos desde ${escapeHtml(jornada)}</p>
    <div class="supervisor-summary">
      <div class="supervisor-summary-card supervisor-summary-ok">
        <span class="supervisor-summary-value">${contados}</span>
        <span class="supervisor-summary-label">Contados</span>
      </div>
      <div class="supervisor-summary-card supervisor-summary-pending">
        <span class="supervisor-summary-value">${estados.length - contados}</span>
        <span class="supervisor-summary-label">Pendientes</span>
      </div>
    </div>
    <div class="supervisor-status-list">${filas}</div>
  `;
}

// Stock con cantidades (solo encargados). Buscando se despliega todo; si no, cada categoria
// queda abierta o cerrada como estaba.
export function renderStockEncargados(
  container,
  grupos = [],
  { buscando = false, sector = "", abiertas = new Set() } = {},
) {
  if (!grupos.length) {
    container.innerHTML = '<p class="consulta-vacia">Ningún producto con ese nombre.</p>';
    return;
  }

  container.innerHTML = grupos
    .map((grupo) => {
      const items = grupo.productos
        .map((item) => {
          const total = item.ultimoConteo
            ? `<b class="stock-total${item.total ? "" : " stock-total-cero"}">${escapeHtml(formatearStock(item.total, item.unidad))}</b>`
            : '<span class="consulta-estado consulta-sin-contar">Sin contar</span>';
          // Con un sector elegido, el total ya es el de ese sector.
          const detalle =
            sector || !item.sectores.length
              ? ""
              : `<ul class="consulta-sectores stock-sectores">${item.sectores
                  .map((s) => `<li>${escapeHtml(s.sector)} <b>${escapeHtml(formatearStock(s.cantidad, item.unidad))}</b></li>`)
                  .join("")}</ul>`;

          return `
            <li class="consulta-item">
              <div class="consulta-item-cabecera">
                <span class="consulta-nombre">${escapeHtml(item.nombre)}</span>
                ${total}
              </div>
              ${detalle}
            </li>
          `;
        })
        .join("");

      return `
        <details class="admin-grupo" data-categoria="${escapeHtml(grupo.id)}" ${
          buscando || abiertas.has(String(grupo.id)) ? "open" : ""
        }>
          <summary>${escapeHtml(grupo.nombre)} <span class="admin-count">(${grupo.productos.length})</span></summary>
          <ul class="consulta-lista">${items}</ul>
        </details>
      `;
    })
    .join("");
}

export function renderSupervisorCambios(listaCambios, reporte) {
  // Se vuelve a dibujar solo cada 30 s: lo que estaba desplegado queda igual.
  const sinCambiosAbierto = Boolean(listaCambios.querySelector("details")?.open);

  if (!reporte || typeof reporte !== "object") {
    listaCambios.innerHTML = `
      <div class="supervisor-empty">
        <strong>Sin datos de cambios</strong>
        <p>No se pudo preparar el análisis del stock total.</p>
      </div>
    `;
    return;
  }

  const {
    entradas = [],
    salidas = [],
    sinCambios = [],
    totalEntradas = 0,
    totalSalidas = 0,
    tieneComparacion = false,
    hayCambios = false,
  } = reporte;

  if (!tieneComparacion) {
    listaCambios.innerHTML = `
      <div class="supervisor-empty">
        <strong>Todavía no hay con qué comparar</strong>
        <p>Hacen falta dos capturas del stock total. Se guarda una cada vez que se envía el stock por WhatsApp desde la pantalla de conteo.</p>
      </div>
    `;
    return;
  }

  listaCambios.innerHTML = `
    <div class="supervisor-summary supervisor-change-summary">
      <div class="supervisor-summary-card supervisor-summary-neutral">
        <span class="supervisor-summary-value">${formatearDiferencia(totalSalidas)}</span>
        <span class="supervisor-summary-label">Salida total</span>
      </div>
      <div class="supervisor-summary-card supervisor-summary-ok">
        <span class="supervisor-summary-value">${formatearDiferencia(totalEntradas)}</span>
        <span class="supervisor-summary-label">Entrada total</span>
      </div>
    </div>
  `;

  if (!hayCambios) {
    const empty = document.createElement("div");
    empty.className = "supervisor-empty";
    empty.innerHTML = `
      <strong>Sin cambios desde la última captura</strong>
      <p>El stock total se mantuvo igual entre las dos últimas capturas.</p>
    `;

    listaCambios.appendChild(empty);
    return;
  }

  const grupos = document.createElement("div");
  grupos.className = "supervisor-change-groups";

  if (salidas.length) {
    grupos.appendChild(
      crearGrupoCambios("SALIDAS", "supervisor-change-group-title-down", salidas),
    );
  }

  if (entradas.length) {
    grupos.appendChild(
      crearGrupoCambios("ENTRADAS", "supervisor-change-group-title-up", entradas),
    );
  }

  if (sinCambios.length) {
    const itemsSinCambios = sinCambios.map((item) => ({
      ...item,
      tipo: "sin_cambio",
    }));

    grupos.appendChild(
      crearGrupoCambios(
        "SIN CAMBIOS",
        "supervisor-change-group-title-neutral",
        itemsSinCambios,
        { plegable: true, abierto: sinCambiosAbierto },
      ),
    );
  }

  listaCambios.appendChild(grupos);
}

export function renderAppVersionBadge(version) {
  const versionNormalizada = String(version || "").trim();

  if (!versionNormalizada) return;

  const versionLabel = versionNormalizada.startsWith("v")
    ? versionNormalizada
    : `v${versionNormalizada}`;

  let badge = document.querySelector("[data-app-version]");

  if (!badge) {
    badge = document.createElement("div");
    badge.className = "app-version-badge";
    badge.dataset.appVersion = "true";
  }

  badge.textContent = versionLabel;

  const target =
    document.querySelector("[data-version-slot]") ||
    document.querySelector("footer") ||
    document.querySelector(".container") ||
    document.body;

  target.appendChild(badge);
}
