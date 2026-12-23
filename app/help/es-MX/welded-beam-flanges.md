---
title: Patines de viga soldados, rigidizadores y placas de refuerzo en la columna
summary: Suelde en obra los propios patines de una viga a la columna, con agujeros de acceso y barras de respaldo, y ponga rigidizadores y placas de refuerzo en la columna.
keywords: conexión a momento, patín soldado, CJP, agujero de acceso, barra de respaldo, placa del alma, placa de continuidad, rigidizador de columna, placa de refuerzo del alma, zona de panel
from: 17a518fd
---

Aquí los propios patines de la viga se sueldan con ranura al patín de la columna en obra, y una placa en el alma, soldada a la columna en el taller, lleva los pernos. El alma se recorta junto a cada patín para que pasen la soldadura y su barra de respaldo.

:::warning
Las medidas son un punto de partida, no un diseño. DetailCraft no revisa la resistencia de la unión y nunca dice que una unión esté precalificada para sismo (AISC 358). Haga que el ingeniero la diseñe.
:::

## Dónde funciona

- Una viga I, derecha, a escuadra en planta con el **patín** de una columna I vertical. Puede estar a nivel o tener hasta 30° de pendiente.
- En el alma de una columna, en un tubo o con una viga sesgada se rechaza, con el motivo. Use ahí [placas de patín](topic:flange-plates) o [placas de cortante](topic:shear-tabs).

## Agregarla

1. Seleccione la viga.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Soldar patines de viga}}.
3. La recibe cada extremo libre que llega así al patín de una columna.

En unas placas de patín ya puestas, cambie {{ui:Patines de la viga}} a {{ui:Soldados a la columna}}.

## La ranura y la barra de respaldo

- Con un ángulo de bisel, todo el extremo de la viga se detiene a la abertura de raíz de la columna y los patines se biselan. Con el ángulo en 0, la preparación queda en manos del WPS del taller.
- {{ui:Patín inferior soldado}}: desde arriba, como es usual en obra, o desde abajo. De eso depende de qué lado del patín va su barra de respaldo.
- Las barras de respaldo son piezas del modelo, se envían con la viga y están en la lista de materiales. {{ui:Barra de respaldo: saliente a cada lado del patín}} da espacio para empezar y terminar la soldadura. {{ui:Barra de respaldo: filete a la columna}} es para una barra que se queda.
- El plano de la viga dice cómo se biselan los patines. En 3D el extremo de la viga se ve recto.

## Agujeros de acceso

En 0, DetailCraft calcula la altura y el largo con AISC 360-22 J1.6 y la barra de respaldo. Puede escribir {{ui:Agujero de acceso: altura}}, {{ui:Agujero de acceso: largo recto}}, {{ui:Agujero de acceso: radio}} y {{ui:Agujero de acceso: pendiente hacia el patín (°)}}. En un proyecto con AISC, una advertencia dice cuándo un agujero es más bajo, más corto o más cerrado de lo que pide J1.6. Dos agujeros que no dejan alma entre ellos se rechazan.

Los agujeros son cortes reales: están en 3D, los planos, los pesos, el IFC y la revisión de interferencias. También van en el [archivo NC](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) de la viga, en el contorno del alma. Los biseles de los patines van en él si [los elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes).

## Rigidizadores y placas de refuerzo en la columna

Los patines soldados, las placas de patín y las [placas de extremo](topic:end-plates) comparten estos ajustes, en el patín de una columna:

- {{ui:Rigidizadores de columna}}: a un lado del alma o a los dos, en línea con los patines de la viga o con las placas de patín.
- {{ui:Rigidizadores de columna: dónde}}: en los dos patines, o solo en el superior o en el inferior.
- {{ui:Rigidizadores de columna: largo}}: 0 cruza toda la columna. Uno más corto empieza en el patín donde llega la viga.
- {{ui:Placa de refuerzo del alma: espesor}}: una placa sobre el alma de la columna, a un lado, al otro o a los dos. Con {{ui:Placa de refuerzo: saliente arriba y abajo de la viga}} en 0 cabe entre los rigidizadores; con un número sobresale de la viga y los rigidizadores se apoyan en ella.
- {{ui:Placa de refuerzo: soldadura a lo largo de la columna}}: con ranura a la columna, o con filetes todo alrededor.

En un proyecto con AISC, las advertencias comparan el ancho, el espesor y el largo de un rigidizador con AISC 360-22 J10.8. Si hacen falta rigidizadores o placa de refuerzo lo decide el ingeniero.

Dos uniones a la misma altura de una columna: active los rigidizadores y la placa de refuerzo en una sola. DetailCraft avisa si las dos los tienen, y también cuando las placas de una viga en el alma de la columna quedan donde está el refuerzo: póngalo del otro lado.

## En los planos

El detalle de obra muestra las dos soldaduras de ranura con la bandera de soldadura de obra, el bisel, la abertura de raíz y CJP. En el ensamble de la columna están la placa del alma, los rigidizadores y las placas de refuerzo; en el de la viga, las barras de respaldo.
