# Actualizar las fechas de ZAPHY

## Desde Google Sheets

Cuando la hoja esté vinculada, abre la pestaña **Fechas** y agrega, corrige o elimina la fila correspondiente. La web vuelve a consultar la hoja al cargar y cada dos minutos mientras la pestaña esté visible. Google puede tardar unos minutos en publicar la última versión.

Conserva los encabezados **Fecha**, **Evento**, **Lugar** y **Enlace**. El enlace es opcional. Para un evento con el día por confirmar, cambia la celda a texto y escribe el año y el mes, por ejemplo `2027-06`. Las fechas pasadas se ocultan de la agenda pública. Conserva la fila de encabezados aunque quieras dejar la agenda vacía.

### Conectar la hoja una vez

1. Importa la plantilla **Agenda ZAPHY.xlsx** en Google Sheets. La pestaña Fechas contiene los eventos que ya estaban en la web. Usa esa pestaña solo para información que quieras publicar.
2. En **Archivo → Compartir → Publicar en la web**, elige únicamente **Fechas** y el formato **Valores separados por comas (.csv)**. Deja habilitada la publicación automática de los cambios.
3. Coloca el enlace CSV, el que incluye `gid` y `output=csv`, en `googleSheetsCsv` dentro de `agenda-fuente.json`. Sube esta configuración con el sitio. Las ediciones posteriores se hacen solo en Google Sheets.

## Editor local de respaldo

Usa el editor siguiente si la hoja todavía no está conectada. Sus cambios actualizan el archivo de respaldo `dates.json`.

1. Abre `editar-fechas.html` en la web de ZAPHY. En esta copia local, abre `http://127.0.0.1:5500/editar-fechas.html`.
2. Usa **Agregar a la lista**, **Editar** o **Retirar**. Si el día todavía está por confirmar, marca esa opción y escribe el año y mes, por ejemplo `2027-06`.
3. Pulsa **Descargar agenda** y sube el archivo `dates.json` a la misma carpeta del hosting donde está `index.html`. Acepta reemplazar el archivo anterior. Si el navegador agregó un número al nombre, guarda el archivo con el nombre `dates.json`.
4. Abre la sección **Fechas** para comprobar el cambio. El sitio muestra los eventos próximos en una sola lista. Los eventos pasados siguen disponibles para editar y se ocultan de la agenda pública.

El editor carga los eventos de la web al abrirlo. Si tienes una copia más reciente, usa **Cargar archivo**. Puedes guardar los borradores en tu equipo con **Descargar agenda**. El archivo se publica cuando lo subes al hosting.
