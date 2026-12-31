// Lee digitos con las redes de exportar.py. JS puro, sin dependencias: sirve igual en Node y en el navegador.
const RARO = 10;

export function abrirRedes(buffer) {
  const largo = new DataView(buffer).getUint32(0, true);
  const cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, largo)));
  const base = 4 + largo;
  return cab.redes.map((red) => red.map((c) => {
    if (c.t === "mitad") return c;
    const porSalida = c.entra * (c.t === "conv" ? 9 : 1);
    const q = new Int8Array(buffer, base + c.w, c.sale * porSalida);
    const f = new Float32Array(buffer, base + c.f, c.sale);
    const pesos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i += 1) pesos[i] = q[i] * f[Math.floor(i / porSalida)];
    return { ...c, pesos, suma: new Float32Array(buffer, base + c.b, c.sale) };
  }));
}

function conv(x, lado, { entra, sale, pesos, suma }) {
  const n = lado + 2; // un pixel de borde en cero alrededor
  const p = new Float32Array(entra * n * n);
  for (let c = 0; c < entra; c += 1) for (let y = 0; y < lado; y += 1) {
    p.set(x.subarray((c * lado + y) * lado, (c * lado + y + 1) * lado), (c * n + y + 1) * n + 1);
  }
  const out = new Float32Array(sale * lado * lado);
  for (let s = 0; s < sale; s += 1) {
    const o0 = s * lado * lado;
    for (let c = 0; c < entra; c += 1) {
      const k = (s * entra + c) * 9;
      const a = pesos[k], b = pesos[k + 1], d = pesos[k + 2], e = pesos[k + 3], f = pesos[k + 4], g = pesos[k + 5], h = pesos[k + 6], i = pesos[k + 7], j = pesos[k + 8];
      for (let y = 0; y < lado; y += 1) {
        let q = (c * n + y) * n;
        let o = o0 + y * lado;
        for (let t = 0; t < lado; t += 1, q += 1, o += 1) {
          out[o] += a * p[q] + b * p[q + 1] + d * p[q + 2] + e * p[q + n] + f * p[q + n + 1] + g * p[q + n + 2] + h * p[q + 2 * n] + i * p[q + 2 * n + 1] + j * p[q + 2 * n + 2];
        }
      }
    }
    for (let o = o0; o < o0 + lado * lado; o += 1) out[o] = Math.max(0, out[o] + suma[s]);
  }
  return out;
}

function mitad(x, lado) {
  const m = lado / 2, canales = x.length / (lado * lado);
  const out = new Float32Array(canales * m * m);
  for (let c = 0, o = 0; c < canales; c += 1) for (let y = 0; y < m; y += 1) for (let t = 0; t < m; t += 1, o += 1) {
    const q = (c * lado + 2 * y) * lado + 2 * t;
    out[o] = Math.max(x[q], x[q + 1], x[q + lado], x[q + lado + 1]);
  }
  return out;
}

function probabilidades(red, imagen) {
  let tope = 0.2; // la tinta mas fuerte siempre vale 1
  for (const v of imagen) tope = Math.max(tope, v);
  let x = Float32Array.from(imagen, (v) => v / tope), lado = 28;
  red.forEach((capa, n) => {
    if (capa.t === "conv") x = conv(x, lado, capa);
    else if (capa.t === "mitad") { x = mitad(x, lado); lado /= 2; } else {
      const out = new Float32Array(capa.sale);
      for (let s = 0; s < capa.sale; s += 1) {
        let v = capa.suma[s];
        for (let e = 0, k = s * capa.entra; e < capa.entra; e += 1, k += 1) v += x[e] * capa.pesos[k];
        out[s] = n < red.length - 1 ? Math.max(0, v) : v;
      }
      x = out;
    }
  });
  const mayor = Math.max(...x);
  const e = Array.from(x, (v) => Math.exp(v - mayor));
  const total = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / total);
}

// Igual que grid_sample de PyTorch con [[1, a, 0], [0, 1, 0]]: el digito apenas inclinado.
function inclinar(im, a) {
  if (!a) return im;
  const out = new Float32Array(784);
  for (let y = 0; y < 28; y += 1) for (let x = 0; x < 28; x += 1) {
    const u = x + a * (y - 13.5), u0 = Math.floor(u), t = u - u0;
    const en = (k) => (k >= 0 && k < 28 ? im[y * 28 + k] : 0);
    out[y * 28 + x] = en(u0) * (1 - t) + en(u0 + 1) * t;
  }
  return out;
}

// Devuelve { digito: 0-9 | null, confianza, acuerdo }. `acuerdo` = parte de las miradas que coinciden.
export function leerDigito(redes, imagen, giros = [-0.12, 0, 0.12]) {
  const votos = giros.flatMap((a) => { const im = inclinar(imagen, a); return redes.map((r) => probabilidades(r, im)); });
  const media = votos[0].map((_, k) => votos.reduce((s, v) => s + v[k], 0) / votos.length);
  const mejor = (p) => p.indexOf(Math.max(...p));
  const k = mejor(media);
  return { digito: k === RARO ? null : k, confianza: media[k], acuerdo: votos.filter((v) => mejor(v) === k).length / votos.length };
}

// Elegido con CVL "prueba": con 0,9, en CVL "final" quedo mal sin avisar 1 de cada 290 digitos de gente desconocida.
export const UMBRAL = 0.9;

// Un numero de uno a tres casilleros. `celdas`: lo que devuelve limpiar() para cada uno, de izquierda a derecha.
// Devuelve { texto, motivo, digitos }: texto "" = vacio, texto null = hay que preguntar (motivo dice por que).
export function leerNumero(redes, celdas, umbral = UMBRAL) {
  const llenos = celdas.map((c) => Boolean(c.imagen));
  if (celdas.some((c) => c.tenue)) return { texto: null, motivo: "tenue", digitos: [] };
  if (!llenos.some(Boolean)) return { texto: "", motivo: null, digitos: [] };
  const digitos = celdas.filter((c) => c.imagen).map((c) => leerDigito(redes, c.imagen));
  const preguntar = (motivo) => ({ texto: null, motivo, digitos });
  if (!llenos.at(-1) || llenos.some((v, i) => v && llenos[i + 1] === false)) return preguntar("corrido");
  if (digitos.some((d) => d.digito === null)) return preguntar("raro");
  if (digitos.some((d) => d.confianza < umbral || d.acuerdo < 1)) return preguntar("dudoso");
  return { texto: digitos.map((d) => d.digito).join(""), motivo: null, digitos };
}

// Casillero ½ (ya viene impreso, por eso vacio tiene algo de tinta). true, false o null = preguntar.
export function leerMedio(celda) {
  if (celda.cantidad < 5.5) return false;
  return celda.cantidad > 8 && celda.cantidad < 14 ? true : null; // garabateado: puede ser un tachado
}
