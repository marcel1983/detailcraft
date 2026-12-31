---
title: Placa de sombrero, viga sobre columna y asiento de joist
summary: Cierre el extremo superior de una columna con una placa, pase una viga sobre una columna con una placa de tapa y atiesadores en la viga, y ponga a un joist su asiento sobre una viga, atornillado o soldado en obra.
section: tasks
order: 32
keywords: placa de sombrero, placa de tapa, cerrar columna, tapa de poste, sobreancho, placa inclinada, ventilación, drenaje, viga sobre columna, viga continua, extremo de columna, atiesadores, joist, vigueta de alma abierta, asiento de joist, asiento, apoyo, SJI, techo, conectar
from: 39d15593
---

Tres conexiones para la parte de arriba del acero: una placa en una **columna** sin nada encima, una viga que sigue de largo sobre una **columna**, y un **joist** sobre una viga. Cada una empieza con medidas que quedan con las piezas. Son un punto de partida, no un diseño.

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

## Una columna sin nada encima

Una placa cierra el extremo superior de una columna que no carga nada ahí: un poste de marquesina, una columna que se continuará después, un tubo al que no debe entrarle agua. Se suelda a la columna en el taller.

1. Seleccione una o varias columnas. Ctrl+A selecciona todo el modelo.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placa de sombrero}}.

- **Perfiles:** perfiles I, canales, tes, ángulos sencillos y dobles, tubos rectangulares y redondos, y perfiles C y Z formados en frío. La columna puede estar inclinada. La placa va en su extremo superior, sin importar cuál extremo se dibujó primero.
- **Dónde va:** donde ninguna viga pasa sobre la columna, no hay una placa encima y ninguna otra conexión ni columna usa ese extremo. La barra de estado dice por qué una columna se queda sin placa. Un poste dibujado como viga o contraviento no cuenta: cambie su tipo a columna.
- **Medidas:** nunca se escriben. Son el contorno de la columna donde la placa la corta, más el {{ui:Sobreancho por lado}}, y cambian con el perfil. En un ángulo, un canal, una te o un ángulo doble la placa se centra en ese contorno, no en la línea de la columna.

Una placa nueva tiene 10 mm de espesor, 10 mm de sobreancho y un filete de 6 mm todo alrededor. Con 0 de sobreancho el filete por fuera de la columna no tiene lugar, y una advertencia lo dice.

| Ajuste | Significado |
|---|---|
| {{ui:El extremo dibujado es}} | {{ui:La cara superior de la placa}}: la columna se corta bajo la placa. {{ui:El final del acero}}: la columna termina donde la dibujó y la placa va arriba. Con pendiente, esto se mide en la línea de la columna: un lado queda más alto y el otro más bajo. Con {{ui:Como el corte del extremo de la columna}}, la cara superior de la placa, o el acero, queda en el plano del corte, y su lado más alto llega al extremo dibujado |
| {{ui:Inclinación de la placa}} | {{ui:A escuadra con la columna}}, {{ui:Como el corte del extremo de la columna}} o {{ui:Indicada aquí}} |
| {{ui:Agujero de ventilación o drenaje}} | Solo en tubos: su diámetro, y su lugar desde el centro del tubo, a lo largo del peralte y a lo ancho. Un agujero que no queda dentro del tubo no se hace |
| {{ui:Agujeros de pernos a lo largo del peralte}} | Agujeros para algo que se atornillará después, con su separación y su diámetro. No se ponen pernos. Una advertencia dice cuándo un agujero queda cerca del borde de la placa, o sobre la columna o su soldadura |

### Una placa inclinada

- **Como el corte del extremo de la columna:** la placa queda en el plano del [corte de extremo](topic:end-cuts) que la columna tiene arriba, y se mueve con él cuando usted cambia el corte.
- **Indicada aquí:** escriba {{ui:Pendiente desde el nivel}}, en grados o por ciento, y elija el lado en {{ui:Baja hacia}}. 0 es una placa a nivel, también en una columna inclinada. La placa corta la columna. La dirección es la del modelo: solo gira cuando usted gira o refleja la columna. {{ui:Bajo el extremo dibujado}} baja la placa por la columna.
- **De una viga o un plano:** en {{ui:Tomar la pendiente de}}, elija un nivel o un plano con nombre y {{ui:Usar este plano}}, o elija {{ui:Una viga que yo elija con clic}} y haga clic en ella. La cara superior de la placa queda entonces en ese plano o contra la cara inferior de esa viga. Se toma una sola vez: si la viga o el plano se mueve, tome la pendiente otra vez.

El sobreancho es igual en todos los lados, así que una placa con pendiente es más larga, y una con pendiente en los dos sentidos no es un rectángulo. No se acepta a más de 60° de la escuadra con la columna. A más de 30° una advertencia dice que un filete común no queda en el lado agudo.

Si después se pone una viga sobre la columna, la placa se queda y una advertencia lo dice. En ese extremo, {{ui:Viga sobre columna}} puede entonces tomar su lugar.

**Lo que debe ver el ingeniero.** No se calcula la resistencia de esta placa ni de su soldadura.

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

La viga sobre una columna y el asiento de joist tienen su detalle en la hoja de conexiones de campo: la placa de tapa vista de lado y desde arriba, con sus pernos acotados, y el asiento a lo largo del joist y en corte. La placa va con el ensamble de la columna, los atiesadores con el de la viga y el asiento con el del joist.

La placa de una columna sin nada encima es trabajo de taller: está en el plano de ensamble de la columna, con su soldadura, y tiene su propia marca, su peso y su dibujo de pieza. Con pendiente, la longitud y el corte de extremo de la columna son los reales. Algunos perfiles con corte en ángulo no llevan archivo NC, y {{ui:Revisar archivos NC…}} dice cuáles ([archivos NC](topic:nc-export)).
