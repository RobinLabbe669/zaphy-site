# Actualizar las fechas de ZAPHY

## Desde Google Sheets

Abre la pestaña **Fechas** de la hoja vinculada y agrega, corrige o elimina la fila correspondiente. La web vuelve a consultar la hoja al cargar, al volver a la pestaña, cada **30 segundos** mientras está abierta y al pulsar el botón **Actualizar fechas**.

Conserva los encabezados **Fecha**, **Evento**, **Lugar** y **Enlace**. El enlace es opcional. Para un evento con el día por confirmar, cambia la celda a texto y escribe el año y el mes, por ejemplo `2027-06`. La agenda muestra las fechas próximas en una sola lista. Cuando no hay ninguna, muestra las cinco fechas reales más recientes bajo **Fechas anteriores**. Conserva la fila de encabezados aunque quieras dejar la agenda vacía.

### Conectar la hoja una vez

La fuente está configurada en `agenda-fuente.json`. Si en el futuro se reemplaza por otra hoja, cambia el enlace de la fuente y publica el sitio actualizado. Usa la pestaña Fechas solo para información que quieras hacer pública y concede acceso de edición a las personas autorizadas.

## Editor local de respaldo

El editor siguiente prepara el archivo de respaldo `dates.json`. Mientras la hoja esté conectada, las fechas de la web provienen de esa hoja. Usa el editor si necesitas actualizar el respaldo.

1. Abre `editar-fechas.html` en la web de ZAPHY. En esta copia local, abre `http://127.0.0.1:5500/editar-fechas.html`.
2. Usa **Agregar a la lista**, **Editar** o **Retirar**. Si el día todavía está por confirmar, marca esa opción y escribe el año y mes, por ejemplo `2027-06`.
3. Pulsa **Descargar agenda** y sube el archivo `dates.json` a la misma carpeta del hosting donde está `index.html`. Acepta reemplazar el archivo anterior. Si el navegador agregó un número al nombre, guarda el archivo con el nombre `dates.json`.
4. Abre la sección **Fechas** para comprobar el cambio. El sitio muestra los eventos próximos en una sola lista. Si no hay próximos eventos, muestra las cinco fechas anteriores más recientes.

El editor carga los eventos de la web al abrirlo. Si tienes una copia más reciente, usa **Cargar archivo**. Puedes guardar los borradores en tu equipo con **Descargar agenda**. El archivo se publica cuando lo subes al hosting.
