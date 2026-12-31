// Lee fotos con el lector completo, como lo haria la app, y las compara con datos/verdad.json. Uso: node hojas.mjs c1 c2
import { readFileSync } from "node:fs";
import { abrirFoto } from "./foto.mjs"; import { ajustarGrupo, problemaDeFoto } from "./geometria.mjs"; import { limpiar } from "./casillero.mjs";
import { abrirRedes, leerMedio, leerNumero } from "./lector.mjs";
const b = readFileSync("redes.bin"); const redes = abrirRedes(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const verdad = JSON.parse(readFileSync("datos/verdad.json"));
for (const foto of process.argv.slice(2)) {
  const v = verdad[foto]; const f = await abrirFoto(`fotos/${foto}.webp`);
  if (!f) { console.log(foto, "no se pudo leer el QR"); continue; }
  console.log(foto, f.texto.slice(0, 40), "marcas", f.halladas, f.marcas.map((m) => `${m?.nota.toFixed(2)} (${Math.round(m?.x)},${Math.round(m?.y)})`).join(" "));
  const geo = JSON.parse(readFileSync(`datos/geo-v${v.geo}.json`))[v.pagina]; const previo = {}; const grupos = []; const n = { bien: 0, vacio: 0, pregunta: 0, mal: 0 };
  geo.filas.forEach((fila, i) => fila.grupos.forEach((g, gi) => {
    const k = `${g.cajas[0][0] > 105}${gi}`; const a = ajustarGrupo(f.img, f.mapa, f.pxmm, g.cajas, previo[k] || [0, 0]); previo[k] = [a.dx, a.dy]; grupos.push(a);
    const celdas = a.cajas.map((c) => limpiar(f.img, f.mapa, c, [0, 0], f.contraste)); const real = v.filas[i].verdad[gi];
    const di = (que, x) => { n[que] += 1; if (x) console.log(`  ${que.toUpperCase()} ${fila.nombre} g${gi}: real "${real}" ${x}`); };
    if (g.medio || g.nivel) {
      const l = celdas.map((c) => (g.nivel ? c.cantidad.toFixed(1) : leerMedio(c)));
      if (g.nivel) console.log(`  nivel ${fila.nombre}: real "${real}" tinta ${l}`);
      else if (l[0] === null) di("pregunta", `medio, tinta ${celdas[0].cantidad.toFixed(1)}`); else di(l[0] === (real === "M") ? "bien" : "mal", l[0] === (real === "M") ? "" : `medio leyo ${l[0]}`);
      return;
    }
    const r = leerNumero(redes, celdas); const t = real.replaceAll(".", "");
    const d = r.digitos.map((x) => `${x.digito ?? "R"}(${x.confianza.toFixed(2)}, ${x.acuerdo.toFixed(2)})`).join(" ");
    if (r.motivo) di("pregunta", `${r.motivo} ${d}`); else if (r.texto !== t) di("mal", `leyo "${r.texto}" ${d}`); else di(t ? "bien" : "vacio", "");
  }));
  console.log("  ", n, "pide otra foto:", problemaDeFoto(f.img, f.mapa, f.pxmm, f.contraste, grupos) ?? "no", "calce", [0, .05, .1, .25, .5].map((q) => (grupos.map((g) => g.nota / f.contraste).sort((x, y) => x - y)[Math.floor(q * grupos.length)]).toFixed(2)).join(" "));
}
