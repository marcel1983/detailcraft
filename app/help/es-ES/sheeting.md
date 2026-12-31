---
title: Cubrir una cubierta o una fachada con chapas
summary: Pulse un faldón de la cubierta o una fachada de la nave y las chapas grecadas se colocan sobre sus correas, cortadas en puertas y bordes, solapadas sobre los apoyos y contadas. Siguen al edificio cuando cambia.
keywords: chapas, chapa grecada, cubierta, fachada, cerramiento, r-101, r-72, pbr, ondulada, solape longitudinal, solape transversal, vuelo, alero, tornillos, cortada a lo largo, longitud de corte, correa, SHEETING, LAMINAS
from: d6754b98
---

{{ui:Chapas de cubierta y fachada}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Clásico de delineación}} puede escribir `SHEETING`.

:::warning
Las chapas y los tornillos solo se cuentan. El programa no comprueba que resistan el viento, ni que las correas las soporten.
:::

## Cubrir una cara

1. Inicie la orden y mueva el puntero sobre la nave. Se iluminan los faldones, las fachadas laterales y los testeros que tienen correas.
2. Pulse una o más caras. Las chapas se muestran antes de crearlas, y el panel dice cuántas son, la más larga y el peso. Si la pulsa otra vez, la cara se quita.
3. Elija el perfil, el espesor, el lado donde va la primera chapa y la chapa más larga que acepta. {{ui:Solape y fijación}} tiene el solape transversal, el vuelo en el alero y los tornillos.
4. Pulse {{ui:Colocar las chapas}} o Intro. Todas las caras se crean en un solo paso de deshacer.

Los faldones y las fachadas salen de [un pórtico o de correas hechos con un formulario](topic:forms), con una o varias luces, marquesinas, limahoyas, testeros y puertas. También sirven las correas y vigas que usted colocó a mano, si dos o más van una junto a otra en un mismo plano.

Un valor que deja vacío queda **sin dato**. Sin el espesor no hay peso, y sin los tornillos de cada apoyo no se cuentan. El programa no los inventa.

## Dibujar una por puntos

Elija {{ui:Por puntos}} cuando no hay acero que pulsar. Los tres primeros puntos fijan el plano y los siguientes recorren el borde. Retroceso quita el último punto. Una superficie así no sigue a nada: se queda donde la dibujó.

## Cómo se colocan

- Las grecas suben con la pendiente, y suben por la fachada. La primera chapa empieza en el lado que usted elige y la última se corta a lo largo. También puede pedir que lleve más solape.
- Si el faldón es más largo que la chapa más larga, los solapes transversales van en las líneas de tornillos de las correas. Si ninguna correa permite acortar una chapa, se avisa como problema.
- Las puertas de la nave quedan libres. La chapa junto a una puerta lleva un recorte y dice que se corta en obra.
- Los largos se redondean hacia arriba, al milímetro. En {{ui:Largos redondeados a}} puede pedir otro paso.

## Cambiarlas

Pulse una chapa para seleccionar su superficie. {{ui:Propiedades}} muestra el largo y el ancho de esa chapa, y los datos de toda la superficie.

- Arrastre el cuadro del borde para mover la línea donde empiezan las chapas. Arrastre un cuadro de un solape para llevarlo a otra correa; {{ui:Solapes como se calculan}} los devuelve a su sitio.
- {{ui:Añadir un hueco}} pide dos esquinas. {{ui:Dividir}} crea dos superficies con las mismas chapas, para que cada una tenga sus propios datos.
- {{ui:Soltar del edificio}} deja las chapas donde están. Desde entonces ya no siguen al acero.
- Seleccione varias superficies para cambiarlas juntas.

Cuando cambia el formulario de la nave, las chapas se colocan de nuevo. Si elimina la nave, el programa pregunta si sus chapas también se van.

## Perfiles de chapa

La lista tiene R-101, R-72, PBR y la ondulada de 7/8 in. Ningún documento público da el ancho de la última, así que usted lo escribe. {{ui:Escribir otro perfil…}} toma las medidas de cualquier otra chapa del dibujo de su proveedor y la guarda en el proyecto.

Las grecas de algunos perfiles se dibujan solo como idea, porque su documento no da todas las medidas. El panel lo dice cuando es así. El ancho útil y los largos no dependen de eso.

## Conviene saber

- Las chapas llevan su propio peso. No se suma al peso del acero.
- Todavía no se hacen los remates, los canalones ni la chapa colaborante. Las listas, los planos y el archivo IFC tampoco tienen todavía las chapas.
- De cerca, las chapas muestran sus grecas. De lejos se dibujan lisas, para que una cubierta grande gire tan rápido como el acero solo.
