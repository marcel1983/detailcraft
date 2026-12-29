---
title: Primeros pasos con DetailCraft
summary: Qué hace DetailCraft hoy, cómo abrirlo y un primer modelo desde las rejillas hasta un plano de taller en diez minutos.
keywords: inicio, primer modelo, introducción, detallado de acero, armadura, inicio rápido, tutorial, visión general
from: e74be301
---

DetailCraft es la aplicación de detallado de acero y armadura de la familia CadCraft. Usted construye un modelo 3D de un marco de acero sobre rejillas y niveles, lo conecta y obtiene lo que necesita el taller: marcas de pieza y de conjunto, una lista de materiales, planos de taller de una sola pieza, archivos NC DSTV, un modelo IFC y una tabla de doblado para las zapatas.

Esta es una versión temprana. Hace bien una lista corta de cosas en lugar de todo a la vez. Lea [Lo que todavía no está incluido](topic:not-built-yet) antes de planificar un trabajo real con ella.

## Lo que hace hoy

- Rejillas y niveles que introduce usted, en milímetros.
- Pilares, vigas, diagonales y placas a partir de catálogos publicados de perfiles (AISC W, S, M, HP, C, MC, L, WT, MT, ST, HSS y Pipe; C y Z conformadas en frío de AISI; europeos IPE, HEA, HEB y UPN; británicos UB, UC, PFC, EA, UEA, SHS, RHS y CHS), además de sus propios perfiles paramétricos.
- Nueve uniones: chapas de testa, cartelas de cortante, ángulos de alma, chapas de ala, placas de correa, empalmes, cartelas de diagonal, ingletes y placas de base de pilar con cuatro barras de anclaje. La mayoría se puede copiar a todas las uniones similares.
- Agujeros, agujeros alargados y recortes introducidos por posición.
- Zapatas aisladas rectangulares con emparrillado inferior y barras de arranque, y las barras de vigas, pilares, losas y muros de hormigón.
- Marcas de pieza y de conjunto que se actualizan solas tras cada cambio.
- Exportaciones: IFC, archivos NC DSTV, lista de materiales y tabla de doblado en CSV, un plano de taller de cada pieza, y plantas, alzados y planos de conjunto en PDF, DWG o DXF. La lista completa está en [Abrir, guardar y exportar archivos](topic:files#exports).

## Abrir DetailCraft

1. Abra DetailCraft en un navegador de escritorio: Chrome, Edge, Firefox o Safari. Consulte [Navegadores y equipos](common:browsers).
2. Espere a que la pantalla se llene. La barra de estado de la parte inferior dice «Listo. Abra el Ejemplo, o defina rejillas y niveles y empiece a colocar barras».

La vista del modelo necesita gráficos 3D (WebGL). Si en el centro de la pantalla aparece «Este navegador no pudo iniciar los gráficos 3D (WebGL)», consulte [Solución de problemas](topic:troubleshooting#the-3d-view-is-missing).

:::note
Sus modelos se quedan en su equipo. Al abrir un modelo, el navegador lo lee, y al guardar se descarga un archivo. No se sube nada. El guardado en la nube todavía no está disponible. Consulte [Dónde se guardan sus archivos](common:your-files). Para usar DetailCraft más adelante sin conexión, elija {{ui:Guardar para uso sin conexión}} en la barra de aplicación una vez, estando en línea; consulte [Trabajar sin conexión](common:offline).
:::

:::offline
Está sin conexión. DetailCraft funciona sin conexión solo si antes se guardó para uso sin conexión: el botón {{ui:Guardar para uso sin conexión}} de la barra de aplicación debe mostrar entonces {{ui:Listo sin conexión}}. Consulte [Trabajar sin conexión](common:offline).
:::

**Archivos recientes en la pantalla de inicio** aparecen como mosaicos con una pequeña imagen de cada archivo tal como se veía en su último guardado; los dos botones junto a {{ui:Archivos recientes}} cambian a una lista simple y vuelven. Las imágenes se quedan en este ordenador, nunca se envían a ninguna parte y desaparecen cuando quita un archivo de la lista. {{ui:Añadir una descripción}} bajo un mosaico o fila toma una línea con sus propias palabras (hasta 200 caracteres); se guarda con la entrada de ese archivo solo en este ordenador, no se escribe en el archivo. Los archivos se listan en Chrome, Edge y CadCraft Studio; donde guardar es una descarga, la imagen va al archivo que abrió. Pulse Intro para conservar una descripción, o Esc para dejarla como estaba. La pantalla de inicio muestra los seis archivos más recientes y recuerda para cada aplicación si eligió mosaicos o la lista. Un archivo no guardado desde que llegaron las imágenes muestra un icono simple hasta su siguiente guardado. En la versión de laboratorio, {{ui:Ordenar}}, junto a los dos botones de vista, pone los archivos mostrados en otro orden: {{ui:Último uso}}, {{ui:Nombre (de A a Z)}}, {{ui:Nombre (de Z a A)}} o {{ui:Más antiguos primero}} (los números de los nombres cuentan como números). Solo cambia el orden, nunca qué archivos se muestran; la elección se conserva para esta aplicación en este ordenador, y {{ui:Guardar lista}} mantiene su propio orden (todos los archivos, primero el más reciente). La tarjeta de inicio corta de un teléfono no lo muestra. En la versión de laboratorio, {{ui:Buscar}}, en el mismo encabezado, reduce la lista mientras escribe: un archivo se queda cuando todas las palabras que escribe están en su nombre, su carpeta o su descripción (las mayúsculas y los acentos no importan), y las letras del nombre que coinciden quedan marcadas. Busca en todos los archivos de esta aplicación que conserva la lista de recientes (hasta los veinte), incluidos los que siguen a los que se muestran, en el orden que elige {{ui:Ordenar}}, y una línea dice cuántos coinciden. {{key:Esc}} o el botón × vacían la casilla, que empieza vacía al recargar. No busca dentro de los archivos, ni en el panel Documentos ni en su cuenta. La tarjeta de inicio corta de un teléfono no la muestra. En la versión de laboratorio, {{ui:Guardar lista}}, bajo la lista, guarda recent-files.csv, un archivo de hoja de cálculo con una línea por cada archivo de esta aplicación en la lista de recientes: nombre, carpeta, tamaño en bytes, último cambio, última apertura, último guardado aquí y su descripción. Incluye los archivos que siguen a los que se muestran, hasta los veinte que conserva la aplicación, así que es una lista de archivos recientes y no de todos los archivos de una carpeta. En un navegador el archivo se descarga y la columna de carpeta queda vacía; CadCraft Studio pregunta dónde guardarlo. Un archivo guardado como descarga no tiene tamaño. Un texto que una hoja de cálculo ejecutaría como fórmula se conserva como texto, con un apóstrofo delante. La tarjeta de inicio corta de un teléfono no muestra el botón. Encima, **Abiertos ahora** nombra los archivos abiertos en esta ventana (cuando hay dos o más; un clic lleva a ese), y **Última sesión** devuelve los archivos que estaban abiertos cuando se cerró la aplicación, con **Reabrir todos** y un botón para cada uno; el navegador puede volver a pedir permiso para cada archivo, un archivo que ya no está lo indica, y la lista se ofrece una sola vez. **Vaciar la lista** también la vacía.

## Vea primero el ejemplo

La forma más rápida de ver lo que genera DetailCraft es el marco de ejemplo.

1. Elija {{ui:Ejemplo}} en el grupo {{ui:Archivo}} de la barra de herramientas.
2. La vista muestra un marco de dos vanos: seis pilares con placas de base, cuatro vigas con chapas de testa, una diagonal y siete zapatas con armadura.
3. Haga clic en una viga. El panel {{ui:Propiedades}} de la derecha muestra su marca de pieza, longitud de corte, peso y los agujeros que hicieron las chapas de testa.
4. Abra la pestaña {{ui:Lista de materiales}} en la parte inferior para ver cada marca de pieza con su cantidad y peso.

El recorrido [Explore el marco de ejemplo](topic:sample-model) lo repasa pieza a pieza.

## Su primer modelo

Un modelo nuevo ya tiene las rejillas 1 a 3 por A a B a 6000 mm y dos niveles: Nivel 1 en 0 y Nivel 2 en 4000.

1. Elija {{ui:Nuevo}}. Si el modelo actual tiene cambios, DetailCraft le pregunta si desea guardarlos primero.
2. Elija {{ui:Planta}} encima de la vista. La lista de niveles junto a ella selecciona el Nivel 1.
3. Elija {{ui:Pilar}} en la barra de herramientas, o pulse {{key:C}}.
4. Haga clic en la intersección de rejillas A/1. Aparece un pilar W12x50 desde el Nivel 1 hasta el Nivel 2. La barra de estado indica dónde se colocó.
5. Haga clic en B/1, A/2 y B/2 para colocar otros tres.
6. Seleccione el Nivel 2 en la lista de niveles y elija {{ui:Viga}} o pulse {{key:B}}.
7. Haga clic en A/1 y después en A/2. Aparece una viga W16x26 que une las cabezas de los dos pilares, con su cara superior de acero en el nivel.
8. Pulse {{key:Esc}} para volver a {{ui:Seleccionar}} y haga clic en la viga.
9. Elija {{ui:Chapas de testa}} en el grupo {{ui:Conectar}}. Ambos extremos reciben una chapa de testa atornillada, la viga se recorta para ajustarse y la primera chapa de testa queda seleccionada.
10. Haga clic de nuevo en la viga.
11. Elija {{ui:Plano de taller}} en el grupo {{ui:Salida}}. Se abre una vista previa del plano de taller de la viga. Elija {{ui:Descargar PDF}}.
12. Pulse {{key:Mod+S}} para guardar el modelo. El navegador descarga `Sin título.detailcraft`.

Cambie el nombre del modelo en el campo {{ui:Nombre}}, arriba a la izquierda, antes de guardar, para que el archivo y cada exportación lleven ese nombre.

En la versión de laboratorio, {{ui:Recorrido por la pantalla}} repasa las herramientas, la vista 3D, la lista del modelo, Propiedades, los informes, la búsqueda de comandos y la Ayuda, uno por uno, en la disposición que usted tiene. Ábralo desde {{ui:Ayuda}} o desde la tarjeta de inicio; se omite una parte que su disposición no muestre.

En la versión de laboratorio, el primer inicio ofrece una tarjeta corta: {{ui:Muéstreme}} la abre, y su segundo paso, {{ui:Elija su disposición}}, dibuja hasta cuatro disposiciones de pantalla con la que está en uso seleccionada. Elija una y la aplicación cambia al instante; si sigue sin elegir, conserva la que tiene. El último paso ofrece el {{ui:Recorrido por la pantalla}} para la disposición que eligió. Lo primero que dibuje cierra la tarjeta, y en un teléfono se omite el paso de la disposición.

## Qué hacer a continuación

- [Recorrido por la pantalla](topic:workspace)
- [Configurar rejillas y niveles](topic:grids-and-levels)
- [Moverse por la vista 3D](topic:navigate-3d), con ratón, panel táctil o pantalla táctil
- [Si viene de otro software de detallado](topic:coming-from), si conoce un paquete de detallado importante
- [Usar esta ayuda](common:help)
