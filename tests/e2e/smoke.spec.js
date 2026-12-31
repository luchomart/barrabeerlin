import { expect, test } from "@playwright/test";

import { mockAppServices } from "./support/mockApp.js";

// Acepta todos los alert/confirm y devuelve sus mensajes.
function aceptarDialogos(page) {
  const mensajes = [];

  page.on("dialog", async (dialog) => {
    mensajes.push(dialog.message());
    await dialog.accept();
  });

  return mensajes;
}

// Toca Guardar y, si pregunta por lo que queda en 0, confirma "Guardar igual".
async function guardarConteo(page) {
  await page.click("#btn-guardar");

  const guardarIgual = page.locator('#dialogo-pregunta[open] [data-accion="guardar-igual"]');

  await expect(
    guardarIgual.or(page.locator("#comprobante-conteo:not([hidden])")).first(),
  ).toBeVisible();

  if (await guardarIgual.isVisible()) {
    await guardarIgual.click();
  }
}

// Responde el cartel que tapa la pantalla.
async function responder(page, accion) {
  await page.click(`#dialogo-pregunta [data-accion="${accion}"]`);
}

function filaProducto(page, productoId) {
  return page.locator(`.producto-fila:has(input[data-id="${productoId}"])`);
}

test("stock smoke: Camara muestra barriles y otros sectores no", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await expect(page.locator("#select-empleado")).toBeVisible();
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });

  await expect(page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" })).toHaveCount(1);
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();

  await expect(filaProducto(page, 101)).toBeVisible();
  await expect(filaProducto(page, 108)).toBeVisible();
  // Se cuenta desde 0: no aparecen las cantidades del conteo anterior.
  await expect(page.locator('input[data-id="101"]')).toHaveValue("");
  await expect(page.locator('input[data-id="108"]')).toHaveValue("");

  await page.selectOption("#select-sector", { label: "Barra delante" });

  await expect(page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" })).toHaveCount(0);
  await expect(page.locator(".producto-fila", { hasText: "Coca Cola" })).toHaveCount(1);
});

test("stock smoke: elegir el sector antes que el empleado igual carga los productos", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-sector", { label: "Camara" });
  await page.selectOption("#select-empleado", { label: "Karen" });

  await expect(page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" })).toHaveCount(1);
  await expect(page.locator('input[data-id="101"]')).toHaveValue("");

  // Cambiar de empleado con el sector cargado no borra lo que se estaba contando.
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();
  await page.locator('input[data-id="101"]').fill("7");
  await page.selectOption("#select-empleado", { label: "Luciano" });
  await expect(page.locator('input[data-id="101"]')).toHaveValue("7");
});

test("stock smoke: buscador sigue funcionando sobre el render actual", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });

  await page.fill("#buscar-producto", "ipa");

  await expect(filaProducto(page, 101)).toBeVisible();
  await expect(filaProducto(page, 108)).toBeVisible();
  await expect(page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" })).toHaveCount(1);
});

test("stock smoke: el buscador ignora tildes y mayusculas", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      productos: [{ id: 901, nombre: "Levité Pomelo", categoria_id: 3, orden: 1 }],
      categorias: [{ id: 3, nombre: "Aguas" }],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
  });
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });

  await page.fill("#buscar-producto", "LEVITE");
  await expect(filaProducto(page, 901)).toBeVisible();
  await expect(page.locator(".busqueda-vacia")).toHaveCount(0);
});

test("stock smoke: buscar lleva el resultado arriba y en el celu oculta el pie al escribir", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 500 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });

  await page.locator("#buscar-producto").focus();
  await expect(page.locator("footer")).toBeHidden();

  await page.locator("#buscar-producto").fill("coca");

  // El resultado queda visible justo debajo del buscador fijo.
  const fila = filaProducto(page, 201);
  await expect(fila).toBeInViewport();
  const buscador = await page.locator(".busqueda").boundingBox();
  const bloque = await page.locator(".categoria-bloque", { has: fila }).boundingBox();
  expect(buscador.y).toBeLessThan(5);
  expect(bloque.y).toBeGreaterThanOrEqual(buscador.y + buscador.height - 1);
  expect(bloque.y).toBeLessThan(buscador.y + buscador.height + 40);

  // Al salir del campo vuelve el pie.
  await page.locator("#buscar-producto").blur();
  await expect(page.locator("footer")).toBeVisible();

  await context.close();
});

test("stock smoke: guardar normaliza cantidades y resetea sector", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();

  await page.locator('input[data-id="101"]').fill("9999");

  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("Camara guardado");
  await expect(page.locator("#comprobante-conteo")).toContainText("Karen");

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  const ipa = guardado.find((item) => String(item.producto_id) === "101");

  expect(Array.isArray(guardado)).toBe(true);
  expect(ipa.cantidad).toBe(1000);
  expect(ipa.sector_id).toBe("1");
  expect(ipa.empleado).toBe("Karen");
  expect(typeof ipa.ultima_actualizacion).toBe("string");

  await expect(page.locator("#select-sector")).toHaveValue("");
  await expect(page.locator("#lista-productos")).not.toBeVisible();
});

test("stock smoke: cambiar de sector conserva lo contado como borrador", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();

  await page.locator('input[data-id="101"]').fill("7");

  await page.selectOption("#select-sector", { label: "Barra delante" });
  const pregunta = page.locator("#dialogo-pregunta");
  await expect(pregunta).toContainText("Camara está sin guardar");

  // "Seguir contando" deja todo como estaba.
  await responder(page, "seguir");
  await expect(page.locator("#select-sector")).toHaveValue("1");
  await expect(page.locator('input[data-id="101"]')).toHaveValue("7");

  await page.selectOption("#select-sector", { label: "Barra delante" });
  await responder(page, "sin-guardar");
  await expect(page.locator("#select-sector")).toHaveValue("2");
  await expect(page.locator("#aviso-stock")).toContainText("Lo que contaste en Camara NO se guardó");
  await expect(page.locator("#sin-guardar")).toBeHidden();

  await page.selectOption("#select-sector", { label: "Camara" });
  await expect(page.locator('input[data-id="101"]')).toHaveValue("7");
  await expect(page.locator('input[data-id="101"]')).toHaveClass(/input-modificado/);
  await expect(page.locator("#aviso-stock")).toContainText("Se recuperó el conteo sin guardar de Camara");
});

test("stock smoke: progreso por categoria y aviso de lo que queda en 0 y antes habia", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });

  const progreso = page.locator("#progreso-conteo");
  const total = await page.locator(".categoria-bloque").count();

  await expect(progreso).toHaveText(`0 de ${total} categorías completas`);

  // Abrir una categoria no la completa: hace falta cargar todo o decir que el resto esta en 0.
  const primera = page.locator(".categoria-bloque").first();
  await primera.locator(".categoria-titulo").click();
  await expect(primera.locator(".categoria-estado")).toBeHidden();
  await expect(progreso).toHaveText(`0 de ${total} categorías completas`);

  // Se carga solo Gin: el resto de lo que habia queda en 0 y se avisa antes de guardar.
  await page.fill("#buscar-producto", "gin");
  await page.locator('input[data-id="301"]').fill("5");
  await expect(page.locator("#sin-guardar")).toHaveText("Sin guardar: Barra delante, 1 producto");

  await page.click("#btn-guardar");
  const pregunta = page.locator("#dialogo-pregunta");
  await expect(pregunta).toContainText("Quedan en 0 y antes había");
  await expect(pregunta.locator("li")).toHaveText([
    "Coca Cola (8)",
    "Chivas Regal Mizunara (1)",
    "Chivas 18 (1)",
    "Jony Walker Black (2)",
    "Jony Walker Red (2)",
    "Jameson (1)",
  ]);
  expect(await page.evaluate(() => globalThis.__mockUltimoGuardado)).toBeUndefined();

  // "Revisar" lleva al primero de la lista, aunque el buscador lo tuviera oculto.
  await responder(page, "revisar");
  await expect(page.locator('input[data-id="201"]')).toBeFocused();
  await expect(page.locator('input[data-id="201"]')).toBeInViewport();

  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("Barra delante guardado");
  await expect(page.locator("#comprobante-conteo")).toContainText("1 producto");
  await expect(page.locator("#sin-guardar")).toBeHidden();

  // Lo vacio se guarda como 0, tambien lo que nunca se toco.
  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  const cantidad = (id) => guardado.find((item) => String(item.producto_id) === id).cantidad;
  expect(cantidad("301")).toBe(5);
  expect(cantidad("201")).toBe(0);
  expect(cantidad("202")).toBe(0);
});

test("stock smoke: los botones − y + cambian la cantidad sin teclado", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();

  const fila = filaProducto(page, 101);
  const input = page.locator('input[data-id="101"]');

  await expect(input).toHaveValue("");
  await fila.locator('[data-paso="1"]').click();
  await fila.locator('[data-paso="1"]').click();
  await expect(input).toHaveValue("2");
  await expect(input).toHaveClass(/input-modificado/);

  await fila.locator('[data-paso="-1"]').click();
  await expect(input).toHaveValue("1");
  await expect(input).toHaveAttribute("aria-label", "Cantidad de IPA");
});

test("stock smoke: Listo / lupa del teclado del celu cierra el teclado (con teclado fisico no)", async ({ browser }) => {
  const celu = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await celu.newPage();
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await page.locator(".categoria-titulo").first().click();

  const cantidad = page.locator(".categoria-productos:not(.categoria-cerrada) input").first();
  await expect(cantidad).toHaveAttribute("enterkeyhint", "done");
  await cantidad.focus();
  await cantidad.fill("4");
  await expect(page.locator("footer")).toBeHidden();
  await cantidad.press("Enter");
  await expect(cantidad).not.toBeFocused();
  await expect(cantidad).toHaveValue("4");
  await expect(page.locator("footer")).toBeVisible();

  const buscador = page.locator("#buscar-producto");
  await buscador.fill("coca");
  await buscador.press("Enter");
  await expect(buscador).not.toBeFocused();
  await expect(buscador).toHaveValue("coca");

  await page.click("#btn-consulta-stock");
  const consulta = page.locator("#buscar-consulta");
  await expect(consulta).toBeFocused();
  await consulta.press("Enter");
  await expect(consulta).not.toBeFocused();
  await expect(page.locator("#dialogo-consulta")).toBeVisible();
  await celu.close();

  // Con teclado fisico Enter no saca el foco: se puede seguir con + / -.
  const pc = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const pagePc = await pc.newPage();
  await mockAppServices(pagePc);
  await pagePc.goto("/");
  await pagePc.selectOption("#select-empleado", { label: "Karen" });
  await pagePc.selectOption("#select-sector", { label: "Barra delante" });
  await pagePc.locator(".categoria-titulo").first().click();

  const cantidadPc = pagePc.locator(".categoria-productos:not(.categoria-cerrada) input").first();
  await cantidadPc.focus();
  await cantidadPc.fill("4");
  await cantidadPc.press("Enter");
  await expect(cantidadPc).toBeFocused();
  await cantidadPc.press("+");
  await expect(cantidadPc).toHaveValue("5");
  await pc.close();
});

test("stock smoke: un producto con decimales acepta coma y se guarda con 2 decimales", async ({ browser }) => {
  // Celu: el input con decimales tiene que abrir el teclado numerico con coma.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();

  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      productos: [
        { id: 301, nombre: "Gin", categoria_id: 4, orden: 1, permite_decimales: true },
        { id: 306, nombre: "Jameson", categoria_id: 4, orden: 2 },
      ],
      categorias: [{ id: 4, nombre: "Destilados, licores y aperitivos" }],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
    globalThis.__mockInventarioSector = {
      2: [
        { producto_id: 301, cantidad: 2.5 },
        { producto_id: 306, cantidad: 1 },
      ],
    };
  });
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await page.locator(".categoria-titulo", { hasText: "Destilados" }).click();

  const gin = page.locator('input[data-id="301"]');
  const jameson = page.locator('input[data-id="306"]');

  await expect(gin).toHaveValue("");
  await expect(gin).toHaveAttribute("inputmode", "decimal");
  await expect(jameson).toHaveAttribute("inputmode", "numeric");

  await gin.fill("2,5");
  await filaProducto(page, 301).locator('[data-paso="1"]').click();
  await expect(gin).toHaveValue("3,5");

  await gin.fill("1,255");
  await jameson.fill("4");
  // Con el teclado abierto el pie se oculta: se cierra antes de guardar.
  await jameson.blur();
  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("guardado");

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  const cantidad = (id) => guardado.find((item) => String(item.producto_id) === id).cantidad;

  expect(cantidad("301")).toBe(1.26);
  expect(cantidad("306")).toBe(4);

  await context.close();
});

test("stock smoke: una cantidad ilegible no se guarda como 0", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      productos: [
        { id: 301, nombre: "Gin", categoria_id: 4, orden: 1, permite_decimales: true },
        { id: 306, nombre: "Jameson", categoria_id: 4, orden: 2 },
      ],
      categorias: [{ id: 4, nombre: "Destilados, licores y aperitivos" }],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
    globalThis.__mockInventarioSector = { 2: [{ producto_id: 301, cantidad: 2.5 }] };
  });
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await page.locator(".categoria-titulo", { hasText: "Destilados" }).click();

  const gin = page.locator('input[data-id="301"]');

  await gin.fill("2,,5");
  await gin.blur();
  await expect(gin).toHaveClass(/input-invalido/);

  // Aunque se cierre la categoria, Guardar la vuelve a abrir y avisa.
  await page.locator(".categoria-titulo", { hasText: "Destilados" }).click();
  await page.click("#btn-guardar");
  await expect(page.locator("#aviso-guardar")).toContainText("No se entiende la cantidad de Gin");
  await expect(gin).toBeVisible();
  await expect(gin).toBeFocused();
  expect(await page.evaluate(() => globalThis.__mockUltimoGuardado)).toBeUndefined();

  await gin.fill("2,5");
  await expect(gin).not.toHaveClass(/input-invalido/);
  await gin.blur();
  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("guardado");

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);

  expect(guardado.find((item) => String(item.producto_id) === "301").cantidad).toBe(2.5);
});

test("stock smoke: el borrador se adapta si el producto cambio de decimales a enteros", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      productos: [{ id: 306, nombre: "Jameson", categoria_id: 4, orden: 1 }],
      categorias: [{ id: 4, nombre: "Destilados, licores y aperitivos" }],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
    // Borrador de cuando Jameson se contaba con decimales.
    if (!sessionStorage.getItem("borrador-sembrado")) {
      sessionStorage.setItem("borrador-sembrado", "1");
      localStorage.setItem("empleado", "Karen");
      localStorage.setItem(
        "stock-borradores",
        JSON.stringify({
          2: {
            version: 2,
            sector_id: "2",
            sector_nombre: "Barra delante",
            empleado: "Karen",
            cantidades: { 306: "2,5" },
            actualizado: new Date().toISOString(),
          },
        }),
      );
    }
  });
  await page.goto("/");

  const jameson = page.locator('input[data-id="306"]');

  await expect(page.locator("#select-sector")).toHaveValue("2");
  await expect(jameson).toHaveValue("2");
  await expect(jameson).toHaveClass(/input-modificado/);
  await expect(page.locator("#dialogo-pregunta")).toContainText("No guardaste Barra delante");
});

test("stock smoke: WhatsApp genera snapshot y abre URL mockeada", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__openedUrls = [];
    globalThis.open = (url) => {
      globalThis.__openedUrls.push(url);
      return null;
    };
  });

  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.click("#btn-wpp-stock");

  const openedUrls = await page.evaluate(() => globalThis.__openedUrls);
  const ultimoSnapshot = await page.evaluate(() => globalThis.__mockUltimoSnapshot);

  expect(openedUrls).toHaveLength(1);
  expect(openedUrls[0]).toContain("https://api.whatsapp.com/send?text=");
  expect(openedUrls[0]).toContain("STOCK%20TOTAL%20BARRA");
  expect(ultimoSnapshot).toBeTruthy();
  expect(ultimoSnapshot.stockPorProducto).toBeTruthy();
});

test("supervisor smoke: carga resumen y cambios globales", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");

  await expect(page.locator("#estado-sectores")).toContainText("Contados");
  await expect(page.locator("#estado-sectores")).toContainText("Pendientes");
  await expect(page.locator("#estado-sectores")).toContainText("Camara");
  await expect(page.locator("#estado-sectores")).toContainText("Deposito Cocina");

  const filas = page.locator("#estado-sectores .supervisor-status-row");
  await expect(filas.filter({ hasText: "Camara" })).toContainText("Karen · ");
  await expect(filas.filter({ hasText: "Camara" })).toContainText("Contado");
  // Contado en otra jornada: queda pendiente, pero se ve quien y cuando.
  await expect(filas.filter({ hasText: "Barra delante" })).toContainText("Luciano · ");
  await expect(filas.filter({ hasText: "Barra delante" })).toContainText("Pendiente");
  await expect(filas.filter({ hasText: "Deposito Cocina" })).toContainText("Nunca se contó");

  await expect(page.locator("#lista-ingresos")).toContainText("Lo cargó Eve");
  await expect(page.locator("#lista-ingresos")).toContainText("Coca Cola +24");

  await expect(page.locator("#lista-cambios-stock")).toContainText("Salida total");
  await expect(page.locator("#lista-cambios-stock")).toContainText("Entrada total");
  await expect(page.locator("#lista-cambios-stock")).toContainText("SALIDAS");
  await expect(page.locator("#lista-cambios-stock")).toContainText("ENTRADAS");
  await expect(page.locator("#lista-cambios-stock")).toContainText("SIN CAMBIOS");

  await page.click("#btn-recargar");

  await expect(page.locator("#lista-cambios-stock")).toContainText("IPA: -6");
  await expect(page.locator("#lista-cambios-stock")).toContainText("Coca Cola: +4");
});

test("supervisor smoke: Enviar stock manda el mismo mensaje con emojis sanos", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.addInitScript(() => {
    globalThis.__openedUrls = [];
    globalThis.open = (url) => {
      globalThis.__openedUrls.push(url);
      return null;
    };
  });
  await page.goto("/supervisor.html");
  await expect(page.locator("#estado-sectores")).toContainText("Contados");

  await page.click("#btn-whatsapp");
  await expect.poll(() => page.evaluate(() => globalThis.__openedUrls.length)).toBe(1);

  const url = await page.evaluate(() => globalThis.__openedUrls[0]);
  // wa.me redirige y cambia los emojis por "?": hay que usar api.whatsapp.com.
  expect(url.startsWith("https://api.whatsapp.com/send?text=")).toBe(true);

  const texto = decodeURIComponent(url.split("text=")[1]);
  expect(texto.startsWith("\u{1F4CA} *STOCK TOTAL BARRA*")).toBe(true);
  expect(texto).toContain("*BARRILES (SIN PINCHAR)*");
  expect(texto).not.toContain("\uFFFD");
});

test("supervisor smoke: acceso directo sin sesion muestra login y bloquea contenido", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/supervisor.html");

  await expect(page.locator("#supervisor-auth-shell")).toContainText("Ingresar al panel");
  await expect(page.locator("#btn-recargar")).toBeHidden();
  await expect(page.locator("#btn-whatsapp")).toBeHidden();
  await expect(page.locator("#estado-sectores")).toBeHidden();
});

test("stock smoke: copiar usa clipboard mockeado sin tocar datos reales", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__copiedTexts = [];
    Object.defineProperty(globalThis.navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          globalThis.__copiedTexts.push(text);
        },
      },
    });
  });

  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  // Con otro sector elegido, el stock total igual trae los barriles.
  await page.selectOption("#select-sector", { label: "Barra delante" });

  await page.click("#btn-copiar-stock");
  await expect(page.locator("#btn-copiar-stock")).toHaveText("Copiado");

  const copiedTexts = await page.evaluate(() => globalThis.__copiedTexts);

  expect(copiedTexts).toHaveLength(1);
  expect(copiedTexts[0]).toContain("STOCK TOTAL BARRA");
  expect(copiedTexts[0]).toContain("*BARRILES (SIN PINCHAR)*");
  expect(copiedTexts[0]).toContain("IPA: 4");
});

test("stock smoke: acceso oculto abre supervisor protegido y permite login", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  for (let i = 0; i < 5; i += 1) {
    await page.click("#titulo-app");
  }

  await expect(page).toHaveURL(/supervisor\.html$/);
  await expect(page.locator("#supervisor-auth-shell")).toContainText("Ingresar al panel");

  await page.fill("#supervisor-login-email", "supervisor@beerlin.online");
  await page.fill("#supervisor-login-password", "1234");
  await page.click("#supervisor-login-submit");

  await expect(page.locator("#estado-sectores")).toContainText("Contados");
});

test("supervisor smoke: cerrar sesion vuelve a bloquear el panel", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");

  await expect(page.locator("#estado-sectores")).toContainText("Contados");
  await page.click("#btn-cerrar-sesion-supervisor");

  await expect(page.locator("#supervisor-auth-shell")).toContainText("Ingresar al panel");
  await expect(page.locator("#btn-recargar")).toBeHidden();
  await expect(page.locator("#estado-sectores")).toBeHidden();
});

test("stock smoke: error de catalogo muestra fallback de carga", async ({ page }) => {
  await mockAppServices(page, { failProductos: true });
  await page.goto("/");

  await expect(page.locator("#lista-productos")).toContainText("No se pudo cargar la app");
  await expect(page.locator("#btn-reintentar-carga")).toBeVisible();
  await expect(page.locator("#btn-guardar")).toBeDisabled();
  await expect(page.locator("#estado-conexion")).toHaveAttribute("data-estado", "error");
});

test("supervisor smoke: errores de servicios muestran fallbacks visuales", async ({ page }) => {
  await mockAppServices(page, {
    authenticatedSupervisor: true,
    failCambios: true,
    failIngresos: true,
    failSectores: true,
  });
  await page.goto("/supervisor.html");

  await expect(page.locator("#lista-ingresos")).toContainText(
    "Error cargando mercadería",
  );
  await expect(page.locator("#estado-sectores")).toContainText(
    "Error cargando sectores",
  );
  await expect(page.locator("#lista-cambios-stock")).toContainText(
    "Error cargando cambios",
  );
});

test("stock smoke: el desplegable de empleados sale de Supabase e ignora un empleado borrado", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    localStorage.setItem("empleado", "Empleado Borrado");
  });
  await page.goto("/");

  await expect(page.locator("#select-empleado option")).toHaveText([
    "Elegí…",
    "Karen",
    "Eve",
    "Nicolas",
    "Luciano",
    "Fiorella",
  ]);
  await expect(page.locator("#select-empleado")).toHaveValue("");
});

test("stock smoke: si fallan los empleados se usa la ultima lista guardada y se puede contar", async ({ page }) => {
  await mockAppServices(page, { failEmpleados: true });
  await page.addInitScript(() => {
    localStorage.setItem(
      "stock-empleados",
      JSON.stringify([{ id: 1, nombre: "Karen" }, { id: 2, nombre: "Eve" }]),
    );
    localStorage.setItem("empleado", "Nuevo");
  });
  await page.goto("/");

  await expect(page.locator("#select-empleado option")).toHaveText([
    "Elegí…",
    "Karen",
    "Eve",
    "Nuevo",
  ]);
  await expect(page.locator("#select-empleado")).toHaveValue("Nuevo");
  await expect(page.locator("#aviso-stock")).toContainText("lista de empleados");

  await page.selectOption("#select-sector", { label: "Camara" });
  await expect(page.locator(".categoria-bloque").first()).toBeVisible();
});

test("stock smoke: sin internet el conteo queda pendiente y se envia al volver la conexion", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();
  await page.locator('input[data-id="101"]').fill("6");

  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
  });

  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("Camara quedó guardado en este celular");

  await expect(page.locator("#aviso-stock")).toContainText("1 conteo sin enviar");
  await expect(page.locator("#estado-conexion")).toHaveText("1 sin enviar");
  await expect(page.locator("#select-sector")).toHaveValue("");

  // Vuelve internet: se envia solo.
  await page.evaluate(() => {
    globalThis.__mockSinRed = false;
    window.dispatchEvent(new Event("online"));
  });

  await expect(page.locator("#aviso-stock")).toContainText("Se envió el conteo pendiente de Camara");
  await expect(page.locator("#estado-conexion")).toHaveText("En línea");

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  const ipa = guardado.find((item) => String(item.producto_id) === "101");
  expect(ipa.cantidad).toBe(6);
  expect(ipa.empleado).toBe("Karen");

  const pendientes = await page.evaluate(() => localStorage.getItem("stock-pendientes"));
  expect(pendientes).toBeNull();
});

test("stock smoke: un pendiente no pisa un conteo mas nuevo del mismo sector", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem("preparado")) return;
    sessionStorage.setItem("preparado", "1");
    localStorage.setItem(
      "stock-pendientes",
      JSON.stringify([
        {
          id: "p1",
          sector_id: "1",
          sector_nombre: "Camara",
          empleado: "Karen",
          creado: "2026-11-17T10:00:00.000Z",
          registros: [{ producto_id: 101, sector_id: "1", cantidad: 3 }],
        },
      ]),
    );
    globalThis.__mockInventarioSector = {
      1: [{ producto_id: 101, cantidad: 9, ultima_actualizacion: "2026-11-17T11:00:00+00:00" }],
    };
  });

  const mensajes = aceptarDialogos(page);
  await page.goto("/");
  await expect.poll(() => mensajes.join("\n")).toContain("ya tiene un conteo más nuevo");

  expect(await page.evaluate(() => globalThis.__mockUltimoGuardado)).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem("stock-pendientes"))).toBeNull();
});

test("stock smoke: lo tipeado se recupera si se recarga la pagina", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page
    .locator(".categoria-titulo", { hasText: "Barriles (sin pinchar)" })
    .click();
  await page.locator('input[data-id="101"]').fill("12");

  // Aunque el celu quede con otro empleado elegido, se retoma con quien lo contaba.
  await page.evaluate(() => localStorage.setItem("empleado", "Luciano"));
  await page.reload();

  await expect(page.locator("#select-sector")).toHaveValue("1");
  await expect(page.locator("#select-empleado")).toHaveValue("Karen");
  await expect(page.locator('input[data-id="101"]')).toHaveValue("12");
  await expect(page.locator('input[data-id="101"]')).toHaveClass(/input-modificado/);

  // Al volver a abrir la app pregunta que hacer con lo que quedo sin guardar.
  const pregunta = page.locator("#dialogo-pregunta");
  await expect(pregunta).toContainText("No guardaste Camara");
  await expect(pregunta).toContainText("Karen cargó 1 producto");

  // "Guardar ahora" guarda (con el mismo aviso de lo que queda en 0) y borra el borrador.
  await responder(page, "guardar");
  await responder(page, "guardar-igual");
  await expect(page.locator("#select-sector")).toHaveValue("");
  expect(await page.evaluate(() => localStorage.getItem("stock-borradores"))).toBeNull();
});

test("stock smoke: si se cambia rapido de sector, la carga vieja no pisa al sector nuevo", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockDemoraSector = { 1: 600 };
  });
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.selectOption("#select-sector", { label: "Barra delante" });

  await page.waitForTimeout(900);

  await expect(page.locator("#select-sector")).not.toHaveValue("1");
  await expect(page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" })).toHaveCount(0);

  // El aviso compara con el sector actual: Coca Cola tiene 6 en Camara y 8 en Barra delante.
  await page.fill("#buscar-producto", "gin");
  await page.locator('input[data-id="301"]').fill("3");
  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta")).toContainText("Coca Cola (8)");
  await responder(page, "guardar-igual");
  await expect(page.locator("#comprobante-conteo")).toContainText("Barra delante guardado");

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  expect(guardado.every((fila) => fila.sector_id === "2")).toBe(true);
});

test("supervisor smoke: admin agrega y elimina empleados, categorias y productos", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");

  const admin = page.locator("#seccion-admin");
  const mensaje = page.locator("#admin-mensaje");

  await expect(admin).toBeHidden();
  const irA = (pestana) => page.click(`[data-pestana="${pestana}"]`);
  await irA("equipo");
  await expect(admin).toBeVisible();
  await expect(page.locator("#vista-resumen")).toBeHidden();
  await expect(page.locator('[data-pestana="equipo"]')).toHaveAttribute("aria-current", "page");

  // Empleados
  const bloqueEmpleados = admin.locator('[data-bloque="empleados"]');
  await bloqueEmpleados.locator('input[name="nombre"]').fill("Juan");
  await bloqueEmpleados.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('Empleado "Juan" agregado.');
  await expect(bloqueEmpleados.locator(".admin-item")).toHaveCount(6);

  await bloqueEmpleados.locator('input[name="nombre"]').fill("karen");
  await bloqueEmpleados.locator('button[type="submit"]').click();
  await expect(mensaje).toContainText("Ya existe");
  await expect(mensaje).toHaveClass(/admin-mensaje-error/);

  page.once("dialog", (dialog) => dialog.accept());
  await bloqueEmpleados.locator('[data-accion="eliminar-empleado"][data-nombre="Juan"]').click();
  await expect(mensaje).toHaveText('Empleado "Juan" eliminado.');
  await expect(bloqueEmpleados.locator(".admin-item")).toHaveCount(5);

  // Categorias: con productos no se puede borrar; una nueva vacia si
  const bloqueCategorias = admin.locator('[data-bloque="categorias"]');
  await expect(
    bloqueCategorias.locator('[data-accion="eliminar-categoria"][data-nombre="Cervezas"]'),
  ).toBeDisabled();
  await bloqueCategorias.locator('input[name="nombre"]').fill("Sidras");
  await bloqueCategorias.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('Categoría "Sidras" agregada.');

  // Productos
  await irA("productos");
  const bloqueProductos = admin.locator('[data-bloque="productos"]');
  await bloqueProductos.locator('input[name="nombre"]').fill("Sidra Pera");
  await bloqueProductos.locator('select[name="categoria_id"]').selectOption({ label: "Sidras" });
  await bloqueProductos.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('Producto "Sidra Pera" agregado.');
  await expect(
    bloqueCategorias.locator('[data-accion="eliminar-categoria"][data-nombre="Sidras"]'),
  ).toBeDisabled();

  // Borrar producto con stock: la confirmacion avisa unidades y sectores
  let textoConfirmacion = "";
  page.once("dialog", (dialog) => {
    textoConfirmacion = dialog.message();
    dialog.accept();
  });
  await bloqueProductos.locator("summary", { hasText: "Gaseosas" }).click();
  await bloqueProductos.locator('[data-accion="eliminar-producto"][data-nombre="Coca Cola"]').click();
  await expect(mensaje).toHaveText('Producto "Coca Cola" eliminado.');
  expect(textoConfirmacion).toContain("Tiene 8 unidad(es) en 1 sector(es).");
  expect(textoConfirmacion).toContain("historial de capturas");

  // Cancelar la confirmacion no borra nada
  page.once("dialog", (dialog) => dialog.dismiss());
  await bloqueProductos.locator("summary", { hasText: "Sidras" }).click();
  await bloqueProductos.locator('[data-accion="eliminar-producto"][data-nombre="Sidra Pera"]').click();
  await expect(
    bloqueProductos.locator('[data-accion="eliminar-producto"][data-nombre="Sidra Pera"]'),
  ).toHaveCount(1);

  // Mover un producto a otra categoria
  await bloqueProductos.locator("summary", { hasText: "Aguas" }).click();
  await bloqueProductos.locator('[data-accion="mover-producto"][data-nombre="Agua"]').click();
  const formMover = bloqueProductos.locator(".admin-form-mover");
  await expect(formMover).toHaveCount(1);
  await expect(formMover.locator("option", { hasText: "Aguas (actual)" })).toBeDisabled();

  // Cancelar cierra el selector sin llamar a nada
  await formMover.locator('[data-accion="cancelar-mover"]').click();
  await expect(formMover).toHaveCount(0);

  await bloqueProductos.locator('[data-accion="mover-producto"][data-nombre="Agua"]').click();
  await formMover.locator("select").selectOption({ label: "Gaseosas" });
  await formMover.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('Producto "Agua" movido a Gaseosas.');
  await bloqueProductos.locator("summary", { hasText: "Gaseosas" }).click();
  await expect(
    bloqueProductos.locator('details[data-categoria="2"] [data-nombre="Agua"]').first(),
  ).toBeVisible();

  // No avisar si esta en 0
  await irA("reglas");
  const bloqueSinAviso = admin.locator('[data-bloque="sin-aviso"]');
  await expect(bloqueSinAviso).toContainText("Todos los productos avisan.");
  await bloqueSinAviso.locator("select").selectOption({ label: "Gin" });
  await bloqueSinAviso.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('"Gin" ya no se avisa cuando está en 0.');
  await expect(bloqueSinAviso.locator(".admin-item")).toHaveCount(1);
  await bloqueSinAviso.locator('[data-accion="volver-a-avisar"]').click();
  await expect(mensaje).toHaveText('"Gin" vuelve a avisarse cuando está en 0.');
  await expect(bloqueSinAviso).toContainText("Todos los productos avisan.");

  // Se cuentan con decimales
  const bloqueDecimales = admin.locator('[data-bloque="decimales"]');
  await expect(bloqueDecimales).toContainText("Todos los productos se cuentan en enteros.");
  await bloqueDecimales.locator("select").selectOption({ label: "Gin" });
  await bloqueDecimales.locator('button[type="submit"]').click();
  await expect(mensaje).toHaveText('"Gin" ahora se puede contar con decimales.');
  await expect(bloqueDecimales.locator(".admin-item")).toHaveCount(1);
  let textoQuitar = "";
  page.once("dialog", (dialog) => {
    textoQuitar = dialog.message();
    dialog.accept();
  });
  await bloqueDecimales.locator('[data-accion="quitar-decimales"]').click();
  await expect(mensaje).toHaveText('"Gin" vuelve a contarse en enteros.');
  expect(textoQuitar).toContain('¿Contar "Gin" solo en enteros?');
  await expect(bloqueDecimales).toContainText("Todos los productos se cuentan en enteros.");

  // No hace falta contarlos siempre: la categoria entera y despues uno solo.
  const bloqueNoContar = admin.locator('[data-bloque="no-contar"]');
  await expect(bloqueNoContar).toContainText("Todos los productos se cuentan siempre.");
  await bloqueNoContar.locator("select").selectOption({ label: "Todo Destilados, licores y aperitivos (6)" });
  await bloqueNoContar.locator('button[type="submit"]').click();
  await expect(mensaje).toContainText('"Destilados, licores y aperitivos" ya no hace falta contarlo siempre');
  await bloqueNoContar.locator("summary").click();
  await expect(bloqueNoContar.locator(".admin-item")).toHaveCount(6);
  await expect(bloqueNoContar.locator(".admin-item").first()).toContainText("contado hoy");
  page.once("dialog", (dialog) => dialog.accept());
  await bloqueNoContar.locator('[aria-label="Volver a contar siempre Gin"]').click();
  await expect(mensaje).toHaveText('"Gin" vuelve a contarse siempre.');
  await expect(bloqueNoContar.locator(".admin-item")).toHaveCount(5);

  const llamadas = await page.evaluate(() => globalThis.__mockAdminLlamadas.map((l) => l.nombre));
  expect(llamadas).toEqual([
    "agregarEmpleado",
    "agregarEmpleado",
    "eliminarEmpleado",
    "agregarCategoria",
    "agregarProducto",
    "eliminarProducto",
    "moverProducto",
    "cambiarAvisoSinStock",
    "cambiarAvisoSinStock",
    "cambiarDecimales",
    "cambiarDecimales",
    "cambiarContarSiempre",
    "cambiarContarSiempre",
  ]);
});

test("supervisor smoke: buscar productos en encargados y conservar lo buscado al cambiar de pestaña", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");
  await page.click('[data-pestana="productos"]');

  const productos = page.locator('[data-bloque="productos"]');
  const visibles = productos.locator(".admin-item:visible");
  await expect(visibles).toHaveCount(0);

  await page.fill("#buscar-admin", "CHÍVAS");
  await expect(visibles).toHaveCount(2);

  await page.click('[data-pestana="equipo"]');
  await expect(productos).toBeHidden();
  await page.click('[data-pestana="productos"]');
  await expect(visibles).toHaveCount(2);

  await page.fill("#buscar-admin", "no existe");
  await expect(page.locator("#admin-sin-resultados")).toBeVisible();

  // Al borrar lo buscado, las categorias vuelven a quedar cerradas.
  await page.fill("#buscar-admin", "");
  await expect(visibles).toHaveCount(0);
  await expect(productos.locator("details:visible")).toHaveCount(4);
});

test("supervisor smoke: Stock muestra cantidades por sector, busca y filtra", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");
  await page.click('[data-pestana="stock"]');
  await expect(page.locator("#vista-resumen")).toBeHidden();

  const lista = page.locator("#lista-stock");
  const visibles = lista.locator(".consulta-item:visible");
  await expect(lista.locator("details")).toHaveCount(4);
  await expect(visibles).toHaveCount(0);

  await page.fill("#buscar-stock", "cola");
  await expect(visibles).toHaveCount(1);
  await expect(visibles.locator(".stock-total")).toHaveText("14");
  await expect(visibles).toContainText("Barra delante 8");
  await expect(visibles).toContainText("Camara 6");

  await page.selectOption("#filtro-sector", { label: "Camara" });
  await expect(visibles.locator(".stock-total")).toHaveText("6");

  // Nunca contado no es lo mismo que 0.
  await page.fill("#buscar-stock", "stout");
  await expect(visibles).toContainText("Sin contar");
  await page.fill("#buscar-stock", "no existe");
  await expect(lista).toContainText("Ningún producto con ese nombre");

  // Lo que quedo abierto sigue abierto despues de buscar y de actualizar.
  await page.fill("#buscar-stock", "");
  await lista.locator("summary", { hasText: "Gaseosas" }).click();
  await expect(visibles).toHaveCount(1);
  await page.fill("#buscar-stock", "gin");
  await page.fill("#buscar-stock", "");
  await expect(visibles).toHaveCount(1);
  await page.click("#btn-recargar");
  await expect(page.locator("#btn-recargar")).toHaveText("Actualizar");
  await expect(visibles).toHaveCount(1);

  await page.click("#btn-cerrar-sesion-supervisor");
  await expect(page.locator("#vista-stock")).toBeHidden();
});

test("supervisor smoke: sin sesion no se ven las pestañas y al cerrar sesion se oculta el panel", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/supervisor.html");

  await expect(page.locator("#pestanas-encargados")).toBeHidden();
  await expect(page.locator("#seccion-admin")).toBeHidden();

  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");
  await page.click('[data-pestana="productos"]');
  await expect(page.locator("#seccion-admin")).toBeVisible();

  await page.click("#btn-cerrar-sesion-supervisor");
  await expect(page.locator("#pestanas-encargados")).toBeHidden();
  await expect(page.locator("#seccion-admin")).toBeHidden();
});

test("stock smoke: ¿Hay en stock? busca en todos los sectores", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  // No hace falta elegir empleado ni sector.
  await page.click("#btn-consulta-stock");
  const dialogo = page.locator("#dialogo-consulta");
  await expect(dialogo).toBeVisible();
  await expect(page.locator("#buscar-consulta")).toBeFocused();

  await page.fill("#buscar-consulta", "coca");
  const coca = dialogo.locator(".consulta-item", { hasText: "Coca Cola" });
  await expect(coca.locator(".consulta-estado")).toHaveText("Hay");
  // Dice donde, sin cantidades (las ve el encargado).
  await expect(coca.locator("li")).toHaveText([/^Barra delante · hoy/, /^Camara · hoy/]);

  await page.fill("#buscar-consulta", "stout");
  await expect(dialogo.locator(".consulta-item .consulta-estado")).toHaveText("Sin contar");

  await page.fill("#buscar-consulta", "fernet");
  await expect(dialogo).toContainText('No hay ningún producto con "fernet"');

  await page.click("#btn-cerrar-consulta");
  await expect(dialogo).toBeHidden();
});

test("stock smoke: ¿Hay en stock? arranca con lo buscado y avisa sin internet", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.click("#btn-consulta-stock");

  await expect(page.locator("#buscar-consulta")).toHaveValue("red ipa");
  await expect(page.locator("#dialogo-consulta .consulta-estado")).toHaveText("Hay");
  // En un campo de busqueda el primer Escape borra el texto y el segundo cierra.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialogo-consulta")).toBeHidden();

  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
  });
  await page.click("#btn-consulta-stock");
  await expect(page.locator("#dialogo-consulta")).toContainText("No se pudo consultar el stock");

  await page.evaluate(() => {
    globalThis.__mockSinRed = false;
  });
  await page.click('[data-accion="reintentar-consulta"]');
  await expect(page.locator("#dialogo-consulta .consulta-estado")).toHaveText("Hay");
});

test("stock smoke: el resto en 0 completa la categoria y avisa si antes habia", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });

  // Barriles: antes habia IPA (4) y Red Ipa (2). Se carga solo IPA.
  const barriles = page.locator(".categoria-bloque", { hasText: "Barriles (sin pinchar)" });
  const contador = barriles.locator(".categoria-count");
  await barriles.locator(".categoria-titulo").click();
  const total = await barriles.locator("input[data-id]").count();
  await page.locator('input[data-id="101"]').fill("3");
  await expect(contador).toHaveText(`1 de ${total}`);

  // Buscando no se ofrece: habria productos ocultos.
  await page.fill("#buscar-producto", "ipa");
  await expect(barriles.locator(".btn-resto")).toBeHidden();
  await page.fill("#buscar-producto", "");
  await barriles.locator(".categoria-titulo").click();

  await barriles.locator(".btn-resto").click();
  await expect(page.locator("#dialogo-pregunta li")).toHaveText(["Red Ipa (2)"]);
  await responder(page, "revisar");
  await expect(page.locator('input[data-id="108"]')).toBeFocused();
  await expect(page.locator('input[data-id="108"]')).toHaveValue("");

  await barriles.locator(".btn-resto").click();
  await responder(page, "guardar-igual");
  await expect(page.locator('input[data-id="108"]')).toHaveValue("0");
  await expect(page.locator('input[data-id="101"]')).toHaveValue("3");
  await expect(barriles.locator(".categoria-estado")).toBeVisible();
  await expect(barriles.locator(".btn-resto")).toBeHidden();
  await expect(page.locator("#progreso-conteo")).toContainText("1 de");
  await expect(page.locator("#sin-guardar")).toContainText(`${total} productos`);
});

test("stock smoke: lo que no se cuenta siempre conserva su stock si queda vacio", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      categorias: [{ id: 1, nombre: "Gaseosas" }, { id: 7, nombre: "Vinos" }],
      productos: [
        { id: 201, nombre: "Coca Cola", categoria_id: 1, orden: 1 },
        { id: 301, nombre: "Malbec", categoria_id: 7, orden: 2, contar_siempre: false },
        { id: 302, nombre: "Torrontes", categoria_id: 7, orden: 3, contar_siempre: false },
        { id: 303, nombre: "Vino de la casa", categoria_id: 7, orden: 4 },
      ],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
  });
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });

  // Van aparte, al final, y no suman al progreso.
  await expect(page.locator(".categoria-bloque")).toHaveCount(3);
  await expect(page.locator(".categoria-bloque").last()).toHaveClass(/categoria-opcional/);
  await expect(page.locator(".nota-opcionales")).toContainText("siguen como estaban");
  await expect(page.locator("#progreso-conteo")).toHaveText("0 de 2 categorías completas");

  await page.locator(".categoria-titulo").first().click();
  await page.locator('input[data-id="201"]').fill("5");
  await page.locator(".categoria-titulo").last().click();
  await page.locator('input[data-id="302"]').fill("0");
  await page.locator('input[data-id="302"]').blur();
  await page.click("#btn-guardar");

  // Antes habia Malbec (3) y Vino de la casa (1): solo avisa del que pasa a 0.
  const cartel = page.locator("#dialogo-pregunta");
  await expect(cartel).toContainText("Vino de la casa (1)");
  await expect(cartel).not.toContainText("Malbec");
  await responder(page, "guardar-igual");
  await expect(page.locator("#comprobante-conteo")).toBeVisible();

  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  expect(guardado.map((r) => [r.producto_id, r.cantidad])).toEqual([
    ["201", 5],
    ["303", 0],
    ["302", 0],
  ]);
});

async function abrirMercaderia(page, { sector = "Camara" } = {}) {
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.click("#btn-mercaderia");
  await expect(page.locator("#mercaderia-empleado")).toHaveValue("Karen");
  await page.selectOption("#mercaderia-sector", { label: sector });
}

test("stock smoke: Llego mercaderia suma solo lo cargado", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await abrirMercaderia(page);

  const filas = page.locator("#mercaderia-productos .producto-fila:visible");
  await expect(filas).toHaveCount(0);
  await page.click("#btn-sumar-mercaderia");
  await expect(page.locator("#mercaderia-aviso")).toContainText("Cargá cuánto llegó");

  await page.fill("#buscar-mercaderia", "coca");
  await expect(filas).toHaveCount(1);
  await page.locator('#mercaderia-productos input[data-id="201"]').fill("24");
  // Lo cargado sigue a la vista al buscar otro.
  await page.fill("#buscar-mercaderia", "jameson");
  await expect(filas).toHaveCount(2);
  // Lo buscado queda arriba: abajo lo taparia el teclado del celu.
  const alto = (id) =>
    page.locator(`#mercaderia-productos input[data-id="${id}"]`).boundingBox().then(({ y }) => y);
  expect(await alto(306)).toBeLessThan(await alto(201));
  await page.locator('#mercaderia-productos input[data-id="306"]').fill("2");

  await page.click("#btn-sumar-mercaderia");
  await expect(page.locator("#dialogo-pregunta")).toContainText("Coca Cola: +24");
  await responder(page, "sumar");
  await expect(page.locator("#dialogo-mercaderia")).toBeHidden();
  await expect(page.locator("#aviso-stock")).toContainText("Se sumó la mercadería a Camara: 2 productos.");

  const ingresos = await page.evaluate(() => [...globalThis.__mockIngresos.values()]);
  expect(ingresos).toHaveLength(1);
  expect(ingresos[0]).toMatchObject({ sector_id: "1", empleado: "Karen", productos: { 201: 24, 306: 2 } });
  expect(ingresos[0].id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  // No guarda un conteo: el resto del sector no cambia.
  expect(await page.evaluate(() => globalThis.__mockUltimoGuardado)).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem("stock-ingreso"))).toBeNull();
});

test("stock smoke: si se corta la señal al sumar, reintentar no suma dos veces", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await abrirMercaderia(page);
  await page.fill("#buscar-mercaderia", "coca");
  await page.locator('#mercaderia-productos input[data-id="201"]').fill("24");
  await page.evaluate(() => {
    globalThis.__mockCorteAlSumar = true;
  });
  await page.click("#btn-sumar-mercaderia");
  await responder(page, "sumar");

  const panel = page.locator("#mercaderia-sin-confirmar");
  await expect(panel).toContainText("no sabemos si se llegó a sumar");
  await expect(page.locator("#btn-sumar-mercaderia")).toBeHidden();

  // Cerrar y volver a abrir no lo pierde ni deja cargarlo de nuevo.
  await page.click("#btn-cerrar-mercaderia");
  await page.click("#btn-mercaderia");
  await expect(panel).toContainText("Coca Cola: +24");
  await expect(page.locator("#mercaderia-formulario")).toBeHidden();

  await page.evaluate(() => {
    globalThis.__mockCorteAlSumar = false;
  });
  await panel.locator('[data-accion="reintentar-ingreso"]').click();
  await expect(page.locator("#aviso-stock")).toContainText("Se sumó la mercadería a Camara: 1 producto.");
  expect(await page.evaluate(() => globalThis.__mockIngresos.size)).toBe(1);
});

test("stock smoke: la mercaderia espera a que salga un conteo pendiente y cuida los barriles", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await abrirMercaderia(page, { sector: "Barra delante" });
  await page.fill("#buscar-mercaderia", "red ipa");
  await page.locator('#mercaderia-productos input[data-id="108"]').fill("1");
  await page.click("#btn-sumar-mercaderia");
  await expect(page.locator("#mercaderia-aviso")).toContainText("Los barriles se cuentan en Cámara");

  await page.selectOption("#mercaderia-sector", { label: "Camara" });
  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
    localStorage.setItem(
      "stock-pendientes",
      JSON.stringify([{ id: "a", sector_id: "1", sector_nombre: "Camara", registros: [], creado: new Date().toISOString() }]),
    );
  });
  await page.click("#btn-sumar-mercaderia");
  await responder(page, "sumar");
  await expect(page.locator("#mercaderia-aviso")).toContainText("Hay un conteo de Camara sin enviar");
  expect(await page.evaluate(() => globalThis.__mockIngresos)).toBeUndefined();
  await expect(page.locator('#mercaderia-productos input[data-id="108"]')).toHaveValue("1");
});

test("stock smoke: un conteo vacio pide confirmacion aparte", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });

  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta")).toContainText("No cargaste ninguna cantidad");
  await responder(page, "seguir");
  expect(await page.evaluate(() => globalThis.__mockUltimoGuardado)).toBeUndefined();

  // Lo cargado como 0 cuenta como cargado: solo avisa por lo que quedo vacio.
  await page.fill("#buscar-producto", "ipa");
  await page.locator('input[data-id="101"]').fill("0");
  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta li")).toHaveText(["Red Ipa (2)", "Coca Cola (6)"]);
});

test("stock smoke: sin conexion compara con lo ultimo que vio el celular", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.waitForFunction(() => localStorage.getItem("stock-visto"));
  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
  });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");
  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta")).toContainText("lo último que vio este celular (hoy");
  await expect(page.locator("#dialogo-pregunta")).toContainText("IPA (4)");
  await responder(page, "guardar-igual");
  await expect(page.locator("#comprobante-conteo")).toContainText("quedó guardado en este celular");
});

test("stock smoke: sin conexion no compara, lo dice y deja guardar", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
  });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");
  // Un celular que nunca vio el stock de este sector.
  await page.evaluate(() => localStorage.removeItem("stock-visto"));
  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta")).toContainText("no se puede comparar");
  await responder(page, "guardar-igual");
  await expect(page.locator("#comprobante-conteo")).toContainText("quedó guardado en este celular");
});

test("stock smoke: Corregir reabre lo guardado y reemplaza al que esperaba internet", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "ipa");
  await page.locator('input[data-id="101"]').fill("4");
  await page.locator('input[data-id="108"]').fill("20");
  await page.evaluate(() => {
    globalThis.__mockSinRed = true;
  });
  await guardarConteo(page);
  await expect(page.locator("#estado-conexion")).toHaveText("1 sin enviar");

  await page.click('#comprobante-conteo [data-accion="corregir"]');
  await expect(page.locator("#select-sector")).toHaveValue("1");
  await expect(page.locator('input[data-id="101"]')).toHaveValue("4");
  await expect(page.locator('input[data-id="108"]')).toHaveValue("20");
  await expect(page.locator('input[data-id="201"]')).toHaveValue("");

  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("2");
  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("Camara");
  await expect(page.locator("#estado-conexion")).toHaveText("1 sin enviar");

  const pendientes = await page.evaluate(() => JSON.parse(localStorage.getItem("stock-pendientes")));
  expect(pendientes).toHaveLength(1);
  expect(pendientes[0].registros.find((r) => r.producto_id === "108").cantidad).toBe(2);
});

test("stock smoke: WhatsApp con algo sin guardar pide guardar antes", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__openedUrls = [];
    globalThis.open = (url) => globalThis.__openedUrls.push(url);
  });
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");

  await page.click("#btn-wpp-stock");
  await expect(page.locator("#dialogo-pregunta")).toContainText("Camara está sin guardar");
  expect(await page.evaluate(() => globalThis.__openedUrls.length)).toBe(0);

  await responder(page, "guardar");
  await responder(page, "guardar-igual");
  await expect.poll(() => page.evaluate(() => globalThis.__openedUrls.length)).toBe(1);
  expect(Array.isArray(await page.evaluate(() => globalThis.__mockUltimoGuardado))).toBe(true);
});

test("stock smoke: guardar al cambiar de sector sigue con el sector elegido", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await responder(page, "guardar");
  await responder(page, "guardar-igual");

  await expect(page.locator("#aviso-stock")).toContainText("Camara guardado.");
  await expect(page.locator("#select-sector")).toHaveValue("2");
  await expect(page.locator(".categoria-bloque").first()).toBeVisible();
  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  expect(guardado.every((fila) => fila.sector_id === "1")).toBe(true);
});

test("stock smoke: al volver a la app despues de un rato avisa que falta guardar", async ({ page }) => {
  await page.clock.install();
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");

  const salirYVolver = async (tiempo) => {
    const cambiar = (estado) =>
      page.evaluate((valor) => {
        Object.defineProperty(document, "visibilityState", { configurable: true, value: valor });
        document.dispatchEvent(new Event("visibilitychange"));
      }, estado);
    await cambiar("hidden");
    await page.clock.fastForward(tiempo);
    await cambiar("visible");
  };
  const pregunta = page.locator("#dialogo-pregunta");

  // Una salida corta (contestar un mensaje) no molesta.
  await salirYVolver("00:20");
  await expect(pregunta).toBeHidden();

  await salirYVolver("05:00");
  await expect(pregunta).toContainText("No guardaste Camara");
  await responder(page, "seguir");
  await expect(page.locator('input[data-id="108"]')).toHaveValue("3");

  // Al otro dia ofrece empezar de cero.
  await salirYVolver("20:00:00");
  await responder(page, "cero");
  await expect(page.locator('input[data-id="108"]')).toHaveValue("");
  await expect(page.locator("#sin-guardar")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("stock-borradores"))).toBeNull();
});

test("stock smoke: cerrar la pestaña con algo sin guardar dispara el aviso del navegador", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });

  const tipos = [];
  page.on("dialog", async (dialog) => {
    tipos.push(dialog.type());
    await dialog.accept();
  });

  await page.fill("#buscar-producto", "red ipa");
  await page.locator('input[data-id="108"]').fill("3");
  await page.reload();
  expect(tipos).toEqual(["beforeunload"]);

  // Ya guardado, no molesta.
  await responder(page, "guardar");
  await responder(page, "guardar-igual");
  await expect(page.locator("#comprobante-conteo")).toBeVisible();
  await page.reload();
  expect(tipos).toHaveLength(1);
});

test("stock smoke: en el celu, al contar, empleado y sector quedan en una linea", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await mockAppServices(page);
  await page.goto("/");

  const cambiar = page.locator("#btn-cambiar-seleccion");
  const compartir = page.locator("#btn-wpp-stock");
  await expect(cambiar).toBeHidden();
  await expect(compartir).toBeVisible();

  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await expect(page.locator("#seleccion-texto")).toHaveText("Karen · Camara");
  await expect(page.locator("#select-sector")).toBeHidden();
  await expect(compartir).toBeHidden();

  // La lista arranca en el primer tercio de la pantalla.
  const lista = await page.locator("#lista-productos").boundingBox();
  expect(lista.y).toBeLessThan(260);

  await cambiar.click();
  await expect(cambiar).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#btn-mercaderia")).toBeVisible();
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await expect(page.locator("#seleccion-texto")).toHaveText("Karen · Barra delante");
  await expect(page.locator("#select-sector")).toBeHidden();

  // Al guardar vuelve todo a la vista para elegir otro sector.
  await page.locator(".categoria-titulo").first().click();
  await page.locator("#lista-productos input:visible").first().fill("2");
  await page.locator("#lista-productos input:visible").first().blur();
  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toBeVisible();
  await expect(page.locator("#select-sector")).toBeVisible();
  await expect(compartir).toBeVisible();
  await context.close();
});

test("stock smoke: salir enseguida de una cantidad no vuelve a meter el foco", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await page.locator(".categoria-titulo").first().click();

  const tieneFoco = await page.evaluate(async () => {
    const input = document.querySelector("#lista-productos input");
    input.focus();
    input.blur();
    await new Promise((resolve) => setTimeout(resolve, 50));
    return document.activeElement === input;
  });

  expect(tieneFoco).toBe(false);
});

test("stock smoke: una pregunta que se abre al cerrarse otra tambien se puede contestar", async ({ page }) => {
  await mockAppServices(page);
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });
  await page.selectOption("#select-sector", { label: "Camara" });
  await page.locator(".categoria-titulo").first().click();
  await page.locator('input[data-id="101"]').fill("7");
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await expect(page.locator("#dialogo-pregunta")).toContainText("sin guardar");

  // En el mismo instante: contesta la primera y vuelve a cambiar de sector.
  await page.evaluate(() => {
    document.querySelector('#dialogo-pregunta [data-accion="seguir"]').click();
    const sector = document.getElementById("select-sector");
    sector.value = "2";
    sector.dispatchEvent(new Event("change", { bubbles: true }));
  });

  await responder(page, "sin-guardar");
  await expect(page.locator("#select-sector")).toHaveValue("2");
});

test("supervisor smoke: en el celu, Actualizar y Enviar stock estan solo en Resumen", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.goto("/supervisor.html");

  await expect(page.locator("#btn-recargar")).toBeVisible();
  await page.click('[data-pestana="productos"]');
  await expect(page.locator("#buscar-admin")).toBeVisible();
  await expect(page.locator("#btn-recargar")).toBeHidden();
  await expect(page.locator("#btn-whatsapp")).toBeHidden();

  // Al buscar, el buscador sube hasta las pestañas: el teclado tapa media pantalla.
  await page.fill("#buscar-admin", "chivas");
  await expect
    .poll(async () => (await page.locator("#buscar-admin").boundingBox()).y)
    .toBeLessThan(80);
  await page.click('[data-pestana="resumen"]');
  await expect(page.locator("#btn-whatsapp")).toBeVisible();
  await context.close();
});

test("supervisor smoke: Planillas arma las hojas A4 del sector y al imprimir se ven solo ellas", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.addInitScript(() => {
    globalThis.__impresiones = 0;
    globalThis.print = () => (globalThis.__impresiones += 1);
  });
  await page.goto("/supervisor.html");
  await page.click('[data-pestana="planillas"]');
  await expect(page.locator("#planilla-sector option")).toHaveText([
    "Camara y Barra delante",
    "Deposito Cocina",
  ]);
  await expect(page.locator("#planillas-resumen")).toContainText("Sale 1 carilla");
  await expect(page.locator("#planillas-resumen")).toContainText("Elegí papel A4");
  await page.click("#btn-imprimir-planillas");
  expect(await page.evaluate(() => globalThis.__impresiones)).toBe(1);

  const hoja = page.locator(".planilla");
  await expect(hoja).toHaveCount(1);
  await expect(hoja).toBeHidden();

  await page.emulateMedia({ media: "print" });
  await expect(hoja).toBeVisible();
  await expect(page.locator(".container")).toBeHidden();
  await expect(hoja.locator(".planilla-fila")).toHaveCount(16);

  // Las 4 marcas y el pie, enteros dentro de la hoja y sin nada encima (hacen falta para leer la foto).
  const medidas = await hoja.evaluate((el) => {
    const caja = el.getBoundingClientRect();
    const dentro = (r) =>
      r.left >= caja.left && r.right <= caja.right && r.top >= caja.top && r.bottom <= caja.bottom;
    const cajas = (selector) => [...el.querySelectorAll(selector)].map((n) => n.getBoundingClientRect());
    const pisa = (a, b) =>
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const marcas = cajas(".planilla-marca");
    const contenido = cajas("h1, ol, .planilla-qr, .planilla-fila, .planilla-datos");

    return {
      dentro: [...marcas, ...cajas(".planilla-pie")].map(dentro),
      pisadas: marcas.filter((marca) => contenido.some((caja) => pisa(marca, caja))).length,
    };
  });
  expect(medidas.dentro).toEqual([true, true, true, true, true]);
  expect(medidas.pisadas).toBe(0);

  await page.emulateMedia({ media: "screen" });
  await page.click('[data-pestana="resumen"]');
  await expect(hoja).toHaveCount(0);
  await expect(page.locator("#vista-planillas")).toBeHidden();
});

test("supervisor smoke: la planilla diaria entra en la hoja aunque haya nombres largos", async ({ page }) => {
  await mockAppServices(page, { authenticatedSupervisor: true });
  await page.route("**/js/services/catalogoService.js*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `
        const largo = "Terraza de los Andes Cabernet Sauvignon Gran Reserva";
        export const getSectores = async () => [{ id: 4, nombre: "Barra delante" }, { id: 5, nombre: "Camara" }];
        export const getCategorias = async () => [{ id: 1, nombre: "Destilados, licores y aperitivos" }];
        export const getProductos = async () => Array.from({ length: 90 }, (_, i) => (
          { id: i + 1, nombre: i % 2 ? largo : "Soda", categoria_id: 1, permite_decimales: i % 5 === 0 }
        ));
        export const getEmpleados = async () => [];
      `,
    }),
  );
  await page.addInitScript(() => (globalThis.print = () => {}));
  await page.goto("/supervisor.html");
  await page.click('[data-pestana="planillas"]');
  await expect(page.locator("#planilla-sector option")).toHaveText(["Camara y Barra delante"]);
  await page.click("#btn-imprimir-planillas");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".planilla")).toHaveCount(2);

  const problemas = await page.evaluate(() => {
    const caja = (el) => el.getBoundingClientRect();
    const errores = [];

    document.querySelectorAll(".planilla-columnas > div").forEach((columna) => {
      const limite = caja(columna);
      const primeros = new Set();

      columna.querySelectorAll("i, small").forEach((el) => {
        if (caja(el).right > limite.right + 0.5) errores.push("fuera de la columna");
      });
      columna.querySelectorAll(".planilla-fila").forEach((fila) => {
        const grupos = fila.querySelectorAll(".planilla-grupos > div");
        primeros.add(Math.round(caja(grupos[0].lastElementChild).right));

        const nombre = document.createRange();
        nombre.selectNodeContents(fila.querySelector("span"));
        if (caja(nombre).right > caja(fila.querySelector("i")).left) errores.push("nombre sobre casillero");
      });
      if (primeros.size > 1) errores.push("casilleros desalineados");
    });
    document.querySelectorAll(".planilla").forEach((hoja) => {
      if (hoja.scrollWidth > hoja.clientWidth) errores.push("hoja cortada");
    });

    return [...new Set(errores)];
  });
  expect(problemas).toEqual([]);
});

test("stock smoke: lo que no tiene sector se cuenta solo en Camara, con unidad u opciones", async ({ page }) => {
  await mockAppServices(page);
  await page.addInitScript(() => {
    globalThis.__mockCatalogo = {
      productos: [
        { id: 201, nombre: "Coca Cola", categoria_id: 2, orden: 1 },
        { id: 127, nombre: "Naranja", categoria_id: 27, orden: 2, permite_decimales: true, unidad: "cajon" },
        { id: 140, nombre: "Sorbetes", categoria_id: 28, orden: 3, unidad: "nivel" },
      ],
      categorias: [
        { id: 2, nombre: "Gaseosas" },
        { id: 27, nombre: "Produccion" },
        { id: 28, nombre: "Deposito" },
      ],
      empleados: [{ id: 1, nombre: "Karen" }],
    };
    globalThis.__mockInventarioSector = {
      1: [{ producto_id: 127, cantidad: 2.5 }, { producto_id: 140, cantidad: 1 }],
    };
  });
  await page.goto("/");
  await page.selectOption("#select-empleado", { label: "Karen" });

  await page.selectOption("#select-sector", { label: "Barra delante" });
  await expect(page.locator(".categoria-bloque")).toHaveCount(1);
  await expect(page.locator(".nota-sin-sector")).toHaveCount(0);

  await page.selectOption("#select-sector", { label: "Camara" });
  await expect(page.locator(".nota-sin-sector")).toHaveCount(1);
  await expect(filaProducto(page, 127)).toContainText("cajones");
  await page.locator(".categoria-titulo", { hasText: "Gaseosas" }).click();
  await page.locator('input[data-id="201"]').fill("4");

  // El aviso de lo que queda en 0 habla en cajones y en "Pocos".
  await page.click("#btn-guardar");
  await expect(page.locator("#dialogo-pregunta li")).toHaveText(["Naranja (2,5 cajones)", "Sorbetes (Pocos)"]);
  await responder(page, "revisar");

  await page.locator('input[data-id="127"]').fill("1,5");
  await page.locator(".categoria-titulo", { hasText: "Deposito" }).click();
  const bien = filaProducto(page, 140).locator(".btn-nivel", { hasText: "Bien" });
  await bien.click();
  await expect(bien).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#progreso-conteo")).toHaveText("Todas las categorías completas");

  // Lo elegido sigue al volver al sector sin haber guardado.
  await page.selectOption("#select-sector", { label: "Barra delante" });
  await responder(page, "sin-guardar");
  await expect(filaProducto(page, 140)).toHaveCount(0);
  await page.selectOption("#select-sector", { label: "Camara" });
  await expect(bien).toHaveAttribute("aria-pressed", "true");

  await guardarConteo(page);
  await expect(page.locator("#comprobante-conteo")).toContainText("Camara guardado");
  const guardado = await page.evaluate(() => globalThis.__mockUltimoGuardado);
  expect(guardado.map(({ producto_id: id, cantidad }) => [String(id), cantidad])).toEqual([
    ["201", 4],
    ["127", 1.5],
    ["140", 2],
  ]);
});
