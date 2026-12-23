---
title: Mostrar el modelo 3D de otra disciplina junto al acero
summary: Abra un modelo IFC, STEP, OBJ o STL como referencia, colóquelo, vea sus piezas, ajústese a él, mida hasta él y vea qué cambió una revisión más nueva.
keywords: modelo de referencia, ifc, step, stp, obj, stl, superponer, coordinación, conductos, tuberías, instalaciones, arquitecto, hormigón, máquina, enlazar, revisión, comparar, medir, distancia, modelo federado
from: 5304115d
---

Un modelo de referencia es un modelo 3D hecho por otra persona, mostrado junto a su acero: conductos, tuberías, hormigón, el modelo de un arquitecto, una máquina. Solo se ve en la pantalla y se usa en la [revisión de interferencias](topic:clash-check). Nunca es acero de su proyecto: no tiene marcas ni sale en un plano, en una lista ni en un archivo exportado. Para convertir un archivo IFC en acero que se pueda cambiar, use {{ui:Importar IFC}}.

## Agregar un modelo

1. Elija {{ui:Modelo 3D de otra disciplina…}} en el menú {{ui:Más}} del grupo {{ui:Colocar}}, o {{ui:Agregar un modelo 3D…}} en la pestaña {{ui:Modelos de referencia}}. También puede soltar un archivo STEP, OBJ o STL sobre la vista. Un archivo `.stp` que trae barras y chapas (CIS/2) y no sólidos se reconoce por sus primeras líneas y se [lee como acero](topic:exchange-steel). Un archivo IFC que se suelta sobre la vista se abre como un modelo nuevo.
2. Compruebe la medida que se muestra. Los archivos IFC y STEP dicen su unidad. Los OBJ y STL no: elíjala y compare la medida con algo que conozca.
3. Diga qué eje va hacia arriba. En muchos archivos OBJ es Y.
4. Elija {{ui:Dónde va}}.
5. Lea la lista {{ui:Lo que hay que saber de este archivo}}: dice qué no se muestra y por qué.
6. Pulse {{ui:Mostrarlo}}.

| Dónde va | Úselo cuando |
|---|---|
| {{ui:En sus propias coordenadas}} | Los dos modelos tienen el mismo cero |
| {{ui:Su cero en un cruce de ejes}} | Su cero está en un cruce de ejes que usted conoce |
| {{ui:Su centro en un cruce de ejes y su base en un nivel}} | Solo lo necesita cerca, o sus coordenadas son topográficas |
| {{ui:Sus propios ejes sobre los nuestros}} | El archivo IFC trae ejes: elija dos de los suyos y los dos de usted |
| {{ui:Por un punto que se marca}}, {{ui:Por dos puntos: también se gira}}, {{ui:Por tres puntos: también se inclina}} | Puede ver un mismo punto en los dos. El modelo se muestra primero al lado del acero. Marque un punto del modelo y luego su lugar, y otra vez por cada punto |

Con dos o tres puntos, DetailCraft dice a qué distancia quedan los últimos del lugar donde los puso. Más de unos milímetros significa una unidad o un punto equivocados.

## Qué se lee

- **IFC:** IFC2x3, IFC4 e IFC4.3, con extrusiones, caras, teselados, formas repetidas y huecos, y el nombre, tipo, capa, nivel, sistema y propiedades de cada pieza.
- **STEP:** AP203, AP214 y AP242, con sólidos de caras planas, cilíndricas, cónicas, esféricas, tóricas y de forma libre, y conjuntos.
- **OBJ y STL:** triángulos y polígonos; el STL, de texto o binario. Los colores de un OBJ están en otro archivo, que no se lee.
- Un archivo de hasta 200 MB, 200 000 piezas y 4 millones de triángulos. Uno más grande se rechaza, nunca se muestra en parte: pídalo por piso o por sistema. Un archivo comprimido (.ifczip, .zip) hay que descomprimirlo antes.

La lectura se hace aparte de la pantalla, así que puede detenerla cerrando la ventana. Nada sale de su equipo.

## Ver sus piezas

En la pestaña {{ui:Modelos de referencia}}, haga clic en el nombre de un modelo para abrirlo.

- **Haga clic en una pieza en la vista** con {{ui:Seleccionar}} para ver su nombre, tipo, medidas, volumen y propiedades. Al lado están {{ui:Ocultar esta pieza}} y {{ui:Ocultar este tipo}}.
- **Listar por** tipo, capa, nivel o sistema: una marca muestra u oculta cada grupo, y el cuadrito cambia su color.
- **Buscar** una pieza por su nombre o su id, e ir a ella.
- Atenúe el modelo, dele un solo color o un color por cada tipo, capa, nivel o sistema.
- Ocúltelo, bloquéelo, muévalo, gírelo o elimínelo. Un modelo bloqueado no se puede mover.
- La sección de la vista lo corta igual que al acero.

## Ajustarse y medir

Las herramientas de colocación toman las esquinas, los centros de los bordes y los bordes de un modelo de referencia. {{ui:Modelos de referencia}} tiene dos formas de medir:

- {{ui:Medir de punto a punto}}: marque dos puntos.
- {{ui:Distancia mínima entre dos piezas}}: haga clic en dos piezas, del acero o de un modelo de referencia. Se dibuja la línea más corta entre los dos sólidos, o se dice cuánto está una dentro de la otra.

## Una revisión más nueva

Pulse {{ui:Reemplazar…}} y entregue el archivo nuevo. Va donde estaba el anterior. Luego la vista muestra en verde las piezas nuevas, en rojo las quitadas, en naranja las movidas y en morado las de otra forma, y la pestaña las lista, con {{ui:Lista de cambios en Excel}}. Cuando todo el modelo llega en otro lugar, DetailCraft dice por cuánto y ofrece devolverlo.

Las piezas se emparejan por el id que tienen en el archivo. Cuando los dos archivos tienen otros id, se emparejan por nombre, medida y lugar, y una pieza que se movió lejos puede aparecer como quitada y nueva.

## Guardado o enlazado

- **Guardado en el modelo:** el archivo va dentro de su archivo `.detailcraft`, comprimido. Lo tiene quien lo abra y quien esté en una [sesión en vivo](topic:work-live).
- **Solo enlazado:** su archivo queda pequeño. La próxima vez que lo abra, DetailCraft le pide el modelo con {{ui:Entregar el archivo…}} y sabe si es el mismo.

Puede cambiarlo después. {{ui:Guardar una copia del archivo}} devuelve un archivo que se guardó.

Un modelo que lleva un modelo de referencia necesita esta versión de DetailCraft o una más nueva. {{ui:Guardar para 0.10}} hace una copia sin ellos.

## Conviene saber

- Una pieza que no es un sólido cerrado se muestra, y la revisión de interferencias encuentra dónde se cruzan sus caras, pero no lo que queda totalmente dentro.
- Se pueden mostrar hasta 20 modelos de referencia a la vez.
