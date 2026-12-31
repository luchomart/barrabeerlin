// Saca todos los casilleros de las fotos a datos/casilleros.json y arma una lamina para mirarlos.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { abrirFoto } from "./foto.mjs"; import { ajustarGrupo } from "./geometria.mjs"; import { limpiar } from "./casillero.mjs";
const verdad = JSON.parse(readFileSync("datos/verdad.json")); const todo = [];
for (const [foto, v] of Object.entries(verdad)) {
  const f = await abrirFoto(`fotos/${foto}.webp`); const geo = JSON.parse(readFileSync(`datos/geo-v${v.geo}.json`))[v.pagina]; const previo = {};
  geo.filas.forEach((fila, n) => fila.grupos.forEach((g, gi) => {
    const k = `${g.cajas[0][0] > 105}${gi}`; const a = ajustarGrupo(f.img, f.mapa, f.pxmm, g.cajas, previo[k] || [0, 0]); previo[k] = [a.dx, a.dy];
    g.cajas.forEach((c, i) => { const r = limpiar(f.img, f.mapa, c, previo[k], f.contraste); todo.push({ foto, fila: fila.nombre, n, grupo: gi, i, tipo: g.medio ? "medio" : g.nivel ? "nivel" : "digito", verdad: v.filas[n].verdad[gi][i], ...r, imagen: r.imagen && Array.from(r.imagen, (x) => +x.toFixed(3)) }); });
  }));
}
writeFileSync("datos/casilleros.json", JSON.stringify(todo));
const mal = todo.filter((c) => c.tipo === "digito" && (c.verdad === ".") !== !c.imagen);
console.log("casilleros", todo.length, "vacio/lleno mal:", mal.map((c) => `${c.foto} ${c.fila} g${c.grupo}.${c.i} "${c.verdad}" ${c.cantidad.toFixed(2)}`));
console.log("medios", todo.filter((c) => c.tipo !== "digito").map((c) => `${c.fila}:${c.verdad}:${c.cantidad.toFixed(1)}`).join(" "));
const con = todo.filter((c) => c.imagen && c.tipo === "digito"); const C = 20; const F = Math.ceil(con.length / C); const px = Buffer.alloc(C * 30 * F * 30, 90);
con.forEach((c, k) => { for (let i = 0; i < 784; i += 1) px[(Math.floor(k / C) * 30 + Math.floor(i / 28)) * C * 30 + (k % C) * 30 + (i % 28)] = c.imagen[i] * 255; });
await sharp(px, { raw: { width: C * 30, height: F * 30, channels: 1 } }).resize({ width: C * 60, kernel: "nearest" }).png().toFile("datos/lamina.png");
const l = con.map((c) => c.verdad).join(""); for (let i = 0; i < l.length; i += C) console.log(l.slice(i, i + C));
