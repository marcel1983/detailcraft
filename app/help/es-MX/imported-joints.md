---
title: Uniones de un modelo importado
summary: Convierta las placas, agujeros y pernos sueltos de un modelo IFC en conexiones que pueda editar, revisadas para ser exactamente el mismo acero.
section: tasks
order: 33
keywords: importar, ifc, importado, unión, pernos sueltos, placas sueltas, reconocer, convertir, conexión, convertir en conexiones, editar, larguero, placa de cortante, placa de extremo, placas de patín, placa de nudo, clip de larguero
from: 2cf77f1a
---

Un archivo IFC lleva las placas, los agujeros y los pernos de una unión, pero no la regla que los creó. Así que después de importar cada uno es una pieza suelta: para cambiar un paso de pernos habría que mover a mano cada agujero y cada perno. **Convertir en conexiones** encuentra las uniones que son exactamente lo que crea una de las conexiones de DetailCraft y pone esa conexión en su lugar.

## Hacerlo

1. Importe o abra el modelo, sin nada seleccionado.
2. En el panel {{ui:Propiedades}}, bajo el conteo de pernos sueltos, elija {{ui:Convertir en conexiones}}.
3. La barra de estado dice cuántas uniones de cada tipo se hicieron. El panel lista lo que quedó suelto y por qué.

Es un paso de deshacer.

## Qué encuentra

| Conexión | Unión |
|---|---|
| [Placa de extremo](topic:end-plates) | Una placa en el extremo de la viga, atornillada a una columna: filas uniformemente espaciadas, o en dos mitades iguales |
| [Placa de cortante](topic:shear-tabs) | Una placa en el alma de una columna o de una viga principal o en el patín de una columna, una fila de pernos a través del alma de la viga |
| [Placas de patín](topic:flange-plates) | Una placa en cada patín y una en el alma, todas en la columna, la viga a escuadra en planta, a nivel o inclinada |
| [Placa de nudo](topic:brace-gussets) | Un tubo con una placa en su extremo, atornillado a una placa de nudo. La placa de nudo queda como llegó, con sus agujeros hechos por la conexión |
| [Placa de larguero](topic:purlin-cleats) | Una placa en la parte superior de una viga, atornillada al costado de un tubo o canal |

## Cuánto acierta

Nada se adivina. Cada conexión se hace con las medidas leídas de la unión y después se compara con ella: la placa esquina por esquina, el espesor, cada agujero y perno, el tamaño, la longitud y el grado del perno, y dónde termina la viga. Si algo difiere en más de 1 mm, la unión se queda como estaba.

Qué puede diferir:

- Un perno dibujado un poco separado del acero se apoya en él, y su cabeza puede quedar en el otro lado.
- Un agujero por el que pasaba un perno sin tuerca se taladra.
- Los agujeros de un tubo por los que un perno entra en una sola pared se taladran solo en esa pared. Un archivo no siempre lo dice.
- Una viga que terminaba antes de su columna o viga principal se dibuja hasta la línea de ese miembro. La conexión la corta de nuevo donde estaba, así que la pieza tiene la misma longitud.
- Las marcas pueden cambiar. Conserve las marcas de lo que emitió primero: [Conserve las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued).

## Después, cambiarlas

Seleccione una conexión y cambie sus ajustes como siempre. {{ui:Mismos ajustes para todas las iguales}} da sus medidas a cada conexión del mismo tipo entre las mismas dos secciones, en un solo paso; cada placa se queda en su lado.

Un perno une las piezas que tienen un agujero para él. El acero contra el que solo choca se deja fuera de la unión, y la [revisión de interferencias](topic:clash-check) se lo dice.

## Qué queda suelto

Uniones con varias placas distintas de estas, otros contravientos, uniones de más de dos miembros, una placa que tiene otra cosa soldada, y placas con una forma que las conexiones de aquí no hacen. Se dibujan y se listan como antes: véase [Pernos y soldaduras sueltos](topic:single-bolts-and-welds). La nota bajo los pernos sueltos dice cuántos se quedaron, y por qué.

Los tamaños de una conexión hecha así son los que tenía el archivo, no un diseño. El proyectista los confirma.
