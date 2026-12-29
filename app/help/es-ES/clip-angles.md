---
title: Ángulos de alma
summary: Una el alma de una viga a un pilar o al alma de otra viga con uno o dos ángulos, atornillados o soldados a la viga en el taller y atornillados o soldados al apoyo en obra.
section: tasks
order: 31
keywords: viga a viga, viga principal, corte, ángulo de alma, ángulos de alma, doble ángulo, ángulo simple, ángulo de conexión, conexión simple, conexión de alma, conexión a cortante, atornillado, soldado, soldadura de obra, soldadura en campo, conectar
from: 894905bb
---

Los ángulos de alma son ángulos cortos en el alma de una viga: un ala se apoya en el alma y la otra en el pilar. Se fijan a la viga en el taller, con tornillos o una soldadura, y al pilar en obra, con tornillos o una soldadura. DetailCraft coloca los ángulos, corta la viga hacia atrás, taladra cada agujero, añade los tornillos y las soldaduras, y avisa de las distancias al borde y del ajuste.

## Dónde funciona

- Una viga de perfil en I que está **derecha y a escuadra en planta** con un pilar vertical de perfil en I, en su **ala** o en su **alma**.
- La misma viga en el alma de **otra viga** (la viga principal), entre sus extremos. Donde su ala chocaría con la de la viga principal se le hace un corte, como con una [cartela de cortante](topic:shear-tabs#at-a-girder), y los ángulos se centran en el alma que queda.
- La viga puede tener **pendiente**. Los angulares quedan entonces a plomo sobre el pilar y las filas de tornillos van a plomo, a las mismas alturas en el pilar y en el alma. Corte el extremo de la viga a plomo ([cortes de extremo](topic:holes-and-copes)): cortado a escuadra, los tornillos del alma quedan demasiado cerca del extremo, y un aviso lo indica. Una viga con pendiente contra una viga principal que necesitaría un corte se rechaza.
- Una viga a nivel **en ángulo en planta**, hasta 45°: [chapas plegadas](topic:clip-angles#a-beam-at-an-angle-in-plan-bent-plates) ocupan el lugar de los angulares. Más allá, use una [cartela de cortante](topic:shear-tabs).
- Un **pilar tubular** rectangular, con los angulares soldados a él.

## Añadir ángulos de alma

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Ángulos de alma}} (o elija {{ui:Añadir ángulos de alma}} en el panel {{ui:Propiedades}}).
3. Cada extremo libre de la viga que llega así a un pilar o a una viga principal recibe sus ángulos. Cada extremo de viga recibe una conexión.

Seleccione un ángulo o un tornillo para ver y cambiar los ajustes. {{ui:Aplicar a similares}} los copia a cada unión parecida que aún no tenga conexión.

## Ajustes

Los números con los que empieza son un punto de partida, no un cálculo.

| Ajuste | Empieza en | Significado |
|---|---|---|
| Ángulo | L4x4x3/8 | Cualquier ángulo del catálogo, por ejemplo L100x100x10 |
| Ángulos | Ambos lados del alma | Un ángulo o dos |
| Ala larga de un ángulo desigual | En la viga | Hacia qué lado va un ángulo como L6x4x1/2 |
| Diámetro de tornillo, Diámetro de agujero, Calidad del tornillo | 20, 22, A325 | Los mismos para los tornillos de taller y de obra |
| Filas de tornillos, Paso entre filas | 3, 75 | En las dos alas, a las mismas alturas |
| Distancia al borde (tornillos superior e inferior) | 32 | El ángulo mide (filas − 1) × paso + 2 × esta distancia |
| Grupo de tornillos elevado | 0 | 0 centra los ángulos en el canto de la viga |
| Holgura hasta el pilar | 13 | Cuánto se queda corta la viga antes del pilar |
| Línea de tornillos en la viga, desde el pilar | 60 | Desde el talón del ángulo |
| Línea de tornillos en el pilar, desde el alma de la viga | 65 | Desde el talón del ángulo. Con dos ángulos los tornillos quedan a 2 × esto + el alma de separación |
| Hasta el alma de la viga | Atornillado en el taller | O soldado: entonces esa ala no lleva agujeros |
| Al apoyo | Atornillado en obra | O soldado, en obra o en el taller: entonces esa ala y el pilar no llevan agujeros ni tornillos, y la línea de tornillos en el pilar no se usa. Véase [soldado al apoyo](topic:clip-angles#at-a-rectangular-tube-column) |
| Tamaño de la soldadura en ángulo | 6 | De la soldadura a la viga y de la soldadura al apoyo |
| Taladros rasgados en las alas del pilar, longitud | 0 | Longitud total de los taladros de los angulares en esas alas, rasgados en horizontal para ajustar la viga de lado en obra; el ancho es el diámetro del taladro. 0 = redondos. Los taladros del pilar quedan redondos |
| Dirección de los rasgados | A lo largo de la viga | Hacia dónde van esos agujeros: en horizontal (la viga se puede ajustar de lado) o de arriba abajo (se puede ajustar su altura). Elija un paso mayor que el agujero rasgado cuando van de arriba abajo |

## Unión apoyada (asiento y angular superior)

Ponga {{ui:Angulares}} en {{ui:Asiento y angular superior (apoyada)}} para apoyar la viga en vez de atornillar angulares a su alma (unión apoyada sin rigidizar de AISC):

- Un **angular de asiento** ({{ui:Angular de asiento}}, L6x4x3/8 para empezar, {{ui:Longitud del angular de asiento}} 200) va bajo el ala inferior. Su ala larga va en el pilar, con {{ui:Asiento: filas de tornillos en el pilar}} filas de dos tornillos separados {{ui:Asiento: gramil en el pilar}} (la segunda fila un paso más abajo). Su ala corta lleva dos tornillos al ala de la viga.
- Un **angular superior** ({{ui:Angular superior}}, L4x4x1/4, {{ui:Longitud del angular superior}} 150) va en el ala superior para mantener la viga en su sitio: dos tornillos al pilar y dos a la viga.
- Para un **asiento rigidizado**, ponga {{ui:Rigidizador del asiento}} en {{ui:Chapa bajo el asiento (rigidizado)}}: una chapa de {{ui:Espesor del rigidizador del asiento}} (10 para empezar) se ajusta dentro del angular de asiento, bajo el alma de la viga, con la esquina del talón recortada. Se suelda a los dos lados del angular, por ambas caras ({{ui:Tamaño de soldadura del rigidizador del asiento}}, 6), en el taller, y se expide con el pilar. Un aviso indica cuándo las tuercas junto a ella tienen poco sitio.
- {{ui:Tornillos desde el talón de los angulares}} fija la distancia de cada tornillo al talón de su angular, en las dos alas de ambos angulares. Los tornillos en las alas de la viga quedan igual de separados que en el pilar, o menos en un ala estrecha.
- La viga conserva su holgura al pilar. Los angulares se expiden con el pilar, y la viga lleva dos taladros en cada ala.
- Funciona en el ala o en el alma de un pilar, y en una jácena donde la viga entera cabe entre las alas y no se recorta. Avisos: una distancia al borde demasiado pequeña en cualquiera de los angulares, un gramil que no cabe en el ala de la viga o del pilar, y angulares demasiado largos entre las alas en el alma de un pilar.
- {{ui:Taladros rasgados en las alas de la viga, longitud}} rasga los taladros del asiento y del angular superior a lo largo de la viga, para absorber su longitud en obra. 0 = redondos; los taladros de la viga quedan redondos.
- Los detalles de obra la llaman unión apoyada. DetailCraft no dimensiona el asiento ni su rigidizador (no comprueba la flexión del asiento, el rigidizador ni el alma de la viga).

## Una viga en ángulo en planta: chapas plegadas

Donde una viga a nivel llega a su apoyo en ángulo en planta, hasta 45°, {{ui:Se hace con}} empieza en {{ui:Chapas plegadas}}: se pliegan chapas a medida en lugar de usar angulares laminados.

- {{ui:Chapa plegada, espesor}}, {{ui:Radio interior del pliegue}} (0 = una vez y media el espesor) y {{ui:Ala en el apoyo}} definen la chapa. Con una sola chapa, {{ui:De qué lado del alma}} dice dónde va.
- {{ui:Extremo de la viga}}: {{ui:A escuadra}} termina donde la esquina más cercana del ala libra el apoyo, así que los tornillos del alma quedan más lejos. {{ui:Paralelo al apoyo}} deja ponerlos más cerca.
- El plano de la pieza muestra la chapa plana, con su línea de pliegue, su ángulo y su radio, y la vista lateral plegada. Los taladros se acotan en la chapa plana.
- El plano de conjunto de la viga muestra las chapas plegadas, tal como quedan, y su longitud total llega a las puntas de las chapas.
- Si se sueldan al alma de la viga, la soldadura va solo donde la chapa apoya en el alma, a partir del extremo de la viga. Si la chapa casi no llega al alma, un problema dice cuánto moverla.
- En el lado cerrado queda poco espacio para una llave. Ejecute [Constructibilidad](topic:constructability).
- Los archivos IFC llevan la chapa plegada, pero la importación de IFC no la vuelve a leer.

## En un pilar tubular rectangular

Un tubo cerrado no deja entrar las tuercas. En {{ui:Al apoyo}} elija:

- {{ui:Con soldadura, en obra}}: los angulares van atornillados o soldados a la viga en taller, y se sueldan al pilar en obra.
- {{ui:Con soldadura en taller, el alma con tornillos en obra}}: los angulares se sueldan al pilar y la viga se atornilla a ellos en obra. Con dos angulares la viga baja entre ellos, así que hay que recortar su ala inferior, o usar un solo angular.

Los angulares y sus soldaduras deben caber en la parte plana de la pared. Las dos formas sirven también en perfiles I. Un tubo redondo se rechaza.

## Un perfil T en lugar de angulares

Elija {{ui:Perfiles T}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}. Un perfil T ({{ui:Perfil T}}, por ejemplo WT5x22.5) lleva el alma a un lado del alma de la viga y el ala en el apoyo: atornillado en un pilar o una jácena, soldado en un tubo rectangular. La viga llega a su apoyo a escuadra en planta y termina a 32 mm de él, libre del ala del perfil T y de la curva de su alma; un aviso dice cuándo la holgura que usted escribe es muy poca. Frente al perfil T de otra viga, al otro lado de un alma, un perfil T nuevo toma el mismo lado, para que los dos compartan sus tornillos.

## Conviene saber

- Los ángulos se envían con la viga: están en su conjunto, su plano y su peso; si se sueldan al apoyo en el taller, están en los del apoyo. Sus marcas de pieza empiezan por a, y los dos de una pareja son la misma pieza. La [lista de corte](topic:cut-list) los corta de barras.
- Los tornillos de la viga se marcan como montados en el taller en el plano de conjunto y se dejan fuera de los tornillos de obra en las [hojas de uniones en obra](topic:drawings).
- Soldado al pilar, cada ángulo lleva un cordón en ángulo a lo largo del borde exterior de su ala. Su longitud es la del ángulo más un retorno corto en cada extremo, igual al tamaño de la soldadura; los retornos no se dibujan. La hoja de uniones de obra muestra una soldadura de obra con su bandera.
- A una unión soldada en obra no se le añaden tornillos de montaje: indique en obra cómo se sujeta la viga mientras se suelda.
- Donde dos vigas llegan a las dos caras del alma de un pilar, suelde las dos uniones al pilar, o atornille las dos por los mismos agujeros. Con una soldada y otra atornillada, los tornillos que atraviesan el alma pueden chocar con el ángulo soldado, que no tiene agujeros para ellos; la comprobación de interferencias lo indica.
- Un aviso indica cuándo no hay sitio para la soldadura junto al ángulo en el ala o el alma del pilar, o cuándo el ángulo pasa del extremo del pilar. También indica cuándo el ángulo mide menos de cuatro veces el tamaño de su soldadura. El tamaño de la soldadura lo comprueba [Constructibilidad](topic:constructability).
- En el [análisis de pórticos](topic:frame-analysis) el extremo de la viga está articulado, como con una cartela de cortante.
- DetailCraft no comprueba la resistencia, y la comprobación EN de conexiones no cubre los ángulos de alma. Los avisos usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)), y dicen cuándo una línea de tornillos está demasiado cerca del talón del ángulo o cuándo los ángulos no encajan en la viga o en el pilar.
- Los tornillos de las dos alas están a las mismas alturas. Ejecute [Constructibilidad](topic:constructability) para ver si una llave llega a ellos, y mueva una línea de tornillos si no llega.
- Dos vigas en lados opuestos de un alma con las mismas líneas de tornillos comparten sus tornillos: un tornillo más largo atraviesa ambas, y se lista una vez. La primera viga debe permanecer sujeta con seguridad mientras se coloca la segunda: acuerde con el montador cómo, por ejemplo con una línea de tornillos distinta de la de la otra. En el alma de un pilar, y sobre un pilar, un aviso lo pide cuando las dos uniones comparten **todos** los tornillos: dé a una de ellas tornillos propios (OSHA 29 CFR 1926.756(c)). Basta una fila más o una menos si también cambia su {{ui:Grupo de tornillos elevado}} en media separación entre filas, para que las demás filas sigan coincidiendo; con dos filas más no hay que cambiar la altura; un asiento también sirve. Los tornillos que no coinciden por poco son un problema en la lista, y también dos calidades de tornillo o dos medidas de taladro para los tornillos compartidos: mientras no ponga lo mismo en las dos uniones, las listas llevan la calidad de la primera y el alma lleva un solo taladro de la medida menor.
