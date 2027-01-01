---
title: Unir vigas a pilares con chapas de testa
summary: Añada chapas de testa atornilladas donde una viga llega a un ala o alma de pilar, ajuste la placa, los tornillos y la soldadura, y copie la unión a todas las juntas similares.
keywords: chapa de testa, unión a momento, unión atornillada, junta, tornillos, soldadura, chapa prolongada, enrasada, similar, copiar unión, componente
from: b8841917
---

Una unión con chapa de testa suelda una placa al extremo de la viga y la atornilla al ala o al alma del pilar. DetailCraft coloca la placa, corta la viga hacia atrás, taladra agujeros coincidentes en la placa y en el ala del pilar, añade los tornillos y la soldadura, y comprueba las distancias a borde y las separaciones.

:::warning
DetailCraft no calcula uniones. Los ajustes son valores de partida para que los cambie; la resistencia se calcula en la [comprobación de resistencia](topic:connection-checks-aisc), cuando tiene las fuerzas. Los avisos de borde y separación usan los mínimos de la norma del proyecto, AISC 360-22 o EN 1993-1-8 ([Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)).
:::

## Qué puede unir

- Una viga de perfil doble T **en posición vertical** (rotación 0), horizontal o con pendiente de hasta 30°. La placa queda a plomo sobre el pilar, sus tornillos son horizontales y una viga con pendiente se corta a plomo contra ella.
- Al **ala** o al **alma** de un pilar de perfil doble T **vertical**. También sirve una viga en ángulo en planta: la placa se apoya plana en el ala o en el alma, la cara respecto a la que la viga esté más cerca de la escuadra, con sus tornillos centrados donde llega la viga, y el extremo de la viga se corta según la placa.
- El extremo de la viga debe situarse sobre la línea del pilar, entre la base y la cabeza del pilar.

Una viga puede tener pendiente y además llegar al pilar en ángulo en planta. La chapa queda a plomo y plana sobre el pilar, el extremo de la viga se corta contra ella en los dos sentidos, y las alas se sueldan en ángulo, no a tope. Un pilar de tubo cuadrado o rectangular recibe [una chapa en el alma de la viga](topic:end-plates#to-a-tube-column). Las vigas que no son doble T se rechazan con un motivo: use [cartelas de cortante](topic:shear-tabs) para esos casos; para una unión atornillada simple a una viga a escuadra, véase [Ángulos de alma](topic:clip-angles). En un alma, la placa y las alas de la viga deben caber entre las alas del pilar; DetailCraft avisa cuando no caben.

:::tip
Con rotación 0, las alas de un pilar miran en la dirección numerada de la rejilla (x). Una viga que va de A a B llega al alma y recibe una chapa de testa en el alma.
:::

## Añadir chapas de testa a una viga

1. Elija {{ui:Seleccionar}} ({{key:V}}) y haga clic en la viga.
2. Elija {{ui:Chapas de testa}} en el grupo {{ui:Conectar}}, o {{ui:Añadir chapas de testa}} en el panel {{ui:Propiedades}}.
3. Cada extremo libre de la viga que llega a un pilar recibe una placa. La barra de estado dice "2 chapas de testa añadidas. Seleccione una para cambiar su placa, tornillos y soldadura; Similares la copia a juntas como ella."
4. La primera chapa de testa nueva queda seleccionada y sus ajustes aparecen en el panel {{ui:Propiedades}}.

Si no ocurre nada, lea la barra de estado:

- "Esta viga no termina en la línea de un pilar ni a escuadra en el alma de otra viga. Las chapas de testa van ahí."
- "Ambos extremos ya tienen uniones."

## Unir un nudo a la vez

Cada extremo de una viga tiene su propia unión, así que los dos pueden ser distintos. Seleccione solo la viga para ver sus dos extremos, o la viga y un pilar para ver solo el nudo donde se juntan. {{ui:Propiedades}} empieza entonces con {{ui:Uniones por nudo}}: en cada nudo, una lista con solo las uniones que aplican a esos dos perfiles y a la forma en que se juntan.

1. Elija una de la lista y pulse {{ui:Unir}}. Se añade en ese nudo y en ningún otro.
2. Un nudo que ya tiene unión muestra su nombre, con {{ui:Editar}} para sus valores, y una lista para cambiarla por otra.

Un pilar solo ofrece lo que va en el pilar: una placa base en el pie, o una placa en la coronación donde una viga pasa por encima. Dos vigas o dos pilares en línea ofrecen un empalme. Los botones que no aplican a lo seleccionado quedan apagados.

En la vista se dibuja una caja alrededor de cada unión. **Haga doble clic en la caja** para abrir los valores de esa unión. {{ui:Cajas de unión}}, junto a {{ui:Ajustar}}, oculta las cajas y las vuelve a mostrar.

## Cambiar la placa, los tornillos y la soldadura

Haga clic en la chapa de testa (o en uno de sus tornillos) para seleccionar la unión. Bajo {{ui:Placa, tornillos y soldadura (mm)}}:

| Ajuste | Valor por defecto | Qué hace |
|---|---|---|
| Espesor de placa | 20 | El espesor de la placa; también cuánto se corta la viga hacia atrás más allá del ala |
| Ancho de placa | 180 | Transversal a la unión |
| Prolongación sobre la viga | 0 | Por encima del ala superior; con valores mayores que 0 se obtiene una chapa de testa prolongada |
| Prolongación bajo la viga | 0 | Por debajo del ala inferior |
| Diámetro del tornillo | 20 | Tamaño nominal del tornillo |
| Diámetro del agujero | 22 | Su holgura en la placa y en el ala del pilar |
| Calidad del tornillo | A325 | Texto; se imprime en la lista de materiales |
| Filas de tornillos | 4 | Filas de dos tornillos, centradas en la altura de la placa |
| Paso entre filas | 75 | Separación vertical entre filas |
| Gramil | 100 | Separación horizontal entre los dos tornillos de una fila |
| Espacio entre las dos mitades de las filas | 0 | 0 reparte las filas por igual. Si se escribe, un número par de filas se va en dos mitades, por ejemplo alrededor de las dos alas de una chapa de testa a momento |
| Longitud del tornillo | 0 | Una longitud que se usa tal como se escribe, por ejemplo 89; 0 la calcula |
| Longitud de los tornillos | Según la norma del tornillo | Según la tabla de su norma, o agarre más holgura como en las uniones anteriores ([Longitud de los tornillos](topic:bolt-lengths)) |
| Holgura de longitud del tornillo | 30 | Se suma al agarre para la tuerca, la arandela y la rosca, cuando se elige agarre más holgura o el tornillo no tiene tabla |
| Tamaño del cordón de filete | 8 | En todo el contorno del extremo de la viga |
| Material de la placa | A36 | Texto |

Escriba un valor nuevo y pulse {{key:Enter}} o {{key:Tab}}. La placa, los agujeros, los tornillos y la longitud de corte de la viga se actualizan de inmediato. Cada cambio es un paso de deshacer.

Bajo los ajustes ve lo que hace la unión:

- {{ui:Tornillos}}: por ejemplo "8 × 20 × 70 A325 (agarre 36.2)".
- {{ui:Soldadura}}: tamaño, dónde y su longitud.
- {{ui:Placa}}: su tamaño y su marca de pieza.

### Cómo se calculan los números

- La viga se corta hacia atrás la mitad del canto del pilar (en un alma: la mitad del espesor del alma) más el espesor de la placa, de modo que la placa se apoye en la cara.
- La altura de la placa es el canto de la viga más las dos prolongaciones.
- Longitud del tornillo = agarre (espesor de placa + espesor del ala o alma del pilar) + las arandelas + lo que piden la tuerca y la rosca, hasta la siguiente longitud que se vende ([Longitud de los tornillos](topic:bolt-lengths)), salvo que escriba {{ui:Longitud de los tornillos}}.
- {{ui:Espacio entre las dos mitades de las filas}}: si lo escribe, un número par de filas se coloca en dos mitades, por ejemplo alrededor de las dos alas; con 0 todas quedan a distancias iguales. La comprobación EN no cubre filas en dos grupos.
- La longitud de soldadura mostrada es el perímetro de la sección de la viga.

### Avisos

La unión se construye igualmente, pero estos avisos aparecen bajo ella y en la pestaña {{ui:Problemas}}:

- Filas de tornillos o tornillos más cerca del borde de la placa que 1.2 × el diámetro del agujero.
- Paso entre filas inferior a 2.2 × el diámetro del agujero, o gramil inferior a 2.4 × el diámetro del agujero.
- Agujeros que entran en el alma del pilar o en su acuerdo, o fuera del ala del pilar.
- Una placa más ancha que el ala del pilar o (en un alma) más ancha que el espacio entre las alas; alas de viga que no caben entre ellas.
- Una fila de tornillos demasiado cerca de un ala de la viga, por dentro o por fuera, o del ala de la cartela, o un gramil demasiado estrecho para el alma de la viga y su soldadura.
- Agujeros más cerca del extremo del pilar que 1.2 × el diámetro del agujero.
- Un diámetro de tornillo menor que 1 mm, un agujero más pequeño que su tornillo, tornillos más juntos que el diámetro de un tornillo o de su agujero, una soldadura en ángulo menor que 1 mm, o una soldadura sin tamaño definido (vea [Solución de problemas](topic:troubleshooting)).

## Una chapa de testa solo en el alma

Ponga {{ui:La chapa de testa va}} en {{ui:Solo en el alma}} para una unión que solo lleva cortante: una chapa más corta, soldada a los dos lados del alma de la viga y no a sus alas. El extremo de la viga puede girar, así que el [análisis de pórticos](topic:frame-analysis) lo toma como articulado.

- Funciona en el ala o en el alma de un pilar, y en el **alma de otra viga** (la jácena). Ahí es la única forma, y {{ui:Chapas de testa}} empieza con ella, con una chapa delgada y las filas que caben.
- En una jácena, el ala que chocaría con la de ella se recorta.
- La viga puede tener hasta 30° de pendiente y llegar a su apoyo hasta 30° fuera de escuadra, o ambas cosas. En una viga con pendiente no se hace recorte: si su ala choca con la de la jácena, elija la chapa más larga. La chapa debe caber entre los acuerdos de la viga; si no, se rechaza y se dice el largo que hay.
- La comprobación EN de uniones no la cubre, y la de AISC deja sin comprobar una unión en ángulo.
- Dos vigas a los dos lados de un alma comparten sus tornillos, como los [ángulos de alma](topic:clip-angles#good-to-know).

### A un pilar de tubo

En un tubo cuadrado o rectangular, {{ui:Chapas de testa}} hace una chapa en el alma de la viga con tornillos que **atraviesan el tubo**, para una viga a nivel y a escuadra con su pared.

- Los taladros van en las dos paredes, y cada tornillo tiene la longitud que piden el tubo y las dos paredes. La tuerca y su arandela quedan al otro lado.
- Apriete estos tornillos solo hasta ajustar: las paredes no soportan el pretensado. DetailCraft avisa cuando se elige otro apriete.
- Los tornillos de una viga en el lado contiguo del tubo no pueden cruzar estos: un aviso nombra los que se encuentran. Suba o baje una de las dos.
- Aquí no se hacen tornillos ciegos. La comprobación de resistencia dice no comprobado para un tubo.

## Soldaduras a tope en las alas de la viga

De forma predeterminada la viga se suelda a la chapa con cordones en ángulo todo alrededor. {{ui:Alas: soldadura}} permite soldar en cambio sus dos alas a tope:

- {{ui:Penetración completa (CJP)}} o {{ui:Penetración parcial (PJP)}}, con los mismos ajustes que las [chapas de ala](topic:flange-plates): {{ui:CJP/PJP: ángulo del bisel (°)}}, {{ui:CJP/PJP: separación de raíz}}, {{ui:CJP: respaldo}}, {{ui:PJP: profundidad del bisel S}}, {{ui:PJP: garganta efectiva E}} y {{ui:CJP/PJP: caras biseladas}}.
- El alma conserva cordones en ángulo por ambos lados, de {{ui:Tamaño de la soldadura en ángulo}}.
- El bisel se corta en las alas de la viga, no en la chapa. La separación de raíz es una nota para la soldadura: la viga no se acorta por ella. S debe ser menor que el espesor del ala (la mitad si se biselan ambas caras).
- El plano de taller de la viga anota sus alas biseladas en ese extremo, por ejemplo «Alas en x = 0: bisel de 45°, S = 8 mm», y la viga lleva su propia marca: no es la misma pieza que una viga cortada a escuadra.
- El plano de conjunto de la viga lleva un símbolo en cada ala y uno para el alma.

## Una cartela bajo la viga

Con {{ui:Canto de la cartela en la chapa}} mayor que 0 se añade una cartela bajo el extremo de la viga, como en la rodilla de un pórtico:

- Un **ala** inclinada ({{ui:Espesor del ala de la cartela}}, {{ui:Ancho del ala de la cartela}}: 0 = el de la viga) desde el pie de la chapa, a {{ui:Canto de la cartela en la chapa}} bajo el ala inferior, hasta el ala inferior a {{ui:Longitud de la cartela}} (0 = el doble del canto). Se corta a escuadra con su pendiente, tan corta como haga falta para no meterse en la chapa ni en el ala; las soldaduras llenan el resto.
- Un **alma** triangular ({{ui:Espesor del alma de la cartela}}) en el plano del alma de la viga, entre el ala inferior de la viga, la chapa y el ala de la cartela.
- La chapa baja hasta el pie de la cartela (o más, con {{ui:Prolongación bajo la viga}}). Las filas de tornillos se reparten en toda la chapa como antes: dele las filas y el paso que pide la unión con cartela.
- La cartela va en el conjunto de la viga, soldada con cordones en ángulo del {{ui:Tamaño de la soldadura en ángulo}} de la unión: el alma a la viga, al ala y a la chapa, por ambos lados; el ala a la chapa y al ala de la viga.
- Se hace en una viga horizontal que llega a escuadra al pilar. En una viga con pendiente, o que llega al pilar en ángulo en planta, ponga {{ui:Cartela en una viga inclinada o en ángulo}} en {{ui:Hacerla}}: su ala se corta entonces con el ángulo de la chapa. Si no, un aviso dice que se omitió. Una cartela con más canto que longitud se avisa.
- La [comprobación de resistencia](topic:connection-checks-aisc) cubre una cartela bajo el ala empujada. Bajo el ala traccionada dice "no comprobado".
- Una cartela empuja el pilar donde su ala llega a la chapa. Para poner ahí rigidizadores de pilar, ponga {{ui:Rigidizadores de pilar: dónde}} en {{ui:En el ala superior y la de la cartela}} o {{ui:En las dos alas de la viga y la de la cartela}}.
- Una chapa inclinada en los dos sentidos, o inclinada y con taladros rasgados o cartela, se dibuja otra vez vista de frente, con sus medidas reales. Una chapa solo en pendiente, o solo en ángulo en planta, tiene sus medidas reales en su plano de pieza. Un proyecto con los planos [escritos a la manera nueva](topic:drawings#update-how-the-sheets-of-an-older-project-are-written) tiene esa vista para toda chapa inclinada.

## Rigidizadores en el pilar, alineados con las alas de la viga

Una chapa de testa sobre un ala del pilar puede añadir rigidizadores dentro del pilar, entre sus alas, a la altura de las alas superior e inferior de la viga. En el panel Detalles ponga **Rigidizadores del pilar** en un lado o en ambos lados del alma.

| Ajuste | Valor inicial | Qué hace |
|---|---|---|
| Rigidizadores del pilar | Ninguno | Ninguno, un lado del alma o ambos lados |
| Espesor del rigidizador del pilar | 12 | Espesor de la placa, centrada en el ala de la viga |
| Ancho del rigidizador del pilar | 0 (completo) | Hasta dónde llega cada placa desde el alma, en mm. 0 = hasta la punta del ala |
| Recorte de esquina del rigidizador del pilar | 20 | Esquinas recortadas donde la placa se encuentra con el alma y el acuerdo del ala |
| Soldadura del rigidizador del pilar | 6 | Tamaño del filete, a ambos lados de la placa |

Un rigidizador mide tanto como la distancia libre entre las alas del pilar. Pertenece al conjunto del pilar, así que figura en la lista de piezas, las soldaduras, los planos, el plano de taller del pilar, los archivos IFC y NC y la comprobación de interferencias. Un número que no encaja se cambia al más cercano que sí encaja y se lista en la pestaña {{ui:Problemas}}: un ancho más allá de la punta del ala se recorta hasta ella, un recorte menor que el acuerdo del pilar se sube hasta el acuerdo, y un recorte mayor que la mitad del ancho o que un cuarto de la longitud se recorta.

Los rigidizadores son para una viga que llega al ala de un pilar. En una unión al alma de un pilar no se añade ninguno, y la pestaña {{ui:Problemas}} lo indica. Si dos vigas llegan al pilar a la misma altura, active los rigidizadores en una sola de las dos uniones.

Los rigidizadores en una sola ala, los más cortos y las placas de refuerzo en el alma del pilar están en [Rigidizadores y placas de refuerzo en el pilar](topic:welded-beam-flanges#stiffeners-and-doublers-in-the-column).

## Rigidizadores sobre la chapa

{{ui:Rigidizadores de la chapa: espesor}} mayor que 0 pone una chapa triangular encima y debajo de la viga, en línea con su alma, sobre una chapa que sobresale de las dos alas. Su longitud, su soldadura y su espesor son ajustes. Se hace en vigas a nivel, a escuadra con el pilar y sin acartelamiento. Las chapas de testa con cuatro y ocho tornillos en cada ala que están ensayadas para sismo están en [Uniones a momento precalificadas](topic:prequalified-connections); ahí también se comprueba el pilar que hay detrás.

## Guardar los ajustes de una unión como plantilla

Seleccione una unión y use el bloque **Plantillas** del panel Detalles. Los pasos completos están en [Plantillas de unión](topic:connection-templates).

1. Escriba un nombre, elija dónde guardarla y seleccione {{ui:Guardar como plantilla}}. **Este proyecto** la guarda con el archivo y se puede deshacer. **Mi lista en este equipo** se queda en este navegador, para todos los proyectos. El programa pregunta antes de sustituir una plantilla del mismo tipo y nombre que tenga otros ajustes.
2. Para usar una, elígala en **Usar una plantilla** y seleccione {{ui:Usar en esta unión}}. Para ponerla en varias uniones, selecciónelas todas (deben ser del mismo tipo de conexión) y use el bloque Plantillas que aparece para la selección.
3. {{ui:Guardar plantillas en un archivo}} escribe la lista del proyecto y su propia lista en un archivo; {{ui:Cargar plantillas desde un archivo}} añade las plantillas del archivo al proyecto.

Una plantilla guarda todos los números y elecciones de su tipo de conexión. En cada junta los números se ajustan a los elementos que hay allí. Un número que no encaja (una placa más ancha que el ala, un gramil de tornillos que saca los agujeros del ala) se cambia al más cercano que encaja y se lista bajo el bloque. Si ningún valor encaja, esa junta se omite y se nombra. Para las chapas de testa el ajuste cubre el ancho de la placa, el gramil de tornillos y los rigidizadores; los demás tipos de conexión toman los números tal como están.

## Copiar a cada junta similar

1. Seleccione la unión que ha configurado.
2. Elija {{ui:Aplicar a similares (n)}} en el panel {{ui:Propiedades}}, o {{ui:Similares}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}. El número entre paréntesis es cuántas juntas la recibirán.
3. Cada junta con el mismo perfil de viga y el mismo perfil de pilar, con la viga llegando al mismo tipo de cara, que aún no tenga unión recibe una copia con los mismos ajustes. La barra de estado indica cuántas.

Las copias son independientes: cambiar una después no cambia las demás. Las juntas que ya tienen una unión no se tocan; bórrelas antes si quiere reemplazarlas.

## Mover y borrar

Las uniones se rehacen a partir de sus ajustes cada vez que cambia el modelo, de modo que mover o redimensionar una viga o un pilar arrastra también sus chapas de testa. Si un cambio hace que la junta ya no encaje, la unión se mantiene en el modelo y la pestaña {{ui:Problemas}} indica el motivo, por ejemplo "El extremo de la viga ya no está sobre la línea del pilar."

Para borrar una unión, selecciónela y pulse {{key:Delete}}. Borrar la viga o el pilar borra también sus uniones.

Siguiente: [Añada placas base y pernos de anclaje](topic:base-plates).
