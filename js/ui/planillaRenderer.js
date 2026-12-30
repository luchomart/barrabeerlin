import { qrcode } from "../vendor/qrcode.js";
import { escapeHtml } from "./renderer.js";

const REGLAS = [
  "Contá todo desde cero, no copies el conteo anterior.",
  "Un número por casillero, grande y con birome oscura.",
  "Si no hay, dejalo vacío: vale 0.",
  "Si te equivocás, tachá todo el casillero y escribí el número al lado.",
  "Poné tu nombre y la fecha.",
  "<strong>Esta hoja no guarda nada:</strong> pasá los números a la app y <strong>tocá Guardar</strong>.",
];

const CASILLEROS_ENTEROS = 3;
const CASILLEROS_DECIMALES = 2;

// SVG y no una imagen: sale nitido a cualquier tamaño y el navegador siempre lo imprime
// (los fondos de CSS suele sacarlos).
export function renderQr(texto) {
  const qr = qrcode(0, "M");
  qr.addData(texto, "Alphanumeric");
  qr.make();

  const lado = qr.getModuleCount();
  let trazo = "";

  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      if (qr.isDark(y, x)) trazo += `M${x} ${y}h1v1h-1z`;
    }
  }

  // Margen blanco de 4 modulos: sin eso algunos lectores no lo encuentran.
  return `<svg class="planilla-qr" viewBox="-4 -4 ${lado + 8} ${lado + 8}" shape-rendering="crispEdges" aria-hidden="true"><path d="${trazo}"/></svg>`;
}

function renderItem({ tipo, nombre, producto }) {
  if (tipo === "categoria") return `<h2 class="planilla-categoria">${escapeHtml(nombre)}</h2>`;

  if (tipo === "nota") {
    return `<p class="planilla-nota"><strong>No hace falta contarlos siempre.</strong> Vacío: queda como estaba. Si no hay más, poné 0.</p>`;
  }

  const casilleros = (cantidad) => "<i></i>".repeat(cantidad);
  const decimales = producto.permite_decimales ? `<b>,</b>${casilleros(CASILLEROS_DECIMALES)}` : "";

  return `
    <div class="planilla-fila">
      <span>${escapeHtml(producto.nombre)}</span>
      ${casilleros(CASILLEROS_ENTEROS)}${decimales}
    </div>`;
}

function renderCarilla(carilla) {
  const sector = escapeHtml(carilla.sector);
  const numero = `${carilla.numero} de ${carilla.total}`;
  const fecha = carilla.fecha.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return `
    <section class="planilla">
      ${["ai", "ad", "bi", "bd"].map((esquina) => `<div class="planilla-marca planilla-marca-${esquina}"></div>`).join("")}
      <header>
        <div>
          <h1>${sector} <small>${numero}</small></h1>
          <p class="planilla-datos"><span>Nombre</span><span>Fecha</span></p>
          <ol>${REGLAS.map((regla) => `<li>${regla}</li>`).join("")}</ol>
        </div>
        ${renderQr(carilla.qr)}
      </header>
      <div class="planilla-columnas">
        ${carilla.columnas.map((items) => `<div>${items.map(renderItem).join("")}</div>`).join("")}
      </div>
      <p class="planilla-pie">${sector} · ${numero} · Impresa el ${fecha}</p>
    </section>`;
}

export function renderPlanillas(contenedor, carillas) {
  contenedor.innerHTML = carillas.map(renderCarilla).join("");
}
