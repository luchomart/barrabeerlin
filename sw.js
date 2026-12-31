// Copia de la app en el celular, para abrirla sin internet. Ver docs/SIN_INTERNET.md.
// - Se instala entera o nada: cada archivo se baja y se verifica con su huella (integrity).
//   Si uno falla o llega viejo, sigue andando la version anterior y se reintenta despues.
// - La version nueva espera a que la pagina avise ("activar"): nunca cambia en medio de un conteo.
// La lista la escribe `npm run sw`. No editarla a mano.
/* ARCHIVOS */
const VERSION = "79360332e471";
const ARCHIVOS = {
  "fonts/dm-mono-400.woff2": "sha256-4YlrE7KxuxEvrC+Vcb1sQOEYdG53pFEe2/Q/u0G/Ph4=",
  "fonts/dm-mono-500.woff2": "sha256-mWRgioSTlr0AxL/XA0r+A0hkadzyC09rjL390xA2mVE=",
  "fonts/dm-sans.woff2": "sha256-ynLSvOqPTap4Pb36LZtGBow844Fo4FkY+4Z6pFO0+JA=",
  "icons/icono-192.png": "sha256-cH1W2Pr/q688ai6ALaTtZ9+EtXhKH12iqQQtgGx42rE=",
  "icons/icono-512.png": "sha256-b1JO7Fce9rMNq6WiaLtYgoFWhmAupMtMVu9aeFkZBSE=",
  "index.html": "sha256-C/5KFx90tfCbrOAKXqM54ON5Z7yg8ddaAxlPdQr1ygM=",
  "js/app.js": "sha256-OhoOeM2UmXV2bAh0Cqt1Jtn3IRIeZTxdgR89xUv1zE0=",
  "js/config.js": "sha256-aQy0E4mv/PyVA2/1BTVQl/00onTUo93ucnl2nUXMQK4=",
  "js/core/appState.js": "sha256-BOAUDTQ/kEd9G/ZiMivlW529yVEVhqAhRe/B7aryIWI=",
  "js/core/copiaLocal.js": "sha256-WJ6KV0D938SV+9LDlli1zEbTWRhrQC2gtUNqxB82lok=",
  "js/modules/stock/stockBorrador.js": "sha256-fZ9673q/lezX/ZyUd31Uo1WBfdFtYxPYdCyiv/d4cf8=",
  "js/modules/stock/stockCatalog.js": "sha256-xqbSx0VR8+ihizWZHSm9yyacLpOKsxihCQN//rTGQfo=",
  "js/modules/stock/stockConsulta.js": "sha256-2crkNoFRRkS5V/02DkA7a2bZtzHSjstCBGlkd88L+vg=",
  "js/modules/stock/stockController.js": "sha256-e/NN+H5qw2Lt1mOJiebNRbo0PTJgsJJW9Xwq5KcbWeU=",
  "js/modules/stock/stockFormatter.js": "sha256-jHz2Oe9Om2w7jV6s86+BsQU2uk+arCYR1IvsNlTKu5k=",
  "js/modules/stock/stockMercaderia.js": "sha256-3TSmgoLz/t6vlNWaYcJl3h/vZN8oB67jChFKoiUSrT0=",
  "js/modules/supervisor/adminController.js": "sha256-LYqKHv/zARO9TqDUunVTTkNeTWbOUrMmxYtpDY5n83w=",
  "js/modules/supervisor/planilla.js": "sha256-8Zx16MG1wPMKd7IY3fnltgBrgb2WA4Czg7hoDK5Z+zU=",
  "js/modules/supervisor/supervisorController.js": "sha256-Da8UqQ++kjGPl+yEcQcLuTEuJwV3epCTX/LoR22dwYQ=",
  "js/modules/supervisor/supervisorStock.js": "sha256-RSuEpYfJFwtz9izs7Tv+apg1v2DeqU1VSuB7lbr6LEE=",
  "js/services/adminService.js": "sha256-3zz0PqJ/1YXBxQ/f9AuMp10PSTQn32o121cGwlakdQY=",
  "js/services/authService.js": "sha256-YqrW5btPhygoTLCutX9hWig4Qw+F9eoz+LT8FHHYA/k=",
  "js/services/catalogoService.js": "sha256-EjivpLf3+AVXbHm1pc1lXHzkcNkJMt9U5/c82nvheIY=",
  "js/services/inventarioService.js": "sha256-gznQTIwGk0bAGhHT1O+Tm03f7hPn8Izvlk4qvDZxRLo=",
  "js/services/supabaseClient.js": "sha256-nOteH+gqoazI5xfbzYkFDoej50vEXL2oO4dPEg1/hhM=",
  "js/services/ventasService.js": "sha256-Wz3p+wrJ2AOVs+J/NjGLSpOo/8jnEfyxqzQXfBB+Mes=",
  "js/supervisor.js": "sha256-BYY30MNmsl+cFju7FkmeJLlvZb3HJ6NUbm04Lpx/xfA=",
  "js/ui/adminRenderer.js": "sha256-z/BR+R1y52zFrfjba15f+yjBwEZXYg3KvF6oEgu+0W4=",
  "js/ui/planillaRenderer.js": "sha256-3Swp9/KmR3e294sAPAkiYCLcraodxsHTWJAmcfcgGkQ=",
  "js/ui/renderer.js": "sha256-xtl+1Yt8h7vpWRlkQcqMNc/aeEkYjRnQ0RJUsUSfa8M=",
  "js/uiRenderer.js": "sha256-Jtt8XxFpUwJPkWqQhmfKOT7uAZsxgnd/ifuqJs2dWFs=",
  "js/utils/format.js": "sha256-OT1sQxjdQ+sanMu+0kTpR37mcxQQeOqDMD76SPF7eN8=",
  "js/utils/red.js": "sha256-e4iUMisfb/KPPlgEDFd/pEfxgRyvKqt/G38EpMAeJxY=",
  "js/vendor/qrcode.js": "sha256-tBvbDfLehLxnj/kxG1U0feoD1PJiVSlBEggw17+WONc=",
  "js/vendor/supabase.js": "sha256-XmnFlG4xTbEONaoKA9q3mPCN+txOKDyBPo944OK2cnw=",
  "manifest.webmanifest": "sha256-DBsyqP6Cbcl1vZUxtHlTwJF7FjwKX+qZRKoAXEU0uSs=",
  "style.css": "sha256-LBHm4jLNx+PsAkp+CNixjznvPJGepDwhFTzZ0H/6pbg=",
  "supervisor.html": "sha256-IN8pjaU9/Iv8cYMpBvaDH7lpSXDkhsY6n8Ey1n67Cq0="
};
/* FIN ARCHIVOS */

const PREFIJO = "stock-barra-";
const CACHE = PREFIJO + VERSION;

async function instalar() {
  const cache = await caches.open(CACHE);

  await cache.addAll(
    Object.entries(ARCHIVOS).map(
      ([ruta, integrity]) => new Request(ruta, { cache: "reload", integrity }),
    ),
  );
}

async function limpiarViejas() {
  const nombres = await caches.keys();

  await Promise.all(
    nombres
      .filter((nombre) => nombre.startsWith(PREFIJO) && nombre !== CACHE)
      .map((nombre) => caches.delete(nombre)),
  );
  await self.clients.claim();
}

async function responder(request, ruta) {
  const cache = await caches.open(CACHE);

  return (await cache.match(ruta)) || fetch(request);
}

self.addEventListener("install", (event) => event.waitUntil(instalar()));
self.addEventListener("activate", (event) => event.waitUntil(limpiarViejas()));

self.addEventListener("message", (event) => {
  if (event.data === "activar") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;

  const pedido = request.url.slice(self.registration.scope.length).split(/[?#]/)[0];
  const ruta = pedido || "index.html";

  // Lo que no es de la app (Supabase, archivos sueltos) va directo a internet.
  if (Object.hasOwn(ARCHIVOS, ruta)) event.respondWith(responder(request, ruta));
});
