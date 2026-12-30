// Dibuja la hoja enderezada con los casilleros encontrados. Uso: node ver.mjs <foto> <geo.json> <salida.png>
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { abrirFoto } from "./foto.mjs";
import { ajustarGrupo, recortar } from "./geometria.mjs";
const [ruta, geoRuta, salida] = process.argv.slice(2);
const t = Date.now();
const f = await abrirFoto(ruta);
const pagina = Number(f.texto.split(":")[2]) - 1;
const geo = JSON.parse(readFileSync(geoRuta))[pagina];
console.log(ruta, "carilla", pagina + 1, "px/mm", f.pxmm.toFixed(2), "marcas", f.marcas.map((m) => m.nota.toFixed(2)).join(" "));
const E = 6; const hoja = recortar(f.img, f.mapa, [0, 0, 210, 296], [0, 0], E);
const rects = []; let previo = {}; let peor = [9]; const difs = [];
for (const fila of geo.filas) for (const [i, g] of fila.grupos.entries()) {
  const k = `${g.cajas[0][0] > 105}${i}`; const a = ajustarGrupo(f.img, f.mapa, f.pxmm, g.cajas, previo[k] || [0, 0]);
  previo[k] = [a.dx, a.dy]; if (a.nota < peor[0]) peor = [a.nota, fila.nombre]; difs.push(Math.hypot(a.dx, a.dy));
  for (const [x, y, w, h] of g.cajas) rects.push(`<rect x="${(x + a.dx) * E}" y="${(y + a.dy) * E}" width="${w * E}" height="${h * E}"/>`);
}
console.log("ajuste peor", peor[0].toFixed(3), peor[1], "corrimiento max mm", Math.max(...difs).toFixed(1), "ms", Date.now() - t);
await sharp(Buffer.from(Uint8Array.from(hoja.datos)), { raw: { width: hoja.ancho, height: hoja.alto, channels: 1 } }).toColourspace("srgb")
  .composite([{ input: Buffer.from(`<svg width="${hoja.ancho}" height="${hoja.alto}" fill="none" stroke="red" stroke-width="1.5">${rects.join("")}</svg>`) }]).png().toFile(salida);
