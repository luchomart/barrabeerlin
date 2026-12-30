// Copia de la app en el celular, para abrirla sin internet. Ver docs/SIN_INTERNET.md.
// - Se instala entera o nada: cada archivo se baja y se verifica con su huella (integrity).
//   Si uno falla o llega viejo, sigue andando la version anterior y se reintenta despues.
// - La version nueva espera a que la pagina avise ("activar"): nunca cambia en medio de un conteo.
// La lista la escribe `npm run sw`. No editarla a mano.
/* ARCHIVOS */
const VERSION = "1005ed26b5e4";
const ARCHIVOS = {
  "fonts/dm-mono-400.woff2": "sha256-4YlrE7KxuxEvrC+Vcb1sQOEYdG53pFEe2/Q/u0G/Ph4=",
  "fonts/dm-mono-500.woff2": "sha256-mWRgioSTlr0AxL/XA0r+A0hkadzyC09rjL390xA2mVE=",
  "fonts/dm-sans.woff2": "sha256-ynLSvOqPTap4Pb36LZtGBow844Fo4FkY+4Z6pFO0+JA=",
  "icons/icono-192.png": "sha256-cH1W2Pr/q688ai6ALaTtZ9+EtXhKH12iqQQtgGx42rE=",
  "icons/icono-512.png": "sha256-b1JO7Fce9rMNq6WiaLtYgoFWhmAupMtMVu9aeFkZBSE=",
  "index.html": "sha256-8JNG3ytR5be5wQ1cOEjSem3oQT9BNf0I4pF77f5fPQA=",
  "js/app.js": "sha256-OhoOeM2UmXV2bAh0Cqt1Jtn3IRIeZTxdgR89xUv1zE0=",
  "js/config.js": "sha256-LyZqAhwitOa+TrCfJfJYEXXttR1HcybMQAQOUBZmUTI=",
  "js/core/appState.js": "sha256-BOAUDTQ/kEd9G/ZiMivlW529yVEVhqAhRe/B7aryIWI=",
  "js/core/copiaLocal.js": "sha256-WJ6KV0D938SV+9LDlli1zEbTWRhrQC2gtUNqxB82lok=",
  "js/modules/stock/stockBorrador.js": "sha256-fZ9673q/lezX/ZyUd31Uo1WBfdFtYxPYdCyiv/d4cf8=",
  "js/modules/stock/stockCatalog.js": "sha256-ijH5GqAt8eO91O71C7GXDVLrUd5jA8+/My5jREzmlLc=",
  "js/modules/stock/stockConsulta.js": "sha256-4qeRh/gUxOhFzf+Ij5egNkb13rDiN9NuMVi4c41yLO4=",
  "js/modules/stock/stockController.js": "sha256-1D/F4dgsM1AZMvA7ZjaqiquTsFuQQULgQOag2Aqg0dQ=",
  "js/modules/stock/stockFormatter.js": "sha256-JMv770OQjDZ3FUeS7KnpgnV+riY08QNuxn3njx4Z64I=",
  "js/modules/stock/stockMercaderia.js": "sha256-0rUuLiFWOYIflPimi8SsIStB2jkaje5fboye04ERWr8=",
  "js/modules/supervisor/adminController.js": "sha256-SF/TFo2Utq0lGPjguMHJPL7l5gHbdDBbEw0WFsEXKSc=",
  "js/modules/supervisor/supervisorController.js": "sha256-o2s4aWA66BX+m2ghnnhEiJSASUymVcx3sg3npC42dHo=",
  "js/services/adminService.js": "sha256-3zz0PqJ/1YXBxQ/f9AuMp10PSTQn32o121cGwlakdQY=",
  "js/services/authService.js": "sha256-YqrW5btPhygoTLCutX9hWig4Qw+F9eoz+LT8FHHYA/k=",
  "js/services/catalogoService.js": "sha256-EjivpLf3+AVXbHm1pc1lXHzkcNkJMt9U5/c82nvheIY=",
  "js/services/inventarioService.js": "sha256-Gfnl9rbMzbaLkJiV3nDsxsU6tFCeJu9ObPXJjFePaKk=",
  "js/services/supabaseClient.js": "sha256-nOteH+gqoazI5xfbzYkFDoej50vEXL2oO4dPEg1/hhM=",
  "js/services/ventasService.js": "sha256-Wz3p+wrJ2AOVs+J/NjGLSpOo/8jnEfyxqzQXfBB+Mes=",
  "js/supervisor.js": "sha256-BYY30MNmsl+cFju7FkmeJLlvZb3HJ6NUbm04Lpx/xfA=",
  "js/ui/adminRenderer.js": "sha256-2fIbbKyhbgYfIFr3JBaUjJFRonSFYrO8K6ZlONtdtjs=",
  "js/ui/renderer.js": "sha256-skjUpB4CPaO4TnFafE+rdIqYMUw5WC+xNdpgBQlcd44=",
  "js/uiRenderer.js": "sha256-Jtt8XxFpUwJPkWqQhmfKOT7uAZsxgnd/ifuqJs2dWFs=",
  "js/utils/format.js": "sha256-RYCJoO7s5H9uqrEetj4Jo3NMb+UVhiiPVnxeZyYUKnA=",
  "js/utils/red.js": "sha256-e4iUMisfb/KPPlgEDFd/pEfxgRyvKqt/G38EpMAeJxY=",
  "js/vendor/supabase.js": "sha256-XmnFlG4xTbEONaoKA9q3mPCN+txOKDyBPo944OK2cnw=",
  "manifest.webmanifest": "sha256-DBsyqP6Cbcl1vZUxtHlTwJF7FjwKX+qZRKoAXEU0uSs=",
  "style.css": "sha256-gASB3rX8oR92iGKpUShVKniOK3BsrURKF8DFJeTpVfg=",
  "supervisor.html": "sha256-uh+6OiO6D/sRThnmQPBw6D+XAav5ZZhvskhSOA5sZrM="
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
