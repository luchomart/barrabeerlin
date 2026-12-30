import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { generarSw, listarArchivos } from "../../scripts/generar-sw.mjs";

describe("sw.js", () => {
  it("esta al dia con los archivos de la app (si falla: npm run sw)", () => {
    expect(readFileSync("sw.js", "utf8") === generarSw(), "Falta correr: npm run sw").toBe(true);
  });

  it("incluye todo lo que la app importa y nada se baja de otra pagina", () => {
    const archivos = listarArchivos();

    archivos
      .filter((ruta) => /^js\/(?!vendor)/.test(ruta))
      .forEach((ruta) => {
        for (const [, origen] of readFileSync(ruta, "utf8").matchAll(/from\s+"([^"]+)"/g)) {
          expect(origen, ruta).toMatch(/^\./);
          expect(archivos).toContain(new URL(origen, `http://x/${ruta}`).pathname.slice(1));
        }
      });

    ["index.html", "supervisor.html", "style.css"].forEach((ruta) => {
      expect(readFileSync(ruta, "utf8")).not.toMatch(/(?:src|href)="https?:|url\("?https?:/);
    });
  });
});
