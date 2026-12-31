---
title: Chapa de sombrero, viga sobre pilar y asiento de vigueta de celosía
summary: Cierre la cabeza de un pilar con una chapa, pase una viga sobre un pilar con una placa de tapa y rigidizadores en la viga, y ponga a una vigueta de celosía su asiento sobre una viga, atornillado o soldado en obra.
section: tasks
order: 32
keywords: chapa de sombrero, placa de tapa, cerrar pilar, tapa de poste, sobreancho, chapa inclinada, ventilación, drenaje, viga sobre pilar, viga continua, cabeza de pilar, rigidizadores, joist, vigueta de celosía, asiento, apoyo, SJI, cubierta, conectar
from: 39d15593
---

Tres uniones para la parte de arriba del acero: una chapa en un **pilar** sin nada encima, una viga que sigue de largo sobre un **pilar**, y una **vigueta de celosía** (joist) sobre una viga. Cada una empieza con medidas que quedan con las piezas. Son un punto de partida, no un diseño.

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

## Un pilar sin nada encima

Una chapa cierra la cabeza de un pilar que no carga nada ahí: un poste de marquesina, un pilar que se continuará después, un tubo al que no debe entrarle agua. Se suelda al pilar en el taller.

1. Seleccione uno o varios pilares. Ctrl+A selecciona todo el modelo.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Chapa de sombrero}}.

- **Perfiles:** perfiles en I, en U y en T, angulares simples y dobles, tubos rectangulares y redondos, y perfiles C y Z conformados en frío. El pilar puede estar inclinado. La chapa va en su extremo superior, sin importar qué extremo se dibujó primero.
- **Dónde va:** donde ninguna viga pasa sobre el pilar, no hay una chapa encima y ninguna otra unión ni pilar usa ese extremo. La barra de estado dice por qué un pilar se queda sin chapa. Un poste dibujado como viga o diagonal no cuenta: cambie su tipo a pilar.
- **Medidas:** nunca se escriben. Son el contorno del pilar donde la chapa lo corta, más el {{ui:Sobreancho por lado}}, y cambian con el perfil. En un angular, un perfil en U, uno en T o un angular doble la chapa se centra en ese contorno, no en la línea del pilar.

Una chapa nueva tiene 10 mm de espesor, 10 mm de sobreancho y una soldadura en ángulo de 6 mm en todo el contorno. Con 0 de sobreancho la soldadura por fuera del pilar no tiene sitio, y una advertencia lo dice.

| Ajuste | Significado |
|---|---|
| {{ui:El extremo dibujado es}} | {{ui:La cara superior de la chapa}}: el pilar se corta bajo la chapa. {{ui:El final del acero}}: el pilar termina donde lo dibujó y la chapa va encima. Con pendiente, esto se mide en la línea del pilar: un lado queda más alto y el otro más bajo. Con {{ui:Como el corte del extremo del pilar}}, la cara superior de la chapa, o el acero, queda en el plano del corte, y su lado más alto llega al extremo dibujado |
| {{ui:Inclinación de la chapa}} | {{ui:A escuadra con el pilar}}, {{ui:Como el corte del extremo del pilar}} o {{ui:Indicada aquí}} |
| {{ui:Agujero de ventilación o drenaje}} | Solo en tubos: su diámetro, y su posición desde el centro del tubo, a lo largo del canto y a lo ancho. Un agujero que no queda dentro del tubo no se hace |
| {{ui:Agujeros de tornillos a lo largo del canto}} | Agujeros para algo que se atornillará después, con su separación y su diámetro. No se ponen tornillos. Una advertencia dice cuándo un agujero queda cerca del borde de la chapa, o sobre el pilar o su soldadura |

### Una chapa inclinada

- **Como el corte del extremo del pilar:** la chapa queda en el plano del [corte de extremo](topic:end-cuts) que el pilar tiene arriba, y se mueve con él cuando usted cambia el corte.
- **Indicada aquí:** escriba {{ui:Pendiente desde el nivel}}, en grados o por ciento, y elija el lado en {{ui:Baja hacia}}. 0 es una chapa a nivel, también en un pilar inclinado. La chapa corta el pilar. La dirección es la del modelo: solo gira cuando usted gira o refleja el pilar. {{ui:Bajo el extremo dibujado}} baja la chapa por el pilar.
- **De una viga o un plano:** en {{ui:Tomar la pendiente de}}, elija un nivel o un plano con nombre y {{ui:Usar este plano}}, o elija {{ui:Una viga que yo elija con clic}} y haga clic en ella. La cara superior de la chapa queda entonces en ese plano o contra la cara inferior de esa viga. Se toma una sola vez: si la viga o el plano se mueve, tome la pendiente de nuevo.

El sobreancho es igual en todos los lados, así que una chapa con pendiente es más larga, y una con pendiente en los dos sentidos no es un rectángulo. No se acepta a más de 60° de la escuadra con el pilar. A más de 30° una advertencia dice que una soldadura en ángulo corriente no encaja en el lado agudo.

Si después se pone una viga sobre el pilar, la chapa se queda y una advertencia lo dice. En ese extremo, {{ui:Viga sobre pilar}} puede entonces ocupar su lugar.

**Lo que debe ver el ingeniero.** No se calcula la resistencia de esta chapa ni de su soldadura.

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

La viga sobre un pilar y el asiento de vigueta tienen su detalle en la hoja de uniones de obra: la placa de tapa vista de lado y desde arriba, con sus tornillos acotados, y el asiento a lo largo de la vigueta y en corte. La placa va con el conjunto del pilar, los rigidizadores con el de la viga y el asiento con el de la vigueta.

La chapa de un pilar sin nada encima es trabajo de taller: está en el plano de conjunto del pilar, con su soldadura, y tiene su propia marca, su peso y su dibujo de pieza. Con pendiente, la longitud y el corte de extremo del pilar son los reales. Algunos perfiles con corte en ángulo no llevan archivo NC, y {{ui:Revisar archivos NC…}} dice cuáles ([archivos NC](topic:nc-export)).
