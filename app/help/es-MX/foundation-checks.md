---
title: Revisiones de cimentación
summary: Revise zapatas, zapatas combinadas y losas de cimentación sobre el suelo que describa, asentamiento, una losa flexible sobre resortes, grupos de pilotes y muros de contención. Una ayuda para que un ingeniero la revise.
keywords: cimentación, zapata, zapata combinada, losa de cimentación, asentamiento, módulo de balasto, resortes, columna de borde, columna de esquina, capacidad de carga, deslizamiento, volcamiento, punzonado, cortante en una dirección, flexión, desarrollo, acero mínimo, grupo de pilotes, muro de contención, ACI 318-19
from: 8c01fe63
---

:::warning
Son verificaciones de primer orden para que un ingeniero las revise, no una aprobación de diseño. La {{ui:Presión de contacto admisible}} y el coeficiente de fricción son datos suyos: DetailCraft no conoce su suelo.
:::

La pestaña {{ui:Cimentación}} revisa las zapatas del modelo contra las cargas de columna que les asigne.

## Describir el suelo

Escriba la {{ui:Presión de contacto admisible}} y el {{ui:Coeficiente de fricción en la base}}. Ambos empiezan en 0, que significa "no capturado": la revisión entonces muestra la presión como nota y no indica que cumpla. Para el asentamiento, escriba el módulo del suelo {{ui:Es}} (MPa), su relación de Poisson y el asentamiento que admite (25 mm para empezar). Para una losa flexible, escriba un módulo de balasto {{ui:ks}}. También están el relleno sobre la zapata, el peso unitario del suelo, los factores de seguridad para deslizamiento y volcamiento (1.5 para empezar) y la resistencia a la fluencia del acero de refuerzo.

## La resistencia del concreto

Se lee del texto del concreto de cada zapata: escríbala ahí como `28 MPa`, `4000 psi`, `280 kg/cm2` o `C25/30`. Si el texto no dice ninguna que se pueda leer, la pestaña lo avisa. La flexión, el cortante, el punzonamiento y el desarrollo dicen entonces {{ui:No verificado}}, y también aparece en Problemas. La presión, el deslizamiento, el volcamiento y el acero mínimo no dependen de ella y se siguen revisando.

Si la resistencia está en otra parte de los planos, presione {{ui:Aceptar 28 MPa para las zapatas cuyo texto no la dice}}, o escriba otra en {{ui:f'c del concreto de las zapatas cuyo texto no la dice (MPa, 0 = no se dio)}}. La primera línea de cada resultado dice entonces qué resistencia se usó y que se dio en esta pestaña. La que está en el texto de una zapata siempre va primero.

## Dar las cargas

Cada zapata tiene una lista de cargas de columna. Use {{ui:Agregar una carga de columna}} y llene la fila de servicio (para capacidad de carga, deslizamiento y volcamiento) y la fila factorizada (para las revisiones de resistencia): la carga vertical P hacia abajo, las fuerzas horizontales Vx y Vy en el borde superior de la zapata, los momentos Mx y My, la posición de la columna sobre la zapata y su tamaño.

O bien, ejecute la pestaña {{ui:Análisis}} y pulse {{ui:Tomar las cargas de las columnas del análisis}}: cada apoyo que está sobre una zapata se convierte en una carga de columna, a partir de los conjuntos de servicio y factorizados que elija. Las listas empiezan en **La peor para cada zapata**: cada zapata guarda la combinación con la que peor resultan sus revisiones, y la barra de estado la nombra. Tome las cargas otra vez después de cambiar una zapata, el suelo o el análisis. No se toman cargas si el modelo cambió después del análisis, si las combinaciones ya no están al día o si las fuerzas de viento o sismo se quedaron sin su piso: un mensaje dice qué hacer primero. Las cargas que tomó antes quedan como estaban hasta que las tome de nuevo. Si no hay combinaciones de resistencia, no se toman cargas factorizadas. También se nombran las combinaciones que levantan una zapata: las revisiones de resistencia no cubren el levantamiento. Una zapata cuya columna tiene un tamaño desconocido conserva las cargas que tenía, y la barra de estado la nombra. El ancho y el peralte de la columna se toman según como está girada sobre la zapata; en un ángulo cualquiera, como el cuadrado más grande que cabe dentro de ella. Un My positivo carga más el lado +x de la zapata; un Mx positivo carga más el lado −y.

La zapata recuerda de dónde vinieron esas cargas: debajo de ellas, y en las notas de la hoja de la zapata, dice qué combinación son y entre cuántas fue la peor. Una hoja de muchas zapatas iguales con más de dos combinaciones distintas dice solo de cuántas; la pestaña {{ui:Cimentación}} tiene la de cada una. Si el análisis cambia después, dice **EL ANÁLISIS CAMBIÓ**, también en la lista del botón de advertencias de arriba, y los números siguen como estaban hasta que las tome de nuevo. También dice cuando alguien escribió otro número encima, cuando la zapata se movió o se giró, y cuando su tamaño, su concreto o el suelo cambió y la peor combinación puede ser otra. Las cargas escritas a mano, y las tomadas antes de esta versión, no dicen nada.

Una carga también puede ser un muro. Cambie el {{ui:Tipo de carga}} de una fila de {{ui:Columna}} a {{ui:Muro de concreto}} o {{ui:Muro de mampostería}}: la fila pide entonces el espesor del muro, dónde queda su centro a lo ancho de la zapata (0 = centrado) y las cargas por metro de muro (P en kN/m, Vy en kN/m, Mx en kN·m/m). El muro corre a todo lo largo de la zapata, y se dejan de usar la posición y el tamaño de la columna, Vx y My. Dé a esa zapata solo el muro.

## Qué se revisa

Con las cargas de servicio, y con el peso propio de la zapata y el relleno sumados:

- **Capacidad de carga:** la presión bajo una zapata rígida. Dentro del tercio medio, toda la base está en contacto; fuera de él, parte de la base se levanta y el pico es mayor. Una resultante fuera de la base falla.
- **Deslizamiento:** la fricción por la carga vertical contra la fuerza horizontal.
- **Volcamiento:** la distancia de la resultante al borde.
- **Asentamiento:** el asentamiento elástico de la presión media sobre un semiespacio con el módulo que dio, en el centro y en una esquina (solución de Timoshenko y Goodier para un rectángulo flexible), contra el límite. Es una cota superior para una zapata rígida y omite una capa de suelo de profundidad limitada, el alivio por el suelo excavado y la consolidación. Sin módulo, muestra la presión como nota.

Solo a partir de las cargas de columna factorizadas (ACI 318-19):

- **Flexión** en la cara de la columna, con el acero mínimo (0.0018 para varillas de 420 MPa) y las varillas que dibujó.
- **Cortante en una dirección** a d de la cara.
- **Punzonado** a d/2 alrededor de cada columna, con el momento de la columna. Para una columna cerca de un borde, la sección crítica se corta por el borde de la zapata (tres lados en un borde, dos en una esquina; ACI 318-19 22.6.4.1 y el αs menor de la Tabla 22.6.5.2), y el momento respecto al centro de la propia sección incluye el desplazamiento de la carga.
- **Desarrollo** de las varillas más allá de la cara de la columna, rectas o con sus ganchos (ACI 318-19 25.4.2.3 y 25.4.3.1). La longitud del gancho tiene en cuenta la separación a la que se colocan las varillas de la parrilla (ψr 1.0 desde 6 diámetros de varilla; si no, 1.6) y el recubrimiento (ψo 1.0 desde 6 diámetros de recubrimiento lateral; si no, 1.25), para varillas hasta la #11. Una varilla demasiado corta en cualquiera de los dos sentidos no cumple, y la línea da las dos longitudes.
- **Profundidad** sobre las varillas inferiores (150 mm).

Una zapata combinada o una losa se toma como rígida, y el cortante y el momento provienen de la estática en cortes a todo lo ancho. Entre las columnas la parte superior puede quedar en tensión: ese momento se revisa contra el concreto simple, porque la revisión no cuenta una [parrilla superior](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns). Se avisa si la carga vertical factorizada es menor que la de servicio, salvo que incline más la zapata. Cuando las cargas factorizadas por sí solas volcarían la zapata, se cuenta 0.9 de su propio peso y del relleno, y la tabla lo dice.

El peso y las varillas de los pedestales no se cuentan: sume el peso a la carga.

## Una zapata de muro

Con una carga de muro en una zapata, las revisiones se hacen en una franja de 1 m de largo a lo ancho de la zapata, por metro de muro. La capacidad de carga, el levantamiento, el deslizamiento y el volcamiento usan la parte de la franja del peso propio de la zapata y del relleno, y la presión es la de la zapata en una dirección (solo la excentricidad a lo ancho). Solo a partir de la carga factorizada del muro (ACI 318-19):

- **Flexión de la franja en el muro,** a cada lado del muro, y rige la mayor. La sección está en la cara de un muro de concreto, y a la mitad entre el centro del muro y su cara en un muro de mampostería (Tabla 13.2.7.1), así que el mismo muro da un momento mayor cuando es de mampostería. Las varillas transversales son las {{ui:Varillas a lo largo de B}} de la zapata, la capa superior, con el acero mínimo como en una zapata de columna.
- **Cortante en una dirección** a d más allá de esa sección (13.2.7.2).
- **Acero a lo largo del muro:** las varillas a lo largo del muro contra el acero mínimo por contracción y temperatura (0.0018 para varillas de 420 MPa).
- **Desarrollo** de las varillas transversales desde la sección hasta el extremo de la varilla, en el lado más corto; **profundidad**; **asentamiento** (el largo y el ancho propios de la zapata con su presión media).

No se revisa: el punzonado (una zapata de muro no lo tiene: una nota lo dice), un muro y una columna en una misma zapata (en lugar de las revisiones sale una nota que pide solo el muro), una zapata escalonada ni el detallado sísmico. Una zapata con una carga de muro no se analiza como losa flexible, aunque esa opción esté activada. Son primeras revisiones para que un ingeniero las revise.

## Una losa flexible sobre resortes

Marque {{ui:Analizar esta zapata como losa flexible sobre resortes}} cuando la zapata lleve muchas columnas y la zapata rígida sea demasiado burda. La zapata se convierte en una placa de elementos de cuatro nodos sobre un lecho de resortes (el {{ui:ks}} que escribió, concentrado en los nodos), y la carga de cada columna se reparte entre los nodos de su propia huella. Una segunda tabla da la mayor presión del suelo y el asentamiento (y la diferencia entre el mayor y el menor), el momento flector en cada dirección con el acero que necesita, la tensión en la parte superior frente a la resistencia del concreto simple (una zapata no tiene varillas superiores), el mayor cortante en una dirección contra la dirección más débil sin estribos y el punzonado con la presión de los propios resortes. La malla se refina hasta que una columna tenga tres elementos de ancho; una losa grande tarda unos segundos, y más cuando parte de ella se levanta. La presión del suelo incluye el peso propio de la losa y el relleno; en la flexión y el cortante de la losa se cancelan y se omiten. Una fuerza horizontal arriba inclina la losa por su peralte. El suelo no jala: los resortes que lo harían se sueltan, y la tabla dice cuánto de la losa se levanta. Si ningún contacto equilibra las cargas, la revisión falla y no da números.

Cada revisión no aprobada aparece en el panel {{ui:Problemas}} con su cláusula.

## Grupos de pilotes y muros de contención

{{ui:Añadir un grupo de pilotes}} coloca una malla de pilotes bajo un cabezal rígido: escriba la carga y los momentos, y lo que un pilote puede resistir a compresión y a tensión (los números del diseño de pilotes, no de esta pestaña). La reacción de cada pilote es P/n más su parte de los momentos (método elástico; un My positivo carga más el lado +x y un Mx positivo el lado −y), y se revisan la compresión mayor y cualquier tensión.

{{ui:Añadir un muro de contención}} revisa un muro en voladizo sobre relleno nivelado, por metro: presión activa de Rankine, volcamiento alrededor de la punta, deslizamiento y presión en la base. Se omite la presión pasiva frente a la punta. Una sobrecarga empuja el muro, pero su peso sobre el talón no cuenta como resistencia; la presión en la base es la peor entre contar ese peso y no contarlo. Su asistente puede ejecutar las mismas revisiones con `pile_group_check` y `retaining_wall_check`.

Los grupos de pilotes, los muros y la opción de losa flexible se guardan en el archivo del modelo, y una revisión no aprobada aparece en {{ui:Problemas}}.
