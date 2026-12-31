---
title: Pernos y soldaduras sueltos, colocados libremente
summary: Coloque un perno, un ancla o una soldadura de punto exactamente donde quiera, con un clic o escribiendo sus coordenadas, sin una conexión.
keywords: perno, ancla, soldadura, soldadura de punto, perno suelto, soldadura suelta, libre, colocar, coordenadas, perno suelto, placa, ifc
from: 483f73d8
---

La mayoría de los pernos y soldaduras vienen de una conexión. Cuando necesita un perno más, un ancla o una soldadura de punto que ninguna conexión crea, colóquela usted mismo.

## Colocar un perno

1. Elija {{ui:Perno individual}} en el grupo {{ui:Colocar}} (en su menú {{ui:Más}} en el orden clásico).
2. En el panel {{ui:Propiedades}} fije el {{ui:Tipo}} ({{ui:Perno}} o {{ui:Ancla}}), el {{ui:Diámetro}}, la {{ui:Longitud}} y el {{ui:Grado}}.
3. Elija el plano en el que seleccionar ({{ui:Dibujar en}}: un nivel, un eje, un plano con nombre o el [plano de trabajo](topic:work-planes)). La vista gira para coincidir. Un clic cerca de una intersección de rejilla la toma exactamente; en otro sitio el punto se redondea al paso de selección.
4. Haga clic donde va la cabeza. El perno corre a lo largo de la normal del plano. Marque {{ui:Apuntar al otro lado}} para que vaya contra la normal.

## Escribir las coordenadas

En {{ui:Pernos por coordenadas}}, escriba un perno por línea: `x, y, z`, o `x, y, z, ax, ay, az` cuando indique también la dirección. Elija {{ui:Agregar}}. Milímetros, en las coordenadas del modelo. Una línea que no es un punto no coloca nada y la línea de estado dice cuál.

## Colocar una soldadura de punto

1. Elija {{ui:Soldadura individual}} en el mismo menú {{ui:Más}}.
2. Haga clic en una placa en la vista, o escriba líneas `x, y, z`. La soldadura va a la cara de la placa más cercana, hasta la distancia de {{ui:Buscar una placa dentro de}}. Lejos de toda placa no se suelda nada y la línea de estado lo dice.
3. Indique un {{ui:Diámetro de la soldadura (0 = no indicado)}} si quiere que quede anotado.

Una soldadura de punto colocada aquí es el mismo registro que la pestaña {{ui:Soldaduras}} lee de un archivo CSV, así que aparece en esa lista y en la exportación de soldaduras.

## Quitar una

La lista al final del panel muestra cada perno suelto o soldadura de punto; la x junto a uno lo quita. Cada colocación y cada eliminación es un paso de deshacer.

## Qué conviene saber

- Un perno colocado va con el acero que atraviesa: cuando mueve, copia o elimina todo ese acero, el perno va también. Cuando mueve solo una de las piezas que une, el perno se queda.
- Un perno colocado a través de una placa, y un punto de soldadura sobre una placa, se mueven y giran con ella. Un punto de soldadura colocado fuera de una placa se queda donde está.
- Los pernos cuentan en la lista de pernos, se ven en 3D y van al archivo IFC.

## Una soldadura de filete a lo largo de un borde {#a-fillet-weld-along-a-plate-edge}

Seleccione una placa, abra la sección de soldaduras de borde de {{ui:Propiedades}}, elija el borde, escriba dónde empieza la soldadura, su longitud y su tamaño, y agréguela. Se dibuja en 3D, aparece en la pestaña {{ui:Soldaduras}}, se dibuja con su símbolo de soldadura y una nota en el plano de ensamble, y se escribe en el archivo IFC como fijación soldada. Donde piezas con una misma marca llevan soldaduras de borde distintas, el plano lo dice: revise la lista de soldaduras.
