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
export function limpiar(img, mapa, caja, corrimiento, contraste = 0.8, radioMm = 1.4) {
  const [x, y, w, h] = caja;
  const extra = 2; // se mira mas alla del casillero para calcular bien el papel
  const g = recortar(img, mapa, [x - extra, y - extra, w + 2 * extra, h + 2 * extra], corrimiento, E);
  // Papel alrededor de cada punto. Maximo y despues minimo ("cierre"): borra los trazos finos de la
  // birome pero conserva el salto de luz de una sombra, que si no pareceria tinta. Con un radio chico (0,7) se
  // borraba el ojo de un 9 finito y quedaba un 1.
  const radio = Math.round(radioMm * E);
  const cierre = extremo(extremo(g.datos, g.ancho, g.alto, radio, 1), g.ancho, g.alto, radio, -1);
  const q = extra * E;
  const escala = 0.8 / contraste; // en una foto lavada la tinta es gris: se mide contra el negro impreso
  const nivel = (i, j) => Math.min(1, Math.max(0, ((1 - g.datos[j * g.ancho + i] / cierre[j * g.ancho + i]) * escala - 0.1) / 0.3));
  // Donde termina el borde impreso de cada lado: desde donde la mediana de la linea ya es papel. Un margen fijo le
  // cortaba la base a los 6 y 8 que tocan el borde.
  const W0 = g.ancho - 2 * q, H0 = g.alto - 2 * q;
  const margen = (largo, punto) => {
    // De adentro hacia afuera: si el papel esta corrido, el borde puede aparecer recien a 0,5 mm.
    for (let k = Math.round(0.75 * E); k >= 0.2 * E; k -= 1) {
      const v = [];
      for (let t = Math.round(largo * 0.1); t < largo * 0.9; t += 1) v.push(punto(t, k));
      if (v.sort((a, b) => a - b)[v.length >> 1] >= 0.12) return k + 1;
    }
    return Math.round(0.2 * E);
  };
  const izq = margen(H0, (t, k) => nivel(q + k, q + t)), der = margen(H0, (t, k) => nivel(q + W0 - 1 - k, q + t));
  const arr = margen(W0, (t, k) => nivel(q + t, q + k)), aba = margen(W0, (t, k) => nivel(q + t, q + H0 - 1 - k));
  const ancho = W0 - izq - der;
  const alto = H0 - arr - aba;
  const tinta = new Float32Array(ancho * alto);
  for (let j = 0; j < alto; j += 1) for (let i = 0; i < ancho; i += 1) tinta[j * ancho + i] = nivel(i + q + izq, j + q + arr);
  // Manchas unidas; se descartan las chicas y los restos del borde.
  const F = Math.round(0.7 * E); // franja del borde: lo que no sale de ahi es resto del casillero impreso
  const buscar = (corte, largoMin, areaMin) => {
    const marca = new Int32Array(tinta.length);
    const manchas = [];
    for (let i = 0; i < tinta.length; i += 1) {
      if (tinta[i] < corte || marca[i]) continue;
      const id = manchas.length + 1;
      const pila = [i];
      const m = { id, n: 0, centro: 0, x0: ancho, x1: 0, y0: alto, y1: 0 };
      marca[i] = id;
      while (pila.length) {
        const p = pila.pop();
        const px = p % ancho;
        const py = (p - px) / ancho;
        m.n += 1;
        if (px >= F && py >= F && px < ancho - F && py < alto - F) m.centro += 1;
        m.x0 = Math.min(m.x0, px); m.x1 = Math.max(m.x1, px); m.y0 = Math.min(m.y0, py); m.y1 = Math.max(m.y1, py);
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
          const X = px + dx, Y = py + dy, v = Y * ancho + X;
          if (X >= 0 && Y >= 0 && X < ancho && Y < alto && !marca[v] && tinta[v] >= corte) { marca[v] = id; pila.push(v); }
        }
      }
      manchas.push(m);
    }
    return { marca, buenas: manchas.filter((m) => m.centro > 0 && Math.max(m.x1 - m.x0, m.y1 - m.y0) + 1 >= largoMin * E && m.n >= areaMin * E * E) };
  };
  const { marca, buenas } = buscar(0.35, 1.1, 0.25);
  // Sin trazos claros pero con algo tenue: no es seguro que este vacio, se pregunta.
  if (!buenas.length) return { cantidad: 0, imagen: null, trazos: 0, tenue: buscar(0.1, 1.5, 0.35).buenas.length > 0 };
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
