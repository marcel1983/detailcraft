---
title: Crear planos de taller
summary: Una hoja por marca de pieza, creadas todas a la vez: vista previa de cualquiera y descarga de una hoja o de todo el juego en PDF, en A4 a A0, ANSI B a E o un tamaño personalizado, con agujeros, rebajes, cotas y cajetín.
keywords: plano de taller, planos de taller, todas las piezas, lote, juego completo, plano de una pieza, plano de fabricación, pdf, plano de detalle, plano de pieza, imprimir
from: 69454753
---

DetailCraft crea una hoja por marca de pieza, para cada viga, pilar, diagonal y placa del modelo, todas a la vez: no necesita seleccionarlas una a una. Las piezas idénticas comparten marca, y por tanto comparten hoja. Las hojas se generan en el momento a partir del modelo; no se guardan ni se editan.

## Crear el juego completo

1. Elija {{ui:Plano de taller}} en el grupo {{ui:Salida}}. No hace falta seleccionar nada. Con una pieza seleccionada, la ventana se abre en la hoja de esa pieza. En el panel {{ui:Propiedades}} el mismo botón se llama {{ui:Plano de taller}} para los elementos y {{ui:Plano de la placa}} para las uniones.
2. Se abre una vista previa, titulada con la marca de pieza, por ejemplo "Plano de taller b1". La primera lista junto al título contiene cada marca de pieza con su perfil, longitud y cantidad: elija una para ver su hoja. La segunda lista cambia el tamaño de la hoja; el juego completo se vuelve a generar con él (véase [Planos generales y de conjunto](topic:drawings#choose-the-sheet-size)).
3. Elija {{ui:Descargar todo}} (el botón muestra el número de hojas) para obtener un PDF con una página por marca de pieza, `<name> Shop drawings.pdf`. Cada hoja indica "Hoja 3 de 42" en su cajetín. O elija {{ui:Descargar PDF}} para la hoja que está viendo, `<name> <mark>.pdf`.
4. Cierre la vista previa con la × o con {{key:Esc}}.

Si {{ui:Plano de taller}} está atenuado, el modelo todavía no tiene piezas.

## Emitir un plano de pieza

Un plano de pieza se emite como una hoja del juego de planos ([Emitir planos y revisiones](topic:drawings#issue-drawings-and-revisions)), desde la barra sobre la vista previa: {{ui:Emitir esta hoja}}, o {{ui:Emitir las hojas modificadas}} para todos los planos de pieza que han cambiado desde su última emisión. La primera emisión es la revisión A, luego B, C, etc.

- El cajetín muestra la marca con su revisión, por ejemplo "p5  rev B". La lista de marcas de pieza indica qué planos están emitidos y cuáles necesitan reemisión.
- Un plano cuenta como cambiado cuando cambia lo que se dibuja: un taladro, una longitud, un rebaje, una cota. La fecha y el número de hojas no cuentan.
- Al emitirlo se fija su marca de pieza ([Fijar las marcas de lo emitido](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- Sus emisiones van en el mismo registro que las de las demás hojas, así que aparecen en Emisiones y revisiones y en el campo de revisión del archivo KISS.
- {{ui:Como se emitió}} muestra y descarga cada emisión tal como se imprimió ([Ver e imprimir una hoja como se emitió](topic:drawings#see-and-print-a-sheet-as-it-was-issued)).

## Qué hay en la hoja

Para un perfil en I:

- **Alzado**, mirando el alma: la pieza con sus rebajes, los agujeros del alma como círculos y los agujeros de las alas como líneas ocultas (de trazos).
- **Planta del ala superior**, vista desde arriba, cuando alguna ala tiene agujeros. Los agujeros del ala inferior se muestran en trazos.
- **Sección** a través del perfil.
- **Cotas:** posiciones de los agujeros encadenadas a lo largo de la pieza más la longitud total, alturas de los agujeros del alma, el gramil y las medidas de los rebajes.
- **Lista de agujeros:** cada grupo de agujeros, por ejemplo "8 x Ø22 en el ala superior".
- **Soldadura**, cuando la pieza tiene placas soldadas.
- **Contraflecha**, en una [viga que la lleva](topic:place-members#camber-a-beam): la nota en mayúsculas, y un croquis pequeño si cabe en la hoja. Las vistas muestran la viga recta.
- **Cajetín:** marca de pieza, marca de conjunto, perfil, material, longitud, cantidad, peso unitario y total, nombre del modelo y fecha.

Para un perfil en U, un angular o un perfil hueco, la hoja es la misma, mirando el alma o el lateral: las paredes de un tubo son líneas ocultas (de trazos), y la sección da el espesor de pared.

Para una chapa: la cara de la chapa con sus taladros, y su borde como sección. Un extremo cortado en ángulo se dibuja a lo ancho de la cara, con lo que le falta a cada esquina para llegar al extremo; si el corte va en el espesor, se ve la arista que queda más atrás. Una nota da los dos ángulos.

## Escalas

La escala se elige de una lista (de 1:1 a 1:200) para que la pieza quepa en la hoja. Una pieza larga y poco profunda quedaría demasiado fina para leerse a una sola escala, así que cuando el canto saldría con menos de 30 mm en papel, el canto se dibuja a una escala mayor que la longitud. El título de la vista lo indica, por ejemplo "longitud 1:20, canto 1:5 (no a una sola escala; mandan las cotas)". Lea siempre las medidas en las cotas, no midiendo la hoja.

## Conviene saber

- Para cortar una sección de la pieza, ampliar un detalle o añadir una vista, vea [Cortar una sección, ampliar un detalle o añadir una vista](topic:drawings#cut-a-section-enlarge-a-detail-or-add-a-view).
- La cantidad es el número de piezas con esa marca en el modelo. Las marcas pueden renumerarse tras un cambio; véase [Comprobar marcas y la lista de materiales](topic:marks-and-bom).
- Cada hoja es una sola pieza. La hoja de una placa lleva los símbolos de sus soldaduras; la de un elemento da su soldadura como texto. Cuando las chapas de una misma marca llevan soldaduras distintas, la hoja de la chapa da las de cada conjunto; la de un elemento avisa de que no son iguales. Los planos de conjunto y los planos de disposición general están en [Planos](topic:drawings). La hoja no se puede editar ni anotar en DetailCraft. Para anotarla, abra el PDF en una aplicación de anotación de PDF, como MarkupCraft.
- El cajetín dice "Versión de laboratorio de DetailCraft — milímetros".
- El texto usa la fuente estándar Helvetica de PDF. Los caracteres fuera del conjunto de Europa occidental se imprimen como "?", y la barra de estado los cuenta.

## Imprimir

Abra el PDF descargado en su visor de PDF e imprímalo al 100 % (sin "ajustar a la página") en papel del tamaño elegido si quiere que se mantengan las escalas indicadas. En una hoja más pequeña, escálela y confíe en las cotas.
