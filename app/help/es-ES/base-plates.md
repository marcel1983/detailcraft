---
title: Añadir placas de base y barras de anclaje
summary: Coloque una placa de base soldada con cuatro barras de anclaje bajo un pilar, defina sus dimensiones y cópiela a cada pilar similar.
keywords: placa de base, placa base, barras de anclaje, pernos de anclaje, pernos de sujeción, base de pilar, pernos de cimentación, similar
from: 02ba1a2e
---

Una unión con placa de base coloca una placa bajo el pilar, acorta el pilar en el espesor de la placa, suelda ambos entre sí y añade cuatro barras de anclaje que atraviesan orificios de la placa.

:::warning
Las dimensiones son valores de partida, no un diseño. El aplastamiento, la placa y las barras se [comprueban cuando se pide](topic:connection-checks-aisc), y también [el hormigón alrededor de los anclajes](topic:anchors-in-concrete).
:::

## Añadir una placa de base

1. Elija {{ui:Seleccionar}} ({{key:V}}) y haga clic en un pilar. Debe estar en vertical.
2. Elija {{ui:Placa de base}} en el grupo {{ui:Conectar}}, o {{ui:Añadir placa de base}} en el panel {{ui:Propiedades}}.
3. La barra de estado indica "Placa de base añadida con cuatro barras de anclaje." La nueva unión queda seleccionada.

Un pilar puede tener una placa de base. Si ya tiene una, la barra de estado indica "Este pilar ya tiene una placa de base."

## Modificarla

Seleccione la placa de base (haga clic en la placa o en una barra). En {{ui:Placa, tornillos y soldadura (mm)}}:

| Ajuste | Valor predeterminado | Qué hace |
|---|---|---|
| Espesor de la placa | 25 | El pilar se acorta en esta medida |
| Longitud de la placa | 450 | A lo largo del canto del pilar |
| Ancho de la placa | 400 | Transversal al pilar |
| Diámetro de la barra | 20 | Tamaño de la barra de anclaje |
| Diámetro del agujero | 33 | Agujero en la placa |
| Grado del tornillo | F1554 Gr 36 | El grado de la barra, como texto |
| Separación de barras (según el canto) | 350 | Entre centros de barras, a lo largo de la longitud de la placa |
| Separación de barras (transversal) | 300 | Entre centros de barras, en sentido transversal |
| Saliente de la barra sobre la placa | 100 | Desde la cara superior de la placa hasta el extremo superior de la barra |
| Empotramiento de la barra bajo la placa | 450 | Desde la cara inferior de la placa hacia abajo, dentro del hormigón |
| Tamaño del cordón de soldadura | 8 | Alrededor de la base del pilar |
| Material de la placa | A36 | Texto |
| Espacio de mortero | 0 | Espacio entre la cara superior del hormigón y la cara inferior de la placa |
| Rigidizadores | Ninguno | Elija Ninguno, 2 (alineados con el alma) o 4 (además perpendiculares a ella); véase abajo |
| Espesor, altura del rigidizador | 12, 150 | |
| Profundidad del tope a cortante | 0 | Hasta dónde llega el tope bajo la placa; 0 = sin tope |
| Espesor, ancho del tope a cortante | 25, 150 | |
| Arandelas de placa | Ninguna | En cada barra, o ninguna |
| Tamaño, espesor de la arandela | 0, 0 | 0 = el mínimo de AISC Design Guide 1 para la barra |

Longitud de la barra = empotramiento + espacio de mortero + espesor de la placa + saliente. Con los valores predeterminados son 575 mm.

## Soldaduras a tope en las alas del pilar

De forma predeterminada el pilar se suelda a la chapa con cordones en ángulo todo alrededor. En un pilar de perfil I, {{ui:Alas: soldadura}} permite soldar en cambio sus dos alas a tope, {{ui:Penetración completa (CJP)}} o {{ui:Penetración parcial (PJP)}}, con los mismos ajustes que una [chapa de testa](topic:end-plates). El alma conserva cordones en ángulo por ambos lados, el bisel se corta en las alas del pilar y el plano de taller del pilar lo anota. Un pilar de otra forma conserva sus cordones en ángulo todo alrededor, con un aviso.

## Detalles de la base: mortero, rigidizadores, tope a cortante, arandelas

Las cuatro opciones están desactivadas en una placa de base nueva y en las placas de modelos creados antes de DetailCraft 0.4.

- **Espacio de mortero.** La placa queda a esta distancia sobre la cara superior del hormigón, y las barras se alargan en la misma medida. AISC Design Guide 1 (2.10) sugiere 1 in. sobre un forjado acabado y de 1½ a 2 in. en una zapata o un pilar; más para placas grandes y para placas con tope a cortante.
- **Rigidizadores.** Placas verticales soldadas al pilar y a la placa, desde la cara del pilar hasta el borde de la placa. {{ui:Altura del rigidizador en el borde de la placa (mm)}} los hace bajar hacia el borde, y {{ui:Recorte de la esquina del rigidizador (mm)}} libra la soldadura de la esquina. **2** quedan alineados con el alma, más allá de cada ala; **4** añaden dos perpendiculares al alma, entre las alas, hasta los laterales de la placa. En un pilar tubular se sitúan en el centro de cada cara, o dos en cada una con {{ui:Dos rigidizadores por pared, separados (mm)}}; alrededor de un tubo redondo, {{ui:Rigidizadores alrededor del tubo}} reparte los que quiera. Cada uno va soldado al pilar y a la placa por ambos lados. En un pilar de angular, en T o conformado en frío no se hacen.
- **Tope a cortante.** Placa soldada en todo su perímetro bajo la placa de base, a lo largo del canto del pilar o a través de él, centrada. DetailCraft avisa si no es más profundo que el espacio de mortero. {{ui:Holgura del hueco alrededor del tope (mm)}} hace el hueco en la zapata a la que está unida la placa de base. La [comprobación de interferencias](topic:clash-check) deja fuera el tope y la zapata.
- **Arandelas de placa.** Una arandela cuadrada en cada barra, apoyada sobre la placa de base, que aparece en el conjunto del pilar como suelta (se suministra con el pilar: Design Guide 1, 2.6). {{ui:Soldadura de arandelas de placa (mm)}} las suelda en obra. Con tamaño y espesor 0, DetailCraft toma la arandela mínima de AISC Design Guide 1, 2.ª ed., Tabla 2.3 para la barra; una barra métrica toma la siguiente medida en pulgadas (una barra M20 usa la fila de 7/8 in.: 2½ in. × 5/16 in.). El panel de propiedades muestra el tamaño usado. El agujero de la arandela es el diámetro de la barra + 1/16 in.: es una elección de DetailCraft, la tabla no la indica. DetailCraft avisa cuando las barras podrían no sobresalir lo suficiente para la arandela y una tuerca (saliente menor que el espesor de la arandela + el diámetro de la barra).

La Tabla 2.3 de Design Guide 1 también recomienda el agujero de la barra en la placa: 1-5/16 in. para una barra de ¾ in., 1-9/16 in. para ⅞ in., 1-13/16 in. para 1 in. DetailCraft no cambia el tamaño del agujero que usted indique.

También aparecen avisos cuando los agujeros de las barras están a menos de 1.2 × el diámetro del agujero del borde de la placa, cuando las barras caen dentro del contorno del pilar o cuando la placa es más pequeña que el pilar. También se avisa de un diámetro de barra menor que 1 mm, un agujero más pequeño que su barra, barras más juntas que el diámetro de una barra o de su agujero, una soldadura en ángulo menor que 1 mm y una soldadura sin tamaño definido.

## Otras distribuciones de barras y placas redondas

{{ui:Distribución de barras}} indica dónde van las barras:

| Distribución | Qué se escribe |
|---|---|
| {{ui:Cuatro barras}} | Las dos separaciones de arriba |
| {{ui:Hileras, todas llenas}} | Cuántas a lo largo y a lo ancho, y las dos separaciones, ahora de una barra a la siguiente |
| {{ui:Hileras, solo en el contorno}} | Lo mismo, sin las de dentro |
| {{ui:En círculo}} | Cuántas, el diámetro del círculo y el ángulo de la primera |
| {{ui:Escritas una por una}} | La posición de cada una en {{ui:Barras y agujeros por posición}}, desde el centro del pilar |

{{ui:Contorno de la placa}} hace redonda la placa, con la longitud de la placa como diámetro. Los agujeros de mortero también se escriben por posición: x, y y diámetro. Las posiciones se cuentan vistas desde arriba: x a lo largo del canto del pilar, y hacia la izquierda de x, y los ángulos desde x en sentido antihorario. Es igual sin importar desde qué extremo se dibujó el pilar. Las distribuciones de los planos muestran las dos letras.

Una placa de más de 600 mm de ancho o con tope de cortante que no los tenga recibe un aviso (Design Guide 1).

Una barra que se sale de la placa, que choca con el pilar, un rigidizador, el tope de cortante u otra barra, o que queda dentro de un tubo se indica con su posición. También las arandelas de placa que se solapan. No se mueve nada.

El plano de anclajes las traza donde realmente están. Cuando una placa de base tiene algo más que las cuatro barras de siempre, una segunda hoja, **Distribuciones de barras**, dibuja cada distribución una vez. Acota las barras y los agujeros de mortero, e indica la nivelación, la soldadura de obra de las arandelas de placa, y el tamaño y la profundidad del hueco del tope de cortante.

## Nivelación

{{ui:Nivelación}} añade una tuerca de nivelación y su arandela bajo la placa en cada barra, o una placa de nivelación delgada y suelta. Las dos necesitan espacio en el mortero, y un aviso indica cuándo falta. La placa de nivelación se coloca y se rellena antes de que llegue el pilar: es una pieza aparte, con su marca y su plano, y no sale en el plano de conjunto del pilar.

Los taladros de la placa para los pernos de anclaje pueden ser rasgados: escriba su longitud en {{ui:Rasgados para los pernos de anclaje, longitud total (0: redondos)}} y active las arandelas de chapa. Consulte [Taladros holgados y rasgados en las uniones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Copiarla a pilares similares

1. Seleccione la placa de base.
2. Elija {{ui:Aplicar a similares (n)}}, o {{ui:Similares}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada pilar vertical con el mismo perfil que no tenga placa de base y que no esté apoyado sobre otro pilar recibe una copia.

## Placas de base y zapatas

Una placa de base no necesita zapata, y DetailCraft nunca hace una para ella. Coloque las zapatas con {{ui:Zapata}}, o [bajo muchos pilares a la vez](topic:footings-and-rebar#footings-under-many-columns).

Para comprobar una contra la otra, únalas: elija la zapata en {{ui:Se apoya en}} en el panel de la placa de base, o use {{ui:Unir placas de base a zapatas}} en el menú {{ui:Más}} del grupo {{ui:Conectar}} para todas las que tienen exactamente una zapata bajo su pilar. DetailCraft indica entonces cuándo:

- la cara superior de la zapata no está en la cara inferior del mortero; {{ui:Colocar la zapata bajo este pilar}} la mueve ahí cuando usted lo pide;
- la placa o el hueco se salen de la zapata, o las barras de anclaje salen por debajo o entran en su recubrimiento;
- las barras de anclaje, el hueco o la placa chocan con la armadura de la zapata;
- sobre un [pedestal](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns): su parte superior no está en el mortero, la placa se sale de él, hay barras de anclaje cerca de su lado o fuera de sus cercos, o tiene muy pocos cercos cerca de la parte superior;
- el pilar o la zapata se ha movido sin el otro desde que los unió. Coloque la zapata bajo el pilar, o elija {{ui:Dejar la zapata donde está}}.

Cómo sujeta el hormigón a las barras se comprueba [cuando se pide](topic:anchors-in-concrete). La armadura que cruza el hueco se indica, no se corta. Las plantas y los alzados muestran el hueco en su zapata; la planta da su tamaño, su profundidad y la cota de su fondo. Las zapatas con huecos distintos tienen marcas distintas, y el volumen de hormigón de la zapata descuenta el hueco.
