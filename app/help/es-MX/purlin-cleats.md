---
title: Placas de larguero
summary: Sujete un larguero de tubo, canal o Z sobre la viga que cruza con una placa soldada a la parte superior de la viga y atornillada al costado del larguero.
section: tasks
order: 32
keywords: larguero, placa de larguero, correa, larguero de cubierta, viga de cubierta, par, cubierta, pendiente, vigueta, hss, tubo, canal, perfil C, placa, conectar
from: 3bb6c9ec
---

Una placa de larguero es una placa pequeña que se apoya en la parte superior de una viga, soldada a ella en el taller. En obra el larguero se tiende sobre la viga y se atornilla a la placa por su costado. DetailCraft encuentra dónde descansa un larguero sobre una viga, coloca la placa, taladra ambas y agrega los pernos y la soldadura.

## Dónde funciona

- El **larguero** es una viga de sección de tubo rectangular, canal o Z, laminada o formada en frío. Pasa sobre el soporte, o termina en él.
- El **soporte** es una viga de sección en I, canal o tubo rectangular, a nivel, inclinada o [rolada en curva](topic:place-members#roll-a-member-in-several-runs-to-a-helix-or-with-ends-that-follow-the-curve). En un arco cada larguero está a escuadra con la curva en el lugar donde descansa, así que cada uno lleva su propia rotación. Un arco hecho solo con {{ui:Curva: flecha (0 = recto)}} se toma como la línea recta entre sus extremos: marque antes {{ui:Los extremos, agujeros y conexiones siguen la curva}} en su ventana {{ui:Curva…}}.
- El larguero descansa en la parte superior del soporte y está a escuadra con su pendiente. Si no lo está, la conexión se rechaza y el mensaje da la {{ui:Rotación (°)}} que hay que escribir para el larguero.

## Agregar placas de larguero

1. Seleccione uno o más largueros, o las vigas que los sostienen.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de larguero}}.
3. Cada lugar donde se cruzan y no tienen placa recibe una.

{{ui:Aplicar a similares}} copia los ajustes de una placa a cada cruce libre de las mismas dos secciones.

## Ajustes

Los números con los que empieza son un punto de partida, no un diseño.

| Ajuste | Empieza en | Significado |
|---|---|---|
| Espesor de placa, Ancho de placa, Alto de placa | 6, 100, 125 | El ancho va a lo largo del larguero, el alto hacia arriba desde la viga |
| Filas de pernos, Paso entre filas | 2, 50 | Hacia arriba de la placa |
| Pernos por fila, Gramil | 2, 50 | A lo largo del larguero |
| Distancia al borde (pernos superior e inferior) | 38 | Desde la parte superior de la viga hasta los primeros pernos |
| Agujeros ranurados en la placa, largo | 0 | Largo total de los agujeros de la placa, ranurados a lo largo del larguero; el ancho es el diámetro del agujero. 0 = redondos. Los agujeros del larguero quedan redondos |
| Los pernos en un tubo atraviesan | Ambas paredes | O solo la pared cercana: véase abajo |
| Placa en el lado del larguero | Cuesta abajo | El larguero se apoya en la placa. Un canal siempre la lleva en su parte posterior. En una Z la placa va contra el alma, bajo el patín superior; si es demasiado alta para ese espacio, sale una advertencia |

## Pernos en un tubo

Atravesando las dos paredes, los pernos son largos y las tuercas quedan fuera. Atravesando {{ui:Solo la pared cercana}}, son cortos, y solo esa pared se taladra en el archivo NC y en el plano. Una tuerca dentro de un tubo cerrado solo se alcanza cerca de un extremo abierto: en otro sitio hace falta un perno ciego o un inserto roscado. Acuérdelo con el fabricante antes de elegirlo.

## Conviene saber

- La placa pertenece al ensamblaje de la viga; el larguero solo tiene agujeros.
- La placa acompaña a los dos miembros cuando se mueven. Si el larguero ya no descansa sobre la viga, la lista de problemas lo dice.
- Un larguero a más de 3 mm por encima de la viga recibe una advertencia: necesita un suplemento.
- DetailCraft no revisa la resistencia, incluido el levantamiento. Las advertencias usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)).
- El [análisis de marcos](topic:frame-analysis) trabaja sobre las líneas de los miembros y no lleva carga de un larguero a la viga bajo él.
- Dos largueros que terminan en la misma viga reciben cada uno su placa: déles espacio, o use un larguero más largo.
