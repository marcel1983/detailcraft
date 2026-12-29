---
title: Placas de cortante
summary: Atornille el alma de una viga a una placa soldada en taller a una columna o al alma de otra viga, también donde la viga llega con un ángulo en planta o con pendiente.
keywords: viga a viga, viga principal, viga secundaria, relleno, placa prolongada, rigidizador, recorte, placa de cortante, placa simple, placa de aleta, conexión simple, conexión de alma, esviaje, oblicua, con pendiente, inclinada, viga en ángulo, atornillada, conectar
from: de4938ce
---

Una placa de cortante (placa simple, placa de aleta) es una placa soldada a la columna en taller; en obra, el alma de la viga se atornilla a ella con una hilera vertical de pernos. DetailCraft coloca la placa, recorta la viga para que quede libre de la columna, perfora los agujeros en la placa y en el alma de la viga, agrega los pernos y la soldadura, y advierte sobre las distancias a los bordes y el ajuste.

## Dónde funciona

- Una viga (perfil I o canal) cuyo extremo queda sobre la línea de una columna de perfil I **vertical**, uniéndose a su **patín** o a su **alma**.
- Una viga cuyo extremo queda sobre la línea de **otra viga** (la viga principal), entre sus extremos: un perfil en I a nivel, con el alma vertical, lo bastante cerca en altura para que la viga se una a su alma. Donde un extremo de viga coincide con ambas, lo toma la columna.
- **A escuadra, oblicua en planta o con pendiente**: la placa sigue el alma de la viga y la viga se recorta para que su esquina más cercana conserve la separación con la columna. Una viga que sube o baja más de 60° se rechaza. Una placa que no llegaría a tocar el patín de la columna no se construye.

## Agregar placas de cortante

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Placas de cortante}} (o elija {{ui:Agregar placas de cortante}} en el panel {{ui:Propiedades}}).
3. Cada extremo libre de la viga que llega a una columna o a una viga principal recibe una placa. Cada extremo de viga admite una sola conexión: una placa de cortante o una placa de extremo.

Seleccione una placa (haga clic en ella o en un perno) para ver y cambiar su configuración. {{ui:Aplicar a similares}} la copia, como placa de cortante, a cada unión parecida que aún no tenga conexión.

## Configuración (mm)

| Opción | Inicia en | Significado |
|---|---|---|
| Espesor de placa | 10 | El espesor de la placa |
| Ancho de placa | 115 | Qué tanto sobresale la placa desde la cara de la columna, a lo largo de la viga |
| Diámetro de perno, diámetro de agujero, grado del perno | 20, 22, A325 | Igual que en las placas de extremo |
| Hileras de pernos, paso entre hileras | 3, 75 | Los pernos de la hilera vertical |
| Distancia al borde (pernos superior e inferior) | 38 | Desde los pernos superior e inferior hasta los extremos de la placa; la placa tiene un peralte de (hileras − 1) × paso + 2 × este valor |
| Elevación del grupo de pernos | 0 | 0 centra los pernos en el peralte de la viga |
| Separación a la columna | 13 | Separación libre entre la columna y la esquina más cercana de la viga |
| Línea de pernos desde la cara de la columna | 65 | A lo largo de la viga, desde la cara de la columna hasta los pernos |
| Agujeros ranurados en la placa, longitud | 0 | Longitud total de los agujeros de la placa, para poder desplazar la viga en obra; el diámetro del agujero es su ancho. 0 = redondos. Los agujeros de la viga siguen siendo redondos |
| Dirección de las ranuras | A lo largo de la viga | Hacia dónde van esos agujeros: a lo largo de la viga, o de arriba abajo. Elija un paso mayor que el agujero ranurado cuando van de arriba abajo |
| Placa sobre el alma de la viga | Un lado | O el otro lado |
| Placa elevada sobre sus pernos | 0 | Cuando los pernos no están en el centro de la placa; por debajo de 0 la baja |
| Longitud del perno | 0 | Una longitud que se usa tal como se escribe, por ejemplo 38; 0 la calcula |
| Holgura de longitud del perno | 30 | Se suma al agarre (placa + alma de la viga), solo donde {{ui:Largo de los pernos}} es {{ui:Agarre más holgura}} o el perno no tiene tabla ([Largo de los pernos](topic:bolt-lengths)) |
| Tamaño de la soldadura de filete | 6 | De ambos lados de la placa a la columna |

## En una viga principal

Cuando el patín de la viga chocaría con el de la viga principal, elija qué cede en {{ui:En el patín de la viga principal}}:

- {{ui:Placa más larga, viga sin recorte}} (así empieza): la viga se detiene libre del patín de la viga principal por la separación, y la placa crece para alcanzarla. El ancho de placa y la línea de pernos que escribe se miden entonces desde el borde del patín. Los pernos quedan más lejos del alma de la viga principal, lo que carga más la placa y la viga principal: haga que el ingeniero lo revise.
- {{ui:Viga con recorte}}: la placa tiene el ancho escrito, y el patín de la viga se recorta arriba, abajo o en ambos lados, pasando el patín y el filete de la viga principal. Solo vigas a nivel. Los pernos se centran en el alma que queda.

Una viga lo bastante pequeña para pasar entre los patines ni se recorta ni se deja atrás. Los recortes siguen a la viga principal cuando cambia de tamaño, se muestran en los planos y van al archivo NC. Un recorte que haya escrito en esa esquina se queda como lo escribió.

{{ui:Placa en la viga principal}} puede ser {{ui:Del alto que piden sus pernos}} o {{ui:Todo el peralte, como rigidizador}}: la placa llena entonces la viga principal entre sus patines, con las esquinas recortadas en los filetes del alma, y se estrecha hasta los pernos. Los recortes y el radio de sus esquinas interiores se pueden escribir. Solo vigas a escuadra y a nivel.

## En el alma de una columna

La viga entra entre los patines de la columna, hasta la separación con el alma. Con {{ui:La viga termina antes de ellos}} en {{ui:En los patines de la columna}}, se detiene fuera de sus puntas y la placa crece para alcanzarla, como en una viga principal. La placa puede ser entonces más alta dentro de la columna que en los pernos.

## En una columna tubular

Una viga también llega a una columna tubular vertical, cuadrada, rectangular o redonda. Elija cómo en {{ui:En la columna tubular}}:

- {{ui:Sobre la pared}}: la placa se suelda por fuera de la pared. En un tubo rectangular debe quedar en la parte plana de la pared, fuera de las esquinas redondeadas. Se avisa de una pared esbelta (AISC 360-22, Tabla B4.1a).
- {{ui:Pasante por el tubo}}: se cortan ranuras en las dos paredes y la placa pasa por ellas, soldada en cada una. {{ui:Placa más allá de la pared opuesta}} dice cuánto sale por atrás, y {{ui:Holgura total de la ranura}} cuánto más grande es la ranura que la placa. La viga debe ir a nivel y a escuadra con el tubo. Las ranuras son cortes reales: están en los planos de la columna.

Para dos vigas a nivel alineadas a los dos lados de un tubo, seleccione las dos (o la columna) y elija {{ui:Placas pasantes}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}: reciben **una** sola placa, con pernos en las dos almas. Cambie esa placa en la primera de las dos uniones. Si las almas no tienen el mismo espesor, un aviso da el suplemento que hace falta. Si las vigas no tienen el mismo peralte y la placa entraría en un patín, se mueve un grupo de pernos para que la placa quepa en las dos almas, y el mensaje bajo la vista dice de dónde a dónde; si no cabe a ninguna altura, también lo dice. Las vigas que cruzan la columna en el otro sentido no pueden llevar una placa por el mismo lugar: el primer par conserva la suya, y el mensaje nombra las uniones que quedaron como estaban.

El plano de ensamble de la columna da cuánto sale la placa de cada pared. Una placa que no está a escuadra con su columna, o que va en un tubo redondo, lleva ahí su ángulo.

En un tubo redondo el extremo de la placa es recto, así que queda un poco separado de la pared por un lado. Un aviso dice cuánto si pasa de 1.6 mm.

## Dos columnas de pernos y placa extendida

- {{ui:Columnas de pernos en el alma de la viga}} en 2 pone una segunda columna de pernos en la placa y en el alma de la viga. {{ui:Segunda columna de pernos}} puede ir {{ui:Al tresbolillo}}: sus pernos quedan entre las filas de la primera, uno menos. La placa crece para recibirlos.
- {{ui:Placa extendida en}} aleja del apoyo el extremo de la viga y sus pernos, con una placa más larga. Una placa extendida trabaja a flexión: pida que la calculen.

## Sobre un refuerzo

Donde hay una placa soldada al alma o al patín de la columna, dé su espesor en {{ui:Placa sobre la cara de la columna: espesor}}. La placa, y las [placas de patín](topic:flange-plates) igualmente, empiezan entonces en la cara de la placa. La viga y los pernos quedan donde estaban. El refuerzo es una parte aparte: agréguelo como una placa.

## Conviene saber

- La placa forma parte del ensamble de la columna (soldada en taller); el ensamble de la viga solo tiene sus agujeros.
- Una viga oblicua o con pendiente se recorta más que una a escuadra para que su esquina más cercana conserve la separación. DetailCraft corta las vigas a escuadra: el fabricante corta el extremo según convenga. El borde de la placa en la columna también se dibuja a escuadra.
- La resistencia se revisa solo cuando usted lo pide, según [AISC 360-22](topic:connection-checks-aisc) o [EN 1993-1-8](topic:connection-checks); la revisión EN no se ejecuta en una viga principal, en un tubo, con dos columnas de pernos ni con una placa extendida. Las advertencias usan los mínimos de la norma del proyecto para distancias al borde y paso, AISC 360-22 o EN 1993-1-8 ([Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)), e indican cuándo la placa es más profunda que el alma de la viga entre sus filetes o pasa de su parte plana, o cuándo los pernos quedan demasiado cerca del extremo cortado de la viga.
- Con agujeros ranurados, las distancias al borde se verifican contra el mínimo mayor de una ranura: 1.5 diámetros de agujero según EN 1993-1-8 (Tabla 3.3, e3 y e4), la tabla J3.5 según AISC 360-22, se señala una ranura mayor que 2.5 diámetros de perno, y la verificación EN de la conexión no se ejecuta. No se agregan arandelas de placa sobre las ranuras: pídalas en sus notas cuando la conexión las necesite.
- La [verificación de interferencias](topic:clash-check) excluye una placa y los miembros que une: deben encontrarse.
