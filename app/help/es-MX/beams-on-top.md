---
title: Viga sobre columna y asiento de joist
summary: Pase una viga sobre una columna con una placa de tapa y atiesadores en la viga, y ponga a un joist su asiento sobre una viga, atornillado o soldado en obra.
section: tasks
order: 32
keywords: placa de tapa, viga sobre columna, viga continua, extremo de columna, atiesadores, joist, vigueta de alma abierta, asiento de joist, asiento, apoyo, SJI, techo, conectar
from: 505dfe96
---

Dos conexiones para acero que descansa sobre otro acero: una viga que sigue de largo sobre una **columna**, y un **joist** sobre una viga. Las dos empiezan con medidas que quedan con las dos piezas. Son un punto de partida, no un diseño.

## Una viga sobre una columna

Una placa cierra el extremo superior de la columna, soldada a ella en el taller, y el patín inferior de la viga se atornilla a la placa en obra. Donde empuja la columna van placas entre los patines de la viga.

1. Dibuje la columna hasta la viga, o metida en ella: DetailCraft la corta bajo la placa.
2. Seleccione las columnas, las vigas o todas. Ctrl+A selecciona todo el modelo.
3. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Viga sobre columna}}.

- La **columna** está a plomo: un perfil I, un canal, o un tubo cuadrado, rectangular o redondo.
- La **viga** es un perfil I con el alma a plomo, a nivel o inclinada. Con pendiente, la placa sigue a la viga y el extremo de la columna se corta igual.
- La viga tiene que seguir de largo a los dos lados de la columna. Si termina sobre ella, seleccione las dos.

| Ajuste | Significado |
|---|---|
| {{ui:Filas de pernos a cada lado de la columna}} | Dos pernos en cada fila, uno a cada lado del alma de la viga |
| {{ui:Entre las primeras filas, sobre la columna}} | De la fila de un lado de la columna a la del otro. Debe dejar lugar para las arandelas y la soldadura: si no, el mensaje da la medida que sí queda |
| {{ui:Atiesadores en la viga}} | Ninguno, un par sobre el centro de la columna, o dos pares, en línea con sus patines o sus paredes |

**Lo que debe ver el ingeniero.** No se revisa la resistencia de la unión. Tampoco qué impide que la viga se voltee de lado sobre la columna: ahí su patín inferior está en compresión y necesita arriostramiento. El [análisis del marco](topic:frame-analysis) toma la viga como una sola pieza sobre la columna, y el extremo superior de la columna como libre de girar bajo ella. Si su ingeniero cuenta con que esa unión sea rígida, indique en el análisis ese extremo de la columna.

## Un asiento de joist

Dos ángulos cortos, espalda con espalda, con la cuerda superior del joist entre ellos. En el taller se sueldan a la cuerda; en obra se atornillan o se sueldan a la viga.

1. Dibuje la cuerda superior del joist sobre la viga, o que termine en ella, con el hueco del asiento debajo. La cuerda es un ángulo doble con las alas planas arriba, una te o un tubo rectangular.
2. Seleccione las cuerdas o las vigas. Ctrl+A selecciona todo el modelo.
3. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Asiento de joist}}.

La viga es un perfil I, un canal o un tubo rectangular. Sobre un tubo el asiento solo puede ir soldado. El joist puede llevar pendiente, hasta 1 en 2.5: los ángulos quedan a nivel sobre la viga y la cuerda los cruza con su pendiente.

Los pernos del asiento quedan bajo la cuerda del joist, así que se aprietan por la tuerca, debajo del patín de la viga.

Un ángulo doble se dibuja con las alas planas abajo. Para una cuerda superior ponga su {{ui:Rotación (°)}} en 180. El mensaje lo dice cuando están al revés.

| Ajuste | Significado |
|---|---|
| {{ui:Asiento a la viga}} | Atornillado, o soldado en obra |
| {{ui:Ángulos del asiento}} | Un asiento nuevo toma el ángulo más chico que llega de la viga a la cuerda |
| {{ui:Largo del asiento}} | A lo largo del joist, con su centro sobre el de la viga. Si el joist termina en la viga, el asiento termina con él, o a la distancia de {{ui:Asiento metido desde el extremo del joist}} |

DetailCraft compara el asiento con lo mínimo que pide SJI 100-2015 según su altura: cuánto apoya en la viga (Tabla 5.4-1), y sus pernos o su soldadura de obra (Tabla 5.7-1). Dice qué falta. No calcula la resistencia del asiento ni diseña el joist: eso lo hace su fabricante.

## En los planos

Cada una tiene su detalle en la hoja de conexiones de campo: la placa de tapa vista de lado y desde arriba, con sus pernos acotados, y el asiento a lo largo del joist y en corte. La placa va con el ensamble de la columna, los atiesadores con el de la viga y el asiento con el del joist.
