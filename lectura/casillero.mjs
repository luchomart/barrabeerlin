// Limpia un casillero y lo deja como espera el lector: 28x28, tinta en blanco sobre negro, centrada.
import { recortar } from "./geometria.mjs";
const E = 8; // pixeles por mm

// Maximo (signo 1) o minimo (signo -1) de los alrededores.
function extremo(d, w, h, r, signo) {
  const pasar = (src, horizontal) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      let m = -Infinity;
      for (let k = -r; k <= r; k += 1) {
        const X = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x;
        const Y = horizontal ? y : Math.min(h - 1, Math.max(0, y + k));
        m = Math.max(m, signo * src[Y * w + X]);
      }
      out[y * w + x] = signo * m;
    }
    return out;
  };
  return pasar(pasar(d, true), false);
}

// Devuelve { cantidad: mm2 de tinta, imagen: Float32Array(784) | null, trazos }.
export function limpiar(img, mapa, caja, corrimiento, radioMm = 0.7) {
  const [x, y, w, h] = caja;
  const margen = 0.55; // deja afuera el borde impreso
  const extra = 2; // se mira mas alla del casillero para calcular bien el papel
  const g = recortar(img, mapa, [x + margen - extra, y + margen - extra, w - 2 * margen + 2 * extra, h - 2 * margen + 2 * extra], corrimiento, E);
  // Papel alrededor de cada punto. Maximo y despues minimo ("cierre"): borra los trazos finos de la
  // birome pero conserva el salto de luz de una sombra, que si no pareceria tinta.
  const radio = Math.round(radioMm * E);
  const cierre = extremo(extremo(g.datos, g.ancho, g.alto, radio, 1), g.ancho, g.alto, radio, -1);
  const q = extra * E;
  const ancho = g.ancho - 2 * q;
  const alto = g.alto - 2 * q;
  const tinta = new Float32Array(ancho * alto);
  for (let j = 0; j < alto; j += 1) for (let i = 0; i < ancho; i += 1) {
    const p = (j + q) * g.ancho + i + q;
    tinta[j * ancho + i] = Math.min(1, Math.max(0, (1 - g.datos[p] / cierre[p] - 0.1) / 0.3));
  }
  // Manchas unidas; se descartan las chicas y los restos finos del borde.
  const marca = new Int32Array(tinta.length);
  const manchas = [];
  for (let i = 0; i < tinta.length; i += 1) {
    if (tinta[i] < 0.35 || marca[i]) continue;
    const id = manchas.length + 1;
    const pila = [i];
    const m = { id, n: 0, x0: ancho, x1: 0, y0: alto, y1: 0 };
    marca[i] = id;
    while (pila.length) {
      const p = pila.pop();
      const px = p % ancho;
      const py = (p - px) / ancho;
      m.n += 1; m.x0 = Math.min(m.x0, px); m.x1 = Math.max(m.x1, px); m.y0 = Math.min(m.y0, py); m.y1 = Math.max(m.y1, py);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
        const X = px + dx, Y = py + dy, q = Y * ancho + X;
        if (X >= 0 && Y >= 0 && X < ancho && Y < alto && !marca[q] && tinta[q] >= 0.35) { marca[q] = id; pila.push(q); }
      }
    }
    manchas.push(m);
  }
  const buenas = manchas.filter((m) => {
    const W = m.x1 - m.x0 + 1, H = m.y1 - m.y0 + 1;
    const borde = (m.x0 === 0 && m.x1 < 0.7 * E) || (m.x1 === ancho - 1 && m.x0 > ancho - 0.7 * E) || (m.y0 === 0 && m.y1 < 0.7 * E) || (m.y1 === alto - 1 && m.y0 > alto - 0.7 * E);
    return !borde && Math.max(W, H) >= 1.1 * E && m.n >= 0.25 * E * E;
  });
  if (!buenas.length) return { cantidad: 0, imagen: null, trazos: 0 };
  const ids = new Set(buenas.map((m) => m.id));
  const x0 = Math.min(...buenas.map((m) => m.x0)), x1 = Math.max(...buenas.map((m) => m.x1)) + 1;
  const y0 = Math.min(...buenas.map((m) => m.y0)), y1 = Math.max(...buenas.map((m) => m.y1)) + 1;
  // Se conserva la tinta suave pegada a las manchas buenas.
  const limpia = tinta.map((v, i) => (ids.has(marca[i]) || !marca[i] ? v : 0));
  const lado = Math.max(x1 - x0, y1 - y0) / 20;
  const chica = new Float32Array(784);
  let sx = 0, sy = 0, s = 0;
  const muestra = (cx, cy) => {
    let v = 0;
    for (let a = 0; a < 3; a += 1) for (let b = 0; b < 3; b += 1) {
      const X = Math.floor(cx + ((a - 1) / 3) * lado), Y = Math.floor(cy + ((b - 1) / 3) * lado);
      if (X >= x0 && X < x1 && Y >= y0 && Y < y1) v += limpia[Y * ancho + X];
    }
    return v / 9;
  };
  const armar = (ox, oy) => {
    for (let j = 0; j < 28; j += 1) for (let i = 0; i < 28; i += 1) chica[j * 28 + i] = muestra((x0 + x1) / 2 + (i - 13.5 - ox) * lado, (y0 + y1) / 2 + (j - 13.5 - oy) * lado);
  };
  armar(0, 0);
  for (let i = 0; i < 784; i += 1) { s += chica[i]; sx += chica[i] * (i % 28); sy += chica[i] * Math.floor(i / 28); }
  armar(13.5 - sx / s, 13.5 - sy / s);
  return { cantidad: buenas.reduce((t, m) => t + m.n, 0) / (E * E), imagen: chica, trazos: buenas.length, ancho: (x1 - x0) / E, alto: (y1 - y0) / E };
}
