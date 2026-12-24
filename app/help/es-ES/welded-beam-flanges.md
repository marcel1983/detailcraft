---
title: Alas de viga soldadas, rigidizadores y placas de refuerzo en el pilar
summary: Suelde en obra las propias alas de una viga al pilar, con agujeros de acceso y pletinas de respaldo, y ponga rigidizadores y placas de refuerzo en el pilar.
keywords: unión de momento, ala soldado, CJP, agujero de acceso, pletina de respaldo, placa del alma, placa de continuidad, rigidizador de pilar, placa de refuerzo del alma, zona de panel
from: 296e25d5
---

Aquí las propias alas de la viga se sueldan con ranura al pilar en obra, y una placa en el alma, soldada al pilar en el taller, lleva los tornillos. El alma se recorta junto a cada ala para que pasen la soldadura y su pletina de respaldo.

:::warning
Las medidas son un punto de partida, no un diseño. En un proyecto con AISC puede [comprobarlas](topic:connection-checks-aisc) con las fuerzas del ingeniero. Para sismo, consulte [Uniones a momento precalificadas](topic:prequalified-connections). El ingeniero debe revisar las dos cosas.
:::

## Dónde funciona

- Una viga I, derecha, a escuadra en planta con un pilar I vertical. Puede estar a nivel o tener hasta 30° de pendiente.
- En el **ala** del pilar, las alas de la viga se sueldan directamente a ella.
- En el **alma** del pilar van dos chapas entre sus alas, puestas en el taller, que salen más allá de sus puntas; las alas de la viga se sueldan a tope a los extremos de esas chapas. Fije {{ui:Chapas entre las alas del pilar: espesor}} y {{ui:Chapas entre las alas del pilar: saliente}}; un espesor de 0 se calcula con el ala de la viga.
- En un **tubo rectangular o cajón**, las alas van a su pared o a una placa que lo rodea: consulte [En un pilar de tubo](topic:welded-beam-flanges#at-a-tube-column).
- En un tubo redondo o con una viga sesgada se rechaza, con el motivo. Use ahí [cartelas de cortante](topic:shear-tabs).

## Añadirla

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Soldar alas de viga}}.
3. La recibe cada extremo libre que llega así a un pilar.

En unas chapas de ala ya puestas, cambie {{ui:Alas de la viga}} a {{ui:Soldadas al pilar}}.

## La ranura y la pletina de respaldo

- Con un ángulo de bisel, todo el extremo de la viga se detiene a la abertura de raíz del pilar y las alas se biselan. Con el ángulo en 0, la preparación queda en manos del WPS del taller.
- {{ui:Ala inferior soldada}}: desde arriba, como es usual en obra, o desde abajo. De eso depende de qué lado del ala va su pletina de respaldo.
- Las pletinas de respaldo son piezas del modelo, se envían con la viga y están en la lista de materiales. {{ui:Pletina de respaldo: saliente a cada lado del ala}} da espacio para empezar y terminar la soldadura. {{ui:Pletina de respaldo: soldadura en ángulo}} es para una pletina que se queda.
- {{ui:Pletina de respaldo inferior}}: se queda, o se quita después de soldar y la raíz recibe la {{ui:Ala inferior: soldadura en ángulo de refuerzo}}. La pletina sigue en el modelo, porque el taller la corta y la envía; los planos dicen que se quite.
- El plano de la viga dice cómo se biselan las alas. En 3D el extremo de la viga se ve recto.

## En un pilar de tubo

{{ui:En un pilar de tubo}} dice cómo se sueldan las alas de una viga horizontal:

- {{ui:Directo a la pared del tubo}}: el ala tiene que caber en la parte plana de la pared, dentro de sus esquinas redondas. La pared se dobla, así que esto resiste solo una parte pequeña del momento de la viga.
- {{ui:A una placa alrededor del tubo}}: en cada ala, una placa con una abertura se pasa por el pilar en el taller y se suelda, por arriba y por abajo, a las dos paredes a los lados de la viga. La abertura es 2 mm mayor que el tubo en todo su contorno. El ala de la viga se suelda en obra al extremo de la placa. Son ajustes su espesor (0 = según el ala de la viga), cuánto sale a los lados del tubo, cuánto llega hacia la viga y su soldadura.

El alma se atornilla a su placa en el tubo. Dos vigas a la misma altura hacen cada una sus propias placas, que entonces chocan: DetailCraft lo dice. No se hacen placas que atraviesan el tubo, ni pilares de tubo redondo.

## El alma

{{ui:Alma de la viga}} tiene tres maneras: {{ui:Atornillada a la chapa}}; {{ui:Chapa soldada al alma en ángulo}}, con los tornillos solo para sostener la viga mientras se suelda; o {{ui:Soldada al pilar (penetración completa)}}, donde la chapa es el respaldo de la soldadura del alma.

## Agujeros de acceso

En 0, DetailCraft calcula la altura y el largo con AISC 360-22 J1.6 y la pletina de respaldo. Puede escribir {{ui:Agujero de acceso: altura}}, {{ui:Agujero de acceso: largo recto}}, {{ui:Agujero de acceso: radio}} y {{ui:Agujero de acceso: pendiente hacia el ala (°)}}. En un proyecto con AISC, una advertencia dice cuándo un agujero es más bajo, más corto o más cerrado de lo que pide J1.6. Dos agujeros que no dejan alma entre ellos se rechazan. {{ui:Agujero de acceso: forma}} tiene el agujero usual y el sísmico de AWS D1.8.

Los agujeros son cortes reales: están en 3D, los planos, los pesos, el IFC y la revisión de interferencias. También van en el [archivo NC](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) de la viga, en el contorno del alma. Los biseles de las alas van en él si [los elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes).

## Un corte en radio en las alas

{{ui:Corte en radio: profundidad}} mayor que 0 corta las dos alas en arco cerca del pilar, para que la viga se doble ahí primero. Su distancia al pilar y su longitud son los dos ajustes de al lado. Se hace en vigas a nivel, en el ala de un pilar. Qué profundidad y longitud debe tener: [Uniones a momento precalificadas](topic:prequalified-connections).

## Rigidizadores y placas de refuerzo en el pilar

Las alas soldadas, las chapas de ala y las [chapas de testa](topic:end-plates) comparten estos ajustes, en el ala de un pilar:

- {{ui:Rigidizadores del pilar}}: a un lado del alma o a los dos, en línea con las alas de la viga o con las chapas de ala.
- {{ui:Rigidizadores de pilar: dónde}}: en las dos alas, o solo en la superior o en la inferior. Una chapa de testa con cartela tiene dos opciones más, con el ala de la cartela.
- {{ui:Rigidizadores de pilar: largo}}: 0 cruza todo el pilar. Uno más corto empieza en el ala donde llega la viga.
- {{ui:Placa de refuerzo del alma: espesor}}: una placa sobre el alma del pilar, a un lado, al otro o a los dos. Con {{ui:Placa de refuerzo: saliente arriba y abajo de la viga}} en 0 cabe entre los rigidizadores; con un número sobresale de la viga y los rigidizadores se apoyan en ella.
- {{ui:Placa de refuerzo: soldadura a lo largo del pilar}}: con ranura al pilar, o con soldaduras en ángulo todo alrededor.

En un proyecto con AISC, las advertencias comparan el ancho, el espesor y el largo de un rigidizador con AISC 360-22 J10.8.

- {{ui:Rigidizadores de pilar: a las alas}}: con soldaduras en ángulo o con penetración completa. {{ui:Rigidizadores de pilar: soldadura en ángulo en las alas}} es un tamaño propio para ese borde.
- {{ui:Rigidizadores de pilar: recorte a lo largo del ala}}: el recorte de la esquina a lo largo del ala, cuando no es igual al del alma.

¿Hacen falta? [Compruebe la unión](topic:connection-checks-aisc) con sus fuerzas. Cuando el pilar no resiste, {{ui:Proponer chapas paral pilar}}, en esa comprobación, prueba rigidizadores y una placa de refuerzo hasta que resista, y dice qué cambió. Un {{ui:Deshacer}} lo quita. El ingeniero debe estar de acuerdo.

Dos uniones a la misma altura de un pilar: active los rigidizadores y la placa de refuerzo en una sola. DetailCraft avisa si las dos los tienen, y también cuando las chapas de una viga en el alma del pilar quedan donde está el refuerzo: póngalo al otro lado.

## En los planos

El detalle de obra muestra las dos soldaduras de ranura con la bandera de soldadura de obra, el bisel, la abertura de raíz y CJP. En el conjunto del pilar están la placa del alma, los rigidizadores y las placas de refuerzo; en el de la viga, las pletinas de respaldo.
