---
title: Poner una placa con pernos en el concreto
summary: Sostenga el extremo de una viga en una placa de acero colada en un muro, viga o zapata de concreto, con pernos de cabeza y una placa de cortante, con sus planos, su lista para la formaleta y su revisión de resistencia.
keywords: placa embebida, placa ahogada, inserto, pernos de cabeza, muro de concreto, placa de cortante, ménsula, formaleta, cimbra, plano de colocación
from: 72c8c85a
---

Una placa embebida es una placa de acero que está en la formaleta antes de colar el concreto. La sostienen pernos de cabeza en su espalda. Su cara queda al ras del concreto, y la viga se une a ella después.

:::warning
Los tamaños son para empezar, no un diseño. [Revíselos](topic:embedded-plates#check-its-strength) con las fuerzas de su ingeniero.
:::

## Agregar una

1. Dibuje una viga a nivel o una ménsula corta hasta la cara del concreto. Su extremo debe estar libre: sin columna, viga ni otra conexión ahí.
2. Seleccione la viga y elija {{ui:Placa embebida}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Elija {{ui:Qué sostiene}}: una placa de cortante con pernos, o la pieza misma, soldada todo alrededor en obra.
4. Defina la placa, los pernos y los agujeros para la formaleta en el panel {{ui:Propiedades}}.

La cara del concreto está en el extremo de la línea de la viga. Si no es así, dé la distancia en {{ui:Cara del concreto, desde el extremo de la línea de la viga}}.

No necesita tener el concreto en el modelo. La placa no dice nada de las varillas que puede encontrar en el muro: vea los planos de concreto.

DetailCraft avisa cuando los pernos están muy juntos, muy cerca del borde o fuera de la placa, cuando la placa es delgada para sus pernos, y cuando un agujero topa con un perno o con la placa de cortante. Nada se mueve.

## Sus planos y listas

- La placa con sus pernos y su placa de cortante es una pieza propia: tiene su marca, su plano de ensamble y su plano de pieza, porque va a la obra antes que el acero.
- La hoja **Placas embebidas** es para quien las coloca en la formaleta. Muestra cada tipo de frente y de lado, y enumera dónde va cada una: eje, nivel y hacia dónde mira.
- Los pernos están en la lista de materiales, KISS, IFC y STEP. SDNF, CIS/2 y USD llevan la placa sin ellos, y lo dicen.
- En el [análisis del pórtico](topic:frame-analysis) la placa es un apoyo que no se mueve.

La placa está en la [fase](topic:phases) de su viga. Para enviar las placas antes, póngalas en un [lote](topic:production) propio.

## Revisar su resistencia

1. Seleccione la placa y agregue un caso de carga en {{ui:Revisión de resistencia, AISC 360-22}}.
2. Presione {{ui:Revisar las anclas en el concreto}} y dé la resistencia del concreto, su espesor y las distancias del centro de la placa a sus bordes. Izquierda y derecha son viendo el concreto de frente.
3. Lea la tabla. Tiene la placa de cortante, sus pernos y soldadura, la flexión de la placa entre sus pernos, y los pernos de cabeza y el concreto según ACI 318 capítulo 17.

{{ui:Proponer tamaños}} prueba pernos más numerosos, largos y gruesos, y una placa más grande y gruesa. Lo demás está en [Revisar las anclas en el concreto](topic:anchors-in-concrete).

## Lo que no hace

- Varillas corrugadas en lugar de pernos.
- Una viga inclinada, o que llega en ángulo al concreto.
- Una placa empujada hacia el concreto: su presión en el concreto sale sin revisar.
- Una placa que sostiene dos piezas.
