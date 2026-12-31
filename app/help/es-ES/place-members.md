---
title: Colocar pilares, vigas y diagonales
summary: Elija un perfil, un material y una posición, y después haga clic en las intersecciones de la rejilla o escriba sus coordenadas para colocar piezas de acero.
keywords: pilar, viga, diagonal, pieza, colocar, perfil, material, giro, posición, desplazamiento, insertar, añadir por rejilla
from: 6592fc65
---

Las piezas se colocan con clics: un pilar en un punto, una viga o una diagonal entre dos. Los puntos son intersecciones de rejilla, o extremos, puntos medios y otros sitios del acero, o puntos escritos: consulte [Dibujar fuera de la rejilla y en un plano de trabajo](topic:work-planes). Configure antes las [rejillas y niveles](topic:grids-and-levels). Los muros y las losas de hormigón también se dibujan con clics: consulte [Dibujar muros, losas y huecos en la vista](topic:reinforced-concrete#draw-walls-slabs-and-openings-in-the-view). Después puede [recortar un muro a la viga que está sobre él](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

## Elegir una herramienta y sus opciones

1. Elija {{ui:Pilar}} ({{key:C}}), {{ui:Viga}} ({{key:B}}) o {{ui:Diagonal}} ({{key:R}}) en el grupo {{ui:Colocar}}.
2. El panel {{ui:Propiedades}} de la derecha pasa a «Colocar un pilar» (o una viga, o una diagonal) y muestra las opciones de la siguiente pieza:
   - {{ui:Perfil}}: elíjalo de la lista. Los tamaños se agrupan por catálogo (perfiles W, perfiles en U, cantoneras, perfiles en T, HSS, C y Z conformadas en frío, IPE, HEA, HEB, UB, UC, PFC, EA, UEA, SHS, RHS, CHS y sus perfiles a medida). Consulte el [Catálogo de perfiles](topic:profile-catalog).
   - {{ui:Material}}: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275 o S355.
   - {{ui:Posición}}: dónde se sitúa la sección sobre la línea entre los dos puntos: {{ui:Cara superior del acero sobre la línea}}, {{ui:Centrada sobre la línea}} o {{ui:Cara inferior sobre la línea}}.
   - {{ui:Giro (°)}}: gira la sección alrededor del propio eje de la pieza.
   - {{ui:Hasta}} (solo pilares): {{ui:El siguiente nivel}}, o el nombre de un nivel.
3. Debajo de las opciones, un recuadro {{ui:Perfil}} enumera las dimensiones de la sección elegida, su área, la masa por metro y el catálogo de origen.

Los valores por defecto son W12x50 en A992 para pilares (centrado), W16x26 en A992 para vigas (cara superior sobre la línea) y HSS6x6x1/4 en A500 Gr C para diagonales (centrado). Las opciones se mantienen hasta que las cambie.

## Colocar haciendo clic

### Un pilar

1. Elija {{ui:Planta}} y seleccione el nivel en el que empieza el pilar.
2. Elija {{ui:Pilar}}.
3. Acerque el puntero a una intersección. El punto más cercano se ilumina y la barra de estado lo nombra.
4. Haga clic. El pilar va desde ese nivel hasta el siguiente (o hasta el nivel {{ui:Hasta}}). La barra de estado indica, por ejemplo, «Pilar W12x50 en A/1, Nivel 1 a Nivel 2».
5. Siga haciendo clic para colocar más. Pulse {{key:Esc}} al terminar.

Si no hay un nivel por encima del que ha marcado, la barra de estado indica: «No hay ningún nivel por encima de Nivel 2 que alcance el pilar. Añada antes un nivel.»

### Una viga

1. Elija {{ui:Planta}} y seleccione el nivel de la viga.
2. Elija {{ui:Viga}}.
3. Haga clic en la primera intersección. La barra de estado indica «Desde A/1 en Nivel 2. Ahora haga clic en el otro extremo (Esc cancela)». Una línea discontinua sigue al puntero.
4. Haga clic en la segunda intersección. La viga aparece.
5. Haga clic de nuevo para empezar la siguiente viga, o pulse {{key:Esc}}.

{{key:Esc}} tras el primer clic cancela solo ese punto; una segunda pulsación de {{key:Esc}} retira la herramienta.

### Una diagonal

Una diagonal va entre dos intersecciones de niveles distintos, así que es más fácil en {{ui:Alzado}}.

1. Elija {{ui:Alzado}} y seleccione la línea de rejilla en la que está la diagonal, con letra o numerada.
2. Elija {{ui:Diagonal}}.
3. Haga clic en el extremo inferior y luego en el superior.

Para un pórtico inclinado, tome un [plano de trabajo](topic:work-planes) y elija {{ui:Verlo de frente}}.

:::touch
En una pantalla táctil, toque cerca de la intersección: un toque selecciona el punto más cercano a poca distancia y no hace nada si no hay ningún punto cerca. No hay resaltado antes de tocar, así que compruebe el mensaje de la barra de estado tras cada toque. Un arrastre con un dedo gira o desplaza la vista en lugar de colocar.
:::

## Colocar por rejilla, sin hacer clic

Cada herramienta de colocación tiene un formulario {{ui:Añadir por rejilla}} en la parte inferior del panel {{ui:Propiedades}}. Funciona solo con el teclado y no necesita la vista 3D.

1. Elija la herramienta, por ejemplo {{ui:Viga}}.
2. En {{ui:Añadir por rejilla}}, elija {{ui:Desde la rejilla (letra)}}, {{ui:Desde la rejilla (número)}} y {{ui:Desde el nivel}}.
3. Elija {{ui:Hasta la rejilla (letra)}}, {{ui:Hasta la rejilla (número)}} y {{ui:Hasta el nivel}}.
4. Elija {{ui:Añadir}}.

Para un pilar o una cimentación, el formulario tiene un solo punto: {{ui:Rejilla (letra)}}, {{ui:Rejilla (número)}} y {{ui:Nivel}}.

## Cambiar una pieza después de colocarla

1. Pulse {{key:Esc}} (o elija {{ui:Seleccionar}}, {{key:V}}) y haga clic en la pieza.
2. En el panel {{ui:Propiedades}}, cambie {{ui:Nombre}}, {{ui:Perfil}}, {{ui:Material}}, {{ui:Posición}} o {{ui:Giro (°)}}.
3. Para moverla, edite la x, la y y la z de {{ui:Inicio}} o {{ui:Final}} en {{ui:Extremos (x, y, z mm)}}. Debajo de cada extremo aparece el nombre de la rejilla, o sus coordenadas si está fuera de ella.

Cada cambio es un paso de deshacer. Debajo de los campos verá la {{ui:Marca de pieza}}, el {{ui:Conjunto}}, la {{ui:Longitud de corte}}, el {{ui:Peso}} (bruto: no se descuentan agujeros ni recortes) y el catálogo del que procede el perfil.

Para mover una pieza seleccionada también puede arrastrarla, o pulsar {{key:M}} y elegir dos puntos. Para hacer otras iguales, haga una matriz ([Seleccionar con ventana, mover, girar, reflejar y cambiar varios](topic:select-and-change)), cópiela y péguela, o duplíquela ({{key:Mod+D}}): consulte [Copiar, pegar y duplicar](topic:copy-paste).

## Curvar un elemento

1. Seleccione la viga, el pilar o la diagonal.
2. En el panel {{ui:Propiedades}}, escriba {{ui:Curva: flecha (0 = recto)}}: cuánto se separa el centro del elemento de la línea recta entre sus extremos, en mm. Una flecha positiva lo curva hacia la parte superior de su sección; una negativa, hacia la inferior.
3. Elija {{ui:Curvado sobre}}: {{ui:Eje fuerte (en el plano del alma)}} o {{ui:Eje débil (en el plano de las alas)}}.

La curva se puede dar de otras dos maneras: {{ui:Curva: radio (0 = recta)}}, o {{ui:Curva por un tercer punto (x, y, z)}} y {{ui:Curva por este punto}}, que hace el arco por los dos extremos del elemento y ese punto (el elemento gira sobre su propia línea cuando el punto lo necesita). Un arco de más de medio círculo se rechaza.

El elemento se dibuja en arco en 3D, en plantas y en alzados. Su plano de taller lo muestra recto, a su longitud desarrollada (medida sobre su eje), con los taladros y cortes medidos igual, y luego [como queda curvado](topic:drawings#rolled-members-on-the-drawings), con el radio, la cuerda, la flecha y distancias desde un hilo para comprobarlo. La lista de corte, el peso, la superficie de pintura y el archivo NC usan la longitud desarrollada; el archivo NC es la barra recta que corta la sierra, con el curvado en sus notas. El radio y la longitud desarrollada aparecen bajo el campo. La flecha debe ser menor que la mitad de la longitud del elemento.

La comprobación de colisiones, la de constructibilidad y los archivos IFC, USD y STEP toman el elemento en su arco, y el [análisis](topic:rolled-member-check) también. En un elemento hecho con esta casilla, los taladros y cortes se miden sobre esa línea y las uniones en sus extremos quedan a escuadra con ella, así que el acero se aparta un poco de ellas: compruébelas a mano. La sección siguiente ofrece otra manera.

## Curvar un elemento en varios tramos, en hélice, o con extremos que siguen la curva

Pulse {{ui:Curva…}} debajo del elemento, o con varios elementos seleccionados. Un dibujo y los datos para pedirlo cambian mientras escribe, y nada cambia hasta {{ui:Aplicar}}. Elija la {{ui:Forma}}:

- {{ui:Un arco}}: escriba dos datos cualesquiera entre radio, cuerda, flecha, ángulo y longitud por el arco. Los demás se calculan y salen en cursiva.
- {{ui:Varios tramos}}: tramos rectos y curvas, uno tras otro; cada uno sigue en la dirección en que termina el anterior. Una curva lleva su radio y un ángulo o una longitud, el eje sobre el que se curva y el lado que queda por fuera. {{ui:Arco con extremos rectos}} y {{ui:Curva en S}} rellenan la lista por usted. {{ui:Sus dos extremos}} dice si el final va adonde lo llevan los tramos, o si los dos extremos se quedan y un tramo recto toma lo que falta.
- {{ui:Hélice}}: una zanca o un pasamanos alrededor de un eje vertical. Escriba el radio en planta al centro de la sección, y dos datos entre giro, altura, pendiente y altura por vuelta completa. {{ui:Cómo va la sección}} dice hacia dónde quedan el alma y las alas. La sección va siempre a escuadra con la pieza, y su lado hacia el eje queda a nivel.

Las distancias son al centro de la sección. Si el elemento estaba dibujado por su parte superior o por otra línea, esa línea pasa al centro y el acero se queda donde estaba.

Con {{ui:Varios tramos}}, una {{ui:Hélice}}, o un arco con {{ui:Los extremos, agujeros y conexiones siguen la curva}} marcado:

- Los taladros, cortes y cortes de extremo se miden **a lo largo de la pieza** desde su inicio, como los mide el taller en la barra.
- Un extremo sin unión se corta a escuadra con la pieza, o con la línea entre los extremos, según elija en {{ui:Extremos a escuadra con}}. Una unión que necesita el extremo inclinado, como una cartela de cortante en un arco, y un corte a plomo o inclinado que usted ponga, lo cortan así. Donde el corte no va a escuadra con la pieza, la barra es más larga y se recorta después de curvarla: sus planos dan el ángulo y lo que se quita en cada esquina.
- Las uniones, empalmes, placas base y [placas de correa](topic:purlin-cleats) toman la dirección que la pieza tiene de verdad donde están. Las chapas y los angulares son planos: cuando la pieza se aparta de ellos más de 2 mm dentro de la unión, la lista de problemas lo dice y cuánto. Dele ahí un tramo recto, o que el taller la ajuste.
- Se puede recortar, extender, dividir y unir a lo largo de su propia línea ([Recortar, dividir y unir elementos](topic:select-and-change#trim-split-and-join-members)).
- La comprobación de colisiones, los archivos IFC, USD y STEP, los camiones, las izadas y los escaneos lo toman donde está de verdad, y el [análisis](topic:rolled-member-check) también.

Los angulares dobles, las chapas y las vigas con contraflecha o conectores de perno no se curvan así. Una curva que chocaría consigo misma, o cuyo lado interior no tendría longitud, se rechaza, y el mensaje dice qué cambiar.

**Qué recibe el taller.** La barra como se corta, recta, con cada lugar medido a lo largo de ella; cada tramo por dónde empieza y termina en la barra, con su radio, ángulo, eje y lado de fuera; en una hélice, el radio al que se curva la barra, la torsión en toda su longitud y su mano. Las piezas izquierda y derecha llevan marcas distintas. Los planos de pieza y de conjunto la muestran también [como queda curvada](topic:drawings#rolled-members-on-the-drawings), con lo que hay que medir para comprobar la curva. La lista, el peso y el archivo NC usan la longitud a lo largo de la pieza.

**Pregunte a quien la curva.** Una curva se señala como cerrada cuando la deformación en su fibra exterior pasa de 12 veces la del límite elástico (AISC Design Guide 33, sección 3.2). Es una razón para preguntar, no un límite: solo quien la curva puede decir qué hace la máquina con ese perfil, cuánta longitud extra necesita en los extremos y si una hélice se puede hacer. La aplicación no lo comprueba.

Un modelo con un elemento así se abre en esta versión y las siguientes, y no tiene copia para 0.10.

## Dar contraflecha a una viga

1. Seleccione la viga, o varias.
2. En el panel {{ui:Propiedades}}, escriba {{ui:Contraflecha en el centro (mm, 0 = ninguna)}}: cuánto curva el taller la viga hacia arriba en el centro, antes de cargarla. También sirven pies y pulgadas, por ejemplo 3/4".

La contraflecha es una nota para el taller. La viga sigue recta en 3D, en las vistas de los planos, en la longitud de corte y en el archivo NC. Sus planos de pieza y de conjunto la dan por escrito, con un croquis pequeño si cabe en la hoja, y piden la curvatura natural de laminación hacia arriba (no en los perfiles conformados en frío, que no la tienen); la planta escribe c = 20 junto a la marca. Dos vigas que solo difieren en la contraflecha llevan marcas distintas. Una viga curvada no puede llevar además contraflecha.

## Poner conectores de perno en una viga

Para una viga mixta, en un perfil en I, un perfil en U o un tubo rectangular:

1. Seleccione la viga. En el panel {{ui:Propiedades}}, en {{ui:Conectores de perno}}, elija {{ui:Añadir conectores}}.
2. Indique el diámetro (10, 13, 16, 19, 22 o 25 mm), la altura una vez soldado, las filas a lo ancho del ala y la distancia entre ellas.
3. En {{ui:Repartir por}} elija {{ui:Separación}}, {{ui:Cantidad total}} o {{ui:Tramos}}. Los tramos se escriben como número x longitud, uno tras otro: 12 x 2500; 6 x 3000; 12. El número cuenta los conectores de todas las filas, y el último tramo puede ir sin longitud.
4. Indique a qué distancia de los extremos del acero quedan el primer conector y el último, y si {{ui:Se sueldan}} {{ui:en taller}} o {{ui:en obra}}.

Para dar los mismos conectores a otras vigas, selecciónelas todas juntas y elija {{ui:Poner los conectores de B1 en todas las vigas}}.

Los conectores de taller son parte del conjunto: están en sus vistas, su lista de piezas, su peso y su marca. Los de obra solo se cuentan, en la planta y en la lista de materiales.

La pestaña {{ui:Problemas}} avisa cuando:

- un conector tropieza con una placa, un tornillo, un agujero, un rebaje u otro elemento sobre el ala. Active {{ui:Omitir los conectores que tropiezan con algo}} para saltar esos puntos y compruebe que queden suficientes;
- el diámetro, la altura o una separación no cumple AISC 360-22, secciones I8.1 e I8.2, o un conector queda más cerca del borde del ala de lo que permite AWS D1.1:2020, cláusula 9.4.5, o el ala es más delgada de lo que pide la cláusula 9.2.7, también sobre el alma. Elija {{ui:Losa sobre la viga}} para que se usen los límites correctos.

DetailCraft no calcula cuántos conectores necesita la viga: ese número lo da el ingeniero.

Una versión de DetailCraft anterior a la contraflecha y los conectores de perno no abre un modelo que los tenga, y dice que se guardó con una más reciente. Un modelo sin ellos se abre ahí como antes.

## La misma pieza dos veces

Una pieza colocada exactamente donde ya está la misma (el mismo perfil entre los mismos extremos, también si hizo clic en los extremos en el orden contrario) no se rechaza: quizá quiera moverla después. Pero las dos se cuentan en los pesos, las listas y las exportaciones. Después de las herramientas Pilar, Viga, Riostra y Placa, y después de pegar, la barra de estado indica "1 elemento queda ahora exactamente sobre elementos que ya estaban". {{ui:Problemas}} muestra la que va después en el modelo hasta que se mueve o se borra una de las dos, sin importar cómo se colocó.

Así solo se encuentra el mismo perfil en el mismo sitio. Una pieza de otro tamaño, o una que cubre solo parte de la otra, la encuentra la [comprobación de interferencias](topic:clash-check) cuando usted la ejecuta. No se encuentran las escaleras puestas dos veces en un sitio. Los elementos de hormigón no aparecen por eso en {{ui:Problemas}}, pero la barra de estado lo indica cuando copia o pega uno sobre otro.

## Borrar una pieza

Selecciónela y pulse {{key:Delete}} o {{key:Backspace}}, o elija {{ui:Borrar}}. Las conexiones que dependan de ella también se borran. {{key:Mod+Z}} lo recupera todo.

## Cosas que conviene saber

- **Hacia dónde mira un pilar.** Con {{ui:Giro (°)}} 0, las alas de un pilar miran a lo largo de x, hacia las líneas de rejilla numeradas vecinas. Una viga de la rejilla 1 a la 2 se une por un ala; una viga de A a B se une por el alma. Las [chapas de testa](topic:end-plates) se construyen en ambas. Si quiere esas vigas en un ala, dé a los pilares un giro de 90.
- **Las vigas de un nivel cuelgan por debajo** con la opción {{ui:Cara superior del acero sobre la línea}} por defecto. Elija {{ui:Centrada sobre la línea}} si sus niveles son ejes de las piezas.
- **Los pilares van de nivel a nivel.** Para un pilar que atraviese dos plantas, ponga {{ui:Hasta}} en el nivel superior.
- **Se permiten vigas inclinadas** (elija extremos a niveles distintos). Las chapas de testa admiten una pendiente de hasta 30°; las [cartelas de cortante](topic:shear-tabs), de hasta 60°.

Siguiente: [Conectar vigas a pilares con placas de extremo](topic:end-plates).
