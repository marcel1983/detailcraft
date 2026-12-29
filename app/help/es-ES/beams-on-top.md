---
title: Viga sobre pilar y asiento de vigueta de celosía
summary: Pase una viga sobre un pilar con una placa de tapa y rigidizadores en la viga, y ponga a una vigueta de celosía su asiento sobre una viga, atornillado o soldado en obra.
section: tasks
order: 32
keywords: placa de tapa, viga sobre pilar, viga continua, cabeza de pilar, rigidizadores, joist, vigueta de celosía, asiento, apoyo, SJI, cubierta, conectar
from: 505dfe96
---

Dos uniones para acero que descansa sobre otro acero: una viga que sigue de largo sobre un **pilar**, y una **vigueta de celosía** (joist) sobre una viga. Las dos empiezan con medidas que quedan con las dos piezas. Son un punto de partida, no un diseño.

## Una viga sobre un pilar

Una placa cierra el extremo superior del pilar, soldada a él en el taller, y el ala inferior de la viga se atornilla a la placa en obra. Donde empuja el pilar van placas entre las alas de la viga.

1. Dibuje el pilar hasta la viga, o metido en ella: DetailCraft lo corta bajo la placa.
2. Seleccione los pilares, las vigas o ambos. Ctrl+A selecciona todo el modelo.
3. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Viga sobre pilar}}.

- El **pilar** está a plomo: un perfil en I, un perfil en U, o un tubo cuadrado, rectangular o redondo.
- La **viga** es un perfil en I con el alma a plomo, a nivel o inclinada. Con pendiente, la placa sigue a la viga y el extremo del pilar se corta igual.
- La viga tiene que seguir de largo a los dos lados del pilar. Si termina sobre él, seleccione los dos.

| Ajuste | Significado |
|---|---|
| {{ui:Filas de tornillos a cada lado del pilar}} | Dos tornillos en cada fila, uno a cada lado del alma de la viga |
| {{ui:Entre las primeras filas, sobre el pilar}} | De la fila de un lado del pilar a la del otro. Debe dejar lugar para las arandelas y la soldadura: si no, el mensaje da la medida que sí queda |
| {{ui:Rigidizadores en la viga}} | Ninguno, un par sobre el centro del pilar, o dos pares, en línea con sus alas o sus paredes |

**Lo que debe ver el ingeniero.** No se comprueba la resistencia de la unión. Tampoco qué impide que la viga vuelque sobre el pilar: ahí su ala inferior está comprimida y necesita arriostramiento. El [análisis del pórtico](topic:frame-analysis) toma la viga como una sola pieza sobre el pilar, y el extremo superior del pilar como libre de girar bajo ella. Si su ingeniero cuenta con que esa unión sea rígida, indique en el análisis ese extremo del pilar.

## Un asiento de vigueta

Dos angulares cortos, espalda con espalda, con el cordón superior de la vigueta entre ellos. En el taller se sueldan al cordón; en obra se atornillan o se sueldan a la viga.

1. Dibuje el cordón superior de la vigueta sobre la viga, o que termine en ella, con el hueco del asiento debajo. El cordón es un angular doble con las alas planas arriba, una te o un tubo rectangular.
2. Seleccione los cordones o las vigas. Ctrl+A selecciona todo el modelo.
3. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Asiento de vigueta de celosía}}.

La viga es un perfil en I, un perfil en U o un tubo rectangular. Sobre un tubo el asiento solo puede ir soldado. La vigueta puede llevar pendiente, hasta 1 en 2,5: los angulares quedan a nivel sobre la viga y el cordón los cruza con su pendiente.

Los tornillos del asiento quedan bajo el cordón de la vigueta, así que se aprietan por la tuerca, debajo del ala de la viga.

Un angular doble se dibuja con las alas planas abajo. Para un cordón superior ponga su {{ui:Giro (°)}} en 180. El mensaje lo dice cuando están al revés.

| Ajuste | Significado |
|---|---|
| {{ui:Asiento a la viga}} | Atornillado, o soldado en obra |
| {{ui:Angulares del asiento}} | Un asiento nuevo toma el angular más pequeño que llega de la viga al cordón |
| {{ui:Largo del asiento}} | A lo largo de la vigueta, con su centro sobre el de la viga. Si la vigueta termina en la viga, el asiento termina con ella, o a la distancia de {{ui:Asiento retirado del extremo de la vigueta}} |

DetailCraft compara el asiento con lo mínimo que pide SJI 100-2015 según su altura: cuánto apoya en la viga (Tabla 5.4-1), y sus tornillos o su soldadura de obra (Tabla 5.7-1). Dice qué falta. No comprueba la resistencia del asiento ni calcula la vigueta: eso lo hace su fabricante.

## En los planos

Cada una tiene su detalle en la hoja de uniones de obra: la placa de tapa vista de lado y desde arriba, con sus tornillos acotados, y el asiento a lo largo de la vigueta y en corte. La placa va con el conjunto del pilar, los rigidizadores con el de la viga y el asiento con el de la vigueta.
