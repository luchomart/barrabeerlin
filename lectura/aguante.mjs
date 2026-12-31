// Arruina las fotos a proposito (movidas, oscuras, giradas, comprimidas) y mide si el lector sigue bien.
// Uso: node aguante.mjs <redes.bin> [umbral]
import { readFileSync } from "node:fs";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import sharp from "sharp";
import { abrirFoto } from "./foto.mjs";
import { ajustarGrupo, problemaDeFoto } from "./geometria.mjs";
import { limpiar } from "./casillero.mjs";
import { abrirRedes, leerNumero, UMBRAL } from "./lector.mjs";

const lineal = (a, b) => (s) => s.linear(a, b);
const VARIANTES = {
  "tal cual": (s) => s, "acostada 90": (s) => s.rotate(90), "de cabeza": (s) => s.rotate(180), "torcida 7": (s) => s.rotate(7, { background: "#765" }),
  "chica 75%": (s, m) => s.resize(Math.round(m.width * 0.75)), "chica 60%": (s, m) => s.resize(Math.round(m.width * 0.6)),
  "movida": (s) => s.blur(1.3), "muy movida": (s) => s.blur(2.2), "oscura": lineal(0.45, 0), "lavada": lineal(0.5, 120), "quemada": lineal(1.35, 10),
  "jpeg 35": async (s) => sharp(await s.jpeg({ quality: 35 }).toBuffer()), "jpeg 15": async (s) => sharp(await s.jpeg({ quality: 15 }).toBuffer()),
};

if (isMainThread) {
  const [ruta, umbral] = process.argv.slice(2); const cola = Object.keys(VARIANTES); const total = {}; let vivos = 5;
  for (let i = 0; i < 5; i += 1) {
    const w = new Worker(new URL(import.meta.url), { workerData: { ruta, umbral: Number(umbral) || UMBRAL } }); const dar = () => (cola.length ? w.postMessage(cola.shift()) : w.terminate());
    w.on("message", (r) => { total[r.variante] = r; dar(); }); w.on("exit", () => { vivos -= 1; if (!vivos) informe(total); }); w.on("error", (e) => { console.error(e); process.exitCode = 1; }); dar();
  }
} else {
  const b = readFileSync(workerData.ruta); const redes = abrirRedes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); const verdad = JSON.parse(readFileSync("datos/verdad.json"));
  parentPort.on("message", async (variante) => {
    const r = { variante, bien: 0, pregunta: 0, mal: [], vaciosMal: 0, sinHoja: 0, rechazo: [] };
    for (const [foto, v] of Object.entries(verdad)) {
      const s = sharp(`fotos/${foto}.webp`).rotate(); const png = await (await VARIANTES[variante](sharp(await s.png().toBuffer()), await sharp(await s.png().toBuffer()).metadata())).png({ compressionLevel: 1 }).toBuffer();
      const f = await abrirFoto(png); if (!f) { r.sinHoja += 1; continue; }
      const geo = JSON.parse(readFileSync(`datos/geo-v${v.geo}.json`))[v.pagina]; const previo = {}; const grupos = []; const parcial = { bien: 0, pregunta: 0, mal: [], vaciosMal: 0 };
      geo.filas.forEach((fila, n) => fila.grupos.forEach((g, gi) => {
        const k = `${g.cajas[0][0] > 105}${gi}`; const a = ajustarGrupo(f.img, f.mapa, f.pxmm, g.cajas, previo[k] || [0, 0]); previo[k] = [a.dx, a.dy]; grupos.push({ cajas: g.cajas, ...a });
        if (g.medio || g.nivel) return;
        const era = v.filas[n].verdad[gi].replace(/^\.+|\.+$/g, ""); const l = leerNumero(redes, g.cajas.map((c) => limpiar(f.img, f.mapa, c, previo[k], f.contraste)), workerData.umbral);
        if (l.texto === null) { if (era) parcial.pregunta += 1; else parcial.vaciosMal += 1; } else if (l.texto !== era) parcial.mal.push(`${foto} ${fila.nombre} ${era || "vacio"}>${l.texto || "vacio"}`); else if (era) parcial.bien += 1;
      }));
      // Una foto rechazada no se lee: se pide otra.
      const p = problemaDeFoto(f.img, f.mapa, f.pxmm, f.contraste, grupos); if (p) { r.rechazo.push(`${foto} ${p}${parcial.mal.length ? ` (evito ${parcial.mal.length})` : ""}`); continue; }
      for (const q of ["bien", "pregunta", "vaciosMal", "mal"]) r[q] = Array.isArray(r[q]) ? r[q].concat(parcial[q]) : r[q] + parcial[q];
    }
    parentPort.postMessage(r);
  });
}

function informe(total) {
  for (const v of Object.keys(VARIANTES)) { const r = total[v]; if (r) console.log(v.padEnd(12), `bien solas ${r.bien}  pregunta ${r.pregunta}  vacios con duda ${r.vaciosMal}  MAL SIN AVISAR ${r.mal.length}${r.sinHoja ? `  hojas sin QR ${r.sinHoja}` : ""}  ${r.mal.slice(0, 5).join(" | ")}${r.rechazo.length ? `  PIDE OTRA FOTO: ${r.rechazo.join(", ")}` : ""}`); }
}
