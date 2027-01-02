---
title: Abrir, guardar y exportar archivos
summary: El archivo de modelo de DetailCraft, cada exportación que genera, dónde se guardan los archivos y qué cambia según el navegador y la conexión.
keywords: abrir, guardar, exportar, descargar, archivo, json, ifc, nc1, dstv, csv, pdf, zip, formatos, importar
from: ec090bb2
---

DetailCraft tiene un archivo propio, el modelo, y un conjunto de exportaciones. Cada guardado y cada exportación es una descarga. No se sube nada y nada se guarda en un servidor.

## El archivo de modelo

{{ui:Cerrar}} en el grupo {{ui:Archivo}} cierra el modelo abierto, preguntando primero cuando hay cambios sin guardar; un modelo nuevo (ejes 1–3 × A–B, dos niveles) ocupa su lugar.

Un modelo de DetailCraft se guarda como `<name>.detailcraft` (las versiones anteriores guardaban `<name>.detailcraft.json`; esos archivos se abren igual y contienen lo mismo), donde `<name>` es el nombre del modelo en el panel {{ui:Modelo}}. Contiene los {{ui:Ejes}}, los {{ui:Niveles}}, los miembros (con sus agujeros y recortes), las conexiones y su configuración, las zapatas, sus perfiles personalizados, los [campos del cuadro de datos](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own), las clases y tratamientos de ejecución de soldaduras y las soldaduras de punto leídas de un archivo CSV (vea [Lista de soldaduras](topic:weld-list)).

Las piezas, las marcas, los pernos, las soldaduras y las varillas no se guardan: DetailCraft los calcula de nuevo a partir del modelo cada vez que lo abre. Por eso un archivo de modelo es pequeño.

### Guardar

1. Escriba un nombre en el campo {{ui:Nombre}} en la parte superior del panel {{ui:Modelo}}.
2. Elija {{ui:Guardar}} en el grupo {{ui:Archivo}}, o pulse {{key:Mod+S}}.
3. El navegador descarga `<name>.detailcraft`. La barra de estado dice "Guardado … (descargado)", y el punto al inicio del título de la pestaña del navegador desaparece.

Cada guardado es una descarga nueva. El navegador no sobrescribe el archivo que abrió; según su configuración, agrega un número al nombre, como `Frame (1).detailcraft`, o le pregunta dónde guardarlo. Conserve sus propias versiones renombrando las descargas.

:::chromium
Chrome y Edge guardan en su carpeta Descargas, a menos que **Preguntar dónde guardar cada archivo antes de descargarlo** esté activado en la configuración de descargas del navegador. Actívelo si quiere elegir una carpeta y un nombre de archivo cada vez.
:::

:::firefox
Firefox guarda en su carpeta Descargas, o pregunta cada vez si **Preguntar siempre dónde guardar los archivos** está activado en su configuración.
:::

:::safari
Safari guarda en su carpeta Descargas. Para cambiar la carpeta, abra **Safari, Configuración, General, Ubicación de descarga de archivos**.
:::

### Abrir

1. Elija {{ui:Abrir}} en el grupo {{ui:Archivo}}, o pulse {{key:Mod+O}}.
2. Seleccione un archivo `.detailcraft` (o un `.detailcraft` anterior).

O arrastre el archivo desde {{pick:mac=Finder|windows=Explorador de archivos|linux=su administrador de archivos}} y suéltelo en la vista. La vista dice "Suelte un modelo de DetailCraft para abrirlo" mientras arrastra.

Si el modelo abierto tiene cambios sin guardar, DetailCraft pregunta primero: {{ui:Cancelar}}, {{ui:Descartar cambios}} o {{ui:Guardar primero}}.

DetailCraft revisa cada campo de un archivo antes de usarlo. Lo que no puede usar se omite, y la barra de estado indica qué fue, por ejemplo "2 miembros no eran válidos y se omitieron." Un modelo guardado con una versión más reciente de DetailCraft se rechaza con un mensaje, en lugar de abrirse a medias.

### Qué abre

Sus propios archivos de modelo (`.detailcraft`, o un `.json` anterior, de hasta 400 MB) y archivos IFC (`.ifc`, IFC2X3, IFC4 o IFC4X3, de hasta 200 MB). Un archivo IFC, abierto o importado con {{ui:Importar IFC}}, se convierte en un modelo nuevo con sus vigas, columnas, miembros, placas, ejes y niveles, con los agujeros y recortes practicados en ellos y sus pernos como pernos sueltos; un informe enumera lo que se omitió. Vea [Exportación IFC](topic:ifc-export#import). Un dibujo DXF, DWG o PDF se pone debajo del modelo abierto ([Poner un dibujo debajo del modelo](topic:backgrounds)). El acero de archivos SDNF (`.sdn`, `.sdnf`) y CIS/2 (`.stp`, `.step`, `.p21`) entra en el modelo abierto después de que usted lo revise ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)), y los archivos de incidencias (`.bcf`, `.bcfzip`) se abren en la pestaña {{ui:Coordinación}} ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)). No abre el archivo de modelo propio de otro programa de detallado; al intentarlo dice qué archivos abre.

## Trabajo perdido, archivos recientes, la aplicación de escritorio {#lost-work-recent-files-the-desktop-app}

- Mientras el modelo tenga cambios que no ha guardado, DetailCraft conserva una copia en este navegador. Si la pestaña o el navegador se detienen antes de que guarde, la próxima vez que abra DetailCraft preguntará **¿Recuperar su trabajo?**: recupere la copia o descártela. Vea [Recuperar su trabajo](common:recover).
- Los modelos que abrió recientemente aparecen en la pantalla de inicio cuando el navegador permite que DetailCraft los abra de nuevo; haga clic en uno para reabrirlo.
- En la aplicación de escritorio, {{ui:Guardar}} escribe el modelo de vuelta en el archivo que abrió (en el navegador descarga una copia), y al hacer doble clic en un modelo de DetailCraft o en un archivo IFC se abre en DetailCraft.
- DetailCraft abre hasta 20 000 miembros, 40 000 conexiones, 5000 zapatas y 200 000 pernos sueltos. Con un archivo más grande dice primero cuánto quedaría fuera y de qué, y pregunta: {{ui:Cancelar}} deja el modelo abierto como está, {{ui:Abrir sin eso}} abre lo demás, y entonces {{ui:Guardar}} crea un archivo nuevo, para que el original quede completo. Un modelo que crece más que eso se avisa en {{ui:Problemas}} y al guardarlo: divídalo en dos.
- Un modelo con más de 20 000 conexiones, o que guarda una versión con nombre que las tiene, se guarda en una versión de archivo más reciente. Las versiones anteriores de DetailCraft abrían 20 000 como máximo y dejarían fuera las demás, así que dicen que no lo pueden leer, y {{ui:Guardar para 0.10}} no hace copia de un modelo que ahora tiene más.
- Un modelo con [grupos](topic:select-and-change#groups) también se guarda en una versión de archivo más reciente, y las versiones anteriores de DetailCraft dicen que no lo pueden leer. {{ui:Guardar para 0.10}} conserva las piezas y deja fuera los grupos.
- Lo mismo pasa con un modelo que tiene [muros genéricos](topic:reinforced-concrete#generic-walls): {{ui:Guardar para 0.10}} los deja fuera y lo dice. Un modelo sin ellos se guarda como antes.
- Y con un modelo que tiene [muros de block o tabique](topic:block-walls), que {{ui:Guardar para 0.10}} también deja fuera, con sus castillos, sus dalas y la norma de mampostería.

## Exportaciones

Todas las exportaciones usan el nombre del modelo. Elíjalas en el grupo {{ui:Salida}}; algunas están en su menú {{ui:Más}}.

| Botón | Archivo | Qué contiene |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC 4.3 o IFC4, a su elección: niveles, ejes, cada pieza de acero como extrusión de perfil con sus agujeros y recortes, ensamblajes, pernos y varillas de anclaje, zapatas y cada varilla. Vea [Exportar IFC](topic:ifc-export). |
| {{ui:Archivos NC}} | `<name> NC.zip` | Un archivo DSTV `.nc1` por cada marca de pieza; {{ui:Revisar archivos NC…}} muestra cada uno y guarda las opciones de cada máquina. Vea [Enviar archivos NC al taller](topic:nc-export). |
| {{ui:Acero para otros programas…}} | `<name>.stp`, `<name>.sdn` | Sólidos (STEP), o el acero como SDNF o CIS/2, del modelo, una fase o la selección. Consulte [Enviar acero a otros programas](topic:exchange-steel). |
| {{ui:Escribir BCF…}} | `<name>.bcfzip`, `<name>.bcf` | Las incidencias de la pestaña {{ui:Coordinación}} con sus vistas, respuestas e imágenes. Consulte [Intercambiar incidencias con otras especialidades](topic:coordination-issues). |
| {{ui:Materiales}} | `<name> BOM.csv` | Tres tablas en un solo archivo: piezas, ensamblajes, y pernos y varillas de anclaje. Vea [Marcas y lista de materiales](topic:marks-and-bom). |
| {{ui:Todas las listas en un libro de Excel}} | `<name> listas.xlsx` | Cada lista en su hoja, con los números como números: piezas, ensambles, pernos, pesos por fase, soldaduras, lista de corte y placas. Vea [Marcas y lista de materiales](topic:marks-and-bom#download-it). |
| {{ui:Reportes propios…}} | `<name> <formato>.pdf`, `.xlsx`, `.csv` | Una lista con sus propias columnas, filtros, grupos, totales y hoja. El formato mismo se da a otros como `<formato>.report.json`. Vea [Listas con su propio formato](topic:own-reports). |
| {{ui:Doblado}} | `<name> bending schedule.csv` | Cada marca de varilla de las zapatas. Vea [Zapatas y varillas](topic:footings-and-rebar). |
| {{ui:Plano de taller}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` contiene una hoja por cada marca de pieza; {{ui:Descargar PDF}} descarga la hoja que se muestra (A3, salvo que elija otro tamaño). Vea [Hacer planos de taller](topic:shop-drawings). |
| {{ui:Planos}} | `<name> drawings.pdf`, `<name> <sheet>.pdf`; `<name> <sheet>.dwg` o `.dxf`, varios en `<name> drawings DWG.zip` (o `DXF.zip`) | Las plantas, elevaciones y planos de ensamblaje en el tamaño de hoja que eligió; DWG y DXF a tamaño completo, 1 unidad = 1 mm en el papel. Vea [Planos de disposición general y de ensamblaje](topic:drawings). |
| {{ui:DWG o DXF para otra oficina…}} | `<name> planos.dwg` o `.dxf`, `<name> <sheet>.dwg`; `<name> fondo.dwg` | El modelo a tamaño real con las hojas como presentaciones, o las plantas y elevaciones en su lugar, en capas con los nombres que usted elija. Vea [DWG o DXF para otra oficina](topic:drawings#download-for-an-office). |
| {{ui:USD}} | `<name>.usda`, `.usdc` o `.usdz` | Las piezas de acero como objetos 3D. Vea [Exportar el modelo de acero como USD](topic:usd). |
| {{ui:Reporte de peso por fase}} | `<name> reporte de peso.csv` o `.pdf` | Pesos por fase; el botón abre la pestaña desde la que se descarga. Vea [Reporte de materiales y peso por fase](topic:weight-report). |
| {{ui:Archivo KISS para software de fabricación}} | `<name>.kss` | La lista de materiales para un programa de fabricación. Vea [Exportar un archivo KISS](topic:kiss-export). |
| {{ui:Dibujo de carga y lista (PDF)}}, {{ui:Listas (Excel)}}, {{ui:Guardar en Excel}}, {{ui:Etiquetas (PDF)}} | `<name> …pdf`, `.xlsx`, `.csv` | Lo que hace la pestaña {{ui:Producción}}: dibujos de carga y listas de embarque; listas, archivos CNC y planos de un lote; la tabla de estado y las etiquetas. Vea [Seguir la producción](topic:production) y [Cargar camiones](topic:truck-loads). |
| {{ui:Archivos de corte (DXF)}} | `<name> DXF.zip` | Un DXF por marca de placa a tamaño real, con su contorno y sus agujeros. |

### Notas sobre los archivos CSV

- Comienzan con una marca de orden de bytes para que los programas de hojas de cálculo lean bien los caracteres acentuados.
- Una celda que empieza con `=`, `+`, `-` o `@` (y no es un número simple) recibe un apóstrofo al inicio, para que la hoja de cálculo nunca la ejecute como fórmula.
- Las longitudes están en milímetros y los pesos en kilogramos. Si elige pies y pulgadas para los planos, la lista de materiales, la lista de corte y la lista de placas los siguen, con los pesos en libras ([Planos de disposición general y de ensamble](topic:drawings)).

### Notas sobre el PDF

El texto del PDF usa la fuente estándar Helvetica. Los caracteres que no tiene (fuera del conjunto de Europa occidental) se imprimen como "?", y la barra de estado indica cuántos son.

## Unidades

DetailCraft trabaja en milímetros en todo: ejes, niveles, coordenadas, perfiles, agujeros y cada exportación. Los nombres de perfil conservan su forma publicada (W12x50 es una designación de EE. UU. aunque sus dimensiones se muestren en mm). También puede escribir una longitud en pies y pulgadas, y se convierte a milímetros ([Seleccionar con ventana, desplazar, girar, simetría y cambiar varios](topic:select-and-change)).

## En línea y sin conexión

Abrir, guardar y exportar ocurren todos en su navegador, así que funcionan igual con o sin conexión una vez que DetailCraft se ha cargado.

Para usar DetailCraft sin conexión más adelante, elija {{ui:Guardar para usar sin conexión}} en la barra de la aplicación mientras esté en línea. El botón cuenta ("Guardando 3 de 20") y luego muestra {{ui:Lista sin conexión}}. La copia guardada incluye la biblioteca de gráficos 3D (unos 2.6 MB) y esta ayuda, así que, una vez guardada, la vista 3D, cada exportación y la ayuda funcionan sin conexión. Detalles, y qué todavía necesita conexión: [Trabajar sin conexión](common:offline).

:::offline
Está sin conexión. Si la barra de la aplicación muestra {{ui:Lista sin conexión}}, abrir, guardar y exportar funcionan como siempre. Si no lo muestra, mantenga esta pestaña abierta, no la recargue hasta que vuelva a estar en línea, y guarde su modelo ahora.
:::

El guardado en la nube todavía no está disponible. Respalde sus archivos `.detailcraft` como respalda cualquier otro archivo de trabajo. Más en [Dónde están sus archivos](common:your-files).

## Trabajo sin guardar

Hasta que guarde, sus cambios están solo en la pestaña abierta y en la copia que este navegador conserva para recuperarlos ([Trabajo perdido, archivos recientes y la aplicación de escritorio](topic:files#lost-work-recent-files-the-desktop-app)). Si cierra o recarga la pestaña con cambios sin guardar, el navegador pregunta si desea salir de la página; su texto es el del propio navegador. Guarde con {{key:Mod+S}} con frecuencia.
