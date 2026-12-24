---
title: Placas de correa
summary: Sujete una correa de tubo o perfil en U sobre la viga que cruza con una placa soldada a la parte superior de la viga y atornillada al costado de la correa.
section: tasks
order: 32
keywords: correa, placa de correa, placa de correa, correa de cubierta, viga de cubierta, par, cubierta, pendiente, vigueta, hss, tubo, perfil en U, canal, placa, conectar
from: 3bb6c9ec
---

Una placa de correa es una placa pequeña que se apoya en la parte superior de una viga, soldada a ella en el taller. En obra la correa se tiende sobre la viga y se atornilla a la placa por su costado. DetailCraft encuentra dónde descansa una correa sobre una viga, coloca la placa, taladra ambas y añade los tornillos y la soldadura.

## Dónde funciona

- La **correa** es una viga de sección de tubo rectangular, perfil en U o en Z, laminada o conformada en frío. Pasa sobre el apoyo, o termina en él.
- El **apoyo** es una viga de sección en I, en U o de tubo rectangular, a nivel, con pendiente o [curvada](topic:place-members#roll-a-member-in-several-runs-to-a-helix-or-with-ends-that-follow-the-curve). En un arco cada correa está a escuadra con la curva en el lugar donde descansa, así que cada una lleva su propio giro. Un arco hecho solo con {{ui:Curva: flecha (0 = recto)}} se toma como la línea recta entre sus extremos: marque antes {{ui:Los extremos, agujeros y conexiones siguen la curva}} en su ventana {{ui:Curva…}}.
- La correa descansa en la parte superior del apoyo y está a escuadra con su pendiente. Si no lo está, la conexión se rechaza y el mensaje da el {{ui:Giro (°)}} que hay que escribir para la correa.

## Añadir placas de correa

1. Seleccione una o más correas, o las vigas que las sostienen.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de correa}}.
3. Cada lugar donde se cruzan y no tienen placa recibe una.

{{ui:Aplicar a similares}} copia los ajustes de una placa a cada cruce libre de las mismas dos secciones.

## Ajustes

Los números con los que empieza son un punto de partida, no un cálculo.

| Ajuste | Empieza en | Significado |
|---|---|---|
| Espesor de placa, Ancho de placa, Alto de placa | 6, 100, 125 | El ancho va a lo largo de la correa, el alto hacia arriba desde la viga |
| Filas de tornillos, Paso entre filas | 2, 50 | Hacia arriba de la placa |
| Tornillos por fila, Gramil | 2, 50 | A lo largo de la correa |
| Distancia al borde (tornillos superior e inferior) | 38 | Desde la parte superior de la viga hasta los primeros tornillos |
| Taladros rasgados en la chapa, longitud | 0 | Longitud total de los taladros de la chapa, rasgados a lo largo de la correa; el ancho es el diámetro del taladro. 0 = redondos. Los taladros de la correa quedan redondos |
| Los tornillos en un tubo atraviesan | Ambas paredes | O solo la pared cercana: véase abajo |
| Placa en el lado de la correa | Cuesta abajo | La correa se apoya en la placa. Un perfil en U siempre la lleva en su parte posterior. En una Z la placa va contra el alma, bajo el ala superior; si es demasiado alta para ese hueco, aparece un aviso |

## Tornillos en un tubo

Atravesando las dos paredes, los tornillos son largos y las tuercas quedan fuera. Atravesando {{ui:Solo la pared cercana}}, son cortos, y solo esa pared se taladra en el archivo NC y en el plano. Una tuerca dentro de un tubo cerrado solo se alcanza cerca de un extremo abierto: en otro sitio hace falta un tornillo ciego o un inserto roscado. Acuérdelo con el fabricante antes de elegirlo.

## Conviene saber

- La placa pertenece al conjunto de la viga; la correa solo tiene agujeros.
- La placa acompaña a los dos elementos cuando se mueven. Si la correa ya no descansa sobre la viga, la lista de problemas lo dice.
- Una correa a más de 3 mm por encima de la viga recibe un aviso: necesita un calzo.
- DetailCraft no comprueba la resistencia, incluido el levantamiento. Los avisos usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)).
- El [análisis de pórticos](topic:frame-analysis) trabaja sobre las líneas de los elementos y no lleva carga de una correa a la viga bajo ella.
- Dos correas que terminan en la misma viga reciben cada una su placa: déles sitio, o use una correa más larga.
