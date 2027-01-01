---
title: Hacer una armadura, un marco rígido o una escalera de caracol desde un formulario
summary: Llene un formulario, vea el acero que hace y póngalo en el modelo en un solo paso como miembros, conexiones y soldaduras comunes. Abra de nuevo el formulario después para cambiarlo.
keywords: formulario, generador, armadura, cercha, pratt, howe, warren, abanico, arco, joist, marco rígido, nave, bodega, galpón, cartela, esquina, cumbrera, larguero, polín, contraflambeo, pata de gallo, puntal de alero, contraventeo, puerta, ventana, antepecho, láminas, escalera de caracol, helicoidal, poste central, camisa, plantilla de peldaño, contraflecha, punto de trabajo, sección variable
from: d1ba141e
---

{{ui:Desde un formulario}}, en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico), hace una parte completa de la estructura con pocos números: una armadura, una fila de marcos rígidos con su techo, largueros sobre marcos que ya tiene o una escalera de caracol. También hace [placas roladas, cónicas y torcidas](topic:rolled-and-twisted-plates) y [un tanque](topic:tanks). Una imagen muestra el acero antes de hacerlo. Lo que hace es **acero común**: se numera, se dibuja, se lista y va a los archivos como el acero que usted coloca a mano.

**La resistencia no se revisa si usted no lo pide.** Los perfiles, placas, pernos y soldaduras del formulario son los suyos o los del ingeniero. Los valores con que abre son solo un punto de partida. Los formularios de [marcos rígidos](topic:forms#portal-frames-only-model-or-check-the-strength) y de largueros pueden revisar la resistencia con las cargas que usted dé. El del tanque calcula el espesor de su cuerpo por el líquido, los tamaños mínimos de su fondo, placas anulares y ángulo superior, lo que piden un viento o un sismo que usted dé, y sus [anclajes](topic:tank-anchors), con su [memoria](topic:tanks#the-calculation-report).

## Hacer una

1. Elija {{ui:Desde un formulario}} y uno de los botones, como {{ui:Nueva armadura}}, {{ui:Nuevos marcos rígidos}} o {{ui:Nueva escalera de caracol}}.
2. Diga dónde va. Una armadura puede ir de un cruce de ejes a otro ({{ui:Desde el cruce}}, {{ui:Hasta el cruce}}). Los marcos pueden ir sobre una rejilla que ya tenga, también girada ({{ui:En una rejilla}}), o hacer una ({{ui:Hacer una rejilla en sus ejes}}): si nada usa la rejilla con la que empezó el modelo, los ejes nuevos toman su lugar.
3. Cambie los valores. Las listas de medidas se escriben como `1500 4x1800 1500`. También puede escribir pies y pulgadas.
4. Vea la imagen y las líneas de abajo. Una línea en rojo se debe corregir primero. Las demás dicen qué revisar. Cuando unas piezas chocarían con otras, una línea dice cuáles.
5. Elija {{ui:Hacerla}}. {{ui:Deshacer}} la quita toda en un paso.

## Cambiarla después

Seleccione cualquiera de sus miembros y elija {{ui:Abrir su formulario}} en Propiedades, o elija {{ui:Desde un formulario}} y búsquela en la lista. Cambie un valor y elija {{ui:Hacerla de nuevo}}. Las piezas que siguen conservan sus números, y también las conexiones y soldaduras que usted puso en ellas.

También puede cambiar su acero a mano. El formulario lo nota: antes de hacer de nuevo el acero, lista lo que usted cambió y pregunta.

- {{ui:Dejar lo que cambié}} deja esas piezas como están y las saca del formulario. Lo demás se hace alrededor de ellas.
- {{ui:Hacer esas de nuevo desde el formulario}} descarta sus cambios.

{{ui:Sacarla del formulario}}, en Propiedades, hace lo primero con una pieza en cualquier momento. {{ui:Dejar el acero, quitar el formulario}}, en la lista, lo hace con todas.

Cuando mueve, gira o copia **todo** el acero de un formulario, el formulario va con él. Si mueve solo una parte, o lo refleja o lo inclina, ese acero sale del formulario y queda como acero común.

Las piezas que salieron del formulario ya no lo siguen. Antes de hacer de nuevo el acero, el formulario dice cuántas se quedarían atrás, y usted puede pedir que se hagan de nuevo con lo demás.

Si cambia la rejilla de unos marcos, los marcos se quedan donde están. El formulario dice que la rejilla cambió, y {{ui:Tomar la rejilla como está ahora}} los lleva a ella.

## Una bodega completa, paso a paso

{{ui:Bodega completa, paso a paso…}} pide una bodega de marcos rígidos en siete pasos, con una figura que sigue lo que usted escribe:

1. **Medidas**: claros, entrejes, altura y pendiente del techo.
2. **Marcos**: perfiles, esquinas y placas base.
3. **Techo y laterales**: puntales y tensores de techo, contraventeo, largueros, aleros y contraflambeos.
4. **Cabeceras, puertas y ventanas**.
5. **Zapatas** bajo las columnas, como en [Zapatas bajo muchas columnas](topic:footings-and-rebar#footings-under-many-columns).
6. **Láminas de techo y muros**: láminas, remates y canalones de la bodega, si los quiere. Al principio todo está sin marcar.
7. **Revisar y hacer**: los avisos de todo, y si se revisa la resistencia de marcos y largueros.

Puede pasar de un paso a otro como quiera. Todo se hace de una vez, y con un solo {{ui:Deshacer}} se quita. Para cambiarla, abra el formulario de sus marcos y elija {{ui:Paso a paso}}: las zapatas siguen a sus columnas y conservan sus medidas. La rejilla que se hizo con la bodega no cambia con ella. **La resistencia de cabeceras y zapatas no se revisa aquí.**

### Láminas junto con la bodega

El paso {{ui:Láminas de techo y muros}} tiene una casilla para el techo, otra para los muros laterales y otra para los de cabecera. Elija la forma, el espesor, el lado donde empiezan y la lámina más larga. {{ui:Remates en cumbrera, bordes y esquinas}} agrega los remates propuestos. Una línea bajo las casillas dice cuántas láminas se hacen así y cuánto pesan. Acero, zapatas, láminas, remates y canalones se deshacen en un solo paso. Sin ninguna casilla marcada solo se hace el acero.

{{ui:Canalones y bajadas pluviales}} da a cada alero un canalón y a cada limahoya a nivel uno de cajón, con bajadas en las columnas. Necesita láminas en el techo. Elija la forma; las medidas son propuestas que usted cambia en el panel del techo, vea [Canalones y bajadas pluviales](topic:sheeting#gutters-and-downspouts). Quite la marca y se van, pero uno con medidas escritas por usted se queda. Uno que usted quitó no regresa.

- Al abrir de nuevo el formulario, las casillas muestran lo que hay, y {{ui:Abrir}} junto a una superficie lleva a su panel.
- **Los campos son para superficies nuevas.** Una que ya está sigue a la bodega, con sus huecos, traslapes y remates. Sin la marca de los remates no cambia nada más de ella. Con la marca, un borde sin remate recibe el suyo, también entre dos superficies que ya están; si la bodega ya tenía remates, solo lo reciben los bordes nuevos, así que un remate que usted quitó no regresa. Donde quedan láminas nuevas junto a una superficie que ya está, cambia también su remate de ese borde, y sus láminas se alargan hasta él.
- **Una superficie que usted cambió a mano se deja como está**: no se le agrega, cambia ni quita ningún remate por las láminas nuevas, y sus láminas se quedan. El formulario dice cuáles son, y usted las termina en su propio panel. Cambiada a mano es la que tiene nombre, huecos, juntas, línea de inicio o medidas de remate propias, o un color, acabado, tornillos, espesor, largo máximo, forma o volado que las demás no tienen. Cuando dos superficies tienen el mismo color, acabado o tornillos, el formulario entiende que se eligió para la bodega.
- Una casilla a medias quiere decir que solo una parte tiene láminas. Lo que usted quitó no regresa hasta que la marque.
- Quite la marca para quitar las láminas. Si usted cambió alguna a mano, el programa pregunta antes.

Los [largueros sobre marcos que ya tiene](#purlins-and-girts-on-frames-already-in-the-model) tienen los mismos campos, en la última parte de su formulario.

### A lo largo de la bodega, aleros y columnas internas

- **Columnas internas** dice cuántas columnas hay a lo ancho. Los claros salen iguales; si los quiere distintos, escríbalos, por ejemplo 8000 12000.
- **Puntales de techo** dividen cada agua en partes iguales: 3 para tercios, 4 para cuartos. Van de marco a marco, atornillados al alma de las vigas de techo. En armaduras van en los nudos más cercanos de la cuerda superior y, si lo pide, de la inferior.
- **Tensores de techo** van en los entrejes que usted diga, en los paños que quedan entre los puntales. Puede elegir qué paños los llevan, contados desde el alero, y si son de ángulo o de redondo.
- **Muros laterales**: la rigidez a lo largo se da con contraventeo en cruz o con **marcos de momento**, una viga soldada a las columnas en los dos extremos del entreje. Flexionan las columnas en su eje débil, así que su ingeniero debe dar los perfiles.
- **Aleros**: una ménsula en cada columna exterior, en la línea del techo y con sus largueros. En los extremos de la bodega, los largueros pasan del último marco.

**La resistencia de puntales, tensores, marcos de momento y aleros no se revisa aquí.** Las tuercas y rondanas de los redondos no se dibujan ni salen en las listas.

### Armaduras sobre columnas

Si en {{ui:Miembros}} elige armaduras sobre columnas, en cada claro va una armadura en lugar de las vigas de techo: las mismas de [el formulario de armaduras](topic:forms), con la cuerda inferior a nivel y las dos cuerdas atornilladas a las columnas. Usted da su peralte en el extremo bajo; la pendiente del techo da el resto.

- **Largueros sobre los nudos** pone un larguero en cada nudo, para que no flexionen la cuerda superior. El que está junto a la cumbrera queda fuera de su nudo, a la distancia que usted da, y ahí sí la flexiona. Sin esa opción van a la separación que usted da, y se avisa.
- La cuerda superior es un tubo cuadrado o rectangular, un perfil I o una T. El contraventeo de techo necesita un tubo o un perfil I.
- Los postes de viento de las cabeceras pasan por fuera de la armadura y se atornillan a su cuerda superior en ranuras verticales. Ahí los largueros quedan más afuera que en un marco rígido: el formulario dice cuánto volado necesitan los largueros de techo y laterales.

**La resistencia de las armaduras sobre columnas no se revisa.** Nada sujeta aquí de lado las cuerdas inferiores entre columnas; su ingeniero debe decir con qué se sujetan.

### Vigas continuas con joists

Si en {{ui:Miembros}} elige vigas continuas con joists, una viga pasa sobre cada columna, apoyada en una placa, y los joists cargan el techo en lugar de los largueros. {{ui:Sentido de las vigas y los joists}} dice cómo van:

- **Vigas a lo ancho, joists a lo largo.** La viga de cada marco lleva la pendiente del techo. El alero lateral es la misma viga, que sigue más allá del muro.
- **Vigas a lo largo, joists a lo ancho.** Las vigas van a nivel y los joists dan la pendiente, así que la cumbrera necesita una línea de columnas debajo. No se ponen muros de cabecera ni tensores de techo, y nada de lo modelado resiste el viento a lo ancho.

{{ui:Los joists son}} comprados o fabricados en el taller. Un joist **comprado** es una sola pieza en las listas, con su designación; sus ángulos y redondos se dibujan para ver el espacio que ocupa, y no lleva plano de taller. Escriba su peso si el proveedor se lo dio. Un joist **fabricado en el taller** tiene cada ángulo, redondo y soldadura.

En cada columna hay un joist atornillado, con una placa estabilizadora para su cuerda inferior, como pide OSHA 1926.757. La excepción es una cumbrera sobre una columna interna con las vigas a lo ancho: hay un joist atornillado a cada lado de la columna, sin placa, y el formulario lo avisa. El formulario avisa de lo demás que pide: tornillos en entrejes de 12.2 m o más, contraflambeo de joists, y joists de más de 18.3 m.

{{ui:Contraflambeo de joists: número de filas}} dice cuántas líneas de ángulos mantienen derechos los joists:

- **Según el joist y el claro.** La tabla 5.5-1 de SJI 100 da las filas según la designación y el claro. Si el joist se hace en el taller, escriba la designación a la que equivale; sin ella, las filas solo se separan para sujetar la cuerda superior, y su ingeniero debe decir si bastan.
- **Las que usted diga.** El formulario las compara con la tabla y avisa si son menos. Donde la fila del centro debe ser atornillada, un número par lleva una más. Ponga 0 si el proveedor manda el contraflambeo.

Si lo deja según SJI y OSHA, las filas son ángulos horizontales, arriba y abajo, soldados en obra. Desde los claros de las tablas A y B de OSHA 1926.757, la fila cercana al centro del claro es de ángulos en cruz con tornillos, y también donde el claro pasa de 24 veces el peralte del joist, que SJI 100 no permite. Con más de 18.3 m lo son todas. En cada extremo, los dos últimos joists se unen con ángulos en cruz y una armadura horizontal, que anclan las líneas. Para la succión del viento hay además una línea en la cuerda inferior cerca de cada extremo de los joists, como pide SJI 100. **No se revisa la resistencia del contraflambeo ni la de sus anclajes.**

También puede elegir el tipo de todas las filas, horizontal o en cruz (X), y si van soldadas o atornilladas. Los ángulos horizontales atornillados y todos los que van en cruz se fijan a placas en los joists; la armadura horizontal de los extremos siempre va soldada. Las filas que OSHA exige en cruz y atornilladas quedan fijas, elija lo que elija, y el formulario se lo avisa.

**La resistencia de estas vigas, columnas y joists no se revisa.** Los joists los diseña el proveedor o su ingeniero.

## Marcos rígidos: solo modelar o revisar la resistencia

Arriba, en el formulario de marcos rígidos, usted elige qué hacer:

- {{ui:Solo modelar}} dibuja el acero con los tamaños que usted da. La hoja de trazo dice que la resistencia está sin revisar.
- {{ui:Revisar estructuralmente}} pide además las cargas y dice si las columnas, las vigas de techo y los largueros resisten. Sirve para marcos de perfiles I laminados, y para largueros de canal o zeta de lámina doblada.

Las cargas las da usted: el programa no propone ninguna. Escriba 0 si una no existe, y elija {{ui:No aplica}} para el viento o el sismo donde sea así. Mientras falte alguna, la respuesta es **incompleta**, nunca una aprobación. Con la velocidad del viento, el programa calcula las presiones en los muros y la succión en el techo, según ASCE 7.

{{ui:Proponer perfiles mayores}} busca los más ligeros que alcanzan, y {{ui:Usar estos perfiles}} los pone en el formulario. {{ui:Informe (PDF)}} trae las cargas, las combinaciones, los resultados y lo que no se revisó.

Diga también cómo se sujetan las láminas a los largueros. Si van **atornilladas**, los largueros se revisan con AISI S100-16 y con el viento local de ASCE 7, que es mayor en los bordes y las esquinas. Con **clips ocultos** no se revisan: esa resistencia sale de ensayos del techo. Los largueros traslapados cuentan como continuos si el traslape pasa 1.5 peraltes o más a cada lado del marco; con uno más corto, cada pieza es un claro simple. Los tornillos de los traslapes no se revisan. En largueros continuos, la nieve y una carga viva de techo menor de 0.96 kPa se prueban también solo en algunos entrejes (ASCE 7-16, 7.5.1 y 4.8.1); una mayor se toma en todos, como ASCE 7 permite para la carga de mantenimiento. Si habrá gente usando el techo, eso no basta.

Aquí **no** se revisan uniones, contraflambeos, contraventeo, placas base ni cimentación. La revisión es una ayuda de cálculo: debe revisarla un ingeniero con licencia.

## Armaduras

- **Formas**: cuerdas paralelas, una sola pendiente, a dos aguas o de arco hecho con tramos rectos. **Alma**: Pratt, Howe, Warren con y sin montantes, y abanico.
- **Tableros**: cuántos, o sus longitudes.
- **Cuerdas**: perfil I, canal, te, tubo cuadrado o redondo, o ángulo doble. **Alma**: ángulo sencillo o doble, canal, te o tubo. El formulario rechaza la pareja que no se puede unir y dice cuál usar.
- **Nudos**: miembros soldados directo a la cuerda, o placas con los miembros soldados o atornillados a ellas.
- **Puntos de trabajo**: sin excentricidad, todos los ejes llegan a un punto. Cuando los miembros se tocarían, el formulario puede alejar los puntos de trabajo y dice cuánto; el ingeniero debe saberlo.
- **Empalmes** en los tableros que usted diga: soldadura a tope en tubos, placas atornilladas en perfiles I.
- **Contraflecha** al centro, con la medida en cada nudo. El modelo se dibuja sin ella; los planos de las cuerdas la dicen.
- **Extremos**: libres, unidos a las columnas que haya ahí, o sobre placas de apoyo atornilladas a la viga o placa de abajo.

**En las columnas**, cada extremo de cuerda se atornilla a una placa soldada a la columna. La columna es un perfil I o un tubo cuadrado o rectangular, con su eje en el extremo del claro y a escuadra con la armadura. La armadura se hace más corta para no tocarla. Si una columna falta, está girada o es muy baja, el formulario dice cuál es y deja libre ese extremo. Con las dos cuerdas unidas, las columnas toman flexión; el ingeniero debe saberlo.

**Las placas de apoyo** necesitan justo debajo un perfil I con lugar para los pernos a los dos lados del alma. El formulario dice a qué distancia está la viga, o qué separación deben tener los pernos. No se ponen pernos a través de un tubo.

## Marcos rígidos y su techo

- Uno o varios claros, entrejes por lista, una cumbrera en cada claro, una sola para todos o una sola pendiente.
- Miembros laminados o de sección variable, cartelas, placas de extremo atornilladas o esquina a inglete, cumbrera atornillada y placas base con anclas.
- **Largueros de techo y muro** en C, Z, canal o tubo sobre clips: con separación en los marcos, traslapados (canales espalda con espalda, zetas encajadas) o de una sola pieza. El soporte es una placa soldada en taller o un ángulo atornillado al patín, y el larguero va atornillado o soldado a él. Los canales traslapados solo llevan la placa soldada, y las zetas traslapadas siempre van atornilladas: una de cada dos piezas queda un espesor más arriba y más afuera, así que pida zetas que encajen.
- **Muros de cabecera** en el primer marco, el último o los dos: postes de viento sobre su placa base, sujetos bajo la viga con una placa de ranuras verticales, para que la viga pueda bajar sin apoyarse en ellos. Dé la separación máxima entre postes o una lista. Los largueros llevan el perfil y las alturas de los laterales y siguen hasta el techo. Un poste que caería en la cumbrera se coloca 200 mm a un lado. **La resistencia de los muros de cabecera no se revisa.**
- **Puertas** en los muros laterales y de cabecera. Escriba `L2 3000x3000` para el muro izquierdo, segundo entreje, ancho por alto; `F` es el muro del primer marco y `B` el del último, con los entrejes entre postes contados desde la columna izquierda. Los largueros llegan hasta las jambas.
- **Ventanas**: se escriben en el mismo campo, con su antepecho tras un signo más. `L2 1500x1200 +1000` mide 1500 de ancho y 1200 de alto, y empieza a 1000 del piso. La ventana lleva un larguero arriba, otro abajo y dos jambas entre ellos. Las hileras de largueros que estorban se omiten en ese entreje. Un entreje con ventana no admite otro hueco. **No se revisa la resistencia del acero alrededor de puertas y ventanas.**
- **Contraflambeos (sag rods)**: de una a tres líneas en cada entreje, en el techo, en los muros o en ambos. En el techo se pueden amarrar sobre la cumbrera, donde las varillas llevan rondanas biseladas. En los muros cuelgan del larguero más alto: el ingeniero debe decir qué sostiene ese larguero. Las **varillas diagonales** pueden llevar el jalón de una o dos líneas a los marcos, arriba de cada agua y de cada muro. Suben por los menos largueros que las dejen a 45° o menos, y llevan rondanas para varilla inclinada.
- **Patas de gallo, puntales de alero** y ángulos en cruz en los entrejes de techo y muro que usted diga. El plano de un contraflambeo da su rosca; sus tuercas y rondanas están en las listas de pernos.
- **Los entrejes se cuentan** desde el primer marco y, sobre una rejilla, desde su primer eje. La figura muestra el número de cada entreje, los muros L y R y los ejes. Bajo la figura dice entre qué ejes queda cada puerta y cada ventana de los muros laterales, y a qué distancia del muro izquierdo queda una ventana de cabecera.
- {{ui:Agregar un nivel en el techo, para su planta}} da a los planos una planta del techo cuando ningún nivel la muestra.
- Las placas de las cartelas son de un espesor que se vende, no menor que el de la viga. Dé el suyo en los dos campos de placas de la cartela.

## Largueros sobre marcos que ya están en el modelo

Use {{ui:Largueros de techo y muro}} cuando las vigas y columnas ya existen: dibujadas a mano, importadas o de un formulario que soltó.

1. Seleccione las vigas y columnas que los van a sostener y abra el formulario. Si no selecciona nada, propone los marcos que encuentra, y puede elegir otro grupo en **Se apoyan en**.
2. Dé los perfiles, la separación, los soportes, los contraflambeos, las patas de gallo, las puertas y las ventanas, igual que en un marco rígido.
3. Presione {{ui:Hacerla}}.

Los marcos deben ser paralelos, con la cara superior de sus vigas en un mismo plano de marco a marco, con 3 mm de tolerancia. Las vigas pueden ser de distinto peralte si quedan a nivel por arriba. Los largueros de muro van en las columnas exteriores, sobre el patín. Las vigas y columnas pueden ser perfiles I o tubos rectangulares; un tubo solo acepta soportes soldados y no lleva patas de gallo.

El formulario no cambia sus marcos, salvo los agujeros de los soportes atornillados. Si un marco se mueve, abra el formulario y presione {{ui:Hacerla}} otra vez: los largueros lo siguen. Si quita el formulario, también se van los agujeros. Con {{ui:Revisar estructuralmente}} solo se revisan los largueros: **las vigas y columnas que los sostienen no**, y alguien debe revisarlas con la carga nueva.

## Escaleras de caracol

- Un poste central, una camisa por peldaño o peldaños soldados al poste, peldaños de placa, de charola o un marco para rejilla comprada, un descanso con su barandal, pasamanos y balaustres, y una zanca exterior si la quiere.
- Si no da el número de contrahuellas, toma el menor que permite la regla elegida. La contrahuella, la huella en la línea de paso, el ancho libre, la altura libre, la altura del pasamanos y el espacio entre balaustres se comparan con la regla que usted elige. Cuando un límite no se leyó en la norma misma, el formulario lo dice: verifíquelo antes de confiar en él.
- El modelo tiene los pasamanos y la zanca exterior en tramos rectos cortos. Sus planos muestran cada uno de una pieza: el pasamanos para rolar, con su radio, pendiente y longitud; la zanca cortada en una sola placa y doblada en las líneas marcadas. Con peldaños de placa, la zanca puede ir [rolada a la curva](topic:rolled-and-twisted-plates#the-rolled-stringer-of-a-spiral-stair).

## Su hoja

Cada formulario tiene una **hoja de trazo** al final del juego de planos. Dice para qué ensambles es, cuántos son y dónde van según los ejes, y repite los avisos del formulario que el taller o la obra deben saber. Los planos de los ensambles de armaduras y escaleras la nombran. La de la armadura tiene los puntos de trabajo, los tableros, las alturas, la contraflecha y la marca de cada pieza. La de la escalera tiene la plantilla del peldaño, con el lugar de cada esquina y balaustre, y la zanca exterior desarrollada. La de los marcos tiene las alturas de alero y cumbrera, los largueros sobre la pendiente, los de muro, los contraflambeos y las puertas. Estas hojas muestran lo que dice el formulario; una pieza que usted cambió a mano está bien en su propio plano.

## Conviene saber

- Aquí no se hacen: ménsulas de grúa, cuerdas de perfil I con placas en una armadura que termina en punta, ni la unión del descanso de una escalera con el piso. Las láminas de techo y muro tienen [su propio comando](topic:sheeting).
- Las cartelas, los miembros de sección variable, los nudos de armadura y las placas del contraventeo no tienen revisión de conexión. Donde la unión es una de las conexiones del programa, como una placa de extremo, sus revisiones funcionan como siempre.
- Las placas que unen una armadura con sus columnas y sus placas de apoyo tampoco tienen revisión de resistencia.
- Las tuercas de los contraflambeos están en las listas, pero no se dibujan.
- {{ui:Guardar para 0.10}} deja fuera los formularios. Su acero va en la copia como acero común. Con placas roladas o torcidas no se hace copia.
