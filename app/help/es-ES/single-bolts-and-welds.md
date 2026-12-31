---
title: Tornillos y soldaduras sueltos, colocados libremente
summary: Coloque un tornillo, una barra de anclaje o una soldadura puntual exactamente donde quiera, con un clic o escribiendo sus coordenadas, sin una conexión.
keywords: tornillo, barra de anclaje, soldadura, soldadura puntual, tornillo suelto, soldadura suelta, libre, colocar, coordenadas, tornillo suelto, placa, ifc
from: 483f73d8
---

La mayoría de los tornillos y soldaduras vienen de una conexión. Cuando necesita un tornillo más, una barra de anclaje o una soldadura puntual que ninguna conexión crea, colóquela usted mismo.

## Colocar un tornillo

1. Elija {{ui:Tornillo individual}} en el grupo {{ui:Colocar}} (en su menú {{ui:Más}} en el orden clásico).
2. En el panel {{ui:Propiedades}} fije el {{ui:Tipo}} ({{ui:Tornillo}} o {{ui:Barra de anclaje}}), el {{ui:Diámetro}}, la {{ui:Longitud}} y el {{ui:Clase resistente}}.
3. Elija el plano en el que seleccionar ({{ui:Dibujar sobre}}: un nivel, una línea de rejilla, un plano con nombre o el [plano de trabajo](topic:work-planes)). La vista gira para coincidir. Un clic cerca de una intersección de rejilla la toma exactamente; en otro sitio el punto se redondea al paso de captura.
4. Haga clic donde va la cabeza. El tornillo corre a lo largo de la normal del plano. Marque {{ui:Apuntar al otro lado}} para que vaya contra la normal.

## Escribir las coordenadas

En {{ui:Tornillos por coordenadas}}, escriba un tornillo por línea: `x, y, z`, o `x, y, z, ax, ay, az` cuando indique también la dirección. Elija {{ui:Añadir}}. Milímetros, en las coordenadas del modelo. Una línea que no es un punto no coloca nada y la línea de estado dice cuál.

## Colocar una soldadura puntual

1. Elija {{ui:Soldadura individual}} en el mismo menú {{ui:Más}}.
2. Haga clic en una placa en la vista, o escriba líneas `x, y, z`. La soldadura va a la cara de la placa más cercana, hasta la distancia de {{ui:Buscar una chapa dentro de}}. Lejos de toda placa no se suelda nada y la línea de estado lo dice.
3. Indique un {{ui:Diámetro de la soldadura (0 = no indicado)}} si quiere que quede anotado.

Una soldadura puntual colocada aquí es el mismo registro que la pestaña {{ui:Soldaduras}} lee de un archivo CSV, así que aparece en esa lista y en la exportación de soldaduras.

## Quitar una

La lista al final del panel muestra cada tornillo suelto o soldadura puntual; la x junto a uno lo quita. Cada colocación y cada eliminación es un paso de deshacer.

## Qué conviene saber

- Un tornillo colocado va con las piezas que atraviesa: cuando mueve, copia o elimina todas, el tornillo va también. Cuando mueve solo una de las piezas que une, el tornillo se queda.
- Un tornillo colocado a través de una chapa, y un punto de soldadura sobre una chapa, se mueven y giran con ella. Un punto de soldadura colocado fuera de una chapa se queda donde está.
- Los tornillos cuentan en la lista de tornillos, se ven en 3D y van al archivo IFC.

## Un cordón en ángulo a lo largo de un borde {#a-fillet-weld-along-a-plate-edge}

Seleccione una chapa, abra la sección de soldaduras de borde de {{ui:Propiedades}}, elija el borde, escriba dónde empieza la soldadura, su longitud y su tamaño, y añádala. Se dibuja en 3D, aparece en la pestaña {{ui:Soldaduras}}, se dibuja con su símbolo de soldadura y una nota en el plano de conjunto, y se escribe en el archivo IFC como fijación soldada. Donde piezas con una misma marca llevan soldaduras de borde distintas, el plano lo dice: revise la lista de soldaduras.
