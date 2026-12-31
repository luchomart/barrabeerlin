// Carga una foto en Node y ubica la hoja. En el navegador esto lo haria un canvas.
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { Gris, ubicarHoja } from "./geometria.mjs";

const wasm = readFileSync(new URL("./node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", import.meta.url));
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } });

export async function abrirFoto(ruta) {
  const { data, info } = await sharp(ruta).rotate().removeAlpha().toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const [qr] = await readBarcodes({ data: new Uint8ClampedArray(data), width: info.width, height: info.height }, { formats: ["QRCode"], tryHarder: true });
  if (!qr?.isValid) return null;
  const gris = new Float32Array(info.width * info.height);
  for (let i = 0; i < gris.length; i += 1) gris[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const img = new Gris(gris, info.width, info.height);
  const p = qr.position;
  const esquinas = [p.topLeft, p.topRight, p.bottomRight, p.bottomLeft].map(({ x, y }) => [x, y]);
  // El dibujo mide 38 mm con 4 modulos blancos de margen a cada lado.
  const modulos = 49;
  const m = 38 / (modulos + 8);
  const hoja = ubicarHoja(img, esquinas, { x: 157 + 4 * m, y: 7 + 4 * m, lado: modulos * m });
  return { texto: qr.text, img, ...hoja };
}
