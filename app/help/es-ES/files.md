---
title: Abrir, guardar y exportar archivos
summary: El archivo de modelo de DetailCraft, cada exportación que genera, dónde se guardan los archivos y qué cambia según el navegador y la conexión.
keywords: abrir, guardar, exportar, descargar, archivo, json, ifc, nc1, dstv, csv, pdf, zip, formatos, importar
from: ec090bb2
---

DetailCraft tiene un archivo propio, el modelo, y un conjunto de exportaciones. Cada guardado y cada exportación es una descarga. No se sube nada y no se guarda nada en un servidor.

## El archivo de modelo

{{ui:Cerrar}} en el grupo {{ui:Archivo}} cierra el modelo abierto, preguntando primero cuando hay cambios sin guardar; un modelo nuevo (rejillas 1–3 × A–B, dos niveles) ocupa su lugar.

Un modelo de DetailCraft se guarda como `<nombre>.detailcraft` (las versiones anteriores guardaban `<nombre>.detailcraft.json`; esos archivos se abren igual y contienen lo mismo), donde `<nombre>` es el nombre del modelo en el panel {{ui:Modelo}}. Contiene las rejillas, los niveles, las barras (con sus agujeros y recortes), las conexiones y sus ajustes, las zapatas, sus perfiles a medida, los [campos del cajetín](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own), las clases y tratamientos de ejecución de soldaduras y las soldaduras puntuales leídas de un archivo CSV (véase [Lista de soldaduras](topic:weld-list)).

Las piezas, las marcas, los tornillos, las soldaduras y las barras de armadura no se guardan: DetailCraft los vuelve a calcular a partir del modelo cada vez que se abre. Por eso un archivo de modelo es pequeño.

### Guardar

1. Escriba un nombre en el campo {{ui:Nombre}} de la parte superior del panel {{ui:Modelo}}.
2. Elija {{ui:Guardar}} en el grupo {{ui:Archivo}}, o pulse {{key:Mod+S}}.
3. El navegador descarga `<nombre>.detailcraft`. La barra de estado muestra «Guardado … (descargado)», y el punto al inicio del título de la pestaña del navegador desaparece.

Cada guardado es una descarga nueva. El navegador no sobrescribe el archivo que abrió; según sus ajustes, añade un número al nombre, como `Marco (1).detailcraft`, o le pregunta dónde guardarlo. Para conservar sus versiones, cambie el nombre de las descargas.

:::chromium
Chrome y Edge guardan en su carpeta de Descargas, a menos que **Preguntar dónde guardar cada archivo antes de descargarlo** esté activado en los ajustes de descargas del navegador. Actívelo si quiere elegir carpeta y nombre de archivo cada vez.
:::

:::firefox
Firefox guarda en su carpeta de Descargas, o le pregunta cada vez si la opción **Preguntar siempre dónde guardar los archivos** está activada en sus ajustes.
:::

:::safari
Safari guarda en su carpeta de Descargas. Para cambiar la carpeta, abra **Safari, Ajustes, General, Ubicación de descarga de archivos**.
:::

### Abrir

1. Elija {{ui:Abrir}} en el grupo {{ui:Archivo}}, o pulse {{key:Mod+O}}.
2. Seleccione un archivo `.detailcraft` (o un `.detailcraft.json` más antiguo).

También puede arrastrar el archivo desde {{pick:mac=Finder|windows=Explorador de archivos|linux=su gestor de archivos}} y soltarlo en la vista. La vista muestra «Suelte un modelo de DetailCraft para abrirlo» mientras arrastra.

Si el modelo abierto tiene cambios sin guardar, DetailCraft le pregunta primero: {{ui:Cancelar}}, {{ui:Descartar cambios}} o {{ui:Guardar primero}}.

DetailCraft comprueba cada campo de un archivo antes de usarlo. Lo que no puede usar se omite y la barra de estado indica qué ocurre, por ejemplo «2 barras no eran válidas y se omitieron». Un modelo guardado por un DetailCraft más reciente se rechaza con un mensaje, en lugar de abrirse a medias.

### Qué abre

Sus propios archivos de modelo (`.detailcraft`, o un `.json` más antiguo, hasta 400 MB) y archivos IFC (`.ifc`, IFC2X3, IFC4 o IFC4X3, hasta 200 MB). Un archivo IFC, abierto o importado con {{ui:Importar IFC}}, se convierte en un modelo nuevo con sus vigas, pilares, barras, placas, rejillas y niveles, con los agujeros y recortes practicados y sus tornillos como tornillos sueltos; un informe indica lo que se omitió. Consulte [Exportación IFC](topic:ifc-export#import). Un dibujo DXF, DWG o PDF se pone debajo del modelo abierto ([Poner un dibujo debajo del modelo](topic:backgrounds)). El acero de archivos SDNF (`.sdn`, `.sdnf`) y CIS/2 (`.stp`, `.step`, `.p21`) entra en el modelo abierto después de que usted lo revise ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)), y los archivos de incidencias (`.bcf`, `.bcfzip`) se abren en la pestaña {{ui:Coordinación}} ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)). No abre el archivo de modelo propio de otro programa de detallado; al intentarlo dice qué archivos abre.

## Trabajo perdido, archivos recientes, la aplicación de escritorio {#lost-work-recent-files-the-desktop-app}

- Mientras el modelo tenga cambios sin guardar, DetailCraft guarda una copia en este navegador. Si la pestaña o el navegador se cierran antes de guardar, la próxima vez que abra DetailCraft le preguntará **¿Recuperar su trabajo?**: recupere la copia o descártela. Consulte [Recuperar su trabajo](common:recover).
- Los modelos que abrió recientemente aparecen en la pantalla de inicio cuando el navegador permite volver a abrirlos; haga clic en uno para reabrirlo.
- En la aplicación de escritorio, {{ui:Guardar}} escribe el modelo en el archivo que abrió (en el navegador descarga una copia), y al hacer doble clic en un modelo de DetailCraft o en un archivo IFC se abre en DetailCraft.
- DetailCraft abre hasta 20 000 elementos, 40 000 uniones, 5000 zapatas y 200 000 tornillos sueltos. Con un archivo más grande dice primero cuánto quedaría fuera y de qué, y pregunta: {{ui:Cancelar}} deja el modelo abierto como está, {{ui:Abrir sin eso}} abre lo demás, y entonces {{ui:Guardar}} crea un archivo nuevo, para que el original quede completo. Un modelo que crece más que eso se avisa en {{ui:Problemas}} y al guardarlo: divídalo en dos.
- Un modelo con más de 20 000 uniones, o que guarda una versión con nombre que las tiene, se guarda en una versión de archivo más reciente. Las versiones anteriores de DetailCraft abrían 20 000 como máximo y dejarían fuera las demás, así que dicen que no lo pueden leer, y {{ui:Guardar para 0.10}} no hace copia de un modelo que ahora tiene más.
- Un modelo con [grupos](topic:select-and-change#groups) también se guarda en una versión de archivo más reciente, y las versiones anteriores de DetailCraft dicen que no lo pueden leer. {{ui:Guardar para 0.10}} conserva las piezas y deja fuera los grupos.
- Lo mismo ocurre con un modelo que tiene [muros genéricos](topic:reinforced-concrete#generic-walls): {{ui:Guardar para 0.10}} los deja fuera y lo dice. Un modelo sin ellos se guarda como antes.
- Y con un modelo que tiene [muros de bloque o ladrillo](topic:block-walls), que {{ui:Guardar para 0.10}} también deja fuera, con sus pilares de atado, sus zunchos y la norma de mampostería.

## Exportaciones

Todas las exportaciones usan el nombre del modelo. Elíjalas en el grupo {{ui:Salida}}; algunas están en su menú {{ui:Más}}.

| Botón | Archivo | Contenido |
|---|---|---|
| {{ui:IFC}} | `<nombre>.ifc` | IFC 4.3 o IFC4, a su elección: niveles, rejillas, cada pieza de acero como extrusión de perfil con sus agujeros y recortes, conjuntos, tornillos y barras de anclaje, zapatas y todas las barras de armadura. Consulte [Exportar IFC](topic:ifc-export). |
| {{ui:Archivos NC}} | `<nombre> NC.zip` | Un archivo DSTV `.nc1` por cada marca de pieza; {{ui:Revisar archivos NC…}} muestra cada uno y guarda las opciones de cada máquina. Consulte [Enviar archivos NC al taller](topic:nc-export). |
| {{ui:Acero para otros programas…}} | `<nombre>.stp`, `<nombre>.sdn` | Sólidos (STEP), o el acero como SDNF o CIS/2, del modelo, una fase o la selección. Consulte [Enviar acero a otros programas](topic:exchange-steel). |
| {{ui:Escribir BCF…}} | `<nombre>.bcfzip`, `<nombre>.bcf` | Las incidencias de la pestaña {{ui:Coordinación}} con sus vistas, respuestas e imágenes. Consulte [Intercambiar incidencias con otras especialidades](topic:coordination-issues). |
| {{ui:Lista}} | `<nombre> BOM.csv` | Tres tablas en un solo archivo: piezas, conjuntos, y tornillos y barras de anclaje. Consulte [Marcas y lista de materiales](topic:marks-and-bom). |
| {{ui:Todas las listas en un libro de Excel}} | `<nombre> listas.xlsx` | Cada lista en su hoja, con los números como números: piezas, conjuntos, tornillos, pesos por fase, soldaduras, lista de corte y chapas. Consulte [Marcas y lista de materiales](topic:marks-and-bom#download-it). |
| {{ui:Informes propios…}} | `<name> <formato>.pdf`, `.xlsx`, `.csv` | Una lista con sus propias columnas, filtros, grupos, totales y hoja. El formato mismo se da a otros como `<formato>.report.json`. Vea [Listas con su propio formato](topic:own-reports). |
| {{ui:Doblado}} | `<nombre> bending schedule.csv` | Cada marca de barra de las zapatas. Consulte [Zapatas y armadura](topic:footings-and-rebar). |
| {{ui:Plano de taller}} | `<nombre> <marca>.pdf` | `<nombre> Shop drawings.pdf` contiene una hoja por cada marca de pieza; {{ui:Descargar PDF}} entrega la que se muestra (A3 salvo que elija otro tamaño). Consulte [Crear planos de taller](topic:shop-drawings). |
| {{ui:Planos}} | `<nombre> drawings.pdf`, `<nombre> <hoja>.pdf`; `<nombre> <hoja>.dwg` o `.dxf`, varios en `<nombre> drawings DWG.zip` (o `DXF.zip`) | Las plantas, alzados y planos de conjunto en el tamaño de hoja que elija; DWG y DXF a tamaño real, 1 unidad = 1 mm en el papel. Consulte [Planos de disposición general y de conjunto](topic:drawings). |
| {{ui:DWG o DXF para otra oficina…}} | `<nombre> planos.dwg` o `.dxf`, `<nombre> <hoja>.dwg`; `<nombre> fondo.dwg` | El modelo a tamaño real con las hojas como presentaciones, o las plantas y alzados en su lugar, en capas con los nombres que usted elija. Vea [DWG o DXF para otra oficina](topic:drawings#download-for-an-office). |
| {{ui:DWG o DXF para otra oficina…}} | `<nombre> planos.dwg` o `.dxf`, `<nombre> <hoja>.dwg`; `<nombre> fondo.dwg` | El modelo a tamaño real con las hojas como presentaciones, o las plantas y alzados en su lugar, en capas con los nombres que usted elija. Vea [DWG o DXF para otra oficina](topic:drawings#download-for-an-office). |
| {{ui:USD}} | `<nombre>.usda`, `.usdc` o `.usdz` | Las piezas de acero como objetos 3D. Consulte [Exportar el modelo de acero como USD](topic:usd). |
| {{ui:Informe de pesos por fase}} | `<nombre> informe de pesos.csv` o `.pdf` | Pesos por fase; el botón abre la pestaña desde la que se descarga. Consulte [Informe de material y peso por fase](topic:weight-report). |
| {{ui:Archivo KISS para software de fabricación}} | `<nombre>.kss` | La lista de materiales para un programa de fabricación. Consulte [Exportar un archivo KISS](topic:kiss-export). |
| {{ui:Dibujo de carga y lista (PDF)}}, {{ui:Listas (Excel)}}, {{ui:Guardar en Excel}}, {{ui:Etiquetas (PDF)}} | `<nombre> …pdf`, `.xlsx`, `.csv` | Lo que hace la pestaña {{ui:Producción}}: dibujos de carga y listas de embarque; listas, archivos CNC y planos de un lote; la tabla de estado y las etiquetas. Consulte [Seguir la producción](topic:production) y [Cargar camiones](topic:truck-loads). |
| {{ui:Archivos de corte (DXF)}} | `<nombre> DXF.zip` | Un DXF por marca de chapa a tamaño real, con su contorno y sus agujeros. |

### Notas sobre los archivos CSV

- Empiezan con una marca de orden de bytes para que las hojas de cálculo lean correctamente los caracteres acentuados.
- Una celda que empieza por `=`, `+`, `-` o `@` (y que no es un número simple) recibe un apóstrofo al principio, para que la hoja de cálculo nunca la ejecute como fórmula.
- Las longitudes están en milímetros y los pesos en kilogramos. Si elige pies y pulgadas para los planos, la lista de materiales, la lista de corte y la lista de placas los siguen, con los pesos en libras ([Planos de disposición general y de conjunto](topic:drawings)).

### Notas sobre el PDF

El texto del PDF usa la fuente estándar Helvetica. Los caracteres que no tiene (fuera del conjunto de Europa occidental) se imprimen como «?», y la barra de estado indica cuántos son.

## Unidades

DetailCraft trabaja en milímetros en todo: rejillas, niveles, coordenadas, perfiles, agujeros y todas las exportaciones. Los nombres de perfil conservan su forma publicada (W12x50 es una designación de EE. UU. aunque sus dimensiones se muestren en mm). También puede escribir una longitud en pies y pulgadas, y se convierte a milímetros ([Seleccionar con ventana, mover, girar, reflejar y cambiar varios](topic:select-and-change)).

## En línea y sin conexión

Abrir, guardar y exportar se hacen todos en su navegador, así que funcionan igual con o sin conexión una vez que DetailCraft se ha cargado.

Para usar DetailCraft más adelante sin conexión, elija {{ui:Guardar para uso sin conexión}} en la barra de aplicación mientras esté en línea. El botón va contando («Guardando 3 de 20») y después muestra {{ui:Listo sin conexión}}. La copia guardada incluye la biblioteca de gráficos 3D (unos 2,6 MB) y esta ayuda, así que una vez guardada funcionan sin conexión la vista 3D, todas las exportaciones y la ayuda. Detalles, y lo que todavía necesita conexión: [Trabajar sin conexión](common:offline).

:::offline
Está sin conexión. Si la barra de aplicación muestra {{ui:Listo sin conexión}}, abrir, guardar y exportar funcionan como de costumbre. Si no lo muestra, mantenga esta pestaña abierta, no la recargue hasta que vuelva a tener conexión y guarde su modelo ahora.
:::

El guardado en la nube todavía no está disponible. Haga copias de seguridad de sus archivos `.detailcraft` como haría con cualquier otro archivo de trabajo. Más información en [Dónde se guardan sus archivos](common:your-files).

## Trabajo sin guardar

Hasta que guarde, sus cambios están solo en la pestaña abierta y en la copia que este navegador conserva para recuperarlos ([Trabajo perdido, archivos recientes y la aplicación de escritorio](topic:files#lost-work-recent-files-the-desktop-app)). Si cierra o recarga la pestaña con cambios sin guardar, el navegador pregunta si desea abandonar la página; el texto es el del propio navegador. Guarde con {{key:Mod+S}} con frecuencia.
