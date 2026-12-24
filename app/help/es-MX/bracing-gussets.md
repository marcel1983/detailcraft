---
title: Placas de unión de contravientos
summary: Una sola placa para los contravientos que llegan a una viga y una columna, a una viga (chevrón), a una columna o a una placa base, trazada desde un punto de trabajo, con las fuerzas en sus bordes.
keywords: contravientos, contraventeo, placa de unión, gusset, chevrón, v invertida, placa base, punto de trabajo, PT, ángulo doble, 2L, ángulos espalda con espalda, te, canal, ángulos de garra, tubo ranurado, HSS, método de la fuerza uniforme, UFM, momento por excentricidad, bisel, pendiente
from: 3d98d44c
---

Una placa de unión de contravientos es una sola placa para todos los contravientos que llegan a un nudo. DetailCraft traza la placa desde el punto de trabajo, recorta cada contraviento hasta librar los otros miembros, y une la placa a la viga, a la columna o a la placa base. La [placa de unión](topic:brace-gussets) anterior sujeta un contraviento a un miembro; los dos tipos siguen disponibles, y los modelos que tienen la anterior no cambian.

## Dónde funciona

| Disposición | La placa se apoya en |
|---|---|
| Esquina | Una viga y una columna, arriba o abajo de la viga |
| Chevrón | Una viga, con uno o más contravientos, abajo o arriba de ella |
| Columna | Una columna, con uno o más contravientos |
| Base | Una columna y su placa base. Ponga antes la [placa base](topic:base-plates) |

- La columna es un perfil I o un tubo, con un patín, el alma o una pared a escuadra con el contraventeo. La viga es un perfil I, un canal o un tubo rectangular con el alma en el plano del contraventeo.
- Todos los contravientos de una placa están en un mismo plano.
- Lo que no se puede construir se rechaza y el mensaje dice por qué. No se mueve nada.

## Poner placas de unión

1. Seleccione los contravientos. Basta uno de cada nudo: los demás de ese nudo entran con él.
2. Elija {{ui:Placa de unión de contravientos}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}, o escriba BRACING en la línea de comandos.
3. Cada extremo libre de los contravientos seleccionados en un nudo recibe una placa. Los que llegan al mismo nudo la comparten.

Seleccione una placa (haga clic en ella) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a los nudos parecidos, y las [plantillas de conexión](topic:connection-templates) guardan sus ajustes para otros modelos.

## Los extremos de los contravientos

| Contraviento | Cómo se sujeta |
|---|---|
| Ángulo, canal, solera | Una cara sobre la placa, atornillada o soldada |
| Ángulo doble | Un ángulo a cada lado de la placa, atornillados o soldados, con rellenos atornillados entre ellos |
| Te | Su patín sobre la placa, atornillado a los dos lados del alma, o soldado |
| Perfil I | Cuatro ángulos de garra en sus patines y dos placas en su alma, atornillados |
| Tubo cuadrado, rectangular o redondo | Ranurado sobre la placa y soldado |

- Un contraviento girado de otra forma se rechaza, y el mensaje dice cómo girarlo.
- {{ui:Contraventeo a la placa}} elige {{ui:Atornillado}} o {{ui:Soldado}} en los perfiles que admiten los dos.
- Con dos o más contravientos, abra {{ui:Ajustes propios}} en {{ui:Cada contraviento}} para dar a uno sus propios pernos, traslape o separación. Una casilla vacía tiene el valor de la placa, en gris.
- DetailCraft avisa si la soldadura por el borde de un ángulo, una te o una solera es mayor de lo que permite AISC 360-22 J2.2b.
- Si el traslape de un tubo es menor que el peralte del tubo, DetailCraft lo dice, con el factor U de rezago de cortante de la Tabla D3.1 de AISC 360-22.

### Ángulos dobles

Para dibujarlo, elija el perfil del ángulo para el contraviento y, debajo, {{ui:Ángulos}}: {{ui:Dos, espalda con espalda}} (o las alas largas o las cortas espalda con espalda, si son distintas) y {{ui:Separación entre ellos (la placa de unión)}}. Los mismos dos campos están en las propiedades de un contraviento ya colocado.

Un ángulo doble es un solo contraviento en el modelo, con un perfil como `2L4x4x3/8x1/2`: dos ángulos del catálogo espalda con espalda; el último número es la separación en pulgadas. La separación tiene que ser el espesor de la placa. Cada ángulo es una pieza propia en las listas, los planos, IFC y los [archivos NC](topic:nc-export). {{ui:Rellenos en cada mitad del ángulo doble}} pone placas atornilladas entre ellos; cuántas debe haber lo dice el ingeniero.

## La placa en la columna

{{ui:Placa a la columna}} tiene cinco formas: {{ui:Soldada}}, {{ui:Dos ángulos}}, {{ui:Placa de cortante}}, {{ui:Placa de extremo}} o {{ui:Sin unión: todo lo toma la viga}}. Los contravientos, con sus ángulos de garra y las placas de su alma, terminan antes de estas piezas. En el alma de una columna, DetailCraft avisa de lo que es más ancho que la parte plana entre sus patines, y dice cuánto espacio hay. No se pueden poner pernos en la pared de una columna de tubo: suelde la placa o use una placa de cortante.

La placa se suelda en taller a la viga o a la columna ({{ui:En taller la placa va con}}); la soldadura al otro miembro es de campo y sale en el detalle de campo.

La esquina interior se recorta {{ui:Recorte de la esquina interior}} (20) para librar la soldadura entre los miembros. Las esquinas de afuera se cortan a escuadra con los contravientos, y las medidas suben a pasos enteros de {{ui:Redondear medidas a}} (5).

## El punto de trabajo

{{ui:Punto de trabajo}} es el punto por donde deben pasar las líneas de los contravientos: el cruce de los {{ui:Ejes de los miembros}}, la {{ui:Esquina de la placa}}, o un desfase que usted escribe.

- La línea es el centro del acero del contraviento, también cuando se dibujó por su línea superior o inferior.
- Los contravientos se quedan donde están dibujados. Si una línea no pasa por el punto de trabajo, DetailCraft dice por cuánto.
- {{ui:Mover el extremo al punto de trabajo}} mueve entonces ese extremo. El otro extremo se queda.
- Una línea que no pasa por el cruce de los ejes produce un momento. El mensaje da la distancia y, cuando escribe la fuerza, el momento.

## Fuerzas en los bordes

Escriba la {{ui:Fuerza, kN (tensión +)}} de cada uno en {{ui:Cada contraviento}}. El panel muestra entonces la fuerza a lo largo y a través de cada borde de la placa, y su momento:

- En una esquina, por el método de la fuerza uniforme del Manual AISC, Parte 13. El caso especial 1 se usa cuando el contraviento pasa por la esquina de la placa, el 2 cuando escribe {{ui:Fuerza que se pasa de la viga a la columna, kN}}, y el 3 cuando la placa no se une a la columna.
- En un chevrón, por estática, como en la Guía de Diseño 29 del AISC.
- Dos contravientos que se cruzan fuera del eje de su viga o columna, como en una viga dibujada por su cara superior, flexionan ese miembro. Un mensaje da la distancia y el momento de cada uno; es para el diseño del propio miembro y no detiene la revisión de resistencia.
- Cuando una placa de cortante sujeta la placa de unión con sus pernos fuera de los patines de la columna, en el alma de esta, la distancia hasta esos pernos cuenta como medio peralte de la columna (AISC Design Guide 29, caso especial 4 y Apéndice A). Los pernos no toman momento.
- Dos contravientos en una esquina: el método se usa para cada uno por separado, y las fuerzas se suman.
- Sobre una placa base, la columna toma toda la parte vertical de la fuerza y un par de fuerzas horizontales mantiene el equilibrio (Design Guide 29, 4.3). La revisión de resistencia da el cortante y el momento que esto pone en el pie de la columna.

Donde el método no aplica, como una viga con pendiente o un contraviento cuya línea no pasa por el punto de trabajo ni por la esquina de la placa, el panel lo dice y no muestra cifras. Las cifras son una ayuda para el ingeniero. La [revisión de resistencia](topic:connection-checks-aisc) tiene sus propios casos de carga, que parten de estas fuerzas; cuando son distintas, los dos paneles lo dicen.

Una placa hecha al pie de una columna antes de que tuviera su placa base queda solo sobre la columna, y un mensaje lo dice. Para soldarla también a la placa base, bórrela y use otra vez {{ui:Placa de unión de contravientos}}.

Los agujeros pueden ser holgados o ranurados, y los pernos con apriete ajustado, pretensados o de deslizamiento crítico: vea [Agujeros holgados y ranurados en las conexiones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Planos

El detalle de campo muestra la placa con su punto de trabajo (PT), los ejes, la distancia del punto de trabajo al extremo de cada contraviento, su triángulo de pendiente (sobre 1000, o sobre 12 pulgadas si los planos están en pies y pulgadas), las medidas, los pernos y soldaduras de campo, y un corte. La placa sale en el plano de conjunto del miembro al que se suelda en taller, y tiene su propio plano de taller y su archivo NC.

## Convertir una placa anterior

Seleccione una placa de unión y elija {{ui:Convertir a placa de unión de contravientos nueva}}. Se cambia, junto con las de los otros contravientos de su nudo, por una sola placa con el mismo espesor, pernos y soldaduras. Si sus ajustes no caben en una sola placa, no cambia nada y el mensaje dice por qué. Un {{ui:Deshacer}} devuelve las anteriores.
