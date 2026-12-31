# Stock Barra (Beerlin)

App interna de Beerlin (bar) para contar bebidas por sector desde el celular, guardar en Supabase,
compartir el total por WhatsApp y consultar desde el supervisor. Producción: https://beerlin.online

**Antes de trabajar, leé `AGENTS.md` y `docs/AI_CONTEXT.md`** (reglas, arquitectura, límites de Supabase).
El plan y "Dónde quedamos" están en `docs/ROADMAP.md`.

## Stack y comandos
- HTML + CSS + JS vanilla, Supabase (`supabase-js`), GitHub Pages. Tests: Vitest + jsdom + Playwright.
- **Despues de tocar cualquier archivo de la app (html, css, js, fonts, icons): `npm run sw`** y commitear `sw.js`. Ver `docs/SIN_INTERNET.md`.
- `npm ci` · `npm test` (unitarios) · smoke en Linux: `PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium npm run test:smoke`.
- Probar SQL nuevo antes de pasarlo: PGlite (`npm i @electric-sql/pglite` en una carpeta temporal) imitando
  roles `anon`/`authenticated` y el esquema real. En esta PC no hay Postgres ni Docker.

## Reglas extra (además de AGENTS.md)
- Trabajar en `dev` (push permitido). Nunca push/merge a `main` sin pedido explícito: GitHub Pages publica `main` en beerlin.online.
- Supabase de producción: no ejecutar SQL ni cambiar datos/políticas/Auth sin pedido explícito.
  **Todo cambio en Supabase se le pasa a Luciano como SQL listo para pegar en el SQL Editor**
  (completo, con verificación y rollback). Va en `docs/sql/pendientes/`: no pegarlo en el chat.
  Correr `npm run sql` y abrirle `docs/sql/pendientes/pegar.html` (botón «Copiar» por archivo; lo que tiene que dar sale
  del comentario `-- Verificacion:`). Cuando confirma, se mueve a `docs/sql/`, se actualizan las menciones y se regenera.
- Estado real de Supabase: ver la sección "Estado real" de `docs/DATABASE.md` (revisado 2026-11-16).
- El repo es **público**: nada de secretos ni datos personales. Solo la clave `anon` va en el frontend.
- Proyecto independiente de `distribuidora/`: no mezclar código ni arquitectura.
- Al cerrar una tarea: actualizar `docs/ROADMAP.md` y proponer el commit.
- Smoke: un `alert` bloquea `page.click`/`page.goto`; usar el helper `aceptarDialogos(page)` de smoke.spec.js.
  Para simular sin red: `globalThis.__mockSinRed = true` (mockApp.js).
- Playwright MCP solo guarda capturas en `.playwright-mcp/` (ignorada): sacarlas al terminar.
- WhatsApp: abrir con `https://api.whatsapp.com/send?text=`. `wa.me` redirige y cambia los emojis por "�".
- Smoke: para guardar usar el helper `guardarConteo(page)` (confirma "Guardar igual" si pregunta por lo que queda en 0) y
  `responder(page, accion)` para los carteles de `#dialogo-pregunta`.
- Mock: `globalThis.__mockCatalogo` reemplaza el catalogo entero: pasar `productos`, `categorias` y `empleados`.
- Ver la app en el celu: Luciano corre `python3 -m http.server 8080 --bind 0.0.0.0` (a Claude se lo
  bloquea el permiso) y abre `http://192.168.1.8:8080`. Usa Supabase real: no guardar conteos de prueba.
- Catalogo real (solo lectura): `curl` a `<SUPABASE_URL>/rest/v1/productos?select=...` con la clave anon de `js/config.js`.
- Ver el tipo de una columna sin service_role: filtrar con un valor invalido (`?cantidad=eq.1.5`);
  el error dice el tipo. El endpoint OpenAPI esta bloqueado para anon.
- PGlite: no trae `pgcrypto` (sacar `create extension`, `gen_random_uuid` ya existe) y hay que dar
  `usage` en secuencias a anon/authenticated como hace Supabase.
- Cantidades: usar `redondearCantidad`/`formatearCantidad` de `js/utils/format.js`, no `Math.round`.
- Smoke en viewport de celu: el pie con Guardar se oculta con un input enfocado; hacer `blur()` antes de guardar.
  `press("Enter")` solo lo cierra en un contexto táctil (`hasTouch` + `isMobile`): con teclado físico Enter no saca el foco.
- Enter en cantidades y buscadores: `cerrarTecladoConEnter` (renderer.js), solo con `(pointer: coarse)`.
  En Vitest simularlo con `vi.stubGlobal("matchMedia", ...)`.
- Recorrido visual sin Supabase real: script en el scratchpad que importa `chromium` de
  `node_modules/@playwright/test/index.mjs` y `mockAppServices` de `tests/e2e/support/mockApp.js` (headless: false).
- Smoke: en un `input type=search` con texto, el primer Escape lo borra y recién el segundo cierra un `<dialog>`.
- Publicar (solo si lo pide): `APP_VERSION`, CHANGELOG y ROADMAP, `npm run sw`, commit "Release vX" en `dev`, y en `main`
  `git merge --no-ff dev -m "Merge dev vX into main"`. Mejor a la tarde: cuentan entre las 23:59 y las 2.
- Probar una RPC en produccion sin riesgo de escribir: por GET (`/rest/v1/rpc/<nombre>?param=...`), corre en solo lectura.
- Verificar un deploy: `gh run list --branch main --limit 1` y `curl -s https://beerlin.online/js/config.js | head -1` (muestra `APP_VERSION`).
- Probar en el celu sin Luciano (Moto G9 por USB): `adb reverse tcp:8091 tcp:8091` + server en
  `127.0.0.1:8091` (el 8080 suele estar ocupado), abrir con `adb shell am start -a android.intent.action.VIEW -d URL com.android.chrome`.
  Tocar con `adb shell input tap x y` (y de pantalla = 149 + y CSS * 1.75), bajar teclado con `input keyevent KEYCODE_BACK`.
  Leer el DOM: `adb forward tcp:9222 localabstract:chrome_devtools_remote` y `Runtime.evaluate` por WebSocket.
  Accion que Chrome le pide al teclado: `adb shell dumpsys input_method | grep imeOptions` (…05 = Siguiente, …06 = Listo).
- Cantidades: nunca `type="number"` (Chrome de Android ignora `enterkeyhint` y pone "Siguiente").
- Probar guardados en el celu sin tocar Supabase real: server local en `127.0.0.1:8091` que devuelva los mocks de
  `mockAppServices` (pasarle un `page` falso con `route` que junte los `body`) en lugar de `js/services/*.js`.
  Con la copia local activa, armar `sw.js` con `generarSw(raiz, leer)` como en `tests/e2e/sin-internet.spec.js`; si no, la
  huella no coincide. Al terminar, desregistrar el service worker y borrar los datos de `127.0.0.1:8091` en el celu.
- Pantallas con buscador: mirarlas en el celu con el teclado abierto y varios productos cargados (tapa media pantalla).
- Mostrarle la app a Luciano en la PC: Claude si puede servir en `127.0.0.1` (lo bloqueado es `0.0.0.0`). Usa datos reales.
- Pestaña nueva en encargados: boton `data-pestana` en `supervisor.html`, titulo en `TITULOS_ADMIN` y `.admin-vista` en
  `adminRenderer.js`. Si la vista lleva `display` propio, sumarla a la regla `[hidden]` de `style.css`.
- Smoke en viewport de celu (menos de 900 px): con empleado y sector elegidos los `<select>` y "Llegó mercadería" quedan
  ocultos; tocar antes `#btn-cambiar-seleccion`.
- Smoke que falla cada tanto: leer `test-results/*/error-context.md` ANTES de repetir (cada corrida lo borra). Las dos veces
  que paso (2026-12-30) era una falla real de tiempos en la app, no del test.
- Celu por adb: con un conteo sin guardar, cambiar de pagina abre "¿Deseas abandonar el sitio?" y cuelga el script de
  DevTools. Al terminar, `localStorage.clear()` y cerrar la pestaña. Si esta bloqueado con clave, lo desbloquea Luciano
  (mirarlo antes: `adb shell dumpsys window | grep isKeyguardShowing`).
- Mostrarle a Luciano `dev` con datos reales en el celu: `python3 -m http.server 8094 --bind 127.0.0.1` + `adb reverse tcp:8094 tcp:8094`
  y abrir `http://127.0.0.1:8094/supervisor.html`. El inicia sesion a mano; despues Claude puede leer el DOM por DevTools.
  Al terminar, borrar `localStorage`, el service worker y la pestaña de ese origen.
- Ids: las RPC de supervisor devuelven `sector_id` como texto y las tablas como numero: comparar siempre con `String()`.
- Planilla A4: revisarla en PDF (`page.pdf({ preferCSSPageSize: true })` de Playwright), no en pantalla. Para leer el QR
  desde el PDF, pasarlo a imagen a 150 dpi o mas. `style.css` tiene estilos globales de `footer`: no usar esa etiqueta en la hoja.
- Smoke mas rapido: dos `npx playwright test --shard=N/2` a la vez, cada uno con su `PORT` y su `--output` (con el mismo puerto falla).
- Lector de la planilla (`lectura/`): no subir fotos ni `datos/`. Usa su propio `.venv` (torch CPU), `.venv-gpu`
  (torch ROCm, 15 GB, para entrenar en la placa) y `node_modules`. Al instalar torch, `TMPDIR` en el disco: `/tmp` tiene cupo.
  CVL solo para medir (CC BY-NC). No juzgar un cambio solo con nuestras fotos: correr tambien `examen.py` y `aguante.mjs`.
- Hoja nueva llenada a mano: copiar la foto a `lectura/fotos/`, cargarla en `verdad.py` con su version de `geo-vN.json`, correrlo y
  despues `node hojas.mjs <foto>`. Si salen muchos "1" de mas, mirar la ubicacion con `ver.mjs` antes de culpar a la red.
  Las fotos que Luciano manda desde el celu quedan en `~/.cache/tamacode/celu/`.
- PDF de la planilla para imprimir: `lectura/hoja.mjs`. En esta PC no hay CUPS: Luciano imprime el PDF desde otro lado.
- SQL Editor de Supabase: avisa "Potential issues" con cualquier `delete` y con tablas temporales sin RLS. Si la tabla es `temporary`, va
  "Run without RLS". Avisarselo a Luciano antes de que lo corra. Los valores esperados que dependan del stock cambian si alguien conto.
- Imprimir desde el celu: Android propone papel Carta aunque la hoja sea A4. El cuadro de impresion y el de guardar no se ven por DevTools:
  leerlos con `adb shell uiautomator dump` (da textos y coordenadas).
- Probar en el celu con el catalogo real y servicios simulados: reemplazar las listas del mock de `catalogoService.js`. Camara es el sector 5
  (en el mock es 1): para que tenga stock previo, `globalThis.__mockInventarioSector = { 5: [...] }`.
