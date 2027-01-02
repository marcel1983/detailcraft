---
title: Exportar IFC para coordinación
summary: Escriba un archivo IFC 4.3 o IFC4 de todo el modelo, con acero, pernos, zapatas y varillas, para compartirlo con arquitectos, ingenieros y otro software.
keywords: ida y vuelta ifc, ida y vuelta, conservado, omitido, viga armada, tamaño de soldadura, ifc, ifc4, ifc 4.3, ifc4x3, versión de ifc, ifc2x3, bim, exportar, importar, importar ifc, agujeros, pernos, pernos sueltos, aberturas, sujetadores, coordinación, intercambio de modelos, step, openbim, interferencias, visor
from: fb9ff57a
---

La exportación a IFC escribe todo el modelo como un solo archivo IFC, IFC 4.3 o IFC4, que pueden abrir el software BIM y los visores IFC.

## Exportar

1. Elija {{ui:IFC}} en el grupo {{ui:Salida}}.
2. Elija la {{ui:Versión de IFC}}: {{ui:IFC 4.3 (ADD2)}} o {{ui:IFC4 (ADD2 TC1)}}. La última que eligió queda resaltada.
3. El navegador descarga `<name>.ifc`. En IFC4 la barra de estado indica lo que se incluyó, por ejemplo «IFC4 exportado: 25 piezas, 88 sujetadores, 7 zapatas, 132 varillas».

IFC 4.3 se escribe primero como IFC4 y después se cambia a 4.3 verificando cada valor contra el esquema 4.3. Nada se omite sin una nota: cuando el cambio tiene algo que decir, la barra de estado indica cuántas notas hay y las primeras.

Si el modelo no tiene piezas, zapatas ni varillas, la barra de estado dice «Todavía no hay nada que exportar».

## Qué contiene el archivo {#what-is-in-the-file}

| En DetailCraft | En el archivo IFC |
|---|---|
| Cada nivel | Un nivel de edificio (IfcBuildingStorey), bajo un proyecto, un predio y un edificio |
| Rejillas | Un IfcGrid con sus ejes y etiquetas por cada rejilla, recta, oblicua o radial |
| Columnas, vigas, contraventeos | IfcColumn, IfcBeam, IfcMember (contraviento), cada uno como extrusión de una forma de perfil estándar con sus dimensiones reales |
| Placas, placas de extremo, placas base | IfcPlate |
| Agujeros y recortes | Aberturas (IfcOpeningElement) cortadas de la pieza |
| Un miembro y sus placas soldadas | Un ensamble (IfcElementAssembly) etiquetado con su marca de ensamble |
| Pernos y varillas de anclaje | IfcMechanicalFastener con diámetro y longitud |
| [Pernos de cortante](topic:place-members#put-shear-studs-on-a-beam) | IfcMechanicalFastener de tipo STUDSHEARCONNECTOR, uno por perno; los que se sueldan en taller van en el ensamble de su viga |
| Zapatas | IfcFooting (zapata aislada), con la descripción del concreto como material |
| Cada varilla | IfcReinforcingBar con su marca, diámetro, área y longitud, barrida sobre su eje real, con curvas verdaderas en los dobleces |
| [Muros genéricos](topic:reinforced-concrete#generic-walls) | IfcWall con sus aberturas y su tipo, marcado como no portante, sin material ni cantidades |
| [Muros de block y tabique](topic:block-walls) | IfcWall con sus aberturas, la medida de su pieza como material y su área neta; las piezas no están en el archivo. De un muro confinado también sus castillos, sus dalas y las varillas de ambos |
| [Láminas de techos y muros](topic:sheeting), remates | IfcCovering, uno por lámina y por tramo de remate |
| Canalones y bajadas | IfcPipeSegment, uno por parte de canalón y por tramo de bajada |
| [Losacero](topic:deck) | IfcPlate, uno por lámina |
| [Fronteras de colado](topic:deck#pour-stops) | IfcPlate, uno por tramo a lo largo de un borde, con el ObjectType POUR STOP. Un borde de placa doblada va en el archivo con el acero |

La etiqueta de cada pieza es su marca de pieza. Cada elemento también lleva un conjunto de propiedades «DetailCraft» con sus marcas, perfil y peso. Cada elemento se ubica en el nivel más alto que esté a la altura de su punto más bajo o por debajo de él. Los materiales se agrupan por grado. Un miembro curvo (rolado) se escribe como está rolado: cada curva es su sección girada alrededor de un eje (IfcRevolvedAreaSolid) y cada tramo recto una extrusión, uno tras otro. Una hélice, y un extremo que ya no es plano después de rolar, es una malla a no más de 0.5 mm de la forma verdadera. Su conjunto lleva también el radio, la cuerda, la flecha y la longitud desarrollada, y en una hélice su radio en planta, giro, altura y torsión. La contraflecha de una viga es una propiedad, Camber: la viga misma se escribe recta.

## Láminas y losacero {#sheets-and-steel-deck}

Cada lámina, remate, canalón, bajada y frontera de colado lleva sus marcas, su superficie, su forma y espesor, y su peso. Los tornillos no van en el archivo.

- **Una losa sobre losacero va maciza en el archivo**, sin las crestas. No tome de ahí volúmenes de concreto. La barra de estado lo dice después de exportar, y la losa lo dice en el archivo. El volumen sin las crestas está en las listas de concreto de DetailCraft.
- Al importar otra vez el archivo, cada superficie se rehace desde el registro que DetailCraft escribió en él, con sus aberturas y remates. Entra **por puntos**: ya no sigue a la forma del edificio ni al acero donde se colocó. Una losacero sigue bajo su losa, y sus fronteras de colado se calculan de nuevo con la losa y las vigas del archivo; sin la losa no regresan, y el informe dice cuántas. Si la viga de un borde no está en el archivo, como en uno de una sola fase o de algunas piezas, sus fronteras quedan sin vuelo, o con uno medido a otra viga: el informe dice en cuántos bordes no quedaron como en el archivo. Las placas de un borde de placa doblada no regresan: la losacero lo avisa, y {{ui:Hacer las placas}} las hace otra vez. Si otro programa cambió las láminas, esos cambios no se leen. En un archivo de una sola fase, una cumbrera o limahoya cuya otra superficie no está en el archivo no recupera su remate ni su canalón; el informe dice cuántos. Una bajada sin muro detrás, como en una limahoya, se mide después desde el pie de su columna; su altura sobre el pie se cambia para que termine donde terminaba.
- Las láminas no van en una exportación por nivel.
- La malla electrosoldada no va en el archivo.

## Identificadores estables para reexportar

El identificador IFC de cada elemento (GlobalId) se calcula a partir de un número que el modelo guarda en su archivo y del identificador propio del elemento en el modelo. Si exporta dos veces el mismo modelo, los identificadores coinciden, de modo que el software que compara versiones puede detectar qué cambió.

:::warning
En un modelo guardado antes de que existiera ese número, los identificadores se calculan a partir del nombre: cambiar el nombre los cambia todos, así que consérvelo entre emisiones de un proyecto.
:::

## Verifíquelo

Los archivos IFC de DetailCraft se vuelven a leer con un lector IFC independiente en su suite de pruebas. Los programas difieren en cómo leen IFC, así que abra el archivo en el software que usa su equipo antes de confiar en él. La aplicación BimCraft de CadCraft también abre archivos IFC.

## Todavía no disponible

- Traer conexiones y zapatas desde un archivo IFC (vea Qué conserva y qué omite una ida y vuelta IFC, más abajo). {{ui:Importar IFC}} trae vigas, columnas, miembros, placas, rejillas, niveles, agujeros, recortes y pernos, y enumera lo que dejó fuera.
- Datos analíticos o de análisis estructural.
- Cualquier vista distinta de la vista de referencia IFC4.

## Importar

{{ui:Importar IFC}} en el grupo {{ui:Archivo}} (o arrastrando un archivo `.ifc` a la vista) crea un modelo nuevo a partir de un archivo IFC2X3, IFC4 o IFC4X3:

- **Vigas, columnas, miembros (contraventeos) y placas** cuyo cuerpo sea un solo perfil extruido que DetailCraft conoce, emparejado con el catálogo o conservado como perfil personalizado; **rejillas** y **niveles** tomados de la rejilla y de los niveles del archivo.
- **Agujeros:** cada abertura circular (IfcOpeningElement que vacía una pieza importada) perpendicular a una de las caras de la pieza: alma o patines de un perfil I, un canal, una te o una Z, paredes de un tubo, una placa o las alas de un ángulo. Las aberturas ranuradas con semicírculos en los extremos se importan como agujeros ranurados. Un agujero que atraviesa las dos paredes laterales de un tubo se importa como uno solo; el que atraviesa la cara superior y la inferior, o los dos patines, como un agujero en cada una. Una abertura sin profundidad no corta nada y aparece en el informe.
- **Placas de cualquier contorno:** bordes rectos, arcos, círculos y vacíos, en cualquier ubicación; vea [Placas de cualquier forma](topic:shaped-plates).
- **Ensambles:** las partes de un IfcElementAssembly se mantienen juntas, encabezadas por la más pesada.
- **Recortes:** una abertura rectangular que ocupa todo el ancho de un perfil I o de un canal desde un extremo, hacia abajo desde arriba o hacia arriba desde abajo.
- **Ranuras en tubos:** una abertura rectangular que atraviesa una o las dos paredes de un tubo rectangular o redondo, en su extremo o a lo largo, y una ranura con el fondo en medio círculo, tal como las escribe DetailCraft.
- **Miembros rolados:** un cuerpo de una sola sección girada alrededor de un eje, solo o seguido de tramos rectos, de cualquier programa, entra como un miembro rolado en esos tramos, con sus agujeros, despatines a escuadra y cortes de extremo. Una hélice solo entra desde los archivos del propio DetailCraft; las de otros quedan en el informe.
- **Pernos:** cada IfcMechanicalFastener o IfcFastener, con su diámetro, longitud, grado y tipo (perno o varilla de anclaje), como **perno suelto**. Un sujetador que contiene varios vástagos se importa como otros tantos pernos. Los pernos sueltos se muestran en la vista, en la lista de materiales y en la exportación IFC, y permanecen en su lugar cuando mueve los miembros. Con nada seleccionado, el panel {{ui:Propiedades}} los cuenta y tiene {{ui:Quitar pernos sueltos}} para usarlo cuando agregue conexiones en su lugar.

El informe enumera por clase todo lo demás, con el motivo por el que se dejó fuera: muros y losas de otros programas, zapatas, agujeros rectangulares, aberturas giradas respecto a la pieza, placas dobladas y conexiones (un archivo IFC lleva sus placas y pernos, no la regla que los generó). También avisa cuando algo entró solo en parte: un miembro con un corte que no se pudo leer, un miembro sin material (se busca también en su tipo) y el grado que se puso en su lugar, y los ejes que pasan de los 60 que admite un modelo en cada dirección.

## Qué conserva y qué omite una ida y vuelta IFC

Una ida y vuelta es {{ui:IFC}} en el grupo {{ui:Salida}} y después {{ui:Importar IFC}} en ese archivo. Cada línea de abajo se verifica en la suite de pruebas con una exportación e importación reales.

**Se conserva**

- La fase de cada pieza de acero (no el nombre de la fase) y su material; una pieza sin material toma el de su tipo, y si el archivo no trae ninguno se usa el habitual de su clase y el informe dice cuántas.
- Cada parte: miembros y placas (placas de cualquier contorno), sus perfiles, niveles y rejillas. Los ejes en una sola dirección no se escriben: una rejilla IFC necesita las dos, y la barra de estado lo dice.
- Agujeros circulares y ranurados, y recortes rectangulares en el extremo de un perfil I.
- Miembros rolados, con los mismos tramos, radios, agujeros y despatines. El que se roló solo por su flecha lo sigue siendo; si un extremo tenía un corte en ángulo, regresa como un tramo cuyos extremos siguen la curva, y un corte que ya no es plano después de rolar regresa como el plano más cercano: el informe dice con cuánta diferencia.
- Pernos, como pernos sueltos con su diámetro, longitud y grado.
- Ensambles: las partes se mantienen juntas, con las mismas marcas de ensamble.
- Las láminas de techos, muros y losacero, con sus remates, canalones, bajadas y fronteras de colado, desde su propio registro ([Láminas y losacero](topic:ifc-export#sheets-and-steel-deck)).
- Una viga armada (viga soldada de peralte variable) regresa como **un miembro controlado**: la altura del alma al inicio y al final, el ancho y el espesor del patín y el espesor del alma están en el archivo, así que {{ui:Propiedades}} vuelve a ofrecer los controles de la viga y cambiar una altura de extremo reconstruye las tres placas. Vea [Viga de canto variable soldada](topic:tapered-beam).
- El tamaño de soldadura (por ejemplo 6 mm) de una placa soldada a un miembro, y su tipo y longitud: el archivo lleva los tres en el conjunto de propiedades «DetailCraft» de cada placa (y los tamaños en el ensamble de la viga), donde otro software puede leerlos. Al importar, DetailCraft lee el tamaño y vuelve a calcular la longitud a partir de las placas.

**Se omite a propósito**

- Las conexiones como conexiones. Un archivo IFC contiene las placas y pernos de una conexión, no la regla que los generó, así que las placas regresan como placas simples y los pernos como pernos sueltos. Muchas pueden volverse a convertir en conexiones: vea [Uniones de un modelo importado](topic:imported-joints). Cambie la conexión antes de exportar, o agregue una nueva después de importar.
- Las soldaduras de las placas de conexión. Pertenecen a la conexión, así que no están en el archivo.
- Las zapatas. Se enumeran en el informe de importación y no se incorporan.

**Archivos de otros programas**

Un archivo hecho por otro software no tiene propiedades de DetailCraft. Las placas agrupadas como un ensamble entran como placas separadas soldadas a la más pesada, y el informe de importación indica que los tamaños de soldadura y los controles de la viga no se restauran. Vuelva a fijarlos en la placa del alma.

Los archivos antiguos hechos por esta aplicación se importan como antes. Exportar el mismo modelo dos veces sigue dando los mismos identificadores.
