---
title: Placas de momento sobre una viga principal
summary: Una dos vigas en línea a través de la viga principal que está entre ellas, con una placa por encima y placas por debajo, atornilladas o soldadas en obra.
keywords: placa de momento, viga con viga, viga continua, sobre la viga principal, cubreplaca, placa de patín, voladizo, conectar
from: 4643a773
---

Dos vigas en línea llegan a una viga principal, una por cada lado. Una placa sobre la viga principal une sus patines superiores, y unas placas por debajo unen los inferiores: así la flexión pasa de una viga a la otra.

:::warning
Las medidas son un punto de partida, no un diseño. DetailCraft no revisa la resistencia de las placas, los pernos, las soldaduras ni la viga principal.
:::

## Antes de empezar

- Las dos vigas son I, a nivel y derechas, a escuadra con la viga principal y en línea, con la parte superior a la misma altura. El patín superior de la viga principal no queda más arriba que ellas.
- Cada viga tiene ya su [placa de cortante](topic:shear-tabs) o sus [ángulos de alma](topic:clip-angles) en la viga principal. Sujetan el alma y fijan dónde termina la viga y cómo se recorta. Las placas de momento los siguen.

Lo que no cabe se rechaza, con el motivo y la distancia que está mal. No se mueve nada.

## Agregarlas

1. Seleccione las dos vigas.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de momento sobre viga principal}}.

## Ajustes

- {{ui:Placas a las vigas}}: atornilladas, o soldadas en obra con filetes a lo largo de los lados de la placa y en sus extremos.
- {{ui:Bajo las vigas}}: sin placas; una a cada lado, soldada en el taller al alma de la viga principal; o una sola placa bajo la viga principal, que requiere vigas que bajen tanto como ella.
- Espesor, ancho, pernos y traslape. Las placas de abajo pueden tener su propio ancho: una placa más ancha que el patín permite soldarla en obra desde arriba.
- Las soldaduras empiezan en 0, sin decidir: los planos dicen PENDIENTE hasta que escriba la medida del ingeniero.

## Conviene saber

- Los agujeros pueden ser holgados o ranurados, y los pernos con apriete ajustado, pretensados o de deslizamiento crítico: vea [Agujeros holgados y ranurados en las conexiones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- Una placa atornillada que pasa sobre la viga principal o bajo ella se envía atornillada a la primera viga. La que se suelda en obra se envía suelta, con su propia marca.
- En el [análisis de marcos](topic:frame-analysis) los dos extremos de viga son rígidos.
- Los pernos de las placas de abajo entran desde abajo. Donde el patín inferior de la viga principal no deja lugar, entran desde arriba; donde no caben de ninguna forma, una advertencia dice a qué distancia empezarlos.
- El detalle de obra de las placas soldadas da el largo de cada soldadura y acota el traslape.
- El patín de la viga principal no se atornilla ni se suelda a la placa que pasa por encima.
- Dos vigas de distinto peralte se pueden unir con una placa a cada lado por debajo.
