# Usar la app sin internet

## Cómo funciona
- `sw.js` (service worker) guarda en el celular una copia completa de la app y la abre desde ahí.
- `stockBorrador.js` guarda en `localStorage` la última lista de productos, sectores y empleados, el último
  stock que vio ese celular (para el aviso «antes había») y los conteos sin enviar.
- `conLimite` (`js/utils/red.js`) corta un pedido a los 10 segundos y lo trata como un corte de internet.
- Hay que abrir la app una vez con internet en cada celular.
- Los conteos sin enviar salen solos con la app abierta, o cuando se vuelve a abrir.

## Actualizaciones
- Cada archivo de `sw.js` tiene su huella. La versión nueva se baja entera de fondo y se verifica: si un
  archivo falla o llega viejo, sigue la anterior y se reintenta después.
- El cambio (una recarga) se hace solo si nadie está contando. Código en `js/core/copiaLocal.js`.
- **Después de tocar cualquier archivo de la app: `npm run sw`** y sumar `sw.js` al commit. Si falta, `npm test` falla.
- En `localhost` no se usa la copia, para no tapar los cambios. Para probarla, en la consola del navegador:
  `localStorage.setItem("probar-sw", "1")` y recargar.

## Emergencia: sacar la copia de todos los celulares
Publicar un `sw.js` que contenga solo esto (no borra los conteos sin enviar):

```js
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.map((nombre) => caches.delete(nombre))))
      .then(() => self.registration.unregister()),
  ),
);
```

## Actualizar la librería de Supabase
En una carpeta temporal:

```sh
npm init -y && npm i @supabase/supabase-js esbuild
echo 'export { createClient } from "@supabase/supabase-js";' > e.js
npx esbuild e.js --bundle --format=esm --minify --target=es2020 --legal-comments=inline --outfile=supabase.js
```

Copiarla a `js/vendor/supabase.js`, anotar la versión en la primera línea y correr `npm run sw`.

`js/vendor/qrcode.js` (el QR de las planillas) es `dist/qrcode.mjs` del paquete `qrcode-generator`, sin cambios.
