---
title: Seleccionar con ventana, mover, girar, reflejar y cambiar varios
summary: Arrastre una ventana para seleccionar, arrastre las piezas seleccionadas para moverlas, mueva, gire o refleje la selección (o una copia de ella), o cambie el perfil, material, posición o giro de muchos elementos a la vez.
keywords: lazo, valla, selección a mano alzada, arrastrar, arrastrar y soltar, mover arrastrando, ajuste, ventana, cruce, selección por recuadro, arrastre para seleccionar, seleccionar varios, mover, girar, reflejar, simetría, copiar, cambiar varios, varios elementos, perfil, material, posición, giro, varía, eje, recortar, extender, dividir, partir, cortar cada 6 m, cada cierta longitud, tramos, longitud comercial, sobrante, unir, filtro de selección, seleccionar por propiedades
from: 046906f7
---

Cada una de estas acciones es un solo paso de deshacer: una pulsación de {{key:Mod+Z}} lo deshace todo.

## Ver lo seleccionado

{{ui:Ver selección}}, en la pestaña {{ui:Vista}}, en {{ui:Editar}} y con el botón derecho, lleva lo seleccionado al centro de la vista. Una planta o un alzado lo muestra solo si su corte permite verlo.

En los diseños con cinta, el Explorador también lista las vistas: 3D, la planta de cada nivel y el alzado de cada eje. Un clic abre una.

## Seleccionar con una ventana

- En {{ui:Planta}} y {{ui:Alzado}}, arrastre con el botón izquierdo desde un punto vacío. En {{ui:3D}}, mantenga pulsado {{key:Shift}} y arrastre (un arrastre simple gira el modelo).
- Arrastre **hacia la derecha** para una ventana: toma lo que queda completamente dentro, dibujada con borde continuo.
- Arrastre **hacia la izquierda** para una ventana de cruce: toma todo lo que toca, dibujada con trazos.
- Mantenga pulsado {{key:Shift}} al empezar el arrastre para añadir a la selección en lugar de reemplazarla.
- Una planta o un alzado solo ofrece lo que muestra: las piezas cortadas por encima de la planta, o más lejos de la línea de rejilla del alzado que su [profundidad](topic:elevation-depth) (1 m salvo que la ajuste), no se seleccionan.
- {{key:Esc}} durante el arrastre suelta la ventana.

### Lazo

Elija **Lazo** en {{ui:Arrastre para seleccionar}} en la configuración de [DetailCraft](topic:settings) y el mismo arrastre dibujará una línea a mano alzada en lugar de un rectángulo.

- Su primer movimiento lateral decide cómo selecciona: **hacia la derecha**, lo que queda completamente dentro (línea continua); **hacia la izquierda**, lo que toca (trazos).
- Pulse {{key:Space}} durante el arrastre para cambiar entre dentro, tocando y **valla**: una línea abierta que toma lo que cruza (punteada, naranja).
- {{key:Shift}} para añadir y {{key:Esc}} para soltarlo funcionan igual que con la ventana.

:::touch
En una pantalla táctil, un dedo desplaza la planta y el alzado como antes; seleccione las piezas tocándolas.
:::

En {{ui:Planta}} y {{ui:Alzado}}, desplace la vista con el botón derecho o central mientras la herramienta {{ui:Seleccionar}} está activa.

### Seleccionar escribiendo

La casilla de la esquina superior izquierda de la vista siempre está ahí. Haga clic en ella, o pulse {{key:Mod+F}}, y escriba lo que busca. Las piezas se iluminan en la vista mientras escribe; {{key:Enter}} las selecciona.

| Escriba | Encuentra |
|---|---|
| `IPE300`, `IPE` | Ese perfil, o todos los IPE. `*` vale por cualquier texto: `HEB2*` |
| `B2` | La pieza con esa marca de pieza o de conjunto. Las mayúsculas cuentan cuando dos marcas solo se distinguen por ellas |
| `S355` | Ese material |
| `viga`, `zapata`, `placa base` | Ese tipo de pieza o de unión |
| `nivel 2`, `fase 2` | Lo que está en ese nivel o en esa fase |
| `longitud > 6000`, `3000-6000` | Las piezas de esa longitud, en mm. También sirve `longitud 6m` o `> 6 m` |

- Escriba las palabras juntas para pedir todas a la vez: `pilar HEB200 fase 1`. Sepárelas con una coma para pedir cualquiera de ellas: `B1, B2`.
- Debajo de la casilla aparece lo que hay en el modelo que coincide, con el número de piezas. Elija con {{key:Down}} y {{key:Enter}}, o con un clic. Si una palabra es a la vez una marca y un material, se ofrecen las dos; `marca A36` o `material A36` dice cuál.
- {{ui:Seleccionar}} toma las piezas encontradas, {{ui:Añadir}} las suma a lo que estaba seleccionado, {{ui:Quitar}} las saca de ahí y {{ui:Ver}} las lleva al centro de la vista.
- La flecha muestra sus últimas búsquedas. La estrella junto a la cantidad guarda lo que ha escrito como favorito, en este navegador.
- La marca de una placa o un angular que es de una conexión encuentra la conexión completa: la cantidad es de conexiones.
- Una viga, una losa o una zapata está en el nivel de su cara superior; un pilar, un muro o un arriostramiento, en el nivel donde empieza. Las piezas de una fase oculta no se incluyen, salvo que pida esa fase.

### Seleccionar por propiedades

Elija {{ui:Seleccionar por propiedades…}} en el menú {{ui:Editar}} › {{ui:Más}} para seleccionar elementos por tipo, perfil, material, fase, marca de pieza o de conjunto, longitud, si están bloqueados, y si tienen alguna unión, contraflecha o conectores de perno.

- Indique solo lo que cuenta. {{ui:Elementos que cumplen}} dice si un elemento debe cumplir {{ui:todo lo indicado}} o {{ui:cualquiera de los datos}}. El número de los que cumplen aparece mientras escribe.
- En una casilla de texto, separe varios valores con comas; `*` vale por cualquier texto. `W12*, HSS4x4*` encuentra todos los W12 y todos los HSS4x4.
- La longitud es la de corte; en un elemento curvado, a lo largo de su curva. Los dos límites cuentan.
- {{ui:Los elementos encontrados}} pueden pasar a ser la selección, añadirse a ella, quitarse de ella, o ser lo único que se conserva de ella.
- Los elementos en fases ocultas quedan fuera, salvo que pida su fase.

## Arrastrar piezas para moverlas

1. Seleccione primero las piezas (clic, {{key:Shift}}+clic o una ventana).
2. Pulse sobre una de las piezas seleccionadas y arrastre. Toda la selección se mueve; un contorno de trazos indica adónde va.
3. Suelte para colocarla. {{key:Esc}} antes de soltar devuelve todo a su sitio.

- En {{ui:3D}} y {{ui:Planta}} las piezas se mueven por el nivel. Mantenga pulsado {{key:Mod}} al empezar el arrastre en {{ui:3D}} para moverlas arriba y abajo.
- En {{ui:Alzado}} se mueven dentro del alzado: a lo largo de la línea de eje y arriba y abajo.
- La pieza que sostiene se ajusta a una intersección de rejilla u otro [lugar del acero](topic:work-planes) cuando su extremo queda a pocos píxeles de uno (el lugar se ilumina y la barra de estado la nombra). En otro caso, el movimiento va en pasos de 10 mm.
- Pulsar sobre una pieza no seleccionada sigue girando o desplazando la vista, así que un arrastre nunca mueve algo por accidente.
- El arrastre es un paso de deshacer, como {{ui:Mover}}. Las uniones siguen a sus elementos.

### Estirar un elemento por un extremo

Seleccione un elemento: aparece un tirador azul en cada uno de sus extremos. Pulse sobre un tirador y arrastre para mover solo ese extremo; el otro se queda en su sitio. El extremo se mueve en el mismo plano y se ajusta a las intersecciones de ejes igual que una pieza entera, y la barra de estado da la nueva longitud. Los taladros conservan su distancia x desde el inicio y los cortes se quedan en su propio extremo, como cuando escribe los extremos en {{ui:Propiedades}}: después de arrastrar el inicio, revise los taladros. Una pieza soldada a otra no tiene tiradores: va con su pieza principal.

## Cambiar una propiedad en varios elementos

Seleccione dos o más elementos. Bajo **Cambiar en todos ellos** en el panel {{ui:Propiedades}}:

- {{ui:Perfil}}, {{ui:Posición}}: para las vigas, pilares y diagonales entre ellos.
- {{ui:Espesor de la placa (mm)}} y {{ui:Ancho de la placa (mm)}}: para las placas.
- {{ui:Material}} y {{ui:Giro (°)}}: para todos ellos.

Un campo muestra **Varía** cuando los elementos no coinciden. Elija o escriba un valor y cada elemento al que se aplique lo tomará; la barra de estado indica cuántos cambiaron y cuántos conservaron el suyo.

Los campos numéricos del panel {{ui:Propiedades}} también admiten cálculos: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Un cálculo que no se pueda leer se rechaza, y la barra de estado indica dónde está el error.

## Longitudes en pies y pulgadas {#lengths-in-feet-and-inches}

Una longitud se puede escribir con su unidad, y se convierte a milímetros: pies y pulgadas (`12'-6 1/2"`, `12'6`, `3/4"`, `6 in`, `3 ft 6 in`) o métricas (`450mm`, `45 cm`, `1.2 m`). Se combinan con un cálculo: `(24'-0")/3`, `12'-6" + 300` (un número sin unidad sumado a una longitud son milímetros). Un número sin unidad se lee como antes. El modelo sigue en milímetros; los planos y las listas pueden ir en pies y pulgadas ([Ajustes de DetailCraft](topic:settings#drawings)).

`24'-6"` es una sola longitud. Ponga espacios alrededor del guion para restar: `24' - 6"` es 23'-6". Escriba una unidad solo en un campo de longitud: un campo de ángulo o de cantidad no la rechaza. Los campos que no aceptan cálculos tampoco aceptan una unidad y siguen en milímetros sin más, como las separaciones de {{ui:Rejillas}}, {{ui:Niveles}} y {{ui:Perfil a medida}} en el panel {{ui:Modelo}} y {{ui:Longitudes comerciales (mm)}} en la lista de corte.

## Mover, girar o reflejar

Seleccione elementos y zapatas (incluso uno solo), y use **Mover, girar, simetría** en el panel {{ui:Propiedades}}. Las uniones no se mueven por sí solas: siguen a sus elementos. Si mueve una viga pero no su pilar, la barra de estado indica cuántas uniones unen ahora un elemento movido con uno que no se movió, y [Problemas](topic:troubleshooting) indica si ya no encajan.

- **Mover:** escriba x, y y z en milímetros y elija {{ui:Mover}}. O elija {{ui:Elegir dos puntos}} (o pulse {{key:M}}): haga clic en el punto desde el que mover y después en el de destino, o [escríbalo](topic:work-planes). Un contorno de trazos sigue al puntero.
- **Girar en planta:** escriba el ángulo (en sentido antihorario, visto desde arriba) y elija alrededor de qué girar: el centro de la selección, o una intersección de ejes. Los pilares giran con el marco.
- **Girar alrededor de una línea (levantar, abatir):** para girar acero alrededor de una línea que no es vertical. Escriba el ángulo y elija la línea: a lo largo de x o de y por el centro de la selección en su nivel más bajo, o {{ui:Por dos puntos}} que usted escribe en milímetros. El ángulo sigue la regla de la mano derecha alrededor de la línea (del primer punto al segundo; a lo largo de +x o +y). Un pórtico dibujado de pie se puede tumbar con 90 o -90, y una cercha dibujada tumbada se puede levantar. Las secciones giran con sus elementos. Las zapatas y escaleras no pueden inclinarse: se quedan donde están y la barra de estado indica cuántas. Las uniones siguen a sus elementos, pero la mayoría necesita un pilar vertical o una viga a nivel: [Problemas](topic:troubleshooting) indica cuáles ya no encajan.
- **Simetría:** elija un eje, un [plano de trabajo](topic:work-planes) con nombre, un nivel, o {{ui:Un plano por tres puntos}} que usted escribe. En un plano que no es vertical solo el acero se refleja; las zapatas y escaleras se quedan donde están, y la barra de estado dice cuántas. La imagen especular es el mismo perfil girado al otro lado: un perfil en I conserva sus alas, un perfil en U mira al otro lado (su parte superior e inferior se intercambian), y los agujeros y rebajes van con la pieza.
- Marque **Conservar el original (crear una copia)** para dejar la selección en su sitio y mover, girar o reflejar una copia. Sus uniones la acompañan cuando {{ui:Copiar chapas de testa y placas de base con sus elementos}} esté activado en la configuración de [DetailCraft](topic:settings).

Girar en planta se hace alrededor de una línea vertical, y la simetría respecto a un eje es en un plano vertical, así que los niveles siguen nivelados y las zapatas siguen verticales.

## Crear una matriz de la selección

**Matriz (copias a paso igual)**, debajo de **Mover, girar, simetría** en el panel {{ui:Propiedades}}, hace varias copias de la selección de una vez. El original se queda en su sitio.

1. Escriba el número de **Copias** (de 1 a 100).
2. Elija cómo se distribuyen:
   - **En línea:** escriba el paso en x, y y z en milímetros. Cada copia queda un paso más allá de la anterior, así que 4 copias a un paso de 6000 en y llenan los cuatro vanos siguientes.
   - **Girando en planta:** escriba el ángulo entre copias y elija alrededor de qué giran: el centro de la selección o una intersección de ejes. Todas las copias juntas deben girar menos de una vuelta completa; 3 copias a 90° hacen cuatro en anillo con el original.
   - **En dos direcciones:** escriba el paso de la primera fila, {{ui:Filas más}} y el paso de fila a fila. 2 copias y 1 fila más hacen un campo de 3 por 2 con el original.
   - **A lo largo de una barra:** escriba la separación, o 0 para repartirlas por igual hasta su extremo, y marque {{ui:Girar en planta con él}} para girar cada copia como gira la barra. Elija {{ui:Hacer copias}} y haga clic en la barra que se va a seguir, recta o curvada. Las copias quedan a plomo.
3. Elija {{ui:Hacer copias}}.

Las copias quedan seleccionadas, y {{key:Ctrl}}+{{key:Z}} las quita todas en un solo paso. Sus uniones las acompañan cuando {{ui:Copiar chapas de testa y placas de base con sus elementos}} está activado en la configuración de [DetailCraft](topic:settings), y las copias de las mismas piezas reciben las mismas marcas.

## Recortar, dividir y unir elementos

Están en **Recortar, dividir, unir, taladros** en el panel {{ui:Propiedades}} de uno o varios elementos seleccionados, y en el menú {{ui:Editar}} › {{ui:Más}}. Lo que está en un elemento se queda donde está en el modelo, en la pieza que lo lleva: taladros, cortes, cortes de extremo, uniones, piezas soldadas, conectores de perno, y las cargas y reglas de extremo del [análisis de pórticos](topic:frame-analysis).

### Recortar o extender

Un extremo de cada elemento seleccionado se mueve a lo largo de la línea del propio elemento hasta donde encuentra algo.

1. En {{ui:Hasta}}, elija la cara o la línea de centro de un elemento, un nivel o una línea de rejilla. En la cara, una viga termina en el primer acero que encuentra: el ala de un pilar, o su alma entre las alas.
2. En {{ui:Qué extremo}}, deje {{ui:El más cercano}} o elija el inicio o el final.
3. Escriba la separación que quiera dejar, si la hay. Marque **Cortar el extremo a su inclinación** para cortar un elemento que llega en ángulo paralelo a lo que encuentra, en lugar de a escuadra.
4. Elija {{ui:Recortar o extender}}. Si eligió un elemento con clic, haga clic en él en la vista; {{key:Esc}} cancela.

Para añadir una chapa de testa, una chapa de cortante u otra unión en ese extremo, recorte hasta la línea de centro, no hasta la cara. La unión busca la línea del otro elemento, y ella misma corta la viga en la cara.

Los taladros y las cargas del acero que se corta se van con él, y la barra de estado los cuenta. Para un extremo con una unión, elija en {{ui:Una unión en ese extremo}}: {{ui:Detenerse y avisarme}} (como viene), {{ui:Conservarla, si aún queda bien}} o {{ui:Quitarla}}. Una unión se conserva solo donde aún se puede construir después de recortar; si no, nada cambia y la barra de estado dice por qué. Una placa de base sigue el pie de su pilar. Un recorte o un corte de extremo va con el extremo en que está.

Con un solo muro de hormigón seleccionado, y nada más, {{ui:Recortar o extender…}} lleva la parte superior del muro a la cara inferior de una viga o a un plano: consulte [Recortar un muro a una viga o un plano](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

### Dividir {#split}

Elija dónde: a una distancia del inicio o del final, en piezas iguales, cada cierta longitud, donde cruza otro elemento, en un punto de la rejilla con un clic, en un punto que escriba, o en un nivel o línea de rejilla. El corte es a escuadra del elemento. {{ui:Separación entre piezas (mm)}} se abre por partes iguales a cada lado del corte, y las piezas iguales siguen siendo iguales. Las piezas quedan separadas: añada un [empalme](topic:splices) para unirlas.

**Cada cierta longitud.** Úselo cuando un elemento es más largo que el acero que compra o que puede transportar.

1. Seleccione uno o varios elementos. En {{ui:Dónde}} elija {{ui:Cada cierta longitud}}.
2. Escriba la {{ui:Longitud de cada pieza (mm)}}, y la separación si quiere dejar una.
3. En {{ui:El sobrante va}} elija {{ui:Al final}}, {{ui:Al inicio}} o {{ui:Repartido por igual en los dos extremos}}. La vista marca **Inicio** y **Final** en cada elemento, y cada corte.
4. Lea en qué queda cada elemento y elija {{ui:Dividir}}.

Una viga de 14400 mm cortada cada 6000 da, de inicio a final:

| El sobrante va | Piezas |
|---|---|
| Al final | 2 × 6000 + 2400 |
| Al inicio | 2400 + 2 × 6000 |
| Repartido por igual en los dos extremos | 1200 + 2 × 6000 + 1200 |

- Las longitudes son las del propio acero, no las de la línea que dibujó. Una viga que empieza detrás de una chapa de testa da piezas reales de 6000 mm. Las distancias de las otras opciones se miden en la línea dibujada.
- Si la longitud cabe un número exacto de veces, no hay sobrante. La separación cuenta: se descuenta del sobrante.
- Cada elemento se corta desde su propio inicio. Dos vigas dibujadas en sentidos opuestos dejan el sobrante en lados opuestos del edificio, así que fíjese en las marcas.
- Una pieza más corta que el canto del elemento sí se hace, pero el formulario lo señala.
- Un elemento que no es más largo que la longitud escrita queda entero. También queda entero si el sobrante mide menos de 10 mm, o si un corte tocaría un taladro, una unión o cualquier otra cosa de la lista de abajo. El formulario lo nombra y dice por qué, con la distancia del corte desde el inicio, y la barra de estado lo repite después. El programa no mueve un corte por su cuenta: cambie la longitud o el lugar del sobrante.
- De un elemento salen hasta 100 piezas, y de una sola división hasta 2000. Las marcas se ven con 20 elementos seleccionados o menos; con más de 200, el formulario no los enumera.

Los pilares de hormigón se dividen de la misma manera: consulte [Dividir pilares de hormigón](topic:reinforced-concrete#split-concrete-columns). Las vigas de hormigón no se dividen.

Con un solo muro de hormigón seleccionado, y nada más, {{ui:Dividir…}} lo divide donde haga clic: consulte [Dividir un muro](topic:reinforced-concrete#divide-a-wall).

Una división se rechaza donde pasaría por un taladro, un recorte, un corte de extremo, una unión o una pieza soldada. En el [análisis de pórticos](topic:frame-analysis), una división sin separación deja rígidos los extremos cortados donde los ajustes articulan los extremos libres de ese tipo, así que el elemento trabaja como antes. Un modelo que aún no tiene ajustes de análisis no tiene dónde guardar eso: al crearlos, ponga esos extremos como rígidos, o las piezas quedan articuladas en el corte (así quedan los arriostramientos, salvo que lo cambie).

### Unir en uno

Seleccione elementos que estén uno a continuación del otro en una misma línea, a no más de 50 mm, con el mismo tipo, perfil, material, fase y orientación de la sección. {{ui:Unir en uno}} los convierte en un solo elemento y quita el empalme entre ellos. Cualquier otra unión, un corte de ala o un corte de extremo en la junta se debe quitar primero. Si solo uno tiene ajustes de soldadura propios, el elemento unido los conserva; si son distintos, iguálelos primero.

### Contraflecha y conectores de perno

- Los **conectores de perno** se quedan en su sitio sobre el acero. Tras dividir, cada pieza tiene los conectores que estaban en ella; su reparto en {{ui:Conectores de perno}} se escribe de nuevo para indicarlo. Un conector en el corte, o en el acero cortado, se quita, y la barra de estado dice cuántos. La longitud que se añade al extender o al unir no lleva.
- La **contraflecha** es de la viga completa, así que la barra de estado siempre pide revisarla. Un recorte la deja como la dio. Tras dividir, cada pieza conserva la curva que tenía el acero: media viga tiene la cuarta parte de la contraflecha, y una pieza que tendría menos de 0,5 mm no lleva. Al unir las piezas vuelve la contraflecha de la viga.
- Dos vigas cuyas contraflechas no forman una sola curva, o cuyos conectores son distintos en tamaño, filas, losa o lugar de soldadura, no se unen: la barra de estado dice qué igualar.

### Cuando algo no se puede hacer

Con varios elementos seleccionados, los que no se pueden cambiar quedan como están, y la barra de estado da la razón. Los elementos bloqueados y las chapas conformadas no se recortan, dividen ni unen. Las vigas de canto variable y las chapas plegadas sí, a escuadra de su línea, y no se cortan por un plegado. Una chapa con contorno propio se corta por la línea, a cualquier ángulo; se puede acortar pero no alargar, y dos de esas chapas se unen donde comparten un borde recto entero. Un elemento curvado sí, a lo largo de su propia línea, cuando tiene varios tramos o es una hélice o sus extremos siguen la curva; el que se curvó solo por su flecha no, hasta que marque {{ui:Los extremos, agujeros y conexiones siguen la curva}} en {{ui:Curva…}}. Las piezas curvadas se unen donde una sigue suavemente a la otra, y dos hélices cuando son partes de una sola. Cada orden es un solo paso de deshacer. Para un patrón de taladros en muchos elementos, consulte [Añadir taladros y cortes](topic:holes-and-copes#add-an-array-of-holes).

## Bloquear piezas y conjuntos

Bloquee los elementos que ya ha terminado, para que nada los cambie por error mientras trabaja en el resto del modelo. Selecciónelos y elija {{ui:Bloquear}} en el menú {{ui:Editar}} › {{ui:Más}}, o {{ui:Bloquear}} al final de las {{ui:Propiedades}} de un elemento.

- Un elemento bloqueado no se puede mover, estirar, cambiar de forma, cortar, taladrar, renombrar, pasar a otra fase ni borrar. Tampoco las piezas soldadas a él: bloquee el elemento principal de un conjunto para bloquear todo el conjunto.
- No se le puede añadir, cambiar ni borrar ninguna unión, porque las chapas, taladros y tornillos de una unión están en sus elementos.
- Un cambio que tocaría algo bloqueado se rechaza entero, y la barra de estado lo indica. Si borra un pilar bloqueado junto con una viga libre, no se borra ninguno.
- Sus {{ui:Propiedades}} indican que está bloqueado y muestran {{ui:Desbloquear}}. En una pieza soldada a un elemento bloqueado muestran {{ui:Desbloquear el conjunto}}. {{ui:Desbloquear}} en el menú {{ui:Edición}} › {{ui:Más}} desbloquea los elementos seleccionados. Su plano de taller sí se puede abrir: eso no cambia nada.
- El bloqueo se guarda en el archivo. Una copia de un elemento bloqueado no queda bloqueada. {{key:Ctrl}}+{{key:Z}} deshace un bloqueo como cualquier otro cambio.
- Bloquear no congela marcas, cantidades ni planos. Para lo que ya va al taller, use [Enviar a producción](topic:send-to-production).
