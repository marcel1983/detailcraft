---
title: Uniones de un modelo importado
summary: Convierta las placas, agujeros y tornillos sueltos de un modelo IFC en conexiones que pueda editar, comprobadas para ser exactamente el mismo acero.
section: tasks
order: 33
keywords: importar, ifc, importado, unión, tornillos sueltos, placas sueltas, reconocer, convertir, conexión, convertir en conexiones, editar, correa, cartela de cortante, chapa de testa, chapas de ala, cartela, ejión de correa
from: 2cf77f1a
---

Un archivo IFC lleva las placas, los agujeros y los tornillos de una unión, pero no la regla que los creó. Así que después de importar cada uno es una pieza suelta: para cambiar un paso de tornillos habría que mover a mano cada agujero y cada tornillo. **Convertir en conexiones** encuentra las uniones que son exactamente lo que crea una de las conexiones de DetailCraft y pone esa conexión en su lugar.

## Hacerlo

1. Importe o abra el modelo, sin nada seleccionado.
2. En el panel {{ui:Propiedades}}, bajo el recuento de tornillos sueltos, elija {{ui:Convertir en conexiones}}.
3. La barra de estado dice cuántas uniones de cada tipo se hicieron. El panel lista lo que quedó suelto y por qué.

Es un paso de deshacer.

## Qué encuentra

| Conexión | Unión |
|---|---|
| [Chapa de testa](topic:end-plates) | Una placa en el extremo de la viga, atornillada a un pilar: filas uniformemente espaciadas, o en dos mitades iguales |
| [Cartela de cortante](topic:shear-tabs) | Una placa en el alma de un pilar o de una viga principal o en el ala de un pilar, una fila de tornillos a través del alma de la viga |
| [Chapas de ala](topic:flange-plates) | Una chapa en cada ala y una en el alma, todas en el pilar, la viga a escuadra en planta, a nivel o con pendiente |
| [Cartela](topic:brace-gussets) | Un tubo con una placa en su extremo, atornillado a una cartela. La cartela queda como llegó, con sus agujeros hechos por la conexión |
| [Placa de correa](topic:purlin-cleats) | Una placa en la parte superior de una viga, atornillada al costado de un tubo o perfil en U |

## Cuánto acierta

Nada se adivina. Cada conexión se hace con las medidas leídas de la unión y después se compara con ella: la placa esquina por esquina, el espesor, cada agujero y tornillo, el tamaño, la longitud y la calidad del tornillo, y dónde termina la viga. Si algo difiere en más de 1 mm, la unión se queda como estaba.

Qué puede diferir:

- Un tornillo dibujado un poco separado del acero se apoya en él, y su cabeza puede quedar en el otro lado.
- Un agujero por el que pasaba un tornillo sin tuerca se taladra.
- Los agujeros de un tubo por los que un tornillo entra en una sola pared se taladran solo en esa pared. Un archivo no siempre lo dice.
- Una viga que terminaba antes de su pilar o viga principal se dibuja hasta la línea de ese elemento. La conexión la corta de nuevo donde estaba, así que la pieza tiene la misma longitud.
- Las marcas pueden cambiar. Conserve las marcas de lo que emitió primero: [Conserve las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued).

## Después, cambiarlas

Seleccione una conexión y cambie sus ajustes como siempre. {{ui:Mismos ajustes para todas las iguales}} da sus medidas a cada conexión del mismo tipo entre las mismas dos secciones, en un solo paso; cada placa se queda en su lado.

Un tornillo une las piezas que tienen un agujero para él. El acero contra el que solo choca se deja fuera de la unión, y la [comprobación de interferencias](topic:clash-check) se lo dice.

## Qué queda suelto

Uniones con varias placas distintas de estas, otros arriostramientos, uniones de más de dos elementos, una placa que tiene otra cosa soldada, y placas con una forma que las conexiones de aquí no hacen. Se dibujan y se listan como antes: véase [Tornillos y soldaduras sueltos](topic:single-bolts-and-welds). La nota bajo los tornillos sueltos dice cuántos se quedaron, y por qué.

Los tamaños de una conexión hecha así son los que tenía el archivo, no un diseño. El proyectista los confirma.
