---
title: Exportar IFC para la coordinación
summary: Escriba un archivo IFC 4.3 o IFC4 de todo el modelo (acero, tornillos, zapatas y armadura) para compartirlo con arquitectos, ingenieros y otro software.
keywords: ida y vuelta ifc, ida y vuelta, conservado, omitido, viga armada, tamaño de soldadura, ifc, ifc4, ifc 4.3, ifc4x3, versión ifc, ifc2x3, bim, exportar, importar, importar ifc, agujeros, tornillos, tornillos sueltos, huecos, fijaciones, coordinación, intercambio de modelos, step, openbim, interferencias, visor
from: fb9ff57a
---

La exportación IFC escribe todo el modelo como un único archivo IFC, IFC 4.3 o IFC4, que pueden abrir el software BIM y los visores de IFC.

## Exportar

1. Elija {{ui:IFC}} en el grupo {{ui:Salida}}.
2. Elija la {{ui:Versión IFC}}: {{ui:IFC 4.3 (ADD2)}} o {{ui:IFC4 (ADD2 TC1)}}. La última que eligió aparece resaltada.
3. El navegador descarga `<name>.ifc`. En IFC4 la barra de estado indica lo que se incluyó, por ejemplo "IFC4 exportado: 25 piezas, 88 fijaciones, 7 zapatas, 132 barras."

IFC 4.3 se escribe primero como IFC4 y después se pasa a 4.3 comprobando cada valor contra el esquema 4.3. Nada se omite sin una nota: cuando el paso tiene algo que decir, la barra de estado indica cuántas notas hay y las primeras.

Si el modelo no tiene piezas, zapatas ni barras, la barra de estado indica "Todavía no hay nada que exportar."

## Qué contiene el archivo {#what-is-in-the-file}

| En DetailCraft | En el archivo IFC |
|---|---|
| Cada nivel | Una planta del edificio (IfcBuildingStorey), bajo un proyecto, un emplazamiento y un edificio |
| Ejes | Un IfcGrid con sus ejes y etiquetas por cada rejilla, recta, oblicua o radial |
| Pilares, vigas, diagonales | IfcColumn, IfcBeam, IfcMember (diagonal), cada uno una extrusión de una forma de perfil estándar con sus dimensiones reales |
| Placas, placas de testa, placas de base | IfcPlate |
| Agujeros y rebajes | Huecos (IfcOpeningElement) recortados en la pieza |
| Un elemento y sus placas soldadas | Un conjunto (IfcElementAssembly) etiquetado con su marca de conjunto |
| Tornillos y barras de anclaje | IfcMechanicalFastener con diámetro y longitud |
| [Conectores de perno](topic:place-members#put-shear-studs-on-a-beam) | IfcMechanicalFastener de tipo STUDSHEARCONNECTOR, uno por conector; los que se sueldan en taller van en el conjunto de su viga |
| Zapatas | IfcFooting (zapata aislada), con el texto del hormigón como material |
| Cada barra | IfcReinforcingBar con su marca, diámetro, área y longitud, barrida a lo largo de su eje real con arcos reales en los dobleces |
| [Muros genéricos](topic:reinforced-concrete#generic-walls) | IfcWall con sus huecos y su tipo, marcado como no portante, sin material ni mediciones |
| [Muros de bloque y ladrillo](topic:block-walls) | IfcWall con sus huecos, la medida de su pieza como material y su superficie neta; las piezas no están en el archivo. De un muro confinado también sus pilares de atado, sus zunchos y las barras de ambos |
| [Chapas de cubierta y fachada](topic:sheeting), remates | IfcCovering, uno por chapa y por tramo de remate |
| Canalones y bajantes | IfcPipeSegment, uno por parte de canalón y por tramo de bajante |
| [Chapa colaborante](topic:deck) | IfcPlate, uno por chapa |
| [Remates de borde](topic:deck#pour-stops) | IfcPlate, uno por tramo a lo largo de un borde, con el ObjectType POUR STOP. Un borde de chapa gruesa plegada va en el archivo con el acero |

La etiqueta de cada pieza es su marca de pieza. Cada elemento lleva además un conjunto de propiedades "DetailCraft" con sus marcas, perfil y peso. Cada elemento se sitúa en la planta más alta que esté a su altura más baja o por debajo de ella. Los materiales se agrupan por grado. Un elemento curvo se escribe como está curvado: cada curva es su sección girada alrededor de un eje (IfcRevolvedAreaSolid) y cada tramo recto una extrusión, uno tras otro. Una hélice, y un extremo que ya no es plano después de curvar, es una malla a no más de 0,5 mm de la forma verdadera. Su conjunto lleva también el radio, la cuerda, la flecha y la longitud desarrollada, y en una hélice su radio en planta, giro, altura y torsión. La contraflecha de una viga es una propiedad, Camber: la viga misma se escribe recta.

## Chapas y chapa colaborante {#sheets-and-steel-deck}

Cada chapa, remate, canalón, bajante y remate de borde lleva sus marcas, su superficie, su forma y espesor, y su peso. Los tornillos no van en el archivo.

- **Una losa sobre chapa colaborante va maciza en el archivo**, sin los nervios. No tome de ahí volúmenes de hormigón. La barra de estado lo dice después de exportar, y la losa lo dice en el archivo. El volumen sin los nervios está en las listas de hormigón de DetailCraft.
- Al importar otra vez el archivo, cada superficie se rehace desde el registro que DetailCraft escribió en él, con sus huecos y remates. Entra **por puntos**: ya no sigue a la forma del edificio ni al acero donde se colocó. Una chapa colaborante sigue bajo su losa, y sus remates de borde se calculan de nuevo con la losa y las vigas del archivo; sin la losa no vuelven, y el informe dice cuántos. Si la viga de un borde no está en el archivo, como en uno de una sola fase o de algunas piezas, sus remates quedan sin vuelo, o con uno medido a otra viga: el informe dice en cuántos bordes no han quedado como en el archivo. Las chapas de un borde de chapa gruesa plegada no vuelven: la chapa colaborante lo avisa, y {{ui:Hacer las chapas}} las hace otra vez. Si otro programa cambió las chapas, esos cambios no se leen. En un archivo de una sola fase, una cumbrera o limahoya cuya otra superficie no está en el archivo no recupera su remate ni su canalón; el informe dice cuántos. Una bajante sin muro detrás, como en una limahoya, se mide después desde el pie de su pilar; su altura sobre el pie se cambia para que termine donde terminaba.
- Las chapas no van en una exportación por nivel.
- La malla electrosoldada no va en el archivo.

## Identificadores estables para las re-exportaciones

El identificador IFC de cada elemento (GlobalId) se calcula a partir de un número que el modelo guarda en su archivo y del identificador propio del elemento en el modelo. Si exporta el mismo modelo dos veces, los identificadores coinciden, de modo que el software que compara versiones puede saber qué ha cambiado.

:::warning
En un modelo guardado antes de que existiera ese número, los identificadores se calculan a partir del nombre: cambiar el nombre los cambia todos, así que manténgalo entre emisiones de un proyecto.
:::

## Compruébelo

Los archivos IFC de DetailCraft se leen de nuevo con un lector IFC independiente de su batería de pruebas. Los programas difieren en cómo leen IFC, así que abra el archivo en el software que usa su equipo antes de confiar en él. La aplicación BimCraft de CadCraft también abre archivos IFC.

## Pendiente

- Traer al modelo uniones y zapatas desde un archivo IFC (véase Qué conserva y qué omite una ida y vuelta IFC, más abajo). {{ui:Importar IFC}} trae vigas, pilares, diagonales, placas, ejes, niveles, agujeros, rebajes y tornillos, y enumera lo que deja fuera.
- Datos analíticos o de cálculo estructural.
- Cualquier cosa distinta de la vista de referencia IFC4.

## Importar

{{ui:Importar IFC}} en el grupo {{ui:Archivo}} (o arrastrar un archivo `.ifc` a la vista) crea un modelo nuevo a partir de un archivo IFC2X3, IFC4 o IFC4X3:

- **Vigas, pilares, diagonales y placas** cuyo cuerpo sea una extrusión de un perfil que DetailCraft conoce, asociados al catálogo o conservados como perfil personalizado; **ejes** y **niveles** a partir de la malla y las plantas del archivo.
- **Agujeros:** todo hueco circular (IfcOpeningElement que vacía una pieza importada) perpendicular a una de las caras de la pieza: el alma o las alas de un perfil en I, en U, en T o en Z, las paredes de un tubo, una placa, las alas de un angular. Los huecos ranurados con semicírculos en los extremos se importan como agujeros ranurados. Un agujero que atraviesa las dos paredes laterales de un tubo se importa como uno solo; el que atraviesa la cara superior y la inferior, o las dos alas, como un agujero en cada una. Un hueco sin profundidad no corta nada y aparece en el informe.
- **Placas de cualquier contorno:** bordes rectos, arcos, círculos y huecos, en cualquier posición; véase [Chapas de cualquier forma](topic:shaped-plates).
- **Conjuntos:** las piezas de un IfcElementAssembly se mantienen juntas, encabezadas por la más pesada.
- **Rebajes:** un hueco rectangular que ocupa todo el ancho de un perfil en I o en U desde un extremo, hacia abajo desde arriba o hacia arriba desde abajo.
- **Ranuras en tubos:** un hueco rectangular que atraviesa una o las dos paredes de un tubo rectangular o redondo, en su extremo o a lo largo, y una ranura con el fondo en medio círculo, tal como las escribe DetailCraft.
- **Elementos curvados:** un cuerpo de una sola sección girada alrededor de un eje, solo o seguido de tramos rectos, de cualquier programa, entra como un elemento curvado en esos tramos, con sus taladros, rebajes a escuadra y cortes de extremo. Una hélice solo entra desde los archivos del propio DetailCraft; las de otros quedan en el informe.
- **Tornillos:** todo IfcMechanicalFastener o IfcFastener, con su diámetro, longitud, grado y tipo (tornillo o barra de anclaje), como **tornillo suelto**. Un elemento de fijación que contiene varios vástagos se importa como otros tantos tornillos. Los tornillos sueltos se ven en la vista, en la lista de materiales y en la exportación IFC, y permanecen en su sitio cuando mueve elementos. El panel {{ui:Propiedades}}, sin nada seleccionado, los cuenta y tiene {{ui:Quitar tornillos sueltos}} para cuando añada uniones en su lugar.

El informe enumera todo lo demás por clase, con el motivo por el que se dejó fuera: muros y losas de otros programas, zapatas, agujeros rectangulares, huecos girados respecto a la pieza, chapas plegadas y uniones (un archivo IFC contiene sus placas y tornillos, pero no la regla que los generó). También avisa cuando algo ha entrado solo en parte: un elemento con un corte que no se ha podido leer, un elemento sin material (se busca también en su tipo) y la calidad que se ha puesto en su lugar, y los ejes que pasan de los 60 que admite un modelo en cada dirección.

## Qué conserva y qué omite una ida y vuelta IFC

Una ida y vuelta es {{ui:IFC}} en el grupo {{ui:Salida}} y después {{ui:Importar IFC}} en ese archivo. Cada línea de abajo se comprueba en la batería de pruebas con una exportación e importación reales.

**Se conserva**

- La fase de cada pieza de acero (no el nombre de la fase) y su material; una pieza sin material toma el de su tipo, y si el archivo no trae ninguno se usa el habitual de su clase y el informe dice cuántas.
- Cada pieza: elementos y placas (placas de cualquier contorno), sus perfiles, niveles y ejes. Los ejes en una sola dirección no se escriben: una rejilla IFC necesita las dos, y la barra de estado lo dice.
- Agujeros circulares y ranurados, y rebajes rectangulares en el extremo de un perfil en I.
- Elementos curvados, con los mismos tramos, radios, taladros y rebajes. El que se curvó solo por su flecha lo sigue siendo; si un extremo tenía un corte en ángulo, vuelve como un tramo cuyos extremos siguen la curva, y un corte que ya no es plano después de curvar vuelve como el plano más cercano: el informe dice con cuánta diferencia.
- Tornillos, como tornillos sueltos con su diámetro, longitud y calidad.
- Conjuntos: las piezas se mantienen juntas, con las mismas marcas de conjunto.
- Las chapas de cubiertas, fachadas y forjados, con sus remates, canalones, bajantes y remates de borde, desde su propio registro ([Chapas y chapa colaborante](topic:ifc-export#sheets-and-steel-deck)).
- Una viga armada (viga soldada de canto variable) vuelve como **un elemento controlado**: el canto del alma al inicio y al final, el ancho y el espesor del ala y el espesor del alma están en el archivo, así que {{ui:Propiedades}} vuelve a ofrecer los controles de la viga y cambiar un canto de extremo reconstruye las tres placas. Véase [Viga de canto variable soldada](topic:tapered-beam).
- El tamaño de soldadura (por ejemplo 6 mm) de una placa soldada a un elemento, y su tipo y longitud: el archivo lleva los tres en el conjunto de propiedades "DetailCraft" de cada placa (y los tamaños en el conjunto de la viga), donde otro software puede leerlos. Al importar, DetailCraft lee el tamaño y vuelve a calcular la longitud a partir de las placas.

**Se omite a propósito**

- Las uniones como uniones. Un archivo IFC contiene las placas y tornillos de una unión, no la regla que las generó, así que las placas vuelven como placas simples y los tornillos como tornillos sueltos. Muchas pueden convertirse de nuevo en uniones: véase [Uniones de un modelo importado](topic:imported-joints). Cambie la unión antes de exportar, o añada una nueva después de importar.
- Las soldaduras de las placas de unión. Pertenecen a la unión, así que no están en el archivo.
- Las zapatas. Se enumeran en el informe de importación y no se traen.

**Archivos de otros programas**

Un archivo hecho por otro software no tiene propiedades de DetailCraft. Las placas que estaban agrupadas como un conjunto entran como placas separadas soldadas a la más pesada, y el informe de importación indica que los tamaños de soldadura y los controles de la viga no se restauran. Vuelva a fijarlos en la placa del alma.

Los archivos antiguos hechos por esta aplicación se importan como antes. Exportar el mismo modelo dos veces sigue dando los mismos identificadores.
