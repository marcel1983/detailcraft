---
title: Primeros pasos con DetailCraft
summary: Qué hace DetailCraft hoy, cómo abrirlo y un primer modelo, desde los ejes hasta un plano de taller, en diez minutos.
keywords: inicio, primer modelo, introducción, detallado de acero, varilla, inicio rápido, tutorial, panorama general
from: e74be301
---

DetailCraft es la aplicación de detallado de acero y de varilla de la familia CadCraft. Usted construye un modelo 3D de una estructura de acero sobre ejes y niveles, la conecta y obtiene lo que necesita el taller: marcas de pieza y de ensamblaje, una lista de materiales, planos de taller de una pieza, archivos NC DSTV, un modelo IFC y una tabla de doblado para las zapatas.

Esta es una versión temprana. Hace una lista corta de cosas con cuidado, en lugar de todo a la vez. Lea [Lo que todavía no está disponible](topic:not-built-yet) antes de planear trabajo real con ella.

## Lo que hace hoy

- Ejes y niveles que usted escribe, en milímetros.
- Columnas, vigas, contraventos y placas a partir de catálogos de perfiles publicados (AISC W, S, M, HP, C, MC, L, WT, MT, ST, HSS y Tubo; C y Z formadas en frío de AISI; IPE, HEA, HEB y UPN europeos; UB, UC, PFC, EA, UEA, SHS, RHS y CHS del Reino Unido), además de sus propios perfiles paramétricos.
- Nueve conexiones: placas de extremo, placas de cortante, ángulos de alma, placas de patín, placas de larguero, empalmes, placas de nudo, ingletes y placas base de columna con cuatro varillas de anclaje. La mayoría puede copiarse a cada junta similar.
- Agujeros, agujeros alargados y recortes que usted escribe según la posición.
- Zapatas aisladas rectangulares con una malla inferior y varillas de arranque, y las varillas de vigas, columnas, losas y muros de concreto.
- Marcas de pieza y de ensamblaje que se actualizan solas después de cada cambio.
- Exportaciones: IFC, archivos NC DSTV, lista de materiales y tabla de doblado en CSV, un plano de taller de cada pieza, y plantas, elevaciones y planos de ensamble en PDF, DWG o DXF. La lista completa está en [Abrir, guardar y exportar archivos](topic:files#exports).

## Abrir DetailCraft

1. Abra DetailCraft en un navegador de escritorio: Chrome, Edge, Firefox o Safari. Vea [Navegadores y computadoras](common:browsers).
2. Espere a que la pantalla se llene. La barra de estado de la parte inferior dice "Listo. Abra el Ejemplo, o defina ejes y niveles y empiece a colocar miembros."

La vista del modelo necesita gráficos 3D (WebGL). Si en el centro de la pantalla dice "Este navegador no pudo iniciar los gráficos 3D (WebGL)", vea [Solución de problemas](topic:troubleshooting#the-3d-view-is-missing).

:::note
Sus modelos se quedan en su computadora. Al abrir un modelo, el navegador lo lee, y al guardar se descarga un archivo. No se sube nada. El guardado en la nube todavía no está disponible. Vea [Dónde están sus archivos](common:your-files). Para usar DetailCraft sin conexión más adelante, elija {{ui:Guardar para usar sin conexión}} en la barra de la aplicación una vez mientras esté en línea; vea [Trabajar sin conexión](common:offline).
:::

:::offline
Está sin conexión. DetailCraft funciona sin conexión solo si antes se guardó para uso sin conexión: el botón {{ui:Guardar para usar sin conexión}} de la barra de la aplicación debe mostrar {{ui:Lista sin conexión}}. Vea [Trabajar sin conexión](common:offline).
:::

**Archivos recientes en la pantalla de inicio** aparecen como mosaicos con una pequeña imagen de cada archivo tal como se veía en su último guardado; los dos botones junto a {{ui:Archivos recientes}} cambian a una lista simple y vuelven. Las imágenes se quedan en esta computadora, nunca se envían a ninguna parte y desaparecen cuando quita un archivo de la lista. {{ui:Agregar una descripción}} bajo un mosaico o fila toma una línea con sus propias palabras (hasta 200 caracteres); se guarda con la entrada de ese archivo solo en esta computadora, no se escribe en el archivo. Los archivos se listan en Chrome, Edge y CadCraft Studio; donde guardar es una descarga, la imagen va al archivo que abrió. Presione Enter para conservar una descripción, o Esc para dejarla como estaba. La pantalla de inicio muestra los seis archivos más recientes y recuerda para cada aplicación si eligió mosaicos o la lista. Un archivo no guardado desde que llegaron las imágenes muestra un icono simple hasta su siguiente guardado. En la versión de laboratorio, {{ui:Ordenar}}, junto a los dos botones de vista, pone los archivos mostrados en otro orden: {{ui:Último uso}}, {{ui:Nombre (A a Z)}}, {{ui:Nombre (Z a A)}} o {{ui:Más antiguos primero}} (los números de los nombres cuentan como números). Solo cambia el orden, nunca qué archivos se muestran; la elección se conserva para esta aplicación en esta computadora, y {{ui:Guardar lista}} mantiene su propio orden (todos los archivos, primero el más reciente). La tarjeta de inicio corta de un teléfono no lo muestra. En la versión de laboratorio, {{ui:Buscar}}, en el mismo encabezado, reduce la lista mientras escribe: un archivo se queda cuando todas las palabras que escribe están en su nombre, su carpeta o su descripción (las mayúsculas y los acentos no importan), y las letras del nombre que coinciden quedan marcadas. Busca en todos los archivos de esta aplicación que conserva la lista de recientes (hasta los veinte), incluidos los que siguen a los que se muestran, en el orden que elige {{ui:Ordenar}}, y una línea dice cuántos coinciden. {{key:Esc}} o el botón × vacían la casilla, que empieza vacía al recargar. No busca dentro de los archivos, ni en el panel Documentos ni en su cuenta. La tarjeta de inicio corta de un teléfono no la muestra. En la versión de laboratorio, {{ui:Guardar lista}}, bajo la lista, guarda recent-files.csv, un archivo de hoja de cálculo con una línea por cada archivo de esta aplicación en la lista de recientes: nombre, carpeta, tamaño en bytes, último cambio, última apertura, último guardado aquí y su descripción. Incluye los archivos que siguen a los que se muestran, hasta los veinte que conserva la aplicación, así que es una lista de archivos recientes y no de todos los archivos de una carpeta. En un navegador el archivo se descarga y la columna de carpeta queda vacía; CadCraft Studio pregunta dónde guardarlo. Un archivo guardado como descarga no tiene tamaño. Un texto que una hoja de cálculo ejecutaría como fórmula se conserva como texto, con un apóstrofo delante. La tarjeta de inicio corta de un teléfono no muestra el botón. Encima, **Abiertos ahora** nombra los archivos abiertos en esta ventana (cuando hay dos o más; un clic lleva a ese), y **Última sesión** devuelve los archivos que estaban abiertos cuando se cerró la aplicación, con **Reabrir todos** y un botón para cada uno; el navegador puede volver a pedir permiso para cada archivo, un archivo que ya no está lo dice, y la lista se ofrece una sola vez. **Borrar la lista** también la vacía.

## Vea primero el ejemplo

La forma más rápida de ver lo que hace DetailCraft es el marco de ejemplo.

1. Elija {{ui:Ejemplo}} en el grupo {{ui:Archivo}} de la barra de herramientas.
2. La vista muestra un marco de dos crujías: seis columnas con placas base, cuatro vigas con placas de extremo, un contraviento y siete zapatas con varillas.
3. Haga clic en una viga. El panel {{ui:Propiedades}} de la derecha muestra su marca de pieza, su longitud de corte, su peso y los agujeros que hicieron las placas de extremo.
4. Abra la pestaña {{ui:Lista de materiales}} en la parte inferior para ver cada marca de pieza con su cantidad y su peso.

El recorrido [Explore el marco de ejemplo](topic:sample-model) lo muestra pieza por pieza.

## Su primer modelo

Un modelo nuevo ya tiene los ejes 1 a 3 por A a B, a 6000 mm, y dos niveles: Nivel 1 en 0 y Nivel 2 en 4000.

1. Elija {{ui:Nuevo}}. Si el modelo actual tiene cambios, DetailCraft pregunta si desea guardarlos primero.
2. Elija {{ui:Planta}} sobre la vista. La lista de niveles junto a ellos elige el Nivel 1.
3. Elija {{ui:Columna}} en la barra de herramientas, o pulse {{key:C}}.
4. Haga clic en la intersección de ejes A/1. Aparece una columna W12x50 desde el Nivel 1 hasta el Nivel 2. La barra de estado indica dónde quedó.
5. Haga clic en B/1, A/2 y B/2 para colocar tres más.
6. Elija el Nivel 2 en la lista de niveles, y luego elija {{ui:Viga}} o pulse {{key:B}}.
7. Haga clic en A/1, y luego en A/2. Una viga W16x26 une las dos cabezas de columna, con su parte superior de acero en el nivel.
8. Pulse {{key:Esc}} para volver a {{ui:Seleccionar}} y luego haga clic en la viga.
9. Elija {{ui:Placas de extremo}} en el grupo {{ui:Conectar}}. Ambos extremos reciben una placa de extremo atornillada, la viga se recorta para ajustarse, y la primera placa de extremo queda seleccionada.
10. Haga clic en la viga otra vez.
11. Elija {{ui:Plano de taller}} en el grupo {{ui:Salida}}. Se abre una vista previa del plano de taller de la viga. Elija {{ui:Descargar PDF}}.
12. Pulse {{key:Mod+S}} para guardar el modelo. El navegador descarga `Sin título.detailcraft`.

Renombre el modelo en el campo {{ui:Nombre}}, arriba a la izquierda, antes de guardar, para que el archivo y cada exportación lleven su nombre.

En la versión de laboratorio, {{ui:Tour de la pantalla}} recorre las herramientas, la vista 3D, la lista del modelo, Propiedades, los informes, la búsqueda de comandos y la Ayuda, uno por uno, en el diseño que usted tiene. Ábralo desde {{ui:Ayuda}} o desde la tarjeta de inicio; se omite una parte que su diseño no muestre.

En la versión de laboratorio, el primer inicio ofrece una tarjeta corta: {{ui:Muéstreme}} la abre, y su segundo paso, {{ui:Elija su diseño}}, dibuja hasta cuatro diseños de pantalla con el que está en uso seleccionado. Elija uno y la aplicación cambia de inmediato; si sigue sin elegir, conserva el que tiene. El último paso ofrece el {{ui:Tour de la pantalla}} para el diseño que eligió. Lo primero que dibuje cierra la tarjeta, y en un teléfono se omite el paso del diseño.

## Adónde ir después

- [Un recorrido por la pantalla](topic:workspace)
- [Configurar ejes y niveles](topic:grids-and-levels)
- [Moverse por la vista 3D](topic:navigate-3d), con ratón, panel táctil o pantalla táctil
- [Venir de otro software de detallado](topic:coming-from), si conoce un paquete de detallado grande
- [Usar esta ayuda](common:help)
