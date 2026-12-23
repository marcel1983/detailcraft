---
title: Cartelas de cortante
summary: Atornille el alma de una viga a una placa soldada en taller a un pilar o al alma de otra viga, también donde la viga llega con un ángulo en planta o con pendiente.
keywords: viga a viga, jácena, viga secundaria, viga de relleno, cartela prolongada, rigidizador, recorte, cartela de cortante, placa simple, placa de aleta, conexión simple, conexión de alma, esviada, oblicua, inclinada, con pendiente, viga con ángulo, atornillada, conectar
from: f4581d42
---

Una cartela de cortante (placa simple, placa de aleta) es una placa soldada al pilar en taller; en obra, el alma de la viga se atornilla a ella con una fila vertical de tornillos. DetailCraft coloca la cartela, recorta la viga para dejarla libre del pilar, taladra los agujeros en la cartela y en el alma de la viga, añade los tornillos y la soldadura, y avisa de las distancias al borde y del ajuste.

## Dónde funciona

- Una viga (perfil en I o en U) cuyo extremo queda sobre la línea de un pilar de perfil en I **vertical**, uniéndose a su **ala** o a su **alma**.
- Una viga cuyo extremo queda sobre la línea de **otra viga** (la jácena), entre sus extremos: un perfil en I horizontal, con el alma vertical, lo bastante cerca en altura para que la viga se una a su alma. Donde un extremo de viga se encuentra con ambas, lo toma el pilar.
- **Cuadrada, oblicua en planta o con pendiente**: la cartela sigue el alma de la viga y la viga se recorta de modo que su esquina más cercana conserve la separación al pilar. Una viga que sube o baja más de 60° se rechaza. Una cartela que no llegaría a tocar el ala del pilar no se construye.

## Añadir cartelas de cortante

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Cartelas de cortante}} (o elija {{ui:Añadir cartelas de cortante}} en el panel {{ui:Propiedades}}).
3. Cada extremo libre de la viga que llega a un pilar o a una jácena recibe una cartela. Cada extremo de viga admite una sola conexión: una cartela de cortante o una placa de testa.

Seleccione una cartela (púlsela, o un tornillo) para ver y cambiar sus ajustes. {{ui:Aplicar a similares}} la copia, como cartela de cortante, en cada unión parecida que aún no tenga conexión.

## Ajustes (mm)

| Ajuste | Valor inicial | Significado |
|---|---|---|
| Espesor de la placa | 10 | El espesor de la cartela |
| Ancho de la placa | 115 | Cuánto sobresale la cartela desde la cara del pilar, a lo largo de la viga |
| Diámetro del tornillo, Diámetro del agujero, Calidad del tornillo | 20, 22, A325 | Igual que en las placas de testa |
| Filas de tornillos, Paso entre filas | 3, 75 | Los tornillos de la fila vertical |
| Distancia al borde (tornillos superior e inferior) | 38 | Desde los tornillos superior e inferior hasta los extremos de la cartela; la cartela tiene de canto (filas − 1) × paso + 2 × esta distancia |
| Grupo de tornillos elevado en | 0 | 0 centra los tornillos en el canto de la viga |
| Separación al pilar | 13 | Separación libre entre el pilar y la esquina más cercana de la viga |
| Línea de tornillos desde la cara del pilar | 65 | A lo largo de la viga, desde la cara del pilar hasta los tornillos |
| Agujeros ranurados en la placa, longitud | 0 | Longitud total de los agujeros de la cartela, ranurados a lo largo de la viga para poder desplazarla en obra; el diámetro del agujero es su ancho. 0 = redondos. Los agujeros de la viga siguen siendo redondos |
| Placa sobre el alma de la viga | Un lado | O el otro lado |
| Placa elevada sobre sus tornillos | 0 | Cuando los tornillos no están en el centro de la placa; por debajo de 0 la baja |
| Longitud del tornillo | 0 | Una longitud que se usa tal como se escribe, por ejemplo 38; 0 la calcula |
| Holgura de longitud del tornillo | 30 | Se añade al agarre (cartela + alma de la viga), redondeado hacia arriba a 5 mm |
| Tamaño del cordón de soldadura en ángulo | 6 | En ambos lados de la cartela hasta el pilar |

## En una jácena

Cuando el ala de la viga chocaría con la de la jácena, elija qué cede en {{ui:En el ala de la jácena}}:

- {{ui:Chapa más larga, viga sin recorte}} (así empieza): la viga se detiene libre del ala de la jácena por la separación, y la placa crece para alcanzarla. El ancho de placa y la línea de tornillos que escribe se miden entonces desde el borde del ala. Los tornillos quedan más lejos del alma de la jácena, lo que carga más la placa y la jácena: haga que el ingeniero lo compruebe.
- {{ui:Viga con recorte}}: la placa tiene el ancho escrito, y el ala de la viga se recorta arriba, abajo o en ambos lados, pasando el ala y el acuerdo de la jácena. Solo vigas horizontales. Los tornillos se centran en el alma que queda.

Una viga lo bastante pequeña para pasar entre las alas ni se recorta ni se deja atrás. Los recortes siguen a la jácena cuando cambia de tamaño, se muestran en los planos y van al archivo NC. Un recorte que haya escrito en esa esquina se queda como lo escribió.

{{ui:Chapa en la jácena}} puede ser {{ui:De la altura que piden sus tornillos}} o {{ui:Todo el canto, como rigidizador}}: la placa llena entonces la jácena entre sus alas, con las esquinas recortadas en los acuerdos del alma, y se estrecha hasta los tornillos. Los recortes y el radio de sus esquinas interiores se pueden escribir. Solo vigas a escuadra y horizontales.

## En el alma de un pilar

La viga entra entre las alas del pilar, hasta la separación con el alma. Con {{ui:La viga termina antes de ellas}} en {{ui:En las alas del pilar}}, se detiene fuera de sus puntas y la placa crece para alcanzarla, como en una jácena. La placa puede ser entonces más alta dentro del pilar que en los tornillos.

## Sobre un refuerzo

Donde hay una placa soldada al alma o al ala del pilar, dé su espesor en {{ui:Chapa sobre la cara del pilar: espesor}}. La cartela, y las [placas de ala](topic:flange-plates) igualmente, empiezan entonces en la cara de la placa. La viga y los tornillos quedan donde estaban. El refuerzo es una pieza aparte: añádalo como una placa.

## Conviene saber

- La cartela forma parte del conjunto del pilar (soldada en taller); el conjunto de la viga solo tiene los agujeros.
- Una viga oblicua o con pendiente se recorta más hacia atrás que una cuadrada, para que su esquina más cercana conserve la separación. DetailCraft corta las vigas a escuadra: el fabricante corta el extremo según convenga. El borde de la cartela junto al pilar también se dibuja a escuadra.
- La resistencia se comprueba solo cuando usted lo pide, según [AISC 360-22](topic:connection-checks-aisc) o [EN 1993-1-8](topic:connection-checks), y la comprobación EN no se ejecuta en una jácena. Los avisos usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)), y avisan cuando la cartela es más profunda que el alma de la viga entre sus acuerdos, o cuando los tornillos quedan demasiado cerca del extremo cortado de la viga.
- Con agujeros ranurados, las distancias al borde se comprueban frente al mínimo mayor de una ranura: 1.5 diámetros de agujero según EN 1993-1-8 (Tabla 3.3, e3 y e4), la tabla J3.5 según AISC 360-22, se señala una ranura mayor que 2.5 diámetros de tornillo, y la comprobación EN de la conexión no se ejecuta. No se añaden arandelas de placa sobre las ranuras: pídalas en sus notas cuando la conexión las necesite.
- La [comprobación de interferencias](topic:clash-check) deja fuera una cartela y las piezas que une: se supone que deben encontrarse.
