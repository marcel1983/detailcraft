---
title: Placas de nudo para contraventeos
summary: Conecte el extremo de un contraviento a una columna o viga con una placa de nudo: ángulos y soleras atornillados, tubos ranurados y soldados, o con una placa en su extremo atornillada a la placa de nudo.
keywords: placa de nudo, gusset, placa de nudo, contraviento, arriostramiento vertical, contraviento de ángulo, solera, fleje, contraviento HSS, placa de cuchilla, tubo ranurado, conectar
from: d554efd1
---

Una placa de nudo de contraviento es una placa soldada en taller a la columna (o viga) donde llega el contraviento, en el plano del contraviento. DetailCraft recorta el contraviento para que quede libre de todo en la junta, coloca y dimensiona la placa de nudo, y une el contraviento a ella: un **ángulo** o una **solera** con una línea de pernos, o un **tubo** (HSS cuadrado, rectangular o redondo) ranurado sobre la placa de nudo y soldado, o con una placa en su extremo que se atornilla a la placa de nudo.

## Dónde funciona

- El extremo del contraviento queda sobre la línea de una columna o una viga (dentro de 1 mm), y el contraviento no es casi paralelo a esa línea. Una columna es el apoyo cuando existe; si no, es la viga.
- La placa de nudo queda en el plano del contraviento y en la línea del apoyo. Un **ángulo** debe tener un ala en ese plano, y una **solera** debe tener su cara en él: gire el contraviento (su {{ui:Rotación (°)}}) hasta lograrlo. Si las alas del ángulo están a 45° del plano, DetailCraft lo indica y no construye nada.
- Una **varilla redonda** puede llevar una [horquilla en su cartela, y un templador](topic:tie-rods).
- Los perfiles I, los canales, las tes y los ángulos dobles como contravientos llevan una [placa de unión de contravientos](topic:bracing-gussets).
- En un apoyo de **te**, la placa de nudo va en el exterior del patín o en el costado del alma; en una C formada en frío, solo en su espalda; en una Z formada en frío no se construye. El mensaje lo indica.

## Agregar placas de nudo

1. Seleccione uno o más contraventeos.
2. Elija {{ui:Placa de nudo}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada extremo de los contraventeos seleccionados que llegue a una columna o viga y no tenga placa de nudo recibe una.

Seleccione una placa de nudo (haga clic en la placa) para cambiar sus ajustes. {{ui:Aplicar a similares (n)}} la copia a cada extremo libre de contraviento con los mismos perfiles de contraviento y de apoyo.

## Lo que calcula DetailCraft

- **Recorte.** El contraviento se acorta en ese extremo hasta que sus esquinas queden libres, por la {{ui:Holgura del contraviento}} (25), de cada miembro de la junta (a su lado, o más allá de su extremo cuando el miembro termina ahí) y de una placa base bajo la columna.
- **Pernos (ángulos, soleras).** {{ui:Pernos}} (3) en una línea a lo largo del contraviento, el primero a {{ui:Distancia de los pernos al extremo}} (40) del extremo cortado, con un {{ui:Paso de pernos}} (75). En un ángulo atraviesan el ala en el plano de la placa de nudo, a {{ui:Gramil de pernos}} desde el talón (0 = en medio del ala); en una solera, sobre su eje central (o desplazados del eje según el gramil). Longitud de sujeción de pernos = ala o solera + placa de nudo.
- **La placa de nudo.** Un rectángulo: desde la cara del apoyo hacia afuera, más allá del último perno la distancia al extremo, y a lo largo del apoyo lo que requieran los pernos. Queda contra la cara posterior del ala del ángulo (o contra la cara de la solera). En un tubo, corre por la parte media del tubo, bajo el {{ui:Traslape del tubo sobre la placa de nudo}} (200) del tubo, con espacio para las soldaduras. En un alma entra entre los patines hasta el alma.
- **Juntas.** En la base de una columna, la placa de nudo baja hasta la placa base. Donde una viga cruza la junta (un contraviento que sube a una esquina viga-columna), la placa de nudo queda por debajo o por encima de la viga. Si con eso los pernos o el traslape quedan sin su distancia al extremo, DetailCraft advierte.
- **Soldaduras.** La placa de unión a su apoyo, por ambos lados. El tubo a la placa de unión, con cuatro líneas a lo largo del traslape. Se avisa de un traslape menor que el peralte del tubo, o que pasa de la mitad del tubo.

## Un tubo atornillado a su placa de nudo

Ponga {{ui:Extremo del tubo}} en {{ui:Una placa en el tubo, atornillada a la placa de nudo}}. Entonces no queda soldadura para la obra:

- Una placa se introduce en el extremo del tubo en el taller, con la profundidad del {{ui:Traslape del tubo sobre la placa de nudo}}, y se suelda allí. Atraviesa las dos paredes: con {{ui:Placa del tubo: ancho}} en 0 tiene el ancho que piden sus pernos, y al menos el del tubo y sus soldaduras. Su soldadura empieza en 0, sin decidir: los planos la muestran como PENDIENTE hasta que escriba la medida del ingeniero.
- Sobresale del tubo por sus pernos: {{ui:Pernos}} filas a lo largo del contraviento, {{ui:Pernos a lo ancho del contraviento}} en cada una, y {{ui:De los últimos pernos al extremo del tubo}} detrás de ellos.
- La placa de nudo queda junto a la placa, en uno u otro {{ui:Lado de la placa de nudo}}, y su esquina se corta a escuadra con el contraviento para que termine antes del tubo, a lo que {{ui:De los últimos pernos al extremo del tubo}} (50) pase de {{ui:Distancia de los pernos al extremo}} (40). Si las dos medidas son iguales, toca el tubo.
- La placa pertenece al ensamble del contraviento. El plano del contraviento dice cómo ranurar el tubo.

Una placa de nudo importada, o una que comparten dos contravientos, puede quedarse como la placa que es: [Uniones de un modelo importado](topic:imported-joints) atornilla el contraviento a ella y deja su forma intacta. DetailCraft entonces le dice cuándo un perno está demasiado cerca del borde de la placa o cuándo la placa choca con el tubo.

## Ranuras en el tubo

Una placa de nudo nueva en un tubo corta las ranuras en las dos paredes, para la placa de nudo o para la placa en el extremo del tubo. Son cortes reales: se ven en la vista 3D y en los planos, con su lugar, ancho y fondo, y están en IFC, los pesos netos, las marcas de pieza y la verificación de interferencias.

- {{ui:Ranuras en el tubo}}: {{ui:Cortadas}} o {{ui:Solo nota}}.
- {{ui:Ranura más ancha que la placa por}} (3): la ranura es más ancha que la placa por esta medida y termina esa distancia más allá de ella.
- {{ui:Fondo de la ranura}}: {{ui:Recto}} o {{ui:Medio círculo}}. El medio círculo empieza después de la placa, así que la placa cabe.

En un modelo de una versión anterior el tubo queda entero y su plano solo lleva una nota. Para cortar ahí las ranuras, seleccione los contravientos (o nada, para todos) y elija {{ui:Cortar ranuras de tubos}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.

Un tubo rectangular necesita una pared a escuadra con la placa de nudo: si está girado de otra forma, no se corta y DetailCraft lo dice. También avisa cuando una ranura entra en las esquinas redondeadas del tubo. Las ranuras van en el [archivo NC](topic:nc-export) del tubo, salvo que lleguen a esas esquinas.

## Conviene saber

- Los agujeros pueden ser holgados o ranurados, y los pernos con apriete ajustado, pretensados o de deslizamiento crítico: vea [Agujeros holgados y ranurados en las conexiones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- La placa de nudo pertenece al ensamble del apoyo (soldada en taller). El contraviento sale con sus agujeros perforados y va a su propio archivo NC.
- La [verificación de interferencias](topic:clash-check) deja fuera un contraviento y su propia placa de nudo.
- Esta placa de unión no se suelda a una viga con la que toca. Para una sola placa en la viga y la columna, para los contravientos de un chevrón o para trazarla desde un punto de trabajo, use una [placa de unión de contravientos](topic:bracing-gussets); un botón del panel convierte esta.
- DetailCraft no diseña la placa de nudo ni los pernos; las advertencias son de separación y de ajuste. Su resistencia se revisa cuando usted lo pide, según [AISC 360-22](topic:connection-checks-aisc) o [EN 1993-1-8](topic:connection-checks).
