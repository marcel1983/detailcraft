---
title: Cubrir una cubierta o una fachada con chapas
summary: Pulse un faldón de la cubierta o una fachada de la nave y las chapas grecadas se colocan sobre sus correas, cortadas en puertas y bordes, solapadas sobre los apoyos y contadas. Siguen al edificio cuando cambia.
keywords: canalón, canalones, CANALON, bajante, bajantes, BAJANTE, limahoya, lluvia, placa translúcida, translúcida, lucernario, luz natural, ventana, remates, REMATES, cumbrera, CUMBRERA, goterón, botaguas, esquinero, albardilla, remate lateral, ancho desarrollado, chapas, perfil de chapa, PERFILLAMINA, proveedor, espesor nominal, ancho de bobina, contorno DXF, chapa grecada, cubierta, fachada, cerramiento, r-101, r-72, pbr, ondulada, lista de chapas, plano de colocación, solape lateral, solape de extremo, steel deck, steeldeck, junta alzada, clips, separación de correas, vuelo, alero, tornillos, cortada a lo largo, longitud de corte, correa, SHEETING, LAMINAS
from: 5cac756e
---

{{ui:Chapas de cubierta y fachada}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Clásico de delineación}} puede escribir `SHEETING`.

:::warning
Las chapas y los tornillos solo se cuentan. El programa no comprueba que resistan el viento, ni que las correas las soporten.
:::

## Cubrir una cara

1. Inicie la orden y mueva el puntero sobre la nave. Se iluminan los faldones, las fachadas laterales y los testeros que tienen correas.
2. Pulse una o más caras. Las chapas se muestran antes de crearlas, y el panel dice cuántas son, la más larga y el peso. Si la pulsa otra vez, la cara se quita.
3. Elija el perfil, el espesor, el lado donde va la primera chapa y la chapa más larga que acepta. {{ui:Solape y fijación}} tiene el solape de extremo, el vuelo en el alero y los tornillos.
4. Pulse {{ui:Colocar las chapas}} o Intro. Todas las caras se crean en un solo paso de deshacer.

Los faldones y las fachadas salen de [un pórtico o de correas hechos con un formulario](topic:forms), con una o varias luces, marquesinas, limahoyas, testeros, puertas y ventanas. También sirven las correas y vigas que usted colocó a mano, si dos o más van una junto a otra en un mismo plano.

Un valor que deja vacío queda **sin dato**. Sin el espesor, o sin un espesor nominal con su peso, no hay peso, y sin los tornillos de cada apoyo no se cuentan. El programa no los inventa.

Una nave creada con un formulario también puede recibir sus chapas y remates ahí mismo: véase [Chapas junto con la nave](topic:forms#sheets-with-the-building).

## Dibujar una por puntos

Elija {{ui:Por puntos}} cuando no hay acero que pulsar. Los tres primeros puntos fijan el plano y los siguientes recorren el borde. Retroceso quita el último punto. Una superficie así no sigue a nada: se queda donde la dibujó.

## Cómo se colocan

- Las grecas suben con la pendiente, y suben por la fachada. La primera chapa empieza en el lado que usted elige y la última se corta a lo largo. También puede pedir que lleve más solape.
- Si el faldón es más largo que la chapa más larga, los solapes de extremo van en las líneas de tornillos de las correas. Si ninguna correa permite acortar una chapa, se avisa como problema.
- Todas las chapas van con la misma cara hacia arriba. El solape lateral es entre chapas vecinas, y el solape de extremo va a lo largo de la pendiente.
- Las puertas de la nave quedan libres. La chapa junto a una puerta lleva un recorte y dice que se corta en obra.
- Los largos se redondean hacia arriba, al milímetro. En {{ui:Largos redondeados a}} puede pedir otro paso.

## Cambiarlas

Pulse una chapa para seleccionar su superficie. {{ui:Propiedades}} muestra el largo y el ancho de esa chapa, y los datos de toda la superficie.

- Arrastre el cuadro del borde para mover la línea donde empiezan las chapas. Arrastre un cuadro de un solape de extremo para llevarlo a otra correa; {{ui:Solapes de extremo como se calculan}} los devuelve a su sitio.
- {{ui:Añadir un hueco}} pide dos esquinas. {{ui:Dividir}} crea dos superficies con las mismas chapas, para que cada una tenga sus propios datos.
- {{ui:Soltar del edificio}} deja las chapas donde están. Desde entonces ya no siguen al acero.
- Otro perfil no conserva el peso por metro que escribió para el anterior, ni su solape y tornillos propuestos.
- Seleccione varias superficies para cambiarlas juntas.

Cuando cambia el formulario de la nave, las chapas se colocan de nuevo. Si elimina la nave, el programa pregunta si sus chapas también se van.

## Placas translúcidas

Una placa translúcida deja pasar la luz. Tiene las grecas de las chapas de al lado y ocupa el lugar de un tramo de chapa de acero, de una correa a otra. No es un hueco.

Seleccione una cubierta o una fachada y abra {{ui:Placas translúcidas}} en su panel.

1. Diga cada cuántas chapas va una, en qué chapa va la primera y en qué vanos. Un vano es el espacio entre dos correas, contado desde abajo.
2. Pulse {{ui:Ponerlas}}. Solo van en chapas de ancho completo, y no donde hay un hueco. Si la cubierta o un hueco termina apenas pasada la correa, sin sitio para un solape, la placa translúcida sigue hasta ese borde.
3. Escriba su material, espesor, peso por metro y color. El programa no conoce el peso: hasta que lo escriba, las listas dicen que no está en el total.

Los números con que empieza son solo un punto de partida. **Cuánta luz hace falta lo decide usted, y no se comprueba la resistencia.**

- {{ui:Dibujar una}} pide dos esquinas y pone una placa translúcida en las chapas y los apoyos que quedan entre ellas. Cada una está en la lista de abajo, con su lugar y su medida. {{ui:Quitar todas}} vuelve a poner chapas de acero.
- Tienen su propia marca, SK1, SK2…, y sus propias filas en las listas. En el plano van rayadas, y en 3D se ve a través de ellas.
- Las chapas de junta alzada no llevan solape de extremo, así que no admiten placas translúcidas.
- **No pise las placas translúcidas.** El panel, las listas y los planos lo dicen. Pregunte al proveedor qué tornillos necesitan.

Un proyecto con placas translúcidas necesita esta versión.

## Perfiles de chapa

La lista tiene R-101, R-72, PBR y la ondulada de 7/8 in. Los fabricantes no coinciden en el ancho útil de la última, así que usted lo escribe. {{ui:Nuevo perfil de chapa…}}, al final de la lista, hace cualquier otra: véase [Hacer un perfil de chapa propio](#make-a-sheet-profile-of-your-own).

Las grecas de algunos perfiles se dibujan solo como idea, porque su documento no da todas las medidas. El panel lo dice cuando es así. El ancho útil y los largos no dependen de eso.

### Chapa de junta alzada

Las chapas de junta alzada se unen con un pliegue vertical, cerrado a 90 o 180 grados o a presión, y se sujetan con clips, fijos o deslizantes. Ningún tornillo atraviesa una chapa con clips. Las listas y el plano cuentan los clips y sus tornillos. Si no se indicaron los clips de un perfil, no se cuentan, y una nota lo dice.

Algunas no llevan clips. Entonces no se cuentan clips ni tornillos, y las listas y el plano dicen que la fijación es la del proveedor y no se cuenta.

Cada chapa es de una pieza, del alero a la cumbrera. Si resulta más larga que la chapa más larga, {{ui:Problemas}} lo dice: divida la superficie o pida chapas más largas. El detalle de la junta, con su clip si lo lleva, es un esquema.

### Apoyos demasiado separados

Cuando un perfil dice la separación máxima de apoyos que recomienda su proveedor, para el perfil o para cada espesor, {{ui:Problemas}} avisa si las correas de una superficie están más separadas. Solo se compara ese dato. No se comprueba la resistencia.

## Hacer un perfil de chapa propio

{{ui:Nuevo perfil de chapa}} es una sola pantalla. Está en la lista de perfiles y también en {{ui:Asistentes}} › {{ui:Más}}; en el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}, y en los menús de delineación puede escribir `PERFILLAMINA`. El dibujo junto a las casillas se rehace con cada cambio y nunca se deforma. Una medida que aún no ha escrito se dibuja con líneas discontinuas, como ejemplo.

:::warning
No se comprueba la resistencia ni se da la luz admisible. Tómelas de las tablas de carga del proveedor.
:::

Rellene lo que está siempre a la vista. Deje plegado lo demás si el proveedor no lo dice.

1. Elija el tipo: grecada, ondulada, de junta alzada o colaborante.
2. Escriba el nombre, el {{ui:Ancho útil}} y cuántas grecas u ondas caben en él. Cuéntelas en el dibujo del proveedor: siempre es un número entero. El programa calcula su separación.
3. Escriba la altura y elija el {{ui:Solape lateral}}: una o dos grecas u ondas, o {{ui:Por ancho total}}. Con el ancho total, el solape lateral es el ancho total menos el ancho útil. La de junta alzada pide en su lugar cómo se cierra: 90°, 180° o {{ui:A presión}}.
4. Escriba el espesor nominal con su medida real, o con el peso de un metro de chapa, y la fuente. Basta uno de los dos. Con solo el peso, el programa dice que el espesor queda sin dato. {{ui:Otro espesor}} añade más. La fuente es obligatoria; el espesor, no.
5. Cuando diga {{ui:Listo para guardar.}}, pulse {{ui:Guardar el perfil}}.

Una parte plegada muestra en una línea lo que tiene. Se abre sola cuando algo en ella se debe corregir.

- {{ui:Empezar con una copia o un archivo}}: un perfil del programa, del proyecto o de su lista, o un archivo de perfiles.
- {{ui:Medidas exactas de la greca}}: la separación impresa, los anchos de la greca arriba y en la base, la chapa lisa y los pesos. Escriba también lo que publica el proveedor, y se le avisa cuando el perfil dibujado no coincide. {{ui:Escribirla tramo a tramo}} hace un perfil libre, cada tramo con su longitud y su ángulo. {{ui:Leer el contorno de un DXF…}} toma la forma de un dibujo: indique sus unidades si el archivo no las dice, y elija la línea que es la chapa. De una chapa dibujada con su espesor se toma la línea media. Un perfil que se cruza, o que retrocede demasiado, se rechaza y se dice por qué.
- {{ui:Solape de extremo y pendiente}}: un solape de extremo, o varios según la pendiente, y la pendiente mínima. La pendiente mínima queda vacía hasta que usted la escribe.
- {{ui:Tornillos}}: cuántos en cada apoyo y a qué separación en el solape lateral. La de junta alzada tiene {{ui:Clips}} en su lugar, donde usted elige {{ui:Con clips}} o {{ui:Sin clips}}.
- {{ui:Límites del proveedor}}: la separación máxima de apoyos y la chapa más larga.
- {{ui:Uso y dónde guardarlo}}: cubierta, fachada o losa, y el proyecto o su lista.

En un proyecto en pies y pulgadas, un número sin unidad está en pulgadas.

### Una separación impresa que no coincide

Algunos proveedores imprimen una separación que no da su ancho útil. Por ejemplo, siete grecas a 140 mm dan 980 mm, y el ancho útil impreso es de 1000 mm. Escríbala en {{ui:Separación impresa}}, dentro de {{ui:Medidas exactas de la greca}}. Si difieren en más de 1 mm, usted ve los dos anchos y la diferencia, y elige {{ui:Cuál manda}}.

Manda el ancho útil hasta que usted elige la separación. Las chapas, su cantidad, el peso y el plano usan lo que manda. El otro dato se guarda con el perfil. Si difieren en más de 5 %, puede ser un error del catálogo: consulte al proveedor. De todos modos puede guardarlo.

Lo que dice el perfil es el valor inicial de una superficie. Un valor que usted escribe en la superficie manda. Cuando el perfil tiene espesores, la superficie tiene una lista para elegir uno, y la medida real, o el peso, viene con él.

Guarde el perfil en el proyecto, en su lista de este ordenador, o en los dos. {{ui:Guardar como archivo…}} hace un archivo para enviarlo a otra persona, que lo abre con {{ui:Abrir un archivo de perfiles…}}.

### Un perfil anterior que termina en media onda

Las chapas nunca se voltean, así que en el ancho útil debe caber un número entero de ondas. Un perfil guardado antes con 10.5 ondas, por ejemplo, se abre igual y no cambia solo. {{ui:Problemas}} nombra las superficies que lo usan, y el asistente no lo guarda hasta que se corrige. Le ofrece 10 u 11 ondas: pulse la que tiene el ancho útil o la separación de su chapa.

### Cambiar, copiar o eliminar uno

{{ui:Mis perfiles…}} tiene los perfiles del proyecto y los de este ordenador. Un proyecto con tabla de espesores, solapes según la pendiente, un perfil libre, chapa de junta alzada, separación impresa, un espesor nominal con solo su peso o separación máxima de apoyos necesita esta versión del programa.

- Antes de cambiar un perfil en uso, una tabla muestra cada superficie que cambia: cuántas chapas, la más larga y el peso, antes y después. También se listan los problemas nuevos, aunque ninguna chapa cambie. Se nombran los planos que ya se emitieron. Puede cancelar, cambiarlo, o guardarlo como perfil nuevo. Es un solo paso de deshacer.
- Un perfil en uso no se elimina hasta que usted elige con qué perfil se harán sus superficies.

## Remates en los bordes

Un remate es una pieza plegada de chapa que cierra un borde: la cumbrera, el alero, los lados de la cubierta, la unión de cubierta y fachada, las esquinas, la base y la parte alta de una fachada, y el dintel, las jambas y el alféizar de puertas y ventanas.

1. Ponga primero las chapas y luego pulse una cubierta o una fachada. En {{ui:Propiedades}}, abra **Bordes y remates**.
2. Pulse {{ui:Proponer remates de todo el edificio}}. Cada borde que no tiene remate recibe uno, en un solo paso de deshacer. Lo que usted ya eligió se queda.
3. Pulse un borde de la lista para ver su sección. Cambie las longitudes de sus tramos por las de su proveedor, elija otro remate, o {{ui:Ninguno}}.

En un edificio hecho con un asistente, las chapas terminan antes de las esquinas, así que algunos remates no las alcanzan. El programa dice cuántos. Pulse {{ui:Alargar las chapas hasta los remates}} y las chapas reciben el vuelo que les falta, en un solo paso de deshacer. Sus longitudes cambian.

Una nave corriente no necesita más. Lo demás está plegado en {{ui:Más: dobladillos, piezas, tornillos}}: dobladillos, otro espesor o color, la longitud de la pieza, el solape, los tornillos y la junta de espuma.

- **Las medidas son una propuesta.** También lo son el solape de 50 mm y las piezas de 3.05 m. Los proveedores no coinciden: use las del suyo.
- Los ángulos son los del edificio y cambian con él. Usted solo escribe longitudes. Un tramo se mide por el centro del espesor, de esquina a esquina. El ancho desarrollado es la suma de los tramos y los dobladillos, sin descontar nada por los pliegues.
- Un borde que comparten dos superficies, como la cumbrera, lleva un solo remate. Se cuenta una vez, en una de ellas, y la otra dice en cuál.
- La cumbrera puede ser lisa o llevar las grecas de la chapa. La que lleva grecas se cuenta como una pieza por chapa, y sus medidas y su peso los indica el proveedor.
- {{ui:Nuevo remate...}} o {{ui:Hacer el mío a partir de este}} hace un remate propio, tramo por tramo. Se guarda en el proyecto. Un tramo plegado sobre sí mismo no es un tramo: escríbalo como dobladillo, en {{ui:Más: dobladillos, piezas, tornillos}}, cuando el remate esté en su borde. Marque {{ui:La cara pintada es la otra}} si la pintura va en el lado de abajo, como en un arranque en J.
- Cada tipo de borde lleva un solo remate en una superficie: todas las puertas de una fachada tienen las mismas jambas. Para dos aleros distintos, divida la superficie.
- {{ui:Problemas}} avisa cuando un remate no alcanza las chapas, cuando su borde ya no existe, o cuando dos superficies tienen el remate de un mismo borde.

Pregunte a su proveedor a qué distancia de la cumbrera debe ir la última correa, y a qué separación van los tornillos de cada remate. Solo los lados de la cubierta empiezan con una separación, 305 mm. Mientras no escriba la de los demás, sus tornillos no se cuentan. Las esquinas donde se encuentran dos remates se cortan en obra y no se dibujan. No se comprueba la resistencia.

Una limahoya a nivel no recibe remate propio: necesita un canalón, véase más abajo. Una limahoya con pendiente puede llevar un {{ui:Remate de limahoya}} bajo las chapas de los dos faldones.

Un proyecto con remates necesita esta versión del programa.

## Canalones y bajantes

Un canalón va en un alero, en una limahoya o en el lado alto de una cubierta de un solo faldón. Sus bajantes forman parte de él.

1. Ponga primero las chapas de la cubierta.
2. Inicie {{ui:Canalones y bajantes}} en {{ui:Asistentes}} › {{ui:Más}}, o escriba `CANALON` en los menús {{ui:Dibujo clásico}}. Lleve el puntero a un alero. Se ilumina.
3. Púlselo. El alero recibe un canalón cuadrado con sus bajantes, en un solo paso de deshacer, y el canalón se abre en {{ui:Propiedades}}.

Con una cubierta seleccionada, el mismo comando abre **Canalones y bajantes** en su panel. {{ui:Proponer canalones para el edificio}} da uno a cada alero y a cada limahoya a nivel que no lo tiene. El [formulario de una nave](topic:forms#sheets-with-the-building) también puede crearlos.

- **El canalón.** Elija {{ui:Cuadrado}}, {{ui:Semicircular}} o {{ui:Forma K}}, y escriba las medidas de su proveedor. Hasta entonces todas son propuestas. {{ui:Chapa, piezas, soportes y pendiente}} tiene el espesor, el acabado, el color, la longitud de pieza, el solape, los soportes, las juntas de dilatación y la pendiente. El panel da el ancho desarrollado, las piezas y el peso. {{ui:Sin canalón}} también es una decisión: ese borde no se vuelve a proponer.
- **Las bajantes** van en los pilares, y no delante de una puerta o ventana. Pueden ser rectangulares o redondas. Cada una tiene sus abrazaderas y su pieza de salida, y codos donde tiene que volver hacia un muro o un pilar. Termina 150 mm por encima de la base de la fachada. Escriba otra altura para que termine en un nivel. Si el edificio cambia, se vuelven a colocar.
- **Mover una bajante.** Púlsela y use la flecha izquierda o derecha: cada vez se mueve 100 mm. También puede arrastrar su punto, o escribir su distancia desde el extremo izquierdo del canalón. Desde entonces todas las bajantes de ese borde se quedan donde usted las ha puesto. {{ui:Colocarlas de nuevo}} las devuelve al programa.
- **Una limahoya** solo lleva canalón cuadrado. Pulse {{ui:Terminar las chapas sobre el canalón}} y las chapas de los dos faldones terminan 50 mm por dentro de sus lados. Quite el canalón y vuelven a pasar de la limahoya.
- **Dónde cuelga.** Su parte trasera va junto al muro. Cuando el vuelo de las chapas es largo, cuelga más afuera, para que terminen sobre su centro, y sus bajantes vuelven al muro con codos. Cuando el vuelo es demasiado corto, las chapas terminan antes del canalón: {{ui:Problemas}} dice qué vuelo basta.
- **Los remates se quedan.** El goterón termina dentro del canalón. Los remates de las fachadas no cambian: córtelos en obra donde pasa el canalón. {{ui:Problemas}} avisa cuando el agua no cae en el canalón, cuando un canalón o una bajante choca con el acero, cuando una bajante tiene más fondo que su canalón, y cuando una atraviesa una cubierta más baja. Si hay una cubierta más baja delante del muro, mueva la bajante o dele una altura que termine por encima de esas chapas.
- **Juntas de dilatación y pendiente.** El canalón tiene extremos cerrados a los dos lados de una junta de dilatación, así que cada tramo lleva sus propias bajantes. Un canalón que baja hacia un solo lado necesita una en su extremo bajo.

### ¿Es suficiente?

:::warning
Ayuda para dimensionar. Un ingeniero tiene que revisarla. No tiene margen de seguridad.
:::

Abra {{ui:¿Es suficiente?}} en el panel de un canalón. Escriba la lluvia de su lugar para una tormenta de 5 minutos y de dónde ha obtenido el valor. El programa no la conoce ni propone ninguna. Cada paso se muestra con su fórmula, en unidades métricas y de EE. UU.:

1. La cubierta que atiende la bajante más cargada, vista desde arriba, por un factor según la pendiente. Se suma el agua que baja por una limahoya con pendiente. Donde los canalones de dos aleros se juntan bajo esa limahoya, se cuenta entera en cada uno.
2. El agua: lluvia por superficie. Se supone que escurre toda.
3. La abertura que necesita la bajante: 1 in² por cada 1200 ft² con 1 in de lluvia por hora, y nunca menos de 7 in². La boca se cuenta ¼ in menor en cada lado.
4. El ancho que necesita el canalón, con las fórmulas que publicó en 1934 el National Bureau of Standards de EE. UU., para un canalón a nivel. Una forma K cuenta como un canalón cuadrado con la misma sección y profundidad, así que el ancho que este paso le da es menor que el que usted ha escrito.

El programa no encuentra el agua de otra cubierta ni de un muro más alto que escurre sobre esta cubierta. Escriba esa superficie en {{ui:Más superficie, m²}}.

Las letras junto a un paso son sus fuentes: NBS, el documento de esa oficina (dominio público); BER, GS, EXC, SMC, TOH y FHB, guías públicas de canalones. Si es insuficiente, {{ui:Poner más bajantes}} busca cuántas bastan en los pilares. También puede añadir algunas a mano entre los pilares. No hay resultado para un canalón de limahoya, porque ahí el agua que se desborda entra en el edificio; para un canalón sobre el que no terminan las chapas, o con un tramo que ninguna bajante desagua; para una cubierta más inclinada que 12 en 12; ni con un valor de lluvia de una hora, que es demasiado bajo para estas fórmulas.

{{ui:Mostrar este resultado en el plano}} pone el resultado en el plano de colocación, siempre con la frase de arriba.

### Lo que conviene saber de los canalones

- No se comprueba a qué se fijan los soportes. En muchas de estas naves no hay acero en el borde donde fijarlos.
- Cada tipo de borde de una superficie lleva un solo canalón. Para dos aleros distintos, divida la superficie.
- Cuando dos personas cambian el mismo canalón en un proyecto en vivo, el último cambio vale para todo ese canalón.
- El ancho desarrollado de la forma K es orientativo.
- Un proyecto con canalones necesita esta versión del programa. {{ui:Problemas}} y la copia para versiones anteriores dicen qué dejan fuera.

## Marcas y listas

Las chapas iguales tienen una sola marca: RS1, RS2… en cubiertas, WS1, WS2… en fachadas y SK1, SK2… en placas translúcidas. Al pulsar una chapa se ve su marca. La marca que está en un plano emitido se conserva.

La pestaña {{ui:Chapas}}, abajo, tiene las chapas por pedir con su marca, longitud, ancho, piezas, superficie, peso y cortes, y debajo los tornillos con los de repuesto. {{ui:Por superficie}} y {{ui:Por fase}} dividen la lista. Se puede guardar como CSV. {{ui:Excel, todas las listas}} trae las mismas tablas, y [sus propios informes](topic:own-reports) también pueden listar las chapas.

Cuando hay remates, la pestaña tiene dos tablas más. {{ui:Remates por pedir}} tiene la marca, TR1, TR2…, qué remate es y en qué bordes va, su ancho desarrollado, espesor, metros, piezas y peso. {{ui:Metros por ancho desarrollado}} suma la tira de cada ancho, para quien la corta de la bobina. Cada borde se cuenta aparte: lo que sobra de una pieza no se usa en otro. Los remates tienen su propio total, aparte de las chapas y del acero. Sus propios informes todavía no los listan.

Lo que no se dio no se cuenta, y una nota debajo de la lista dice en qué superficie falta. Las chapas que no se pudieron colocar bien están en {{ui:Problemas}}, y también dos superficies en el mismo lugar, cuyas chapas se pedirían dos veces.

## El plano de colocación

{{ui:Planos}} tiene un plano de cada superficie, con número SH-01, SH-02… La muestra de frente, para que las longitudes en una pendiente sean reales: los apoyos, el lado donde va la primera chapa, las marcas, los solapes, los huecos y sus cotas. Las chapas iguales que van juntas se escriben una vez, como `12 x RS1`.

El mismo plano trae la tabla de sus chapas, la regla de los tornillos y los detalles que tiene esa superficie: solape lateral, solape de extremo, alero, cumbrera, bordes, y parte alta y lado de un hueco. Los detalles que no caben pasan a un segundo plano, SH-01.2. Cuando los fabricantes no publican las medidas de la greca, el detalle dice que su forma es indicativa.

Una línea gruesa con una marca, como TR1, es un borde con remate. Cada marca tiene su sección, con la longitud de sus tramos, los ángulos entre ellos, el ancho desarrollado, la cara pintada como línea discontinua, y los bordes y las piezas de esa superficie. Los detalles de cumbrera, alero, bordes y huecos muestran el remate que va ahí. Un remate que se cuenta en otra superficie también se dibuja, con el número del otro plano.

Si mueve el inicio de las chapas en una superficie cuyo plano ya se emitió, el programa pregunta antes, porque las chapas se numeran de nuevo.

## Conviene saber

- Las chapas llevan su propio peso. No se suma al peso del acero, y no van en los archivos para máquinas ni para otros programas.
- El [archivo IFC](topic:ifc-export#sheets-and-steel-deck) lleva las chapas, remates, canalones y bajantes, pero no los tornillos. Un archivo que vuelve trae sus superficies por puntos. La chapa colaborante tiene su propia página: [Chapa colaborante bajo una losa o chapa en una cubierta](topic:deck).
- De cerca, las chapas muestran sus grecas. De lejos se dibujan lisas, para que una cubierta grande siga girando con soltura.
