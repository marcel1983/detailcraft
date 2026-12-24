---
title: Patines de viga soldados, rigidizadores y placas de refuerzo en la columna
summary: Suelde en obra los propios patines de una viga a la columna, con agujeros de acceso y barras de respaldo, y ponga rigidizadores y placas de refuerzo en la columna.
keywords: conexión a momento, patín soldado, CJP, agujero de acceso, barra de respaldo, placa del alma, placa de continuidad, rigidizador de columna, placa de refuerzo del alma, zona de panel
from: 296e25d5
---

Aquí los propios patines de la viga se sueldan con ranura a la columna en obra, y una placa en el alma, soldada a la columna en el taller, lleva los pernos. El alma se recorta junto a cada patín para que pasen la soldadura y su barra de respaldo.

:::warning
Las medidas son un punto de partida, no un diseño. En un proyecto con AISC puede [revisarlas](topic:connection-checks-aisc) con las fuerzas del ingeniero. Para sismo, vea [Conexiones a momento precalificadas](topic:prequalified-connections). El ingeniero debe revisar las dos cosas.
:::

## Dónde funciona

- Una viga I, derecha, a escuadra en planta con una columna I vertical. Puede estar a nivel o tener hasta 30° de pendiente.
- En el **patín** de la columna, los patines de la viga se sueldan directo a él.
- En el **alma** de la columna van dos placas entre sus patines, puestas en el taller, que salen más allá de sus puntas; los patines de la viga se sueldan a tope a los extremos de esas placas. Fije {{ui:Placas entre los patines de la columna: espesor}} y {{ui:Placas entre los patines de la columna: saliente}}; un espesor de 0 se calcula con el patín de la viga.
- En un **tubo rectangular o cajón**, los patines van a su pared o a una placa que lo rodea: vea [En una columna de tubo](topic:welded-beam-flanges#at-a-tube-column).
- En un tubo redondo o con una viga sesgada se rechaza, con el motivo. Use ahí [placas de cortante](topic:shear-tabs).

## Agregarla

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Soldar patines de viga}}.
3. La recibe cada extremo libre que llega así a una columna.

En unas placas de patín ya puestas, cambie {{ui:Patines de la viga}} a {{ui:Soldados a la columna}}.

## La ranura y la barra de respaldo

- Con un ángulo de bisel, todo el extremo de la viga se detiene a la abertura de raíz de la columna y los patines se biselan. Con el ángulo en 0, la preparación queda en manos del WPS del taller.
- {{ui:Patín inferior soldado}}: desde arriba, como es usual en obra, o desde abajo. De eso depende de qué lado del patín va su barra de respaldo.
- Las barras de respaldo son piezas del modelo, se envían con la viga y están en la lista de materiales. {{ui:Barra de respaldo: saliente a cada lado del patín}} da espacio para empezar y terminar la soldadura. {{ui:Barra de respaldo: filete}} es para una barra que se queda.
- {{ui:Barra de respaldo inferior}}: se queda, o se quita después de soldar y la raíz recibe el {{ui:Patín inferior: filete de refuerzo}}. La barra sigue en el modelo, porque el taller la corta y la envía; los planos dicen que se quite.
- El plano de la viga dice cómo se biselan los patines. En 3D el extremo de la viga se ve recto.

## En una columna de tubo

{{ui:En una columna de tubo}} dice cómo se sueldan los patines de una viga horizontal:

- {{ui:Directo a la pared del tubo}}: el patín tiene que caber en la parte plana de la pared, dentro de sus esquinas redondas. La pared se dobla, así que esto resiste solo una parte pequeña del momento de la viga.
- {{ui:A una placa alrededor del tubo}}: en cada patín, una placa con una abertura se pasa por la columna en el taller y se suelda, arriba y abajo, a las dos paredes a los lados de la viga. La abertura es 2 mm mayor que el tubo en todo su contorno. El patín de la viga se suelda en obra al extremo de la placa. Son ajustes su espesor (0 = según el patín de la viga), cuánto sale a los lados del tubo, cuánto llega hacia la viga y su soldadura.

El alma se atornilla a su placa en el tubo. Dos vigas a la misma altura hacen cada una sus propias placas, que entonces chocan: DetailCraft lo dice. No se hacen placas que atraviesan el tubo, ni columnas de tubo redondo.

## El alma

{{ui:Alma de la viga}} tiene tres maneras: {{ui:Atornillada a la placa}}; {{ui:Placa soldada al alma con filete}}, con los pernos solo para sostener la viga mientras se suelda; o {{ui:Soldada a la columna (penetración completa)}}, donde la placa es el respaldo de la soldadura del alma.

## Agujeros de acceso

En 0, DetailCraft calcula la altura y el largo con AISC 360-22 J1.6 y la barra de respaldo. Puede escribir {{ui:Agujero de acceso: altura}}, {{ui:Agujero de acceso: largo recto}}, {{ui:Agujero de acceso: radio}} y {{ui:Agujero de acceso: pendiente hacia el patín (°)}}. En un proyecto con AISC, una advertencia dice cuándo un agujero es más bajo, más corto o más cerrado de lo que pide J1.6. Dos agujeros que no dejan alma entre ellos se rechazan. {{ui:Agujero de acceso: forma}} tiene el agujero usual y el sísmico de AWS D1.8.

Los agujeros son cortes reales: están en 3D, los planos, los pesos, el IFC y la revisión de interferencias. También van en el [archivo NC](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) de la viga, en el contorno del alma. Los biseles de los patines van en él si [los elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes).

## Un corte en radio en los patines

{{ui:Corte en radio: profundidad}} mayor que 0 corta los dos patines en arco cerca de la columna, para que la viga se doble ahí primero. Su distancia a la columna y su largo son los dos ajustes de al lado. Se hace en vigas a nivel, en el patín de una columna. Qué tan hondo y largo debe ser: [Conexiones a momento precalificadas](topic:prequalified-connections).

## Rigidizadores y placas de refuerzo en la columna

Los patines soldados, las placas de patín y las [placas de extremo](topic:end-plates) comparten estos ajustes, en el patín de una columna:

- {{ui:Rigidizadores de columna}}: a un lado del alma o a los dos, en línea con los patines de la viga o con las placas de patín.
- {{ui:Rigidizadores de columna: dónde}}: en los dos patines, o solo en el superior o en el inferior. Una placa de extremo con cartela tiene dos opciones más, con el patín de la cartela.
- {{ui:Rigidizadores de columna: largo}}: 0 cruza toda la columna. Uno más corto empieza en el patín donde llega la viga.
- {{ui:Placa de refuerzo del alma: espesor}}: una placa sobre el alma de la columna, a un lado, al otro o a los dos. Con {{ui:Placa de refuerzo: saliente arriba y abajo de la viga}} en 0 cabe entre los rigidizadores; con un número sobresale de la viga y los rigidizadores se apoyan en ella.
- {{ui:Placa de refuerzo: soldadura a lo largo de la columna}}: con ranura a la columna, o con filetes todo alrededor.

En un proyecto con AISC, las advertencias comparan el ancho, el espesor y el largo de un rigidizador con AISC 360-22 J10.8.

- {{ui:Rigidizadores de columna: a los patines}}: con filetes o con penetración completa. {{ui:Rigidizadores de columna: filete en los patines}} es un tamaño propio para ese borde.
- {{ui:Rigidizadores de columna: recorte a lo largo del patín}}: el recorte de la esquina a lo largo del patín, cuando no es igual al del alma.

¿Hacen falta? [Revise la conexión](topic:connection-checks-aisc) con sus fuerzas. Cuando la columna no resiste, {{ui:Proponer placas para la columna}}, en esa revisión, prueba rigidizadores y una placa de refuerzo hasta que resista, y dice qué cambió. Un {{ui:Deshacer}} lo quita. El ingeniero debe estar de acuerdo.

Dos uniones a la misma altura de una columna: active los rigidizadores y la placa de refuerzo en una sola. DetailCraft avisa si las dos los tienen, y también cuando las placas de una viga en el alma de la columna quedan donde está el refuerzo: póngalo del otro lado.

## En los planos

El detalle de obra muestra las dos soldaduras de ranura con la bandera de soldadura de obra, el bisel, la abertura de raíz y CJP. En el ensamble de la columna están la placa del alma, los rigidizadores y las placas de refuerzo; en el de la viga, las barras de respaldo.
