---
title: Poner una placa con pernos en el hormigón
summary: Sostenga el extremo de una viga en una placa de acero puesta en un muro, viga o zapata de hormigón, con pernos conectadores y una chapa de cortante, con sus planos, su lista para el encofrado y su comprobación de resistencia.
keywords: placa embebida, placa ahogada, inserto, pernos conectadores, muro de hormigón, chapa de cortante, ménsula, encofrado, plano de colocación
from: 72c8c85a
---

Una placa embebida es una placa de acero que está en el encofrado antes de verter el hormigón. La sostienen pernos conectadores en su espalda. Su cara queda al ras del hormigón, y la viga se une a ella después.

:::warning
Los tamaños son para empezar, no un diseño. [Compruébelos](topic:embedded-plates#check-its-strength) con las fuerzas de su ingeniero.
:::

## Añadir una

1. Dibuje una viga a nivel o una ménsula corta hasta la cara del hormigón. Su extremo debe estar libre: sin pilar, viga ni otra unión ahí.
2. Seleccione la viga y elija {{ui:Placa embebida}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Elija {{ui:Qué sostiene}}: una chapa de cortante con tornillos, o la pieza misma, soldada todo alrededor en obra.
4. Defina la placa, los pernos y los taladros para el encofrado en el panel {{ui:Propiedades}}.

La cara del hormigón está en el extremo de la línea de la viga. Si no es así, dé la distancia en {{ui:Cara del hormigón, desde el extremo de la línea de la viga}}.

No necesita tener el hormigón en el modelo. La placa no dice nada de las barras que puede encontrar en el muro: vea los planos de hormigón.

DetailCraft avisa cuando los pernos están muy juntos, muy cerca del borde o fuera de la placa, cuando la placa es delgada para sus pernos, y cuando un taladro topa con un perno o con la chapa de cortante. Nada se mueve.

## Sus planos y listas

- La placa con sus pernos y su chapa de cortante es una pieza propia: tiene su marca, su plano de conjunto y su plano de pieza, porque va a la obra antes que el acero.
- La hoja **Placas embebidas** es para quien las coloca en el encofrado. Muestra cada tipo de frente y de lado, y enumera dónde va cada una: eje, nivel y hacia dónde mira.
- Los pernos están en la lista de materiales, KISS, IFC y STEP. SDNF, CIS/2 y USD llevan la placa sin ellos, y lo dicen.
- En el [análisis del pórtico](topic:frame-analysis) la placa es un apoyo que no se mueve.

La placa está en la [fase](topic:phases) de su viga. Para enviar las placas antes, póngalas en un [lote](topic:production) propio.

## Comprobar su resistencia

1. Seleccione la placa y añada un caso de carga en {{ui:Comprobación de resistencia, AISC 360-22}}.
2. Pulse {{ui:Comprobar los anclajes en el hormigón}} y dé la resistencia del hormigón, su espesor y las distancias del centro de la placa a sus bordes. Izquierda y derecha son viendo el hormigón de frente.
3. Lea la tabla. Tiene la chapa de cortante, sus tornillos y soldadura, la flexión de la placa entre sus pernos, y los pernos conectadores y el hormigón según ACI 318 capítulo 17.

{{ui:Proponer tamaños}} prueba pernos más numerosos, largos y gruesos, y una placa más grande y gruesa. Lo demás está en [Comprobar los anclajes en el hormigón](topic:anchors-in-concrete).

## Lo que no hace

- Barras corrugadas en lugar de pernos.
- Una viga inclinada, o que llega en ángulo al hormigón.
- Una placa empujada hacia el hormigón: su presión en el hormigón sale sin comprobar.
- Una placa que sostiene dos piezas.
