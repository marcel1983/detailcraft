---
title: Detallar vigas, pilares, losas y muros de hormigón armado
summary: Dibuje muros y losas de hormigón con clics, o añada vigas, pilares, losas y muros por rejilla, ponga puertas y ventanas, incline la parte superior de un muro, divídalo o recórtelo a una viga, represente con muros genéricos lo que no se detalla aquí, asigne barras, estribos y cercos, compruebe solapes y anclajes según ACI 318-19 o EN 1992-1-1, y genere planos de taller y tablas de doblado.
keywords: dibujar un muro, dibujar una losa, muro genérico, muro existente, placa de yeso, pladur, tabique, muro de ladrillo, muro de bloque, fábrica, fachada, muro curvo, muro de hormigón curvo, radio, arco, barras dobladas, horquillas, cercos cerrados, barras de borde, puerta, ventana, dividir un muro, dividir un pilar, pilar en tramos, muro inclinado, muro con pendiente, muro a dos aguas, muro piñón, hastial, recortar un muro, losa por puntos, losa en L, contorno de losa, antepecho, malla electrosoldada, paneles de malla, malla de alambre, malla, hormigón armado, armadura, refuerzo, viga, pilar, losa, muro, estribos, cercos, ganchos, solapes, empalme por solape, anclaje, longitud de anclaje, ld, ldh, lbd, recubrimiento, separación, refuerzos de hueco, huecos, parrillas, marcas de barra, tabla de doblado, lista de doblado, bbs, plano de taller, ACI 318, EN 1992, Eurocódigo 2, IfcReinforcingBar, importación IFC, volumen de hormigón, hormigón por pedir, metros cúbicos, m3, yardas cúbicas
from: 40b900dc
---

La pestaña {{ui:Hormigón}} bajo la vista detalla las barras de vigas, pilares, losas y muros de hormigón. Usted indica los tamaños y las barras; DetailCraft coloca cada barra, la numera, comprueba los solapes, el anclaje, el recubrimiento y la separación frente a la cláusula de la que proceden, y la dibuja.

:::warning
DetailCraft detalla las barras que usted le da. No las diseña. Cada resultado debe ser revisado por un ingeniero.
:::

## Abrir la pestaña Hormigón

Elija la pestaña {{ui:Hormigón}} bajo la vista. En una disposición con cinta, {{ui:Pilar de hormigón}} y {{ui:Viga de hormigón}}, en la pestaña {{ui:Modelado}}, la abren lista para añadir ese elemento, y {{ui:Barras de un elemento}}, en la pestaña {{ui:Detallado}}, la abre para las barras. Con la línea de comandos del estilo de dibujo, escriba {{cmd:CONCRETE}}.

## Dibujar muros, losas y huecos en la vista {#draw-walls-slabs-and-openings-in-the-view}

{{ui:Muro}}, {{ui:Losa}} y {{ui:Hueco, puerta o ventana}} están en {{ui:Colocar}} › {{ui:Más}}, y en la pestaña {{ui:Modelado}} de una disposición con cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:WALL}}, {{cmd:SLAB}} u {{cmd:OPENING}}.

### Muros {#walls}

1. Elija {{ui:Muro}}. A la derecha indique su {{ui:Espesor (mm)}}, su {{ui:Base}} ({{ui:Nivel pulsado}} o un nivel por su nombre) y {{ui:Hasta}} dónde llega: {{ui:El siguiente nivel}}, un nivel, o {{ui:Una altura}} que usted escribe.
2. Haga clic donde empieza el eje del muro y después donde termina. Un contorno muestra el muro antes del clic.
3. Siga haciendo clic: cada clic añade otro muro que empieza donde acabó el anterior, sobre la misma base. Haga clic otra vez en el primer punto para cerrar el recinto.
4. Pulse {{key:Enter}} o elija {{ui:Terminar la cadena}} para terminar. {{key:Esc}} también termina la cadena, y si la pulsa de nuevo deja la herramienta.

Cada muro es un paso de deshacer. Los puntos se capturan o se escriben como en el acero: intersecciones de rejilla, extremos y esquinas, `6000, 0` o `@4000, 0` ([Dibujar fuera de la rejilla y en un plano de trabajo](topic:work-planes)). Mientras dibuja muros y losas también se capturan los ejes y las esquinas de los muros de hormigón y las esquinas superiores de las losas. En un alzado el muro se apoya en el nivel donde hace clic, o en el que queda justo debajo, y sus dos extremos deben estar en sitios distintos de la planta.

### Un muro de hormigón curvo {#a-curved-concrete-wall}

1. Elija {{ui:Muro}}, y {{ui:Curvo}} en {{ui:Forma}}.
2. Haga clic en el inicio, en el final y en un punto del arco. El contorno del muro se ve antes del tercer clic. {{key:Backspace}} quita el segundo clic.
3. Siga haciendo clic para el muro siguiente, o pulse {{key:Enter}}.

Si escribe un radio, el tercer clic solo dice el lado. Si rellena también {{ui:Ángulo (grados), o vacío para marcar su final}}, haga clic hacia donde va el muro y después en el lado hacia el que sale el arco. Después de otro muro basta un clic: hágalo en el lado hacia el que va su final, y sigue sin esquina. Estos clics pueden ser en cualquier lugar, no solo en un punto de la rejilla. Los muros curvos no se dibujan en un alzado.

Para hacer curvo o recto un muro que ya existe, selecciónelo y cambie su {{ui:Forma}}. En {{ui:Curva}}, dentro de {{ui:Propiedades}}:

- **Radio.** {{ui:Medido en}} dice dónde: en el eje del muro, en la cara exterior o en la cara interior. Lo que se guarda es el eje, así que elegir otro lugar cambia solo lo que lee y escribe, no el muro. La elección se guarda en este navegador.
- **{{ui:El arco sale hacia la}}.** Izquierda o derecha: el lado en que está la mitad del arco, yendo del inicio del muro a su final. Un muro que gira a la izquierda al recorrerlo tiene el arco hacia la derecha.
- **{{ui:Cómo se curvan las barras horizontales}}.** {{ui:Según la tabla}} dice de cada barra si se dobla en taller, o si llega recta y se curva en obra. La tabla es una propuesta inicial según el tamaño de la barra, su radio y su longitud: pregunte a quien dobla sus barras. {{ui:Dobladas en taller}} y {{ui:Rectas, se curvan en obra}} lo dicen para todo el muro. Con un radio interior menor que 300 mm una comprobación le pide que mire las barras: es un valor inicial de DetailCraft, no una regla de norma.
- **{{ui:Ancho de los huecos medido en}}.** El eje o una cara. El ancho que escribe se mide ahí, también con {{ui:Hueco, puerta o ventana}}; el lugar donde empieza el hueco va por el eje. Una puerta es más ancha en la cara exterior que en la interior; el plano da las dos medidas.

Arrastre la mitad del arco para cambiar el radio, de 10 en 10 mm, o un extremo: el radio se conserva. Las puertas, los solapes, dividir, copiar, girar y reflejar funcionan como en un muro recto. Las distancias a lo largo del muro van por su eje.

La tabla de doblado tiene una forma para las barras curvas: A es el radio en el exterior de la barra, B la cuerda y C la flecha. En la hoja de doblado un asterisco después del código marca una barra que llega recta: no se dobla. El plano del muro lo muestra desarrollado, como si fuera recto, con una planta, una sección y una tabla para replantearlo desde la cuerda. En un papel pequeño la tabla o la planta pueden faltar; una nota lo dice.

Las horquillas de los dos extremos de un muro curvo tienen tramos rectos, así que hay menos sitio para ellas que en un muro recto. Las que no se pueden doblar en ese sitio no se dibujan, y una comprobación dice cuántas son. Otra dice a qué distancia quedan los tramos rectos de las barras curvas, y si chocan con barras verticales.

Un muro curvo es menor que medio círculo: dibuje uno más largo como dos muros. Su parte superior es horizontal: no se puede inclinar ni recortar a una viga. Lleva barras, no malla, y un muro cuyas barras vinieron de un archivo se queda recto. Las barras de espera, las de esquina y la tracción anular no se hacen ni se calculan, así que esto no es el proyecto de un depósito. Un proyecto con un muro de hormigón curvo necesita esta versión.

### Losas {#slabs}

Elija {{ui:Losa}}, indique el espesor y elija su {{ui:Forma}}:

- {{ui:Rectángulo}}: haga clic en dos esquinas opuestas.
- {{ui:Por puntos}}: haga clic en cada esquina, para una L, una U o cualquier otro contorno de lados rectos.

Dibuje en planta o en 3D. La altura del primer clic es la cara superior de la losa. Una losa no se puede dibujar en un alzado.

Los muros y las losas dibujados así reciben las mismas barras de partida que los que se añaden por rejilla.

### Una losa por puntos {#a-slab-by-points}

1. Haga clic en las esquinas, una tras otra, o escríbalas: `6000, 0`, o `@4000, 0` desde la última. Todas las esquinas toman la altura de la primera.
2. Para quitar la última esquina, pulse {{key:Backspace}} o elija {{ui:Quitar la última esquina}}. {{key:Esc}} descarta todo el dibujo.
3. Para terminar, haga clic otra vez en la primera esquina, pulse {{key:Enter}} o elija {{ui:Terminar la losa}}. La losa es un único paso de deshacer.

Una losa admite de 3 a 100 esquinas. Cada lado mide al menos 50 mm, y los lados no se pueden cruzar. Una esquina alineada con las dos contiguas se quita, y cuatro esquinas a escuadra dan una losa rectangular normal. Con {{ui:Girar con su rejilla}} marcado, las barras siguen una rejilla girada cuando una esquina está en una de sus intersecciones.

**Cambiar las esquinas.** Seleccione la losa. La tabla **Esquinas** en {{ui:Propiedades}} da cada esquina en las coordenadas del modelo: escriba otra posición, o elija {{ui:Quitar}}. El signo más junto a una esquina añade otra después de ella. La nueva empieza en la mitad del lado y entra en la losa cuando usted escribe una posición fuera de esa línea. Las demás esquinas y los huecos se quedan donde están. Un cambio que haga que los lados se crucen o que corte un hueco se rechaza. La longitud y el ancho de una losa así solo se muestran.

Una losa por puntos puede llevar [malla electrosoldada](topic:reinforced-concrete#mesh-in-a-slab-by-points) en cualquiera de las dos capas. DetailCraft no pone horquillas en sus bordes, y no añade barras diagonales en las esquinas interiores. Si el ingeniero las pide, colóquelas a mano.

### Inclinar la parte superior de un muro {#slope-the-top-of-a-wall}

Un muro empieza horizontal. Su parte superior puede tener una pendiente, o dos con un punto más alto entre los extremos.

- **Arrastrarla.** Seleccione el muro, y nada más. En 3D y en un alzado tiene un agarre en cada esquina superior: arrástrelo hacia arriba o hacia abajo, de 10 en 10 mm. Captura los niveles y la altura del otro extremo. {{key:Esc}} mientras arrastra la devuelve a su sitio.
- **Escribirla.** En {{ui:Propiedades}}, indique {{ui:Altura al inicio (mm)}} y {{ui:Altura al final (mm)}}, medidas desde la base. El inicio es el extremo que dibujó primero. Dos alturas iguales dejan el muro horizontal de nuevo.
- **Dos pendientes.** Elija {{ui:Añadir un punto más alto}}. Empieza en la mitad, 500 mm por encima de la línea entre los extremos. Arrastre su agarre, también a lo largo del muro, o escriba {{ui:Punto más alto, desde el inicio (mm)}} y {{ui:Su altura (mm)}}. {{ui:Quitar el punto más alto}} lo quita.

Cada extremo mide al menos 300 mm de alto, el punto más alto está al menos a 50 mm de cada extremo, y ninguna pendiente pasa de 60°. Son límites del programa, no de una norma. Una pendiente que cortaría un hueco o su recubrimiento se rechaza, con el número del hueco. Un hueco que coloque o arrastre demasiado alto bajo una pendiente se baja si hay sitio.

Un muro con pendiente no puede llevar paneles de malla, ni barras que vinieron de un archivo, ni barras verticales solapadas con las de un muro superior. Para esto último, elija primero {{ui:Paradas bajo la cabeza}} en {{ui:Barras verticales en la cabeza}}.

:::warning
Cada barra se corta según la pendiente menos el recubrimiento, así que cada longitud tiene su propia marca. Un muro de 6 m que sube de 3 a 4 m, con barras cada 300 mm, tiene 28 marcas; horizontal tiene 3. Una barra recta va a lo largo de la pendiente en cada cara. Es del diámetro de los refuerzos de hueco, que es el valor de partida de DetailCraft y no una cláusula de norma. En el punto más alto las barras de las dos pendientes terminan y no se unen. Las horquillas de los extremos que se saldrían por la pendiente se omiten, y las comprobaciones dicen cuántas. El ingeniero debe revisar estas barras, el anclaje de las barras cortadas y cómo apoya una viga en la pendiente.
:::

### Recortar un muro a una viga o un plano {#trim-a-wall-to-a-beam-or-plane}

1. Seleccione un muro de hormigón y elija {{ui:Recortar a una viga o un plano}} en {{ui:Propiedades}}, o {{ui:Recortar o extender…}} en {{ui:Editar}} › {{ui:Más}}.
2. Indique la {{ui:Holgura (mm)}} que quiere dejar, medida perpendicular a la viga, y las {{ui:Pendientes}}: {{ui:Una}}, o {{ui:Dos, con cumbrera}}.
3. Lleve el puntero a la viga que está sobre el muro. Se muestra la nueva parte superior. Haga clic para recortar. Con dos pendientes, haga clic en una viga por cada lado, en cualquier orden.

La parte superior sube o baja hasta la cara inferior de la viga. A lo ancho del espesor del muro cuenta el lado más bajo, para que el muro no se meta en la viga. La viga puede ser de acero o de hormigón. Debe ser recta, pasar sobre el muro e ir a lo largo de él, a no más de 45° en planta. La barra de estado da las alturas nuevas. Si la viga no cubre todo el muro, dice qué parte cubre: la pendiente continúa más allá.

En lugar de una viga puede elegir un {{ui:Plano}}: un nivel, un plano con nombre o el plano de trabajo en uso. Después elija {{ui:Usar este plano}}.

En planta, la viga que está sobre un muro normalmente se ve en la planta del nivel superior.

:::warning
El muro no sigue a la viga. Si la viga se mueve, recorte el muro de nuevo. Así, las barras que ya se enviaron nunca cambian por sí solas.
:::

### Puertas, ventanas y huecos {#doors-windows-and-openings}

1. Elija {{ui:Hueco, puerta o ventana}} y su {{ui:Tipo}}. {{ui:Puerta}} empieza con 900 × 2100 mm sobre la base, {{ui:Ventana}} con 1200 × 1200 mm y {{ui:Antepecho (mm)}} de 900, {{ui:Hueco simple}} con 600 × 600 mm, centrado en el puntero; en planta toma el antepecho que escriba. Cambie las medidas por las suyas.
2. Lleve el puntero a un muro de hormigón o a un [muro genérico](topic:reinforced-concrete#generic-walls), en 3D, en planta o en un alzado. El contorno muestra dónde queda el hueco.
3. Haga clic. La herramienta sigue activa para el siguiente.

Una losa solo admite huecos simples, centrados donde hace clic. Las posiciones se redondean a 10 mm. Un hueco demasiado cerca de un borde se mueve hacia dentro para respetar el recubrimiento, y la barra de estado lo dice. Si se solaparía con otro hueco, se rechaza.

**Moverlo o cambiar su tamaño.** Seleccione el muro o la losa, y nada más. Cada hueco tiene un agarre en el centro, para moverlo, y uno en cada esquina, para cambiar su tamaño. En planta, un muro tiene agarres para mover el hueco a lo largo y para mover cada uno de sus lados. {{key:Esc}} mientras arrastra lo devuelve a su sitio. Para medidas exactas use la tabla de huecos en {{ui:Propiedades}} (consulte [Huecos, refuerzos y barras de borde](topic:reinforced-concrete#openings-trimmers-and-edge-bars)).

### Dividir un muro {#divide-a-wall}

1. Seleccione un muro de hormigón y elija {{ui:Dividir donde pulse}} en {{ui:Propiedades}}, o {{ui:Dividir…}} en {{ui:Editar}} › {{ui:Más}}.
2. Mueva el puntero a lo largo del muro. La línea del corte captura la mitad del muro y las líneas de rejilla que lo cruzan, y el punto más alto de una parte superior inclinada; en lo demás avanza de 10 en 10 mm.
3. Haga clic. El muro se convierte en dos, en un único paso de deshacer. La primera parte conserva el nombre; los huecos se quedan donde estaban.

El corte se rechaza si pasa por un hueco o su recubrimiento, si una parte quedaría de menos de 300 mm, si queda junto al punto más alto de una parte superior inclinada (a menos de 50 mm, pero no en él), y en un muro cuyas barras vinieron de un archivo. Las dos partes de un muro inclinado conservan la parte superior que tenían.

:::warning
Las barras del muro se generan de nuevo para cada parte y no las unen. Si las dos partes deben trabajar juntas, el ingeniero debe indicar barras de espera: DetailCraft no las añade. Revise después las barras de los dos muros:

- Las barras horizontales son más cortas y reciben marcas nuevas. En un muro con la parte superior inclinada pueden quedar a distinta altura en las dos partes; la barra de estado lo dice.
- Cada parte recibe sus propias horquillas en el corte. Donde una parte es demasiado corta para sus patas, o hay un hueco cerca del corte, van cercos cerrados en su lugar, o no cabe nada: las {{ui:Comprobaciones}} de ese muro lo dicen. Consulte [Huecos, refuerzos y barras de borde](topic:reinforced-concrete#openings-trimmers-and-edge-bars).
- Con un **número fijo** de barras verticales, cada parte recibe las necesarias para que no queden más separadas que antes. Con un **número a una separación**, la primera parte conserva las que caben en ella y la segunda recibe el resto; una parte a la que le tocan menos de 2 lleva barras con esa separación en toda su longitud, y la barra de estado lo dice.
- Las barras colocadas a mano quedan como están, y un juego queda entero con el muro donde empieza. La barra de estado dice cuántas barras colocadas a mano cruzan el corte y cuántos juegos tienen barras en los dos muros.
- La barra de estado también avisa cuando hay que comprobar las posiciones de los solapes y cuando los paneles de malla han vuelto a su sitio habitual.
:::

### Lo que conviene saber de los muros dibujados {#what-to-know-about-drawn-walls}

- Donde se encuentran dos muros, la esquina no se une: cada muro termina en el punto de su propio eje, falta el cuadrado exterior de la esquina, y las barras de los dos chocan entre sí. Para llenar el cuadrado, dibuje uno de los muros más largo, la mitad del espesor del otro, escribiendo su punto final. Detalle usted las barras de la esquina.
- Arrastre un muro o una losa enteros para moverlos, o [muévalos, gírelos, refléjelos o repítalos](topic:select-and-change#move-rotate-or-mirror) con su formulario. Los extremos de un muro recto y las esquinas de una losa no se pueden arrastrar: deshaga y dibuje de nuevo, o borre el elemento. Las esquinas de una losa por puntos se pueden escribir.
- Las barras colocadas a mano no siguen los cambios de la parte superior de un muro, de las esquinas de una losa ni de la longitud y el ancho de una losa rectangular. La barra de estado dice cuántas hay, o cuántas han quedado fuera del hormigón. Mientras alguna salga, las {{ui:Comprobaciones}} de ese muro o losa dicen cuántas. En un muro horizontal o una losa rectangular lo dicen solo de los cambios hechos desde que se abrió el archivo. Muévalas o cámbielas usted; las que salen a propósito, como las barras de espera, pueden quedarse. No se comprueba su recubrimiento, ni si alguna pasa por un hueco.
- Las puertas y ventanas son solo medidas de partida para un hueco: no hay una lista de ellas. Los planos de los muros con la parte superior inclinada y de las losas por puntos acotan cada hueco; los de los muros horizontales y las losas rectangulares muestran los huecos sin acotarlos.
- Los muros de hormigón son verticales, rectos o [curvos](#a-curved-concrete-wall). La parte superior de uno recto es horizontal o tiene una o dos pendientes; la de uno curvo es horizontal. Las losas son horizontales, de lados rectos. Los huecos son rectángulos.

:::touch
En una pantalla táctil, un toque coloca el punto y el contorno aparece después del primero. Use {{ui:Terminar la cadena}} para terminar. Al recortar un muro, el primer toque en una viga muestra la nueva parte superior y el segundo toque en ella recorta.
:::

### Muros genéricos {#generic-walls}

Un muro genérico solo representa algo que no se detalla aquí: un muro que ya existe, uno de placa de yeso, de ladrillo o de bloque, una fachada. No tiene barras, marcas, peso ni volumen de hormigón, y no sale en ninguna lista. Úselo para ver con qué no debe chocar el acero.

1. Elija {{ui:Muro genérico}}, el último de {{ui:Colocar}} › {{ui:Más}}, que también está en la pestaña {{ui:Modelado}} de una disposición con cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:GENERICWALL}}.
2. A la derecha indique su {{ui:Tipo}} ({{ui:Existente}}, {{ui:Placa de yeso}}, {{ui:Fábrica de ladrillo o bloque}}, {{ui:Fachada}} u {{ui:Otro}}), su {{ui:Espesor (mm)}}, su {{ui:Base}} y {{ui:Hasta}} dónde llega. {{ui:Muro respecto a la línea trazada}} dice a qué lado de sus clics queda el espesor.
3. Haga clic donde empieza y después donde termina. Siga haciendo clic: cada muro empieza donde acabó el anterior. Haga clic otra vez en el primer punto para cerrar el recinto.
4. Pulse {{key:Enter}} o elija {{ui:Terminar}} para terminar. {{key:Backspace}} o {{ui:Un paso atrás}} deshace el último clic, o el último muro.

**Un muro curvo.** En {{ui:Forma}} elija {{ui:Curvo}}. Haga clic en el inicio, en el final y en un punto del arco. Si escribe el radio, el tercer clic solo dice hacia qué lado se curva. Un arco es menor que medio círculo: dibuje uno más largo como dos muros. Los muros curvos se dibujan en 3D o en planta; los rectos, también en un alzado.

**Puertas, ventanas y huecos.** Use {{ui:Hueco, puerta o ventana}} como en un muro de hormigón, también en uno curvo. Un hueco queda a 50 mm de los extremos y de la parte superior del muro, y del hueco siguiente.

**Cambiarlo.** Seleccione el muro. En {{ui:Propiedades}} están su tipo, un nombre si lo quiere, sus medidas, sus huecos y su fase, con {{ui:Inclinar la parte superior}}, {{ui:Añadir un punto más alto}} y {{ui:Dividir donde pulse}}. Arrastre los agarres de sus extremos, de su parte superior, de la mitad de una curva y de sus huecos. Se mueve, se gira, se refleja, se repite, se copia y entra en grupos como el resto del modelo. En un muro curvo con la parte superior inclinada la altura cambia de forma uniforme a lo largo del muro: no es el corte de una cubierta plana.

**En la vista.** Los muros genéricos son transparentes, con un color para cada tipo, y un clic toma primero el acero o el hormigón que está detrás. Para seleccionar un muro que tiene piezas detrás, haga clic donde no haya nada detrás, o escriba `muro genérico`, su tipo o su nombre en la casilla de búsqueda. Para quitarlos todos de la vista, consulte [Ver solo lo que necesita](topic:navigate-3d#show-only-what-you-need).

Qué pasa con ellos en lo demás:

- Las plantas y alzados generales los muestran con una línea tenue, que se puede quitar: [Los muros genéricos en los planos generales](topic:drawings#generic-walls-on-the-general-drawings).
- {{ui:Reglas y seguimiento}} encuentra el acero y los tornillos que se meten en ellos: [Comprobar por reglas](topic:clash-check#check-by-rules-with-other-trades).
- Van en el [archivo IFC](topic:ifc-export#what-is-in-the-file).
- Un proyecto con muros genéricos [necesita esta versión de DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

## Añadir un elemento por rejilla

Aquí los elementos de hormigón se colocan sobre las líneas de rejilla y los niveles del modelo, así que configúrelos primero (panel izquierdo).

1. En {{ui:Añadir por rejilla}}, elija el {{ui:Elemento}}: {{ui:Viga de hormigón}}, {{ui:Pilar de hormigón}}, {{ui:Losa}} o {{ui:Muro}}.
2. Elija las líneas de rejilla y los niveles:
   - una viga va de una intersección de rejilla a otra, con su cara superior en el nivel;
   - un pilar se apoya en una intersección, desde un nivel hasta otro;
   - una losa rellena el rectángulo entre dos líneas de rejilla numeradas y dos con letra, con su cara superior en el nivel;
   - un muro va a lo largo de su línea central, de una intersección a otra, desde un nivel hasta otro.
3. Indique el tamaño y elija {{ui:Añadir}}. El elemento queda seleccionado y sus campos se abren en el panel {{ui:Propiedades}}.

Cada elemento empieza con barras que son valores de partida, no de diseño: cámbielas por las del ingeniero.

## Cambiar las barras

Seleccione el elemento (en la vista o por su nombre en la pestaña {{ui:Hormigón}}). El panel {{ui:Propiedades}} muestra:

| Elemento | Lo que se indica |
|---|---|
| Viga | Ancho, canto, recubrimiento libre; barras superiores e inferiores (tamaño, número, recta o gancho de 90° en los extremos); barras laterales; estribos (tamaño, ganchos de 135° o 90°, la distancia del primero a la cara de apoyo, la longitud y separación de la zona de extremo, la separación entre ellos); longitudes de apoyo; longitudes de solape |
| Pilar | Ancho, canto en sentido transversal, giro, recubrimiento; barras longitudinales en cada cara; cercos como los estribos; cercos entre las esquinas (ninguno, suplementarios según la regla, en todas las barras o en las que usted elija, u otros cercos cerrados); qué hacen las barras en la parte superior (solape con el pilar de encima, gancho en la losa o terminar) |
| Losa | Espesor, tamaño (o sus esquinas, en una losa por puntos), cota superior, recubrimientos; parrilla inferior y parrilla superior en cada dirección (tamaño y separación) o paneles de malla electrosoldada en cualquiera de las dos capas; barras en U alrededor de los bordes; refuerzos de hueco; huecos |
| Muro | Alturas al inicio y al final, punto más alto, espesor, recubrimiento, una o dos capas, barras horizontales y verticales (o paneles de malla electrosoldada en la cara próxima o lejana), barras en U en los extremos, barras verticales solapadas hacia arriba o no, refuerzos de hueco, huecos |

Cada cambio es un paso de deshacer. Un cambio que no se puede construir se rechaza y la barra de estado indica el motivo, por ejemplo: "El hueco no cabe dentro del elemento con su recubrimiento." En el giro de un pilar, la cota superior de una losa, el recubrimiento de una losa o de un muro y la posición y el tamaño de un hueco, un número fuera del intervalo se rechaza con el nombre de su casilla y el intervalo, por ejemplo: "Anchura (mm): escriba un número de 50 a 100000."

Los estribos y cercos son cerrados, con ambos ganchos en una misma esquina; la separación menor cubre al menos la longitud de la zona extrema que usted escribe. Las barras de una viga entran en un pilar de hormigón en sus extremos hasta la cara lejana del pilar menos el recubrimiento; donde no hay pilar, indique la {{ui:Longitud de apoyo en el inicio (mm)}} y la del final.

### Distribuir por una regla

Junto a cada campo de separación, **Distribuir por** dice cómo se colocan las barras a lo ancho (o, para estribos y cercos, en una zona de extremo o en el centro):

- **Separación máxima**: las menos barras con una separación no mayor que el número que escribe. Así se colocaban siempre las barras, de modo que los archivos guardados antes de esto se abren sin cambios.
- **Número fijo**: ese número de barras, repartidas por igual de la primera a la última. Una parrilla necesita al menos dos; una zona puede tener una.
- **Número a una separación**: ese número de barras a la separación escrita desde el inicio. Si no caben, el formulario dice cuántas caben y mientras tanto se usa la separación escrita.
- **Separación libre mínima**: el mayor número de barras que caben con al menos esa separación libre entre ellas (se tiene en cuenta el diámetro de la barra). Si no caben ni dos barras, se usa la separación escrita y un mensaje lo indica.

La línea **Resultado** muestra el número y la separación real, por ejemplo "7 barras a 183 mm". Cuando la losa o la viga cambian de tamaño, el número sigue la regla. Las comprobaciones de separación libre y de separación máxima usan la separación real, y la tabla de doblado muestra el peso de cada marca. La regla se guarda en el archivo solo cuando no es la separación máxima habitual.

**Barras principales de viga.** Las barras superior e inferior de una viga tienen {{ui:Distribuir por}} junto al número: **Número escrito** (como antes), **Separación máxima**, **Número a una separación** o **Separación libre mínima**. Con la separación libre, el número es la mayor cantidad de barras que caben a lo ancho dentro del recubrimiento y los estribos, contando el diámetro de la barra, y **Resultado** muestra por ejemplo "5 barras a 61 mm". Haga la viga más ancha y el número sube; la comprobación de separación libre, la longitud de solape y el peso de la tabla de doblado usan ese número y la separación real. Si no caben ni dos barras, se usa el número escrito y un mensaje lo indica. La regla se guarda solo cuando usted la elige; los archivos antiguos se abren tal como estaban. Un número fijo no aparece aquí: es **Número escrito**.

Con **Separación máxima**, escriba la separación entre centros de barras; se ponen las menos posibles que mantengan esa separación o menos a lo ancho, dentro del recubrimiento y los estribos, repartidas de lado a lado, y **Resultado** muestra por ejemplo "4 barras a 103 mm". Con **Número a una separación**, escriba el número y la separación: las barras quedan a esa distancia, entre centros, con el grupo centrado en el ancho. Si no caben (o solo se pide una), se conserva el número escrito de barras, repartidas a lo ancho, y la lista de comprobaciones dice por qué. Las dos valen para las barras superiores y las inferiores; la comprobación de separación libre, la longitud de solape, el dibujo de la sección y el peso de la tabla de doblado usan las barras tal como quedan colocadas.

## Solapes y anclajes

Las barras más largas que la {{ui:Longitud comercial de barra (mm)}} (12000 para empezar) se cortan en piezas, solapadas. Los {{ui:Solapes de los grupos de barras}} bajo las propiedades del elemento fijan dónde van los solapes (véase "Dónde van los solapes"). La tabla {{ui:Solapes y anclajes}} enumera cada solape y cada anclaje: qué se necesita, con la cláusula y sus términos, y lo que tiene el detalle.

- Una longitud de solape de 0 significa "según sea necesario": la longitud que da el código, redondeada hacia arriba a 25 mm.
- Las barras horizontales de un muro se solapan como barras superiores (ACI 318-19 ψt = 1,3, EN 1992-1-1 mala adherencia), porque tienen más de 300 mm de hormigón fresco debajo.
- En una viga, la pieza solapada va pegada a la otra hacia la mitad del canto, para no chocar con la barra vecina ni con el estribo.
- Escriba su propia longitud de solape para usarla en su lugar. Si es menor que la necesaria, es un problema (véase abajo) y se marca con * en la tabla.
- El anclaje se mide desde la cara de apoyo hasta el extremo de la barra dentro del apoyo. Una viga sin un apoyo conocido lo indica en lugar de comprobarlo.
- Un pilar apoyado en una zapata solapa con las barras de arranque de la zapata, y un pilar sobre otro pilar solapa con las barras de ese pilar: su solape también se comprueba.

### Dónde van los solapes

{{ui:Solapes en un grupo de barras}} ofrece tres patrones. Se aplican a las barras superior e inferior de una viga, a las barras de un pilar y a las barras de una losa o un muro.

- {{ui:A separación igual}}: todas las barras del grupo solapan en las mismas secciones, repartidas por igual a lo largo del tramo (como antes).
- {{ui:Escalonados}}: una de cada dos barras solapa más adelante, a 1.3 longitudes de solape de su vecina, de modo que no solapan a la vez más de la mitad de las barras. La longitud de solape se calcula para esa proporción. En EN 1992-1-1 son ρ1 y α6 de 8.7.3 (la mitad de las barras: α6 = 1.41 en lugar de 1.5). En ACI 318-19 la proporción no cambia la longitud: la clase fijada en Ajustes se mantiene, y la Clase A queda a su elección solo cuando solapa como máximo la mitad de las barras y el acero dispuesto es al menos el doble del necesario (DetailCraft no conoce el acero necesario). La tabla de doblado enumera entonces las dos longitudes de corte con una marca cada una, y el peso cuenta todos los solapes.
- {{ui:En posiciones}}: escriba los lugares de los centros de solape, en milímetros a lo largo del elemento desde su inicio (una viga desde su inicio, un pilar desde su base, una losa o un muro a lo largo de la barra desde el borde). Todas las barras solapan allí. También puede arrastrar un solape: véase abajo. Un lugar fuera de las barras o a menos de un solape de otro no se usa y se lista en las comprobaciones; si las piezas siguen siendo más largas que la longitud comercial, también se lista.

**Arrastrar un solape en la vista.** Seleccione una viga; cada solape muestra un agarre (una bola naranja sobre la barra). Púlselo y arrastre a lo largo de la barra: el solape conserva su longitud y se mueve con el puntero, en pasos de 5 mm. Se detiene, y la línea de estado dice por qué, en una zona sin solapes (para esa capa), en el extremo de la barra o a una longitud de solape del siguiente solape. Hay un agarre por cada barra solapada, sobre la línea de la propia barra; acerque la vista para distinguir las vecinas. Un arrastre mueve solo el solape de esa barra, en un paso de deshacer. Mantenga pulsada {{key:Shift}} para llevar todas las barras de esa capa al lugar al que arrastra; la otra capa no cambia. Solo vigas: los pilares, las losas y los muros conservan una sola lista de lugares para el elemento, que se cambia escribiéndolos. El agarre necesita una vista que no mire de frente a lo largo de la barra.

### Un solape para una sola barra {#a-lap-for-one-bar}

Una viga guarda los lugares de sus solapes por capa (superior, inferior) y por barra. Una barra con lugares propios usa los suyos; si no, usa los de su capa; si no, decide el patrón elegido arriba. Así, una barra que usted arrastró se queda donde la puso cuando cambia el patrón, y las demás de un grupo escalonado se quedan donde estaban.

En {{ui:Posiciones por capa y por barra}} (aparece con {{ui:En posiciones}}, o en cuanto una barra o una capa tiene lugares propios) escriba una lista para las barras superiores o las inferiores, o déjela vacía para usar la lista de arriba. Debajo se lista cada barra con lugares propios, con {{ui:Quitar}}, que la devuelve con su capa; {{ui:Igual para cada barra}} las quita todas en esa capa. Las barras se cuentan a lo ancho de la viga, desde 1.

En una capa donde hay barras con lugares propios, o con {{ui:En posiciones}}, la longitud de cada solape sigue la proporción de barras de la capa solapadas a menos de una longitud de solape de él, y {{ui:Solapes y anclajes}} muestra la proporción cuando es menor del 100 %. En EN 1992-1-1 (8.7.3) una proporción menor da un solape más corto: una barra de cuatro solapada sola cuenta como el 25 %. En ACI 318-19 la proporción no cambia la longitud: se mantiene la clase elegida en Ajustes. Una longitud de solape que usted escribe se usa tal cual.

Si reduce el número de barras, se descartan los lugares de las que ya no existen, y {{ui:Problemas}} dice cuáles. La nota desaparece cuando vuelve a cambiar los lugares de esa capa.

{{ui:Marcar una zona sin solapes}} añade una zona (desde, hasta y las barras que cubre: todas, superiores o inferiores), para el centro de las barras inferiores de una viga o los extremos de un pilar. Los solapes quedan fuera de ella: un solape que toca una zona se mueve al lugar más cercano, en pasos de 25 mm, donde cada pieza sigue dentro de la longitud comercial. Un solape que no puede se lista en las comprobaciones con su lugar y se queda donde estaba. Una zona puede acercar los solapes de dos vecinos a menos de la distancia de escalonamiento.

{{ui:Las barras solapadas se dibujan}} elige {{ui:Lado a lado}} (la pieza solapada queda a un diámetro de barra junto a la otra), {{ui:Una línea, con una marca en cada extremo del solape}} o {{ui:Una línea, con una marca de solape}}. Esto también fija dónde se sitúan las barras en la vista 3D y en el archivo IFC, y las marcas se dibujan en la vista y en el plano de taller; las longitudes de corte y los pesos no cambian.

No cubierto: barras de vigas, losas y muros dobladas hacia un solape (las de pilares sí: vea [Barras de pilar bajo un pilar más estrecho](topic:reinforced-concrete#column-bars-under-a-narrower-column)), acopladores en las barras de los elementos de hormigón, empalmes soldados. Las barras curvas de un [muro curvo](#a-curved-concrete-wall) llevan solapes como las rectas. Una barra colocada a mano admite [ganchos, piezas de extremo y quiebros](topic:reinforced-concrete#ends-cranks-flip-and-split), y tiene sus propios solapes, sea recta, doblada o curvada: vea [Solapes en barras colocadas](topic:reinforced-concrete#laps-on-placed-bars).

**ACI 318-19** (SI): barras rectas en tracción 25.4.2.3 (la tabla, con ψt, ψe, ψg, λ), ganchos estándar 25.4.3.1 ([sus dos factores](topic:reinforced-concrete#the-two-factors-of-a-hook) según la tabla 25.4.3.2), barras en compresión 25.4.9.2, solapes en tracción 25.5.2.1 (Clase B, o Clase A en los ajustes), solapes en compresión 25.5.5.1 (con fy mayor de 550 MPa, no menos que el solape en tracción).

**EN 1992-1-1**: anclaje 8.4.4 con fbd de 8.4.2 (adherencia buena o mala), solapes 8.7.3 con α6 para cada barra solapada en una sección. γc, γs y αct empiezan con los valores recomendados; establezca los de su anexo nacional.

### Los dos factores de un gancho {#the-two-factors-of-a-hook}

La longitud que una barra con gancho necesita dentro de su apoyo depende de dos factores. {{ui:Factor de gancho ψr}} y {{ui:Factor de gancho ψo}}, en los ajustes de la pestaña {{ui:Hormigón}}, dicen cómo se halla cada uno:

- {{ui:según el dibujo}}: ψr es 1.0 cuando las barras con gancho están a seis diámetros o más entre ejes; si no, 1.6. ψo es 1.0 cuando el gancho termina dentro de los cercos de un pilar de hormigón del modelo con 60 mm o más de recubrimiento a su lado, o con seis diámetros de recubrimiento a su lado, estén donde estén los cercos; si no, 1.25. Dentro de los cercos quiere decir por todos los lados: un gancho que queda en el recubrimiento de la cara opuesta está fuera de ellos. Los proyectos nuevos empiezan así.
- {{ui:1,0, puesto a mano}}: es decisión del ingeniero. La comprobación dice que no se ha medido.
- {{ui:el valor mayor, 1.6}} (1.25 en ψo): lo que tienen los proyectos de antes, hasta que usted lo cambie.

Antes de cambiar las longitudes de las vigas que ya están en el proyecto, DetailCraft las enumera con la longitud que se pedía y la que se pediría. Las barras no se mueven. La tabla {{ui:Solapes y anclajes}}, junto a cada viga, dice qué se ha medido. Ejemplo: una viga de 300 mm de ancho con dos barras #6 arriba, 28 MPa, en un pilar de 400 × 400: las barras están a 182 mm y tienen 99.5 mm a su lado, así que el gancho necesita 249 mm, no 497, y tiene 350.

Las barras mayores que la #11 (H32) conservan siempre los valores mayores. Los cercos alrededor de los ganchos dentro del nudo, otro camino a ψr 1.0, no se cuentan, aunque el nudo los tenga. ACI 318-25 trae otra fórmula para los ganchos, que aquí no se usa.

## Paneles de malla

La capa inferior o superior de una losa, y la cara próxima o lejana de un muro, pueden llevar paneles de malla electrosoldada en lugar de barras. Bajo el elemento seleccionado, elija {{ui:Malla}} en {{ui:Armado}} para la capa. Las barras de la capa no se generan mientras está la malla; elija {{ui:Barras}} otra vez y vuelven.

Escriba el panel: el diámetro y el paso de los alambres a lo largo y a lo ancho, su longitud y ancho, cuánto sobresale cada juego de alambres más allá del último alambre del otro juego, y qué alambres quedan más cerca de la cara. Los valores empiezan como ejemplos sencillos (alambres de 8 mm cada 200 mm en ambos sentidos, un panel de 4800 por 2400 mm, solapes de 250 mm). Ajústelos al panel y a los solapes que haya elegido su ingeniero: DetailCraft no tiene una tabla de paneles estándar ni aplica ninguna regla de código al solape, así que lo que escribe es lo que se coloca. {{ui:Guardar como}} guarda un tipo de panel con la estructura para la próxima capa; {{ui:Eliminar}} lo elimina.

Los paneles se colocan desde la {{ui:Esquina de inicio}} en filas, cada uno solapado con el anterior por el solape a lo largo y a lo ancho. Se cortan en el borde del hormigón menos el recubrimiento. Un hueco dentro de un panel se recorta de él y el panel queda de una pieza; uno que lo cruza por completo deja dos piezas, y una pieza más estrecha que un paso de alambre se omite (la pestaña dice cuántas). {{ui:Cada segunda fila empieza con medio panel}} escalona las juntas; {{ui:Desplazamiento de todos los paneles}} mueve todos los paneles, y los bordes se vuelven a cortar. El centro del alambre exterior queda a un recubrimiento más la mitad de su diámetro de la cara, y el alambre interior queda contra él.

La planta bajo el formulario muestra el contorno de cada panel, una diagonal y su marca: M1 para un panel completo, M1a, M1b para los tamaños cortados. Haga clic en un panel para {{ui:Mover}}lo una distancia escrita o {{ui:Quitar}}lo; {{ui:Volver a colocar}} devuelve un panel quitado. Cada cambio es un paso de deshacer. La vista 3D dibuja cada alambre como una línea fina, o solo el contorno de cada panel por encima de 500 paneles.

{{ui:Paneles de malla a pedir}} enumera los paneles completos y las piezas cortadas por tamaño con la cantidad, la superficie colocada, la superficie comprada (cada pieza sale de un panel entero; los recortes no se reutilizan) y el peso de los alambres colocados a 7,850 kg/m³. {{ui:Lista de malla como CSV}} o {{ui:Salida}} › {{ui:Más}} › {{ui:Lista de malla (CSV)}} la guarda como archivo de hoja de cálculo. El plano de taller de la losa o el muro muestra los paneles con sus marcas, los solapes acotados una vez a lo largo y una vez a lo ancho, y el recubrimiento. La tabla de doblado no enumera la malla.

La comprobación de recubrimiento lee la malla en su cara y en los bordes y nombra la capa. Las comprobaciones de separación y solape del código de diseño no se aplican a la malla: los solapes quedan como se escriben. No cubierto: muros con la parte superior inclinada, losas con pendiente, malla y jaulas dobladas, malla en vigas, pilares y zapatas, malla en la exportación IFC (los paneles se omiten).

### Malla en una losa por puntos {#mesh-in-a-slab-by-points}

El formulario y la lista son los mismos. Cada panel se corta a lo largo de los lados de la losa, inclinados o no, y alrededor de sus huecos, menos el recubrimiento. Cada forma de pieza cortada tiene su propia marca, y el plano muestra cada pieza con su diagonal y su marca. La capa superior va con líneas discontinuas. Con malla en las dos capas, sus marcas y solapes dicen además "sup.".

- **No se añaden alambres ni barras a lo largo de un corte**, ni alrededor de un hueco en la malla. Las comprobaciones lo dicen. Añádalos si su ingeniero los pide.
- Una pieza más estrecha que un paso de alambre se omite, y las comprobaciones dan su área.
- Si un panel queda en varias piezas, se compra una sola vez.
- Los paneles que quitó o movió siguen siendo los mismos cuando cambia una esquina. Si la losa queda más larga o más ancha, revíselos: los paneles se cuentan desde sus bordes.
- En un papel pequeño puede no haber sitio para las marcas de los trozos pequeños. Una nota en el plano dice cuántos van sin ella; un papel mayor las muestra.
- Sobre [chapa colaborante](topic:deck) la malla va solo en la capa superior. Si quedara por debajo de la parte alta de los nervios, una comprobación dice cuánto.
- Una losa de una versión anterior que tenía malla elegida antes de dibujarse por puntos conserva sus barras hasta que pulse {{ui:Colocar la malla}}.

Un proyecto con esta malla necesita esta versión.

## Vigas en los pilares {#beams-at-the-columns}

{{ui:Vigas en los pilares}}, en {{ui:Norma de cálculo y materiales}} de la pestaña {{ui:Hormigón}}, dice qué hacen las barras donde una viga pasa por un pilar o se cruza con otra viga. Los proyectos nuevos lo traen puesto. Un proyecto que ya existe conserva sus barras hasta que usted elija: entonces una ventana dice qué vigas cambian, cuánto, cuántos cercos quedan, qué comprobaciones cambian y cuántas marcas cambian. Nada cambia hasta que usted acepta, y se puede deshacer.

**Cercos.** Paran en las dos caras de cada pilar por el que pasa la viga, y cada vano libre tiene sus zonas de extremo, con el primer cerco a la distancia de la cara que usted puso. Un tramo en el que no caben dos lleva un solo cerco, y si no cabe ninguno las comprobaciones lo dicen. El plano de la viga acota cada vano. Se toma que la viga pasa por un pilar cuando:

- el pilar va desde abajo de la viga hasta la cara superior de la viga, y la viga sigue más allá de las dos caras;
- al menos dos tercios del ancho de la viga quedan sobre él, y la línea del centro de la viga cruza su cuerpo, no solo una esquina;
- hay algo que lo sostiene: el pilar o la zapata de abajo.

En cualquier otro caso los cercos siguen, y las comprobaciones de la viga dicen por qué. Una viga que empieza o termina dentro de un pilar se trata como antes. Un muro no se toma como pilar.

**Vigas que se cruzan.** Las barras de dos vigas no pueden ocupar el mismo lugar dentro de un pilar. Arriba, las barras de una viga van por debajo de las de la otra. Si una viga tiene más canto, o su cara superior está más alta, sus barras se quedan arriba. Entre vigas iguales se quedan arriba las que van en X, o las que van en Y si usted lo elige. Abajo es al revés: las barras de una viga van por encima de las de la otra. Una barra es recta, así que cambia de nivel en toda su longitud, y los cercos quedan más cortos. Para decidirlo en una viga, selecciónela y use {{ui:Donde se cruza con otra viga}}.

**Donde los niveles no coinciden.** Solo se mueven las barras superiores respecto a las superiores, y las inferiores respecto a las inferiores. Las inferiores de una viga todavía pueden quedar en el mismo lugar que las superiores de otra que está a un nivel más bajo, y las de piel en el de cualquier barra de la otra viga. Por esas no se mueve nada: las comprobaciones de las dos vigas advierten, con los nombres, qué barras son y por cuántos mm. Cambie el nivel, el canto o el recubrimiento de una de las vigas, o cuántas barras de piel lleva, o pregunte al ingeniero qué barras pueden parar o doblarse ahí.

**Barras de vigas junto a las de pilares.** Con {{ui:Barras de vigas junto a las de pilares}} puesto, una barra de viga que toparía con una barra vertical de un pilar se desplaza a un lado, lo menos posible, hasta dejar {{ui:Espacio libre a las barras del pilar, mm}}. Empieza en 5 mm. Ese dato es suyo, por las corrugas y las tolerancias: la norma no da ninguno. Los proyectos nuevos lo traen puesto; en uno anterior, elíjalo, y la ventana dice primero qué barras se desplazan y cuánto. Tres cosas no cambian nunca: las barras de esquina, que sostienen los dobleces de los cercos; la distancia libre que pide la norma entre las barras de una capa (ACI 318-19 25.2.1, lo mayor entre 25 mm y la barra); y, con ACI 318-19, la separación máxima de la tabla 24.3.2. Ejemplo: una viga de 300 mm con tres #7 abajo, sobre pilares de 400 con tres #8 en cada cara. La barra de en medio se desplaza 28.8 mm, y quedan 38.3 mm hasta la siguiente. Si no cabe todo el espacio libre que pide, pero sí uno menor, la barra pasa con el mayor que haya, y las comprobaciones dicen cuánto. Las comprobaciones lo dicen, y el plano de la viga da el lugar de cada barra desde el lado izquierdo de la sección. Como las barras quedan más juntas de un lado, un solape o una patilla puede pedir más longitud: la ventana lo dice antes de que usted acepte.

**Lo que todavía ocupa el mismo lugar.** Donde ningún lugar sirve, no se mueve nada, y las comprobaciones de los dos elementos dicen qué barras, con qué elemento, cuántos mm y qué hay que decidir:

- una barra de esquina contra una del pilar: cambie el ancho o el recubrimiento de la viga, o las barras del pilar;
- una barra entre ellas sin espacio: haga más ancha la viga, o use menos barras. Si lo que lo impide es la separación máxima de la tabla 24.3.2, la comprobación lo dice: use más barras, no menos;
- las barras de piel, y las patillas de arriba de las barras del pilar contra las de arriba de la viga: pregunte al ingeniero;
- las barras de piel que atraviesan las patillas de 90° de su propia viga, en sus extremos: pregunte al ingeniero si pueden terminar antes de la patilla o pasar por dentro de ella. El programa todavía no las dibuja así;
- dos vigas en una misma línea que terminan en el mismo pilar: sus barras llegan al lado opuesto en las mismas esquinas. Si deben seguir de largo, haga una sola viga: borre una y lleve el extremo de la otra hasta el último pilar.

La [comprobación de interferencias](topic:clash-check) tiene entonces una regla más, armaduras contra armaduras, que las pone en lista una a una, con su marca, y va a cada una. En un proyecto anterior con reglas propias, añada usted esa regla.

**Qué cambia en las comprobaciones.** Una viga cuyas barras se movieron tiene menos canto útil. Una viga de 600 mm con 40 mm de recubrimiento, cercos #3 y barras #6 arriba tiene 541 mm arriba; por debajo de otras barras #6 tiene 522 mm. Las comprobaciones dicen las dos cifras, y la separación de los cercos va por el menor de los dos cantos. Dígaselo a su ingeniero: la resistencia de la viga no se comprueba en esta pestaña.

Donde un solape cae dentro de un pilar no hay cercos alrededor, así que con ACI 318-19 los solapes de esa cara pueden ser más largos. Las comprobaciones lo dicen. Es mejor mover el solape: vea [Dónde van los solapes](topic:reinforced-concrete#where-the-laps-go).

**Cercos del pilar dentro del nudo.** {{ui:Cercos de pilar dentro de los nudos con vigas}} dice qué hacen los cercos de un pilar donde le llegan vigas. Con {{ui:en todos los nudos}}, que traen los proyectos nuevos, cada altura libre tiene sus propias zonas de extremo y el nudo lleva sus propios cercos: a no más de 200 mm, al menos dos dentro del canto de la viga de menor canto (ACI 318-19 15.3.1.3 y 15.3.1.4), y a alturas donde pasan libres de las barras de las vigas. Si no hay tal altura, se dibujan a distancias iguales y las comprobaciones lo advierten. Ejemplo: una viga de 600 mm de canto lleva tres cercos dentro del nudo, a 175 mm. El plano del pilar acota cada altura libre y cada nudo, y dice cuántos cercos lleva el nudo; si no están a distancias iguales, da la mayor con ≤ y la altura de cada uno en las notas.

Donde el pilar termina en el nudo, como bajo una cubierta, ningún cerco queda en el recubrimiento de su extremo superior ni más arriba de donde las barras empiezan a doblarse en sus ganchos: ahí no sujetaría nada. El mismo recubrimiento se guarda donde un pilar más estrecho se apoya en este y deja su borde descubierto. Si bajo esa altura no caben dos cercos en la viga de menor canto, las comprobaciones lo dicen y el nudo no cumple; si sobre el último queda más que la separación entre cercos, dicen cuánto.

La norma permite un nudo sin cercos solo cuando se cumplen tres cosas: las vigas lo confinan por sus cuatro lados, el pórtico no es parte de lo que resiste sismos y el edificio no está en la categoría sísmica D, E ni F (15.3.1.1). DetailCraft solo puede ver la primera. Al elegir {{ui:no donde las vigas confinan el nudo por sus cuatro lados}} usted declara las otras dos; si no está seguro de ambas, pregunte al ingeniero. Una viga confina un lado cuando cubre tres cuartos de él, sigue más allá del pilar al menos su propio canto, lo atraviesa sin terminar en él y tiene las barras y los cercos mínimos (15.2.8). Donde alguna no cumple, el nudo conserva sus cercos y las comprobaciones dicen por qué. Sin cercos en el nudo, el último de abajo queda a no más de 75 mm bajo la armadura más baja de la viga de menor canto (10.7.6.2.2).

No se comprueba: la resistencia del nudo, los cercos y estribos contra las barras de otro elemento (se atan donde quepan), los solapes de un pilar contra las esperas o el pilar de abajo, el tamaño del árido, que 25.2.1 también pide, las vigas que no están a nivel, ni las vigas que se cruzan donde no hay pilar. Las vigas que se cruzan a un ángulo que no es de 90° se dejan como están, con una advertencia.

## Vigas de pórticos de momentos {#beams-of-moment-frames}

La clase de pórtico la dice el ingeniero, en {{ui:Pórtico de momentos del que forman parte los pilares y las vigas (ACI 318, capítulo 18)}} de la pestaña {{ui:Hormigón}}, o para una viga en {{ui:Pórtico de momentos}}. El programa nunca la elige, y decirla no cambia ninguna barra. Las comprobaciones de la viga miran entonces más cosas, todas medidas en las barras tal como se dibujan:

| Qué | Pórtico intermedio | Pórtico especial |
| --- | --- | --- |
| Barras a todo lo largo, arriba y abajo | 2 en cada cara (18.4.2.1) | 2 en cada cara, y el acero mínimo en las dos (18.6.3.1) |
| Zonas extremas | 2 h desde cada cara (18.4.2.4) | 2 h desde cada cara (18.6.4.1) |
| Estribos en las zonas | d/4, 8 db de la barra menor, 24 db del estribo, 300 mm | d/4, 150 mm, 6 db con Grado 420 o 5 db con Grado 550 (18.6.4.4) |
| Primer estribo | a 50 mm de la cara | a 50 mm de la cara |
| Entre las zonas | d/2 (18.4.2.5) | d/2 (18.6.4.6) |
| Ganchos de los estribos | 135° | 135° |
| Solapes | sin límite aquí | fuera de los nudos y de 2 h a sus lados, con estribos a d/4 o 100 mm (18.6.3.3) |
| Tamaño | sin límite aquí | luz libre 4 d, ancho, y cuánto sobresale del pilar (18.6.2.1) |
| Acero máximo, barras sujetas | sin límite aquí | 2,5 % o 2 % (18.6.3.1), y esquinas o cercos suplementarios (18.6.4.2) |
| Resistencias en las caras | abajo 1/3 de arriba, 1/5 en cualquier lugar (18.4.2.2) | abajo 1/2 de arriba, 1/4 en cualquier lugar (18.6.3.2) |

Por ejemplo, una viga de 300 × 600 mm con 3 #7 abajo, 2 #6 arriba, recubrimiento de 40 mm y estribos #3 necesita zonas de 1200 mm. En un pórtico especial sus estribos van ahí a no más de 114,3 mm, 6 veces la #6, así que 125 mm no cumple; en un pórtico intermedio el límite es 134,8 mm, un cuarto del canto útil, y 125 mm basta.

Las zonas empiezan en las caras de lo que sostiene la viga en el modelo: pilares, muros, pedestales de zapatas y otras vigas en las que termina o se apoya. Un pilar que está sobre la viga no la sostiene, tampoco en su extremo, y uno que está solo en parte debajo de ella, bajo menos de dos tercios de su ancho, no se toma como apoyo: la comprobación nombra ambos casos. Donde descansa en otra viga la comprobación lo dice, porque las vigas de un pórtico especial llegan a pilares. Un extremo que nada sostiene se toma como el extremo libre de un voladizo, sin zona ahí, y también se dice. Donde nada sostiene la viga, o dos vigas se cruzan sin pilar, la comprobación dice qué no se sabe.

Dos botones cambian la viga, cada uno como un solo paso que se puede deshacer, después de decir qué cambiaría y qué fallaría entonces:

- {{ui:Poner estas zonas…}} cambia los ganchos, las zonas y las separaciones de los estribos, y la longitud de apoyo donde un muro, un pedestal o una viga sostiene un extremo. Donde hay solapes entre las zonas de un pórtico especial, lleva los estribos de todo ese tramo a 100 mm o menos, y también los de las zonas extremas si un solape entra en ellas. {{ui:Poner las zonas en todas las vigas…}} lo hace en todas las vigas de un pórtico intermedio o especial. Sobre pilares dentro del largo de la viga, las zonas empiezan en las caras solo donde {{ui:Vigas en los pilares}} hace que los estribos paren ahí; eso lo elige usted y el botón solo se lo dice. Antes de que acepte, nombra también las otras vigas y pilares que siguen sin cumplir comprobaciones del pórtico.
- {{ui:Sacar los solapes de nudos y zonas…}} es para pórticos especiales. Marca los lugares sin solapes y, donde los pasos iguales no caben entre ellos, escribe los lugares de los solapes. Dice que no donde un solape no cabe.

Las resistencias en las caras se calculan solo con las barras de la viga. Con una losa en el modelo sobre la viga o contra su costado, o con barras de arriba o de abajo que no consta que estén ancladas, aparecen como no comprobadas. La fuerza axial se pide en {{ui:Mayor compresión axial con sismo, Pu (kN)}}: sin ella, esa comprobación queda abierta.

:::warning
No se comprueba, y siempre se dice: el cortante que producen las resistencias de los extremos, los nudos y cómo entran en ellos las barras, los lugares lejos de los extremos donde la viga podría plastificar, y que el acero sea ASTM A706. En las vigas no se dibujan más ramas que las dos del estribo, así que una viga de pórtico especial con cuatro barras o más en una cara no cumple la comprobación de barras sujetas. Dos límites de ACI 318-25 son más estrictos, el ancho y cuánto sobresale la viga del pilar: una nota lo dice donde solo se cumple una edición. Con el Eurocódigo 2 no se comprueba nada de esto. El diseño lo firma un ingeniero.
:::

## Barras de pilar bajo un pilar más estrecho {#column-bars-under-a-narrower-column}

Donde un pilar se apoya en otro más ancho, las barras del de abajo tienen que entrar para solapar con las de arriba. {{ui:Barras de pilar bajo un pilar más estrecho}}, en {{ui:Norma de cálculo y materiales}}, dice cómo. Con {{ui:dobladas hacia el solape con las de arriba}}, que traen los proyectos nuevos, cada barra se dobla dos veces: entra inclinada y sigue recta, junto a su barra del pilar de arriba y por su lado interior. Un proyecto que ya existe conserva sus barras rectas hasta que usted elija. Una ventana nombra antes los pilares que cambiarían, aquellos cuyas barras no se pueden doblar y las marcas que serían de otras barras.

- **Pendiente.** Nunca más de 1 en 6 (ACI 318-19 10.7.4.1). Una barra de esquina entra en los dos sentidos, así que se desplaza más que una del centro de una cara; todas las del pilar toman la longitud de la que más se desplaza, y así los doblados quedan a dos alturas. Ejemplo: 400 mm bajo 300 mm, barras #8, cercos #3, 40 mm de recubrimiento. La barra del centro de una cara se desplaza 75,4 mm y la de esquina 96,1 mm, así que todas se inclinan en 577 mm de altura.
- **Dónde van los doblados.** El de arriba queda según {{ui:Doblado superior, mm bajo la cabeza del pilar}}: 50 mm al comenzar. La norma no dice dónde, así que la cifra es suya. Cuanto más abajo, más barras de las vigas puede encontrar: lea después las comprobaciones de las vigas.
- **Cercos.** Entre los doblados cada cerco tiene la medida de su altura, para sujetar ahí las barras de esquina, y lleva marca propia; el plano da su altura junto a la marca. Si las barras salen hacia una cara y dejan a los cercos menos hormigón que el recubrimiento del pilar, las comprobaciones dicen cuánto. Hay uno a no más de 150 mm de cada doblado (10.7.6.4.2). Deben resistir una vez y media la parte horizontal de la fuerza en las barras; DetailCraft no conoce esa fuerza, así que no se comprueba: pregunte al ingeniero.
- **En las listas.** La forma es Z: A, B y C son sus tres tramos, medidos sobre el eje de la barra de doblado a doblado, y D lo que un extremo se aparta de la línea del otro. D tiene su columna en la tabla de doblado, en su CSV y en la hoja de doblado, solo cuando hay una barra de esta forma.

**Cuándo no se doblan.** Suben rectas, y las comprobaciones de los dos pilares lo dicen con las cifras:

- una cara está desalineada 75 mm o más: la norma no permite barras dobladas (10.7.4.2). Hacen falta barras de espera aparte, y las da el ingeniero; DetailCraft no las dibuja;
- los dos pilares tienen distinto número de barras, o uno está girado, o el de arriba sobresale de una cara del de abajo, o hay dos pilares sobre uno;
- el doblado no cabe entre el solape del pie del pilar y su cabeza, o entre las barras del solape quedaría menos del espacio libre mínimo (25.5.1.2).

Un pilar igual de ancho que el de arriba conserva sus barras rectas, dibujadas en el mismo lugar que aquellas con que solapan, y sus comprobaciones lo dicen. Para doblarlas un diámetro hacia dentro, o para dejar un pilar como está, selecciónelo y use {{ui:Dobladas hacia el solape de arriba}}.

Con el Eurocódigo 2 las cifras siguen siendo las del ACI 318, y las comprobaciones lo dicen: no se comprueba lo que pide aquí el Eurocódigo 2.

## Dividir pilares de hormigón {#split-concrete-columns}

Un pilar alto se puede convertir en varios, uno sobre otro, todos de la altura que usted indique.

1. Seleccione uno o varios pilares de hormigón. El formulario {{ui:Dividir pilares de hormigón}} está en {{ui:Propiedades}}; {{ui:Dividir…}}, en {{ui:Editar}} › {{ui:Más}}, le lleva a él.
2. Escriba la {{ui:Longitud de cada pieza (mm)}}. Se mide desde el pie hacia arriba.
3. En {{ui:El sobrante va}} elija {{ui:Arriba}}, {{ui:Al pie}} o {{ui:Repartido por igual, al pie y arriba}}.
4. Lea en qué queda cada pilar y cuánto mide el solape sobre cada junta, y elija {{ui:Dividir}}. Es un único paso de deshacer.

Si también hay elementos de acero seleccionados, el formulario es el del acero: elija ahí {{ui:Cada cierta longitud}} y deje la separación a 0 ([Dividir](topic:select-and-change#split)).

- **Barras.** Las de cada pieza suben a la pieza de arriba y se solapan ahí, con el solape que el programa calcula para cualquier pilar que está sobre otro. Un pilar de 12000 mm cortado cada 3000 da cuatro de 3000 y tres juntas. Lleva más acero que el pilar entero, y las barras cambian de longitud y de marca. Si usted escribió un solape menor que el necesario, el formulario lo dice antes de dividir.
- **Lo que se conserva.** La primera pieza conserva el nombre; las demás no tienen hasta que usted se lo dé. La última conserva lo que hacían las barras en la cabeza. Una ménsula va con la pieza en la que está.

Un pilar queda entero, y el formulario dice por qué, cuando:

- un corte quedaría dentro de una viga o una losa, o en su cara inferior, también si la losa coge solo una parte del pilar. En su cara superior sí se permite: dé una longitud que lleve la junta ahí;
- un corte pasaría por una ménsula;
- una pieza mediría menos de 300 mm de alto, o no llegaría para el solape que sube desde abajo;
- sus barras vinieron de un archivo, o tiene barras colocadas a mano;
- tiene solapes en posiciones escritas por usted, o zonas sin solapes. En {{ui:Solapes de los grupos de barras}} elija otra opción, por ejemplo {{ui:A separación igual}}, y quite las zonas.

:::warning
Revise después las {{ui:Comprobaciones}} de las piezas. El solape queda al pie de cada pieza, y en un pilar de un pórtico especial de momentos un solape a nivel del suelo nunca cumple: consulte [Pilares de pórticos de momentos](topic:concrete-column-reinforcement#columns-of-moment-frames). El ingeniero decide dónde puede llevar junta un pilar.
:::

Las vigas de hormigón no se dividen: el programa no tiene una junta con barras que pasen de una viga a la otra. Solo por sus barras, una viga larga no lo necesita, porque las que superan la longitud comercial ya se solapan dentro de ella.

## Barras colocadas a mano, y juegos a lo largo de un trazado {#bars-placed-by-hand-and-sets-along-a-path}

Elija {{ui:Colocar barra}} en la pestaña {{ui:Hormigón}}. En el panel de la derecha elija el tamaño de barra y la forma, escriba sus ramas (el dibujo las nombra como las columnas de la lista de barras; véase [Referencia de armadura](topic:rebar-reference#shapes)) y el recubrimiento libre.

1. **Colocar.** Haga clic en una cara de un elemento de hormigón: la barra queda en el plano de esa cara, metida hacia dentro el recubrimiento más media barra. Un clic fuera del hormigón usa el nivel o el plano de rejilla elegido en {{ui:Dibujar sobre}}. Se ajusta a nodos, esquinas y bordes de hormigón y extremos de barra.
2. **Girar.** Mueva el puntero para girar la barra en pasos de 15°, o escriba el ángulo. Haga clic, pulse {{key:Enter}} o elija {{ui:Fijar barra}}.

Una barra de {{ui:Cualquier otro doblez}} se dibuja punto por punto sobre una cara o un plano; {{key:Enter}} la crea y {{key:Backspace}} quita el último punto. Un nodo al que se ajusta por encima o por debajo de la primera cara conserva su lugar en el espacio, así que la barra puede salirse de un plano.

### Barras curvadas y fuera de un plano {#curved-bars-and-bars-out-of-one-plane}

Con {{ui:Cualquier otro doblez}} elegido también puede escribir la barra, un punto en cada línea como `x, y, z, radio` en los ejes del modelo, y elegir {{ui:Crear barra}}. Los puntos están donde se cortarían las ramas rectas. `z` y el radio se pueden omitir, y `@` cuenta desde el punto anterior. El radio se mide hasta el eje de la barra; sin él, la esquina toma el doblez mínimo del tamaño de barra. Un radio grande hace una curva larga: una barra con 3000 mm rectos, un radio de 4000 mm que gira 60° y otros 3000 mm rectos se escribe `0, 0, 0`, luego `5309.4, 0, 0, 4000` y luego `7964.1, 4598.1, 0`. Se rechaza una barra que gira medio círculo o más en un solo punto: dé dos esquinas a ese doblez.

En {{ui:Propiedades}} los mismos puntos aparecen en los ejes propios de la barra, con la tercera coordenada y el radio donde los tiene. Arrastre el agarre naranja de un punto para mover ese punto; se mueve en el plano que más de frente le queda, así que gire la vista para moverlo en otra dirección. El agarre del primer punto mueve toda la barra. Un radio menor que el doblez mínimo del tamaño se acepta y se indica en Propiedades.

### Un juego a lo largo de un trazado {#a-set-along-a-path}

Seleccione una barra colocada y elija {{ui:A lo largo de un trazado}}. Haga clic en los puntos del trazado, o escríbalos como `x, y, z` (`@dx, dy, dz` cuenta desde el punto anterior), y elija la regla: separación máxima, número fijo, número a una separación o separación libre mínima. Todas las barras y su número se ven antes de elegir {{ui:Crear juego}} o pulsar {{key:Enter}}.

Cada barra queda perpendicular al trazado y gira con él. En una esquina ninguna queda a menos de media separación, salvo que la regla ponga una en la propia esquina (entonces toma el plano bisector). Con una separación máxima se añade una barra cuando hace falta para que no haya dos vecinas más separadas de lo que usted escribió. {{ui:Libre al inicio}} y {{ui:Libre al final}} acortan el tramo; {{ui:Lado del trazado}} pasa las barras al otro lado.

### Cambiarlas {#changing-them}

Seleccione una barra o un juego. {{ui:Propiedades}} contiene la marca, el tamaño, la forma, las ramas, el giro, el lugar o los puntos del trazado y la regla, y muestra el número de barras, la longitud de corte, la longitud total y el peso. Arrastre los agarres naranjas para mover un punto del trazado, o el lugar y el giro de una barra suelta. {{ui:Mover}}, girar, reflejar, copiar y {{ui:Borrar}} funcionan como con las demás piezas, y cada cambio es un paso de deshacer.

Las barras colocadas aparecen en la lista de barras, en su CSV, en las hojas de doblado y en la exportación IFC, donde un juego es un solo grupo; DetailCraft vuelve a leer su propia exportación como barras colocadas. Un modelo que las contiene no se puede abrir con un DetailCraft anterior, que lo dice; un modelo con una barra curvada o fuera de un plano necesita un DetailCraft aún más nuevo. No se comprueba su recubrimiento ni su separación, y solo llevan solapes cuando usted lo pide.

### Extremos, quiebros, Invertir y Dividir {#ends-cranks-flip-and-split}

Seleccione una barra colocada o un juego: están en {{ui:Propiedades}}, en {{ui:Extremos}}, {{ui:Quiebros}} y {{ui:Dividir un juego}}, con los botones {{ui:Invertir}} y {{ui:Cambiar de lado}} entre ellos. Un cerco cerrado ya tiene sus ganchos y no admite extremos ni quiebros.

**Extremos.** {{ui:Inicio}} y {{ui:Final}} admiten cada uno {{ui:Sin nada}}, {{ui:Gancho}}, {{ui:Roscado}}, {{ui:Acoplador}} o {{ui:Con cabeza}}. Un gancho es de 90, 135 o 180 grados. Su doblez empieza donde terminaba la barra, con el radio de doblez de su tamaño, así que las ramas que escribió quedan igual y el doblez y la cola se suman a la longitud de corte; el panel dice cuánto. Gira hacia la rama siguiente en una barra doblada, y hacia un lado en una recta ({{ui:Cambiar de lado}} lo cambia). La cola sale de la tabla de tamaños donde la tiene: barras principales de ACI 318-19 a 90 y 180 grados. Para 135 grados, y para EN 1992-1-1, la tabla no la tiene: escriba la cola. Mientras no lo haga, el doblez se dibuja sin cola y la longitud de corte no incluye ninguna.

**Piezas de extremo.** Un extremo roscado (una longitud marcada), un acoplador (un manguito) y un extremo con cabeza (una placa cuadrada) toman las medidas que usted escribe. No hay medidas de ningún fabricante incorporadas: una medida en blanco se dibuja a partir del diámetro de la barra y aparece como "?" en la lista. Una pieza no cambia la longitud de corte salvo que escriba un {{ui:Margen de la longitud de corte (mm)}} (con un menos, para restar). La lista, su CSV y las hojas de doblado cuentan las piezas en filas propias, una por cada tipo, tamaño de barra y juego de medidas.

**Quiebros.** {{ui:Añadir un quiebro}} pone dos dobleces opuestos, con el radio de doblez de la barra, que la desplazan de lado el {{ui:Desplazamiento (mm)}} a lo largo de la {{ui:Longitud (mm)}}; el resto sigue paralelo. {{ui:A, desde el inicio (mm)}} lo sitúa, y también el agarre sobre la barra. Un quiebro debe quedar en un tramo recto, separado de los demás dobleces y de los extremos. Su inclinación no puede pasar de 1 en 6 (una regla de detallado habitual que DetailCraft aplica) salvo que marque {{ui:Permitir más inclinación que 1 en 6}}. Los quiebros pueden desplazar en el plano de la barra o perpendicularmente a él. Un quiebro nuevo empieza con un desplazamiento del doble del diámetro de la barra en diez veces esa longitud (una inclinación de 1 en 10), a 1000 mm del inicio donde hay sitio; cambie sus números a lo que necesite. Una barra admite 8 quiebros como máximo.

Los dobleces de un quiebro cuentan como dobleces para los solapes: un solape se mantiene a la misma distancia de ellos que de cualquier doblez. Para quebrar una barra de un solape de modo que quede al lado de la otra, ponga un desplazamiento de más o menos un diámetro de barra, sitúe el quiebro justo antes del solape y marque {{ui:En un solape: solo se quiebra el tramo anterior}}. El otro tramo se queda entonces en la línea, y a los tramos de ese solape no se les suma el desplazamiento del dibujo lado a lado.

**Invertir y Cambiar de lado.** {{ui:Invertir}} intercambia el inicio y el final: los ganchos y las piezas pasan al otro extremo, mientras la barra, sus quiebros y sus solapes se quedan donde están. {{ui:Cambiar de lado}} pasa una barra doblada al otro lado de su línea. Los dos funcionan en una barra o en todo un juego y son un paso de deshacer.

**Dividir un juego.** Escriba el número de la barra en {{ui:El segundo juego empieza en la barra}}, o una distancia en {{ui:o en un punto del trazado (mm)}}, y elija {{ui:Dividir un juego}}. El juego se convierte en dos. No se mueve ninguna barra ni ningún solape, y después cada juego se edita por separado. Cuando una mitad no se puede describir con la regla que tenía, su regla dice {{ui:Lugares conservados de la división}} hasta que elija otra. Deshacer los vuelve a unir.

**Planos e IFC.** Los ganchos y los quiebros forman parte de la línea de la barra en todas las vistas, en los planos y en el archivo IFC. Una barra con extremos o quiebros tiene filas propias en la lista, con su forma dibujada. En el archivo IFC cada pieza es un elemento propio, vinculado a su barra, con las medidas escritas como propiedades; DetailCraft las vuelve a leer con la barra. Un modelo que usa algo de esto necesita un DetailCraft más nuevo.

### Solapes en barras colocadas {#laps-on-placed-bars}

Una barra colocada o un juego más largos que la {{ui:Longitud comercial de barra (mm)}} se pueden cortar y solapar, sea cual sea su forma. Selecciónelos y ponga {{ui:Solapes}} en {{ui:Se calcula}} o {{ui:A mano}}; {{ui:Ninguno}} la deja de una pieza, como nace una barra nueva.

**Dónde puede ir un solape.** Un solape va en un tramo recto, o en una curva cuyo radio sea al menos el número de diámetros de barra de {{ui:Solapes en curvas desde un radio de (diámetros de barra)}} (20 al empezar), en parte o por completo. Se mantiene lejos de todo doblez más cerrado el número de diámetros de {{ui:Sin solapes a menos de (diámetros de barra) de un doblez}} (5 al empezar). No se usa la regla de ninguna norma para solapes en barras curvadas: la longitud de solape es la de una barra recta. Estos dos ajustes y la longitud comercial están en la pestaña {{ui:Hormigón}} y valen para todo el modelo: cambiar cualquiera de ellos mueve los solapes y cambia los tramos de todas las barras solapadas.

**Se calcula.** DetailCraft usa el menor número de solapes que mantiene cada tramo dentro de la longitud comercial, repartidos tan por igual como permiten los dobleces. Si un tramo recto es demasiado corto para un solape y la barra no se puede cortar sin él, los solapes se rechazan: el mensaje nombra el tramo por su número y da su longitud, y la barra queda de una pieza.

**Longitud de solape.** Sale de la norma de diseño, redondeada hacia arriba a 25 mm, con el recubrimiento, la separación libre y {{ui:Barra superior}}. El recubrimiento es el que se escribió al colocar la barra en una cara; si no, el de una barra inferior de viga (50 mm). La separación libre es la del juego. Puede escribir cualquiera de los dos. La nota bajo las opciones dice qué se usó. En EN 1992-1-1 la longitud depende también de la proporción de barras solapadas en una sección; en ACI 318-19, no.

**A mano.** Arrastre el agarre de un solape a lo largo de la barra en la vista. Se detiene a la distancia libre de un doblez, en el extremo de la barra y en el siguiente solape. Un arrastre mueve solo el solape de esa barra; mantenga {{key:Shift}} para moverlo en todas las de un juego. Cada arrastre es un paso de deshacer. También puede escribir los centros de los solapes, medidos a lo largo de la barra desde su primer extremo: entonces los toman todas las de un juego. Un lugar escrito demasiado cerca de un doblez pasa al lugar permitido más próximo. Un tramo más largo que la longitud comercial se indica bajo los solapes.

**Juegos.** {{ui:Solapadas en una sección}} en {{ui:La mitad de las barras}} separa los solapes de las barras vecinas 1.3 longitudes de solape, de modo que alternan entre dos secciones.

**Los tres dibujos.** {{ui:Dibujar como}} elige {{ui:Lado a lado}} (la segunda barra de cada solape queda a un diámetro al lado de la primera, en el plano de la barra o perpendicular a él), {{ui:Rayas}} o {{ui:Marca de solape}}. Vale en 3D, en las vistas, en el archivo IFC y en el plano: {{ui:Planos de armado}} tiene una hoja por cada barra o juego solapado.

**Lista e IFC.** Cada tramo es una línea con su propia forma y longitud de corte, con una letra tras la marca de la barra (a, b, c). Juntos, los tramos miden lo que la barra más sus solapes. En el archivo IFC cada tramo es su propia barra de armado.

**Barras curvadas y fuera de un plano.** Cada tramo tiene el radio de la curva en la que está; la segunda barra de un solape en curva se dibuja con un radio un diámetro mayor o menor, y en una barra fuera de un plano se desplaza en el plano de las ramas en el solape. Las rayas y las marcas de solape cruzan la barra por donde pasa. La lista da el radio y dice {{ui:no está en un plano}} en la columna {{ui:Se usa en}}, y mantiene separados los tramos que solo difieren en un radio o en el giro fuera del plano. Las hojas de doblado dibujan la forma real de ese tramo con sus radios, con dos vistas cuando no está en un plano; una barra solapada fuera de un plano también tiene su hoja en dos vistas: el plano de sus primeras ramas y una vista perpendicular a él.

**Una barra leída de un archivo.** Seleccione una o varias barras que llegaron de un archivo IFC y elija {{ui:Convertir en barra colocada}}. Cada una pasa a ser una barra de dobleces libres, conserva sus puntos, sus radios de doblez y su marca, y después se puede editar y solapar. Una barra cuyo tamaño no está en la tabla queda como se leyó.

**Límites.** Una barra colocada son ramas rectas unidas por dobleces circulares; no se pueden colocar splines ni espirales. Las longitudes de corte son las del eje. Donde un solape no cabe, {{ui:Propiedades}} dice por qué; no aparece en {{ui:Problemas}}. Un juego muestra agarres solo para sus primeros 200 solapes. La segunda barra de un solape lado a lado no se comprueba contra las caras del hormigón.

## Extremos rebajados y ménsulas en los elementos {#dapped-ends-and-corbels-on-members}

Un extremo de viga puede llevar un [extremo rebajado](topic:dapped-ends) y una cara de pilar, una [ménsula](topic:corbels), colocados desde sus propias pestañas. El elemento se dibuja entonces con el rebaje o la ménsula, sus barras entran en la lista de barras, en la hoja del elemento y en la exportación IFC, y una viga cuyo talón descansa sobre la placa de una ménsula queda vinculada a ella (el asiento). Copiar y pegar lleva un elemento de hormigón junto con lo que tiene colocado.

## Las comprobaciones

Cada comprobación que falla aparece en el panel de Problemas de la aplicación (origen {{ui:Comprobaciones de armado}}) y en la lista {{ui:Comprobaciones}} del elemento:

| Comprobación | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Recubrimiento | Tabla 20.5.1.3.1, según la exposición | Recubrimiento mínimo por adherencia, Tabla 4.2 (el recubrimiento por durabilidad lo indica usted) |
| Separación libre de barras | 25.2.1 (vigas, losas, muros), 25.2.3 (pilares) | 8.2 (2) |
| Separación de estribos | 9.7.6.2.2 | 9.2.2 (6) |
| Armadura mínima de vigas | 9.6.1.2 | 9.2.1.1 (1) |
| Barras laterales de vigas de más de 900 mm de canto | 9.7.2.3 | no se comprueba |
| Cuantía de pilares, número de barras | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Cercos: separación, tamaño, cercos suplementarios | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4), (6) |
| Losas: separación, armadura mínima | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Muros: separación, armadura mínima, dos capas | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Solapes, anclajes | como arriba | como arriba |

No se conoce el tamaño del árido, así que la separación libre se comprueba sin él.

## Huecos, refuerzos y barras de borde {#openings-trimmers-and-edge-bars}

Colóquelo con un clic en la vista ([Puertas, ventanas y huecos](topic:reinforced-concrete#doors-windows-and-openings)), o elija {{ui:Añadir un hueco}} bajo una losa o un muro seleccionado y defina dónde está y su tamaño. Un elemento admite 50 como máximo. Las barras que atraviesa se detienen a un recubrimiento de su borde. Los {{ui:Refuerzos de hueco}} se añaden a cada lado, en la misma capa, con la mitad del área de las barras cortadas, y se prolongan una longitud de anclaje más allá del hueco. Es la regla de partida de DetailCraft, no una cláusula de código: cambie los refuerzos por los del ingeniero. No se añaden barras de esquina. Cuando el borde de la losa o del muro no deja sitio para un refuerzo, o corta su longitud más allá del hueco, las comprobaciones lo dicen. Un refuerzo también termina en el recubrimiento antes de otro hueco que esté en su camino y no sigue al otro lado; donde así queda menos que la longitud de anclaje, o no cabe el refuerzo, las comprobaciones lo dicen para que decida un ingeniero.

Las horquillas alrededor de los bordes libres de una losa y en los extremos de un muro tienen patas de una longitud de solape. En los extremos de un muro van a la separación de las barras horizontales que cierran. Una losa por puntos no las lleva en sus bordes.

Cerca de un hueco, o en un muro corto o una losa estrecha, esas patas pueden no caber. Lo que cierra el borde depende entonces del espacio entre dos recubrimientos: el del borde, y el del hueco o el del borde opuesto.

| Espacio | Qué cierra el borde |
|---|---|
| Suficiente para la pata | La horquilla de siempre |
| Un poco menos, pero al menos el solape | La horquilla, con sus patas hasta el recubrimiento |
| Menos que el solape | Un cerco cerrado con dos ganchos de 135°, a la misma altura, alrededor del hormigón entre el borde y el hueco. Si no hay hueco, un solo cerco va de borde a borde en lugar de las dos horquillas |
| Insuficiente incluso para doblar ese cerco | Ninguna barra |

- En los dos últimos casos las {{ui:Comprobaciones}} del muro o de la losa dan una advertencia con la cantidad. Un ingeniero debe confirmar los cercos, o decidir cómo cerrar un borde que ha quedado sin barra.
- Los ganchos de un cerco necesitan espesor: con 25 mm de recubrimiento, unos 182 mm con barra #4 y unos 162 mm con #3. Un muro de 150 mm recibe la advertencia y ninguna barra. Hay sitio con una barra más fina, con más espesor o con el hueco más lejos del borde.
- Las barras horizontales rectas junto a los cercos quedan como están.

:::warning
Las versiones anteriores dejaban que esas patas atravesaran el hueco o salieran del hormigón. Un proyecto con un sitio así muestra otras barras, pesos y listas al abrirlo ahora. Compárelos con las listas que ya ha enviado al taller.
:::

## Marcas de barra y tabla de doblado

Las barras idénticas comparten una marca: las zapatas conservan marcas F (5F1), las vigas tienen B, los pilares C, las losas S y los muros W (7B1, 8C1, 4S2). Un muro con la parte superior inclinada o una losa por puntos tiene una marca para cada longitud de barra. La pestaña {{ui:Tabla de doblado}} y su CSV listan ahora cada barra de la estructura, primero las zapatas. {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}} la descarga.

:::warning
**Listas hechas con versiones anteriores: revise los cercos.** Los estribos y cercos cerrados con ganchos de 135° se listaban demasiado cortos, porque se tomaba que cada gancho empezaba antes de rodear la barra de la esquina. A cada uno le faltaban 67 mm en #3, 90 mm en #4, 112 mm en #5, 57 mm en H8, 71 mm en H10 y 85 mm en H12, o menos cuando un lado del cerco era muy corto. Un cerco cortado con esa lista tiene los ganchos demasiado cortos o queda pequeño. Las longitudes y los pesos ya son correctos, y las marcas no han cambiado: si una lista anterior muestra una longitud menor para la misma marca, mida las barras cortadas con ella antes de usarlas y consulte al ingeniero por las que ya estén colocadas. Los cercos con ganchos de 90° estaban bien. La tabla de doblado y las hojas de doblado llevan este aviso mientras la estructura tenga cercos de este tipo. El archivo CSV solo contiene la tabla.
:::

Las colas de los ganchos de 135° necesitan espacio dentro del cerco. En una sección pequeña pueden llegar al lado opuesto; las comprobaciones dicen entonces cuánto entran y cuánto espacio hay. Un cerco con un lado más corto que sus dos dobleces no se puede doblar, ni con ganchos de 135° ni de 90°: las comprobaciones lo dicen, y un aviso junto a la tabla, en las hojas de doblado y al exportar IFC dice que su longitud y su forma no son correctas.

## Las marcas después de enviar una lista

Una barra ya doblada lleva su marca en la etiqueta. Cuando una lista vaya al taller, elija {{ui:Registrar esta lista como enviada…}} encima de la tabla de doblado. Guarda la lista completa con su fecha, su nombre y una nota; no envía nada. Desde entonces:

- la misma barra conserva su marca, esté donde esté;
- una barra que cambia recibe otra marca, y una marca que ya salió nunca se da a otra barra;
- otro acero es otra barra: otro fy, u otro nombre si ya tenía uno.

Una línea dice cuántas marcas son nuevas, ya no se usan o tienen otra cantidad desde la última lista. **Qué ha cambiado desde la lista 1…** las muestra una a una, con la diferencia, en una tabla que se guarda como CSV o PDF para el taller. Solo se puede retirar la última lista, y hágalo solo si no salió. Cuando dos personas enviaron la misma marca para dos barras distintas, la conserva la primera lista y la línea lo dice: avise al taller.

Esto necesita las listas de barras escritas a la manera nueva, como las tienen los proyectos nuevos; véase [Actualizar cómo se escriben los planos de un proyecto anterior](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). En ellas, las barras de la misma forma y otro fy también tienen marcas propias.

En un proyecto así, cada barra dice también su elemento y su acero, en la lista, en su CSV y en las hojas de doblado, y cada croquis lleva las letras A, B y C en los lados que miden. Una forma sin nombre no lleva croquis; sus ángulos están al lado. Debajo de la lista hay dos tablas más, cada una con su CSV y su PDF: {{ui:Barras por elemento}}, para atar la ferralla, y {{ui:Acero por comprar, según la lista}}, metros y peso por diámetro y acero.

## Cortar las barras de las longitudes que se venden

{{ui:Plan de corte…}}, junto a la tabla de doblado, dice cuántas barras comprar, en qué longitudes, y qué cortar de cada una. Está en todos los proyectos, también en los anteriores.

1. En {{ui:Longitudes que se venden (mm)}} escriba lo que tiene su proveedor, por ejemplo `6000 9000 12000`. Para un diámetro que se vende en otras longitudes use la casilla siguiente: `#8: 12000; H20: 9000 12000`.
2. {{ui:Se pierde en cada corte (mm)}} es el ancho del corte de la sierra; deje 0 si corta con cizalla. {{ui:Se añade a cada barra (mm)}} es para el taller que quiere algo de más en cada pieza. Los sobrantes más cortos que {{ui:Guardar sobrantes desde (mm)}} cuentan como desperdicio.
3. En {{ui:Plan para}} elija todo el proyecto, una fase o una lista enviada. Compre por partes o para todo el proyecto, no ambas cosas.

Estas longitudes se guardan en el proyecto y se pueden deshacer. El programa no pide nada a nadie.

- Nunca se cortan barras de distinto diámetro o acero de una misma barra comercial. El acero de las barras leídas de un archivo dice «acero sin indicar»: pregunte antes de comprarlo.
- El plan es bueno; no está demostrado que sea el mejor. Nunca compra más de lo que haría falta para cortar cada barra de una barra comercial propia.
- Una barra más larga que todas las longitudes que se venden no está en el plan: se nombra encima. Para pilares, vigas, losas y muros un botón hace los solapes de modo que quepa cada pieza, con sus ganchos y lo que se le añade; la longitud comercial que toma puede ser algo menor que la que se vende. Esto cambia barras y marcas. En una zapata, marque usted {{ui:Cortar las barras a la longitud comercial}} y escriba la longitud que da la ventana.
- Un plan admite hasta 200 000 barras. Si hay más, elija una fase.
- Las longitudes de corte son las de la tabla de doblado. No se descuenta lo que se estira una barra al doblarla.
- La malla electrosoldada tiene su propia lista, {{ui:Paneles de malla a pedir}}.

## Cuánto hormigón pedir

La pestaña {{ui:Por fase}}, su CSV y su PDF, y el libro {{ui:Excel, todas las listas}} tienen dos tablas en un proyecto cuyas [listas de barras se escriben de la forma nueva](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). {{ui:Hormigón por pedir}} da el volumen por resistencia, y por fase cuando hay varias. {{ui:Hormigón, elemento por elemento}} muestra de dónde sale.

- Cada lugar se cuenta una sola vez. Donde los elementos se cruzan, el lugar es de la zapata o su pedestal, luego del pilar, del muro, de la viga y al final de la losa. La losa no cuenta lo que toman sus vigas, así que su cifra es menor que largo por ancho por espesor.
- Se descuentan los huecos y los cajetines de las zapatas. El acero que va dentro no se descuenta.
- Dos resistencias nunca se suman. Una resistencia escrita con otras palabras tiene su propia fila: 28 MPa y 28 MPa tipo V son dos pedidos. 4,000 psi y 4000 psi son uno solo, y también 28,0 MPa y 28 MPa. Una resistencia en otra unidad, como kg/cm², queda como usted la escribió.
- No se añade nada por pérdidas. Añada lo que se pierde en su obra antes de pedir.
- Las tablas dicen lo que no cuentan: elementos y barras leídos de un archivo sin su hormigón, hormigón de limpieza, mortero, losas sobre chapa de acero, la base de un depósito. El hormigón de las bandejas de las escaleras de acero va aparte del total.
- Los volúmenes van en m³ con tres decimales, y en yardas cúbicas cuando las listas están en pies y pulgadas.

El plano de cada elemento también da su volumen, con lo que se cuenta en los elementos con los que se cruza.

## Planos de taller {#shop-drawings}

Elija {{ui:Salida}} › {{ui:Más}} › {{ui:Planos de armado}}, {{ui:Planos de armado}} en la pestaña {{ui:Hormigón}}, o {{ui:Plano de taller}} junto a un elemento. Cada elemento obtiene una hoja con un alzado (una planta, en el caso de una losa) que muestra cada barra y su marca, las zonas de estribos o cercos y los solapes acotados, y una sección en el centro; después, las hojas de tablas de doblado enumeran cada marca con un croquis de su forma, sus dimensiones, la cantidad, la longitud de corte y el peso.

En una viga que pasa por pilares se acota cada vano libre, y la sección es del primer vano. {{ui:Planos del hormigón}}, en {{ui:Norma de cálculo y materiales}}, coloca el plano de un pilar con sus nombres y cotas fuera de las barras y las dos vistas juntas, y el de una viga con sus nombres, solapes, cotas y notas sin encimarse. Los proyectos nuevos lo traen; en uno anterior, elíjalo usted.

Un muro con la parte superior inclinada y una losa por puntos tienen demasiadas marcas para escribir una en cada barra. En sus planos cada capa de barras lleva una sola etiqueta, por ejemplo `25 #5 5W3 a 5W17, 850 a 4419, en cada cara`: 25 barras #5 en cada cara, con las marcas 5W3 a 5W17 y longitudes de corte de 850 a 4419 mm. Si una marca intermedia es de otras barras, la etiqueta enumera las marcas sin ella. Las marcas también están en la primera barra, en la última y en la más larga, y las hojas de doblado dan la longitud de cada marca. El plano del muro acota la altura de los dos extremos y la altura y la posición del punto más alto; el de la losa sitúa cada esquina. Si un plano cuesta leerse, elija un papel mayor.

Estos planos también acotan el tamaño y la posición de cada hueco. En un muro, las cotas de abajo van de un extremo al otro, y las del lateral suben desde el pie, con el antepecho y la altura de cada hueco. En una losa, las cotas van de borde a borde en las dos direcciones. Los huecos de una misma fila comparten una línea de cotas; donde se superponen, cada uno tiene la suya. Estas cotas ocupan sitio, así que un plano con muchos huecos puede salir a una escala menor. Los muros horizontales y las losas rectangulares conservan el plano que tenían, sin estas cotas.

Las hojas se generan a partir del modelo cada vez, y de nuevo tras cada cambio mientras la ventana esté abierta: el cajetín lleva la referencia del modelo. Guarde {{ui:Esta hoja en PDF}} o {{ui:Todas las hojas en PDF}}.

El cajetín y los textos conservan su tamaño en todas las hojas, así que una hoja pequeña (A4, A3, ANSI B) deja menos sitio para el dibujo. Donde algo quedaría sobre el cajetín, el marco u otro texto, la cifra, la marca o el título se desplaza, una nota larga sigue en más líneas junto al cajetín y, si no basta, la vista se dibuja más arriba o a una escala normalizada menor. El título de la vista indica la escala usada; elija una hoja mayor para una escala mayor. No se omite ningún texto. Un elemento muy grande o con cotas muy juntas puede conservar textos superpuestos en una hoja pequeña. La marca de una barra se escribe sobre las barras que nombra, de modo que sus líneas pueden atravesarla. En las tablas de doblado, un texto largo en {{ui:Empleada en}} sigue en más líneas, y su fila es más alta cuando necesita más de tres.

## Barras desde un archivo IFC

{{ui:Archivo}} › {{ui:Importar IFC}} ahora lee IfcReinforcingBar: el disco barrido a lo largo de su línea central vuelve como tramos rectos y curvas, con su diámetro, su marca y el elemento que la contiene. Las barras se conservan tal como se leyeron (no se convierten en reglas de una viga o de una losa), se muestran en la vista, aparecen en la tabla de doblado y se vuelven a escribir con la exportación IFC. El informe de importación indica cuántas barras se leyeron, de qué tamaños, en cuántos elementos, y qué se dejó fuera y por qué. Las barras con tramos iguales pero dobleces distintos reciben marcas distintas, y la tabla da el ángulo de cada doblez de una barra sin forma estándar (el signo menos indica que dobla hacia el otro lado). Los cercos cerrados que escribió una versión anterior de DetailCraft se quedan tan cortos como están en el archivo, y un aviso junto a la tabla dice cuántos son. Una barra cuyos dobleces no caben en sus tramos rectos se deja fuera, y el informe lo dice.

Una viga, pilar, losa o muro de ese archivo que contenga barras o cuyo material sea hormigón no se toma por acero; el informe lo indica. La exportación IFC de DetailCraft incluye la definición de cada elemento de hormigón, así que vuelve como ese mismo elemento y sus barras se generan de nuevo a partir de él. Los ajustes de cálculo (norma, resistencias, longitud comercial) vuelven con él; un archivo de una versión anterior no los trae, y el informe dice cuáles se han usado.

:::note
Leer los archivos propios de un programa de cálculo estructural (que no sean IFC) no está implementado: exporte IFC desde él.
:::

## La exportación IFC

Las vigas, pilares, losas (con huecos) y muros de hormigón salen como IfcBeam, IfcColumn, IfcSlab e IfcWall, cada uno con sus barras como IfcReinforcingBar (barras principales, estribos y cercos, barras de borde) agregadas a él; cada barra es un disco barrido a lo largo de su línea central, con arcos reales en los dobleces, y lleva su marca y su longitud de corte.
