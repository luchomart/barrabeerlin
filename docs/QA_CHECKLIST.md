# Checklist de QA - Stock Barra

Usar esta lista corta antes de publicar cambios a produccion.

## Validacion automatizada

1. Ejecutar `npm test`.
2. Ejecutar `npm run test:smoke` (en Linux: `PLAYWRIGHT_CHROMIUM_PATH=/usr/bin/chromium npm run test:smoke`).
3. Si hay un timeout aislado del navegador, repetir con `npm run test:smoke:stable`.
4. Confirmar que los smoke tests no tocaron Supabase real ni stock productivo.

## Stock

1. Abrir `index.html`.
2. Verificar que carguen empleado, sector y buscador.
3. Seleccionar empleado + sector y confirmar que aparezcan productos con las cantidades vacias y
   "0 de N categorias completas".
4. Cambiar cantidades con el teclado y con los botones − / +: la categoria muestra "3 de 8" y
   dice "Completa" recien con todo cargado. `El resto está en 0` completa lo vacio y, si antes habia, pregunta. En el pie aparece "Sin guardar: sector, N productos".
5. Cambiar de sector con cambios sin guardar: pregunta `Guardar`, `Seguir contando` o `Cambiar sin
   guardar`. Con la ultima, al volver al sector aparece lo contado.
6. Tocar `Guardar` dejando vacio algo que antes tenia stock: "Quedan en 0 y antes habia" con la lista.
   `Revisar` lleva al primero. Sin cargar nada: "No cargaste ninguna cantidad".
7. Guardar: el boton dice "Guardando…" y despues queda el comprobante (sector, hora, empleado,
   cantidad de productos) con `Enviar stock por WhatsApp` y `Corregir`, que reabre lo guardado.
8. Probar `Copiar` (el boton cambia a "Copiado") y `WhatsApp`. Con algo sin guardar, preguntan antes.
9. Elegir primero el sector y despues el empleado: tienen que aparecer los productos.
10. Indicador del header: "En linea"; con modo avion "Sin conexion"; con pendientes "N sin enviar".
11. `¿Hay en stock?` (sin elegir empleado ni sector): buscar una bebida que haya en dos sectores ->
    "Hay" con los sectores y la hora, sin cantidades; una en 0 -> "No hay"; una que nunca se conto -> "Sin contar". Si antes se escribio algo en el
    buscador, el panel arranca con ese texto. `Cerrar` o tocar afuera lo cierran. Con modo avion:
    "No se pudo consultar el stock" y `Reintentar`.

12. `Llegó mercadería`: elegir sector, buscar un producto, cargar cuantos llegaron y `Sumar al stock`. En
    encargados el total subio esa cantidad y los demas productos del sector no cambiaron.

## Sin internet (en el celular)

1. Elegir empleado + sector, cambiar una cantidad y cerrar Chrome desde las apps recientes. Al volver
   a abrir: "No guardaste ..." con `Guardar ahora` y `Seguir contando`, y lo tipeado sigue ahi.
   Lo mismo al volver a la app despues de mas de 1 minuto.
2. Activar modo avion, tocar `Guardar`: comprobante amarillo "quedó guardado en este celular" y aviso
   amarillo de pendiente.
3. Desactivar modo avion con la pagina abierta: en segundos aparece "Se envio el conteo pendiente" y
   el supervisor ve el conteo con la hora original.
4. Abrir la app una vez con internet, cerrarla, poner modo avion y volver a abrirla: aparece "Sin conexion:
   podes contar igual". Contar y guardar dos sectores: "2 sin enviar". Cerrar, sacar el modo avion y abrir: se envian.
5. Con modo avion: `WhatsApp` y `¿Hay en stock?` dicen que necesitan internet, y encargados muestra el aviso.
6. Despues de publicar: abrir la app con internet y esperar unos segundos. La version de abajo cambia sola.

## Barriles

1. Entrar al sector `Camara`.
2. Confirmar que aparezca `Barriles (sin pinchar)`.
3. Verificar que esten:
   `IPA`, `Session IPA`, `Mexican Lager`, `Amber`, `Stout`, `Honey`, `Barley Wine`, `Red Ipa`.
4. Cambiar a otro sector y confirmar que no aparezcan barriles.

## Supervisor

1. Abrir `supervisor.html`.
2. Verificar que sin sesion activa aparezca el login y el panel quede bloqueado.
3. Iniciar sesion con la cuenta de supervisor y confirmar que carguen:
   estado de sectores (quien conto y cuando), mercaderia que llego y cambios de stock.
   En `Stock`, buscar un producto y comparar el total y los sectores con la pantalla de conteo.
4. Probar `Actualizar`, `Enviar stock`, `Cerrar sesion` y `Volver`.
5. Revisar estados vacios y de error sin layout roto.

## Planillas (supervisor)

1. En `Planillas`, imprimir la diaria doble faz al 100%: 2 carillas, sin hojas en blanco, con las 4 marcas de las esquinas enteras.
2. Leer el QR con el celu: empieza con `SB1:` y los numeros de los sectores.
3. Confirmar que los barriles salen solo en Camara y que los decimales tienen casilleros despues de la coma.

## Administracion (supervisor)

1. Con sesion de supervisor, recorrer las pestañas `Productos`, `Reglas de conteo` y `Equipo y categorías` y confirmar que cargan.
2. Agregar un empleado de prueba y verificar que aparece en el desplegable de `index.html`.
3. Intentar agregar un nombre repetido (con otras mayusculas o acentos) y confirmar el error.
4. Confirmar que el boton de borrar de una categoria con productos esta deshabilitado.
5. Agregar una categoria y un producto de prueba; verificar que el producto aparece al contar en un sector.
6. Borrar el producto de prueba: la confirmacion muestra su stock. Luego borrar la categoria y el empleado de prueba.
7. Cerrar sesion y confirmar que el panel y las pestañas desaparecen.
8. En "Se cuentan con decimales" agregar un producto. En el conteo, su casilla abre el teclado
   con coma: cargar `2,5`, tocar + (queda `3,5`) y guardar. El mensaje de WhatsApp muestra `3,5`.
   Sacarlo de la lista (pide confirmacion) y verificar que vuelve a contarse en enteros.
9. En un producto con decimales, tipear `2,,5`: la casilla queda en rojo y `Guardar` no deja guardar
   hasta corregirla.

10. En "No hace falta contarlos siempre" agregar una categoria. En el conteo aparece aparte, al final: vacia
    conserva el stock, con `0` queda en 0 y con un numero se actualiza. Sacarla con "Volver a contar todos".

## Snapshots y cambios globales

1. Generar un snapshot con `WhatsApp`.
2. Cambiar stock.
3. Generar un segundo snapshot.
4. Repetir `WhatsApp` una vez mas sin cambiar stock y confirmar que no deberia generar una nueva comparacion relevante.
5. Abrir supervisor y confirmar:
   `Salida total`, `Entrada total`, bloques de `SALIDAS`, `ENTRADAS` y `SIN CAMBIOS`.

## Revision visual

1. Revisar mobile-first en `index.html`.
2. Revisar mobile-first en `supervisor.html`.
3. Confirmar que no haya textos rotos o con codificacion incorrecta.
