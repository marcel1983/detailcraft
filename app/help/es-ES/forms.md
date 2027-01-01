---
title: Crear una celosía, un pórtico o una escalera de caracol desde un formulario
summary: Rellene un formulario, vea la estructura que crea y póngala en el modelo en un solo paso como barras, uniones y soldaduras normales. Vuelva a abrir el formulario más tarde para cambiarla.
keywords: formulario, generador, celosía, cercha, pratt, howe, warren, abanico, arco, joist, pórtico, nave, almacén, cartela, esquina, cumbrera, correa, tirantilla, tornapuntas, puntal de alero, arriostramiento, puerta, ventana, antepecho, chapas, escalera de caracol, helicoidal, poste central, casquillo, plantilla de peldaño, contraflecha, punto de trabajo, sección variable
from: d1ba141e
---

{{ui:Desde un formulario}}, en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico), crea una parte completa de la estructura con pocos números: una celosía, una fila de pórticos con su cubierta, correas sobre pórticos que ya tiene o una escalera de caracol. También crea [placas curvadas, cónicas y torcidas](topic:rolled-and-twisted-plates) y [un tanque](topic:tanks). Una imagen muestra la estructura antes de crearla. Lo que crea es **estructura normal**: se numera, se dibuja, se lista y va a los archivos como la que usted coloca a mano.

**La resistencia no se comprueba si usted no lo pide.** Los perfiles, placas, tornillos y soldaduras del formulario son los suyos o los del ingeniero. Los valores con que abre son solo un punto de partida. Los formularios de [pórticos](topic:forms#portal-frames-only-model-or-check-the-strength) y de correas pueden comprobar la resistencia con las cargas que usted dé. El del tanque calcula el espesor de su cuerpo por el líquido, los tamaños mínimos de su fondo, placas anulares y ángulo superior, lo que piden un viento o un sismo que usted dé, y sus [anclajes](topic:tank-anchors), con su [memoria](topic:tanks#the-calculation-report).

## Crear una

1. Elija {{ui:Desde un formulario}} y uno de los botones, como {{ui:Nueva celosía}}, {{ui:Nuevos pórticos}} o {{ui:Nueva escalera de caracol}}.
2. Diga dónde va. Una celosía puede ir de un cruce de ejes a otro ({{ui:Desde el cruce}}, {{ui:Hasta el cruce}}). Los pórticos pueden ir sobre una rejilla que ya tenga, también girada ({{ui:Sobre una rejilla}}), o crear una ({{ui:Crear una rejilla en sus ejes}}): si nada usa la rejilla con la que empezó el modelo, los ejes nuevos ocupan su lugar.
3. Cambie los valores. Las listas de medidas se escriben como `1500 4x1800 1500`. También puede escribir pies y pulgadas.
4. Vea la imagen y las líneas de abajo. Una línea en rojo se debe corregir primero. Las demás dicen qué mirar. Cuando unas piezas chocarían con otras, una línea dice cuáles.
5. Elija {{ui:Crearla}}. {{ui:Deshacer}} la quita toda en un paso.

## Cambiarla después

Seleccione cualquiera de sus barras y elija {{ui:Abrir su formulario}} en Propiedades, o elija {{ui:Desde un formulario}} y búsquela en la lista. Cambie un valor y elija {{ui:Crearla de nuevo}}. Las piezas que siguen conservan sus números, y también las uniones y soldaduras que usted puso en ellas.

También puede cambiar su estructura a mano. El formulario lo nota: antes de crear de nuevo la estructura, lista lo que usted cambió y pregunta.

- {{ui:Conservar lo que cambié}} deja esas piezas como están y las saca del formulario. Lo demás se crea alrededor de ellas.
- {{ui:Crear esas de nuevo desde el formulario}} descarta sus cambios.

{{ui:Sacarla del formulario}}, en Propiedades, hace lo primero con una pieza en cualquier momento. {{ui:Dejar el acero, quitar el formulario}}, en la lista, lo hace con todas.

Cuando mueve, gira o copia **toda** la estructura de un formulario, el formulario va con ella. Si mueve solo una parte, o la refleja o la inclina, esa estructura sale del formulario y queda como estructura normal.

Las piezas que salieron del formulario ya no lo siguen. Antes de crear de nuevo la estructura, el formulario dice cuántas se quedarían atrás, y usted puede pedir que se creen de nuevo con lo demás.

Si cambia la rejilla de unos pórticos, los pórticos se quedan donde están. El formulario dice que la rejilla ha cambiado, y {{ui:Tomar la rejilla como está ahora}} los lleva a ella.

## Una nave completa, paso a paso

{{ui:Nave completa, paso a paso…}} pide una nave de pórticos en siete pasos, con una figura que sigue lo que usted escribe:

1. **Medidas**: luces, vanos, altura y pendiente de la cubierta.
2. **Pórticos**: perfiles, esquinas y placas base.
3. **Cubierta y laterales**: puntales y tirantes de cubierta, arriostramiento, correas, aleros y tirantillas.
4. **Testeros, puertas y ventanas**.
5. **Zapatas** bajo los pilares, como en [Zapatas bajo muchos pilares](topic:footings-and-rebar#footings-under-many-columns).
6. **Chapas de cubierta y fachadas**: chapas, remates y canalones de la nave, si los quiere. Al principio todo está sin marcar.
7. **Revisar y crear**: los avisos de todo, y si se comprueba la resistencia de pórticos y correas.

Puede pasar de un paso a otro como quiera. Todo se crea de una vez, y con un solo {{ui:Deshacer}} se quita. Para cambiarla, abra el formulario de sus pórticos y elija {{ui:Paso a paso}}: las zapatas siguen a sus pilares y conservan sus medidas. La rejilla que se creó con la nave no cambia con ella. **La resistencia de testeros y zapatas no se comprueba aquí.**

### Chapas junto con la nave

El paso {{ui:Chapas de cubierta y fachadas}} tiene una casilla para la cubierta, otra para las fachadas laterales y otra para los testeros. Elija el perfil, el espesor, el lado donde empiezan y la chapa más larga. {{ui:Remates en cumbrera, bordes y esquinas}} añade los remates propuestos. Una línea bajo las casillas dice cuántas chapas se crean así y cuánto pesan. Acero, zapatas, chapas, remates y canalones se deshacen en un solo paso. Sin ninguna casilla marcada solo se crea el acero.

{{ui:Canalones y bajantes}} da a cada alero un canalón y a cada limahoya a nivel uno cuadrado, con bajantes en los pilares. Necesita chapas en la cubierta. Elija la forma; las medidas son propuestas que usted cambia en el panel de la cubierta, véase [Canalones y bajantes](topic:sheeting#gutters-and-downspouts). Quite la marca y se van, pero uno con medidas escritas por usted se queda. Uno que usted ha quitado no vuelve.

- Al volver a abrir el formulario, las casillas muestran lo que hay, y {{ui:Abrir}} junto a una superficie lleva a su panel.
- **Los campos son para superficies nuevas.** Una que ya está sigue a la nave, con sus huecos, solapes y remates. Sin la marca de los remates no cambia nada más de ella. Con la marca, un borde sin remate recibe el suyo, también entre dos superficies que ya están; si la nave ya tenía remates, solo lo reciben los bordes nuevos, así que un remate que usted quitó no vuelve. Donde quedan chapas nuevas junto a una superficie que ya está, cambia también su remate de ese borde, y sus chapas se alargan hasta él.
- **Una superficie que usted cambió a mano se deja como está**: no se le añade, cambia ni quita ningún remate por las chapas nuevas, y sus chapas se quedan. El formulario dice cuáles son, y usted las termina en su propio panel. Cambiada a mano es la que tiene nombre, huecos, juntas, línea de inicio o medidas de remate propias, o un color, acabado, tornillos, espesor, largo máximo, forma o vuelo que las demás no tienen. Cuando dos superficies tienen el mismo color, acabado o tornillos, el formulario entiende que se eligió para la nave.
- Una casilla a medias quiere decir que solo una parte tiene chapas. Lo que usted quitó no vuelve hasta que la marque.
- Quite la marca para quitar las chapas. Si usted ha cambiado alguna a mano, el programa pregunta antes.

Las [correas sobre pórticos que ya tiene](#purlins-and-girts-on-frames-already-in-the-model) tienen los mismos campos, en la última parte de su formulario.

### A lo largo de la nave, aleros y pilares interiores

- **Pilares interiores** dice cuántos pilares hay a lo ancho. Las luces salen iguales; si las quiere distintas, escríbalas, por ejemplo 8000 12000.
- **Puntales de cubierta** dividen cada faldón en partes iguales: 3 para tercios, 4 para cuartos. Van de pórtico a pórtico, atornillados al alma de los dinteles. En cerchas van en los nudos más cercanos del cordón superior y, si lo pide, del inferior.
- **Tirantes de cubierta** van en los vanos que usted diga, en los paños que quedan entre los puntales. Puede elegir qué paños los llevan, contados desde el alero, y si son de angular o de redondo.
- **Fachadas laterales**: la rigidez a lo largo se da con cruces de arriostramiento o con **pórticos rígidos**, una viga soldada a los pilares en los dos extremos del vano. Flectan los pilares en su eje débil, así que su ingeniero debe dar los perfiles.
- **Aleros**: una ménsula en cada pilar exterior, en la línea de la cubierta y con sus correas. En los extremos de la nave, las correas pasan del último pórtico.

**La resistencia de puntales, tirantes, pórticos rígidos y aleros no se comprueba aquí.** Las tuercas y arandelas de los redondos no se dibujan ni salen en las listas.

### Cerchas sobre pilares

Si en {{ui:Barras}} elige cerchas sobre pilares, en cada luz va una cercha en lugar de los dinteles: las mismas de [el formulario de cerchas](topic:forms), con el cordón inferior a nivel y los dos cordones atornillados a los pilares. Usted da su canto en el extremo bajo; la pendiente de la cubierta da el resto.

- **Correas sobre los nudos** pone una correa en cada nudo, para que no flecten el cordón superior. La que está junto a la cumbrera queda fuera de su nudo, a la distancia que usted da, y ahí sí lo flecta. Sin esa opción van a la separación que usted da, y se avisa.
- El cordón superior es un tubo cuadrado o rectangular, un perfil en I o una T. El arriostramiento de cubierta necesita un tubo o un perfil en I.
- Los pilares hastiales pasan por fuera de la cercha y se atornillan a su cordón superior en agujeros rasgados verticales. Ahí las correas quedan más afuera que en un pórtico rígido: el formulario dice cuánto vuelo necesitan las correas de cubierta y laterales.

**La resistencia de las cerchas sobre pilares no se comprueba.** Nada sujeta aquí de lado los cordones inferiores entre pilares; su ingeniero debe decir con qué se sujetan.

### Vigas continuas con viguetas de celosía

Si en {{ui:Barras}} elige vigas continuas con viguetas de celosía, una viga pasa sobre cada pilar, apoyada en una chapa, y las viguetas cargan la cubierta en lugar de las correas. {{ui:Sentido de las vigas y las viguetas}} dice cómo van:

- **Vigas a lo ancho, viguetas a lo largo.** La viga de cada pórtico lleva la pendiente de la cubierta. El alero lateral es la misma viga, que sigue más allá de la fachada.
- **Vigas a lo largo, viguetas a lo ancho.** Las vigas van a nivel y las viguetas dan la pendiente, así que la cumbrera necesita una línea de pilares debajo. No se ponen testeros ni tirantes de cubierta, y nada de lo modelado resiste el viento a lo ancho.

{{ui:Las viguetas son}} compradas o fabricadas en el taller. Una vigueta **comprada** es una sola pieza en las listas, con su designación; sus angulares y redondos se dibujan para ver el espacio que ocupa, y no lleva plano de taller. Escriba su peso si el proveedor se lo dio. Una vigueta **fabricada en el taller** tiene cada angular, redondo y soldadura.

En cada pilar hay una vigueta atornillada, con una chapa estabilizadora para su cordón inferior, como pide OSHA 1926.757. La excepción es una cumbrera sobre un pilar interior con las vigas a lo ancho: hay una vigueta atornillada a cada lado del pilar, sin chapa, y el formulario lo avisa. El formulario avisa de lo demás que pide: tornillos en vanos de 12,2 m o más, arriostramiento entre viguetas, y viguetas de más de 18,3 m.

{{ui:Arriostramiento entre viguetas: número de filas}} dice cuántas líneas de angulares mantienen derechas las viguetas:

- **Según la vigueta y la luz.** La tabla 5.5-1 de SJI 100 da las filas según la designación y la luz. Si la vigueta se hace en el taller, escriba la designación a la que equivale; sin ella, las filas solo se separan para sujetar el cordón superior, y su ingeniero debe decir si bastan.
- **Las que usted diga.** El formulario las compara con la tabla y avisa si son menos. Donde la fila del centro debe ser atornillada, un número par lleva una más. Ponga 0 si el proveedor envía el arriostramiento.

Si lo deja según SJI y OSHA, las filas son angulares horizontales, arriba y abajo, soldados en obra. Desde las luces de las tablas A y B de OSHA 1926.757, la fila cercana al centro de la luz es de angulares en cruz con tornillos, y también donde la luz supera 24 veces el canto de la vigueta, que SJI 100 no permite. Con más de 18,3 m lo son todas. En cada extremo, las dos últimas viguetas se unen con angulares en cruz y una celosía horizontal, que anclan las líneas. Para la succión del viento hay además una línea en el cordón inferior cerca de cada extremo de las viguetas, como pide SJI 100. **No se comprueba la resistencia del arriostramiento ni la de sus anclajes.**

También puede elegir el tipo de todas las filas, horizontal o en cruz (X), y si van soldadas o atornilladas. Los angulares horizontales atornillados y todos los que van en cruz se fijan a chapas en las viguetas; la celosía horizontal de los extremos siempre va soldada. Las filas que OSHA exige en cruz y atornilladas quedan fijas, elija lo que elija, y el formulario se lo avisa.

**La resistencia de estas vigas, pilares y viguetas no se comprueba.** Las viguetas las diseña el proveedor o su ingeniero.

## Pórticos: solo modelar o comprobar la resistencia

Arriba, en el formulario de pórticos, usted elige qué hacer:

- {{ui:Solo modelar}} dibuja el acero con los tamaños que usted da. La hoja de replanteo dice que la resistencia está sin comprobar.
- {{ui:Comprobar estructuralmente}} pide además las cargas y dice si los pilares, los dinteles y las correas resisten. Sirve para pórticos de perfiles I laminados, y para correas C o Z conformadas en frío.

Las cargas las da usted: el programa no propone ninguna. Escriba 0 si una no existe, y elija {{ui:No aplica}} para el viento o el sismo donde sea así. Mientras falte alguna, la respuesta es **incompleta**, nunca una aprobación. Con la velocidad del viento, el programa calcula las presiones en las fachadas y la succión en la cubierta, según ASCE 7.

{{ui:Proponer perfiles mayores}} busca los más ligeros que alcanzan, y {{ui:Usar estos perfiles}} los pone en el formulario. {{ui:Informe (PDF)}} trae las cargas, las combinaciones, los resultados y lo que no se comprobó.

Diga también cómo se sujetan las chapas a las correas. Si van **atornilladas**, las correas se comprueban con AISI S100-16 y con el viento local de ASCE 7, que es mayor en los bordes y las esquinas. Con **clips ocultos** no se comprueban: esa resistencia sale de ensayos de la cubierta. Las correas solapadas cuentan como continuas si el solape pasa 1,5 cantos o más a cada lado del pórtico; con uno más corto, cada pieza es un vano simple. Los tornillos de los solapes no se comprueban. En correas continuas, la nieve y una sobrecarga de cubierta menor de 0,96 kPa se prueban también solo en algunos vanos (ASCE 7-16, 7.5.1 y 4.8.1); una mayor se toma en todos, como ASCE 7 permite para la carga de mantenimiento. Si va a haber gente usando la cubierta, eso no basta.

Aquí **no** se comprueban uniones, tirantillas, arriostramiento, placas base ni cimentación. La comprobación es una ayuda de cálculo: debe revisarla un ingeniero con licencia.

## Celosías

- **Formas**: cordones paralelos, una sola pendiente, a dos aguas o de arco hecho con tramos rectos. **Alma**: Pratt, Howe, Warren con y sin montantes, y abanico.
- **Paneles**: cuántos, o sus longitudes.
- **Cordones**: perfil I, UPN, T, tubo cuadrado o redondo, o angular doble. **Alma**: angular simple o doble, UPN, T o tubo. El formulario rechaza la pareja que no se puede unir y dice cuál usar.
- **Nudos**: barras soldadas directamente al cordón, o placas con las barras soldadas o atornilladas a ellas.
- **Puntos de trabajo**: sin excentricidad, todos los ejes llegan a un punto. Cuando las barras se tocarían, el formulario puede alejar los puntos de trabajo y dice cuánto; el ingeniero debe saberlo.
- **Empalmes** en los paneles que usted diga: soldadura a tope en tubos, placas atornilladas en perfiles I.
- **Contraflecha** al centro, con la medida en cada nudo. El modelo se dibuja sin ella; los planos de los cordones la dicen.
- **Extremos**: libres, unidos a los pilares que haya ahí, o sobre placas de apoyo atornilladas a la viga o placa de abajo.

**En los pilares**, cada extremo de cordón se atornilla a una chapa soldada al pilar. El pilar es un perfil I o un tubo cuadrado o rectangular, con su eje en el extremo de la luz y a escuadra con la celosía. La celosía se crea más corta para no tocarlo. Si un pilar falta, está girado o es demasiado bajo, el formulario dice cuál es y deja libre ese extremo. Con los dos cordones unidos, los pilares reciben flexión; el ingeniero debe saberlo.

**Las placas de apoyo** necesitan justo debajo un perfil I con sitio para los tornillos a los dos lados del alma. El formulario dice a qué distancia está la viga, o qué separación deben tener los tornillos. No se ponen tornillos a través de un tubo.

## Pórticos y su cubierta

- Una o varias luces, vanos por lista, una cumbrera en cada luz, una sola para todas o una sola pendiente.
- Barras laminadas o de sección variable, cartelas, chapas de testa atornilladas o esquina a inglete, cumbrera atornillada y placas de base con barras de anclaje.
- **Correas de cubierta y fachada** en C, Z, UPN o tubo sobre ejiones: con separación en los pórticos, solapadas (perfiles U espalda con espalda, Z encajadas) o de una sola pieza. El apoyo es una chapa soldada en taller o un angular atornillado al ala, y la correa va atornillada o soldada a él. Los perfiles U solapados solo llevan la chapa soldada, y las Z solapadas van siempre atornilladas: una de cada dos piezas queda un espesor más arriba y más afuera, así que pida perfiles en Z que encajen.
- **Testeros** en el primer pórtico, el último o los dos: pilares hastiales sobre su placa base, sujetos bajo el dintel con una chapa de agujeros rasgados verticales, para que el dintel pueda bajar sin apoyarse en ellos. Indique la separación máxima entre pilares o una lista. Las correas llevan el perfil y las alturas de las laterales y siguen hasta la cubierta. Un pilar que caería en la cumbrera se coloca 200 mm a un lado. **La resistencia de los testeros no se comprueba.**
- **Puertas** en las fachadas laterales y los testeros. Escriba `L2 3000x3000` para la fachada izquierda, segundo vano, ancho por alto; `F` es la fachada del primer pórtico y `B` la del último, con los vanos entre pilares contados desde el pilar izquierdo. Las correas llegan hasta las jambas.
- **Ventanas**: se escriben en el mismo campo, con su antepecho tras un signo más. `L2 1500x1200 +1000` mide 1500 de ancho y 1200 de alto, y empieza a 1000 del suelo. La ventana lleva una correa encima, otra debajo y dos jambas entre ellas. Las filas de correas que estorban se omiten en ese vano. Un vano con ventana no admite otro hueco. **No se comprueba la resistencia del acero alrededor de puertas y ventanas.**
- **Tirantillas**: de una a tres líneas en cada vano, en la cubierta, en las fachadas o en ambas. En la cubierta se pueden unir sobre la cumbrera, donde las varillas llevan arandelas biseladas. En las fachadas cuelgan de la correa más alta: el ingeniero debe decir qué sostiene esa correa. Las **varillas diagonales** pueden llevar el tiro de una o dos líneas a los pórticos, en lo alto de cada faldón y fachada. Suben por las menos correas que las dejen a 45° o menos, y llevan arandelas para varilla inclinada.
- **Tornapuntas, puntales de alero** y angulares en cruz en los vanos de cubierta y fachada que usted diga. El plano de una tirantilla da su rosca; sus tuercas y arandelas están en las listas de tornillos.
- **Los vanos se cuentan** desde el primer pórtico y, sobre una rejilla, desde su primer eje. La figura muestra el número de cada vano, las fachadas L y R y los ejes. Bajo la figura dice entre qué ejes queda cada puerta y cada ventana de las fachadas laterales, y a qué distancia de la fachada izquierda queda una ventana de un testero.
- {{ui:Añadir un nivel en la cubierta, para su planta}} da a los planos una planta de la cubierta cuando ningún nivel la muestra.
- Las chapas de las cartelas son de un espesor que se vende, no menor que el del dintel. Dé el suyo en los dos campos de chapas de la cartela.

## Correas sobre pórticos que ya están en el modelo

Use {{ui:Correas de cubierta y fachada}} cuando las vigas y pilares ya existen: dibujados a mano, importados o de un formulario que soltó.

1. Seleccione las vigas y pilares que las van a sostener y abra el formulario. Si no selecciona nada, propone los pórticos que encuentra, y puede elegir otro grupo en **Se apoyan en**.
2. Dé los perfiles, la separación, los apoyos, las tirantillas, los tornapuntas, las puertas y las ventanas, igual que en un pórtico.
3. Pulse {{ui:Crearla}}.

Los pórticos deben ser paralelos, con la cara superior de sus vigas en un mismo plano de pórtico a pórtico, con 3 mm de tolerancia. Las vigas pueden ser de distinto canto si quedan a nivel por arriba. Las correas de fachada van en los pilares exteriores, sobre el ala. Las vigas y pilares pueden ser perfiles I o tubos rectangulares; un tubo solo admite apoyos soldados y no lleva tornapuntas.

El formulario no cambia sus pórticos, salvo los agujeros de los apoyos atornillados. Si un pórtico se mueve, abra el formulario y pulse {{ui:Crearla}} otra vez: las correas lo siguen. Si quita el formulario, también se van los agujeros. Con {{ui:Comprobar estructuralmente}} solo se comprueban las correas: **las vigas y pilares que las sostienen no**, y alguien debe comprobarlos con la carga nueva.

## Escaleras de caracol

- Un poste central, un casquillo por peldaño o peldaños soldados al poste, peldaños de placa, de bandeja o un bastidor para rejilla comprada, una meseta con su barandilla, pasamanos y balaustres, y una zanca exterior si la quiere.
- Si no da el número de contrahuellas, toma el menor que permite la regla elegida. La contrahuella, la huella en la línea de paso, el ancho libre, la altura libre, la altura del pasamanos y el espacio entre balaustres se comparan con la regla que usted elige. Cuando un límite no se leyó en la norma misma, el formulario lo dice: verifíquelo antes de confiar en él.
- El modelo tiene los pasamanos y la zanca exterior en tramos rectos cortos. Sus planos muestran cada uno de una pieza: el pasamanos para curvar, con su radio, pendiente y longitud; la zanca cortada en una sola chapa y plegada en las líneas marcadas. Con peldaños de placa, la zanca puede ir [curvada en rodillos](topic:rolled-and-twisted-plates#the-rolled-stringer-of-a-spiral-stair).

## Su hoja

Cada formulario tiene una **hoja de replanteo** al final del conjunto de planos. Dice para qué conjuntos es, cuántos son y dónde van según los ejes, y repite los avisos del formulario que el taller o la obra deben saber. Los planos de los conjuntos de celosías y escaleras la nombran. La de la celosía tiene los puntos de trabajo, los paneles, las alturas, la contraflecha y la marca de cada pieza. La de la escalera tiene la plantilla del peldaño, con el lugar de cada esquina y balaustre, y la zanca exterior desarrollada. La de los pórticos tiene las alturas de alero y cumbrera, las correas sobre la pendiente, las de fachada, las tirantillas y las puertas. Estas hojas muestran lo que dice el formulario; una pieza que usted cambió a mano está bien en su propio plano.

## Conviene saber

- Aquí no se hacen: ménsulas de grúa, cordones de perfil I con placas en una celosía que termina en punta, ni la unión de la meseta de una escalera con el forjado. Las chapas de cubierta y fachada tienen [su propia orden](topic:sheeting).
- Las cartelas, las barras de sección variable, los nudos de celosía y las placas del arriostramiento no tienen comprobación de unión. Donde la unión es una de las uniones del programa, como una chapa de testa, sus comprobaciones funcionan como siempre.
- Las chapas que unen una celosía con sus pilares y sus placas de apoyo tampoco tienen comprobación de resistencia.
- Las tuercas de las tirantillas están en las listas, pero no se dibujan.
- {{ui:Guardar para 0.10}} deja fuera los formularios. Su estructura va en la copia como estructura normal. Con placas curvadas o torcidas no se hace copia.
