---
title: Colocar columnas, vigas y contravientos
summary: Elija un perfil, un material y una posición, y luego haga clic en las intersecciones de los ejes o escriba sus coordenadas para colocar miembros de acero.
keywords: columna, viga, contraviento, miembro, colocar, perfil, material, rotación, posición, desfase, insertar, agregar por ejes
from: 6592fc65
---

Los miembros se colocan con clics: una columna en un punto, una viga o un contraviento entre dos. Los puntos son intersecciones de ejes, o extremos, puntos medios y otros lugares del acero, o puntos escritos: vea [Dibujar fuera de los ejes y en un plano de trabajo](topic:work-planes). Configure primero los [ejes y niveles](topic:grids-and-levels). Los muros y las losas de concreto también se dibujan con clics: vea [Dibujar muros, losas y aberturas en la vista](topic:reinforced-concrete#draw-walls-slabs-and-openings-in-the-view). Después puede [recortar un muro a la viga que está sobre él](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

## Elija una herramienta y sus opciones

1. Elija {{ui:Columna}} ({{key:C}}), {{ui:Viga}} ({{key:B}}) o {{ui:Contraviento}} ({{key:R}}) en el grupo {{ui:Colocar}}.
2. El panel {{ui:Propiedades}} de la derecha cambia a "Colocar una columna" (o viga, o contraviento) y muestra las opciones del siguiente miembro:
   - {{ui:Perfil}}: elija de la lista. Los tamaños se agrupan por catálogo (perfiles W, Canales, Ángulos, tes, HSS, C y Z formadas en frío, IPE, HEA, HEB, UB, UC, PFC, EA, UEA, SHS, RHS, CHS, y sus perfiles personalizados). Vea [Catálogo de perfiles](topic:profile-catalog).
   - {{ui:Material}}: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275 o S355.
   - {{ui:Posición}}: dónde se ubica la sección sobre la línea entre los dos puntos: {{ui:Parte superior del acero sobre la línea}}, {{ui:Centrado en la línea}} o {{ui:Parte inferior sobre la línea}}.
   - {{ui:Rotación (°)}}: gira la sección sobre el eje propio del miembro.
   - {{ui:Hasta}} (solo columnas): {{ui:El siguiente nivel hacia arriba}}, o el nombre de un nivel.
3. Debajo de las opciones, un recuadro {{ui:Perfil}} enumera las dimensiones de la sección elegida, el área, la masa por metro y el catálogo del que proviene.

Los valores predeterminados son W12x50 en A992 para columnas (centrada), W16x26 en A992 para vigas (parte superior del acero sobre la línea) y HSS6x6x1/4 en A500 Gr C para contravientos (centrado). Las opciones se mantienen hasta que las cambie.

## Colocar haciendo clic

### Una columna

1. Elija {{ui:Planta}} y seleccione el nivel en el que empieza la columna.
2. Elija {{ui:Columna}}.
3. Mueva el puntero cerca de una intersección. El punto más cercano se ilumina y la barra de estado lo identifica.
4. Haga clic. La columna va desde ese nivel hasta el siguiente nivel hacia arriba (o hasta el nivel de {{ui:Hasta}}). La barra de estado dice, por ejemplo, "Columna W12x50 en A/1, Nivel 1 a Nivel 2."
5. Siga haciendo clic para colocar más. Presione {{key:Esc}} cuando termine.

Si no hay un nivel por encima del que hizo clic, la barra de estado dice "No hay un nivel por encima de Nivel 2 que la columna pueda alcanzar. Primero agregue un nivel."

### Una viga

1. Elija {{ui:Planta}} y seleccione el nivel de la viga.
2. Elija {{ui:Viga}}.
3. Haga clic en la primera intersección. La barra de estado dice "Desde A/1 en Nivel 2. Ahora haga clic en el otro extremo (Esc cancela)." Una línea discontinua sigue al puntero.
4. Haga clic en la segunda intersección. La viga aparece.
5. Haga clic de nuevo para empezar la siguiente viga, o presione {{key:Esc}}.

{{key:Esc}} después del primer clic cancela solo ese punto; un segundo {{key:Esc}} guarda la herramienta.

### Un contraviento

Un contraviento va entre dos intersecciones en niveles distintos, así que es más fácil en {{ui:Elevación}}.

1. Elija {{ui:Elevación}} y seleccione el eje en el que está el contraviento, con letra o numerado.
2. Elija {{ui:Contraviento}}.
3. Haga clic en el extremo inferior y luego en el superior.

Para un marco inclinado, tome un [plano de trabajo](topic:work-planes) y elija {{ui:Verlo de frente}}.

:::touch
En una pantalla táctil, toque cerca de la intersección: un toque elige el punto más cercano dentro de una distancia corta y no hace nada si no hay ningún punto cerca. No hay resaltado antes de tocar, así que revise el mensaje de la barra de estado después de cada toque. Arrastrar con un dedo gira o desplaza la vista en lugar de colocar.
:::

## Colocar por ejes, sin hacer clic

Cada herramienta de colocación tiene un formulario {{ui:Agregar por ejes}} al pie del panel {{ui:Propiedades}}. Funciona solo con el teclado y no necesita la vista 3D.

1. Elija la herramienta, por ejemplo {{ui:Viga}}.
2. En {{ui:Agregar por ejes}}, elija {{ui:Desde el eje (letra)}}, {{ui:Desde el eje (número)}} y {{ui:Desde el nivel}}.
3. Elija {{ui:Hasta el eje (letra)}}, {{ui:Hasta el eje (número)}} y {{ui:Hasta el nivel}}.
4. Elija {{ui:Agregar}}.

Para una columna o una cimentación, el formulario tiene un solo punto: {{ui:Eje (letra)}}, {{ui:Eje (número)}} y {{ui:Nivel}}.

## Cambiar un miembro después de colocarlo

1. Presione {{key:Esc}} (o elija {{ui:Seleccionar}}, {{key:V}}) y haga clic en el miembro.
2. En el panel {{ui:Propiedades}}, cambie {{ui:Nombre}}, {{ui:Perfil}}, {{ui:Material}}, {{ui:Posición}} o {{ui:Rotación (°)}}.
3. Para moverlo, edite la x, la y y la z de {{ui:Inicio}} o {{ui:Final}} en {{ui:Extremos (x, y, z mm)}}. Debajo de los campos aparece el nombre del eje de cada extremo, o sus coordenadas si está fuera de la rejilla.

Cada cambio es un paso de deshacer. Debajo de los campos verá la {{ui:Marca de pieza}} del miembro, su {{ui:Ensamble}}, su {{ui:Longitud de corte}}, su {{ui:Peso}} (bruto: no se descuentan perforaciones ni recortes) y de qué catálogo proviene el perfil.

Para mover un miembro seleccionado también puede arrastrarlo, o presionar {{key:M}} y elegir dos puntos. Para hacer otros iguales, haga una matriz ([Seleccionar con ventana, desplazar, girar, simetría y cambiar varios](topic:select-and-change)), copie y pegue, o duplíquelo ({{key:Mod+D}}): vea [Copiar, pegar y duplicar](topic:copy-paste).

## Curvar un miembro (rolado)

1. Seleccione la viga, la columna o el contraviento.
2. En el panel {{ui:Propiedades}}, escriba {{ui:Curva: flecha (0 = recto)}}: cuánto se separa el centro del miembro de la línea recta entre sus extremos, en mm. Una flecha positiva lo curva hacia la parte superior de su sección; una negativa, hacia la inferior.
3. Elija {{ui:Rolado sobre}}: {{ui:Eje fuerte (en el plano del alma)}} o {{ui:Eje débil (en el plano de los patines)}}.

La curva se puede dar de otras dos maneras: {{ui:Curva: radio (0 = recta)}}, o {{ui:Curva por un tercer punto (x, y, z)}} y {{ui:Curva por este punto}}, que hace el arco por los dos extremos del miembro y ese punto (el miembro gira sobre su propia línea cuando el punto lo necesita). Un arco de más de medio círculo se rechaza.

El miembro se dibuja en arco en 3D, en plantas y en elevaciones. Su plano de taller lo muestra recto, a su longitud desarrollada (medida sobre su eje), con los agujeros y despatines medidos igual, y luego [como queda rolado](topic:drawings#rolled-members-on-the-drawings), con el radio, la cuerda, la flecha y distancias desde un hilo para revisarlo. La lista de corte, el peso, el área de pintura y el archivo NC usan la longitud desarrollada; el archivo NC es la barra recta que corta la sierra, con el rolado en sus notas. El radio y la longitud desarrollada aparecen bajo el campo. La flecha debe ser menor que la mitad del largo del miembro.

La revisión de choques, la de constructibilidad y los archivos IFC, USD y STEP toman el miembro en su arco, y el [análisis](topic:rolled-member-check) también. En un miembro hecho con esta casilla, los agujeros y despatines se miden sobre esa línea y las conexiones en sus extremos quedan a escuadra con ella, así que el acero se aparta un poco de ellas: revíselas a mano. La sección siguiente ofrece otra manera.

## Rolar un miembro en varios tramos, en hélice, o con extremos que siguen la curva

Presione {{ui:Curva…}} debajo del miembro, o con varios miembros seleccionados. Un dibujo y los datos para pedirlo cambian mientras escribe, y nada cambia hasta {{ui:Aplicar}}. Elija la {{ui:Forma}}:

- {{ui:Un arco}}: escriba dos datos cualesquiera entre radio, cuerda, flecha, ángulo y largo por el arco. Los demás se calculan y salen en cursiva.
- {{ui:Varios tramos}}: tramos rectos y curvas, uno tras otro; cada uno sigue en la dirección en que termina el anterior. Una curva lleva su radio y un ángulo o un largo, el eje sobre el que se rola y el lado que queda por fuera. {{ui:Arco con extremos rectos}} y {{ui:Curva en S}} llenan la lista por usted. {{ui:Sus dos extremos}} dice si el final va adonde lo llevan los tramos, o si los dos extremos se quedan y un tramo recto toma lo que falta.
- {{ui:Hélice}}: una zanca o un pasamanos alrededor de un eje vertical. Escriba el radio en planta al centro de la sección, y dos datos entre giro, altura, pendiente y altura por vuelta completa. {{ui:Cómo va la sección}} dice hacia dónde quedan el alma y los patines. La sección va siempre a escuadra con la pieza, y su lado hacia el eje queda a nivel.

Las distancias son al centro de la sección. Si el miembro estaba dibujado por su parte de arriba o por otra línea, esa línea pasa al centro y el acero se queda donde estaba.

Con {{ui:Varios tramos}}, una {{ui:Hélice}}, o un arco con {{ui:Los extremos, agujeros y conexiones siguen la curva}} marcado:

- Los agujeros, despatines y cortes de extremo se miden **a lo largo de la pieza** desde su inicio, como los mide el taller en la barra.
- Un extremo sin conexión se corta a escuadra con la pieza, o con la línea entre los extremos, según elija en {{ui:Extremos a escuadra con}}. Una conexión que necesita el extremo inclinado, como una placa de cortante en un arco, y un corte a plomo o inclinado que usted ponga, lo cortan así. Donde el corte no va a escuadra con la pieza, la barra es más larga y se recorta después de rolarla: sus planos dan el ángulo y lo que se quita en cada esquina.
- Las conexiones, empalmes, placas base y [placas de larguero](topic:purlin-cleats) toman la dirección que la pieza tiene de verdad donde están. Las placas y los ángulos son planos: cuando la pieza se aparta de ellos más de 2 mm dentro de la conexión, la lista de problemas lo dice y cuánto. Dele ahí un tramo recto, o que el taller la ajuste.
- Se puede recortar, extender, dividir y unir a lo largo de su propia línea ([Recortar, dividir y unir miembros](topic:select-and-change#trim-split-and-join-members)).
- La revisión de choques, los archivos IFC, USD y STEP, los camiones, las izadas y los escaneos lo toman donde está de verdad, y el [análisis](topic:rolled-member-check) también.

Los ángulos dobles, las placas y las vigas con contraflecha o pernos de cortante no se rolan así. Una curva que chocaría consigo misma, o cuyo lado interior no tendría largo, se rechaza, y el mensaje dice qué cambiar.

**Qué recibe el taller.** La barra como se corta, recta, con cada lugar medido a lo largo de ella; cada tramo por dónde empieza y termina en la barra, con su radio, ángulo, eje y lado de afuera; en una hélice, el radio al que se curva la barra, la torsión en todo su largo y su mano. Las piezas izquierda y derecha llevan marcas distintas. Los planos de pieza y de ensamble la muestran también [como queda rolada](topic:drawings#rolled-members-on-the-drawings), con lo que hay que medir para revisar la curva. La lista, el peso y el archivo NC usan el largo a lo largo de la pieza.

**Pregunte a quien la rola.** Una curva se señala como cerrada cuando la deformación en su fibra exterior pasa de 12 veces la de fluencia (AISC Design Guide 33, sección 3.2). Es una razón para preguntar, no un límite: solo quien la rola puede decir qué hace la máquina con ese perfil, cuánto largo extra necesita en los extremos y si una hélice se puede hacer. La aplicación no lo revisa.

Un modelo con un miembro así se abre en esta versión y las siguientes, y no tiene copia para 0.10.

## Dar contraflecha a una viga

1. Seleccione la viga, o varias.
2. En el panel {{ui:Propiedades}}, escriba {{ui:Contraflecha al centro (mm, 0 = ninguna)}}: cuánto dobla el taller la viga hacia arriba a media longitud, antes de cargarla. También sirven pies y pulgadas, por ejemplo 3/4".

La contraflecha es una nota para el taller. La viga sigue recta en 3D, en las vistas de los planos, en la longitud de corte y en el archivo NC. Sus planos de pieza y de ensamble la dan por escrito, con un croquis pequeño si cabe en la hoja, y piden la curvatura natural de laminación hacia arriba (no en los perfiles formados en frío, que no la tienen); la planta escribe c = 20 junto a la marca. Dos vigas que solo difieren en la contraflecha llevan marcas distintas. Una viga rolada no puede llevar además contraflecha.

## Poner pernos de cortante en una viga

Para una viga compuesta, en un perfil I, un canal o un tubo rectangular:

1. Seleccione la viga. En el panel {{ui:Propiedades}}, en {{ui:Pernos de cortante}}, elija {{ui:Agregar pernos}}.
2. Indique el diámetro (10, 13, 16, 19, 22 o 25 mm), la altura ya soldado, las hileras a lo ancho del patín y la distancia entre ellas.
3. En {{ui:Repartir por}} elija {{ui:Separación}}, {{ui:Cantidad total}} o {{ui:Tramos}}. Los tramos se escriben como cantidad x longitud, uno tras otro: 12 x 2500; 6 x 3000; 12. La cantidad cuenta los pernos de todas las hileras, y el último tramo puede ir sin longitud.
4. Indique a qué distancia de los extremos del acero quedan el primer perno y el último, y si {{ui:Se sueldan}} {{ui:en taller}} o {{ui:en obra}}.

Para dar los mismos pernos a otras vigas, selecciónelas todas juntas y elija {{ui:Poner los pernos de B1 en todas las vigas}}.

Los pernos de taller son parte del ensamble: están en sus vistas, su lista de partes, su peso y su marca. Los de obra solo se cuentan, en la planta y en la lista de materiales.

La pestaña {{ui:Problemas}} avisa cuando:

- un perno topa con una placa, un tornillo, un agujero, un recorte u otro miembro sobre el patín. Active {{ui:Omitir los pernos que topan con algo}} para saltar esos lugares y revise que queden suficientes;
- el diámetro, la altura o una separación no cumple AISC 360-22, secciones I8.1 e I8.2, o un perno queda más cerca del borde del patín de lo que permite AWS D1.1:2020, cláusula 9.4.5, o el patín es más delgado de lo que pide la cláusula 9.2.7, también sobre el alma. Elija {{ui:Losa sobre la viga}} para que se usen los límites correctos.

DetailCraft no calcula cuántos pernos necesita la viga: esa cantidad la da el ingeniero.

Una versión de DetailCraft anterior a la contraflecha y los pernos de cortante no abre un modelo que los tenga, y dice que se guardó con una más reciente. Un modelo sin ellos se abre ahí como antes.

## El mismo miembro dos veces

Un miembro colocado exactamente donde ya está el mismo (el mismo perfil entre los mismos extremos, también si hizo clic en los extremos en el orden contrario) no se rechaza: quizá quiera desplazarlo después. Pero los dos se cuentan en los pesos, las listas y las exportaciones. Después de las herramientas Columna, Viga, Contraviento y Placa, y después de pegar, la barra de estado dice "1 miembro quedó exactamente sobre miembros existentes". {{ui:Problemas}} muestra el que va después en el modelo hasta que se desplaza o se elimina uno de los dos, sin importar cómo se colocó.

Así solo se encuentra el mismo perfil en el mismo lugar. Un miembro de otro tamaño, o uno que cubre solo parte del otro, lo encuentra la [revisión de interferencias](topic:clash-check) cuando usted la ejecuta. No se encuentran las escaleras puestas dos veces en un lugar. Los elementos de concreto no aparecen por eso en {{ui:Problemas}}, pero la barra de estado lo dice cuando copia o pega uno sobre otro.

## Eliminar un miembro

Selecciónelo y presione {{key:Delete}} o {{key:Backspace}}, o elija {{ui:Eliminar}}. Las conexiones que dependen de él también se eliminan. {{key:Mod+Z}} devuelve todo.

## Cosas que debe saber

- **Hacia dónde mira una columna.** Con {{ui:Rotación (°)}} en 0, los patines de una columna miran a lo largo de x, hacia los ejes numerados vecinos. Una viga del eje 1 al eje 2 se conecta al patín; una viga de A a B se conecta al alma. Las [placas de extremo](topic:end-plates) se construyen en ambos. Si quiere esas vigas en un patín, dé a las columnas una rotación de 90.
- **Las vigas en un nivel cuelgan por debajo de él** con la opción predeterminada {{ui:Parte superior del acero sobre la línea}}. Elija {{ui:Centrado en la línea}} si sus niveles son ejes de miembros.
- **Las columnas van de nivel a nivel.** Para una columna que atraviesa dos pisos, ponga {{ui:Hasta}} en el nivel más alto.
- **Se permiten vigas inclinadas** (elija extremos en niveles distintos). Las placas de extremo admiten una pendiente de hasta 30°; las [placas de cortante](topic:shear-tabs), de hasta 60°.

Siguiente: [Conectar vigas a columnas con placas de extremo](topic:end-plates).
