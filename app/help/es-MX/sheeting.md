---
title: Cubrir un techo o un muro con láminas
summary: Haga clic en un agua del techo o en un muro de la nave y las láminas acanaladas se colocan sobre sus largueros, cortadas en puertas y bordes, traslapadas sobre los apoyos y contadas. Siguen al edificio cuando cambia.
keywords: láminas, lámina acanalada, techo, muro, cubierta, fachada, forro, r-101, r-72, pbr, ondulada, traslape longitudinal, traslape transversal, vuelo, alero, tornillos, cortada a lo largo, largo de corte, larguero, polín, SHEETING, LAMINAS
from: d6754b98
---

{{ui:Láminas de techo y muro}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Dibujo clásico}} puede escribir `LAMINAS`.

:::warning
Las láminas y los tornillos solo se cuentan. El programa no revisa que resistan el viento, ni que los largueros las soporten.
:::

## Cubrir una cara

1. Inicie el comando y mueva el puntero sobre la nave. Se iluminan las aguas del techo, los muros laterales y las cabeceras que tienen largueros.
2. Haga clic en una o más caras. Las láminas se muestran antes de hacerlas, y el panel dice cuántas son, la más larga y el peso. Un segundo clic quita la cara.
3. Elija la forma, el espesor, el lado donde va la primera lámina y la lámina más larga que acepta. {{ui:Traslape y fijación}} tiene el traslape transversal, el vuelo en el alero y los tornillos.
4. Oprima {{ui:Poner las láminas}} o Enter. Todas las caras se hacen en un solo paso de deshacer.

Las aguas y los muros salen de [un marco rígido o de largueros hechos con un formulario](topic:forms), con uno o varios claros, marquesinas, limahoyas, cabeceras y puertas. También sirven los largueros y las vigas que usted colocó a mano, si dos o más van lado a lado en un mismo plano.

Un valor que deja vacío queda **sin dato**. Sin el espesor no hay peso, y sin los tornillos de cada apoyo no se cuentan. El programa no los inventa.

## Dibujar una por puntos

Elija {{ui:Por puntos}} cuando no hay acero en que hacer clic. Los tres primeros puntos fijan el plano y los siguientes recorren el borde. Retroceso quita el último punto. Una superficie así no sigue a nada: se queda donde la dibujó.

## Cómo se colocan

- Las crestas suben con la pendiente, y suben por el muro. La primera lámina empieza en el lado que usted elige y la última se corta a lo largo. También puede pedir que lleve más traslape.
- Si el agua es más larga que la lámina más larga, los traslapes transversales van en las líneas de tornillos de los largueros. Si ningún larguero permite acortar una lámina, se avisa como problema.
- Las puertas de la nave quedan libres. La lámina junto a una puerta lleva un recorte y dice que se corta en obra.
- Los largos se redondean hacia arriba, al milímetro. En {{ui:Largos redondeados a}} puede pedir otro paso.

## Cambiarlas

Haga clic en una lámina para seleccionar su superficie. {{ui:Propiedades}} muestra el largo y el ancho de esa lámina, y los datos de toda la superficie.

- Arrastre el cuadro del borde para mover la línea donde empiezan las láminas. Arrastre un cuadro de un traslape para llevarlo a otro larguero; {{ui:Traslapes como se calculan}} los regresa.
- {{ui:Agregar una abertura}} pide dos esquinas. {{ui:Dividir}} hace dos superficies con las mismas láminas, para que cada una tenga sus propios datos.
- {{ui:Soltar del edificio}} deja las láminas donde están. Desde entonces ya no siguen al acero.
- Seleccione varias superficies para cambiarlas juntas.

Cuando cambia el formulario de la nave, las láminas se acomodan de nuevo. Si elimina la nave, el programa pregunta si sus láminas también se van.

## Formas de lámina

La lista tiene R-101, R-72, PBR y la ondulada de 7/8 in. Ningún documento público da el ancho de la última, así que usted lo escribe. {{ui:Escribir otra forma…}} toma las medidas de cualquier otra lámina del dibujo de su proveedor y la guarda en el proyecto.

Las crestas de algunas formas se dibujan solo como idea, porque su documento no da todas las medidas. El panel lo dice cuando es así. El ancho efectivo y los largos no dependen de eso.

## Conviene saber

- Las láminas llevan su propio peso. No se suma al peso del acero.
- Todavía no se hacen los remates, los canalones ni la lámina para losa. Las listas, los planos y el archivo IFC tampoco tienen todavía las láminas.
- De cerca, las láminas muestran sus crestas. De lejos se dibujan lisas, para que un techo grande gire tan rápido como el acero solo.
