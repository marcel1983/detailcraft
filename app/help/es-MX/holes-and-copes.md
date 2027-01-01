---
title: Agregar agujeros y despatines
summary: Escriba agujeros en almas, patines y placas, y despatine los patines en el extremo de una viga, medidos desde el extremo de corte de la pieza.
keywords: agujero, agujeros, agujero de perno, despatín, muesca, corte, despatinar, taladro, punzonar, agujero en alma, agujero en patín
from: 125d1b87
---

Los agujeros y los despatines se escriben por posición. Pertenecen al miembro y se mueven con él.

Los agujeros hechos por conexiones (placas de extremo, placas base) se agregan por usted; no los escribe. Aparecen como "… agujeros de conexiones (edite la conexión)".

## Desde dónde se miden las posiciones

- **x** corre a lo largo de la pieza desde su **inicio de corte**: el extremo de inicio después de cualquier recorte de conexión. Así, x = 0 es el extremo real del acero, no el punto del eje.
- **y** se mide a través de la cara desde el centro de la sección:
   - en el **alma**: hacia arriba (positivo) o hacia abajo desde la mitad de la altura;
   - en un **patín** o una **placa**: a lo ancho, desde la línea central.
- El inicio del miembro es el primer punto en que hizo clic al colocarlo. Las filas {{ui:Extremos (x, y, z mm)}} muestran cuál extremo es cuál.

## Agregar un agujero

1. Seleccione el miembro.
2. En el cuadro {{ui:Agujeros}} del panel {{ui:Propiedades}}, elija la {{ui:Cara}}: {{ui:Alma}}, {{ui:Patín superior}} o {{ui:Patín inferior}} (para una sección I, canal, Z o tubo), {{ui:Alma}} o {{ui:Patín}} (para una te), {{ui:Ala de la elevación (a lo largo de v)}} u {{ui:Otra ala (a lo largo de u)}} (para un ángulo), o {{ui:Cara de placa}} (para una placa). En un tubo redondo, {{ui:Alma}} atraviesa las dos paredes de lado a lado y un patín pasa por la pared superior o inferior, como en un tubo rectangular.
3. Escriba {{ui:x a lo largo (mm)}}, {{ui:y transversal (mm)}} y {{ui:Diámetro (mm)}}. El formulario empieza con x 100, y 0, diámetro 22.
4. Para un agujero alargado, escriba su largo total en {{ui:Largo de la ranura (mm, 0 = redondo)}} y elija hacia dónde {{ui:La ranura va}}: {{ui:A lo largo de la pieza}} o {{ui:Atravesada}}. El diámetro es entonces su ancho, y x e y son su centro. Un largo que no supera el diámetro deja el agujero redondo.
5. Elija {{ui:Agregar agujero}}.

La barra de estado dice "Agujero agregado. x se mide desde el inicio de corte; y desde el centro de la sección (alma: hacia arriba, patín/placa: a lo ancho)." El agujero aparece en la lista, y en la vista como una abertura en la cara (de lejos, un tapón oscuro).

Un tubo redondo con agujeros va a NC [desarrollado](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections), cada agujero en su lugar alrededor del tubo. Con un agujero que pasa del costado del tubo no hay archivo NC: acérquelo al centro.

Una ranura se escribe como ancho x largo total, por ejemplo Ø22x55. Se dibuja y se lista en los planos de ensamblaje y de pieza, cuenta en la marca de pieza y va a los archivos NC, DXF, IFC y KISS.

Para quitar un agujero, elija la × junto a él en la lista.

:::note
En la vista 3D, los agujeros y ranuras de las piezas cercanas son aberturas reales cuando la vista se detiene, y los pernos se ven en ellas. Más lejos, mientras la vista gira, y en placas formadas, son tapones oscuros, para que un modelo grande siga siendo rápido. {{ui:Agujeros y ranuras como aberturas reales en 3D}}, en [la configuración](topic:settings), los vuelve a todos tapones. De las dos maneras son agujeros reales en los archivos NC, en los planos de taller y en la exportación IFC.
:::

## Agujeros y despatines que no están sobre el acero

Un agujero debe quedar completo sobre la cara que perfora: dentro de los extremos, dentro del peralte del alma o del ancho del patín o de la placa, y libre de cualquier recorte o hueco. Un despatín debe dejar acero: tiene menos profundidad que el peralte de la pieza y menos longitud que la pieza, contando un despatín que quede enfrente o en el otro extremo.

- {{ui:Agregar agujero}} agrega un agujero que se sale y lo dice; quítelo con su × o cambie el perfil. Un diámetro de más de 200 mm no agrega nada.
- {{ui:Agregar despatín}} no agrega un despatín demasiado profundo o demasiado largo, y dice el límite.
- La pestaña {{ui:Problemas}} nombra la pieza: "un agujero queda fuera del extremo de la pieza" cuando el centro del agujero pasa de un extremo, y si no "un agujero no está completo sobre el acero" o "un despatín no cabe". Esto incluye un perfil cambiado bajo un agujero o un despatín.
- Mientras no se corrija un agujero o un despatín del propio miembro, escrito por usted o leído de un archivo IFC, la pieza no tiene plano de taller, archivo NC ni archivo de corte DXF. Los planos de ensamble no dibujan ese agujero o despatín y lo dicen en una nota.
- Un agujero o un despatín que hace una conexión o una escalera también aparece en la lista, pero la pieza se sigue dibujando y sus archivos se siguen escribiendo, con el agujero donde lo pone la conexión. Ocurre en una viga con pendiente: su extremo se corta a escuadra con la pendiente, y los pernos de una placa de cortante pueden quedar sobre el corte. Corríjalo antes de enviar el plano al taller: en una [placa de cortante](topic:shear-tabs), aumente {{ui:Línea de pernos desde la cara del apoyo}} y {{ui:Ancho de placa}} en la misma medida.

## Agregar una matriz de agujeros

Pone un mismo patrón rectangular de agujeros en todos los miembros y placas seleccionados a la vez.

1. Seleccione los miembros y placas (también sirve uno solo).
2. Bajo **Matriz de agujeros** en el panel {{ui:Propiedades}}, elija la cara. {{ui:Alma, o la cara principal}} toma el alma de un perfil I o canal y la cara de una placa, así que vigas y placas pueden compartir un patrón.
3. Elija desde dónde va {{ui:Medido desde}}: el inicio, el final o el centro de cada pieza, y escriba la distancia al primer agujero.
4. Escriba cuántos agujeros van a lo largo y su paso, cuántas filas a lo ancho y el suyo, y dónde queda el centro de las filas en la cara (0 = el centro). Los patines de una Z van hacia un solo lado de su alma, donde está el 0: el formulario empieza en el centro del patín elegido. Para ranuras, escriba su largo total.
5. Elija {{ui:Agregar los agujeros}}.

Son agujeros comunes: cada uno está en la lista de su miembro y ahí se puede quitar. Un miembro que no tiene esa cara, o donde un agujero caería fuera del acero, en un despatín o un corte de extremo, o sobre otro agujero, queda como está y la barra de estado dice por qué. Los agujeros que ya están en esos lugares no se agregan dos veces.

## Agregar un despatín

Los despatines son para secciones I, canales, tes y tubos rectangulares: cortan el patín superior o inferior (y esa altura del alma) en un extremo, para que el miembro libre a otro. En un tubo el corte se lleva su pared superior o inferior y esa altura de las dos paredes laterales. Los ángulos, los tubos redondos y las C y Z formadas en frío se cortan con [una muesca](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut).

1. Seleccione una sección I, un canal o un tubo rectangular.
2. En el cuadro {{ui:Despatines}}, elija el extremo ({{ui:Inicio}} o {{ui:Final}}) y el {{ui:Lado}} ({{ui:Superior}} o {{ui:Inferior}}).
3. Escriba {{ui:Longitud (mm)}} (a lo largo de la viga desde ese extremo) y {{ui:Profundidad (mm)}} (hacia abajo desde arriba, o hacia arriba desde abajo). El formulario empieza con 100 x 40.
4. Para un corte inclinado, escriba {{ui:Más profundo en la esquina interior (mm; 0 = corte horizontal)}}: cuánto más profundo es el despatín en su esquina interior que en el extremo (menos de 0: menos profundo). Lo necesita una viga inclinada con despatín para librar una trabe horizontal. El formulario empieza con 0, un corte horizontal.
5. Escriba {{ui:Radio de la esquina interior (mm)}}: el radio que el taller corta en la esquina interior del despatín, para que no quede una muesca en punta. El formulario empieza con 13 (½ pulg.); 0 deja la esquina a escuadra. Puede ser de hasta 50 mm, y no más que la longitud o la profundidad del despatín.
6. Elija {{ui:Agregar despatín}}.

La vista muestra el despatín recortado en el acero. La lista dice, por ejemplo, "Superior en el inicio: 100 x 40, R13". Quítelo con su ×.

Una conexión en el alma de otra viga puede hacer el despatín por usted: véase [Placas de cortante](topic:shear-tabs#at-a-girder). Esos despatines pertenecen a la conexión y no están en esta lista.

El radio se dibuja en los planos de taller y de ensamble, se escribe en la nota del despatín («recorte 100 x 40, esquina interior R13») y en el archivo NC como un arco del contorno del alma, y cuenta en la marca de la pieza. La vista 3D, la revisión de choques y el archivo IFC muestran el despatín a escuadra. Los despatines que hace una conexión son a escuadra.

Un despatín con corte inclinado se dibuja y se corta inclinado en todas partes: los planos de taller y de ensamble, el contorno del alma en el archivo NC, la vista 3D, la revisión de choques y el archivo IFC. Su nota da las dos profundidades («recorte 300 x 40 en el extremo, 150 en la esquina») y la inclinación cuenta en la marca de la pieza.

## Agujeros holgados y ranurados en las conexiones

Las placas de extremo, los empalmes, las placas de unión de un contraviento y de un nudo, las placas de patín, las placas de momento sobre una viga principal, las placas de alma de las uniones a momento y las placas base tienen sus agujeros como ajuste, en {{ui:Placa, pernos y soldadura (mm)}}:

1. Seleccione la conexión y elija {{ui:Apriete de los pernos}}: {{ui:Apriete ajustado}}, {{ui:Pretensados}} o {{ui:Deslizamiento crítico}}.
2. Elija {{ui:Agujeros}}: {{ui:Estándar}}, {{ui:Holgados}}, {{ui:Ranuras cortas}} o {{ui:Ranuras largas}}. Los tamaños son los de AISC 360-22, Tabla J3.3. Si la conexión tiene pernos en los patines y en el alma, cada grupo tiene su ajuste.
3. Elija qué pieza los lleva en {{ui:Esos agujeros van en}}. La otra pieza conserva agujeros estándar.
4. Para las ranuras elija {{ui:Dirección de las ranuras}}: {{ui:A lo largo}}, {{ui:A través}} o {{ui:En ángulo}}.

- Los agujeros holgados, y las ranuras que van en la dirección de la fuerza, necesitan pernos de deslizamiento crítico (J3.3): DetailCraft avisa cuando no los eligió, y nunca cambia lo que usted eligió. En una placa de alma la dirección de la fuerza sale de sus cargas, así que ahí lo dice la revisión de resistencia.
- **Rondanas:** donde la norma pide una sobre el agujero, se agrega. Una ranura larga en una pieza exterior lleva una rondana de placa suelta por perno, con su propia marca, y los pernos se hacen más largos.
- **Placas base:** {{ui:Ranuras para las anclas, longitud total (0: redondos)}} necesita las rondanas de placa activadas, con ancho suficiente para cubrir las ranuras.
- La [revisión de resistencia](topic:connection-checks-aisc) toma en cuenta los agujeros en aplastamiento, desgarre, deslizamiento, sección neta y bloque de cortante. Lo que no calcula dice no revisado.
- El tipo de agujero, el apriete y las rondanas van en el plano de ensamblaje o en el detalle de obra y en las listas; cada ranura está en el plano de su placa y en los archivos NC, DXF, IFC, STEP y KISS.
- Con pernos de deslizamiento crítico, los planos de las dos piezas dicen qué caras van sin pintura, si el proyecto [tiene esa casilla](topic:drawings#choose-what-else-the-sheets-say).
- Un modelo que usa estos ajustes se guarda en una versión de archivo más nueva, y {{ui:Guardar para 0.10}} lo rechaza y dice por qué.

## Cómo los agujeros y despatines afectan las marcas

Dos piezas reciben la misma marca de pieza solo si sus agujeros y despatines coinciden dentro de 1 mm, teniendo en cuenta que la pieza esté volteada. Agregar un agujero a una viga de un grupo le da una marca nueva. Vea [Reglas de marcas](topic:mark-rules).

## Agregar una muesca, una abertura u otro corte

Para cualquier sección recta que no sea placa: perfiles I, canales, tes, ángulos, tubos rectangulares y redondos, C y Z formadas en frío. Seleccione el miembro; en {{ui:Muescas, aberturas y otros cortes}} del panel {{ui:Propiedades}}, elija el tipo de corte:

- {{ui:Muesca o despatín en un extremo}}: un rectángulo en un borde, a escuadra o con radio en su esquina. Con dos profundidades, su fondo queda inclinado.
- {{ui:Despatín en ángulo en planta}}: un patín o un ala cortados al sesgo, con una longitud en cada borde.
- {{ui:Esquina cortada}}, {{ui:Abertura}} (con esquinas redondeadas si quiere) y {{ui:Contorno por puntos}}: cualquier figura cerrada de hasta 40 puntos, vista de lado o desde arriba.
- {{ui:Segundo corte plano en un extremo}}: un plano a dos ángulos, además del corte propio del extremo.

Diga cómo se ve, y si atraviesa toda la sección o se lleva solo un lado de ella, hasta la profundidad que escriba. La figura pequeña muestra cómo quedará la pieza antes de agregar el corte. La lista de arriba quita un corte.

Un corte es real en todas partes: en la vista 3D, la revisión de choques, los pesos, el plano de taller con una nota para cada uno, los archivos IFC, STEP y USD y las marcas. El [archivo NC](topic:nc-export#what-is-not-written) lo lleva donde el formato puede decirlo; si no, la pieza se queda sin archivo, con el motivo. Un corte que no se lleva nada, o que deja la pieza en dos, aparece en [Problemas](topic:troubleshooting). Las revisiones de resistencia no conocen estos cortes: revise usted la sección que queda. La revisión de una conexión dice «no revisado» cuando uno de ellos está cerca.
