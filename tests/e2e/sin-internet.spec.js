import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { expect, test } from "@playwright/test";

import { generarSw } from "../../scripts/generar-sw.mjs";
import { mockAppServices } from "./support/mockApp.js";

const RAIZ = resolve(".");
const TIPOS = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

// Sitio publicado de mentira (con los servicios simulados): se puede apagar y publicar otra version.
async function crearSitio() {
  const cambiados = new Map();

  await mockAppServices({
    route: (patron, responder) =>
      responder({ fulfill: async ({ body }) => cambiados.set(patron.replace("**/", ""), body) }),
  });

  const leer = (ruta) => cambiados.get(ruta) ?? readFileSync(resolve(RAIZ, ruta));
  let sw = generarSw(RAIZ, leer);
  const servidor = createServer((request, response) => {
    const ruta = request.url.split("?")[0].slice(1) || "index.html";

    try {
      const cuerpo = ruta === "sw.js" ? sw : leer(ruta);

      response.writeHead(200, { "Content-Type": TIPOS[extname(ruta)] || "text/plain" });
      response.end(cuerpo);
    } catch {
      response.writeHead(404).end();
    }
  });

  await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));

  return {
    url: `http://127.0.0.1:${servidor.address().port}/`,
    // completa: false imita un archivo que todavia llega viejo despues de publicar.
    publicar(ruta, contenido, { completa = true } = {}) {
      const anterior = leer(ruta);

      cambiados.set(ruta, contenido);
      sw = generarSw(RAIZ, leer);
      if (!completa) cambiados.set(ruta, anterior);
    },
    apagar: () =>
      new Promise((listo) => {
        servidor.close(listo);
        servidor.closeAllConnections();
      }),
  };
}

const configNueva = () =>
  readFileSync(resolve(RAIZ, "js/config.js"), "utf8").replace(
    /APP_VERSION = "[^"]+"/,
    'APP_VERSION = "99.0.0"',
  );

async function abrirConCopia(page, sitio) {
  await page.addInitScript(() => {
    localStorage.setItem("probar-sw", "1");
    globalThis.__mockSinRed = localStorage.getItem("sin-red") === "1";
  });
  await page.goto(sitio.url);
  await page.waitForFunction(
    () => navigator.serviceWorker.controller && localStorage.getItem("stock-visto"),
  );
}

const buscarVersion = (page) =>
  page.evaluate(async () => {
    await (await navigator.serviceWorker.getRegistration()).update().catch(() => {});
  });

let sitio;

test.beforeEach(async () => {
  sitio = await crearSitio();
});

test.afterEach(async () => {
  await sitio.apagar();
});

test("sin internet: abre, deja contar dos sectores y los envia al volver", async ({ page }) => {
  await abrirConCopia(page, sitio);
  await page.evaluate(() => localStorage.setItem("sin-red", "1"));
  await sitio.apagar();
  await page.reload();

  await expect(page.locator("#aviso-stock")).toContainText("podés contar igual");
  await expect(page.locator("#estado-conexion")).toHaveText("Sin conexión");
  expect(await page.evaluate(() => document.fonts.load('16px "DM Sans"').then((f) => f.length))).toBe(1);

  await page.selectOption("#select-empleado", { label: "Karen" });

  for (const [sector, producto] of [["Camara", "101"], ["Estantes Barra", "301"]]) {
    await page.selectOption("#select-sector", { label: sector });
    await page.fill("#buscar-producto", producto === "101" ? "ipa" : "gin");
    await page.locator(`input[data-id="${producto}"]`).fill("7");
    await page.click("#btn-guardar");
    await page.click('#dialogo-pregunta[open] [data-accion="guardar-igual"]');
    await expect(page.locator("#comprobante-conteo")).toContainText(`${sector} quedó guardado en este celular`);
  }

  await expect(page.locator("#estado-conexion")).toHaveText("2 sin enviar");

  // Cerrar y volver a abrir sin internet no los pierde.
  await page.reload();
  await expect(page.locator("#estado-conexion")).toHaveText("2 sin enviar");

  await page.evaluate(() => {
    globalThis.__mockSinRed = false;
    window.dispatchEvent(new Event("online"));
  });
  await expect(page.locator("#aviso-stock")).toContainText("Se enviaron 2 conteos pendientes");
  await expect(page.locator("#estado-conexion")).toHaveText("En línea");
});

test("sin internet: encargados abre y avisa que necesita conexion", async ({ page, context }) => {
  await abrirConCopia(page, sitio);
  await sitio.apagar();
  await context.setOffline(true);
  await page.goto(`${sitio.url}supervisor.html`);

  await expect(page.locator("#aviso-sin-internet")).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator("#aviso-sin-internet")).toBeHidden();
});

test("version nueva: se actualiza sola si nadie esta contando", async ({ page }) => {
  await abrirConCopia(page, sitio);
  sitio.publicar("js/config.js", configNueva());
  await buscarVersion(page).catch(() => {});

  await expect(page.locator("[data-app-version]")).toHaveText("v99.0.0", { timeout: 15000 });
});

test("version nueva: no corta un conteo, cambia al terminar", async ({ page }) => {
  await abrirConCopia(page, sitio);
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "ipa");
  await page.locator('input[data-id="101"]').fill("7");
  sitio.publicar("js/config.js", configNueva());
  await buscarVersion(page);
  await page.waitForFunction(async () =>
    Boolean((await navigator.serviceWorker.getRegistration()).waiting),
  );
  await page.waitForTimeout(6000);

  await expect(page.locator('input[data-id="101"]')).toHaveValue("7");
  await expect(page.locator("[data-app-version]")).not.toHaveText("v99.0.0");

  await page.click("#btn-guardar");
  await page.click('#dialogo-pregunta[open] [data-accion="guardar-igual"]');
  await expect(page.locator("#comprobante-conteo")).toBeVisible();
  // Al volver a abrir la app ya no hay nada en juego.
  await page.reload();
  await expect(page.locator("[data-app-version]")).toHaveText("v99.0.0", { timeout: 15000 });
});

test("version nueva a medio publicar: sigue andando la anterior", async ({ page }) => {
  await abrirConCopia(page, sitio);
  const version = await page.locator("[data-app-version]").textContent();

  sitio.publicar("js/config.js", configNueva(), { completa: false });
  await buscarVersion(page);
  await page.waitForTimeout(1500);
  await sitio.apagar();
  await page.reload();

  await expect(page.locator("[data-app-version]")).toHaveText(version);
  await expect(page.locator("#select-sector option")).not.toHaveCount(0);

  const copias = await page.evaluate(async () =>
    Boolean((await navigator.serviceWorker.getRegistration()).waiting),
  );
  expect(copias).toBe(false);
});
