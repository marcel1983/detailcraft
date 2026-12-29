---
title: Ángulos de alma
summary: Conecte el alma de una viga a una columna o al alma de otra viga con uno o dos ángulos, atornillados o soldados a la viga en el taller y atornillados o soldados al soporte en obra.
section: tasks
order: 31
keywords: viga a viga, viga principal, despatín, ángulo de alma, ángulos de alma, doble ángulo, ángulo simple, ángulo de conexión, conexión simple, conexión de alma, conexión a cortante, atornillado, soldado, soldadura de obra, soldadura en campo, conectar
from: 894905bb
---

Los ángulos de alma son ángulos cortos en el alma de una viga: un ala se apoya en el alma y la otra en la columna. Se fijan a la viga en el taller, con pernos o una soldadura, y a la columna en obra, con pernos o una soldadura. DetailCraft coloca los ángulos, recorta la viga, taladra cada agujero, agrega los pernos y las soldaduras, y advierte de las distancias al borde y del ajuste.

## Dónde funciona

- Una viga de perfil en I que está **derecha y a escuadra en planta** con una columna vertical de perfil en I, en su **patín** o en su **alma**.
- La misma viga en el alma de **otra viga** (la viga principal), entre sus extremos. Donde su patín chocaría con el de la viga principal se le hace un despatín, como con una [placa de cortante](topic:shear-tabs#at-a-girder), y los ángulos se centran en el alma que queda.
- La viga puede tener **pendiente**. Los ángulos quedan entonces a plomo sobre la columna y las filas de pernos van a plomo, a las mismas alturas en la columna y en el alma. Corte el extremo de la viga a plomo ([cortes de extremo](topic:holes-and-copes)): cortado a escuadra, los pernos del alma quedan muy cerca del extremo, y una advertencia lo dice. Una viga con pendiente contra una viga principal que necesitaría despatín se rechaza.
- Una viga a nivel **en ángulo en planta**, hasta 45°: [placas dobladas](topic:clip-angles#a-beam-at-an-angle-in-plan-bent-plates) toman el lugar de los ángulos. Más allá, use una [placa de cortante](topic:shear-tabs).
- Una **columna tubular** rectangular, con los ángulos soldados a ella.

## Agregar ángulos de alma

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Ángulos de alma}} (o elija {{ui:Agregar ángulos de alma}} en el panel {{ui:Propiedades}}).
3. Cada extremo libre de la viga que llega así a una columna o a una viga principal recibe sus ángulos. Cada extremo de viga recibe una conexión.

Seleccione un ángulo o un perno para ver y cambiar los ajustes. {{ui:Aplicar a similares}} los copia a cada unión parecida que aún no tenga conexión.

## Ajustes

Los números con los que empieza son un punto de partida, no un diseño.

| Ajuste | Empieza en | Significado |
|---|---|---|
| Ángulo | L4x4x3/8 | Cualquier ángulo del catálogo, por ejemplo L100x100x10 |
| Ángulos | Ambos lados del alma | Un ángulo o dos |
| Ala larga de un ángulo desigual | En la viga | Hacia qué lado va un ángulo como L6x4x1/2 |
| Diámetro de perno, Diámetro de agujero, Grado del perno | 20, 22, A325 | Los mismos para los pernos de taller y de obra |
| Filas de pernos, Paso entre filas | 3, 75 | En las dos alas, a las mismas alturas |
| Distancia al borde (pernos superior e inferior) | 32 | El ángulo mide (filas − 1) × paso + 2 × esta distancia |
| Grupo de pernos elevado | 0 | 0 centra los ángulos en el peralte de la viga |
| Holgura hasta la columna | 13 | Cuánto se queda corta la viga antes de la columna |
| Línea de pernos en la viga, desde la columna | 60 | Desde el talón del ángulo |
| Línea de pernos en la columna, desde el alma de la viga | 65 | Desde el talón del ángulo. Con dos ángulos los pernos quedan a 2 × esto + el alma de separación |
| Hasta el alma de la viga | Atornillado en el taller | O soldado: entonces ese ala no lleva agujeros |
| Al soporte | Atornillado en obra | O soldado, en obra o en el taller: entonces esa ala y la columna no llevan agujeros ni pernos, y la línea de pernos en la columna no se usa. Véase [soldado al soporte](topic:clip-angles#at-a-rectangular-tube-column) |
| Tamaño de la soldadura de filete | 6 | De la soldadura a la viga y de la soldadura al soporte |
| Agujeros ranurados en las alas de la columna, largo | 0 | Largo total de los agujeros de los ángulos en esas alas, ranurados en horizontal para ajustar la viga de lado en obra; el ancho es el diámetro del agujero. 0 = redondos. Los agujeros de la columna quedan redondos |
| Dirección de las ranuras | A lo largo de la viga | Hacia dónde van esos agujeros: en horizontal (la viga se puede ajustar de lado) o de arriba abajo (se puede ajustar su altura). Elija un paso mayor que el agujero ranurado cuando van de arriba abajo |

## Conexión asentada (asiento y ángulo superior)

Ponga {{ui:Ángulos}} en {{ui:Asiento y ángulo superior (asentada)}} para apoyar la viga en vez de atornillar ángulos a su alma (conexión asentada no rigidizada de AISC):

- Un **ángulo de asiento** ({{ui:Ángulo de asiento}}, L6x4x3/8 para empezar, {{ui:Longitud del ángulo de asiento}} 200) va bajo el patín inferior. Su ala larga va en la columna, con {{ui:Asiento: filas de pernos en la columna}} filas de dos pernos separados {{ui:Asiento: gramil en la columna}} (la segunda fila un paso más abajo). Su ala corta lleva dos pernos al patín de la viga.
- Un **ángulo superior** ({{ui:Ángulo superior}}, L4x4x1/4, {{ui:Longitud del ángulo superior}} 150) va en el patín superior para mantener la viga en su lugar: dos pernos a la columna y dos a la viga.
- Para un **asiento rigidizado**, ponga {{ui:Rigidizador del asiento}} en {{ui:Placa bajo el asiento (rigidizado)}}: una placa de {{ui:Espesor del rigidizador del asiento}} (10 para empezar) se ajusta dentro del ángulo de asiento, bajo el alma de la viga, con la esquina del talón recortada. Se suelda a las dos alas, por ambos lados ({{ui:Tamaño de soldadura del rigidizador del asiento}}, 6), en el taller, y se embarca con la columna. Una advertencia avisa cuando las tuercas junto a ella tienen poco espacio.
- {{ui:Pernos desde el talón de los ángulos}} fija la distancia de cada perno al talón de su ángulo, en las dos alas de ambos ángulos. Los pernos en los patines de la viga quedan igual de separados que en la columna, o menos en un patín angosto.
- La viga conserva su holgura a la columna. Los ángulos se embarcan con la columna, y la viga lleva dos agujeros en cada patín.
- Funciona en el patín o en el alma de una columna, y en una viga principal donde la viga entera cabe entre los patines y no se recorta. Advertencias: una distancia al borde muy pequeña en cualquiera de los ángulos, un gramil que no cabe en el patín de la viga o de la columna, y ángulos demasiado largos entre los patines en el alma de una columna.
- {{ui:Agujeros ranurados en las alas de la viga, largo}} ranura los agujeros del asiento y del ángulo superior a lo largo de la viga, para absorber su longitud en obra. 0 = redondos; los agujeros de la viga quedan redondos.
- Los detalles de campo la llaman conexión asentada. DetailCraft no dimensiona el asiento ni su rigidizador (no revisa la flexión del asiento, el rigidizador ni el alma de la viga).

## Una viga en ángulo en planta: placas dobladas

Donde una viga a nivel llega a su apoyo en ángulo en planta, hasta 45°, {{ui:Se hace con}} empieza en {{ui:Placas dobladas}}: se doblan placas a la medida en lugar de usar ángulos laminados.

- {{ui:Placa doblada, espesor}}, {{ui:Radio interior del doblez}} (0 = una vez y media el espesor) y {{ui:Ala en el apoyo}} definen la placa. Con una sola placa, {{ui:De qué lado del alma}} dice dónde va.
- {{ui:Extremo de la viga}}: {{ui:A escuadra}} termina donde la esquina más cercana del patín libra el apoyo, así que los pernos del alma quedan más lejos. {{ui:Paralelo al apoyo}} deja ponerlos más cerca.
- El plano de la pieza muestra la placa plana, con su línea de doblez, su ángulo y su radio, y la vista lateral doblada. Los agujeros se acotan en la placa plana.
- El plano de ensamble de la viga muestra las placas dobladas, tal como quedan, y su largo total llega a las puntas de las placas.
- Si se sueldan al alma de la viga, la soldadura va solo donde la placa apoya en el alma, a partir del extremo de la viga. Si la placa casi no llega al alma, un problema dice cuánto moverla.
- Del lado cerrado queda poco espacio para una llave. Ejecute [Constructibilidad](topic:constructability).
- Los archivos IFC llevan la placa doblada, pero la importación de IFC no la vuelve a leer.

## En una columna tubular rectangular

Un tubo cerrado no deja entrar las tuercas. En {{ui:Al apoyo}} elija:

- {{ui:Con soldadura, en obra}}: los ángulos van con pernos o soldadura a la viga en taller, y se sueldan a la columna en obra.
- {{ui:Con soldadura en taller, el alma con pernos en obra}}: los ángulos se sueldan a la columna y la viga se une a ellos con pernos en obra. Con dos ángulos la viga baja entre ellos, así que hay que recortar su patín inferior, o usar un solo ángulo.

Los ángulos y sus soldaduras deben caber en la parte plana de la pared. Las dos formas sirven también en perfiles I. Un tubo redondo se rechaza.

## Un perfil T en lugar de ángulos

Elija {{ui:Perfiles T}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}. Un perfil T ({{ui:Perfil T}}, por ejemplo WT5x22.5) lleva el alma a un lado del alma de la viga y el patín en el apoyo: con pernos en una columna o una viga principal, soldado en un tubo rectangular. La viga llega a su apoyo a escuadra en planta y termina a 32 mm de él, libre del patín del perfil T y de la curva de su alma; un aviso dice cuándo la holgura que usted escribe es muy poca. Frente al perfil T de otra viga, al otro lado de un alma, un perfil T nuevo toma el mismo lado, para que los dos compartan sus pernos.

## Conviene saber

- Los ángulos se envían con la viga: están en su ensamblaje, su plano y su peso; si se sueldan al soporte en el taller, están en los del soporte. Sus marcas de parte empiezan por a, y los dos de una pareja son la misma pieza. La [lista de corte](topic:cut-list) los corta de varillas o barras.
- Los pernos de la viga se marcan como colocados en el taller en el plano de ensamblaje y se dejan fuera de los pernos de obra en las [hojas de conexiones de campo](topic:drawings).
- Soldado a la columna, cada ángulo lleva una soldadura de filete a lo largo del borde exterior de su ala. Su longitud es la del ángulo más un retorno corto en cada extremo, igual al tamaño de la soldadura; los retornos no se dibujan. La hoja de conexiones de obra muestra una soldadura de obra con su bandera.
- A una conexión soldada en obra no se le agregan pernos de montaje: indique en obra cómo se sujeta la viga mientras se suelda.
- Donde dos vigas llegan a las dos caras del alma de una columna, suelde las dos conexiones a la columna, o atornille las dos por los mismos agujeros. Con una soldada y otra atornillada, los pernos que atraviesan el alma pueden chocar con el ángulo soldado, que no tiene agujeros para ellos; la revisión de interferencias lo indica.
- Un aviso indica cuándo no hay sitio para la soldadura junto al ángulo en el ala o el alma de la columna, o cuándo el ángulo pasa del extremo de la columna. También indica cuándo el ángulo mide menos de cuatro veces el tamaño de su soldadura. El tamaño de la soldadura lo revisa [Constructibilidad](topic:constructability).
- En el [análisis de marcos](topic:frame-analysis) el extremo de la viga es articulado, como con una placa de cortante.
- DetailCraft no revisa la resistencia, y la revisión EN de conexiones no cubre los ángulos de alma. Las advertencias usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)), y dicen cuándo una línea de pernos está demasiado cerca del talón del ángulo o cuándo los ángulos no caben en la viga o en la columna.
- Los pernos de las dos alas están a las mismas alturas. Ejecute [Constructabilidad](topic:constructability) para ver si una llave llega a ellos, y mueva una línea de pernos si no llega.
- Dos vigas en lados opuestos de un alma con las mismas líneas de pernos comparten sus pernos: un perno más largo atraviesa ambas, y se lista una vez. La primera viga debe permanecer sujeta con seguridad mientras se coloca la segunda: acuerde con el montador cómo, por ejemplo con una línea de pernos distinta de la de la otra. En el alma de una columna, y sobre una columna, un aviso lo pide cuando las dos uniones comparten **todos** los pernos: dé a una de ellas pernos propios (OSHA 29 CFR 1926.756(c)). Basta una fila más o una menos si también cambia su {{ui:Grupo de pernos elevado}} en media separación entre filas, para que las demás filas sigan coincidiendo; con dos filas más no hay que cambiar la altura; un asiento también sirve. Los pernos que no coinciden por poco son un problema en la lista, y también dos grados de perno o dos medidas de agujero para los pernos compartidos: mientras no ponga lo mismo en las dos uniones, las listas llevan el grado de la primera y el alma lleva un solo agujero de la medida menor.
