// Endereza la foto de una planilla y ubica cada casillero. JS puro: sirve igual en Node y en el navegador.
// Las posiciones de la hoja van en mm; las de la foto, en pixeles.

export const MARCAS = [[9.5, 9.5], [200.5, 9.5], [200.5, 286.5], [9.5, 286.5]];

// Homografia por minimos cuadrados: pares [[xmm, ymm], [xpx, ypx]], 4 o mas.
export function homografia(pares) {
  const A = Array.from({ length: 8 }, () => new Float64Array(9));
  const sumar = (f) => {
    for (let i = 0; i < 8; i += 1) for (let j = 0; j < 9; j += 1) A[i][j] += f[i] * f[j];
  };
  pares.forEach(([[x0, y0], [u, v]]) => {
    const x = x0 / 100;
    const y = y0 / 100;
    sumar([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    sumar([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let i = 0; i < 8; i += 1) {
    let p = i;
    for (let k = i + 1; k < 8; k += 1) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    for (let k = 0; k < 8; k += 1) {
      if (k === i) continue;
      const f = A[k][i] / A[i][i];
      for (let j = i; j < 9; j += 1) A[k][j] -= f * A[i][j];
    }
  }
  const h = A.map((fila, i) => fila[8] / fila[i]);
  return (x0, y0) => {
    const x = x0 / 100;
    const y = y0 / 100;
    const w = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
}

// Imagen en grises con el promedio de cualquier zona al instante (imagen integral).
export class Gris {
  constructor(datos, ancho, alto) {
    Object.assign(this, { datos, ancho, alto });
    this.integral = new Float64Array((ancho + 1) * (alto + 1));
    for (let y = 0; y < alto; y += 1) {
      let fila = 0;
      for (let x = 0; x < ancho; x += 1) {
        fila += datos[y * ancho + x];
        this.integral[(y + 1) * (ancho + 1) + x + 1] = this.integral[y * (ancho + 1) + x + 1] + fila;
      }
    }
  }

  promedio(cx, cy, r) {
    const x0 = Math.max(0, Math.round(cx - r));
    const y0 = Math.max(0, Math.round(cy - r));
    const x1 = Math.min(this.ancho, Math.round(cx + r) + 1);
    const y1 = Math.min(this.alto, Math.round(cy + r) + 1);
    if (x1 <= x0 || y1 <= y0) return 255;
    const w = this.ancho + 1;
    const I = this.integral;
    return (I[y1 * w + x1] - I[y0 * w + x1] - I[y1 * w + x0] + I[y0 * w + x0]) / ((x1 - x0) * (y1 - y0));
  }

  en(x, y) {
    const x0 = Math.min(this.ancho - 2, Math.max(0, Math.floor(x)));
    const y0 = Math.min(this.alto - 2, Math.max(0, Math.floor(y)));
    const a = Math.min(1, Math.max(0, x - x0));
    const b = Math.min(1, Math.max(0, y - y0));
    const i = y0 * this.ancho + x0;
    const d = this.datos;
    return (d[i] * (1 - a) + d[i + 1] * a) * (1 - b) + (d[i + this.ancho] * (1 - a) + d[i + this.ancho + 1] * a) * b;
  }

  // Cuanto mas oscuro que su entorno: la sombra oscurece todo por igual y se cancela.
  tinta(x, y, r) {
    return Math.max(0, 1 - this.en(x, y) / (this.promedio(x, y, r) + 1));
  }
}

// Busca el cuadrado negro de 5 mm mas parecido cerca de donde deberia estar.
function buscarMarca(img, [cx, cy], pxmm, radioMm) {
  const lado = 5 * pxmm;
  const m = lado / 2;
  let mejor = null;
  const nota = (x, y) => {
    const dentro = img.promedio(x, y, m * 0.8);
    const r = m * 0.35;
    const d = m * 1.75;
    // Los cuatro lados tienen que ser papel: descarta sombras, letras y la mesa.
    const fuera = Math.min(
      img.promedio(x - d, y, r), img.promedio(x + d, y, r), img.promedio(x, y - d, r), img.promedio(x, y + d, r),
    );
    return (fuera - dentro) / (fuera + 8);
  };
  const paso = Math.max(1, lado / 10);
  const R = radioMm * pxmm;
  for (let y = cy - R; y <= cy + R; y += paso) {
    for (let x = cx - R; x <= cx + R; x += paso) {
      if (x < 0 || y < 0 || x >= img.ancho || y >= img.alto) continue;
      const n = nota(x, y);
      if (!mejor || n > mejor.nota) mejor = { nota: n, x, y };
    }
  }
  if (!mejor) return null;
  // Centro fino: baricentro de lo oscuro.
  for (let vuelta = 0; vuelta < 3; vuelta += 1) {
    const corte = (img.promedio(mejor.x, mejor.y, m * 0.6) + img.promedio(mejor.x, mejor.y, m * 2.2)) / 2;
    let sx = 0, sy = 0, n = 0;
    for (let y = mejor.y - m * 1.5; y <= mejor.y + m * 1.5; y += 1) {
      for (let x = mejor.x - m * 1.5; x <= mejor.x + m * 1.5; x += 1) {
        if (img.en(x, y) < corte) { sx += x; sy += y; n += 1; }
      }
    }
    if (n) { mejor.x = sx / n; mejor.y = sy / n; }
  }
  return mejor;
}

// qr: esquinas en la foto [arriba-izq, arriba-der, abajo-der, abajo-izq]; qrMm: { x, y, lado } del simbolo.
export function ubicarHoja(img, qr, qrMm) {
  const { x, y, lado } = qrMm;
  const pares = [[x, y], [x + lado, y], [x + lado, y + lado], [x, y + lado]].map((mm, i) => [mm, qr[i]]);
  const pxmm = Math.hypot(qr[1][0] - qr[0][0], qr[1][1] - qr[0][1]) / lado;
  const marcas = [];
  let halladas = 0;
  // De la mas cercana al QR a la mas lejana: cada una corrige la prediccion de la siguiente.
  [[1, 5], [0, 14], [2, 30], [3, 22]].forEach(([i, radio]) => {
    const mapa = homografia(pares);
    // La marca pegada al QR dice cuan negro es el negro en esta foto; las demas se comparan con ella.
    const minimo = Math.max(0.12, 0.45 * (marcas[1]?.nota ?? 0.8));
    // Con el papel curvado la prediccion puede errar varios cm: si no aparece, se busca mas lejos.
    let marca = null;
    for (const veces of [1, 2, 3]) {
      marca = buscarMarca(img, mapa(...MARCAS[i]), pxmm, radio * veces);
      if (marca?.nota > minimo) break;
    }
    marcas[i] = marca;
    if (marca?.nota > minimo) {
      halladas += 1;
      // Una marca pesa mas que las esquinas del QR, que estan todas juntas.
      for (let k = 0; k < 3; k += 1) pares.push([MARCAS[i], [marca.x, marca.y]]);
    }
  });
  // Cuanto se despega el negro impreso del papel (1 = negro perfecto). En una foto lavada baja mucho.
  const notas = marcas.filter((m) => m && m.nota > 0.12).map((m) => m.nota).sort((a, b) => a - b);
  const contraste = notas.length ? notas[notas.length >> 1] : 0;
  return { mapa: homografia(pares), pxmm, marcas, halladas, contraste };
}

// El papel nunca esta plano: corre, estira e inclina cada grupo de casilleros hasta que sus bordes impresos coincidan.
// Devuelve el corrimiento (sirve de inicio para el grupo de abajo), que tan bien calzo y las `cajas` ya en su lugar.
export function ajustarGrupo(img, mapa, pxmm, cajas, inicio = [0, 0]) {
  const puntos = [];
  cajas.forEach(([x, y, w, h]) => {
    for (let t = 0.1; t < 0.95; t += 0.1) {
      puntos.push([x + w * t, y + 0.12], [x + w * t, y + h - 0.12], [x + 0.12, y + h * t], [x + w - 0.12, y + h * t]);
    }
  });
  const centro = (cajas[0][0] + cajas.at(-1)[0] + cajas.at(-1)[2]) / 2;
  const nota = (dx, dy, estira = 1, inclina = 0) =>
    puntos.reduce((s, [x, y]) => {
      const [u, v] = mapa(centro + (x - centro) * estira + dx, y + dy + (x - centro) * inclina);
      return s + Math.min(0.35, img.tinta(u, v, pxmm * 2.5));
    }, 0) / puntos.length - 0.004 * Math.hypot(dx - inicio[0], dy - inicio[1]) - 0.1 * Math.abs(estira - 1) - 0.1 * Math.abs(inclina);
  let mejor = { dx: inicio[0], dy: inicio[1], estira: 1, inclina: 0, nota: -1 };
  const probar = (dx, dy, estira, inclina) => {
    const n = nota(dx, dy, estira, inclina);
    if (n > mejor.nota) mejor = { dx, dy, estira, inclina, nota: n };
  };
  [[2.4, 0.3], [0.3, 0.1]].forEach(([rango, paso]) => {
    const { dx: cx, dy: cy } = mejor;
    for (let dy = -rango; dy <= rango + 1e-6; dy += paso) {
      for (let dx = -rango; dx <= rango + 1e-6; dx += paso) probar(cx + dx, cy + dy, 1, 0);
    }
  });
  // Un casillero solo (el ½) no alcanza para saber si la hoja se estiro.
  for (let vuelta = 0; vuelta < 2 && cajas.length > 1; vuelta += 1) {
    const m = mejor;
    for (let e = 0.93; e <= 1.0701; e += 0.01) for (let k = -12; k <= 12; k += 2) probar(m.dx + k / 10, m.dy, e, m.inclina);
    const q = mejor;
    for (let i = -0.05; i <= 0.0501; i += 0.01) for (let k = -6; k <= 6; k += 1) probar(q.dx, q.dy + k / 10, q.estira, i);
  }
  return {
    ...mejor,
    cajas: cajas.map(([x, y, w, h]) => {
      const medio = x + w / 2 - centro;
      const ancho = w * mejor.estira;
      return [centro + medio * mejor.estira + mejor.dx - ancho / 2, y + mejor.dy + medio * mejor.inclina, ancho, h];
    }),
  };
}

// Avisa si conviene sacar la foto de nuevo, antes de leer nada. null = sirve. `grupos`: lo que devolvio ajustarGrupo.
export function problemaDeFoto(img, mapa, pxmm, contraste, grupos) {
  if (contraste < 0.45) return "lavada";
  // Los casilleros no estan donde deberian: hoja doblada o esquinas que no se ven. Bien ubicada da 0,35 o mas; mal, 0,2.
  const calces = grupos.map(({ nota }) => nota / contraste).sort((a, b) => a - b);
  if (calces[calces.length >> 1] < 0.27) return "doblada";
  if (nitidez(img, mapa, pxmm, contraste, grupos) < 0.27) return "movida";
  // Papel tan claro que se comio la tinta (flash o mucho sol).
  let quemados = 0, total = 0;
  grupos.forEach(({ cajas }) => cajas.forEach(([x, y, w, h]) => {
    for (const a of [0.2, 0.5, 0.8]) for (const b of [0.2, 0.5, 0.8]) { total += 1; if (img.en(...mapa(x + w * a, y + h * b)) >= 252) quemados += 1; }
  }));
  return quemados > total * 0.1 ? "quemada" : null;
}

// Que tan marcadas se ven las lineas impresas de los casilleros (finas, como la birome), de 0 a 1 y sin que
// influya el contraste general. Si es baja la foto salio movida y los trazos finos desaparecen.
export function nitidez(img, mapa, pxmm, contraste, grupos) {
  const v = [];
  grupos.forEach(({ cajas }) => cajas.forEach(([x, y, w, h]) => {
    [[0.3, 0], [0.7, 0], [0.3, h], [0.7, h]].forEach(([t, b]) => {
      let m = 0;
      for (let k = -0.4; k <= 0.41; k += 0.1) m = Math.max(m, img.tinta(...mapa(x + w * t, y + b + k), pxmm * 2.5));
      v.push(m / contraste);
    });
  }));
  return v.sort((a, b) => a - b)[Math.floor(v.length * 0.25)];
}

// Recorte enderezado, en grises: `escala` pixeles por mm.
export function recortar(img, mapa, [x, y, w, h], [dx, dy], escala) {
  const ancho = Math.round(w * escala);
  const alto = Math.round(h * escala);
  const datos = new Float32Array(ancho * alto);
  for (let j = 0; j < alto; j += 1) {
    for (let i = 0; i < ancho; i += 1) {
      datos[j * ancho + i] = img.en(...mapa(x + dx + (i + 0.5) / escala, y + dy + (j + 0.5) / escala));
    }
  }
  return { datos, ancho, alto };
}
