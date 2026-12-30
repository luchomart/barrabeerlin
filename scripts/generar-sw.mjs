// Escribe en sw.js la lista de archivos de la app con sus huellas. Uso: npm run sw
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SUELTOS = ["index.html", "supervisor.html", "style.css", "manifest.webmanifest"];
const CARPETAS = { js: ".js", fonts: ".woff2", icons: ".png" };

export function listarArchivos(raiz = RAIZ) {
  const deCarpetas = Object.entries(CARPETAS).flatMap(([carpeta, extension]) =>
    readdirSync(join(raiz, carpeta), { recursive: true })
      .map((nombre) => `${carpeta}/${String(nombre).replaceAll("\\", "/")}`)
      .filter((ruta) => ruta.endsWith(extension)),
  );

  return [...SUELTOS, ...deCarpetas].sort();
}

export function generarSw(raiz = RAIZ, leer = (ruta) => readFileSync(join(raiz, ruta))) {
  const huella = (contenido, formato) => createHash("sha256").update(contenido).digest(formato);
  const archivos = Object.fromEntries(
    listarArchivos(raiz).map((ruta) => [ruta, `sha256-${huella(leer(ruta), "base64")}`]),
  );
  const lista = JSON.stringify(archivos, null, 2);
  const bloque =
    "/* ARCHIVOS */\n" +
    `const VERSION = "${huella(lista, "hex").slice(0, 12)}";\n` +
    `const ARCHIVOS = ${lista};\n` +
    "/* FIN ARCHIVOS */";

  return readFileSync(join(raiz, "sw.js"), "utf8").replace(
    /\/\* ARCHIVOS \*\/[\s\S]*?\/\* FIN ARCHIVOS \*\//,
    () => bloque,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(join(RAIZ, "sw.js"), generarSw());
  console.log("sw.js actualizado");
}
