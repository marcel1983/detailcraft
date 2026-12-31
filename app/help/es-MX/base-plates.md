---
title: Agregar placas base y varillas de anclaje
summary: Coloque una placa base soldada con cuatro varillas de anclaje bajo una columna, defina sus medidas y cópiela a cada columna similar.
keywords: placa base, baseplate, varillas de anclaje, pernos de anclaje, pernos de sujeción, base de columna, pernos de cimentación, similares
from: 02ba1a2e
---

Una conexión de placa base coloca una placa bajo la columna, acorta la columna en el espesor de la placa, la suelda a ella y agrega cuatro varillas de anclaje que atraviesan los agujeros de la placa.

:::warning
Las medidas son valores iniciales, no un diseño. El aplastamiento, la placa y las varillas se [revisan cuando usted lo pide](topic:connection-checks-aisc), y también [el concreto alrededor de las anclas](topic:anchors-in-concrete).
:::

## Agregar una placa base

1. Elija {{ui:Seleccionar}} ({{key:V}}) y haga clic en una columna. Debe ser vertical.
2. Elija {{ui:Placa base}} en el grupo {{ui:Conectar}}, o {{ui:Agregar placa base}} en el panel {{ui:Propiedades}}.
3. La barra de estado dice «Placa base agregada con cuatro varillas de anclaje». La nueva conexión queda seleccionada.

Una columna puede tener una sola placa base. Si ya tiene una, la barra de estado dice «Esta columna ya tiene una placa base».

## Cambiarla

Seleccione la placa base (haga clic en la placa o en una varilla). En {{ui:Placa, pernos y soldadura (mm)}}:

| Ajuste | Valor predeterminado | Qué hace |
|---|---|---|
| Espesor de placa | 25 | La columna se acorta esta cantidad |
| Longitud de placa | 450 | A lo largo del peralte de la columna |
| Ancho de placa | 400 | Transversal a la columna |
| Diámetro de varilla | 20 | Medida de la varilla de anclaje |
| Diámetro del agujero | 33 | Agujero en la placa |
| Grado de perno | F1554 Gr 36 | Grado de la varilla, como texto |
| Separación de varillas (a lo largo del peralte) | 350 | Entre centros de varillas, a lo largo de la longitud de la placa |
| Separación de varillas (transversal) | 300 | Entre centros de varillas, transversalmente |
| Saliente de varilla sobre la placa | 100 | Desde la parte superior de la placa hasta la parte superior de la varilla |
| Empotramiento de varilla bajo la placa | 450 | Desde la cara inferior de la placa hacia abajo, dentro del concreto |
| Tamaño de soldadura de filete | 8 | Alrededor de toda la base de la columna |
| Material de placa | A36 | Texto |
| Separación de mortero | 0 | Espacio entre la parte superior del concreto y la cara inferior de la placa |
| Rigidizadores | Ninguno | Elija Ninguno, 2 (alineados con el alma) o 4 (además perpendiculares a ella); vea abajo |
| Espesor, altura de rigidizador | 12, 150 | |
| Profundidad del dentellón de cortante | 0 | Hasta dónde baja el dentellón bajo la placa; 0 = sin dentellón |
| Espesor, ancho del dentellón de cortante | 25, 150 | |
| Arandelas de placa | Ninguna | En cada varilla, o ninguna |
| Medida, espesor de arandela | 0, 0 | 0 = el mínimo de AISC Design Guide 1 para la varilla |

Longitud de varilla = empotramiento + separación de mortero + espesor de placa + saliente. Con los valores predeterminados, son 575 mm.

## Soldaduras de ranura en los patines de la columna

De forma predeterminada la columna se suelda a la placa con filetes todo alrededor. En una columna de perfil I, {{ui:Patines: soldadura}} permite soldar en cambio sus dos patines con soldadura de ranura, {{ui:Penetración completa (CJP)}} o {{ui:Penetración parcial (PJP)}}, con los mismos ajustes que una [placa de extremo](topic:end-plates). El alma conserva filetes por ambos lados, el bisel se corta en los patines de la columna y el plano de taller de la columna lo anota. Una columna de otra forma conserva sus filetes todo alrededor, con una advertencia.

## Detalles de la base: mortero, rigidizadores, dentellón y arandelas

Las cuatro opciones están desactivadas en una placa base nueva y en las placas base de modelos creados antes de DetailCraft 0.4.

- **Separación de mortero.** La placa queda a esta distancia sobre la parte superior del concreto, y las varillas se alargan en la misma medida. AISC Design Guide 1 (2.10) sugiere 1 in. sobre piso terminado y de 1½ a 2 in. sobre una zapata o pedestal; más para placas grandes y placas con dentellón de cortante.
- **Rigidizadores.** Placas verticales soldadas a la columna y a la placa, desde la cara de la columna hasta el borde de la placa. {{ui:Altura del rigidizador en el borde de la placa (mm)}} los hace bajar hacia el borde, y {{ui:Recorte de la esquina del rigidizador (mm)}} libra la soldadura de la esquina. **2** quedan alineados con el alma, más allá de cada patín; **4** agregan dos perpendiculares al alma, entre los patines, hasta los lados de la placa. En una columna de tubo, quedan en el centro de cada cara, o dos en cada una con {{ui:Dos rigidizadores por pared, separados (mm)}}; alrededor de un tubo redondo, {{ui:Rigidizadores alrededor del tubo}} reparte los que quiera. Cada uno se suelda a la columna y a la placa por ambos lados. En una columna de ángulo, de te o formada en frío no se hacen.
- **Dentellón de cortante.** Placa soldada en todo su perímetro bajo la placa base, a lo largo del peralte de la columna o a través de él, centrada. DetailCraft advierte si no es más profundo que la separación de mortero. {{ui:Holgura del hueco alrededor de la llave (mm)}} hace el hueco en la zapata a la que está unida la placa base. La [verificación de interferencias](topic:clash-check) deja fuera el dentellón y la zapata.
- **Arandelas de placa.** Una arandela cuadrada de placa en cada varilla, apoyada sobre la placa base, que aparece en el ensamble de la columna como suelta (se envía con la columna: Design Guide 1, 2.6). {{ui:Soldadura de rondanas de placa (mm)}} las suelda en obra. Con medida y espesor 0, DetailCraft toma la arandela mínima de AISC Design Guide 1, 2.ª ed., Tabla 2.3, para la varilla; una varilla métrica toma la siguiente medida en pulgadas (una varilla M20 usa la fila de 7/8 in.: 2½ in. × 5/16 in.). El panel de propiedades muestra la medida usada. El agujero de la arandela es el diámetro de la varilla + 1/16 in.: esa es una decisión de DetailCraft, la tabla no la indica. DetailCraft advierte cuando las varillas podrían no sobresalir lo suficiente para la arandela y una tuerca (saliente menor que el espesor de la arandela + el diámetro de la varilla).

La Design Guide 1, Tabla 2.3, también recomienda el agujero de la varilla en la placa: 1-5/16 in. para una varilla de ¾ in., 1-9/16 in. para ⅞ in., 1-13/16 in. para 1 in. DetailCraft no cambia el tamaño de su agujero.

También aparecen advertencias cuando los agujeros de varilla están a menos de 1.2 × el diámetro del agujero del borde de la placa, cuando las varillas caen dentro del contorno de la columna o cuando la placa es más pequeña que la columna. También se advierte de un diámetro de varilla menor que 1 mm, un agujero más pequeño que su varilla, varillas más juntas que el diámetro de una varilla o de su agujero, una soldadura de filete menor que 1 mm y una soldadura sin tamaño definido.

## Otras distribuciones de anclas y placas redondas

{{ui:Distribución de anclas}} dice dónde van las anclas:

| Distribución | Qué se escribe |
|---|---|
| {{ui:Cuatro anclas}} | Las dos separaciones de arriba |
| {{ui:Hileras, todas llenas}} | Cuántas a lo largo y a lo ancho, y las dos separaciones, ahora de un ancla a la siguiente |
| {{ui:Hileras, solo en el contorno}} | Lo mismo, sin las de adentro |
| {{ui:En círculo}} | Cuántas, el diámetro del círculo y el ángulo de la primera |
| {{ui:Escritas una por una}} | La posición de cada una en {{ui:Anclas y agujeros por posición}}, desde el centro de la columna |

{{ui:Contorno de la placa}} hace redonda la placa, con el largo de la placa como diámetro. Los agujeros de mortero también se escriben por posición: x, y y diámetro. Las posiciones se cuentan vistas desde arriba: x a lo largo del peralte de la columna, y hacia la izquierda de x, y los ángulos desde x en sentido antihorario. Es igual sin importar desde qué extremo se dibujó la columna. Las distribuciones de los planos muestran las dos letras.

Una placa de más de 600 mm de ancho o con llave de cortante que no los tenga recibe una advertencia (Design Guide 1).

Un ancla que se sale de la placa, que choca con la columna, un rigidizador, la llave de cortante u otra ancla, o que queda dentro de un tubo se indica con su posición. También las rondanas de placa que se enciman. No se mueve nada.

El plano de anclas las traza donde realmente están. Cuando una placa base tiene algo más que las cuatro anclas de siempre, una segunda lámina, **Distribuciones de anclas**, dibuja cada distribución una vez. Acota las anclas y los agujeros de mortero, y dice la nivelación, la soldadura de obra de las rondanas de placa, y el tamaño y la profundidad del hueco de la llave de cortante.

## Nivelación

{{ui:Nivelación}} agrega una tuerca de nivelación y su rondana bajo la placa en cada ancla, o una placa de nivelación delgada y suelta. Las dos necesitan espacio en el mortero, y una advertencia dice cuándo falta. La placa de nivelación se coloca y se rellena antes de que llegue la columna: es una pieza aparte, con su marca y su plano, y no sale en el plano de ensamble de la columna.

Los agujeros de la placa para las anclas pueden ser ranuras: escriba su longitud en {{ui:Ranuras para las anclas, longitud total (0: redondos)}} y active las rondanas de placa. Vea [Agujeros holgados y ranurados en las conexiones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Copiarla a columnas similares

1. Seleccione la placa base.
2. Elija {{ui:Aplicar a similares (n)}}, o {{ui:Similares}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada columna vertical con el mismo perfil que no tenga placa base y que no se apoye sobre otra columna recibe una copia.

## Placas base y zapatas

Una placa base no necesita una zapata, y DetailCraft nunca hace una para ella. Coloque zapatas con {{ui:Zapata}}, o [bajo muchas columnas a la vez](topic:footings-and-rebar#footings-under-many-columns).

Para revisar una contra la otra, únalas: elija la zapata en {{ui:Se apoya en}} en el panel de la placa base, o use {{ui:Unir placas base a zapatas}} en el menú {{ui:Más}} del grupo {{ui:Conectar}} para todas las que tienen exactamente una zapata bajo su columna. DetailCraft dice entonces cuándo:

- la parte superior de la zapata no está en la cara inferior del mortero; {{ui:Colocar la zapata bajo esta columna}} la mueve ahí cuando usted lo pide;
- la placa o el hueco se salen de la zapata, o las anclas salen por debajo o entran en su recubrimiento;
- las anclas, el hueco o la placa chocan con las varillas de la zapata;
- sobre un [pedestal](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns): su parte superior no está en el mortero, la placa se sale de él, hay anclas cerca de su lado o fuera de sus estribos, o tiene muy pocos estribos cerca de la parte superior;
- la columna o la zapata se movió sin la otra desde que las unió. Coloque la zapata bajo la columna, o elija {{ui:Dejar la zapata donde está}}.

Cómo sujeta el concreto a las anclas se revisa [cuando usted lo pide](topic:anchors-in-concrete). Las varillas que cruzan el hueco se indican, no se cortan. Las plantas y elevaciones muestran el hueco en su zapata; la planta da su tamaño, su profundidad y el nivel de su fondo. Las zapatas con huecos distintos tienen marcas distintas, y el volumen de concreto de la zapata descuenta el hueco.
