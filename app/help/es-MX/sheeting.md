---
title: Cubrir un techo o un muro con láminas
summary: Haga clic en un agua del techo o en un muro de la nave y las láminas acanaladas se colocan sobre sus largueros, cortadas en puertas y bordes, traslapadas sobre los apoyos y contadas. Siguen al edificio cuando cambia.
keywords: canalón, canalones, CANALON, bajada pluvial, bajadas, BAJADA, limahoya, lluvia, lámina traslúcida, traslúcida, tragaluz, luz natural, ventana, remates, REMATES, cumbrera, CUMBRERA, goterón, botaguas, esquinero, remate lateral, ancho desarrollado, láminas, perfil de lámina, PERFILLAMINA, proveedor, calibre, ancho del rollo, contorno DXF, lámina acanalada, techo, muro, cubierta, fachada, forro, r-101, r-72, pbr, ondulada, lista de láminas, plano de colocación, traslape lateral, traslape de extremo, steel deck, steeldeck, engargolada, clips, separación de largueros, vuelo, alero, tornillos, cortada a lo largo, largo de corte, larguero, polín, SHEETING, LAMINAS
from: 5cac756e
---

{{ui:Láminas de techo y muro}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Dibujo clásico}} puede escribir `LAMINAS`.

:::warning
Las láminas y los tornillos solo se cuentan. El programa no revisa que resistan el viento, ni que los largueros las soporten.
:::

## Cubrir una cara

1. Inicie el comando y mueva el puntero sobre la nave. Se iluminan las aguas del techo, los muros laterales y las cabeceras que tienen largueros.
2. Haga clic en una o más caras. Las láminas se muestran antes de hacerlas, y el panel dice cuántas son, la más larga y el peso. Un segundo clic quita la cara.
3. Elija la forma, el espesor, el lado donde va la primera lámina y la lámina más larga que acepta. {{ui:Traslape y fijación}} tiene el traslape de extremo, el vuelo en el alero y los tornillos.
4. Oprima {{ui:Poner las láminas}} o Enter. Todas las caras se hacen en un solo paso de deshacer.

Las aguas y los muros salen de [un marco rígido o de largueros hechos con un formulario](topic:forms), con uno o varios claros, marquesinas, limahoyas, cabeceras, puertas y ventanas. También sirven los largueros y las vigas que usted colocó a mano, si dos o más van lado a lado en un mismo plano.

Un valor que deja vacío queda **sin dato**. Sin el espesor, o sin un calibre con su peso, no hay peso, y sin los tornillos de cada apoyo no se cuentan. El programa no los inventa.

Una bodega hecha con un formulario también puede recibir sus láminas y remates ahí mismo: vea [Láminas junto con la bodega](topic:forms#sheets-with-the-building).

## Dibujar una por puntos

Elija {{ui:Por puntos}} cuando no hay acero en que hacer clic. Los tres primeros puntos fijan el plano y los siguientes recorren el borde. Retroceso quita el último punto. Una superficie así no sigue a nada: se queda donde la dibujó.

## Cómo se colocan

- Las crestas suben con la pendiente, y suben por el muro. La primera lámina empieza en el lado que usted elige y la última se corta a lo largo. También puede pedir que lleve más traslape.
- Si el agua es más larga que la lámina más larga, los traslapes de extremo van en las líneas de tornillos de los largueros. Si ningún larguero permite acortar una lámina, se avisa como problema.
- Todas las láminas van con la misma cara hacia arriba. El traslape lateral es entre láminas vecinas, y el traslape de extremo va a lo largo de la pendiente.
- Las puertas de la nave quedan libres. La lámina junto a una puerta lleva un recorte y dice que se corta en obra.
- Los largos se redondean hacia arriba, al milímetro. En {{ui:Largos redondeados a}} puede pedir otro paso.

## Cambiarlas

Haga clic en una lámina para seleccionar su superficie. {{ui:Propiedades}} muestra el largo y el ancho de esa lámina, y los datos de toda la superficie.

- Arrastre el cuadro del borde para mover la línea donde empiezan las láminas. Arrastre un cuadro de un traslape de extremo para llevarlo a otro larguero; {{ui:Traslapes de extremo como se calculan}} los regresa.
- {{ui:Agregar una abertura}} pide dos esquinas. {{ui:Dividir}} hace dos superficies con las mismas láminas, para que cada una tenga sus propios datos.
- {{ui:Soltar del edificio}} deja las láminas donde están. Desde entonces ya no siguen al acero.
- Otra forma no conserva el peso por metro que escribió para la anterior, ni su traslape y tornillos propuestos.
- Seleccione varias superficies para cambiarlas juntas.

Cuando cambia el formulario de la nave, las láminas se acomodan de nuevo. Si elimina la nave, el programa pregunta si sus láminas también se van.

## Láminas traslúcidas

Una lámina traslúcida deja pasar la luz. Tiene las crestas de las láminas de al lado y ocupa el lugar de un tramo de lámina de acero, de un larguero a otro. No es un hueco.

Seleccione un techo o un muro y abra {{ui:Láminas traslúcidas}} en su panel.

1. Diga cada cuántas láminas va una, en qué lámina va la primera y en qué claros. Un claro es el espacio entre dos largueros, contado desde abajo.
2. Presione {{ui:Ponerlas}}. Solo van en láminas de ancho completo, y no donde hay un hueco. Si el techo o un hueco termina apenas pasado el larguero, sin lugar para un traslape, la lámina traslúcida sigue hasta ese borde.
3. Escriba su material, espesor, peso por metro y color. El programa no conoce el peso: hasta que lo escriba, las listas dicen que no está en el total.

Los números con que empieza son solo un punto de partida. **Cuánta luz hace falta lo decide usted, y no se revisa la resistencia.**

- {{ui:Dibujar una}} pide dos esquinas y pone una lámina traslúcida en las láminas y los apoyos que quedan entre ellas. Cada una está en la lista de abajo, con su lugar y su medida. {{ui:Quitar todas}} pone de nuevo láminas de acero.
- Tienen su propia marca, SK1, SK2…, y sus propios renglones en las listas. En el plano van rayadas, y en 3D se ve a través de ellas.
- Las láminas engargoladas no llevan traslape de extremo, así que no admiten láminas traslúcidas.
- **No pise las láminas traslúcidas.** El panel, las listas y los planos lo dicen. Pregunte al proveedor qué tornillos necesitan.

Un proyecto con láminas traslúcidas necesita esta versión.

## Formas de lámina

La lista tiene R-101, R-72, PBR y la ondulada de 7/8 in. Los fabricantes no coinciden en el ancho útil de la última, así que usted lo escribe. {{ui:Nuevo perfil de lámina…}}, al final de la lista, hace cualquier otra: vea [Hacer un perfil de lámina propio](#make-a-sheet-profile-of-your-own).

Las crestas de algunas formas se dibujan solo como idea, porque su documento no da todas las medidas. El panel lo dice cuando es así. El ancho útil y los largos no dependen de eso.

### Lámina engargolada

Las láminas engargoladas se unen con un doblez vertical, cerrado a 90 o 180 grados o a presión, y se sujetan con clips, fijos o deslizantes. Ningún tornillo atraviesa una lámina con clips. Las listas y el plano cuentan los clips y sus tornillos. Si no se dieron los clips de una forma, no se cuentan, y una nota lo dice.

Algunas no llevan clips. Entonces no se cuentan clips ni tornillos, y las listas y el plano dicen que la fijación es la del proveedor y no se cuenta.

Cada lámina es de una pieza, del alero a la cumbrera. Si resulta más larga que la lámina más larga, {{ui:Problemas}} lo dice: divida la superficie o pida láminas más largas. El detalle del engargolado, con su clip si lo lleva, es un esquema.

### Apoyos muy separados

Cuando una forma dice la separación máxima de apoyos que recomienda su proveedor, para la forma o para cada calibre, {{ui:Problemas}} avisa si los largueros de una superficie están más separados. Solo se compara ese dato. No se revisa la resistencia.

## Hacer un perfil de lámina propio

{{ui:Nuevo perfil de lámina}} es una sola pantalla. Está en la lista de formas y también en {{ui:Asistentes}} › {{ui:Más}}; en el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}, y en los menús de dibujo puede escribir `PERFILLAMINA`. El dibujo junto a las casillas se rehace con cada cambio y nunca se deforma. Una medida que aún no ha escrito se dibuja con líneas punteadas, como ejemplo.

:::warning
No se revisa la resistencia ni se da el claro permitido. Tómelos de las tablas de carga del proveedor.
:::

Llene lo que está siempre a la vista. Deje plegado lo demás si el proveedor no lo dice.

1. Elija el tipo: con crestas, ondulada, engargolada o para losa.
2. Escriba el nombre, el {{ui:Ancho útil}} y cuántas crestas u ondas caben en él. Cuéntelas en el dibujo del proveedor: siempre es un número entero. El programa calcula su separación.
3. Escriba la altura y elija el {{ui:Traslape lateral}}: una o dos crestas u ondas, o {{ui:Por ancho total}}. Con el ancho total, el traslape lateral es el ancho total menos el ancho útil. La engargolada pide en su lugar cómo se cierra: 90°, 180° o {{ui:A presión}}.
4. Escriba el calibre con su espesor real, o con el peso de un metro de lámina, y la fuente. Basta uno de los dos. Con solo el peso, el programa dice que el espesor queda sin dato. {{ui:Otro calibre}} agrega más. La fuente es obligatoria; el calibre, no.
5. Cuando diga {{ui:Listo para guardar.}}, oprima {{ui:Guardar el perfil}}.

Una parte plegada muestra en un renglón lo que tiene. Se abre sola cuando algo en ella se debe corregir.

- {{ui:Empezar con una copia o un archivo}}: una forma del programa, del proyecto o de su lista, o un archivo de perfiles.
- {{ui:Medidas exactas de la cresta}}: la separación impresa, los anchos de la cresta arriba y en la base, la lámina lisa y los pesos. Escriba también lo que publica el proveedor, y se le avisa cuando la forma dibujada no coincide. {{ui:Escribirla tramo por tramo}} hace una forma libre, cada tramo con su largo y su ángulo. {{ui:Leer el contorno de un DXF…}} toma la forma de un dibujo: indique sus unidades si el archivo no las dice, y elija la línea que es la lámina. De una lámina dibujada con su espesor se toma la línea media. Una forma que se cruza, o que regresa demasiado, se rechaza y se dice por qué.
- {{ui:Traslape de extremo y pendiente}}: un traslape de extremo, o varios según la pendiente, y la pendiente mínima. La pendiente mínima queda vacía hasta que usted la escribe.
- {{ui:Tornillos}}: cuántos en cada apoyo y a qué separación en el traslape lateral. La engargolada tiene {{ui:Clips}} en su lugar, donde usted elige {{ui:Con clips}} o {{ui:Sin clips}}.
- {{ui:Límites del proveedor}}: la separación máxima de apoyos y la lámina más larga.
- {{ui:Uso y dónde guardarlo}}: techo, muro o losa, y el proyecto o su lista.

En un proyecto en pies y pulgadas, un número sin unidad está en pulgadas.

### Una separación impresa que no coincide

Algunos proveedores imprimen una separación que no da su ancho útil. Por ejemplo, siete crestas a 140 mm dan 980 mm, y el ancho útil impreso es de 1000 mm. Escríbala en {{ui:Separación impresa}}, dentro de {{ui:Medidas exactas de la cresta}}. Si difieren en más de 1 mm, usted ve los dos anchos y la diferencia, y elige {{ui:Cuál manda}}.

Manda el ancho útil hasta que usted elige la separación. Las láminas, su cantidad, el peso y el plano usan lo que manda. El otro dato se guarda con la forma. Si difieren en más de 5 %, puede ser un error del catálogo: pregunte al proveedor. De todos modos puede guardarla.

Lo que dice la forma es el valor inicial de una superficie. Un valor que usted escribe en la superficie manda. Cuando la forma tiene calibres, la superficie tiene una lista para elegir uno, y el espesor, o el peso, viene con él.

Guarde el perfil en el proyecto, en su lista de esta computadora, o en los dos. {{ui:Guardar como archivo…}} hace un archivo para enviarlo a otra persona, que lo abre con {{ui:Abrir un archivo de perfiles…}}.

### Un perfil anterior que termina en media onda

Las láminas nunca se voltean, así que en el ancho útil debe caber un número entero de ondas. Un perfil guardado antes con 10.5 ondas, por ejemplo, se abre igual y no cambia solo. {{ui:Problemas}} nombra las superficies que lo usan, y el asistente no lo guarda hasta que se corrige. Le ofrece 10 u 11 ondas: oprima la que tiene el ancho útil o la separación de su lámina.

### Cambiar, copiar o eliminar uno

{{ui:Mis perfiles…}} tiene los perfiles del proyecto y los de esta computadora. Un proyecto con tabla de calibres, traslapes según la pendiente, una forma libre, lámina engargolada, separación impresa, un calibre con solo su peso o separación máxima de apoyos necesita esta versión del programa.

- Antes de cambiar un perfil en uso, una tabla muestra cada superficie que cambia: cuántas láminas, la más larga y el peso, antes y después. También se listan los problemas nuevos, aunque ninguna lámina cambie. Se nombran los planos que ya se emitieron. Puede cancelar, cambiarlo, o guardarlo como perfil nuevo. Es un solo paso de deshacer.
- Un perfil en uso no se elimina hasta que usted elige con qué forma se harán sus superficies.

## Remates en los bordes

Un remate es una pieza doblada de lámina que cierra un borde: la cumbrera, el alero, los lados del techo, la unión de techo y muro, las esquinas, la base y la parte alta de un muro, y el dintel, las jambas y el antepecho de puertas y ventanas.

1. Ponga primero las láminas y luego haga clic en un techo o en un muro. En {{ui:Propiedades}}, abra **Bordes y remates**.
2. Oprima {{ui:Proponer remates de todo el edificio}}. Cada borde que no tiene remate recibe uno, en un solo paso de deshacer. Lo que usted ya eligió se queda.
3. Haga clic en un borde de la lista para ver su sección. Cambie los largos de sus tramos por los de su proveedor, elija otro remate, o {{ui:Ninguno}}.

En un edificio hecho con un asistente, las láminas terminan antes de las esquinas, así que algunos remates no las alcanzan. El programa dice cuántos. Oprima {{ui:Alargar las láminas hasta los remates}} y las láminas reciben el vuelo que les falta, en un solo paso de deshacer. Sus largos cambian.

Una nave común no necesita más. Lo demás está plegado en {{ui:Más: dobladillos, piezas, tornillos}}: dobladillos, otro espesor o color, el largo de la pieza, el traslape, los tornillos y el sello de espuma.

- **Las medidas son una propuesta.** También lo son el traslape de 50 mm y las piezas de 3.05 m. Los proveedores no coinciden: use las del suyo.
- Los ángulos son los del edificio y cambian con él. Usted solo escribe largos. Un tramo se mide por el centro del espesor, de esquina a esquina. El ancho desarrollado es la suma de los tramos y los dobladillos, sin descontar nada por los dobleces.
- Un borde que comparten dos superficies, como la cumbrera, lleva un solo remate. Se cuenta una vez, en una de ellas, y la otra dice en cuál.
- La cumbrera puede ser lisa o llevar las crestas de la lámina. La que lleva crestas se cuenta como una pieza por lámina, y sus medidas y su peso los dice el proveedor.
- {{ui:Nuevo remate...}} o {{ui:Hacer el mío a partir de este}} hace un remate propio, tramo por tramo. Se guarda en el proyecto. Un tramo doblado sobre sí mismo no es un tramo: escríbalo como dobladillo, en {{ui:Más: dobladillos, piezas, tornillos}}, cuando el remate esté en su borde. Marque {{ui:La cara pintada es la otra}} si la pintura va del lado de abajo, como en un arranque en J.
- Cada tipo de borde lleva un solo remate en una superficie: todas las puertas de un muro tienen las mismas jambas. Para dos aleros distintos, divida la superficie.
- {{ui:Problemas}} avisa cuando un remate no alcanza las láminas, cuando su borde ya no existe, o cuando dos superficies tienen el remate de un mismo borde.

Pregunte a su proveedor qué tan cerca de la cumbrera debe ir el último larguero, y a qué separación van los tornillos de cada remate. Solo los lados del techo empiezan con una separación, 305 mm. Mientras no escriba la de los demás, sus tornillos no se cuentan. Las esquinas donde se encuentran dos remates se cortan en obra y no se dibujan. No se revisa la resistencia.

Una limahoya a nivel no recibe remate propio: necesita un canalón, vea abajo. Una limahoya con pendiente puede llevar un {{ui:Remate de limahoya}} bajo las láminas de las dos aguas.

Un proyecto con remates necesita esta versión del programa.

## Canalones y bajadas pluviales

Un canalón va en un alero, en una limahoya o en el lado alto de un techo de una sola agua. Sus bajadas son parte de él.

1. Ponga primero las láminas del techo.
2. Inicie {{ui:Canalones y bajadas pluviales}} en {{ui:Asistentes}} › {{ui:Más}}, o escriba `CANALON` en los menús {{ui:Dibujo clásico}}. Lleve el puntero a un alero. Se ilumina.
3. Haga clic. El alero recibe un canalón de cajón con sus bajadas, en un solo paso de deshacer, y el canalón se abre en {{ui:Propiedades}}.

Con un techo seleccionado, el mismo comando abre **Canalones y bajadas pluviales** en su panel. {{ui:Proponer canalones para el edificio}} da uno a cada alero y a cada limahoya a nivel que no lo tiene. El [formulario de una bodega](topic:forms#sheets-with-the-building) también puede hacerlos.

- **El canalón.** Elija {{ui:Cajón}}, {{ui:Media caña}} o {{ui:Forma K}}, y escriba las medidas de su proveedor. Hasta entonces todas son propuestas. {{ui:Lámina, piezas, soportes y pendiente}} tiene el espesor, el acabado, el color, el largo de pieza, el traslape, los soportes, las juntas de dilatación y la pendiente. El panel da el ancho desarrollado, las piezas y el peso. {{ui:Sin canalón}} también es una decisión: ese borde no se vuelve a proponer.
- **Las bajadas** van en las columnas, y no frente a una puerta o ventana. Pueden ser rectangulares o redondas. Cada una tiene sus abrazaderas y su codo de salida, y codos donde debe regresar hacia un muro o una columna. Termina 150 mm arriba de la base del muro. Escriba otra altura para que termine en un nivel. Si el edificio cambia, se vuelven a colocar.
- **Mover una bajada.** Haga clic en ella y oprima la flecha izquierda o derecha: cada vez se mueve 100 mm. También puede arrastrar su punto, o escribir su distancia desde el extremo izquierdo del canalón. Desde entonces todas las bajadas de ese borde se quedan donde usted las puso. {{ui:Colocarlas de nuevo}} las devuelve al programa.
- **Una limahoya** solo lleva canalón de cajón. Oprima {{ui:Terminar las láminas sobre el canalón}} y las láminas de las dos aguas terminan 50 mm adentro de sus lados. Quite el canalón y vuelven a pasar de la limahoya.
- **Dónde cuelga.** Su respaldo va junto al muro. Cuando el vuelo de las láminas es largo, cuelga más afuera, para que terminen sobre su centro, y sus bajadas vuelven al muro con codos. Cuando el vuelo es muy corto, las láminas terminan antes del canalón: {{ui:Problemas}} dice qué vuelo basta.
- **Los remates se quedan.** El goterón termina dentro del canalón. Los remates de los muros no cambian: córtelos en obra donde pasa el canalón. {{ui:Problemas}} avisa cuando el agua no cae en el canalón, cuando un canalón o una bajada choca con el acero, cuando una bajada tiene más fondo que su canalón, y cuando una atraviesa un techo más bajo. Si hay un techo más bajo frente al muro, mueva la bajada o dele una altura que termine arriba de esas láminas.
- **Juntas de dilatación y pendiente.** El canalón tiene extremos cerrados a los dos lados de una junta de dilatación, así que cada tramo lleva sus propias bajadas. Un canalón que baja hacia un solo lado necesita una en su extremo bajo.

### ¿Es suficiente?

:::warning
Ayuda para dimensionar. Un ingeniero debe revisarla. No tiene margen de seguridad.
:::

Abra {{ui:¿Es suficiente?}} en el panel de un canalón. Escriba la lluvia de su lugar para una tormenta de 5 minutos y de dónde obtuvo el valor. El programa no la conoce ni propone ninguna. Cada paso se muestra con su fórmula, en unidades métricas y de EE. UU.:

1. El techo que atiende la bajada más cargada, visto desde arriba, por un factor según la pendiente. Se suma el agua que baja por una limahoya con pendiente. Donde los canalones de dos aleros se juntan bajo esa limahoya, se cuenta completa en cada uno.
2. El agua: lluvia por área. Se toma que escurre toda.
3. La abertura que necesita la bajada: 1 in² por cada 1200 ft² con 1 in de lluvia por hora, y nunca menos de 7 in². La boca se cuenta ¼ in menor en cada lado.
4. El ancho que necesita el canalón, con las fórmulas que publicó en 1934 el National Bureau of Standards de EE. UU., para un canalón a nivel. Una forma K cuenta como un cajón con la misma área y profundidad, así que el ancho que este paso le da es menor que el que usted escribió.

El programa no encuentra el agua de otro techo ni de un muro más alto que escurre sobre este techo. Escriba esa área en {{ui:Más área, m²}}.

Las letras junto a un paso son sus fuentes: NBS, el documento de esa oficina (dominio público); BER, GS, EXC, SMC, TOH y FHB, guías públicas de canalones. Si es insuficiente, {{ui:Poner más bajadas}} busca cuántas bastan en las columnas. También puede agregar algunas a mano entre las columnas. No hay resultado para un canalón de limahoya, porque ahí el agua que se desborda entra al edificio; para un canalón sobre el que no terminan las láminas, o con un tramo que ninguna bajada desagua; para un techo más inclinado que 12 en 12; ni con un valor de lluvia de una hora, que es demasiado bajo para estas fórmulas.

{{ui:Mostrar este resultado en el dibujo}} pone el resultado en el plano de colocación, siempre con la frase de arriba.

### Lo que conviene saber de los canalones

- No se revisa de qué se sujetan los soportes. En muchas de estas bodegas no hay acero en el borde donde fijarlos.
- Cada tipo de borde de una superficie lleva un solo canalón. Para dos aleros distintos, divida la superficie.
- Cuando dos personas cambian el mismo canalón en un proyecto en vivo, el último cambio vale para todo ese canalón.
- El ancho desarrollado de la forma K es indicativo.
- Un proyecto con canalones necesita esta versión del programa. {{ui:Problemas}} y la copia para versiones anteriores dicen qué dejan fuera.

## Marcas y listas

Las láminas iguales tienen una sola marca: RS1, RS2… en techos, WS1, WS2… en muros y SK1, SK2… en láminas traslúcidas. Un clic en una lámina muestra su marca. La marca que está en un plano emitido se conserva.

La pestaña {{ui:Láminas}}, abajo, tiene las láminas por pedir con su marca, largo, ancho, piezas, área, peso y cortes, y debajo los tornillos con los de repuesto. {{ui:Por superficie}} y {{ui:Por fase}} dividen la lista. Se puede guardar como CSV. {{ui:Excel, todas las listas}} trae las mismas tablas, y [sus propios reportes](topic:own-reports) también pueden listar las láminas.

Cuando hay remates, la pestaña tiene dos tablas más. {{ui:Remates por pedir}} tiene la marca, TR1, TR2…, qué remate es y en qué bordes va, su ancho desarrollado, espesor, metros, piezas y peso. {{ui:Metros por ancho desarrollado}} suma la tira de cada ancho, para quien la corta del rollo. Cada borde se cuenta aparte: lo que sobra de una pieza no se usa en otro. Los remates tienen su propio total, aparte de las láminas y del acero. Sus propios reportes todavía no los listan.

Lo que no se dio no se cuenta, y una nota debajo de la lista dice en qué superficie falta. Las láminas que no se pudieron colocar bien están en {{ui:Problemas}}, y también dos superficies en el mismo lugar, cuyas láminas se pedirían dos veces.

## El plano de colocación

{{ui:Planos}} tiene un plano de cada superficie, con número SH-01, SH-02… La muestra de frente, para que los largos en una pendiente sean reales: los apoyos, el lado donde va la primera lámina, las marcas, los traslapes, los huecos y sus cotas. Las láminas iguales que van juntas se escriben una vez, como `12 x RS1`.

El mismo plano trae la tabla de sus láminas, la regla de los tornillos y los detalles que tiene esa superficie: traslape lateral, traslape de extremo, alero, cumbrera, orillas, y parte alta y lado de un hueco. Los detalles que no caben pasan a un segundo plano, SH-01.2. Cuando los fabricantes no publican las medidas de la cresta, el detalle dice que su forma es indicativa.

Una línea gruesa con una marca, como TR1, es un borde con remate. Cada marca tiene su sección, con el largo de sus tramos, los ángulos entre ellos, el ancho desarrollado, la cara pintada como línea punteada, y los bordes y las piezas de esa superficie. Los detalles de cumbrera, alero, orillas y huecos muestran el remate que va ahí. Un remate que se cuenta en otra superficie también se dibuja, con el número del otro plano.

Si mueve el inicio de las láminas en una superficie cuyo plano ya se emitió, el programa pregunta antes, porque las láminas se numeran de nuevo.

## Conviene saber

- Las láminas llevan su propio peso. No se suma al peso del acero, y no van en los archivos para máquinas ni para otros programas.
- El [archivo IFC](topic:ifc-export#sheets-and-steel-deck) lleva las láminas, remates, canalones y bajadas, pero no los tornillos. Un archivo que regresa trae sus superficies por puntos. La losacero tiene su propia página: [Losacero bajo una losa o lámina en un techo](topic:deck).
- De cerca, las láminas muestran sus crestas. De lejos se dibujan lisas, para que un techo grande siga girando con soltura.
