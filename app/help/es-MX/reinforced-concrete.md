---
title: Detallar vigas, columnas, losas y muros de concreto reforzado
summary: Dibuje muros y losas de concreto con clics, o agregue vigas, columnas, losas y muros por ejes, ponga puertas y ventanas, incline la parte superior de un muro, divídalo o recórtelo a una viga, represente con muros genéricos lo que no se detalla aquí, asigne estribos, amarres y barras, verifique traslapes y anclajes según ACI 318-19 o EN 1992-1-1, y genere planos de taller y tablas de doblado.
keywords: dibujar un muro, dibujar una losa, muro genérico, muro existente, tablaroca, muro de tabique, muro de block, mampostería, fachada, muro curvo, muro de concreto curvo, radio, arco, varillas dobladas, varillas en U, estribos cerrados, varillas de borde, puerta, ventana, abertura, dividir un muro, dividir una columna, columna en tramos, muro inclinado, muro con pendiente, muro a dos aguas, hastial, recortar un muro, losa por puntos, losa en L, contorno de losa, antepecho, malla electrosoldada, hojas de malla, malla de alambre, malla, concreto reforzado, varilla, armado, viga, columna, losa, muro, estribos, amarres, ligas, ganchos, traslapes, empalme por traslape, anclaje, longitud de desarrollo, ld, ldh, lbd, recubrimiento, separación, refuerzos de abertura, mallas, marcas de barra, tabla de doblado, bbs, plano de taller, ACI 318, EN 1992, Eurocódigo 2, IfcReinforcingBar, importación de IFC, volumen de concreto, concreto por pedir, metros cúbicos, m3, yardas cúbicas
from: 40b900dc
---

La pestaña {{ui:Concreto}} debajo de la vista detalla las barras de vigas, columnas, losas y muros de concreto. Usted indica los tamaños y las barras; DetailCraft coloca cada barra, la numera, verifica los traslapes, el anclaje, el recubrimiento y la separación contra la cláusula de la que provienen, y la dibuja.

:::warning
DetailCraft detalla las barras que usted le indica. No las diseña. Todo resultado es para que lo revise un ingeniero.
:::

## Abrir la pestaña Concreto

Elija la pestaña {{ui:Concreto}} debajo de la vista. En una disposición de cinta, {{ui:Columna de concreto}} y {{ui:Viga de concreto}}, en la pestaña {{ui:Modelado}}, la abren lista para agregar ese elemento, y {{ui:Barras de un elemento}}, en la pestaña {{ui:Detallado}}, la abre para las barras. Con la línea de comandos del estilo de dibujo, escriba {{cmd:CONCRETE}}.

## Dibujar muros, losas y aberturas en la vista {#draw-walls-slabs-and-openings-in-the-view}

{{ui:Muro}}, {{ui:Losa}} y {{ui:Abertura, puerta o ventana}} están en {{ui:Colocar}} › {{ui:Más}}, y en la pestaña {{ui:Modelado}} de una disposición de cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:WALL}}, {{cmd:SLAB}} u {{cmd:OPENING}}.

### Muros {#walls}

1. Elija {{ui:Muro}}. A la derecha indique su {{ui:Espesor (mm)}}, su {{ui:Base}} ({{ui:Nivel del clic}} o un nivel por su nombre) y {{ui:Hasta}} dónde llega: {{ui:El siguiente nivel hacia arriba}}, un nivel, o {{ui:Una altura}} que usted escribe.
2. Haga clic donde empieza el eje del muro y después donde termina. Un contorno muestra el muro antes del clic.
3. Siga haciendo clic: cada clic agrega otro muro que empieza donde terminó el anterior, sobre la misma base. Haga clic otra vez en el primer punto para cerrar el recinto.
4. Presione {{key:Enter}} o elija {{ui:Terminar la cadena}} para terminar. {{key:Esc}} también termina la cadena, y si la presiona de nuevo deja la herramienta.

Cada muro es un paso de deshacer. Los puntos se capturan o se escriben como en el acero: intersecciones de ejes, extremos y esquinas, `6000, 0` o `@4000, 0` ([Dibujar fuera de los ejes y en un plano de trabajo](topic:work-planes)). Mientras dibuja muros y losas también se capturan los ejes y las esquinas de los muros de concreto y las esquinas superiores de las losas. En una elevación el muro se apoya en el nivel donde hace clic, o en el que queda justo abajo, y sus dos extremos deben estar en lugares distintos de la planta.

### Un muro de concreto curvo {#a-curved-concrete-wall}

1. Elija {{ui:Muro}}, y {{ui:Curvo}} en {{ui:Forma}}.
2. Haga clic en el inicio, en el final y en un punto del arco. El contorno del muro se ve antes del tercer clic. {{key:Backspace}} quita el segundo clic.
3. Siga haciendo clic para el muro siguiente, o presione {{key:Enter}}.

Si escribe un radio, el tercer clic solo dice el lado. Si llena también {{ui:Ángulo (grados), o vacío para marcar su final}}, haga clic hacia donde va el muro y después del lado hacia el que sale el arco. Después de otro muro basta un clic: hágalo del lado hacia el que va su final, y sigue sin esquina. Estos clics pueden ser en cualquier lugar, no solo en un cruce de ejes. Los muros curvos no se dibujan en una elevación.

Para hacer curvo o recto un muro que ya existe, selecciónelo y cambie su {{ui:Forma}}. En {{ui:Curva}}, dentro de {{ui:Propiedades}}:

- **Radio.** {{ui:Medido en}} dice dónde: en el eje del muro, en la cara exterior o en la cara interior. Lo que se guarda es el eje, así que elegir otro lugar cambia solo lo que lee y escribe, no el muro. La elección se guarda en este navegador.
- **{{ui:El arco sale hacia la}}.** Izquierda o derecha: el lado en que está la mitad del arco, yendo del inicio del muro a su final. Un muro que da vuelta a la izquierda al recorrerlo tiene el arco hacia la derecha.
- **{{ui:Cómo se curvan las varillas horizontales}}.** {{ui:Según la tabla}} dice de cada varilla si se dobla en taller, o si llega recta y se curva en obra. La tabla es una propuesta inicial según el tamaño de la varilla, su radio y su longitud: pregunte a quien dobla sus varillas. {{ui:Dobladas en taller}} y {{ui:Rectas, se curvan en obra}} lo dicen para todo el muro. Con un radio interior menor que 300 mm una revisión le pide que vea las varillas: es un valor inicial de DetailCraft, no una regla de norma.
- **{{ui:Ancho de las aberturas medido en}}.** El eje o una cara. El ancho que escribe se mide ahí, también con {{ui:Abertura, puerta o ventana}}; el lugar donde empieza la abertura va por el eje. Una puerta es más ancha en la cara exterior que en la interior; el plano da las dos medidas.

Arrastre la mitad del arco para cambiar el radio, de 10 en 10 mm, o un extremo: el radio se conserva. Las puertas, los traslapes, dividir, copiar, girar y reflejar funcionan como en un muro recto. Las distancias a lo largo del muro van por su eje.

La tabla de doblado tiene una forma para las varillas curvas: A es el radio en el exterior de la varilla, B la cuerda y C la flecha. En la hoja de doblado un asterisco después del código marca una varilla que llega recta: no se dobla. El plano del muro lo muestra desarrollado, como si fuera recto, con una planta, una sección y una tabla para trazarlo desde la cuerda. En un papel pequeño la tabla o la planta pueden faltar; una nota lo dice.

Las varillas en U de los dos extremos de un muro curvo tienen tramos rectos, así que hay menos lugar para ellas que en un muro recto. Las que no se pueden doblar en ese lugar no se dibujan, y una revisión dice cuántas son. Otra dice a qué distancia quedan los tramos rectos de las varillas curvas, y si chocan con varillas verticales.

Un muro curvo es menor que medio círculo: dibuje uno más largo como dos muros. Su parte superior es horizontal: no se puede inclinar ni recortar a una viga. Lleva varillas, no malla, y un muro cuyas varillas vinieron de un archivo se queda recto. Las varillas de espera, las de esquina y la tensión anular no se hacen ni se calculan, así que esto no es el diseño de un tanque. Un proyecto con un muro de concreto curvo necesita esta versión.

### Losas {#slabs}

Elija {{ui:Losa}}, indique el espesor y elija su {{ui:Forma}}:

- {{ui:Rectángulo}}: haga clic en dos esquinas opuestas.
- {{ui:Por puntos}}: haga clic en cada esquina, para una L, una U o cualquier otro contorno de lados rectos.

Dibuje en planta o en 3D. La altura del primer clic es la cara superior de la losa. Una losa no se puede dibujar en una elevación.

Los muros y las losas dibujados así reciben las mismas varillas de inicio que los que se agregan por ejes.

### Una losa por puntos {#a-slab-by-points}

1. Haga clic en las esquinas, una tras otra, o escríbalas: `6000, 0`, o `@4000, 0` desde la última. Todas las esquinas toman la altura de la primera.
2. Para quitar la última esquina, presione {{key:Backspace}} o elija {{ui:Quitar la última esquina}}. {{key:Esc}} descarta todo el dibujo.
3. Para terminar, haga clic otra vez en la primera esquina, presione {{key:Enter}} o elija {{ui:Terminar la losa}}. La losa es un paso de deshacer.

Una losa admite de 3 a 100 esquinas. Cada lado mide al menos 50 mm, y los lados no se pueden cruzar. Una esquina en línea con las dos de al lado se quita, y cuatro esquinas a escuadra dan una losa rectangular normal. Con {{ui:Girar con su rejilla}} marcado, las varillas siguen una rejilla girada cuando una esquina está en una de sus intersecciones.

**Cambiar las esquinas.** Seleccione la losa. La tabla **Esquinas** en {{ui:Propiedades}} da cada esquina en las coordenadas del modelo: escriba otro lugar, o elija {{ui:Eliminar}}. El signo más junto a una esquina agrega otra después de ella. La nueva empieza a la mitad del lado y entra en la losa cuando usted escribe un lugar fuera de esa línea. Las demás esquinas y las aberturas se quedan donde están. Un cambio que haga que los lados se crucen o que corte una abertura se rechaza. El largo y el ancho de una losa así solo se muestran.

Una losa por puntos puede llevar [malla electrosoldada](topic:reinforced-concrete#mesh-in-a-slab-by-points) en cualquiera de las dos capas. DetailCraft no pone varillas en U en sus bordes, y no agrega varillas diagonales en las esquinas interiores. Si el ingeniero las pide, colóquelas a mano.

### Inclinar la parte superior de un muro {#slope-the-top-of-a-wall}

Un muro empieza horizontal. Su parte superior puede tener una pendiente, o dos con un punto más alto entre los extremos.

- **Arrastrarla.** Seleccione el muro, y nada más. En 3D y en una elevación tiene un agarre en cada esquina superior: arrástrelo hacia arriba o hacia abajo, de 10 en 10 mm. Captura los niveles y la altura del otro extremo. {{key:Esc}} mientras arrastra la regresa a su lugar.
- **Escribirla.** En {{ui:Propiedades}}, indique {{ui:Altura al inicio (mm)}} y {{ui:Altura al final (mm)}}, medidas desde la base. El inicio es el extremo que dibujó primero. Dos alturas iguales dejan el muro horizontal otra vez.
- **Dos pendientes.** Elija {{ui:Agregar un punto más alto}}. Empieza a la mitad, 500 mm arriba de la línea entre los extremos. Arrastre su agarre, también a lo largo del muro, o escriba {{ui:Punto más alto, desde el inicio (mm)}} y {{ui:Su altura (mm)}}. {{ui:Quitar el punto más alto}} lo quita.

Cada extremo mide al menos 300 mm de alto, el punto más alto está al menos a 50 mm de cada extremo, y ninguna pendiente pasa de 60°. Son límites del programa, no de una norma. Una pendiente que cortaría una abertura o su recubrimiento se rechaza, con el número de la abertura. Una abertura que coloque o arrastre demasiado alto bajo una pendiente se baja si hay lugar.

Un muro con pendiente no puede llevar hojas de malla, ni varillas que vinieron de un archivo, ni varillas verticales traslapadas con un muro de arriba. Para esto último, elija primero {{ui:Terminar debajo de la parte superior}} en {{ui:Varillas verticales en la parte superior}}.

:::warning
Cada varilla se corta según la pendiente menos el recubrimiento, así que cada largo tiene su propia marca. Un muro de 6 m que sube de 3 a 4 m, con varillas a cada 300 mm, tiene 28 marcas; horizontal tiene 3. Una varilla recta corre a lo largo de la pendiente en cada cara. Es del tamaño de los refuerzos de abertura, que es el valor de inicio de DetailCraft y no una cláusula de norma. En el punto más alto las varillas de las dos pendientes terminan y no se unen. Las varillas en U de los extremos que se saldrían por la pendiente se omiten, y las verificaciones dicen cuántas. El ingeniero debe revisar estas varillas, el anclaje de las varillas cortadas y cómo se apoya una viga en la pendiente.
:::

### Recortar un muro a una viga o un plano {#trim-a-wall-to-a-beam-or-plane}

1. Seleccione un muro de concreto y elija {{ui:Recortar a una viga o un plano}} en {{ui:Propiedades}}, o {{ui:Recortar o extender…}} en {{ui:Edición}} › {{ui:Más}}.
2. Indique la {{ui:Holgura (mm)}} que quiere dejar, medida a escuadra de la viga, y las {{ui:Pendientes}}: {{ui:Una}}, o {{ui:Dos, con cumbrera}}.
3. Lleve el puntero a la viga que está sobre el muro. Se muestra la nueva parte superior. Haga clic para recortar. Con dos pendientes, haga clic en una viga por cada lado, en cualquier orden.

La parte superior sube o baja hasta la cara inferior de la viga. A lo ancho del espesor del muro cuenta el lado más bajo, para que el muro no se meta en la viga. La viga puede ser de acero o de concreto. Debe ser recta, pasar sobre el muro y correr a lo largo de él, a no más de 45° en planta. La barra de estado da las alturas nuevas. Si la viga no cubre todo el muro, dice qué parte cubre: la pendiente continúa más allá.

En lugar de una viga puede elegir un {{ui:Plano}}: un nivel, un plano con nombre o el plano de trabajo en uso. Después elija {{ui:Usar este plano}}.

En planta, la viga que está sobre un muro normalmente se ve en la planta del nivel de arriba.

:::warning
El muro no sigue a la viga. Si la viga se mueve, recorte el muro otra vez. Así, las varillas que ya se enviaron nunca cambian solas.
:::

### Puertas, ventanas y aberturas {#doors-windows-and-openings}

1. Elija {{ui:Abertura, puerta o ventana}} y su {{ui:Tipo}}. {{ui:Puerta}} empieza con 900 × 2100 mm sobre la base, {{ui:Ventana}} con 1200 × 1200 mm y {{ui:Antepecho (mm)}} de 900, {{ui:Abertura simple}} con 600 × 600 mm, centrada en el puntero; en planta toma el antepecho que escriba. Cambie las medidas por las suyas.
2. Lleve el puntero a un muro de concreto o a un [muro genérico](topic:reinforced-concrete#generic-walls), en 3D, en planta o en una elevación. El contorno muestra dónde queda la abertura.
3. Haga clic. La herramienta sigue activa para la siguiente.

Una losa solo admite aberturas simples, centradas donde hace clic. Los lugares se redondean a 10 mm. Una abertura demasiado cerca de un borde se mueve hacia adentro para respetar el recubrimiento, y la barra de estado lo dice. Si se encimaría con otra abertura, se rechaza.

**Moverla o cambiar su tamaño.** Seleccione el muro o la losa, y nada más. Cada abertura tiene un agarre en el centro, para moverla, y uno en cada esquina, para cambiar su tamaño. En planta, un muro tiene agarres para mover la abertura a lo largo y para mover cada uno de sus lados. {{key:Esc}} mientras arrastra la regresa a su lugar. Para medidas exactas use la tabla de aberturas en {{ui:Propiedades}} (vea [Vanos, refuerzos y barras de borde](topic:reinforced-concrete#openings-trimmers-and-edge-bars)).

### Dividir un muro {#divide-a-wall}

1. Seleccione un muro de concreto y elija {{ui:Dividir donde haga clic}} en {{ui:Propiedades}}, o {{ui:Dividir…}} en {{ui:Edición}} › {{ui:Más}}.
2. Mueva el puntero a lo largo del muro. La línea del corte captura la mitad del muro y los ejes que lo cruzan, y el punto más alto de una parte superior inclinada; en lo demás avanza de 10 en 10 mm.
3. Haga clic. El muro se convierte en dos, en un solo paso de deshacer. La primera parte conserva el nombre; las aberturas se quedan donde estaban.

El corte se rechaza si pasa por una abertura o su recubrimiento, si una parte quedaría de menos de 300 mm, si queda junto al punto más alto de una parte superior inclinada (a menos de 50 mm, pero no en él), y en un muro cuyas varillas vinieron de un archivo. Las dos partes de un muro inclinado conservan la parte superior que tenían.

:::warning
Las varillas del muro se generan de nuevo para cada parte y no las unen. Si las dos partes deben trabajar juntas, el ingeniero debe indicar varillas de espera: DetailCraft no las agrega. Revise después las varillas de los dos muros:

- Las varillas horizontales son más cortas y reciben marcas nuevas. En un muro con la parte superior inclinada pueden quedar a distinta altura en las dos partes; la barra de estado lo dice.
- Cada parte recibe sus propias varillas en U en el corte. Donde una parte es demasiado corta para sus patas, o hay una abertura cerca del corte, van estribos cerrados en su lugar, o no cabe nada: las {{ui:Verificaciones}} de ese muro lo dicen. Vea [Vanos, refuerzos y barras de borde](topic:reinforced-concrete#openings-trimmers-and-edge-bars).
- Con un **número fijo** de varillas verticales, cada parte recibe las necesarias para que no queden más separadas que antes. Con un **número a una separación**, la primera parte conserva las que caben en ella y la segunda recibe el resto; una parte a la que le tocan menos de 2 lleva varillas con esa separación en todo su largo, y la barra de estado lo dice.
- Las varillas colocadas a mano quedan como están, y un juego queda entero con el muro donde empieza. La barra de estado dice cuántas varillas colocadas a mano cruzan el corte y cuántos juegos tienen varillas en los dos muros.
- La barra de estado también avisa cuando hay que revisar los lugares de los traslapes y cuando las hojas de malla volvieron a su lugar normal.
:::

### Lo que conviene saber de los muros dibujados {#what-to-know-about-drawn-walls}

- Donde se encuentran dos muros, la esquina no se une: cada muro termina en el punto de su propio eje, falta el cuadro exterior de la esquina, y las varillas de los dos se enciman. Para llenar el cuadro, dibuje uno de los muros más largo, la mitad del espesor del otro, escribiendo su punto final. Detalle usted las varillas de la esquina.
- Arrastre un muro o una losa completos para desplazarlos, o [desplácelos, gírelos, refléjelos o repítalos](topic:select-and-change#move-rotate-or-mirror) con su formulario. Los extremos de un muro recto y las esquinas de una losa no se pueden arrastrar: deshaga y dibuje de nuevo, o elimine el elemento. Las esquinas de una losa por puntos se pueden escribir.
- Las varillas colocadas a mano no siguen los cambios de la parte superior de un muro, de las esquinas de una losa ni del largo y el ancho de una losa rectangular. La barra de estado dice cuántas hay, o cuántas quedaron fuera del concreto. Mientras alguna salga, las {{ui:Verificaciones}} de ese muro o losa dicen cuántas. En un muro horizontal o una losa rectangular lo dicen solo de los cambios hechos desde que se abrió el archivo. Muévalas o cámbielas usted; las que salen a propósito, como las varillas de espera, pueden quedarse. No se revisa su recubrimiento, ni si alguna pasa por una abertura.
- Las puertas y ventanas son solo medidas de inicio para un hueco: no hay una lista de ellas. Los planos de los muros con la parte superior inclinada y de las losas por puntos acotan cada abertura; los de los muros horizontales y las losas rectangulares muestran las aberturas sin acotarlas.
- Los muros de concreto son verticales, rectos o [curvos](#a-curved-concrete-wall). La parte superior de uno recto es horizontal o tiene una o dos pendientes; la de uno curvo es horizontal. Las losas son horizontales, de lados rectos. Las aberturas son rectángulos.

:::touch
En una pantalla táctil, un toque coloca el punto y el contorno aparece después del primero. Use {{ui:Terminar la cadena}} para terminar. Al recortar un muro, el primer toque en una viga muestra la nueva parte superior y el segundo toque en ella recorta.
:::

### Muros genéricos {#generic-walls}

Un muro genérico solo representa algo que no se detalla aquí: un muro que ya existe, uno de tablaroca, de tabique o de block, una fachada. No tiene varillas, marcas, peso ni volumen de concreto, y no sale en ninguna lista. Úselo para ver qué debe librar el acero.

1. Elija {{ui:Muro genérico}}, el último de {{ui:Colocar}} › {{ui:Más}}, que también está en la pestaña {{ui:Modelado}} de una disposición de cinta. Con la línea de comandos del estilo de dibujo, escriba {{cmd:GENERICWALL}}.
2. A la derecha indique su {{ui:Tipo}} ({{ui:Existente}}, {{ui:Tablaroca}}, {{ui:Mampostería}}, {{ui:Fachada}} u {{ui:Otro}}), su {{ui:Espesor (mm)}}, su {{ui:Base}} y {{ui:Hasta}} dónde llega. {{ui:Muro respecto a la línea trazada}} dice de qué lado de sus clics queda el espesor.
3. Haga clic donde empieza y después donde termina. Siga haciendo clic: cada muro empieza donde terminó el anterior. Haga clic otra vez en el primer punto para cerrar el recinto.
4. Presione {{key:Enter}} o elija {{ui:Terminar}} para terminar. {{key:Backspace}} o {{ui:Un paso atrás}} deshace el último clic, o el último muro.

**Un muro curvo.** En {{ui:Forma}} elija {{ui:Curvo}}. Haga clic en el inicio, en el final y en un punto del arco. Si escribe el radio, el tercer clic solo dice hacia qué lado se curva. Un arco es menor que medio círculo: dibuje uno más largo como dos muros. Los muros curvos se dibujan en 3D o en planta; los rectos, también en una elevación.

**Puertas, ventanas y aberturas.** Use {{ui:Abertura, puerta o ventana}} como en un muro de concreto, también en uno curvo. Una abertura queda a 50 mm de los extremos y de la parte superior del muro, y de la abertura siguiente.

**Cambiarlo.** Seleccione el muro. En {{ui:Propiedades}} están su tipo, un nombre si lo quiere, sus medidas, sus aberturas y su fase, con {{ui:Inclinar la parte superior}}, {{ui:Agregar un punto más alto}} y {{ui:Dividir donde haga clic}}. Arrastre los agarres de sus extremos, de su parte superior, de la mitad de una curva y de sus aberturas. Se desplaza, se gira, se refleja, se repite, se copia y entra en grupos como el resto del modelo. En un muro curvo con la parte superior inclinada la altura cambia de forma pareja a lo largo del muro: no es el corte de un techo plano.

**En la vista.** Los muros genéricos son transparentes, con un color para cada tipo, y un clic toma primero el acero o el concreto que está detrás. Para seleccionar un muro que tiene piezas detrás, haga clic donde no haya nada detrás, o escriba `muro genérico`, su tipo o su nombre en la casilla de búsqueda. Para quitarlos todos de la vista, vea [Ver solo lo que necesita](topic:navigate-3d#show-only-what-you-need).

Qué pasa con ellos en lo demás:

- Las plantas y elevaciones generales los muestran con una línea tenue, que se puede quitar: [Los muros genéricos en los planos generales](topic:drawings#generic-walls-on-the-general-drawings).
- {{ui:Reglas y seguimiento}} encuentra el acero y los pernos que se meten en ellos: [Revisar por reglas](topic:clash-check#check-by-rules-with-other-trades).
- Van en el [archivo IFC](topic:ifc-export#what-is-in-the-file).
- Un proyecto con muros genéricos [necesita esta versión de DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

## Agregar un elemento por ejes

Aquí los elementos de concreto se colocan sobre los ejes y niveles del modelo, así que configúrelos primero (panel izquierdo).

1. En {{ui:Agregar por ejes}}, elija el {{ui:Elemento}}: {{ui:Viga de concreto}}, {{ui:Columna de concreto}}, {{ui:Losa}} o {{ui:Muro}}.
2. Precise los ejes y niveles:
   - una viga va de una intersección de ejes a otra, con su parte superior en el nivel;
   - una columna se apoya en una intersección, de un nivel a otro;
   - una losa llena el rectángulo entre dos ejes numerados y dos ejes con letra, con su parte superior en el nivel;
   - un muro corre a lo largo de su eje de una intersección a otra, de un nivel a otro.
3. Indique el tamaño y elija {{ui:Agregar}}. El elemento queda seleccionado y sus campos se abren en el panel {{ui:Propiedades}}.

Cada elemento inicia con barras que son valores de inicio, no un diseño: cámbielas por las del ingeniero.

## Cambiar las barras

Seleccione el elemento (en la vista o por su nombre en la pestaña {{ui:Concreto}}). El panel {{ui:Propiedades}} muestra:

| Elemento | Lo que se configura |
|---|---|
| Viga | Ancho, peralte, recubrimiento libre; barras superiores e inferiores (tamaño, número, recta o gancho de 90° en los extremos); barras laterales; estribos (tamaño, ganchos de 135° o 90°, la distancia del primero a la cara del apoyo, la longitud y separación de la zona de extremo, la separación entre ellos); longitudes de apoyo; longitudes de traslape |
| Columna | Ancho, peralte transversal, rotación, recubrimiento; barras longitudinales en cada cara; amarres igual que los estribos; estribos entre las esquinas (ninguno, suplementarios según la regla, en todas las varillas o en las que usted elija, u otros estribos cerrados); qué hacen las barras en la parte superior (traslapar con la columna de arriba, anclar con gancho en la losa, o terminar) |
| Losa | Espesor, tamaño (o sus esquinas, en una losa por puntos), superior, recubrimientos; malla inferior y malla superior en cada dirección (tamaño y separación) o hojas de malla electrosoldada en cualquiera de las dos capas; barras en U alrededor de los bordes; refuerzos de abertura; vanos |
| Muro | Alturas al inicio y al final, punto más alto, espesor, recubrimiento, una o dos capas, barras horizontales y verticales (u hojas de malla electrosoldada en la cara cercana o lejana), barras en U en los extremos, barras verticales traslapadas arriba o no, refuerzos de abertura, vanos |

Cada cambio es un paso de deshacer. Un cambio que no se puede construir se rechaza y la barra de estado indica por qué, por ejemplo: «El vano no cabe dentro del elemento con su recubrimiento». En la rotación de una columna, la parte superior de una losa, el recubrimiento de una losa o de un muro y la posición y el tamaño de un vano, un número fuera del rango se rechaza con el nombre de su casilla y el rango, por ejemplo: «Ancho (mm): escriba un número de 50 a 100000».

Los estribos y amarres son cerrados, con ambos ganchos en una misma esquina; la separación menor cubre al menos la longitud de la zona extrema que usted escribe. Las barras de una viga entran en la columna de concreto en sus extremos hasta la cara lejana de la columna menos el recubrimiento; donde no hay columna, indique la {{ui:Longitud de apoyo al inicio (mm)}} y la del final.

### Distribuir por una regla

Junto a cada campo de separación, **Distribuir por** dice cómo se colocan las barras a lo ancho (o, para estribos y amarres, en una zona de extremo o en el centro):

- **Separación máxima**: la menor cantidad de barras con una separación no mayor que el número que escribe. Así se colocaban siempre las barras, de modo que los archivos guardados antes de esto se abren sin cambios.
- **Número fijo**: esa cantidad de barras, repartidas por igual de la primera a la última. Una malla necesita al menos dos; una zona puede tener una.
- **Número a una separación**: esa cantidad de barras a la separación escrita desde el inicio. Si no caben, el formulario dice cuántas caben y mientras tanto se usa la separación escrita.
- **Separación libre mínima**: la mayor cantidad de barras que caben con al menos esa separación libre entre ellas (se toma en cuenta el diámetro de la barra). Si no caben ni dos barras, se usa la separación escrita y un mensaje lo indica.

La línea **Resultado** muestra la cantidad y la separación real, por ejemplo "7 barras a 183 mm". Cuando la losa o la viga cambian de tamaño, la cantidad sigue la regla. Las verificaciones de separación libre y de separación máxima usan la separación real, y la tabla de doblado muestra el peso de cada marca. La regla se guarda en el archivo solo cuando no es la separación máxima habitual.

**Varillas principales de viga.** Las varillas superiores e inferiores de una viga tienen {{ui:Distribuir por}} junto al número: **Número escrito** (como antes), **Separación máxima**, **Número a una separación** o **Separación libre mínima**. Con la separación libre, la cantidad es la mayor cantidad de varillas que caben a lo ancho dentro del recubrimiento y los estribos, contando el diámetro de la varilla, y **Resultado** muestra por ejemplo "5 barras a 61 mm". Haga la viga más ancha y la cantidad sube; la verificación de separación libre, la longitud de traslape y el peso de la tabla de doblado usan esa cantidad y la separación real. Si no caben ni dos varillas, se usa la cantidad escrita y un mensaje lo indica. La regla se guarda solo cuando usted la elige; los archivos antiguos se abren tal como estaban. Un número fijo no aparece aquí: es **Número escrito**.

Con **Separación máxima**, escriba la separación entre centros de varillas; se ponen las menos posibles que mantengan esa separación o menos a lo ancho, dentro del recubrimiento y los estribos, repartidas de lado a lado, y **Resultado** muestra por ejemplo "4 barras a 103 mm". Con **Número a una separación**, escriba el número y la separación: las varillas quedan a esa distancia, entre centros, con el grupo centrado en el ancho. Si no caben (o solo se pide una), se conserva el número escrito de varillas, repartidas a lo ancho, y la lista de verificaciones dice por qué. Las dos valen para las varillas superiores y las inferiores; la verificación de separación libre, la longitud de traslape, el dibujo de la sección y el peso de la tabla de doblado usan las varillas tal como quedan colocadas.

## Traslapes y anclaje

Las barras más largas que la {{ui:Longitud de varilla comercial (mm)}} (12000 de inicio) se cortan en piezas, traslapadas. Los {{ui:Traslapes de los grupos de barras}} bajo las propiedades del elemento fijan dónde van los traslapes (vea "Dónde van los traslapes"). La tabla {{ui:Traslapes y anclaje}} enumera cada traslape y cada anclaje: lo que se requiere, con la cláusula y sus términos, y lo que tiene el detalle.

- Una longitud de traslape de 0 significa «según se requiera»: la longitud que da la norma, redondeada hacia arriba a 25 mm.
- Las varillas horizontales de un muro se traslapan como varillas superiores (ACI 318-19 ψt = 1.3, EN 1992-1-1 mala adherencia), porque tienen más de 300 mm de concreto fresco debajo.
- En una viga, la pieza traslapada va pegada a la otra hacia la mitad del peralte, para no chocar con la varilla vecina ni con el estribo.
- Escriba su propia longitud de traslape para usarla en su lugar. Si es menor que la requerida, es un problema (vea abajo) y se marca con * en la tabla.
- El anclaje se mide desde la cara del apoyo hasta el extremo de la barra dentro del apoyo. Una viga sin apoyo conocido lo indica en lugar de verificarlo.
- Una columna apoyada en una zapata se traslapa con las barras de arranque de la zapata, y con otra columna, con las barras de esa columna: su traslape también se verifica.

### Dónde van los traslapes

{{ui:Traslapes en un grupo de barras}} ofrece tres patrones. Se aplican a las barras superior e inferior de una viga, a las barras de una columna y a las barras de una losa o un muro.

- {{ui:A separaciones iguales}}: todas las barras del grupo se traslapan en las mismas secciones, repartidas por igual a lo largo del tramo (como antes).
- {{ui:Escalonados}}: una de cada dos barras se traslapa más adelante, a 1.3 longitudes de traslape de su vecina, de modo que no se traslapan a la vez más de la mitad de las barras. La longitud de traslape se calcula para esa proporción. En EN 1992-1-1 son ρ1 y α6 de 8.7.3 (la mitad de las barras: α6 = 1.41 en lugar de 1.5). En ACI 318-19 la proporción no cambia la longitud: la clase fijada en Configuración se mantiene, y la Clase A queda a su elección solo cuando se traslapa como máximo la mitad de las barras y el acero dispuesto es al menos el doble del requerido (DetailCraft no conoce el acero requerido). La tabla de doblado enumera entonces las dos longitudes de corte con una marca cada una, y el peso cuenta todos los traslapes.
- {{ui:En posiciones}}: escriba los lugares de los centros de traslape, en milímetros a lo largo del miembro desde su inicio (una viga desde su inicio, una columna desde su base, una losa o un muro a lo largo de la barra desde el borde). Todas las barras se traslapan allí. También puede arrastrar un traslape: vea abajo. Un lugar fuera de las barras o a menos de un traslape de otro no se usa y se lista en las verificaciones; si las piezas siguen siendo más largas que la longitud comercial, también se lista.

**Arrastrar un traslape en la vista.** Seleccione una viga; cada traslape muestra un agarre (una bola naranja sobre la varilla). Púlselo y arrastre a lo largo de la varilla: el traslape conserva su longitud y se mueve con el puntero, en pasos de 5 mm. Se detiene, y la línea de estado dice por qué, en una zona sin traslapes (para esa capa), en el extremo de la varilla o a una longitud de traslape del siguiente traslape. Hay un agarre por cada varilla traslapada, sobre la línea de la propia varilla; acerque la vista para distinguir las vecinas. Un arrastre mueve solo el traslape de esa varilla, en un paso de deshacer. Mantenga pulsada {{key:Shift}} para llevar todas las varillas de esa capa al lugar al que arrastra; la otra capa no cambia. Solo vigas: las columnas, las losas y los muros conservan una sola lista de lugares para el elemento, que se cambia escribiéndolos. El agarre necesita una vista que no mire de frente a lo largo de la varilla.

### Un traslape para una sola varilla {#a-lap-for-one-bar}

Una viga guarda los lugares de sus traslapes por capa (superior, inferior) y por varilla. Una varilla con lugares propios usa los suyos; si no, usa los de su capa; si no, decide el patrón elegido arriba. Así, una varilla que usted arrastró se queda donde la puso cuando cambia el patrón, y las demás de un grupo escalonado se quedan donde estaban.

En {{ui:Ubicaciones por capa y por barra}} (aparece con {{ui:En posiciones}}, o en cuanto una varilla o una capa tiene lugares propios) escriba una lista para las varillas superiores o las inferiores, o déjela vacía para usar la lista de arriba. Debajo se lista cada varilla con lugares propios, con {{ui:Quitar}}, que la devuelve con su capa; {{ui:Igual para todas las barras}} las quita todas en esa capa. Las varillas se cuentan a lo ancho de la viga, desde 1.

En una capa donde hay varillas con lugares propios, o con {{ui:En posiciones}}, la longitud de cada traslape sigue la proporción de varillas de la capa traslapadas a menos de una longitud de traslape de él, y {{ui:Traslapes y anclaje}} muestra la proporción cuando es menor del 100 %. En EN 1992-1-1 (8.7.3) una proporción menor da un traslape más corto: una varilla de cuatro traslapada sola cuenta como el 25 %. En ACI 318-19 la proporción no cambia la longitud: se mantiene la clase elegida en Configuración. Una longitud de traslape que usted escribe se usa tal cual.

Si reduce el número de varillas, se descartan los lugares de las que ya no existen, y {{ui:Problemas}} dice cuáles. La nota desaparece cuando vuelve a cambiar los lugares de esa capa.

{{ui:Marcar una zona sin traslapes}} agrega una zona (desde, hasta y las barras que cubre: todas, superiores o inferiores), para el centro de las barras inferiores de una viga o los extremos de una columna. Los traslapes quedan fuera de ella: un traslape que toca una zona se mueve al lugar más cercano, en pasos de 25 mm, donde cada pieza sigue dentro de la longitud comercial. Un traslape que no puede se lista en las verificaciones con su lugar y se queda donde estaba. Una zona puede acercar los traslapes de dos vecinos a menos de la distancia de escalonamiento.

{{ui:Las barras traslapadas se dibujan}} elige {{ui:Lado a lado}} (la pieza traslapada queda a un diámetro de barra junto a la otra), {{ui:Una línea, con una marca en cada extremo del traslape}} o {{ui:Una línea, con una marca de traslape}}. Esto también fija dónde se sitúan las barras en la vista 3D y en el archivo IFC, y las marcas se dibujan en la vista y en el plano de taller; las longitudes de corte y los pesos no cambian.

No cubierto: varillas de vigas, losas y muros dobladas hacia un traslape (las de columnas sí: vea [Varillas de columna bajo una columna más angosta](topic:reinforced-concrete#column-bars-under-a-narrower-column)), acopladores en las varillas de los elementos de concreto, empalmes soldados. Las varillas curvas de un [muro curvo](#a-curved-concrete-wall) llevan traslapes como las rectas. Una varilla colocada a mano admite [ganchos, piezas de extremo y quiebros](topic:reinforced-concrete#ends-cranks-flip-and-split), y tiene sus propios traslapes, sea recta, doblada o curvada: vea [Traslapes en varillas colocadas](topic:reinforced-concrete#laps-on-placed-bars).

**ACI 318-19** (SI): barras rectas en tensión 25.4.2.3 (la tabla, con ψt, ψe, ψg, λ), ganchos estándar 25.4.3.1 ([sus dos factores](topic:reinforced-concrete#the-two-factors-of-a-hook) según la tabla 25.4.3.2), barras en compresión 25.4.9.2, traslapes en tensión 25.5.2.1 (Clase B, o Clase A en la configuración), traslapes en compresión 25.5.5.1 (con fy mayor de 550 MPa, no menos que el traslape en tensión).

**EN 1992-1-1**: anclaje 8.4.4 con fbd de 8.4.2 (adherencia buena o mala), traslapes 8.7.3 con α6 para cada barra traslapada en una misma sección. γc, γs y αct inician con los valores recomendados; configure los de su anexo nacional.

### Los dos factores de un gancho {#the-two-factors-of-a-hook}

El largo que una varilla con gancho necesita dentro de su apoyo depende de dos factores. {{ui:Factor de gancho ψr}} y {{ui:Factor de gancho ψo}}, en los ajustes de la pestaña {{ui:Concreto}}, dicen cómo se halla cada uno:

- {{ui:según el dibujo}}: ψr es 1.0 cuando las varillas con gancho están a seis diámetros o más entre centros; si no, 1.6. ψo es 1.0 cuando el gancho termina dentro de los estribos de una columna de concreto del modelo con 60 mm o más de recubrimiento a su lado, o con seis diámetros de recubrimiento a su lado, estén donde estén los estribos; si no, 1.25. Dentro de los estribos quiere decir por todos los lados: un gancho que queda en el recubrimiento de la cara opuesta está fuera de ellos. Los proyectos nuevos empiezan así.
- {{ui:1.0, puesto a mano}}: es decisión del ingeniero. La revisión dice que no se midió.
- {{ui:el valor mayor, 1.6}} (1.25 en ψo): lo que tienen los proyectos de antes, hasta que usted lo cambie.

Antes de cambiar los largos de las vigas que ya están en el proyecto, DetailCraft las lista con el largo que se pedía y el que se pediría. Las varillas no se mueven. La tabla {{ui:Traslapes y anclaje}}, junto a cada viga, dice qué se midió. Ejemplo: una viga de 300 mm de ancho con dos varillas #6 arriba, 28 MPa, en una columna de 400 × 400: las varillas están a 182 mm y tienen 99.5 mm a su lado, así que el gancho necesita 249 mm, no 497, y tiene 350.

Las varillas mayores que la #11 (H32) conservan siempre los valores mayores. Los estribos alrededor de los ganchos dentro del nudo, otro camino a ψr 1.0, no se cuentan, aunque el nudo los tenga. ACI 318-25 trae otra fórmula para los ganchos, que aquí no se usa.

## Hojas de malla

La capa inferior o superior de una losa, y la cara cercana o lejana de un muro, pueden llevar hojas de malla electrosoldada en lugar de barras. Bajo el elemento seleccionado, elija {{ui:Malla}} en {{ui:Armado}} para la capa. Las barras de la capa no se generan mientras está la malla; elija {{ui:Barras}} otra vez y regresan.

Escriba la hoja: el diámetro y la separación de los alambres a lo largo y a lo ancho, su longitud y ancho, cuánto sobresale cada juego de alambres más allá del último alambre del otro juego, y qué alambres quedan más cerca de la cara. Los valores empiezan como ejemplos sencillos (alambres de 8 mm a 200 mm en ambos sentidos, una hoja de 4800 por 2400 mm, traslapes de 250 mm). Ajústelos a la hoja y a los traslapes que haya elegido su ingeniero: DetailCraft no tiene una tabla de hojas estándar ni aplica ninguna regla de código al traslape, así que lo que escribe es lo que se coloca. {{ui:Guardar como}} guarda un tipo de hoja con la estructura para la próxima capa; {{ui:Eliminar}} lo elimina.

En una viga que pasa por columnas se acota cada claro libre, y la sección es del primer claro. {{ui:Planos del concreto}}, en {{ui:Norma de diseño y materiales}}, acomoda el plano de una columna con sus nombres y medidas fuera de las varillas y las dos vistas juntas, y el de una viga con sus nombres, traslapes, medidas y notas sin encimarse. Los proyectos nuevos lo traen; en uno anterior, elíjalo usted.

Las hojas se colocan desde la {{ui:Esquina de inicio}} en filas, cada una traslapada con la anterior por el traslape a lo largo y a lo ancho. Se cortan en el borde del concreto menos el recubrimiento. Un vano dentro de una hoja se recorta de ella y la hoja queda de una pieza; uno que la cruza por completo deja dos piezas, y una pieza más angosta que una separación de alambre se omite (la pestaña dice cuántas). {{ui:Cada segunda fila empieza con media hoja}} escalona las juntas; {{ui:Desfase de todas las hojas}} mueve todas las hojas, y los bordes se vuelven a cortar. El centro del alambre exterior queda a un recubrimiento más la mitad de su diámetro de la cara, y el alambre interior queda contra él.

El plano bajo el formulario muestra el contorno de cada hoja, una diagonal y su marca: M1 para una hoja completa, M1a, M1b para los tamaños cortados. Haga clic en una hoja para {{ui:Mover}}la una distancia escrita o {{ui:Retirar}}la; {{ui:Regresar}} devuelve una hoja retirada. Cada cambio es un paso de deshacer. La vista 3D dibuja cada alambre como una línea fina, o solo el contorno de cada hoja por encima de 500 hojas.

{{ui:Hojas de malla por pedir}} enumera las hojas completas y las piezas cortadas por tamaño con la cantidad, el área colocada, el área comprada (cada pieza sale de una hoja entera; los recortes no se reutilizan) y el peso de los alambres colocados a 7,850 kg/m³. {{ui:Lista de malla como CSV}} o {{ui:Salida}} › {{ui:Más}} › {{ui:Lista de malla (CSV)}} la guarda como archivo de hoja de cálculo. El plano de taller de la losa o el muro muestra las hojas con sus marcas, los traslapes acotados una vez a lo largo y una vez a lo ancho, y el recubrimiento. La tabla de doblado no enumera la malla.

La verificación de recubrimiento lee la malla en su cara y en los bordes y nombra la capa. Las verificaciones de separación y traslape del código de diseño no se aplican a la malla: los traslapes quedan como se escriben. No cubierto: muros con la parte superior inclinada, losas inclinadas, malla y jaulas dobladas, malla en vigas, columnas y zapatas, malla en la exportación IFC (las hojas se omiten).

### Malla en una losa por puntos {#mesh-in-a-slab-by-points}

El formulario y la lista son los mismos. Cada hoja se corta a lo largo de los lados de la losa, inclinados o no, y alrededor de sus aberturas, menos el recubrimiento. Cada forma de pieza cortada tiene su propia marca, y el plano muestra cada pieza con su diagonal y su marca. La capa superior va con líneas discontinuas. Con malla en las dos capas, sus marcas y traslapes dicen además "sup.".

- **No se agregan alambres ni varillas a lo largo de un corte**, ni alrededor de una abertura en la malla. Las verificaciones lo dicen. Agréguelos si su ingeniero los pide.
- Una pieza más angosta que una separación de alambres se omite, y las verificaciones dan su área.
- Si una hoja queda en varias piezas, se compra una sola vez.
- Las hojas que retiró o movió siguen siendo las mismas cuando cambia una esquina. Si la losa queda más larga o más ancha, revíselas: las hojas se cuentan desde sus bordes.
- En un papel chico puede no haber lugar para las marcas de los pedazos chicos. Una nota en el plano dice cuántos van sin ella; un papel más grande las muestra.
- Sobre [losacero](topic:deck) la malla va solo en la capa superior. Si quedara por debajo de la parte alta de las crestas, una verificación dice cuánto.
- Una losa de una versión anterior que tenía malla elegida antes de dibujarse por puntos conserva sus varillas hasta que presione {{ui:Colocar la malla}}.

Un proyecto con esta malla necesita esta versión.

## Vigas en las columnas {#beams-at-the-columns}

{{ui:Vigas en las columnas}}, en {{ui:Norma de diseño y materiales}} de la pestaña {{ui:Concreto}}, dice qué hacen las varillas donde una viga pasa por una columna o se cruza con otra viga. Los proyectos nuevos lo traen puesto. Un proyecto que ya existe conserva sus varillas hasta que usted elija: entonces una ventana dice qué vigas cambian, cuánto, cuántos estribos quedan, qué verificaciones cambian y cuántas marcas cambian. Nada cambia hasta que usted acepta, y se puede deshacer.

**Estribos.** Paran en las dos caras de cada columna por la que pasa la viga, y cada claro libre tiene sus zonas de extremo, con el primer estribo a la distancia de la cara que usted puso. Un tramo en el que no caben dos lleva un solo estribo, y si no cabe ninguno las verificaciones lo dicen. El plano de la viga acota cada claro. Se toma que la viga pasa por una columna cuando:

- la columna va desde abajo de la viga hasta la cara de arriba de la viga, y la viga sigue más allá de las dos caras;
- al menos dos tercios del ancho de la viga quedan sobre ella, y la línea del centro de la viga cruza su cuerpo, no solo una esquina;
- hay algo que la sostiene: la columna o la zapata de abajo.

En cualquier otro caso los estribos siguen, y las verificaciones de la viga dicen por qué. Una viga que empieza o termina dentro de una columna se trata como antes. Un muro no se toma como columna.

**Vigas que se cruzan.** Las varillas de dos vigas no pueden ocupar el mismo lugar dentro de una columna. Arriba, las varillas de una viga van por debajo de las de la otra. Si una viga tiene más peralte, o su cara de arriba está más alta, sus varillas se quedan arriba. Entre vigas iguales se quedan arriba las que van en X, o las que van en Y si usted lo elige. Abajo es al revés: las varillas de una viga van por encima de las de la otra. Una varilla es recta, así que cambia de nivel en todo su largo, y los estribos quedan más cortos. Para decidirlo en una viga, selecciónela y use {{ui:Donde se cruza con otra viga}}.

**Donde los niveles no coinciden.** Solo se mueven las varillas de arriba respecto a las de arriba, y las de abajo respecto a las de abajo. Las de abajo de una viga todavía pueden quedar en el mismo lugar que las de arriba de otra que está a un nivel más bajo, y las laterales en el de cualquier varilla de la otra viga. Por esas no se mueve nada: las verificaciones de las dos vigas advierten, con los nombres, cuáles varillas son y por cuántos mm. Cambie el nivel, el peralte o el recubrimiento de una de las vigas, o cuántas varillas laterales lleva, o pregunte al ingeniero qué varillas pueden parar o doblarse ahí.

**Varillas de vigas junto a las de columnas.** Con {{ui:Varillas de vigas junto a las de columnas}} puesto, una varilla de viga que toparía con una varilla vertical de una columna se corre a un lado, lo menos posible, hasta dejar {{ui:Espacio libre a las varillas de la columna, mm}}. Empieza en 5 mm. Ese dato es suyo, por las corrugaciones y las tolerancias: el reglamento no da ninguno. Los proyectos nuevos lo traen puesto; en uno anterior, elíjalo, y la ventana dice primero qué varillas se corren y cuánto. Tres cosas no cambian nunca: las varillas de esquina, que sostienen los dobleces de los estribos; la distancia libre que pide el reglamento entre las varillas de una capa (ACI 318-19 25.2.1, lo mayor entre 25 mm y la varilla); y, con ACI 318-19, la separación máxima de la tabla 24.3.2. Ejemplo: una viga de 300 mm con tres #7 abajo, sobre columnas de 400 con tres #8 en cada cara. La varilla de en medio se corre 28.8 mm, y quedan 38.3 mm hasta la siguiente. Si no cabe todo el espacio libre que pide, pero sí uno menor, la varilla pasa con el mayor que haya, y las verificaciones dicen cuánto. Las verificaciones lo dicen, y el plano de la viga da el lugar de cada varilla desde el lado izquierdo de la sección. Como las varillas quedan más juntas de un lado, un traslape o un gancho puede pedir más largo: la ventana lo dice antes de que usted acepte.

**Lo que todavía ocupa el mismo lugar.** Donde ningún lugar sirve, no se mueve nada, y las verificaciones de los dos elementos dicen qué varillas, con qué elemento, cuántos mm y qué hay que decidir:

- una varilla de esquina contra una de la columna: cambie el ancho o el recubrimiento de la viga, o las varillas de la columna;
- una varilla entre ellas sin espacio: haga más ancha la viga, o use menos varillas. Si lo que lo impide es la separación máxima de la tabla 24.3.2, la verificación lo dice: use más varillas, no menos;
- las varillas laterales, y los ganchos de arriba de las varillas de la columna contra las de arriba de la viga: pregunte al ingeniero;
- las varillas laterales que atraviesan los ganchos de 90° de su propia viga, en sus extremos: pregunte al ingeniero si pueden terminar antes del gancho o pasar por dentro de él. El programa todavía no las dibuja así;
- dos vigas en una misma línea que terminan en la misma columna: sus varillas llegan al lado opuesto en las mismas esquinas. Si deben seguir de largo, haga una sola viga: borre una y lleve el extremo de la otra hasta la última columna.

La [revisión de interferencias](topic:clash-check) tiene entonces una regla más, varillas contra varillas, que las pone en lista una por una, con su marca, y va a cada una. En un proyecto anterior con reglas propias, agregue usted esa regla.

**Qué cambia en las verificaciones.** Una viga cuyas varillas se movieron tiene menos peralte efectivo. Una viga de 600 mm con 40 mm de recubrimiento, estribos #3 y varillas #6 arriba tiene 541 mm arriba; por debajo de otras varillas #6 tiene 522 mm. Las verificaciones dicen las dos cifras, y la separación de los estribos va por el menor de los dos peraltes. Dígaselo a su ingeniero: la resistencia de la viga no se verifica en esta pestaña.

Donde un traslape cae dentro de una columna no hay estribos alrededor, así que con ACI 318-19 los traslapes de esa cara pueden ser más largos. Las verificaciones lo dicen. Es mejor mover el traslape: vea [Dónde van los traslapes](topic:reinforced-concrete#where-the-laps-go).

**Estribos de la columna dentro del nudo.** {{ui:Estribos de columna dentro de los nudos con vigas}} dice qué hacen los estribos de una columna donde le llegan vigas. Con {{ui:en todos los nudos}}, que traen los proyectos nuevos, cada altura libre tiene sus propias zonas de extremo y el nudo lleva sus propios estribos: a no más de 200 mm, al menos dos dentro del peralte de la viga menos peraltada (ACI 318-19 15.3.1.3 y 15.3.1.4), y a alturas donde pasan libres de las varillas de las vigas. Si no hay tal altura, se dibujan a distancias iguales y las verificaciones lo advierten. Ejemplo: una viga de 600 mm de peralte lleva tres estribos dentro del nudo, a 175 mm. El plano de la columna acota cada altura libre y cada nudo, y dice cuántos estribos lleva el nudo; si no están a distancias iguales, da la mayor con ≤ y la altura de cada uno en las notas.

Donde la columna termina en el nudo, como bajo una azotea, ningún estribo queda en el recubrimiento de su extremo superior ni más arriba de donde las varillas empiezan a doblarse en sus ganchos: ahí no sujetaría nada. El mismo recubrimiento se guarda donde una columna más angosta se apoya en esta y deja su borde descubierto. Si bajo esa altura no caben dos estribos en la viga menos peraltada, las verificaciones lo dicen y el nudo no cumple; si sobre el último queda más que la separación entre estribos, dicen cuánto.

El reglamento permite un nudo sin estribos solo cuando se cumplen tres cosas: las vigas lo confinan por sus cuatro lados, el marco no es parte de lo que resiste sismos y el edificio no está en la categoría sísmica D, E ni F (15.3.1.1). DetailCraft solo puede ver la primera. Al elegir {{ui:no donde las vigas confinan el nudo por sus cuatro lados}} usted declara las otras dos; si no tiene certeza de ambas, pregunte al ingeniero. Una viga confina un lado cuando cubre tres cuartos de él, sigue más allá de la columna al menos su propio peralte, la atraviesa sin terminar en ella y tiene las varillas y los estribos mínimos (15.2.8). Donde alguna no cumple, el nudo conserva sus estribos y las verificaciones dicen por qué. Sin estribos en el nudo, el último de abajo queda a no más de 75 mm bajo el refuerzo más bajo de la viga menos peraltada (10.7.6.2.2).

No se verifica: la resistencia del nudo, los estribos y amarres contra las varillas de otro elemento (se amarran donde quepan), los traslapes de una columna contra las esperas o la columna de abajo, el tamaño del agregado, que 25.2.1 también pide, las vigas que no están a nivel, ni las vigas que se cruzan donde no hay columna. Las vigas que se cruzan a un ángulo que no es de 90° se dejan como están, con una advertencia.

## Vigas de marcos a momento {#beams-of-moment-frames}

La clase de marco la dice el ingeniero, en {{ui:Marco a momento del que son parte las columnas y las vigas (ACI 318, capítulo 18)}} de la pestaña {{ui:Concreto}}, o para una viga en {{ui:Marco a momento}}. El programa nunca la elige, y decirla no cambia ninguna varilla. Las verificaciones de la viga miran entonces más cosas, todas medidas en las varillas como se dibujan:

| Qué | Marco intermedio | Marco especial |
| --- | --- | --- |
| Varillas a todo lo largo, arriba y abajo | 2 en cada cara (18.4.2.1) | 2 en cada cara, y el acero mínimo en las dos (18.6.3.1) |
| Zonas extremas | 2 h desde cada cara (18.4.2.4) | 2 h desde cada cara (18.6.4.1) |
| Estribos en las zonas | d/4, 8 db de la varilla menor, 24 db del estribo, 300 mm | d/4, 150 mm, 6 db con Grado 420 o 5 db con Grado 550 (18.6.4.4) |
| Primer estribo | a 50 mm de la cara | a 50 mm de la cara |
| Entre las zonas | d/2 (18.4.2.5) | d/2 (18.6.4.6) |
| Ganchos de los estribos | 135° | 135° |
| Traslapes | sin límite aquí | fuera de los nudos y de 2 h a sus lados, con estribos a d/4 o 100 mm (18.6.3.3) |
| Tamaño | sin límite aquí | claro libre 4 d, ancho, y cuánto sobresale de la columna (18.6.2.1) |
| Acero máximo, varillas sujetas | sin límite aquí | 2.5% o 2% (18.6.3.1), y esquinas o estribos suplementarios (18.6.4.2) |
| Resistencias en las caras | abajo 1/3 de arriba, 1/5 en cualquier lugar (18.4.2.2) | abajo 1/2 de arriba, 1/4 en cualquier lugar (18.6.3.2) |

Por ejemplo, una viga de 300 × 600 mm con 3 #7 abajo, 2 #6 arriba, recubrimiento de 40 mm y estribos #3 necesita zonas de 1200 mm. En un marco especial sus estribos van ahí a no más de 114.3 mm, 6 veces la #6, así que 125 mm no cumple; en un marco intermedio el límite es 134.8 mm, un cuarto del peralte efectivo, y 125 mm basta.

Las zonas empiezan en las caras de lo que sostiene la viga en el modelo: columnas, muros, pedestales de zapatas y otras vigas en las que termina o se apoya. Una columna que está sobre la viga no la sostiene, tampoco en su extremo, y una que está solo en parte debajo de ella, bajo menos de dos tercios de su ancho, no se toma como apoyo: la verificación nombra ambos casos. Donde descansa en otra viga la verificación lo dice, porque las vigas de un marco especial llegan a columnas. Un extremo que nada sostiene se toma como la punta libre de un voladizo, sin zona ahí, y también se dice. Donde nada sostiene la viga, o dos vigas se cruzan sin columna, la verificación dice qué no se sabe.

Dos botones cambian la viga, cada uno como un solo paso que se puede deshacer, después de decir qué cambiaría y qué fallaría entonces:

- {{ui:Poner estas zonas…}} cambia los ganchos, las zonas y las separaciones de los estribos, y la longitud de apoyo donde un muro, un pedestal o una viga sostiene un extremo. Donde hay traslapes entre las zonas de un marco especial, lleva los estribos de todo ese tramo a 100 mm o menos, y también los de las zonas extremas si un traslape entra en ellas. {{ui:Poner las zonas en todas las vigas…}} lo hace en todas las vigas de un marco intermedio o especial. Sobre columnas dentro del largo de la viga, las zonas empiezan en las caras solo donde {{ui:Vigas en las columnas}} hace que los estribos paren ahí; eso lo elige usted y el botón solo se lo dice. Antes de que acepte, nombra también las otras vigas y columnas que siguen sin cumplir verificaciones del marco.
- {{ui:Sacar los traslapes de nudos y zonas…}} es para marcos especiales. Marca los lugares sin traslapes y, donde los pasos iguales no caben entre ellos, escribe los lugares de los traslapes. Dice que no donde un traslape no cabe.

Las resistencias en las caras se calculan solo con las varillas de la viga. Con una losa en el modelo sobre la viga o contra su costado, o con varillas de arriba o de abajo que no consta que estén ancladas, aparecen como no verificadas. La fuerza axial se pide en {{ui:Mayor compresión axial con sismo, Pu (kN)}}: sin ella, esa verificación queda abierta.

:::warning
No se verifica, y siempre se dice: el cortante que producen las resistencias de los extremos, los nudos y cómo entran en ellos las varillas, los lugares lejos de los extremos donde la viga podría fluir, y que el acero sea ASTM A706. En las vigas no se dibujan más ramas que las dos del estribo, así que una viga de marco especial con cuatro varillas o más en una cara no cumple la verificación de varillas sujetas. Dos límites de ACI 318-25 son más estrictos, el ancho y cuánto sobresale la viga de la columna: una nota lo dice donde solo se cumple una edición. Con el Eurocódigo 2 no se verifica nada de esto. El diseño lo firma un ingeniero.
:::

## Varillas de columna bajo una columna más angosta {#column-bars-under-a-narrower-column}

Donde una columna se apoya en otra más ancha, las varillas de la de abajo tienen que entrar para traslapar con las de arriba. {{ui:Varillas de columna bajo una columna más angosta}}, en {{ui:Norma de diseño y materiales}}, dice cómo. Con {{ui:dobladas hacia el traslape con las de arriba}}, que traen los proyectos nuevos, cada varilla se dobla dos veces: entra inclinada y sigue recta, junto a su varilla de la columna de arriba y por su lado interior. Un proyecto que ya existe conserva sus varillas rectas hasta que usted elija. Una ventana nombra antes las columnas que cambiarían, aquellas cuyas varillas no se pueden doblar y las marcas que serían de otras varillas.

- **Pendiente.** Nunca más de 1 en 6 (ACI 318-19 10.7.4.1). Una varilla de esquina entra en los dos sentidos, así que se corre más que una del centro de una cara; todas las de la columna toman el largo de la que más se corre, y así los dobleces quedan a dos alturas. Ejemplo: 400 mm bajo 300 mm, varillas #8, estribos #3, 40 mm de recubrimiento. La varilla del centro de una cara se corre 75.4 mm y la de esquina 96.1 mm, así que todas se inclinan en 577 mm de altura.
- **Dónde van los dobleces.** El de arriba queda según {{ui:Doblez superior, mm bajo el extremo superior de la columna}}: 50 mm al comenzar. El reglamento no dice dónde, así que la cifra es suya. Cuanto más abajo, más varillas de las vigas puede encontrar: lea después las verificaciones de las vigas.
- **Estribos.** Entre los dobleces cada estribo tiene la medida de su altura, para sujetar ahí las varillas de esquina, y lleva marca propia; el plano da su altura junto a la marca. Si las varillas salen hacia una cara y dejan a los estribos menos concreto que el recubrimiento de la columna, las verificaciones dicen cuánto. Hay uno a no más de 150 mm de cada doblez (10.7.6.4.2). Deben resistir una vez y media la parte horizontal de la fuerza en las varillas; DetailCraft no conoce esa fuerza, así que no se verifica: pregunte al ingeniero.
- **En las listas.** La forma es Z: A, B y C son sus tres tramos, medidos sobre el eje de la varilla de doblez a doblez, y D lo que un extremo se aparta de la línea del otro. D tiene su columna en la tabla de doblado, en su CSV y en la hoja de doblado, solo cuando hay una varilla de esta forma.

**Cuándo no se doblan.** Suben rectas, y las verificaciones de las dos columnas lo dicen con las cifras:

- una cara está desalineada 75 mm o más: el reglamento no permite varillas dobladas (10.7.4.2). Hacen falta varillas de espera aparte, y las da el ingeniero; DetailCraft no las dibuja;
- las dos columnas tienen distinto número de varillas, o una está girada, o la de arriba sobresale de una cara de la de abajo, o hay dos columnas sobre una;
- el doblez no cabe entre el traslape del pie de la columna y su extremo superior, o entre las varillas del traslape quedaría menos del espacio libre mínimo (25.5.1.2).

Una columna igual de ancha que la de arriba conserva sus varillas rectas, dibujadas en el mismo lugar que aquellas con que traslapan, y sus verificaciones lo dicen. Para doblarlas un diámetro hacia adentro, o para dejar una columna como está, selecciónela y use {{ui:Dobladas hacia el traslape de arriba}}.

Con el Eurocódigo 2 las cifras siguen siendo las del ACI 318, y las verificaciones lo dicen: no se verifica lo que pide aquí el Eurocódigo 2.

## Dividir columnas de concreto {#split-concrete-columns}

Una columna alta se puede convertir en varias, una sobre otra, todas de la altura que usted indique.

1. Seleccione una o varias columnas de concreto. El formulario {{ui:Dividir columnas de concreto}} está en {{ui:Propiedades}}; {{ui:Dividir…}}, en {{ui:Edición}} › {{ui:Más}}, lo lleva a él.
2. Escriba la {{ui:Longitud de cada pieza (mm)}}. Se mide desde el pie hacia arriba.
3. En {{ui:El sobrante va}} elija {{ui:Arriba}}, {{ui:Al pie}} o {{ui:Repartido por igual, al pie y arriba}}.
4. Lea en qué queda cada columna y cuánto mide el traslape sobre cada junta, y elija {{ui:Dividir}}. Es un solo paso de deshacer.

Si también hay miembros de acero seleccionados, el formulario es el del acero: elija ahí {{ui:Cada cierta longitud}} y deje la separación en 0 ([Dividir](topic:select-and-change#split)).

- **Varillas.** Las de cada pieza suben a la pieza de arriba y se traslapan ahí, con el traslape que el programa calcula para cualquier columna que está sobre otra. Una columna de 12000 mm cortada cada 3000 da cuatro de 3000 y tres juntas. Lleva más acero que la columna entera, y las varillas cambian de largo y de marca. Si usted escribió un traslape menor que el necesario, el formulario lo dice antes de dividir.
- **Lo que se conserva.** La primera pieza conserva el nombre; las demás no tienen hasta que usted se lo dé. La última conserva lo que hacían las varillas en la parte superior. Una ménsula se va con la pieza en la que está.

Una columna queda entera, y el formulario dice por qué, cuando:

- un corte quedaría dentro de una viga o una losa, o en su cara inferior, también si la losa toma solo una parte de la columna. En su cara superior sí se permite: dé una longitud que lleve la junta ahí;
- un corte pasaría por una ménsula;
- una pieza mediría menos de 300 mm de alto, o no alcanzaría para el traslape que sube desde abajo;
- sus varillas vinieron de un archivo, o tiene varillas colocadas a mano;
- tiene traslapes en posiciones escritas por usted, o zonas sin traslapes. En {{ui:Traslapes de los grupos de barras}} elija otra opción, por ejemplo {{ui:A separaciones iguales}}, y quite las zonas.

:::warning
Revise después las {{ui:Verificaciones}} de las piezas. El traslape queda al pie de cada pieza, y en una columna de un marco especial a momento un traslape al nivel del piso nunca cumple: vea [Columnas de marcos a momento](topic:concrete-column-reinforcement#columns-of-moment-frames). El ingeniero decide dónde puede llevar junta una columna.
:::

Las vigas de concreto no se dividen: el programa no tiene una junta con varillas que pasen de una viga a la otra. Solo por sus varillas, una viga larga no lo necesita, porque las que pasan del largo comercial ya se traslapan dentro de ella.

## Varillas colocadas a mano, y juegos a lo largo de una trayectoria {#bars-placed-by-hand-and-sets-along-a-path}

Elija {{ui:Colocar barra}} en la pestaña {{ui:Concreto}}. En el panel de la derecha elija el tamaño de varilla y la forma, escriba sus ramas (el dibujo las nombra como las columnas de la lista de varillas; véase [Referencia de varillas](topic:rebar-reference#shapes)) y el recubrimiento libre.

1. **Colocar.** Haga clic en una cara de un elemento de concreto: la varilla queda en el plano de esa cara, metida hacia dentro el recubrimiento más media varilla. Un clic fuera del concreto usa el nivel o el plano de rejilla elegido en {{ui:Dibujar en}}. Se ajusta a nodos, esquinas y bordes de concreto y extremos de varilla.
2. **Girar.** Mueva el puntero para girar la varilla en pasos de 15°, o escriba el ángulo. Haga clic, pulse {{key:Enter}} o elija {{ui:Fijar barra}}.

Una varilla de {{ui:Cualquier otra doblez}} se dibuja punto por punto sobre una cara o un plano; {{key:Enter}} la crea y {{key:Backspace}} quita el último punto. Un nodo al que se ajusta por encima o por debajo de la primera cara conserva su lugar en el espacio, así que la varilla puede salirse de un plano.

### Varillas curvadas y fuera de un plano {#curved-bars-and-bars-out-of-one-plane}

Con {{ui:Cualquier otra doblez}} elegido también puede escribir la varilla, un punto en cada línea como `x, y, z, radio` en los ejes del modelo, y elegir {{ui:Crear barra}}. Los puntos están donde se cortarían las ramas rectas. `z` y el radio se pueden omitir, y `@` cuenta desde el punto anterior. El radio se mide hasta el eje de la varilla; sin él, la esquina toma el doblez mínimo del tamaño de varilla. Un radio grande hace una curva larga: una varilla con 3000 mm rectos, un radio de 4000 mm que gira 60° y otros 3000 mm rectos se escribe `0, 0, 0`, luego `5309.4, 0, 0, 4000` y luego `7964.1, 4598.1, 0`. Se rechaza una varilla que gira medio círculo o más en un solo punto: dé dos esquinas a ese doblez.

En {{ui:Propiedades}} los mismos puntos aparecen en los ejes propios de la varilla, con la tercera coordenada y el radio donde los tiene. Arrastre el agarre naranja de un punto para mover ese punto; se mueve en el plano que más de frente le queda, así que gire la vista para moverlo en otra dirección. El agarre del primer punto mueve toda la varilla. Un radio menor que el doblez mínimo del tamaño se acepta y se indica en Propiedades.

### Un juego a lo largo de una trayectoria {#a-set-along-a-path}

Seleccione una varilla colocada y elija {{ui:A lo largo de una trayectoria}}. Haga clic en los puntos de la trayectoria, o escríbalos como `x, y, z` (`@dx, dy, dz` cuenta desde el punto anterior), y elija la regla: separación máxima, número fijo, número a una separación o separación libre mínima. Todas las varillas y su número se ven antes de elegir {{ui:Crear juego}} o pulsar {{key:Enter}}.

Cada varilla queda perpendicular a la trayectoria y gira con ella. En una esquina ninguna queda a menos de media separación, salvo que la regla ponga una en la propia esquina (entonces toma el plano bisector). Con una separación máxima se agrega una varilla cuando hace falta para que no haya dos vecinas más separadas de lo que usted escribió. {{ui:Libre al inicio}} y {{ui:Libre al final}} acortan el tramo; {{ui:Lado de la trayectoria}} pasa las varillas al otro lado.

### Cambiarlas {#changing-them}

Seleccione una varilla o un juego. {{ui:Propiedades}} contiene la marca, el tamaño, la forma, las ramas, el giro, el lugar o los puntos de la trayectoria y la regla, y muestra el número de varillas, la longitud de corte, la longitud total y el peso. Arrastre los agarres naranjas para mover un punto de la trayectoria, o el lugar y el giro de una varilla suelta. {{ui:Desplazar}}, girar, reflejar, copiar y {{ui:Eliminar}} funcionan como con las demás piezas, y cada cambio es un paso de deshacer.

Las varillas colocadas aparecen en la lista de varillas, en su CSV, en las hojas de doblado y en la exportación IFC, donde un juego es un solo grupo; DetailCraft vuelve a leer su propia exportación como varillas colocadas. Un modelo que las contiene no se puede abrir con un DetailCraft anterior, que lo dice; un modelo con una varilla curvada o fuera de un plano necesita un DetailCraft aún más nuevo. No se revisa su recubrimiento ni su separación, y solo llevan traslapes cuando usted lo pide.

### Extremos, quiebros, Invertir y Dividir {#ends-cranks-flip-and-split}

Seleccione una varilla colocada o un juego: están en {{ui:Propiedades}}, en {{ui:Extremos}}, {{ui:Quiebros}} y {{ui:Dividir un juego}}, con los botones {{ui:Invertir}} y {{ui:Cambiar de lado}} entre ellos. Un estribo cerrado ya tiene sus ganchos y no admite extremos ni quiebros.

**Extremos.** {{ui:Inicio}} y {{ui:Final}} admiten cada uno {{ui:Sin nada}}, {{ui:Gancho}}, {{ui:Roscado}}, {{ui:Acoplador}} o {{ui:Con cabeza}}. Un gancho es de 90, 135 o 180 grados. Su doblez empieza donde terminaba la varilla, con el radio de doblez de su tamaño, así que las ramas que escribió quedan igual y el doblez y la cola se suman a la longitud de corte; el panel dice cuánto. Gira hacia la rama siguiente en una varilla doblada, y hacia un lado en una recta ({{ui:Cambiar de lado}} lo cambia). La cola sale de la tabla de tamaños donde la tiene: varillas principales de ACI 318-19 a 90 y 180 grados. Para 135 grados, y para EN 1992-1-1, la tabla no la tiene: escriba la cola. Mientras no lo haga, el doblez se dibuja sin cola y la longitud de corte no incluye ninguna.

**Piezas de extremo.** Un extremo roscado (una longitud marcada), un acoplador (un manguito) y un extremo con cabeza (una placa cuadrada) toman las medidas que usted escribe. No hay medidas de ningún fabricante incorporadas: una medida en blanco se dibuja a partir del diámetro de la varilla y aparece como "?" en la lista. Una pieza no cambia la longitud de corte salvo que escriba un {{ui:Margen de la longitud de corte (mm)}} (con un menos, para restar). La lista, su CSV y las hojas de doblado cuentan las piezas en filas propias, una por cada tipo, tamaño de varilla y juego de medidas.

**Quiebros.** {{ui:Agregar un quiebro}} pone dos dobleces opuestos, con el radio de doblez de la varilla, que la desplazan de lado el {{ui:Desfase (mm)}} a lo largo de la {{ui:Longitud (mm)}}; el resto sigue paralelo. {{ui:A, desde el inicio (mm)}} lo sitúa, y también el agarre sobre la varilla. Un quiebro debe quedar en un tramo recto, separado de los demás dobleces y de los extremos. Su inclinación no puede pasar de 1 en 6 (una regla de detallado habitual que DetailCraft aplica) salvo que marque {{ui:Permitir más inclinación que 1 en 6}}. Los quiebros pueden desplazar en el plano de la varilla o perpendicularmente a él. Un quiebro nuevo empieza con un desplazamiento del doble del diámetro de la varilla en diez veces esa longitud (una inclinación de 1 en 10), a 1000 mm del inicio donde hay sitio; cambie sus números a lo que necesite. Una varilla admite 8 quiebros como máximo.

Los dobleces de un quiebro cuentan como dobleces para los traslapes: un traslape se mantiene a la misma distancia de ellos que de cualquier doblez. Para quebrar una varilla de un traslape de modo que quede al lado de la otra, ponga un desplazamiento de más o menos un diámetro de varilla, sitúe el quiebro justo antes del traslape y marque {{ui:En un traslape: solo se quiebra el tramo anterior}}. El otro tramo se queda entonces en la línea, y a los tramos de ese traslape no se les suma el desplazamiento del dibujo lado a lado.

**Invertir y Cambiar de lado.** {{ui:Invertir}} intercambia el inicio y el final: los ganchos y las piezas pasan al otro extremo, mientras la varilla, sus quiebros y sus traslapes se quedan donde están. {{ui:Cambiar de lado}} pasa una varilla doblada al otro lado de su línea. Los dos funcionan en una varilla o en todo un juego y son un paso de deshacer.

**Dividir un juego.** Escriba el número de la varilla en {{ui:El segundo juego empieza en la varilla}}, o una distancia en {{ui:o en un punto de la trayectoria (mm)}}, y elija {{ui:Dividir un juego}}. El juego se convierte en dos. No se mueve ninguna varilla ni ningún traslape, y después cada juego se edita por separado. Cuando una mitad no se puede describir con la regla que tenía, su regla dice {{ui:Lugares conservados de la división}} hasta que elija otra. Deshacer los vuelve a unir.

**Planos e IFC.** Los ganchos y los quiebros forman parte de la línea de la varilla en todas las vistas, en los planos y en el archivo IFC. Una varilla con extremos o quiebros tiene filas propias en la lista, con su forma dibujada. En el archivo IFC cada pieza es un elemento propio, vinculado a su varilla, con las medidas escritas como propiedades; DetailCraft las vuelve a leer con la varilla. Un modelo que usa algo de esto necesita un DetailCraft más nuevo.

### Traslapes en varillas colocadas {#laps-on-placed-bars}

Una varilla colocada o un juego más largos que la {{ui:Longitud de varilla comercial (mm)}} se pueden cortar y traslapar, sea cual sea su forma. Selecciónelos y ponga {{ui:Traslapes}} en {{ui:Se calcula}} o {{ui:A mano}}; {{ui:Ninguno}} la deja de una pieza, como nace una varilla nueva.

**Dónde puede ir un traslape.** Un traslape va en un tramo recto, o en una curva cuyo radio sea al menos el número de diámetros de varilla de {{ui:Traslapes en curvas desde un radio de (diámetros de varilla)}} (20 al empezar), en parte o por completo. Se mantiene lejos de todo doblez más cerrado el número de diámetros de {{ui:Sin traslapes a menos de (diámetros de varilla) de un doblez}} (5 al empezar). No se usa la regla de ninguna norma para traslapes en varillas curvadas: la longitud de traslape es la de una varilla recta. Estos dos ajustes y la longitud comercial están en la pestaña {{ui:Concreto}} y valen para todo el modelo: cambiar cualquiera de ellos mueve los traslapes y cambia los tramos de todas las varillas traslapadas.

**Se calcula.** DetailCraft usa el menor número de traslapes que mantiene cada tramo dentro de la longitud comercial, repartidos tan por igual como permiten los dobleces. Si un tramo recto es demasiado corto para un traslape y la varilla no se puede cortar sin él, los traslapes se rechazan: el mensaje nombra el tramo por su número y da su longitud, y la varilla queda de una pieza.

**Longitud de traslape.** Sale de la norma de diseño, redondeada hacia arriba a 25 mm, con el recubrimiento, la separación libre y {{ui:Varilla superior}}. El recubrimiento es el que se escribió al colocar la varilla en una cara; si no, el de una varilla inferior de viga (50 mm). La separación libre es la del juego. Puede escribir cualquiera de los dos. La nota bajo las opciones dice qué se usó. En EN 1992-1-1 la longitud depende también de la proporción de varillas traslapadas en una sección; en ACI 318-19, no.

**A mano.** Arrastre el agarre de un traslape a lo largo de la varilla en la vista. Se detiene a la distancia libre de un doblez, en el extremo de la varilla y en el siguiente traslape. Un arrastre mueve solo el traslape de esa varilla; mantenga {{key:Shift}} para moverlo en todas las de un juego. Cada arrastre es un paso de deshacer. También puede escribir los centros de los traslapes, medidos a lo largo de la varilla desde su primer extremo: entonces los toman todas las de un juego. Un lugar escrito demasiado cerca de un doblez pasa al lugar permitido más próximo. Un tramo más largo que la longitud comercial se indica bajo los traslapes.

**Juegos.** {{ui:Traslapadas en una sección}} en {{ui:La mitad de las varillas}} separa los traslapes de las varillas vecinas 1.3 longitudes de traslape, de modo que alternan entre dos secciones.

**Los tres dibujos.** {{ui:Dibujar como}} elige {{ui:Lado a lado}} (la segunda varilla de cada traslape queda a un diámetro al lado de la primera, en el plano de la varilla o perpendicular a él), {{ui:Rayas}} o {{ui:Marca de traslape}}. Vale en 3D, en las vistas, en el archivo IFC y en el plano: {{ui:Planos de armado}} tiene una hoja por cada varilla o juego traslapado.

**Lista e IFC.** Cada tramo es una línea con su propia forma y longitud de corte, con una letra tras la marca de la varilla (a, b, c). Juntos, los tramos miden lo que la varilla más sus traslapes. En el archivo IFC cada tramo es su propia varilla de armado.

**Varillas curvadas y fuera de un plano.** Cada tramo tiene el radio de la curva en la que está; la segunda varilla de un traslape en curva se dibuja con un radio un diámetro mayor o menor, y en una varilla fuera de un plano se desplaza en el plano de las ramas en el traslape. Las rayas y las marcas de traslape cruzan la varilla por donde pasa. La lista da el radio y dice {{ui:no está en un plano}} en la columna {{ui:Uso}}, y mantiene separados los tramos que solo difieren en un radio o en el giro fuera del plano. Las hojas de doblado dibujan la forma real de ese tramo con sus radios, con dos vistas cuando no está en un plano; una varilla traslapada fuera de un plano también tiene su hoja en dos vistas: el plano de sus primeras ramas y una vista perpendicular a él.

**Una varilla leída de un archivo.** Seleccione una o varias varillas que llegaron de un archivo IFC y elija {{ui:Convertir en varilla colocada}}. Cada una pasa a ser una varilla de dobleces libres, conserva sus puntos, sus radios de doblez y su marca, y después se puede editar y traslapar. Una varilla cuyo tamaño no está en la tabla queda como se leyó.

**Límites.** Una varilla colocada son ramas rectas unidas por dobleces circulares; no se pueden colocar splines ni espirales. Las longitudes de corte son las del eje. Donde un traslape no cabe, {{ui:Propiedades}} dice por qué; no aparece en {{ui:Problemas}}. Un juego muestra agarres solo para sus primeros 200 traslapes. La segunda varilla de un traslape lado a lado no se revisa contra las caras del concreto.

## Extremos rebajados y ménsulas en los elementos {#dapped-ends-and-corbels-on-members}

Un extremo de viga puede llevar un [extremo rebajado](topic:dapped-ends) y una cara de columna, una [ménsula](topic:corbels), colocados desde sus propias pestañas. El elemento se dibuja entonces con el rebaje o la ménsula, sus varillas entran en la lista de varillas, en la hoja del elemento y en la exportación IFC, y una viga cuyo dentellón descansa sobre la placa de una ménsula queda vinculada a ella (el asiento). Copiar y pegar lleva un elemento de concreto junto con lo que tiene colocado.

## Las verificaciones

Cada verificación que falle aparece en el panel Problemas de la aplicación (origen {{ui:Revisiones de armado}}) y en la lista {{ui:Verificaciones}} del elemento:

| Verificación | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Recubrimiento | Tabla 20.5.1.3.1, según la exposición | Mínimo por adherencia, Tabla 4.2 (el recubrimiento por durabilidad lo indica usted) |
| Separación libre de barras | 25.2.1 (vigas, losas, muros), 25.2.3 (columnas) | 8.2 (2) |
| Separación de estribos | 9.7.6.2.2 | 9.2.2 (6) |
| Acero mínimo en vigas | 9.6.1.2 | 9.2.1.1 (1) |
| Barras laterales de viga con peralte mayor de 900 mm | 9.7.2.3 | no se verifica |
| Cuantía de acero en columnas, número de barras | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Amarres: separación, tamaño, estribos suplementarios | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4), (6) |
| Separación en losas, acero mínimo | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Separación en muros, acero mínimo, dos capas | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Traslapes, anclaje | como arriba | como arriba |

No se conoce el tamaño del agregado, así que la separación libre se verifica sin considerarlo.

## Vanos, refuerzos y barras de borde {#openings-trimmers-and-edge-bars}

Colóquelo con un clic en la vista ([Puertas, ventanas y aberturas](topic:reinforced-concrete#doors-windows-and-openings)), o elija {{ui:Agregar una abertura}} debajo de una losa o muro seleccionado e indique su ubicación y su tamaño. Un elemento admite 50 como máximo. Las barras que cruza se detienen a un recubrimiento de su borde. Los {{ui:Refuerzos de abertura}} se agregan a cada lado, en la misma capa, con la mitad del área de las barras cortadas, y se prolongan una longitud de anclaje más allá del vano. Esa es la regla de inicio de DetailCraft, no una cláusula de norma: cambie los {{ui:Refuerzos de abertura}} por los del ingeniero. No se agregan barras de esquina. Cuando el borde de la losa o del muro no deja lugar para un refuerzo, o corta su longitud más allá del vano, las verificaciones lo dicen. Un refuerzo también termina en el recubrimiento antes de otra abertura que esté en su camino y no sigue del otro lado; donde así queda menos que la longitud de anclaje, o no cabe el refuerzo, las verificaciones lo dicen para que decida un ingeniero.

Las barras en U alrededor de los bordes libres de una losa y en los extremos de un muro tienen patas de una longitud de traslape. En los extremos de un muro van a la separación de las barras horizontales que cierran. Una losa por puntos no las lleva en sus bordes.

Cerca de una abertura, o en un muro corto o una losa angosta, esas patas pueden no caber. Lo que cierra el borde depende entonces del espacio entre dos recubrimientos: el del borde, y el de la abertura o el del borde opuesto.

| Espacio | Qué cierra el borde |
|---|---|
| Alcanza para la pata | La varilla en U de siempre |
| Un poco menos, pero al menos el traslape | La varilla en U, con sus patas hasta el recubrimiento |
| Menos que el traslape | Un estribo cerrado con dos ganchos de 135°, a la misma altura, alrededor del concreto entre el borde y la abertura. Si no hay abertura, un solo estribo va de borde a borde en lugar de las dos varillas en U |
| No alcanza ni para doblar ese estribo | Ninguna varilla |

- En los dos últimos casos las {{ui:Verificaciones}} del muro o de la losa dan una advertencia con la cantidad. Un ingeniero debe confirmar los estribos, o decidir cómo cerrar un borde que quedó sin varilla.
- Los ganchos de un estribo necesitan espesor: con 25 mm de recubrimiento, unos 182 mm con varilla #4 y unos 162 mm con #3. Un muro de 150 mm recibe la advertencia y ninguna varilla. Hay lugar con una varilla más delgada, con más espesor o con la abertura más lejos del borde.
- Las varillas horizontales rectas junto a los estribos quedan como están.

:::warning
Las versiones anteriores dejaban que esas patas atravesaran la abertura o salieran del concreto. Un proyecto con un lugar así muestra otras varillas, pesos y listas al abrirlo ahora. Compárelos con las listas que ya envió al taller.
:::

## Marcas de barra y tabla de doblado

Las barras idénticas comparten una misma marca: las zapatas conservan marcas F (5F1), las vigas reciben B, las columnas C, las losas S y los muros W (7B1, 8C1, 4S2). Un muro con la parte superior inclinada o una losa por puntos tiene una marca para cada largo de varilla. La pestaña {{ui:Tabla de doblado}} y su CSV ahora enumeran cada barra de la estructura, con las zapatas primero. {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}} la descarga.

:::warning
**Listas hechas con versiones anteriores: revise los estribos.** Los estribos y amarres cerrados con ganchos de 135° se listaban demasiado cortos, porque se tomaba que cada gancho empezaba antes de rodear la varilla de la esquina. A cada uno le faltaban 67 mm en #3, 90 mm en #4, 112 mm en #5, 57 mm en H8, 71 mm en H10 y 85 mm en H12, o menos cuando un lado del estribo era muy corto. Un estribo cortado con esa lista tiene los ganchos demasiado cortos o queda chico. Las longitudes y los pesos ya son correctos, y las marcas no cambiaron: si una lista anterior muestra una longitud menor para la misma marca, mida las varillas cortadas con ella antes de usarlas y consulte al ingeniero por las que ya estén colocadas. Los estribos con ganchos de 90° estaban bien. La tabla de doblado y las hojas de doblado llevan este aviso mientras la estructura tenga estribos de este tipo. El archivo CSV solo contiene la tabla.
:::

Las colas de los ganchos de 135° necesitan espacio dentro del estribo. En una sección pequeña pueden llegar al lado opuesto; las revisiones dicen entonces cuánto entran y cuánto espacio hay. Un estribo con un lado más corto que sus dos dobleces no se puede doblar, ni con ganchos de 135° ni de 90°: las revisiones lo dicen, y un aviso junto a la tabla, en las hojas de doblado y al exportar IFC dice que su longitud y su forma no son correctas.

## Las marcas después de enviar una lista

Una varilla ya doblada lleva su marca en la etiqueta. Cuando una lista vaya al taller, elija {{ui:Registrar esta lista como enviada…}} arriba de la tabla de doblado. Guarda la lista completa con su fecha, su nombre y una nota; no envía nada. Desde entonces:

- la misma varilla conserva su marca, esté donde esté;
- una varilla que cambia recibe otra marca, y una marca que ya salió nunca se da a otra varilla;
- otro acero es otra varilla: otro fy, u otro nombre si ya tenía uno.

Una línea dice cuántas marcas son nuevas, ya no se usan o tienen otra cantidad desde la última lista. **Qué cambió desde la lista 1…** las muestra una por una, con la diferencia, en una tabla que se guarda como CSV o PDF para el taller. Solo se puede retirar la última lista, y hágalo solo si no salió. Cuando dos personas enviaron la misma marca para dos varillas distintas, la conserva la primera lista y la línea lo dice: avise al taller.

Esto necesita las listas de varillas escritas a la manera nueva, como las tienen los proyectos nuevos; vea [Actualizar cómo se escriben los planos de un proyecto anterior](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). En ellas, las varillas de la misma forma y otro fy también tienen marcas propias.

En un proyecto así, cada varilla dice también su elemento y su acero, en la lista, en su CSV y en las hojas de doblado, y cada croquis lleva las letras A, B y C en los lados que miden. Una forma sin nombre no lleva croquis; sus ángulos están al lado. Debajo de la lista hay dos tablas más, cada una con su CSV y su PDF: {{ui:Varillas por elemento}}, para amarrar el armado, y {{ui:Acero por comprar, según la lista}}, metros y peso por calibre y acero.

## Cortar las varillas de los largos que se venden

{{ui:Plan de corte…}}, junto a la tabla de doblado, dice cuántas varillas comprar, en qué largos, y qué cortar de cada una. Está en todos los proyectos, también en los anteriores.

1. En {{ui:Largos que se venden (mm)}} escriba lo que tiene su proveedor, por ejemplo `6000 9000 12000`. Para un calibre que se vende en otros largos use la casilla siguiente: `#8: 12000; H20: 9000 12000`.
2. {{ui:Se pierde en cada corte (mm)}} es el ancho del corte de la sierra; deje 0 si corta con cizalla. {{ui:Se agrega a cada varilla (mm)}} es para el taller que quiere un poco de más en cada pieza. Los sobrantes más cortos que {{ui:Guardar sobrantes desde (mm)}} cuentan como desperdicio.
3. En {{ui:Plan para}} elija todo el proyecto, una fase o una lista enviada. Compre por partes o para todo el proyecto, no las dos cosas.

Estos largos se guardan en el proyecto y se pueden deshacer. El programa no pide nada a nadie.

- Nunca se cortan varillas de distinto calibre o acero de una misma varilla comercial. El acero de las varillas leídas de un archivo dice «acero sin indicar»: pregunte antes de comprarlo.
- El plan es bueno; no está demostrado que sea el mejor. Nunca compra más de lo que tomaría cortar cada varilla de una varilla comercial propia.
- Una varilla más larga que todos los largos que se venden no está en el plan: se nombra arriba. Para columnas, vigas, losas y muros un botón hace los traslapes de modo que quepa cada pieza, con sus ganchos y lo que se le agrega; el largo comercial que toma puede ser algo menor que el que se vende. Esto cambia varillas y marcas. En una zapata, marque usted {{ui:Cortar las varillas al largo comercial}} y escriba el largo que da la ventana.
- Un plan admite hasta 200,000 varillas. Si hay más, elija una fase.
- Las longitudes de corte son las de la tabla de doblado. No se descuenta lo que se estira una varilla al doblarla.
- La malla electrosoldada tiene su propia lista, {{ui:Hojas de malla por pedir}}.

## Cuánto concreto pedir

La pestaña {{ui:Por fase}}, su CSV y su PDF, y el libro {{ui:Excel, todas las listas}} tienen dos tablas en un proyecto cuyas [listas de varillas se escriben de la forma nueva](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). {{ui:Concreto por pedir}} da el volumen por resistencia, y por fase cuando hay varias. {{ui:Concreto, elemento por elemento}} muestra de dónde sale.

- Cada lugar se cuenta una sola vez. Donde los elementos se cruzan, el lugar es de la zapata o su pedestal, luego de la columna, del muro, de la viga y al final de la losa. La losa no cuenta lo que toman sus vigas, así que su cifra es menor que largo por ancho por espesor.
- Se descuentan las aberturas y los huecos de las zapatas. El acero que va adentro no se descuenta.
- Dos resistencias nunca se suman. Una resistencia escrita con otras palabras tiene su propia fila: 28 MPa y 28 MPa tipo V son dos pedidos. 4,000 psi y 4000 psi son uno solo, y también 28,0 MPa y 28 MPa. Una resistencia en otra unidad, como kg/cm², queda como usted la escribió.
- No se agrega nada por desperdicio. Agregue lo que se pierde en su obra antes de pedir.
- Las tablas dicen lo que no cuentan: elementos y varillas leídos de un archivo sin su concreto, concreto pobre, grout, losas sobre lámina de acero, la base de un tanque. El concreto de las charolas de las escaleras de acero va aparte del total.
- Los volúmenes van en m³ con tres decimales, y en yardas cúbicas cuando las listas están en pies y pulgadas.

El plano de cada elemento también da su volumen, con lo que se cuenta en los elementos con que se cruza.

## Planos de taller {#shop-drawings}

Elija {{ui:Salida}} › {{ui:Más}} › {{ui:Planos de armado}}, {{ui:Planos de armado}} en la pestaña {{ui:Concreto}}, o {{ui:Plano de taller}} junto a un elemento. Cada elemento obtiene una hoja con una elevación (una planta en el caso de una losa) que muestra cada barra y su marca, las zonas de estribos o amarres y los traslapes acotados, y una sección en el centro; después, las hojas de doblado de barras enumeran cada marca con un croquis de su forma, sus dimensiones, la cantidad, la longitud de corte y el peso.

Un muro con la parte superior inclinada y una losa por puntos tienen demasiadas marcas para escribir una en cada varilla. En sus planos cada capa de varillas lleva una sola etiqueta, por ejemplo `25 #5 5W3 a 5W17, 850 a 4419, en cada cara`: 25 varillas #5 en cada cara, con las marcas 5W3 a 5W17 y largos de corte de 850 a 4419 mm. Si una marca intermedia es de otras varillas, la etiqueta enumera las marcas sin ella. Las marcas también están en la primera varilla, en la última y en la más larga, y las hojas de doblado dan el largo de cada marca. El plano del muro acota la altura de los dos extremos y la altura y el lugar del punto más alto; el de la losa ubica cada esquina. Si un plano cuesta leerse, elija un papel más grande.

Estos planos también acotan el tamaño y el lugar de cada abertura. En un muro, las cotas de abajo van de un extremo al otro, y las del costado suben desde el pie, con el antepecho y la altura de cada abertura. En una losa, las cotas van de borde a borde en los dos sentidos. Las aberturas de una misma fila comparten una línea de cotas; donde se enciman, cada una tiene la suya. Estas cotas ocupan lugar, así que un plano con muchas aberturas puede salir a una escala menor. Los muros horizontales y las losas rectangulares conservan el plano que tenían, sin estas cotas.

Las hojas se generan a partir del modelo cada vez, y de nuevo después de cada cambio mientras la ventana esté abierta: el cajetín lleva la referencia del modelo. Guarde {{ui:Esta hoja en PDF}} o {{ui:Todas las hojas en PDF}}.

El cajetín y los textos conservan su tamaño en todas las hojas, así que una hoja chica (A4, A3, ANSI B) deja menos lugar para el dibujo. Donde algo quedaría sobre el cajetín, el marco u otro texto, la cifra, la marca o el título se mueve, una nota larga sigue en más renglones junto al cajetín y, si no basta, la vista se dibuja más arriba o a una escala normalizada menor. El título de la vista indica la escala usada; elija una hoja más grande para una escala mayor. No se omite ningún texto. Un elemento muy grande o con cotas muy juntas puede conservar textos encimados en una hoja chica. La marca de una varilla se escribe sobre las varillas que nombra, de modo que sus líneas pueden cruzarla. En las hojas de doblado, un texto largo en {{ui:Usada para}} sigue en más renglones, y su fila es más alta cuando necesita más de tres.

## Barras de un archivo IFC

{{ui:Archivo}} › {{ui:Importar IFC}} ahora lee IfcReinforcingBar: el disco barrido a lo largo de su eje regresa como patas rectas y dobleces, con su diámetro, su marca y el elemento que la contiene. Las barras se conservan tal como se leyeron (no se convierten en reglas de una viga ni de una losa), se muestran en la vista, aparecen en la tabla de doblado y se vuelven a escribir con la exportación IFC. El informe de importación indica cuántas barras se leyeron, de qué tamaños, en cuántos elementos, y qué se omitió y por qué. Las varillas con patas iguales pero dobleces distintos reciben marcas distintas, y la tabla da el ángulo de cada doblez de una varilla sin forma estándar (el signo menos indica que dobla hacia el otro lado). Los estribos cerrados que escribió una versión anterior de DetailCraft se quedan tan cortos como están en el archivo, y un aviso junto a la tabla dice cuántos son. Una varilla cuyos dobleces no caben en sus tramos rectos se deja fuera, y el informe lo dice.

Una viga, columna, losa o muro de ese archivo que contenga barras o cuyo material sea concreto no se toma como acero; el informe lo indica. La exportación IFC propia de DetailCraft incluye la definición de cada elemento de concreto, así que regresa como él mismo, y sus barras se vuelven a generar a partir de ella. Los ajustes de diseño (norma, resistencias, largo comercial) vuelven con él; un archivo de una versión anterior no los trae, y el informe dice cuáles se usaron.

:::note
Leer los archivos propios de un programa de diseño estructural (que no sean IFC) no está disponible: exporte IFC desde ese programa.
:::

## La exportación IFC

Las vigas, columnas, losas (con vanos) y muros de concreto se exportan como IfcBeam, IfcColumn, IfcSlab e IfcWall, cada uno con sus barras como IfcReinforcingBar (barras principales, ligaduras para estribos y amarres, barras de borde) agregadas a él; cada barra es un disco barrido a lo largo de su eje, con arcos verdaderos en los dobleces, su marca y su longitud de corte.
