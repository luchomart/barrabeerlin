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

const casilleros = (cantidad) => "<i></i>".repeat(cantidad);

function renderItem({ tipo, nombre, producto, sectores: enSectores }, sectores) {
  if (tipo === "categoria") {
    // Con varios sectores, cada titulo repite cual es cada grupo de casilleros.
    const nombres =
      sectores.length > 1
        ? `<div class="planilla-grupos">${sectores.map((s) => `<small>${escapeHtml(s.nombre)}</small>`).join("")}</div>`
        : "";

    return `<h2 class="planilla-categoria"><span>${escapeHtml(nombre)}</span>${nombres}</h2>`;
  }

  if (tipo === "nota") {
    return `<p class="planilla-nota"><strong>No hace falta contarlos siempre.</strong> Vacío: queda como estaba. Si no hay más, poné 0.</p>`;
  }

  const decimales = producto.permite_decimales ? `<b>,</b>${casilleros(CASILLEROS_DECIMALES)}` : "";
  const grupo = `<div>${casilleros(CASILLEROS_ENTEROS)}${decimales}</div>`;

  return `
    <div class="planilla-fila${producto.permite_decimales ? " planilla-decimal" : ""}">
      <span>${escapeHtml(producto.nombre)}</span>
      <div class="planilla-grupos">${grupo.repeat(enSectores)}</div>
    </div>`;
}

function renderCarilla(carilla) {
  const { sectores } = carilla;
  const nombre = escapeHtml(carilla.nombre);
  const numero = `${carilla.numero} de ${carilla.total}`;

  return `
    <section class="planilla${sectores.length > 1 ? " planilla-doble" : ""}">
      ${["ai", "ad", "bi", "bd"].map((esquina) => `<div class="planilla-marca planilla-marca-${esquina}"></div>`).join("")}
      <header>
        <div>
          <h1>${nombre} <small>${numero}</small></h1>
          <p class="planilla-datos"><span>Nombre</span><span>Fecha</span></p>
          <ol>${REGLAS.map((regla) => `<li>${regla}</li>`).join("")}</ol>
        </div>
        ${renderQr(carilla.qr)}
      </header>
      <div class="planilla-columnas">
        ${carilla.columnas.map((items) => `<div>${items.map((item) => renderItem(item, sectores)).join("")}</div>`).join("")}
      </div>
      <p class="planilla-pie">${nombre} · ${numero}</p>
    </section>`;
}

export function renderPlanillas(contenedor, carillas) {
  contenedor.innerHTML = carillas.map(renderCarilla).join("");
}
