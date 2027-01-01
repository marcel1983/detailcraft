---
title: Añadir taladros y cortes
summary: Escriba taladros en almas, alas y placas, y corte las alas en el extremo de una viga, medidos desde el extremo de corte de la pieza.
keywords: taladro, taladros, taladro de tornillo, corte, cortes, recorte, muesca, cortar, perforar, punzonar, taladro en alma, taladro en ala
from: 125d1b87
---

Los taladros y los cortes se escriben por posición. Pertenecen a la barra y se mueven con ella.

Los taladros hechos por las uniones (placas de testa, placas de base) se añaden automáticamente; no los escribe usted. Aparecen como "… taladros de uniones (edite la unión)".

## Desde dónde se miden las posiciones

- **x** corre a lo largo de la pieza desde su **inicio de corte**: el extremo de inicio después de cualquier unión que lo haya recortado. Así, x = 0 es el extremo real del acero, no el punto de la rejilla.
- **y** se mide a través de la cara desde el centro de la sección:
   - en el **alma**: hacia arriba (positivo) o hacia abajo desde la mitad del canto;
   - en un **ala** o una **placa**: a lo ancho, desde la línea central.
- El inicio de la barra es el primer punto en el que hizo clic al colocarla. Las filas {{ui:Extremos (x, y, z mm)}} muestran cuál es cada extremo.

## Añadir un taladro

1. Seleccione la barra.
2. En el cuadro {{ui:Taladros}} del panel {{ui:Propiedades}}, elija la {{ui:Cara}}: {{ui:Alma}}, {{ui:Ala superior}} o {{ui:Ala inferior}} (para perfil en I, en U, en Z o tubo), {{ui:Alma}} o {{ui:Ala}} (para perfil en T), {{ui:Ala del alzado (a lo largo de v)}} u {{ui:Otra ala (a lo largo de u)}} (para un angular), o {{ui:Cara de la placa}} (para una chapa). En un tubo redondo, {{ui:Alma}} atraviesa las dos paredes de lado a lado y un ala pasa por la pared superior o inferior, como en un tubo rectangular.
3. Escriba {{ui:x a lo largo (mm)}}, {{ui:y transversal (mm)}} y {{ui:Diámetro (mm)}}. El formulario empieza con x 100, y 0, diámetro 22.
4. Para un taladro alargado, escriba su longitud total en {{ui:Longitud de la ranura (mm, 0 = redondo)}} y elija hacia dónde {{ui:La ranura va}}: {{ui:A lo largo de la pieza}} o {{ui:Atravesada}}. El diámetro es entonces su ancho, y x e y son su centro. Una longitud que no supera el diámetro deja el taladro redondo.
5. Elija {{ui:Añadir taladro}}.

La barra de estado indica "Taladro añadido. x se mide desde el inicio de corte; y desde el centro de la sección (alma: hacia arriba, ala/placa: a lo ancho)." El taladro aparece en la lista, y en la vista como una abertura en la cara (de lejos, un tapón oscuro).

Un tubo redondo con taladros va a NC [desarrollado](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections), cada taladro en su sitio alrededor del tubo. Con un taladro que pasa del costado del tubo no hay archivo NC: acérquelo al centro.

Una ranura se escribe como ancho x longitud total, por ejemplo Ø22x55. Se dibuja y se lista en los planos de conjunto y de pieza, cuenta en la marca de pieza y va a los archivos NC, DXF, IFC y KISS.

Para eliminar un taladro, elija la × junto a él en la lista.

:::note
En la vista 3D, los taladros y ranuras de las piezas cercanas son aberturas reales cuando la vista se detiene, y los tornillos se ven en ellas. Más lejos, mientras la vista gira, y en chapas conformadas, son tapones oscuros, para que un modelo grande siga siendo rápido. {{ui:Agujeros y ranuras como aberturas reales en 3D}}, en [los ajustes](topic:settings), los convierte a todos en tapones. De las dos maneras son taladros reales en los archivos NC, en los planos de taller y en la exportación IFC.
:::

## Taladros y cortes que no están sobre el acero

Un taladro debe quedar entero sobre la cara que perfora: dentro de los extremos, dentro del canto del alma o del ancho del ala o de la placa, y libre de cualquier recorte o hueco. Un corte debe dejar acero: tiene menos profundidad que el canto de la pieza y menos longitud que la pieza, contando un corte situado enfrente o en el otro extremo.

- {{ui:Añadir taladro}} añade un taladro que se sale y lo dice; quítelo con su × o cambie el perfil. Un diámetro de más de 200 mm no añade nada.
- {{ui:Añadir corte}} no añade un corte demasiado profundo o demasiado largo, y dice el límite.
- La pestaña {{ui:Problemas}} nombra la pieza: "un taladro queda fuera del extremo de la pieza" cuando el centro del taladro pasa de un extremo, y si no "un taladro no está entero sobre el acero" o "un corte no cabe". Esto incluye un perfil cambiado bajo un taladro o un corte.
- Hasta que se corrija un taladro o un corte de la propia barra, escrito por usted o leído de un archivo IFC, la pieza no tiene plano de taller, archivo NC ni archivo de corte DXF. Los planos de conjunto no dibujan ese taladro o corte y lo dicen en una nota.
- Un taladro o un corte que hace una unión o una escalera también aparece en la lista, pero la pieza se sigue dibujando y sus archivos se siguen escribiendo, con el taladro donde lo pone la unión. Ocurre en una viga con pendiente: su extremo se corta a escuadra con la pendiente, y los tornillos de una cartela de cortante pueden quedar sobre el corte. Corríjalo antes de enviar el plano al taller: en una [cartela de cortante](topic:shear-tabs), aumente {{ui:Línea de tornillos desde la cara del apoyo}} y {{ui:Ancho de la placa}} en la misma medida.

## Añadir una matriz de taladros

Pone un mismo patrón rectangular de taladros en todos los elementos y chapas seleccionados a la vez.

1. Seleccione los elementos y chapas (también sirve uno solo).
2. Bajo **Matriz de taladros** en el panel {{ui:Propiedades}}, elija la cara. {{ui:Alma, o la cara principal}} toma el alma de un perfil en I o en U y la cara de una chapa, así que vigas y chapas pueden compartir un patrón.
3. Elija desde dónde va {{ui:Medido desde}}: el inicio, el final o el centro de cada pieza, y escriba la distancia al primer taladro.
4. Escriba cuántos taladros van a lo largo y su paso, cuántas filas a lo ancho y el suyo, y dónde queda el centro de las filas en la cara (0 = el centro). Las alas de una Z van hacia un solo lado de su alma, donde está el 0: el formulario empieza en el centro del ala elegida. Para ranuras, escriba su longitud total.
5. Elija {{ui:Añadir los taladros}}.

Son taladros normales: cada uno está en la lista de su elemento y allí se puede quitar. Un elemento que no tiene esa cara, o donde un taladro caería fuera del acero, en un recorte o un corte de extremo, o sobre otro taladro, queda como está y la barra de estado dice por qué. Los taladros que ya están en esos lugares no se añaden dos veces.

## Añadir un corte

Los cortes son para perfiles en I, en U, en T y tubos rectangulares: recortan el ala superior o inferior (y esa profundidad de alma) en un extremo, para que la barra libre a otra. En un tubo el corte se lleva su pared superior o inferior y esa profundidad de las dos paredes laterales. Los angulares, los tubos redondos y las C y Z conformadas en frío se cortan con [una muesca](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut).

1. Seleccione un perfil en I, un perfil en U o un tubo rectangular.
2. En el cuadro {{ui:Cortes}}, elija {{ui:Final}} ({{ui:Inicio}} o {{ui:Final}}) y {{ui:Lado}} ({{ui:Superior}} o {{ui:Inferior}}).
3. Escriba {{ui:Longitud (mm)}} (a lo largo de la viga desde ese extremo) y {{ui:Profundidad (mm)}} (hacia abajo desde arriba, o hacia arriba desde abajo). El formulario empieza con 100 x 40.
4. Para un corte inclinado, escriba {{ui:Más profundo en la esquina interior (mm; 0 = corte horizontal)}}: cuánto más profundo es el corte en su esquina interior que en el extremo (menos de 0: menos profundo). Lo necesita una viga inclinada cortada para librar una jácena horizontal. El formulario empieza con 0, un corte horizontal.
5. Escriba {{ui:Radio de la esquina interior (mm)}}: el radio que el taller corta en la esquina interior del corte, para que no quede una entalla viva. El formulario empieza con 13 (½ in); 0 deja la esquina a escuadra. Puede llegar a 50 mm, y no más que la longitud o la profundidad del corte.
6. Elija {{ui:Añadir corte}}.

La vista muestra el corte recortado en el acero. La lista dice, por ejemplo, "Superior en el inicio: 100 x 40, R13". Elimínelo con su ×.

Una conexión en el alma de otra viga puede cortar la viga por usted: véase [Cartelas de cortante](topic:shear-tabs#at-a-girder). Esos cortes pertenecen a la conexión y no están en esta lista.

El radio se dibuja en los planos de taller y de conjunto, se escribe en la nota del corte («recorte 100 x 40, esquina interior R13») y en el archivo NC como un arco del contorno del alma, y cuenta en la marca de la pieza. La vista 3D, la comprobación de interferencias y el archivo IFC muestran el corte a escuadra. Los cortes que hace una unión son a escuadra.

Un corte inclinado se dibuja y se corta inclinado en todas partes: los planos de taller y de conjunto, el contorno del alma en el archivo NC, la vista 3D, la comprobación de interferencias y el archivo IFC. Su nota da las dos profundidades («recorte 300 x 40 en el extremo, 150 en la esquina») y la inclinación cuenta en la marca de la pieza.

## Taladros holgados y rasgados en las uniones

Las chapas de testa, los empalmes, las cartelas de una diagonal y de un nudo, las chapas de ala, las placas de momento sobre una jácena, las chapas de alma de las uniones a momento y las placas de base tienen sus taladros como ajuste, en {{ui:Placa, tornillos y soldadura (mm)}}:

1. Seleccione la unión y elija {{ui:Apriete de los tornillos}}: {{ui:Apriete ajustado}}, {{ui:Pretensados}} o {{ui:Deslizamiento crítico}}.
2. Elija {{ui:Taladros}}: {{ui:Estándar}}, {{ui:Holgados}}, {{ui:Rasgados cortos}} o {{ui:Rasgados largos}}. Los tamaños son los de AISC 360-22, Tabla J3.3. Si la unión tiene tornillos en las alas y en el alma, cada grupo tiene su ajuste.
3. Elija qué pieza los lleva en {{ui:Esos taladros van en}}. La otra pieza conserva taladros estándar.
4. Para los rasgados elija {{ui:Dirección de los rasgados}}: {{ui:A lo largo}}, {{ui:A través}} o {{ui:En ángulo}}.

- Los taladros holgados, y los rasgados que van en la dirección de la fuerza, necesitan tornillos de deslizamiento crítico (J3.3): DetailCraft avisa cuando no los ha elegido, y nunca cambia lo que usted eligió. En una chapa de alma la dirección de la fuerza sale de sus cargas, así que ahí lo dice la comprobación de resistencia.
- **Arandelas:** donde la norma pide una sobre el taladro, se añade. Un rasgado largo en una pieza exterior lleva una arandela de chapa suelta por tornillo, con su propia marca, y los tornillos se hacen más largos.
- **Placas de base:** {{ui:Rasgados para los pernos de anclaje, longitud total (0: redondos)}} necesita las arandelas de chapa activadas, con ancho suficiente para cubrir los rasgados.
- La [comprobación de resistencia](topic:connection-checks-aisc) tiene en cuenta los taladros en aplastamiento, desgarro, deslizamiento, sección neta y desgarro en bloque. Lo que no calcula dice no comprobado.
- El tipo de taladro, el apriete y las arandelas van en el plano de conjunto o en el detalle de obra y en las listas; cada rasgado está en el plano de su chapa y en los archivos NC, DXF, IFC, STEP y KISS.
- Con tornillos de deslizamiento crítico, los planos de las dos piezas dicen qué caras van sin pintura, si el proyecto [tiene esa casilla](topic:drawings#choose-what-else-the-sheets-say).
- Un modelo que usa estos ajustes se guarda en una versión de archivo más nueva, y {{ui:Guardar para 0.10}} lo rechaza y dice por qué.

## Cómo afectan los taladros y los cortes a las marcas

Dos piezas solo reciben la misma marca de pieza si sus taladros y cortes coinciden dentro de 1 mm, teniendo en cuenta que la pieza esté volteada. Añadir un taladro a una viga de un grupo le da una marca nueva. Véase [Reglas de marcas](topic:mark-rules).

## Añadir una muesca, una abertura u otro corte

Para cualquier sección recta que no sea chapa: perfiles en I, en U, en T, angulares, tubos rectangulares y redondos, C y Z conformadas en frío. Seleccione el elemento; en {{ui:Muescas, aberturas y otros cortes}} del panel {{ui:Propiedades}}, elija el tipo de corte:

- {{ui:Muesca o corte de ala en un extremo}}: un rectángulo en un borde, a escuadra o con radio en su esquina. Con dos profundidades, su fondo queda inclinado.
- {{ui:Corte de ala en ángulo en planta}}: un ala cortada al sesgo, con una longitud en cada borde.
- {{ui:Esquina cortada}}, {{ui:Abertura}} (con esquinas redondeadas si quiere) y {{ui:Contorno por puntos}}: cualquier figura cerrada de hasta 40 puntos, vista de lado o desde arriba.
- {{ui:Segundo corte plano en un extremo}}: un plano a dos ángulos, además del corte propio del extremo.

Diga cómo se ve, y si atraviesa toda la sección o se lleva solo un lado de ella, hasta la profundidad que escriba. La figura pequeña muestra cómo quedará la pieza antes de añadir el corte. La lista de arriba quita un corte.

Un corte es real en todas partes: en la vista 3D, la comprobación de colisiones, los pesos, el plano de taller con una nota para cada uno, los archivos IFC, STEP y USD y las marcas. El [archivo NC](topic:nc-export#what-is-not-written) lo lleva donde el formato puede decirlo; si no, la pieza se queda sin archivo, con el motivo. Un corte que no se lleva nada, o que deja la pieza en dos, aparece en [Problemas](topic:troubleshooting). Las comprobaciones de resistencia no conocen estos cortes: compruebe usted la sección que queda. La comprobación de una unión dice «no comprobado» cuando uno de ellos está cerca.
