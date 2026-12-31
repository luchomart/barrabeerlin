# Plan: contar desde 0 y cargar el stock con una foto

Orden: contar desde 0, usar la app sin internet, panel de encargados, planilla A4, prueba de lectura y subida de la foto. Cada etapa se prueba antes de seguir.

Aprobado el 2026-12-29. El estado de cada etapa está en `ROADMAP.md`.

## Etapa 1: contar desde 0 y no olvidarse de guardar
- Hecha y publicada en v0.8.0: ver `CHANGELOG.md`.

## Etapa 2: usar la app sin internet (sin SQL)
- Hecha y publicada en v0.11.0: ver `CHANGELOG.md` y `SIN_INTERNET.md` (las actualizaciones quedaron distintas a este plan).
- Hoy aguanta un corte durante el conteo, pero sin señal no abre ni deja empezar otro sector.
- Cómo se hace: el celu guarda una copia de la app (con un «service worker», un archivo que la abre aunque no haya red) y de la lista de productos, sectores y empleados.
- Se puede abrir, contar **todos** los sectores y guardar sin señal. Los conteos quedan en el celu y se envían al volver internet, con la hora original.
- Para enviarse, la app tiene que estar abierta o volver a abrirse. Mientras tanto queda fijo «2 conteos sin enviar».
- **Señal mala:** en la cámara a veces hay red pero no anda. Si guardar tarda más de 10 segundos, pasa solo a la lista de espera en vez de quedarse colgado.
- El aviso «antes había» usa el último stock que vio ese celu, y aclara de cuándo es.
- Con internet siempre busca primero la versión nueva, para que nadie quede con una app vieja.
- Requisitos: abrirla una vez con internet en cada celu. Conviene «Agregar a pantalla de inicio», sobre todo en iPhone, que puede borrar los datos de páginas que no se usan.
- La librería de Supabase hoy se baja de otra página y sin versión fija: la paso al proyecto. Hace falta para esto y evita que un cambio ajeno rompa la app.
- Sin internet no andan WhatsApp, «¿Hay en stock?» ni encargados: lo dicen claro.
- Archivos: `sw.js` y `manifest.webmanifest` (nuevos), `supabaseClient.js`, `catalogoService.js`, `inventarioService.js`, `stockBorrador.js`, `stockController.js`, los dos HTML y tests.

## Etapa 3: panel de encargados
- Hecha y publicada en v0.13.0: ver `CHANGELOG.md`.
- **Acá sí se ve todo:** si hay o no, cuánto hay en total y cuánto en cada sector, con buscador. Es lo del último conteo: las ventas no descuentan solas.
- Cada sector muestra quién lo cargó por última vez, qué día y a qué hora, aunque no haya sido hoy.
- «Contado / Pendiente» va por jornada de 8 a 8. Hoy corta a medianoche, justo cuando están contando.
- Archivos: `supervisor.html`, `supervisorController.js`, `inventarioService.js`, `renderer.js`, `style.css`, tests. En principio, sin SQL.

## Etapa 4: planilla A4, dentro de encargados
- Hecha en `dev`, sin publicar: ver `ROADMAP.md`. Quedo en una hoja doble faz por dia, no dos carillas por sector. Las reglas 5 y 6 cambian hasta que exista la foto (etapa 6).
- Botón «Planillas para imprimir»: un sector o todos, para imprimir o guardar como PDF. Se arma en el momento con el catálogo actual.
- Dos carillas por sector, doble faz o en dos hojas. Cada una dice sector, «1 de 2» y fecha de impresión.
- Un casillero por número, y casilleros después de la coma en los productos con decimales. Los barriles, solo en Cámara.
- Marcas en las esquinas y un QR que dice qué productos trae: una planilla vieja se lee bien aunque cambie el catálogo.
- **Reglas impresas arriba de cada carilla:**
  1. Contá todo desde cero, no copies el conteo anterior.
  2. Un número por casillero, grande y con birome oscura.
  3. Si no hay, dejalo vacío: vale 0.
  4. Si te equivocás, tachá todo el casillero: la app te va a pedir el número.
  5. Poné tu nombre y la fecha. Sacá la foto con luz, de arriba y con las 4 esquinas a la vista.
  6. Subir la foto no alcanza: revisá los números y **tocá Guardar**.

## Etapa 5: prueba de lectura gratis
- El propio celu lee los números con un modelo chico que preparo en tu PC: sin tokens, sin cuenta, y la foto no sale del celu.
- Prueba: 6 planillas de distintos chicos, con **todos** los casilleros llenos para medir con muchos números.
- Seguimos si, de cada 200 productos, a lo sumo 1 queda mal leído sin marcar, y si los dudosos son menos de 10.
- Si no llega: ajustamos casilleros y modelo. Plan B, Gemini de Google: tiene [nivel gratuito](https://ai.google.dev/gemini-api/docs/pricing) con [límites](https://ai.google.dev/gemini-api/docs/rate-limits) que pueden cambiar, usa las fotos para mejorar sus productos, pide cuenta y una función en Supabase, y no anda sin internet.

## Etapa 6: subir la foto desde la app
- «Cargar con foto»: elegís empleado y una foto por carilla. También funciona sin internet, porque lee el celu.
- **Dudosos de a uno:** «No entendí este número. Fernet Branca», con el **recorte de la foto** al lado y el casillero para escribirlo. Botones «No hay» y «Siguiente», y arriba «2 de 5».
- No deja guardar hasta resolverlos todos. Así no se le escapa ninguno, y con el recorte no tiene que buscar el papel.
- Después se ven todas las cantidades en la pantalla de siempre. **Nunca guarda solo:** revisa y toca Guardar.
- Si falta una carilla, se repite o es de otro sector, avisa. Si ya había un número distinto cargado a mano, pregunta cuál queda.
- Cada carilla leída va al borrador en el momento: si el celu cierra la app al abrir la cámara, no se pierde la anterior.
- Si la foto sale movida o cortada, pide sacarla de nuevo en vez de adivinar.

## Más adelante: productos y orden por sector
- El encargado elige qué productos lleva cada sector y en qué orden. La app y la planilla lo siguen solas.
- Lleva SQL nuevo. Cuidado al sacar un producto que todavía tiene stock ahí: hay que avisar y dejarlo en 0, si no sigue sumando sin que nadie lo vea.
- Puede dejar algunas planillas en una sola carilla. Si te gusta la idea, se puede hacer antes de la etapa 4.
