# Roadmap - Stock Barra

Roadmap actualizado segun el estado real del proyecto al 2026-12-31.

## Donde quedamos (2026-12-31)

- **v0.12.0 publicada en `main` (beerlin.online) el 2026-12-30.** Sin SQL. Junta encargados con pestañas, la vista de PC
  (encargados y conteo) y la pasada de diseño de abajo.
- **Pasada de diseño con `impeccable`, cinco cambios:**
  1. La categoria muestra "3 de 8" y dice "Completa" solo con todo cargado (antes "Revisada" con solo abrirla).
     "El resto está en 0" completa lo vacio y pregunta en el momento por lo que antes tenia stock.
  2. "¿Hay en stock?" dice "Sin contar" para lo que nunca se conto.
  3. Amarillo solo para avisos; lo cargado y las salidas de stock ya no parecen alarma.
  4. En el celu, al contar, empleado y sector quedan en una linea. "Llegó mercadería" queda dentro de `Cambiar`.
  5. Encargados en el celu: campos sin cortar, `Actualizar` y `Enviar stock` solo en Resumen.
  Tests: 134 unitarios + 55 smoke OK. Probada en el Moto G9 por adb con datos simulados: conteo y encargados. De ahi
  salio que el buscador de encargados suba al escribir (el teclado tapaba todos los resultados).
  De paso, dos fallas viejas de tiempos: salir enseguida de una cantidad volvia a meter el foco (y ocultaba Guardar), y
  una pregunta abierta justo al cerrarse otra quedaba sin responder.
- **v0.13.0 publicada en `main` (beerlin.online) el 2026-12-30: etapa 3 (panel de encargados).** Sin SQL. Pestaña "Stock" (total y cantidad por sector,
  buscador, filtro por sector); en Resumen, quien conto ultimo cada sector y "Mercadería que llegó" (7 dias).
  - Jornada de 8 a 8. Decidido el 2026-12-30: de 8 a 20 se ve la de anoche, a las 20 pasa a la nueva
    (`inicioJornada` en `supervisorStock.js`).
  - Falla vieja arreglada: "Contado / Pendiente" quedaba siempre en Pendiente, porque la RPC manda `sector_id` como texto
    y `sectores.id` es numero. Los mocks de los smoke ahora imitan esos tipos.
  - Tests: 138 unitarios + 56 smoke OK. Buscador probado en el Moto G9 por adb con datos simulados.
  - Verificada con la sesion de Luciano y datos reales (sectores, 102 productos y un ingreso de mercaderia).
- **v0.14.0 publicada en `main` (beerlin.online) el 2026-12-31:** planillas A4 y productos sin sector. SQL aplicado. Detalle en los dos puntos de abajo.
- **Etapa 4 (planilla A4), en v0.14.0.** Pestaña "Planillas" en encargados. Decidido
  el 2026-12-30: una hoja doble faz por dia (2 fotos) con Camara y Barra delante juntas (`SECTORES_PLANILLA_DIARIA`);
  los demas sectores tienen su hoja aparte. Sin fecha de impresion, porque se imprimen muchas de una tirada.
  - En la diaria, barriles y productos con decimales se cuentan solo en Camara. Entran unos 110 productos.
  - Reglas impresas: por ahora dicen "pasá los números a la app"; lo de la foto se suma en la etapa 6.
  - Los que no hace falta contar siempre van al final con su nota, igual que en la app.
  - El QR (`textoQr` en `planilla.js`) dice sectores, carilla y cada renglon.
  - Tests: 146 unitarios + 58 smoke OK al hacerla; hoy 151 + 59. Probada en papel.
  - Probada en el Moto G9 el 2026-12-31 (catalogo real, servicios simulados): Android propone papel Carta y achica la hoja al 94 %.
    La pestaña ahora avisa que hay que elegir A4. En A4 sale a tamaño real, 2 carillas; el lector ubica bien las dos versiones (medido en
    el PDF, no en papel). El PDF se llama "Supervisor Stock": se podria mejorar.
  - En el mismo recorrido, productos sin sector: unidades, 2,5, Nada/Pocos/Bien, la pregunta por lo que queda en 0 y guardar, bien.
  - El tamaño de los casilleros se confirma en la etapa 5: no imprimir muchas todavia.
- **Fusion de sectores aplicada el 2026-12-30** (`docs/sql/fusionar-sectores-2026-12-30.sql`, verificada). Quedan Camara
  (con el estante de la cocina), Barra delante (exhibidoras y estantes de la barra) y Deposito Superior.
  - Sectores viejos sacados del codigo en `dev`. `registrar_venta` (sin uso) sigue con los nombres viejos.
  - Dentro de unas semanas, borrar las tablas `respaldo_fusion_*` (comando al final del SQL).
- **Productos sin sector y unidades, en v0.14.0.** Sale de la primera hoja completada a mano: hielo,
  frutas, etc. no tienen sector ("hay lo que hay") y se anotaban afuera de los casilleros.
  - Cafeteria (sumada el 2026-12-31), Produccion y Deposito (`CATEGORIAS_SIN_SECTOR`) se cuentan una sola vez, en Camara. `productos.unidad` da la unidad.
  - Medios: casillero ½ (solo en papel, en la app se escribe 2,5). Desde el 2026-12-31 Azucar, Banana y Menta no lo llevan. Sorbetes: Nada / Pocos / Bien (0, 1, 2).
  - El QR pasa a `SB2`. La hoja impresa con `SB1` es solo de prueba.
  - SQL aplicado por Luciano y verificado el 2026-12-31: `docs/sql/sin-sector-2026-12-30.sql`. Sorbetes quedo en 700 (se ve "Bien")
    hasta el proximo conteo.
  - Falta: elegir la unidad desde encargados (un producto nuevo queda sin unidad).
- **Prueba en papel (2026-12-30), 2 hojas completadas por 2 personas:** las 4 marcas salen enteras y los numeros se
  distinguen aun con sombra. Para la etapa 5:
  - QR: `jsQR` fallo en 3 de 6 fotos; `zxing-wasm` leyo las 6 (30 de 30 variantes). Usar ZXing.
  - Las fotos pueden venir giradas y sin dato de orientacion: enderezar con las marcas y el QR.
  - Aparecen dos cifras en un casillero ("10"), numeros sueltos en el casillero del medio, ceros cruzados (Ø) y el ½
    marcado con cruz, con circulo o pintado entero. Cruz o circulo valen ½; garabateado se pregunta.
  - Tachado sin numero nuevo: preguntar, no adivinar.
- **Etapa 5 (prueba de lectura): lector rehecho y reentrenado el 2026-12-30**, en `lectura/` (no es parte de la app; las fotos y
  `datos/` no se suben: el repo es publico).
  - Las redes viejas (solo MNIST) parecian buenas en nuestras fotos (162 de 165), pero con gente desconocida acertaban 93,1 %.
  - Entrenamiento nuevo: EMNIST + trazos de UJI (60 personas de España, en casilleros) + Pendigits + Optdigits, deformados y
    ensuciados como en la hoja. Cuatro redes grandes en la placa de video; dos chicas las imitan (`redes.bin`, 561 KB).
  - Examen final con gente nunca vista (CVL, 17.243 digitos, mirado una sola vez), umbral 0,9: 97,9 % de aciertos; lee solo el
    93,2 % y de eso 0,34 % queda mal sin avisar (1 de cada 290 digitos). Las viejas, con su umbral 0,6: 2,67 %.
  - En nuestras 4 fotos: 119 de 138 cantidades bien solas, 19 preguntas (8 dudosas, 6 corridas, 5 raras), 0 mal sin avisar.
    Es optimista: con esas fotos se encontraron las fallas de limpieza. El objetivo de menos de 10 dudosos cada 200 no se cumple.
  - El 9 que se leia como 1 no era la red: la limpieza le borraba el ojo. Tambien cortaba la base de los 6 y 8 pegados al borde.
  - `aguante.mjs` arruina las fotos a proposito. Movida, lavada o quemada: pide otra (`problemaDeFoto`). Tinta tenue: pregunta.
    Queda ese mismo 9 finito, que en 3 de 13 variantes se lee 1 sin avisar. No ajustar sobre esa foto.
  - Mas entrenamiento no suma: de una red a cuatro grandes, 97,7 % a 97,9 %. Lo que falla es letra ambigua. Lo que sigue
    sirviendo es letra del bar y el aviso de "muy distinta del ultimo conteo" (falta programar).
  - Reglas acordadas: se lee solo lo claro. Se pregunta con el recorte si el numero esta corrido, hay dos cifras juntas, esta
    tachado, el ½ esta garabateado (`leerMedio`, limites sacados de 5 ejemplos) o hay salto raro. Nunca guarda sola.
  - Licencias: CVL es CC BY-NC, solo para medir, NUNCA para entrenar. UJI, Pendigits y Optdigits son CC BY 4.0: citarlas.
  - Orden para repetirla, desde `lectura/`: bajar las bases a `datos/bases/`, `bases.py`, `cvl.py`, `entrenar.py <semilla> 12000 48 datos/a`
    (4 semillas), `destilar.py datos/a <semilla> 10000 16 datos/chicas` (2), `exportar.py datos/chicas redes.bin`. Medir:
    `verdad.py`, `extraer.mjs`, `medir.py datos/chicas`, `examen.py datos/chicas` y `aguante.mjs redes.bin`.
  - Decidido: `.venv-gpu` (15 GB) se queda hasta medir las hojas nuevas, por si hay que reentrenar.
  - Velocidad en el Moto G9 (2026-12-31, `c1` y `c2`): 18 y 12 s por carilla, con los mismos resultados que en la PC. Casi todo se va en
    ubicar (3 s), limpiar (6 s) y las redes (3 a 7 s); el QR tarda 0,3 s. Para la etapa 6: correrlo en Web Workers (si no, congela la
    pantalla) y mostrar el avance. Falta sumar `zxing-wasm` (casi 1 MB) para el QR.
  - En el PDF vacio y nitido, `ajustarGrupo` corre 1 mm unos pocos grupos (Jony Walker Red, Ron blanco, ½ de Frutilla) sin leer nada de mas.
    Mirarlo con las hojas nuevas; no ajustar antes de medirlas.
- **Primera hoja v3 medida el 2026-12-31** (`c1` y `c2`, letra de Luciano, papel curvado). La red no se toco.
  - Asi como estaba, fallo: 18 cantidades mal sin avisar. No era la letra: encontraba 2 de las 4 marcas y tomaba los bordes por "1".
  - Arreglado en `geometria.mjs`: busca las marcas mas lejos si no aparecen, estira e inclina cada grupo de casilleros y, si no
    calzan, pide otra foto ("doblada").
  - Ahora, en esa hoja: 51 cantidades bien solas, 8 preguntas, 0 mal sin avisar. Las 4 fotos viejas, igual que antes.
    Para la ubicacion ya no es examen (con ella se arreglo): confirmar con otra hoja. `node hojas.mjs c1 c2` lo repite.
  - En `aguante.mjs`, fuera del 9 finito conocido, 1 mal sin avisar: JPEG a calidad 15 (un 2 leido 7). No mandar las fotos muy comprimidas.
  - Una raya "—" en el casillero (por "no hay") se pregunta. Decidir en la etapa 6 si vale 0.
- Los navegadores no dejan pedir doble faz desde una pagina, y esta PC no tiene CUPS: se imprimio desde un PDF.
- **Al retomar, en este orden:**
  1. **Fotos de 1 o 2 hojas mas, de otras personas** (las trae Luciano), con `~/Descargas/planilla-diaria-stock-barra-v5.pdf` (Cafeteria
     con cantidad total) o las v3 o v4 que queden. Medidas: `datos/geo-v5.json` (v4: `geo-v4.json`; sumar la version en `verdad.py`). Cargarlas en
     `verdad.py` y medir con `hojas.mjs` ANTES de tocar nada. Si falla poco, seguir con la etapa 6; si falla bastante, sumar
     letra del bar al entrenamiento (y medir con otras hojas) o el plan B (Gemini gratuito).
  2. Avisarles a los chicos (v0.14.0): café, leche, chocolates, hielo, frutas, vasos y sorbetes se cuentan una sola vez, con Camara; los vasos en tiras. (Lo de los
     3 sectores habia que avisarlo antes del conteo del 2026-12-30: confirmar con Luciano.)
  3. Despues del primer conteo con v0.14.0, mirar (solo lectura) que los 17 productos sin sector sigan solo en Camara y que Sorbetes haya pasado
     de 700 a 0, 1 o 2. Si aparecen en otro sector, algun celu quedo con la version vieja.
  4. Etapa 6 (cargar el stock desde la foto), si las hojas nuevas salen bien.
- Avisarles tambien de "El resto está en 0" y de que "Llegó mercadería" queda dentro de `Cambiar` mientras se cuenta.
- Ideas sueltas de la revision de diseño, sin decidir: sectores como botones al abrir la app y decir "Encargados" en
  lugar de "Supervisor".
- **v0.11.0 publicada en `main` (beerlin.online) el 2026-12-30.** Junta la etapa 2 (sin internet), los productos que
  no hace falta contar siempre y "Llegó mercadería". SQL aplicado. Detalle abajo.
- **En el bar:** 1) abrirla una vez con internet en cada celu y ver que abajo diga v0.14.0 (sirve desde v0.11.0); 2) recien ahi marcar
  vinos y espumantes en encargados; 3) probarla en un iPhone y un Samsung. Los ingresos de
  mercaderia ya se ven en encargados.
- **Camara:** se guardo de nuevo el 2026-12-30 a las 00:42 y quedo con 46 productos con stock (verificado en solo
  lectura). Falta confirmar con quien conto que este completa.
- Avisarles a los chicos: cuando llega un pedido se usa "Llegó mercadería", no un conteo.
- Decisiones 2026-12-30: "Llegó mercadería" lo usa cualquier empleado, solo con internet, y no cuenta como "contado";
  la app abre siempre la copia completa y cambia de version entera cuando nadie esta contando.
- **v0.8.0 publicada en `main` (beerlin.online) el 2026-12-29 (etapa 1):** contar siempre desde 0, avisos
  para no olvidarse de guardar, "Corregir" y "¿Hay en stock?" sin cantidades. Ver CHANGELOG. Sin SQL nuevo.
  Tests: 122 unitarios + 39 smoke OK. Probada en el Moto G9 por adb con datos simulados.
- **Etapa 2 (usar la app sin internet) hecha.** Sin SQL. Como funciona, actualizaciones
  y emergencia: `docs/SIN_INTERNET.md`. Tests: 130 unitarios + 45 smoke OK, y probada en Chromium con Supabase real
  en solo lectura. Probada tambien en el Moto G9 por adb (sin red, envio al volver, version nueva y
  mercaderia), con datos simulados. Falta: probarla en un iPhone.
- **"Llegó mercadería", hecho.** Nace de un caso real del 2026-12-29: cargaron solo lo que
  llego a Camara y los otros 101 productos quedaron en 0. SQL aplicado por Luciano el 2026-12-30:
  `docs/sql/mercaderia-v0.11.0.sql` (probado en PGlite, 22 casos). Limite conocido: un conteo hecho sin internet en
  OTRO celular antes del ingreso, y enviado despues, lo pisa. Falta mostrar los ingresos en encargados (etapa 3).
- **Productos que no hace falta contar siempre, hecho.** El encargado marca categorias o
  productos (vinos, champagnes); vacios conservan su stock. Tests (todo junto): 134 unitarios + 49 smoke OK.
  SQL aplicado por Luciano el 2026-12-30: `docs/sql/contar-siempre-v0.10.0.sql` (probado en PGlite, 13 casos).
  Orden: 1) los dos SQL (hecho), 2) publicar (hecho), 3) que todos los celus tengan la version nueva, 4) recien ahi marcar productos
  (un celu con la version vieja los guardaria en 0).
- Plan aprobado, con el detalle en `docs/PLAN_CONTEO.md` (cada etapa se prueba antes de seguir):
  1. Contar desde 0 y no olvidarse de guardar (hecha).
  2. Usar la app sin internet: service worker, copia del catalogo, `supabase-js` dentro del proyecto y
     limite de 10 s al guardar con señal mala. En la camara se corta la señal (hecha).
  3. Panel de encargados: stock actual con cantidades por sector, ultimo que conto cada uno, y
     "Contado / Pendiente" por jornada de 8 a 8 (hoy corta a medianoche, cuando estan contando).
  4. Planilla A4 desde encargados, con las reglas impresas, marcas en las esquinas y QR.
  5. Prueba de lectura gratis: un modelo chico en el propio celu, sin tokens. Se sigue si a lo sumo 1 de
     cada 200 productos queda mal leido sin marcar. Plan B: Gemini gratuito.
  6. "Cargar con foto": pregunta de a uno los numeros dudosos, con el recorte de la foto. Nunca guarda sola.
  - Mas adelante: elegir productos y orden por sector (SQL nuevo). Conviene verlo antes de la planilla.
- Decisiones 2026-12-29: el stock lo cuenta casi siempre una sola persona, entre las 23:59 y las 2; los
  encargados ven todas las cantidades y los empleados no; nada de IA paga para leer las fotos.
- Decisiones de la etapa 1: se saco el aviso de categorias sin abrir (saltaba casi siempre) y "Cambiar sin
  guardar" existe para el que eligio mal el sector.
- Pendientes de antes, cerrados el 2026-12-29 (en `dev`, sin publicar; sin SQL nuevo):
  - Recorte de stock al quitar decimales: ya no pasa desde v0.8.0 (se cuenta desde 0 y el stock viejo no
    se vuelve a guardar). Se corrigio el cartel de "quitar decimales" y el singular de "categorias".
  - Los 4 duplicados sin categoria (19, 32, 33, 34) ya no estan en la base (verificado en solo lectura).
  - Ya hay 8 productos marcados con decimales (todos de Produccion).
- Pendiente (Luciano pregunta en el bar): si "Black label" (104) y "Jony Walker Black" (124), y "Red label"
  (103) y "Jony Walker Red" (126), son el mismo producto repetido. Los 4 estan en 0. Si lo son, borrar los
  que sobran desde el admin (borra tambien su historial).

### Antes (2026-12-07)

- **v0.7.0 publicada en `main` (beerlin.online) el 2026-11-24.** Trae "¿Hay en stock?" (boton al
  lado del buscador del conteo: busca en todos los sectores y dice si hay, cuanto y donde, con la
  hora de cada conteo) y los 3 arreglos de decimales de la revision del 2026-11-22.
  Tests: 117 unitarios + 31 smoke OK. Sin SQL nuevo; Supabase sin pendientes.
- **v0.7.1 publicada en `main` (beerlin.online) el 2026-12-07**, probada en el Moto G9 por adb:
  - La tecla del teclado en las cantidades dice "Listo" (tilde) y cierra el teclado; la lupa de
    los dos buscadores tambien. Solo en pantallas tactiles: con teclado fisico Enter no saca el foco.
    Decidido: siempre "Listo", no "Siguiente". Para eso las cantidades enteras pasaron de
    `type="number"` a `type="text" inputmode="numeric"`: en number Chrome de Android ignora
    `enterkeyhint` y la tecla saltaba al producto siguiente.
  - Bajar el teclado con la flecha o "atras" saca el foco (antes la fila quedaba resaltada y el
    pie con Guardar oculto). Se detecta con `visualViewport` (el area visible crece mas de 100 px
    sin zoom): `desenfocarAlCerrarTeclado` en renderer.js.
  - Tests: 119 unitarios + 32 smoke OK.
- Decisiones 2026-11-23: va en la pantalla de conteo (no en el supervisor); buscador propio en un
  panel, sin tocar el del conteo; solo "Hay / No hay" (sin "queda poco" por ahora); trae el stock
  cada vez que se abre. El dato es el del ultimo conteo (las ventas no descuentan solas).
- **Proximo paso:** QA en el celu con el personal (`docs/QA_CHECKLIST.md`, "Stock" punto 11 y
  "Administracion" puntos 8 y 9), y explicarles que el panel muestra el ultimo conteo. Ver tambien
  en sus celus (otros teclados, ej. Samsung) que "Listo" cierre el teclado y que la cantidad no
  acepte cosas raras: solo se probo con Gboard en el Moto G9. Si algo falla, probar por adb (CLAUDE.md).
- Despues: punto 2 de la revision de decimales: al quitarle los decimales a un producto, su stock
  se recorta (2,5 -> 2) en el proximo guardado del sector sin que nadie lo vea. Recomendada:
  recortar de una en la RPC `admin_permitir_decimales` cuando `permitir = false` (SQL nuevo).
  Junto con eso: el `confirm` de "quitar-decimales" (adminController.js ~305), la nota del rollback
  de decimales-v0.6.0.sql (dice 2,5 -> 3) y "Revisaste las 1 categorias" (stockController.js) -> singular.
- Pendientes (siguen de antes): empezar un conteo sin internet; borrar los 4 productos duplicados
  sin categoria (ids 19, 32, 33, 34); marcar en el admin los productos con decimales (hoy ninguno).
- Despues: UI de ventas automaticas (antes: decidir quien carga ventas, hoy `anon`, y adaptar
  `registrar_venta` a decimales).

### Antes (2026-11-23)

- **v0.7.0: "¿Hay en stock?"** en la pantalla de conteo: un boton al lado del buscador abre un panel
  que busca en todos los sectores y dice si hay, cuanto y donde (con la hora del conteo). Sale junto
  con los 3 arreglos de decimales de abajo. Tests: 117 unitarios + 31 smoke OK. Sin SQL nuevo.
- Decisiones 2026-11-23: va en la pantalla de conteo (no en el supervisor); buscador propio en un
  panel, sin tocar el del conteo; solo "Hay / No hay" (sin aviso de "queda poco" por ahora); trae el
  stock cada vez que se abre.
- **Proximo paso:** QA en el celu (`docs/QA_CHECKLIST.md`, "Stock" punto 11) y el punto 2 de la
  revision de decimales (abajo), que sigue pendiente.

### Antes (2026-11-22)

- **v0.6.0 publicada en `main` (beerlin.online) el 2026-11-22.** Despues se reviso con `/revisar decimales`
  y en `dev` (sin publicar) quedaron 3 arreglos: una cantidad ilegible ("2,,5") ya no se guarda como 0
  (queda en rojo y `Guardar` avisa y lleva hasta ella); el borrador se adapta si el producto cambio de
  decimales a enteros; − / + reemplazan un texto ilegible. Tests: 106 unitarios + 29 smoke OK.
- Supabase: no queda SQL pendiente.
- **Proximo paso:** decidir el punto 2 de la revision: al quitarle los decimales a un producto, su
  stock con decimales se recorta (2,5 -> 2) en el proximo guardado del sector, aunque no se abra la
  categoria, y nadie lo ve. Opciones: dejar el input decimal mientras el valor guardado tenga
  decimales, o recortar todo de una en la RPC `admin_permitir_decimales` cuando `permitir = false`
  (recomendada; SQL nuevo). Junto con eso, corregir el `confirm` de "quitar-decimales"
  (adminController.js ~305) y la nota del rollback de decimales-v0.6.0.sql (dice 2,5 -> 3).
- Detalle chico: "Revisaste las 1 categorias" (stockController.js:166) -> singular.
- Despues: publicar v0.6.1 con esto, QA en el celu (`docs/QA_CHECKLIST.md`, "Administracion" puntos 8
  y 9) y marcar en el admin los productos con decimales (hoy ninguno).
- Decisiones 2026-11-22: una cantidad ilegible bloquea el guardado (no vuelve sola al valor anterior,
  para no guardar sin aviso una cantidad vieja).
- Pendientes (siguen de antes): empezar un conteo sin internet; borrar los 4 productos duplicados
  sin categoria (ids 19, 32, 33, 34).
- Despues: UI de ventas automaticas. Antes: decidir quien carga ventas (hoy `anon`) y adaptar
  `registrar_venta` a decimales (ventas-automaticas-v0.4.0.sql:210 hace `::integer`: con 2,5 descuenta 3;
  con 0,4 no descuenta y lo marca faltante).

### Antes (2026-11-22, release v0.6.0)

- **v0.6.0 publicada en `main` (beerlin.online) el 2026-11-22.** El supervisor elige en el admin
  ("Se cuentan con decimales") que productos aceptan hasta 2 decimales (ej. 2,5). Tests: 103
  unitarios + 27 smoke OK; SQL probado en PGlite (17 casos).
- Supabase: `docs/sql/decimales-v0.6.0.sql` aplicado el 2026-11-22 (verificacion OK). No queda SQL pendiente.
- **Proximo paso:** QA en el celu con el personal (`docs/QA_CHECKLIST.md`, "Administracion"
  punto 8) y marcar en el admin los productos que se cuentan con decimales (hoy ninguno).
- Decisiones 2026-11-22: decimales por producto (no globales); − / + suman de a 1; se muestran con
  coma y se aceptan coma o punto; redondeo a 2 igual que Postgres (1,255 -> 1,26).
- Pendientes (siguen de antes): empezar un conteo sin internet; borrar los 4 productos duplicados
  sin categoria (ids 19, 32, 33, 34).
- Despues: UI de ventas automaticas. Antes: decidir quien carga ventas (hoy `anon`) y adaptar
  `registrar_venta` a decimales (hoy convierte el stock a entero: 0,5 cuenta como 1).

### Antes (2026-11-17)

- **v0.5.0 publicada en `main` (beerlin.online) el 2026-11-17.** Incluye:
  - la revision de v0.4.0 con el arreglo de seguridad XSS en el supervisor;
  - conteo a prueba de cortes de internet;
  - los arreglos de la critica de diseño (`/impeccable critique`, 23/40): progreso por categoria,
    comprobante, indicador de conexion, botones − / + y accesibilidad;
  - el buscador sin tildes y que lleva al resultado;
  - el mensaje de WhatsApp nuevo;
  - en el admin: "Mover" y "No avisar si estan en 0".
  Ver CHANGELOG.
- Supabase: aplicados `admin-v0.4.2.sql` (mover producto) y `admin-v0.4.3.sql` (no avisar en 0).
  La prueba de "Mover" se revirtio con `revertir-prueba-mover-2026-11-17.sql`.
- `docs/sql/admin-v0.4.1.sql` (no borrar productos con ventas, altas sin duplicados) aplicado en
  Supabase el 2026-11-17 (verificacion OK). No queda SQL pendiente.
- Proximo paso: QA en el celu con la checklist (`docs/QA_CHECKLIST.md`, secciones "Stock" y
  "Sin internet"), con el personal: cambia el flujo que conocian (sin `alert` al guardar).
- Pendientes chicos:
  - poder **empezar** un conteo sin internet (guardar en el celu el ultimo stock de cada sector);
  - borrar los 4 productos duplicados sin categoria (ids 19, 32, 33, 34) despues de revisar si
    tienen stock.
- Despues: UI de ventas automaticas. Antes, decidir quien puede cargar ventas (hoy `registrar_venta`
  la ejecuta `anon`).
- Decisiones 2026-11-17: barriles se cuentan solo en Camara; un producto con ventas no se borra;
  si falla la lista de empleados se usa la ultima guardada en el celu; un pendiente offline no pisa
  un conteo mas nuevo del mismo sector (se descarta y se avisa).
- Decisiones 2026-11-17 (v0.5.0):
  - `Guardar` sigue mandando todo el sector, pero avisa las categorias sin abrir;
  - cambiar de sector no borra lo contado (queda como borrador);
  - el emoji del mensaje sale del nombre de la categoria (📦 si no reconoce ninguno);
  - "no avisar si esta en 0" es por producto, en un bloque propio del admin;
  - WhatsApp se abre con `api.whatsapp.com/send` (`wa.me` rompe los emojis).
- Opcional: volver a correr `/impeccable critique` para comparar con el 23/40 del 2026-11-17.
- Riesgos abiertos: `anon` puede modificar `inventario`; la app no abre sin internet (solo aguanta
  cortes durante el conteo).

Este documento es la guia de decision para futuras implementaciones. La regla general es simple: mejorar estabilidad, velocidad operativa y seguridad sin romper el flujo actual de uso real.

## Principios del producto

- No hacer rewrites completos mientras la app siga en uso real.
- Mantener mobile-first como prioridad principal.
- No tocar el buscador salvo que exista una razon concreta y pruebas que cubran regresiones.
- Preservar IDs del DOM y estructura visual salvo mejoras controladas.
- Usar `appState` como fuente unica de estado de frontend.
- Mantener `services` como capa de datos, `modules` como logica, `ui/renderer.js` como render y `core` como estado.
- Priorizar cambios pequenos, testeables y reversibles.
- Documentar cada cambio que afecte seguridad, Supabase o flujo operativo.

## Estado actual

Version base:

- `0.3.3`

Capas consolidadas:

- Arquitectura modular con `services`, `modules`, `ui` y `core`.
- Carga de stock por sector con empleado + sector.
- Buscador estable.
- Guardado de inventario en Supabase.
- Supervisor con login real usando Supabase Auth.
- Snapshots globales de stock.
- Comparacion global de cambios entre snapshots.
- Conteo de barriles en `Camara`.
- Versionado centralizado en `js/config.js`.
- Tests unitarios y smoke tests de navegador.

Estado de validacion conocido:

- `50` tests unitarios.
- `12` smoke tests de navegador.
- Cobertura unitaria aproximada: `90%` statements y `93%` lines.
- Smoke tests seguros con mocks, sin tocar stock real.

## Hallazgos del analisis

Fortalezas actuales:

- La app ya tiene una arquitectura razonable para crecer sin reescribir.
- El flujo critico esta cubierto por pruebas automatizadas.
- El supervisor dejo de depender de password hardcodeado en frontend.
- La logica de barriles esta aislada en catalogo renderizable y no deberia contaminar otros sectores.
- Los snapshots ya se guardan desde stock total consolidado, que es la direccion correcta.

Riesgos actuales:

- `stockController.js` todavia concentra demasiadas responsabilidades operativas.
- La seguridad backend aun necesita una segunda capa mas fuerte con politicas/RPCs en Supabase.
- Los snapshots todavia dependen de convenciones de fecha/contenido y no de una identidad fuerte de snapshot.
- Algunas experiencias usan `alert()`, correcto para estabilidad pero limitado para UX mobile.
- El supervisor detecta posibles errores/anomalias, pero todavia no los convierte en un diagnostico visual accionable.
- La administracion de catalogo/productos todavia depende de SQL manual.
- La configuracion de smoke tests puede ser sensible a concurrencia del navegador; conviene estandarizar corrida estable.

## Criterio de prioridad

P0 - Seguridad e integridad:

- Se hace antes que features visuales si hay riesgo de exponer datos, perder stock o guardar datos corruptos.
- Incluye RLS, RPCs, validacion, snapshots confiables y rollback.

P1 - Operacion diaria:

- Mejora lo que el usuario toca todos los dias durante el conteo.
- Incluye velocidad de carga, inputs, feedback, errores claros y experiencia mobile.

P2 - Supervisor y analisis:

- Mejora lectura, decision y control.
- Incluye dashboard, alertas, comparaciones y anomalias.

P3 - Mantenimiento y escala:

- Reduce costo futuro.
- Incluye tests, CI, documentacion, release workflow, migraciones y limpieza tecnica.

## No hacer todavia

- No migrar a React/Vue ni introducir framework grande.
- No cambiar la estructura de base de datos de inventario sin migracion y pruebas.
- No cerrar `inventario` con RLS agresivo antes de separar lecturas de supervisor.
- No crear un dashboard complejo antes de robustecer snapshots y permisos.
- No agregar gestion completa de usuarios/roles hasta cerrar el caso supervisor actual.
- No tocar el buscador estable salvo bugs demostrados.
- No cambiar nombres comerciales de productos sin decision operativa.

## v0.3.1 - Cierre post-publicacion (completado)

Tipo:

- `PATCH`

Objetivo:

- Dejar la version publicada consistente, documentada y facil de validar despues de un tiempo sin tocar la app.

Incluye:

- Actualizar documentacion de validacion a `46` tests unitarios.
- Estandarizar comando recomendado de smoke tests si la corrida paralela vuelve a ser inestable.
- Revisar checklist de QA contra el flujo real publicado.
- Confirmar que login/logout supervisor funciona en produccion.
- Confirmar que los productos nuevos del catalogo aparecen donde corresponde.
- Validar que no quedaron logs temporales de debug visibles en produccion.

Criterio de salida:

- `npm test` pasa.
- `npm run test:smoke` pasa o queda documentada la corrida estable.
- Checklist manual principal completada.
- No hay cambios de UX no intencionales.

## v0.3.2 - Hardening backend de supervisor (completado)

Tipo:

- `PATCH`

Objetivo:

- Convertir la proteccion del supervisor en seguridad real de backend, no solo bloqueo de UI.

Incluye:

- Consolidar `public.is_supervisor()` en Supabase.
- Mover lecturas sensibles del supervisor a RPCs dedicadas.
- Restringir lectura de `stock_snapshots` a supervisor autenticado.
- Definir politicas RLS para que el flujo de stock siga funcionando sin exponer mas de lo necesario.
- Documentar SQL final aplicado y rollback manual.

Criterio de salida:

- Stock principal sigue cargando, guardando y compartiendo.
- Supervisor solo lee datos sensibles con sesion autorizada.
- El frontend usa servicios de supervisor compatibles con RPCs protegidas.
- SQL versionado en `docs/sql/supervisor-hardening-v0.3.2.sql` aplicado en Supabase.

Riesgo:

- No cerrar todavia `stock_snapshots` para `anon` porque el guardado de snapshots aun deduplica leyendo snapshots recientes desde frontend.

## v0.3.3 - Snapshots confiables (completado)

Tipo:

- `PATCH`

Objetivo:

- Hacer que los snapshots sean una base solida para analisis futuro.

Incluye:

- Definir identidad de snapshot mas fuerte que solo `fecha`.
- Evaluar `snapshot_id` o `batch_id` para agrupar filas de un mismo snapshot.
- Guardar metadata minima: origen, version app, usuario/supervisor si aplica.
- Revisar deduplicacion desde frontend vs restriccion en DB.
- Agregar pruebas para casos con fechas iguales, duplicados y snapshots incompletos.

Criterio de salida:

- Comparar ultimos 2 snapshots no depende de casualidades de timestamp.
- Doble click o repeticion accidental no duplica analisis.
- El supervisor puede mostrar estado "sin datos suficientes" de forma confiable.
- SQL versionado en `docs/sql/snapshot-rpc-v0.3.3.sql` aplicado en Supabase.

## v0.4.0 - Administracion (completado)

Tipo:

- `MINOR`

Incluye:

- Panel `Admin` en supervisor: empleados, categorias y productos (alta y baja).
- Tabla `empleados` y RPCs `admin_*` protegidas por `is_supervisor()`.
- Barriles reconocidos por categoria `Barriles`.
- Resuelve la decision pendiente de v0.5.1: se eligio una UI chica de administracion.

## v0.4.1 - Ventas automaticas

Tipo:

- `MINOR`

Objetivo:

- Reducir trabajo manual diario incorporando carga secundaria de ventas con descuento automatico por prioridad de sectores.

Incluye:

- Documento de contrato para ventas automaticas.
- SQL aplicado para tablas de ventas, detalle y auditoria de descuentos.
- SQL aplicado para RPC transaccional que descuenta de `inventario`.
- Registro de faltantes sin permitir stock negativo.
- UI minima para cargar ventas del dia.
- Tests del service y smoke tests del flujo basico.

Criterio de salida:

- Se puede cargar una venta sin usar el flujo principal de conteo.
- El descuento respeta prioridades de sectores.
- Si no alcanza stock, se registra faltante.
- El conteo manual sigue funcionando igual.
- Hay auditoria de que sectores fueron descontados.

## v0.5.0 - Velocidad de conteo

Tipo:

- `MINOR`

Objetivo:

- Reducir tiempo y friccion durante carga real de stock en mobile.

Incluye:

- Acciones rapidas `+1`, `+6`, `+12` o equivalentes configurables.
- Mejoras de foco entre inputs.
- Mejor lectura de categorias largas.
- Feedback no bloqueante para guardado/copiar.
- Revision de densidad visual sin cambiar el flujo base.
- Posible mejora de rendimiento al cambiar de sector.

Criterio de salida:

- El conteo se siente mas rapido en celular.
- No cambia el resultado guardado.
- El buscador sigue funcionando igual.
- Los usuarios pueden seguir usando inputs normales.

## v0.5.1 - Gestion controlada de catalogo

Tipo:

- `PATCH`

Objetivo:

- Reducir dependencia de SQL manual para altas simples de productos.

Opciones posibles:

- Mantener SQL templates bien documentados para agregar productos.
- Crear una mini herramienta interna protegida para productos/categorias.
- Agregar campo `activo` para ocultar productos sin borrar historial.
- Documentar reglas de nombres, categorias y orden.

Criterio de salida:

- Agregar productos nuevos deja de ser riesgoso.
- No se rompe historial de inventario.
- No se requiere modificar codigo para cada alta comun, salvo casos especiales.

Decision pendiente:

- Elegir entre mantener SQL guiado o construir una UI chica de administracion.

## v0.6.0 - Supervisor inteligente

Tipo:

- `MINOR`

Objetivo:

- Convertir el supervisor en una herramienta de decision rapida.

Incluye:

- Dashboard con resumen operativo global.
- Alertas de stock bajo.
- Ranking de mayores salidas y entradas.
- Estado de sectores con antiguedad del ultimo conteo.
- Deteccion visual de anomalias.
- Export o copia de reportes operativos.
- Filtros simples por fecha/rango si los datos lo justifican.

Criterio de salida:

- En menos de 3 segundos se entiende que falta, que cambio y que sectores estan al dia.
- No requiere entrenamiento para leer lo importante.
- Los calculos vienen de datos consolidados y no duplican logica de UI.

## v0.7.0 - Calidad y release workflow

Tipo:

- `MINOR`

Objetivo:

- Hacer que publicar cambios sea repetible y menos riesgoso.

Incluye:

- GitHub Actions para `npm test`.
- Workflow documentado para `dev -> main -> deploy`.
- Checklist de release por version.
- Estrategia de rollback manual.
- Convencion de ramas y commits.
- Posible script de version bump.
- Evidencia minima de QA antes de publicar.

Criterio de salida:

- Ningun cambio importante llega a `main` sin pruebas.
- Publicar deja de depender de memoria.
- Volver atras esta documentado.

## v0.8.0 - Resiliencia operativa

Tipo:

- `MINOR`

Objetivo:

- Reducir riesgo cuando hay mala conexion o uso intenso en barra.

Incluye:

- Guardado de borrador local antes de enviar a Supabase.
- Indicador claro de estado de guardado.
- Reintento controlado si falla red.
- Prevencion de perdida accidental al cerrar o cambiar sector.
- Evaluar PWA/offline parcial solo si aporta de verdad.

Criterio de salida:

- Una falla de red no hace perder un conteo cargado.
- El usuario entiende si algo quedo guardado o pendiente.
- No se generan duplicados por reintentos.

## v1.0.0 - Sistema estable

Tipo:

- `MAJOR`

Objetivo:

- Considerar Stock Barra estable para uso continuo y mantenimiento ordenado.

Condiciones esperadas:

- Seguridad backend aplicada y probada.
- Flujos criticos cubiertos por tests o smoke checks repetibles.
- Snapshots robustos con identidad clara.
- Supervisor util para decision operativa real.
- Catalogo mantenible sin tocar codigo para cada cambio menor.
- Documentacion tecnica y operativa al dia.
- Release workflow claro.

## Backlog de ideas

Ideas utiles, pero no comprometidas a version todavia:

- Exportar reportes a CSV o PDF.
- Plantillas de WhatsApp para compra/reposicion.
- Historial por producto.
- Vista de "productos sin contar".
- Modo evento o cierre de noche.
- QR/barcode scanning si el catalogo crece mucho.
- Auditoria de quien cargo o modifico cada conteo.
- Roles adicionales: supervisor, encargado, empleado.
- Umbrales configurables por producto.
- Panel simple de salud del sistema.

## Orden recomendado de ejecucion

1. Publicar `v0.4.0` (administracion) y avanzar a `v0.4.1` para la UI de ventas automaticas.
2. Luego trabajar `v0.5.0` para mejorar velocidad de conteo.
3. Recien despues construir `v0.6.0` con supervisor inteligente.

## Preguntas de producto abiertas

- El catalogo deberia seguir siendo administrado por SQL guiado o necesita una UI protegida?
- Los snapshots deben representar cada envio por WhatsApp o cada cierre operativo de stock?
- Quien puede ver supervisor en el futuro: una sola cuenta o varios roles?
- Que productos necesitan umbrales de alerta y cuales no?
- Que tan importante es offline/PWA para el uso real en barra?
- La carga de ventas debe estar disponible para todos los empleados o solo para supervisor?

## Historial cerrado

Versiones ya completadas y documentadas en `CHANGELOG.md`:

- `v0.1.0`: modularizacion base.
- `v0.2.0`: snapshots, comparacion y versionado inicial.
- `v0.2.1`: barriles, deduplicacion y limpieza legacy.
- `v0.2.2`: `Red Ipa` y normalizacion de sector `Camara`.
- `v0.2.3`: hardening operativo y QA checklist.
- `v0.2.4`: consistencia de snapshots.
- `v0.2.5`: base de testing con Node/Vitest.
- `v0.2.6`: cobertura de catalogo y DOM.
- `v0.2.7`: smoke tests de navegador.
- `v0.2.8`: smoke tests operativos ampliados.
- `v0.2.9`: cierre de huecos de testing.
- `v0.3.0`: seguridad de supervisor en app y backend preparado.
- `v0.3.1`: cierre post-publicacion, roadmap rector y QA estabilizado.
- `v0.3.2`: servicios de supervisor por RPC y SQL de hardening compatible aplicado.
- `v0.3.3`: snapshots con identidad propia y RPC de guardado aplicada.
