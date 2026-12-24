---
title: Placas de momento sobre una jácena
summary: Una dos vigas en línea a través de la jácena que está entre ellas, con una placa por encima y placas por debajo, atornilladas o soldadas en obra.
keywords: placa de momento, viga con viga, viga continua, sobre la jácena, cubreplaca, chapa de ala, voladizo, conectar
from: 4643a773
---

Dos vigas en línea llegan a una jácena, una por cada lado. Una placa sobre la jácena une sus alas superiores, y unas placas por debajo unen las inferiores: así la flexión pasa de una viga a la otra.

:::warning
Las medidas son un punto de partida, no un diseño. DetailCraft no revisa la resistencia de las placas, los tornillos, las soldaduras ni la jácena.
:::

## Antes de empezar

- Las dos vigas son I, a nivel y derechas, a escuadra con la jácena y en línea, con la parte superior a la misma altura. El ala superior de la jácena no queda más arriba que ellas.
- Cada viga tiene ya su [cartela de cortante](topic:shear-tabs) o sus [ángulos de alma](topic:clip-angles) en la jácena. Sujetan el alma y fijan dónde termina la viga y cómo se recorta. Las placas de momento los siguen.

Lo que no cabe se rechaza, con el motivo y la distancia que está mal. No se mueve nada.

## Añadirlas

1. Seleccione las dos vigas.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de momento sobre jácena}}.

## Ajustes

- {{ui:Placas a las vigas}}: atornilladas, o soldadas en obra con soldaduras en ángulo a lo largo de los lados de la placa y en sus extremos.
- {{ui:Bajo las vigas}}: sin placas; una a cada lado, soldada en el taller al alma de la jácena; o una sola placa bajo la jácena, que requiere vigas que bajen tanto como ella.
- Espesor, ancho, tornillos y traslape. Las placas de abajo pueden tener su propio ancho: una placa más ancha que el ala permite soldarla en obra desde arriba.
- Las soldaduras empiezan en 0, sin decidir: los planos dicen PENDIENTE hasta que escriba la medida del ingeniero.

## Conviene saber

- Los taladros pueden ser holgados o rasgados, y los tornillos con apriete ajustado, pretensados o de deslizamiento crítico: consulte [Taladros holgados y rasgados en las uniones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- Una placa atornillada que pasa sobre la jácena o bajo ella se envía atornillada a la primera viga. La que se suelda en obra se envía suelta, con su propia marca.
- En el [análisis de pórticos](topic:frame-analysis) los dos extremos de viga son rígidos.
- Los tornillos de las placas de abajo entran desde abajo. Donde el ala inferior de la jácena no deja sitio, entran desde arriba; donde no caben de ninguna forma, un aviso indica a qué distancia empezarlos.
- El detalle de obra de las placas soldadas da la longitud de cada soldadura y acota el traslape.
- El ala de la jácena no se atornilla ni se suelda a la placa que pasa por encima.
- Dos vigas de distinto canto se pueden unir con una placa a cada lado por debajo.
