---
title: Conectar vigas a columnas con placas de extremo
summary: Agregue placas de extremo atornilladas donde una viga llega a un ala o alma de columna, configure la placa, los pernos y la soldadura, y copie la conexión a cada unión similar.
keywords: placa de extremo, endplate, conexión a momento, conexión atornillada, unión, pernos, soldadura, placa de extremo extendida, a paño, similar, copiar conexión, componente
from: b8841917
---

Una conexión con placa de extremo suelda una placa al extremo de la viga y la atornilla al ala o alma de la columna. DetailCraft coloca la placa, recorta la viga, taladra agujeros coincidentes en la placa y en el ala de la columna, agrega los pernos y la soldadura, y revisa las distancias a borde y la separación.

:::warning
DetailCraft no diseña conexiones. La configuración son valores iniciales para que usted los cambie; la resistencia se calcula en la [revisión de resistencia](topic:connection-checks-aisc), cuando tiene las fuerzas. Las advertencias de borde y separación usan los mínimos de la norma del proyecto, AISC 360-22 o EN 1993-1-8 ([Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)).
:::

## Qué puede conectar

- Una viga de perfil en I en posición vertical (rotación 0), a nivel o con pendiente de hasta 30°. La placa queda a plomo sobre la columna, sus pernos son horizontales y una viga con pendiente se corta a plomo contra ella.
- Hacia el **ala** o el **alma** de una columna en I **vertical**. También sirve una viga en ángulo en planta: la placa se apoya plana en el patín o en el alma, la cara respecto a la que la viga esté más cerca de la escuadra, con sus pernos centrados donde llega la viga, y el extremo de la viga se corta según la placa.
- El extremo de la viga debe estar sobre la línea de la columna, entre la base y la parte superior de la columna.

Una viga puede tener pendiente y además llegar a la columna en ángulo en planta. La placa queda a plomo y plana sobre la columna, el extremo de la viga se corta contra ella en los dos sentidos, y los patines se sueldan con filete, no con ranura. Una columna de tubo cuadrado o rectangular recibe [una placa en el alma de la viga](topic:end-plates#to-a-tube-column). Las vigas que no son en I se rechazan con un motivo: para esos casos use [placas de cortante](topic:shear-tabs); para una unión atornillada simple a una viga a escuadra, vea [Ángulos de alma](topic:clip-angles). En un alma, la placa y los patines de la viga deben caber entre los patines de la columna; DetailCraft advierte cuando no caben.

:::tip
Con rotación 0, las alas de una columna miran en la dirección de los ejes numerados (x). Una viga que va de A a B llega al alma y recibe una placa de extremo en el alma.
:::

## Agregar placas de extremo a una viga

1. Elija {{ui:Seleccionar}} ({{key:V}}) y haga clic en la viga.
2. Elija {{ui:Placas de extremo}} en el grupo {{ui:Conectar}}, o {{ui:Agregar placas de extremo}} en el panel {{ui:Propiedades}}.
3. Cada extremo libre de la viga que llega a una columna recibe una placa. La barra de estado dice "2 placas de extremo agregadas. Seleccione una para cambiar su placa, pernos y soldadura; Similares la copia a uniones como ella."
4. La primera placa de extremo nueva queda seleccionada y su configuración aparece en el panel {{ui:Propiedades}}.

Si no pasa nada, lea la barra de estado:

- "Esta viga no termina en la línea de una columna ni a escuadra en el alma de otra viga. Las placas de extremo van ahí."
- "Ambos extremos ya tienen conexiones."

## Conectar un nudo a la vez

Cada extremo de una viga tiene su propia conexión, así que los dos pueden ser distintos. Seleccione solo la viga para ver sus dos extremos, o la viga y una columna para ver solo el nudo donde se juntan. {{ui:Propiedades}} empieza entonces con {{ui:Conexiones por nudo}}: en cada nudo, una lista con solo las conexiones que aplican a esos dos perfiles y a la forma en que se juntan.

1. Elija una de la lista y pulse {{ui:Conectar}}. Se agrega en ese nudo y en ningún otro.
2. Un nudo que ya tiene conexión muestra su nombre, con {{ui:Editar}} para sus valores, y una lista para cambiarla por otra.

Una columna sola ofrece lo que va en la columna: una placa base en el pie, o una placa en la cabeza donde una viga pasa por encima. Dos vigas o dos columnas en línea ofrecen un empalme. Los botones que no aplican a lo seleccionado quedan apagados.

En la vista se dibuja una caja alrededor de cada conexión. **Haga doble clic en la caja** para abrir los valores de esa conexión. {{ui:Cajas de conexión}}, junto a {{ui:Ajustar}}, oculta las cajas y las vuelve a mostrar.

## Cambiar la placa, los pernos y la soldadura

Haga clic en la placa de extremo (o en uno de sus pernos) para seleccionar la conexión. En {{ui:Placa, pernos y soldadura (mm)}}:

| Configuración | Valor predeterminado | Qué hace |
|---|---|---|
| Espesor de la placa | 20 | El espesor de la placa; también cuánto se recorta la viga pasando el ala |
| Ancho de la placa | 180 | A lo ancho de la unión |
| Extensión sobre la viga | 0 | Por encima del ala superior; mayor que 0 hace una placa de extremo extendida |
| Extensión bajo la viga | 0 | Por debajo del ala inferior |
| Diámetro del perno | 20 | Tamaño nominal del perno |
| Diámetro del agujero | 22 | Su holgura de agujero en la placa y en el ala de la columna |
| Grado del perno | A325 | Texto; se imprime en la lista de materiales |
| Filas de pernos | 4 | Filas de dos pernos, centradas en la altura de la placa |
| Paso entre filas | 75 | Separación vertical entre filas |
| Gramil | 100 | Separación horizontal entre los dos pernos de una fila |
| Espacio entre las dos mitades de las filas | 0 | 0 reparte las filas por igual. Si se escribe, un número par de filas se va en dos mitades, por ejemplo alrededor de los dos patines de una placa de extremo a momento |
| Longitud del perno | 0 | Una longitud que se usa tal como se escribe, por ejemplo 89; 0 la calcula |
| Largo de los pernos | Según la norma del perno | Según la tabla de su norma, o agarre más holgura como en las conexiones anteriores ([Largo de los pernos](topic:bolt-lengths)) |
| Holgura de longitud del perno | 30 | Se suma al agarre para la tuerca, la rondana y la rosca, cuando se elige agarre más holgura o el perno no tiene tabla |
| Tamaño de soldadura de filete | 8 | En todo el perímetro del extremo de la viga |
| Material de la placa | A36 | Texto |

Escriba un valor nuevo y presione {{key:Enter}} o {{key:Tab}}. La placa, los agujeros, los pernos y la longitud de corte de la viga se actualizan de inmediato. Cada cambio es un paso de deshacer.

Debajo de la configuración ve lo que genera la conexión:

- {{ui:Pernos}}: por ejemplo "8 × 20 × 70 A325 (agarre 36.2)".
- {{ui:Soldadura}}: tamaño, dónde y su longitud.
- {{ui:Placa}}: su tamaño y su marca de pieza.

### Cómo se calculan los números

- La viga se recorta la mitad de la profundidad de la columna (en un alma: la mitad del espesor del alma) más el espesor de la placa, para que la placa quede sobre la cara.
- La altura de la placa es la altura de la viga más las dos extensiones.
- Longitud del perno = agarre (espesor de la placa + espesor del ala o alma de la columna) + las rondanas + lo que piden la tuerca y la rosca, hasta el siguiente largo que se vende ([Largo de los pernos](topic:bolt-lengths)), salvo que escriba {{ui:Largo de los pernos}}.
- {{ui:Espacio entre las dos mitades de las filas}}: si lo escribe, un número par de filas se coloca en dos mitades, por ejemplo alrededor de las dos alas; con 0 todas quedan a distancias iguales. La verificación EN no cubre filas en dos grupos.
- La longitud de soldadura mostrada es el perímetro de la sección de la viga.

### Advertencias

La conexión se construye igual, pero estas aparecen debajo de ella y en la pestaña {{ui:Problemas}}:

- Filas de pernos o pernos más cerca del borde de la placa que 1.2 × el diámetro del agujero.
- Paso entre filas menor que 2.2 × el diámetro del agujero, o gramil menor que 2.4 × el diámetro del agujero.
- Agujeros que entran en el alma de la columna o en su filete, o que salen del ala de la columna.
- Una placa más ancha que el ala de la columna, o (en un alma) más ancha que el espacio entre las alas; alas de viga que no caben entre ellas.
- Una fila de pernos demasiado cerca de un patín de la viga, por dentro o por fuera, o del patín de la cartela, o un gramil demasiado cerrado para el alma de la viga y su soldadura.
- Agujeros más cerca del extremo de la columna que 1.2 × el diámetro del agujero.
- Un diámetro de perno menor que 1 mm, un agujero más pequeño que su perno, pernos más juntos que el diámetro de un perno o de su agujero, una soldadura de filete menor que 1 mm, o una soldadura sin tamaño definido (vea [Solución de problemas](topic:troubleshooting)).

## Una placa de extremo solo en el alma

Ponga {{ui:La placa de extremo va}} en {{ui:Solo en el alma}} para una unión que solo lleva cortante: una placa más corta, soldada a los dos lados del alma de la viga y no a sus patines. El extremo de la viga puede girar, así que el [análisis de marcos](topic:frame-analysis) lo toma como articulado.

- Funciona en el patín o en el alma de una columna, y en el **alma de otra viga** (la principal). Ahí es la única forma, y {{ui:Placas de extremo}} empieza con ella, con una placa delgada y las filas que caben.
- En una viga principal, el patín que chocaría con el de ella se recorta.
- La viga puede tener hasta 30° de pendiente y llegar a su apoyo hasta 30° fuera de escuadra, o ambas cosas. En una viga con pendiente no se hace despatín: si su patín choca con el de la viga principal, elija la placa más larga. La placa debe caber entre los filetes de la viga; si no, se rechaza y se dice el largo que hay.
- La revisión EN de conexiones no la cubre, y la de AISC deja sin revisar una unión en ángulo.
- Dos vigas a los dos lados de un alma comparten sus pernos, como los [ángulos de alma](topic:clip-angles#good-to-know).

### A una columna de tubo

En un tubo cuadrado o rectangular, {{ui:Placas de extremo}} hace una placa en el alma de la viga con pernos que **atraviesan el tubo**, para una viga a nivel y a escuadra con su pared.

- Los agujeros van en las dos paredes, y cada perno tiene el largo que piden el tubo y las dos paredes. La tuerca y su rondana quedan del otro lado.
- Apriete estos pernos solo hasta ajustar: las paredes no soportan la pretensión. DetailCraft avisa cuando se elige otro apriete.
- Los pernos de una viga en el lado contiguo del tubo no pueden cruzar estos: un aviso nombra los que se encuentran. Suba o baje una de las dos.
- Aquí no se hacen pernos ciegos. La revisión de resistencia dice no revisado para un tubo.

## Soldaduras de ranura en los patines de la viga

De forma predeterminada la viga se suelda a la placa con filetes todo alrededor. {{ui:Patines: soldadura}} permite soldar en cambio sus dos patines con soldadura de ranura:

- {{ui:Penetración completa (CJP)}} o {{ui:Penetración parcial (PJP)}}, con los mismos ajustes que las [placas de patín](topic:flange-plates): {{ui:CJP/PJP: ángulo del bisel (°)}}, {{ui:CJP/PJP: abertura de raíz}}, {{ui:CJP: respaldo}}, {{ui:PJP: profundidad del bisel S}}, {{ui:PJP: garganta efectiva E}} y {{ui:CJP/PJP: caras biseladas}}.
- El alma conserva filetes por ambos lados, del {{ui:Tamaño de soldadura de filete}}.
- El bisel se corta en los patines de la viga, no en la placa. La abertura de raíz es una nota para la soldadura: la viga no se acorta por ella. S debe ser menor que el espesor del patín (la mitad si se biselan ambas caras).
- El plano de taller de la viga anota sus patines biselados en ese extremo, por ejemplo «Patines en x = 0: bisel de 45°, S = 8 mm», y la viga lleva su propia marca: no es la misma pieza que una viga cortada a escuadra.
- El plano de conjunto de la viga lleva un símbolo en cada patín y uno para el alma.

## Una cartela bajo la viga

Con {{ui:Peralte de la cartela en la placa}} mayor que 0 se agrega una cartela bajo el extremo de la viga, como en la rodilla de un marco:

- Un **patín** inclinado ({{ui:Espesor del patín de la cartela}}, {{ui:Ancho del patín de la cartela}}: 0 = el de la viga) desde el pie de la placa, a {{ui:Peralte de la cartela en la placa}} bajo el patín inferior, hasta el patín inferior a {{ui:Longitud de la cartela}} (0 = el doble del peralte). Se corta a escuadra con su pendiente, tan corto como haga falta para no meterse en la placa ni en el patín; las soldaduras llenan el resto.
- Un **alma** triangular ({{ui:Espesor del alma de la cartela}}) en el plano del alma de la viga, entre el patín inferior de la viga, la placa y el patín de la cartela.
- La placa baja hasta el pie de la cartela (o más, con {{ui:Extensión bajo la viga}}). Las filas de pernos se reparten en toda la placa como antes: dele las filas y el paso que pide la unión con cartela.
- La cartela va en el conjunto de la viga, soldada con filetes del {{ui:Tamaño de soldadura de filete}} de la conexión: el alma a la viga, al patín y a la placa, por ambos lados; el patín a la placa y al patín de la viga.
- Se hace en una viga horizontal que llega a escuadra a la columna. En una viga con pendiente, o que llega a la columna en ángulo en planta, ponga {{ui:Cartela en una viga inclinada o en ángulo}} en {{ui:Hacerla}}: su patín se corta entonces con el ángulo de la placa. Si no, una advertencia dice que se omitió. Una cartela con más peralte que longitud se advierte.
- La [revisión de resistencia](topic:connection-checks-aisc) cubre una cartela bajo el patín empujado. Bajo el patín jalado dice "no revisado".
- Una cartela empuja la columna donde su patín llega a la placa. Para poner ahí rigidizadores de columna, ponga {{ui:Rigidizadores de columna: dónde}} en {{ui:En el patín superior y el de la cartela}} o {{ui:En los dos patines de la viga y el de la cartela}}.
- Una placa inclinada en los dos sentidos, o inclinada y con ranuras o cartela, se dibuja otra vez vista de frente, con sus medidas reales. Una placa solo en pendiente, o solo en ángulo en planta, tiene sus medidas reales en su plano de pieza. Un proyecto con los planos [escritos a la manera nueva](topic:drawings#update-how-the-sheets-of-an-older-project-are-written) tiene esa vista para toda placa inclinada.

## Rigidizadores en la columna, alineados con los patines de la viga

Una placa de extremo sobre un patín de la columna puede agregar rigidizadores dentro de la columna, entre sus patines, a las alturas de los patines superior e inferior de la viga. En el panel Detalles ponga **Rigidizadores de columna** en un lado o en ambos lados del alma.

| Configuración | Valor predeterminado | Qué hace |
|---|---|---|
| Rigidizadores de columna | Ninguno | Ninguno, un lado del alma o ambos lados |
| Espesor del rigidizador de columna | 12 | Espesor de la placa, centrada en el patín de la viga |
| Ancho del rigidizador de columna | 0 (completo) | Hasta dónde llega cada placa desde el alma, en mm. 0 = hasta la punta del patín |
| Recorte de esquina del rigidizador de columna | 20 | Esquinas recortadas donde la placa se encuentra con el alma y el filete del patín |
| Soldadura del rigidizador de columna | 6 | Tamaño del filete, a ambos lados de la placa |

Un rigidizador mide lo mismo que la distancia libre entre los patines de la columna. Pertenece al ensamble de la columna, así que aparece en la lista de partes, las soldaduras, los planos, el plano de taller de la columna, los archivos IFC y NC, y la verificación de interferencias. Un número que no encaja se cambia al más cercano que sí encaja y se lista en la pestaña {{ui:Problemas}}: un ancho más allá de la punta del patín se recorta hasta ella, un recorte menor que el filete de la columna se sube hasta el filete, y un recorte mayor que la mitad del ancho o que un cuarto de la longitud se recorta.

Los rigidizadores son para una viga que llega al patín de una columna. En una unión al alma de una columna no se agrega ninguno, y la pestaña {{ui:Problemas}} lo indica. Si dos vigas llegan a la columna a la misma altura, active los rigidizadores en una sola de las dos uniones.

Los rigidizadores en un solo patín, los más cortos y las placas de refuerzo en el alma de la columna están en [Rigidizadores y placas de refuerzo en la columna](topic:welded-beam-flanges#stiffeners-and-doublers-in-the-column).

## Rigidizadores sobre la placa

{{ui:Rigidizadores de la placa: espesor}} mayor que 0 pone una placa triangular encima y debajo de la viga, en línea con su alma, sobre una placa que sobresale de los dos patines. Su largo, su soldadura y su espesor son ajustes. Se hace en vigas a nivel, a escuadra con la columna y sin cartela. Las placas de extremo con cuatro y ocho pernos en cada patín que están ensayadas para sismo están en [Conexiones a momento precalificadas](topic:prequalified-connections); ahí también se revisa la columna detrás de ellas.

## Guardar la configuración de una conexión como plantilla

Seleccione una conexión y use el bloque **Plantillas** del panel Detalles. Los pasos completos están en [Plantillas de conexión](topic:connection-templates).

1. Escriba un nombre, elija dónde guardarla y seleccione {{ui:Guardar como plantilla}}. **Este proyecto** la guarda con el archivo y se puede deshacer. **Mi lista en esta computadora** se queda en este navegador, para todos los proyectos. El programa pregunta antes de reemplazar una plantilla del mismo tipo y nombre que tenga otros ajustes.
2. Para usar una, elígala en **Usar una plantilla** y seleccione {{ui:Usar en esta unión}}. Para ponerla en varias uniones, selecciónelas todas (deben ser del mismo tipo de conexión) y use el bloque Plantillas que aparece para la selección.
3. {{ui:Guardar plantillas en un archivo}} escribe la lista del proyecto y su propia lista en un archivo; {{ui:Cargar plantillas desde un archivo}} agrega las plantillas del archivo al proyecto.

Una plantilla guarda todos los números y elecciones de su tipo de conexión. En cada unión los números se ajustan a los miembros que hay allí. Un número que no encaja (una placa más ancha que el patín, un gramil de pernos que saca los agujeros del patín) se cambia al más cercano que encaja y se lista debajo del bloque. Si ningún valor encaja, esa unión se omite y se nombra. Para las placas de extremo el ajuste cubre el ancho de la placa, el gramil de pernos y los rigidizadores; los demás tipos de conexión toman los números tal como están.

## Copiar a cada unión similar

1. Seleccione la conexión que configuró.
2. Elija {{ui:Aplicar a similares (n)}} en el panel {{ui:Propiedades}}, o {{ui:Similares}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}. El número entre paréntesis es cuántas uniones la recibirán.
3. Cada unión con el mismo perfil de viga y de columna, con la viga llegando al mismo tipo de cara, que aún no tenga conexión recibe una copia con la misma configuración. La barra de estado indica cuántas.

Las copias son independientes: cambiar una después no cambia las demás. Las uniones que ya tienen conexión no se tocan; elimínelas primero si quiere reemplazarlas.

## Mover y eliminar

Las conexiones se rehacen a partir de su configuración cada vez que cambia el modelo, así que al mover o cambiar el tamaño de una viga o columna, sus placas de extremo se mueven con ella. Si un cambio hace que la unión ya no encaje, la conexión permanece en el modelo y la pestaña {{ui:Problemas}} explica por qué, por ejemplo "El extremo de la viga ya no está sobre la línea de la columna."

Para eliminar una conexión, selecciónela y presione {{key:Delete}}. Al eliminar la viga o la columna también se eliminan sus conexiones.

Siguiente: [Agregar placas base y barras de anclaje](topic:base-plates).
