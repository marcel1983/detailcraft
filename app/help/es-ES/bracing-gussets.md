---
title: Cartelas de arriostramiento
summary: Una sola cartela para las diagonales que llegan a una viga y un pilar, a una viga (V invertida), a un pilar o a una placa base, trazada desde un punto de trabajo, con las fuerzas en sus bordes.
keywords: arriostramiento, diagonal, cartela, gusset, cruz, v invertida, chevron, placa base, punto de trabajo, PT, angular doble, 2L, angulares espalda con espalda, te, perfil U, angulares de garra, tubo ranurado, HSS, método de la fuerza uniforme, UFM, momento por excentricidad, bisel, pendiente
from: 3d98d44c
---

Una cartela de arriostramiento es una sola chapa para todas las diagonales que llegan a un nudo. DetailCraft traza la cartela desde el punto de trabajo, recorta cada diagonal hasta librar las otras barras, y une la cartela a la viga, al pilar o a la placa base. La [cartela](topic:brace-gussets) anterior sujeta una diagonal a una barra; los dos tipos siguen disponibles, y los modelos que tienen la anterior no cambian.

## Dónde funciona

| Disposición | La cartela se apoya en |
|---|---|
| Esquina | Una viga y un pilar, encima o debajo de la viga |
| V invertida | Una viga, con una o más diagonales, debajo o encima de ella |
| Pilar | Un pilar, con una o más diagonales |
| Base | Un pilar y su placa base. Ponga antes la [placa base](topic:base-plates) |

- El pilar es un perfil I o un tubo, con un ala, el alma o una pared a escuadra con el arriostramiento. La viga es un perfil I, un perfil U o un tubo rectangular con el alma en el plano del arriostramiento.
- Todas las diagonales de una cartela están en un mismo plano.
- Lo que no se puede construir se rechaza y el mensaje dice por qué. No se mueve nada.

## Poner cartelas

1. Seleccione las diagonales. Basta una de cada nudo: las demás de ese nudo entran con ella.
2. Elija {{ui:Cartela de arriostramiento}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}, o escriba BRACING en la línea de comandos.
3. Cada extremo libre de las diagonales seleccionadas en un nudo recibe una cartela. Las que llegan al mismo nudo la comparten.

Seleccione una cartela (haga clic en ella) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a los nudos parecidos, y las [plantillas de unión](topic:connection-templates) guardan sus ajustes para otros modelos.

## Los extremos de las diagonales

| Diagonal | Cómo se sujeta |
|---|---|
| Angular, perfil U, pletina | Una cara sobre la cartela, atornillada o soldada |
| Angular doble | Un angular a cada lado de la cartela, atornillados o soldados, con forros atornillados entre ellos |
| Te | Su ala sobre la cartela, atornillada a los dos lados del alma, o soldada |
| Perfil I | Cuatro angulares de garra en sus alas y dos chapas en su alma, atornillados |
| Tubo cuadrado, rectangular o redondo | Ranurado sobre la cartela y soldado |

- Una diagonal girada de otra forma se rechaza, y el mensaje dice cómo girarla.
- {{ui:Diagonal a la cartela}} elige {{ui:Atornillado}} o {{ui:Soldado}} en los perfiles que admiten los dos.
- Con dos o más diagonales, abra {{ui:Ajustes propios}} en {{ui:Cada diagonal}} para dar a una sus propios tornillos, solape u holgura. Una casilla vacía tiene el valor de la cartela, en gris.
- DetailCraft avisa si la soldadura por el borde de un angular, una te o una pletina es mayor de lo que permite AISC 360-22 J2.2b.
- Si el solape de un tubo es menor que el canto del tubo, DetailCraft lo dice, con el factor U de arrastre de cortante de la Tabla D3.1 de AISC 360-22.

### Angulares dobles

Para dibujarlo, elija el perfil del angular para la diagonal y, debajo, {{ui:Angulares}}: {{ui:Dos, espalda con espalda}} (o las alas largas o las cortas espalda con espalda, si son distintas) y {{ui:Separación entre ellos (la cartela)}}. Los mismos dos campos están en las propiedades de una diagonal ya colocada.

Un angular doble es una sola diagonal en el modelo, con un perfil como `2L4x4x3/8x1/2`: dos angulares del catálogo espalda con espalda; el último número es la separación en pulgadas. La separación tiene que ser el espesor de la cartela. Cada angular es una pieza propia en las listas, los planos, IFC y los [archivos NC](topic:nc-export). {{ui:Forros en cada mitad del angular doble}} pone chapas atornilladas entre ellos; cuántas debe haber lo dice el ingeniero.

## La cartela en el pilar

{{ui:Cartela al pilar}} tiene cinco formas: {{ui:Soldada}}, {{ui:Dos angulares}}, {{ui:Cartela de cortante}}, {{ui:Chapa de testa}} o {{ui:Sin unión: todo lo toma la viga}}. Las diagonales, con sus angulares de garra y las chapas de su alma, terminan antes de estas piezas. En el alma de un pilar, DetailCraft avisa de lo que es más ancho que la parte plana entre sus alas, y dice cuánto espacio hay. No se pueden poner tornillos en la pared de un pilar de tubo: suelde la cartela o use una cartela de cortante.

La cartela se suelda en taller a la viga o al pilar ({{ui:En taller la cartela va con}}); la soldadura a la otra barra es de obra y sale en el detalle de obra.

La esquina interior se recorta {{ui:Recorte de la esquina interior}} (20) para librar la soldadura entre las barras. Las esquinas de fuera se cortan a escuadra con las diagonales, y las medidas suben a pasos enteros de {{ui:Redondear medidas a}} (5).

## El punto de trabajo

{{ui:Punto de trabajo}} es el punto por donde deben pasar las líneas de las diagonales: el cruce de los {{ui:Ejes de las barras}}, la {{ui:Esquina de la cartela}}, o un desfase que usted escribe.

- La línea es el centro del acero de la diagonal, también cuando se dibujó por su línea superior o inferior.
- Las diagonales se quedan donde están dibujadas. Si una línea no pasa por el punto de trabajo, DetailCraft dice por cuánto.
- {{ui:Mover el extremo al punto de trabajo}} mueve entonces ese extremo. El otro extremo se queda.
- Una línea que no pasa por el cruce de los ejes produce un momento. El mensaje da la distancia y, cuando escribe la fuerza, el momento.

## Fuerzas en los bordes

Escriba la {{ui:Fuerza, kN (tracción +)}} de cada una en {{ui:Cada diagonal}}. El panel muestra entonces la fuerza a lo largo y a través de cada borde de la cartela, y su momento:

- En una esquina, por el método de la fuerza uniforme del Manual AISC, Parte 13. El caso especial 1 se usa cuando la diagonal pasa por la esquina de la cartela, el 2 cuando escribe {{ui:Fuerza que se pasa de la viga al pilar, kN}}, y el 3 cuando la cartela no se une al pilar.
- En una V invertida, por estática, como en la Guía de Diseño 29 del AISC.
- Dos diagonales que se cruzan fuera del eje de su viga o pilar, como en una viga dibujada por su cara superior, flexionan esa barra. Un mensaje da la distancia y el momento de cada una; es para el diseño de la propia barra y no detiene la comprobación de resistencia.
- Cuando una cartela de cortante sujeta la cartela con sus tornillos fuera de las alas del pilar, en el alma de este, la distancia hasta esos tornillos cuenta como medio canto del pilar (AISC Design Guide 29, caso especial 4 y Apéndice A). Los tornillos no toman momento.
- Dos diagonales en una esquina: el método se usa para cada una por separado, y las fuerzas se suman.
- Sobre una placa base, el pilar toma toda la parte vertical de la fuerza y un par de fuerzas horizontales mantiene el equilibrio (Design Guide 29, 4.3). La comprobación de resistencia da el cortante y el momento que esto pone en el pie del pilar.

Donde el método no se aplica, como una viga con pendiente o una diagonal cuya línea no pasa por el punto de trabajo ni por la esquina de la cartela, el panel lo dice y no muestra cifras. Las cifras son una ayuda para el ingeniero. La [comprobación de resistencia](topic:connection-checks-aisc) tiene sus propios casos de carga, que parten de estas fuerzas; cuando son distintas, los dos paneles lo dicen.

Una cartela hecha al pie de un pilar antes de que tuviera su placa base queda solo sobre el pilar, y un mensaje lo dice. Para soldarla también a la placa base, bórrela y use otra vez {{ui:Cartela de arriostramiento}}.

Los taladros pueden ser holgados o rasgados, y los tornillos con apriete ajustado, pretensados o de deslizamiento crítico: consulte [Taladros holgados y rasgados en las uniones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Planos

El detalle de obra muestra la cartela con su punto de trabajo (PT), los ejes, la distancia del punto de trabajo al extremo de cada diagonal, su triángulo de pendiente (sobre 1000, o sobre 12 pulgadas si los planos están en pies y pulgadas), las medidas, los tornillos y soldaduras de obra, y una sección. La cartela sale en el plano de conjunto de la barra a la que se suelda en taller, y tiene su propio plano de taller y su archivo NC.

## Convertir una cartela anterior

Seleccione una cartela y elija {{ui:Convertir a cartela de arriostramiento}}. Se cambia, junto con las de las otras diagonales de su nudo, por una sola cartela con el mismo espesor, tornillos y soldaduras. Si sus ajustes no caben en una sola cartela, no cambia nada y el mensaje dice por qué. Un {{ui:Deshacer}} devuelve las anteriores.
