import {
  cerrarTecladoConEnter,
  crearFilaProducto,
  escapeHtml,
  leerCantidadInput,
  preguntar,
  validarInputCantidad,
} from "../../ui/renderer.js";
import { sumarStock } from "../../services/inventarioService.js";
import { formatearFechaConteo, formatearStock, normalizarTexto } from "../../utils/format.js";
import { esErrorDeRed } from "./stockBorrador.js";

// "Llego mercaderia": suma lo que llego a un sector sin tocar el resto del stock.
// Si se corta la señal al enviar no se sabe si llego a sumarse: el ingreso queda guardado con su
// id y solo se puede reintentar (Supabase no suma dos veces el mismo id) o descartar.
const CLAVE_INGRESO = "stock-ingreso";

export function leerIngresoSinConfirmar() {
  try {
    const ingreso = JSON.parse(localStorage.getItem(CLAVE_INGRESO));

    return ingreso?.id && ingreso.productos && Array.isArray(ingreso.detalle) ? ingreso : null;
  } catch {
    return null;
  }
}

// Devuelve false si no se pudo escribir.
function guardarIngresoSinConfirmar(ingreso) {
  try {
    if (ingreso) localStorage.setItem(CLAVE_INGRESO, JSON.stringify(ingreso));
    else localStorage.removeItem(CLAVE_INGRESO);

    return true;
  } catch {
    return false;
  }
}

// crypto.randomUUID no existe si la pagina no es https (ej. probando por la red local).
function crearId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  return [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

// obtenerDatos: { productos, sectores, empleados, empleado, sector, idsBarriles }
// antesDeSumar(sectorId): envia lo pendiente de ese sector; false si no se pudo.
// alSumar({ sector_id, sector_nombre, productos }): se guardo bien.
export function configurarMercaderia({ obtenerDatos, antesDeSumar, alSumar, dialogoPregunta }) {
  const dialogo = document.getElementById("dialogo-mercaderia");
  const btnAbrir = document.getElementById("btn-mercaderia");

  if (!dialogo || !btnAbrir) return;

  const formulario = document.getElementById("mercaderia-formulario");
  const sinConfirmar = document.getElementById("mercaderia-sin-confirmar");
  const selectEmpleado = document.getElementById("mercaderia-empleado");
  const selectSector = document.getElementById("mercaderia-sector");
  const buscador = document.getElementById("buscar-mercaderia");
  const lista = document.getElementById("mercaderia-productos");
  const vacio = document.getElementById("mercaderia-vacio");
  const aviso = document.getElementById("mercaderia-aviso");
  const btnSumar = document.getElementById("btn-sumar-mercaderia");
  const btnCerrar = document.getElementById("btn-cerrar-mercaderia");
  let datos = null;
  let enviando = false;

  cerrarTecladoConEnter(buscador);

  function mostrarAviso(texto = "") {
    aviso.textContent = texto;
    aviso.hidden = !texto;
  }

  function opciones(items, elegido) {
    return (
      '<option value="">Elegí…</option>' +
      items
        .map(
          ({ valor, texto }) =>
            `<option value="${escapeHtml(valor)}"${String(valor) === String(elegido) ? " selected" : ""}>${escapeHtml(texto)}</option>`,
        )
        .join("")
    );
  }

  const inputsCargados = () =>
    [...lista.querySelectorAll("input[data-id]")].filter((input) => input.value.trim() !== "");

  // Se ve lo que coincide con la busqueda y siempre lo que ya tiene cantidad.
  function filtrar() {
    const texto = normalizarTexto(buscador.value);
    let coincidencias = 0;

    lista.querySelectorAll(".producto-fila").forEach((fila) => {
      const coincide = Boolean(texto) && fila.dataset.nombre.includes(texto);

      if (coincide) coincidencias += 1;
      // Lo buscado va primero: abajo de lo ya cargado lo taparia el teclado.
      fila.classList.toggle("coincide", coincide);
      fila.hidden = !coincide && !fila.querySelector("input").value.trim();
    });

    vacio.textContent = texto
      ? `No hay ningún producto con "${buscador.value.trim()}".`
      : "Buscá cada producto que llegó y poné cuántos son.";
    vacio.hidden = texto ? coincidencias > 0 : inputsCargados().length > 0;
  }

  function mostrarSinConfirmar(ingreso) {
    formulario.hidden = Boolean(ingreso);
    sinConfirmar.hidden = !ingreso;
    btnSumar.hidden = Boolean(ingreso);

    if (!ingreso) {
      sinConfirmar.innerHTML = "";
      return;
    }

    sinConfirmar.innerHTML = `
      <p><strong>Se cortó la señal y no sabemos si se llegó a sumar.</strong>
        Tocá Reintentar cuando tengas internet: nunca se suma dos veces.</p>
      <p>${escapeHtml(ingreso.sector_nombre)}, ${escapeHtml(ingreso.empleado)}, ${escapeHtml(formatearFechaConteo(ingreso.creado))}</p>
      <ul class="pregunta-lista">${ingreso.detalle.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
      <div class="pregunta-acciones">
        <button type="button" class="pregunta-principal" data-accion="reintentar-ingreso">Reintentar</button>
        <button type="button" data-accion="descartar-ingreso">Descartar</button>
      </div>
      <p class="consulta-nota">Si ya contaron ese sector después, descartalo: el conteo ya lo incluye.</p>
    `;
  }

  function abrir() {
    datos = obtenerDatos();
    mostrarAviso();
    selectEmpleado.innerHTML = opciones(
      datos.empleados.map((nombre) => ({ valor: nombre, texto: nombre })),
      datos.empleado,
    );
    selectSector.innerHTML = opciones(
      datos.sectores.map(({ id, nombre }) => ({ valor: id, texto: nombre })),
      datos.sector,
    );
    buscador.value = "";
    lista.replaceChildren(
      ...datos.productos.map((producto) =>
        crearFilaProducto(producto, {
          onInput: () => {
            mostrarAviso();
            filtrar();
          },
        }),
      ),
    );
    filtrar();
    mostrarSinConfirmar(leerIngresoSinConfirmar());
    dialogo.showModal();
  }

  function marcarEnviando(activo) {
    enviando = activo;
    btnSumar.textContent = activo ? "Sumando…" : "Sumar al stock";
    dialogo.querySelectorAll("button, input, select").forEach((control) => {
      control.disabled = activo;
    });
  }

  async function enviar(ingreso) {
    // Se guarda antes de enviar: si cierran la app en el medio, tampoco se pierde.
    if (!guardarIngresoSinConfirmar(ingreso)) {
      mostrarAviso("Este celular no deja guardar datos: no se puede sumar sin riesgo de repetir.");
      return;
    }

    marcarEnviando(true);
    mostrarAviso();

    try {
      if (!(await antesDeSumar(ingreso.sector_id))) {
        // Todavia no se envio nada: se puede seguir editando si el formulario esta a la vista.
        if (!formulario.hidden) guardarIngresoSinConfirmar(null);
        mostrarAviso(
          `Hay un conteo de ${ingreso.sector_nombre} sin enviar: esperá a que salga y probá de nuevo.`,
        );
        return;
      }

      await sumarStock(ingreso);
      guardarIngresoSinConfirmar(null);
      dialogo.close();
      alSumar(ingreso);
    } catch (error) {
      console.error(error);

      if (esErrorDeRed(error)) {
        mostrarSinConfirmar(ingreso);
        return;
      }

      // Supabase lo rechazo: no se sumo nada. Se puede corregir.
      guardarIngresoSinConfirmar(null);
      mostrarSinConfirmar(null);
      mostrarAviso(error?.message || "No se pudo sumar. Probá de nuevo.");
    } finally {
      marcarEnviando(false);
    }
  }

  function validar() {
    if (!selectEmpleado.value || !selectSector.value) return "Elegí empleado y sector.";
    if (navigator.onLine === false) return "Sin internet no se puede sumar. Probá cuando vuelva la señal.";

    const cargados = inputsCargados();
    const invalido = cargados.find((input) => !validarInputCantidad(input));

    if (invalido) return `No se entiende «${invalido.value}». Corregilo para sumar.`;
    if (!cargados.some((input) => leerCantidadInput(input) > 0)) return "Cargá cuánto llegó de cada producto.";

    const esCamara =
      normalizarTexto(selectSector.selectedOptions[0].textContent) === "camara";

    if (!esCamara && cargados.some((input) => datos.idsBarriles.has(input.dataset.id))) {
      return "Los barriles se cuentan en Cámara: elegí ese sector para sumarlos.";
    }

    const sinSector =
      !esCamara && cargados.find((input) => datos.idsSinSector.has(input.dataset.id));

    if (sinSector) {
      const nombre = sinSector.closest(".producto-fila").querySelector(".producto-nombre");

      return `${nombre.firstChild.textContent.trim()} no va por sector: se suma aparte, eligiendo Cámara.`;
    }

    return "";
  }

  async function sumar() {
    const problema = validar();

    if (problema) {
      mostrarAviso(problema);
      return;
    }

    const cargados = inputsCargados()
      .map((input) => ({
        id: input.dataset.id,
        cantidad: leerCantidadInput(input),
        nombre: datos.productos.find(({ id }) => String(id) === input.dataset.id).nombre,
        unidad: input.dataset.unidad,
      }))
      .filter(({ cantidad }) => cantidad > 0);
    const ingreso = {
      id: crearId(),
      sector_id: selectSector.value,
      sector_nombre: selectSector.selectedOptions[0].textContent,
      empleado: selectEmpleado.value,
      productos: Object.fromEntries(cargados.map(({ id, cantidad }) => [id, cantidad])),
      detalle: cargados.map(
        ({ nombre, cantidad, unidad }) => `${nombre}: +${formatearStock(cantidad, unidad)}`,
      ),
      creado: new Date().toISOString(),
    };
    const accion = await preguntar(dialogoPregunta, {
      titulo: `Sumar a ${ingreso.sector_nombre}`,
      texto: "Se suma a lo que ya había. El resto del sector no cambia.",
      lista: ingreso.detalle,
      acciones: [
        { accion: "sumar", texto: "Sumar", principal: true },
        { accion: "revisar", texto: "Revisar" },
      ],
    });

    if (accion === "sumar") await enviar(ingreso);
  }

  btnAbrir.addEventListener("click", abrir);
  btnSumar.addEventListener("click", sumar);
  btnCerrar.addEventListener("click", () => dialogo.close());
  buscador.addEventListener("input", filtrar);
  dialogo.addEventListener("cancel", (event) => {
    if (enviando) event.preventDefault();
  });
  dialogo.addEventListener("close", () => lista.replaceChildren());

  sinConfirmar.addEventListener("click", (event) => {
    const accion = event.target.closest("[data-accion]")?.dataset.accion;

    if (accion === "reintentar-ingreso") enviar(leerIngresoSinConfirmar());

    if (accion === "descartar-ingreso") {
      guardarIngresoSinConfirmar(null);
      mostrarSinConfirmar(null);
      mostrarAviso();
    }
  });
}
