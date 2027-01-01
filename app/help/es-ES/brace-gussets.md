---
title: Cartelas de diagonal
summary: Una el extremo de una diagonal a un pilar o una viga con una cartela: angulares y pletinas atornillados, tubos ranurados y soldados, o con una placa en su extremo atornillada a la cartela.
keywords: cartela, placa de cartela, diagonal, arriostramiento, arriostramiento vertical, diagonal de angular, pletina, fleje, diagonal HSS, placa de cuchillo, tubo ranurado, conectar
from: d554efd1
---

Una cartela de diagonal es una placa soldada en taller al pilar (o a la viga) donde llega la diagonal, en el plano de esta. DetailCraft recorta la diagonal en ese extremo para dejar libres todos los elementos de la unión, sitúa y dimensiona la cartela, y une la diagonal a ella: un **angular** o una **pletina** con una línea de tornillos, o un **tubo** (HSS cuadrado, rectangular o redondo) ranurado sobre la cartela y soldado, o con una placa en su extremo que se atornilla a la cartela.

## Dónde funciona

- El extremo de la diagonal está sobre la línea de un pilar o una viga (con 1 mm de tolerancia), y la diagonal no es casi paralela a esa línea. Si hay pilar como apoyo, se usa; si no, la viga.
- La cartela está en el plano de la diagonal y en la línea del apoyo. Un **angular** debe tener un ala en ese plano, y una **pletina** su cara: gire la diagonal ({{ui:Giro (°)}}) hasta que lo cumpla. Con las alas del angular a 45° del plano, DetailCraft lo indica y no construye nada.
- Un **redondo** puede llevar una [horquilla en su cartela, y un tensor](topic:tie-rods).
- Los perfiles en I y en U, las tes y los angulares dobles como diagonales llevan una [cartela de arriostramiento](topic:bracing-gussets).
- En un apoyo de **perfil en T**, la cartela va en el exterior del ala o en el costado del alma; en una C conformada en frío, solo en su dorso; en una Z conformada en frío no se construye. El mensaje lo indica.

## Añadir cartelas

1. Seleccione una o varias diagonales.
2. Elija {{ui:Cartela}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada extremo de las diagonales seleccionadas que llegue a un pilar o una viga y no tenga cartela recibe una.

Seleccione una cartela (haga clic en la placa) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a cada extremo libre de diagonal con los mismos perfiles de diagonal y de apoyo.

## Lo que calcula DetailCraft

- **Recorte.** La diagonal se acorta en ese extremo hasta que sus esquinas quedan libres, según la {{ui:Holgura de la diagonal}} (25), respecto de cada elemento de la unión (a su lado, o más allá de su extremo cuando el elemento termina ahí) y de una placa de base bajo el pilar.
- **Tornillos (angulares, pletinas).** {{ui:Tornillos}} (3) en una línea a lo largo de la diagonal, el primero a {{ui:Distancia al extremo del tornillo}} (40) del extremo cortado, con {{ui:Paso de tornillos}} (75). En un angular atraviesan el ala situada en el plano de la cartela, a {{ui:Gramil de tornillos}} desde el talón (0 = el centro del ala); en una pletina, sobre su línea central (o desplazados de ella según el gramil). Agarre del tornillo = el ala o la pletina + la cartela.
- **La cartela.** Un rectángulo: desde la cara del apoyo hacia fuera, más allá del último tornillo la distancia al extremo, y a lo largo del apoyo lo que necesiten los tornillos. Se apoya en el dorso del ala del angular (o en la cara de la pletina). En un tubo atraviesa el centro del tubo, con el {{ui:Solape del tubo sobre la cartela}} (200) del tubo, dejando espacio para las soldaduras. En un alma entra entre las alas hasta el alma.
- **Uniones.** En la base de un pilar, la cartela baja hasta la placa de base. Cuando una viga cruza la unión (una diagonal que sube hasta una esquina viga-pilar), la cartela queda por debajo o por encima de la viga. Si con eso los tornillos o el solape no tienen su distancia al extremo, DetailCraft avisa.
- **Soldaduras.** La cartela con su apoyo, por ambos lados. Un tubo con la cartela, en cuatro líneas a lo largo del solape. Se avisa de un solape menor que el canto del tubo, o que pasa de la mitad del tubo.

## Un tubo atornillado a su cartela

Ponga {{ui:Extremo del tubo}} en {{ui:Una placa en el tubo, atornillada a la placa de nudo}}. Entonces no queda soldadura para la obra:

- Una placa se introduce en el extremo del tubo en el taller, con la profundidad del {{ui:Solape del tubo sobre la cartela}}, y se suelda allí. Atraviesa las dos paredes: con {{ui:Placa del tubo: ancho}} en 0 tiene el ancho que piden sus tornillos, y al menos el del tubo y sus soldaduras. Su soldadura empieza en 0, sin decidir: los planos la muestran como PENDIENTE hasta que escriba la medida del ingeniero.
- Sobresale del tubo por sus tornillos: {{ui:Tornillos}} filas a lo largo de la diagonal, {{ui:Tornillos a lo ancho del arriostramiento}} en cada una, y {{ui:De los últimos tornillos al extremo del tubo}} detrás de ellos.
- La cartela queda junto a la placa, en uno u otro {{ui:Lado de la placa de nudo}}, y su esquina se corta a escuadra con la diagonal para que termine antes del tubo, a lo que {{ui:De los últimos tornillos al extremo del tubo}} (50) pase de {{ui:Distancia al extremo del tornillo}} (40). Si las dos medidas son iguales, toca el tubo.
- La placa pertenece al conjunto de la diagonal. El plano de la diagonal dice cómo ranurar el tubo.

Una cartela importada, o una que comparten dos diagonales, puede quedarse como la placa que es: [Uniones de un modelo importado](topic:imported-joints) atornilla la diagonal a ella y deja su forma intacta. DetailCraft entonces le dice cuándo un tornillo está demasiado cerca del borde de la placa o cuándo la placa choca con el tubo.

## Ranuras en el tubo

Una cartela nueva en un tubo corta las ranuras en las dos paredes, para la cartela o para la placa en el extremo del tubo. Son cortes reales: se ven en la vista 3D y en los planos, con su lugar, anchura y fondo, y están en IFC, los pesos netos, las marcas de pieza y la comprobación de interferencias.

- {{ui:Ranuras en el tubo}}: {{ui:Cortadas}} o {{ui:Solo nota}}.
- {{ui:Ranura más ancha que la placa por}} (3): la ranura es más ancha que la placa por esta medida y termina esa distancia más allá de ella.
- {{ui:Fondo de la ranura}}: {{ui:Recto}} o {{ui:Medio círculo}}. El medio círculo empieza después de la placa, así que la placa cabe.

En un modelo de una versión anterior el tubo queda entero y su plano solo lleva una nota. Para cortar ahí las ranuras, seleccione las diagonales (o nada, para todas) y elija {{ui:Cortar ranuras de tubos}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.

Un tubo rectangular necesita una pared a escuadra con la cartela: si está girado de otra forma, no se corta y DetailCraft lo dice. También avisa cuando una ranura entra en las esquinas redondeadas del tubo. Las ranuras van en el [archivo NC](topic:nc-export) del tubo, salvo que lleguen a esas esquinas.

## Conviene saber

- Los taladros pueden ser holgados o rasgados, y los tornillos con apriete ajustado, pretensados o de deslizamiento crítico: consulte [Taladros holgados y rasgados en las uniones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- La cartela pertenece al conjunto del apoyo (soldada en taller). La diagonal se suministra con sus agujeros taladrados y va a su propio archivo NC.
- La [comprobación de interferencias](topic:clash-check) deja sin tocar una diagonal y su propia cartela.
- Esta cartela no se suelda a una viga con la que toque. Para una sola cartela en la viga y el pilar, para las diagonales de una V invertida o para trazarla desde un punto de trabajo, use una [cartela de arriostramiento](topic:bracing-gussets); un botón del panel convierte esta.
- DetailCraft no diseña la cartela ni los tornillos; los avisos son de separación y ajuste. Su resistencia se comprueba cuando se pide, según [AISC 360-22](topic:connection-checks-aisc) o [EN 1993-1-8](topic:connection-checks).
