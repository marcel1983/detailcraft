---
title: Generador de escaleras de acero
summary: Una escalera de acero a partir de la altura entre plantas, la longitud y el ancho: el desnivel y la huella según un conjunto de normas que elija, descansillos, barandillas y balaustres, planos de taller y una lista de corte con pesos. Cuando un descansillo o un tramo tiene más notas o piezas de las que caben en su hoja de conjunto, van en hojas aparte (A-ST3 N, A-ST3 L), con la posición de cada pieza.
keywords: escalera de acero, generador de escaleras, zanca, peldaño, chapa estriada, rejilla, bandeja plegada, descansillo, pasamanos, balaustres, desnivel, huella, osha, ibc, approved document k, lista de corte, pesos, plano de taller, escalera en l, escalera en u, media vuelta, cuarto de vuelta, descansillo sobre postes, tensores, altura libre, hueco, bandeja con hormigón
from: ee08ede7
---

El generador de escaleras crea una escalera de acero completa a partir de unos pocos datos: las zancas, los peldaños, descansillos cuando el tramo es demasiado alto, pasamanos con postes y balaustres, los agujeros de fijación en las zancas, una lista de corte con pesos y los planos de taller. Parte de la herramienta {{ui:Escalera}}, como la escalera sencilla (véase Escaleras), con un interruptor más.

## Colocar una escalera de acero

1. Elija {{ui:Escalera}} en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico), o pulse {{key:S}}.
2. A la derecha, marque {{ui:Usar el generador de escaleras de acero}}.
3. Elija el **conjunto de normas** para el lugar donde se construye la escalera, el **desnivel** (de planta a planta; 0 = hasta el siguiente nivel), la **longitud disponible** (0 = que lo decida la norma), el **ancho libre** y el **tipo de peldaño**: chapa estriada, rejilla o bandeja de chapa plegada.
4. Defina la sección de la zanca, los descansillos (según la norma, o un número), los pasamanos (a ambos lados, a uno, ninguno), la altura de la barandilla y la separación de los balaustres.
5. Haga clic en una intersección de ejes: ese es el pie de la primera contrahuella.

Seleccione la escalera (haga clic en una zanca, un peldaño o una barandilla) para cambiar cualquier ajuste. Las propiedades muestran las contrahuellas, la huella, la inclinación, los tramos y descansillos, el acero que lleva, la lista de corte y las fuentes del conjunto de normas.

## Los conjuntos de normas

El conjunto de normas limita la forma de la escalera: el desnivel y la huella, 2 × contrahuella + huella, la inclinación, el descansillo, la altura de la barandilla y la mayor abertura. DetailCraft ofrece los siguientes; la región es un ajuste, no una suposición. Abra **De dónde salen los números de este conjunto de normas** en las propiedades: cada número indica su fuente y dice cuánto se ha comprobado.

- **International Building Code 2021**: contrahuella de 4 a 7 in., peldaño de al menos 11 in., barandillas de 34 a 38 in. El límite de 12 ft entre descansillos se muestra como *no leído*, y las cifras de barandilla como leídas en documentos que citan el código: confírmelas antes de fiarse de ellas.
- **OSHA 29 CFR 1910.25 y 1910.29** (escaleras industriales estándar): de 30° a 50°, contrahuella como máximo de 9.5 in., peldaño de al menos 9.5 in., al menos 22 in. de ancho, descansillos tan anchos como la escalera y 30 in. de fondo, y un pasamanos superior usado como barandilla de 36 a 38 in. Estas cifras se leyeron en la propia norma.
- **Approved Document K 2013, Inglaterra** (escaleras de acceso general y de servicio): los rangos de desnivel y huella, y 2 × contrahuella + huella de 550 a 700 mm, leídos en el informe encargado por el gobierno que los tabula. El documento no da a DetailCraft una altura de barandilla, así que se usa la altura que usted defina y la lista de Problemas lo indica.

Un conjunto de normas que no esté aquí no se adivina: la escalera entonces sigue la regla de confort plana de 600 a 650 mm y dice que no tiene norma.

## Lo que calcula

- **Contrahuellas y huella.** Las menos contrahuellas cuya 2 × contrahuella + huella queda en el centro del rango de la norma, sin que la huella baje del mínimo de la norma. Con una longitud dada, la huella es la longitud entre los peldaños, y cualquier valor fuera de la norma se indica.
- **Tramos y descansillos.** Un tramo más alto de lo que permite la norma se divide con un descansillo tan ancho como la escalera y no menor que el mínimo de la norma; también puede pedir descansillos. Un descansillo es un marco de dos vigas laterales y dos angulares transversales bajo una cubierta, sobre dos postes con placas de base.
- **Peldaños.** La chapa estriada es una placa soldada (6 mm por defecto; el estriado no suma al peso). Una bandeja de chapa plegada es una sola chapa con un retorno en el narizal. Un peldaño atornillado lleva una chapa de extremo soldada debajo de cada lado, que se atornilla al alma de la zanca: dos agujeros 2 mm mayores que el tornillo, a 0.3 y 0.7 de la profundidad, pero no más separados de lo que permite AISC 360-22 J3.6, 24 veces el espesor de la chapa extrema (96 mm con 4 mm). Una escalera guardada con una versión anterior conserva sus agujeros; para corregirlos, marque {{ui:Separar los tornillos del peldaño como máximo 24 veces el espesor de la chapa extrema (AISC 360-22 J3.6)}} en sus propiedades. Los tornillos salen en la lista de tornillos. Las zancas en U llevan las alas hacia fuera cuando los peldaños van atornillados, y hacia dentro cuando van soldados. La rejilla se compra con sus chapas de extremo: las listas la llaman rejilla y no tiene archivo NC, archivo de corte ni plano de taller. Se dibuja como una placa de igual peso (profundidad de la barra portante × espesor ÷ paso); las barras transversales y las bandas no se cuentan, y la lista de corte lo indica.
- **Barandillas.** Un pasamanos superior de tubo sobre postes a lo largo de cada tramo y cada descansillo, con una separación de balaustres que ninguna esfera mayor que la abertura de la norma atraviesa (100 mm como máximo por defecto). Los postes y balaustres de un tramo se cortan a la pendiente, y cada esquina de un descansillo tiene un solo poste.

## Planos, lista de corte y exportación

- El tramo es un conjunto; las barandillas son otro (ambos lados son el mismo conjunto, hecho dos veces). Cada uno tiene su plano de conjunto, y el plano de la zanca muestra sus agujeros.
- La **hoja de escalera** (ST-…) muestra cada zanca del tramo recta y con sus cortes, con las estaciones de agujeros anotadas desde el extremo inferior, y el detalle del peldaño: sección, narizal, retorno, longitud desarrollada de la chapa y la chapa de extremo con sus agujeros.
- {{ui:Lista de corte y pesos}} en las propiedades enumera cada perfil y longitud con sus cantidades y kilogramos; {{ui:Descargue la lista de corte (CSV)}} la guarda.
- Todo va a la lista de materiales y a IFC como piezas normales (IfcMember, IfcColumn, IfcPlate). También se hacen sus archivos NC, incluida una zanca en U con extremos inclinados; la rejilla no lleva, porque se compra a medida.

## Escaleras con giros, descansillos y niveles

Para una escalera en L o en U, de varios niveles, con descansillos sobre postes, tensores o ménsulas, o con peldaños rellenos de hormigón, elija {{ui:Escalera}} y luego {{ui:Escalera con giros, descansillos y niveles…}}. Una ventana muestra la escalera en planta y elevación, con sus cotas, mientras la llena. No se crea nada hasta que pulse {{ui:Crear la escalera}} o {{ui:Colocarla con un clic}}.

1. **Lugar y niveles.** Elija la intersección de rejilla del primer escalón y los niveles de arranque y llegada; los niveles intermedios pasan a ser los de la escalera. También puede escribir las coordenadas y alturas.
2. **Distribución.** Recta, en L o en U, con giro a la izquierda o a la derecha, la anchura libre, la separación entre tramos, la huella y la profundidad del descansillo (0 = según el conjunto de reglas). El nivel siguiente va sobre el de abajo o continúa desde él.
3. **Niveles.** Deje vacías las contrahuellas y se reparten según el conjunto de reglas, o escríbalas por tramo, por ejemplo 10+9. En una escalera de varios niveles, cada uno puede tener su altura, distribución y giro.
4. **Acabados.** Escriba lo que se coloca sobre los pisos, peldaños y descansillos. Las contrahuellas quedan iguales en las superficies terminadas, así que la primera y la última del acero pueden ser distintas.
5. **Zancas.** Un perfil en U con las alas hacia fuera o hacia adentro, una pletina, un tubo o un perfil de ala ancha; una a cada lado, o un tubo o perfil de ala ancha al centro. En un descansillo terminan en su viga, o se doblan y siguen a nivel (en línea recta y en U) con soldadura de penetración completa a inglete o a plomo.
6. **Peldaños.** Chapa estriada plana o doblada, bandeja con hormigón o rejilla; soldados, sobre ángulos de apoyo o con placas extremas atornilladas; contrahuellas abiertas o cerradas. Una escalera nueva empieza con chapa doblada: una chapa plana del ancho de una escalera flecta demasiado, salvo que sea gruesa.
7. **Descansillos.** El piso, las vigas y rigidizadores debajo, y su apoyo: postes con placas base y arriostramiento, tensores, ménsulas en un muro, o acero del edificio que usted marca en una lista del que está cerca. Cada descansillo puede tener su propio apoyo.
8. **Uniones y piezas de envío.** Lo que fija la escalera y cómo se divide para el camión; vea abajo.
9. **Hueco en el piso.** Escriba su tamaño y el espesor de la losa, o pulse {{ui:Hueco mínimo por el que pasa}}. La ventana dice por qué lado no cabe la escalera, y por cuánto. Un mismo hueco sirve para todos los niveles, así que con alturas distintas puede ser más largo de lo que alguno necesita; la ventana también dice cuando el hueco quita el piso bajo el pie del tramo siguiente.
10. **Barandilla.** Pulse {{ui:Añadir barandilla}} para poner barandillas y pasamanos a cada lado, en los descansillos y alrededor del hueco. Véase [Barandillas](topic:railings).

La ventana también dice cuánto acero y hormigón hay y la menor **altura libre**, medida desde las narices y los descansillos en vertical hasta el acero del modelo, incluidos los tramos de la propia escalera, y hasta el borde de la losa alrededor del hueco. Lo que no es acero (muros, conductos, falsos techos, modelos de referencia) no se revisa.

Para cambiarla, seleccione la escalera y pulse {{ui:Cambiar esta escalera…}}. Las piezas que se quedan conservan su nombre, con las soldaduras, marcas, cotas y notas que usted les agregó. Si se quita una pieza que tiene algo suyo, la ventana cuenta lo que se pierde y pregunta antes. Una escalera hecha antes se abre en la misma forma con {{ui:Abrir en la forma con giros y niveles…}}: cambia solo al pulsar el botón, y su barandilla viene con ella.

### Uniones y piezas de envío

Una escalera nueva trae sus uniones; una hecha antes de que existieran no lleva ninguna hasta que pulse {{ui:Hacer las uniones}}. {{ui:Quitar las uniones}} las retira.

- **Arranque en la losa.** Un angular o una placa base con anclajes.
- **Zanca a viga del descansillo.** Una placa atornillada al alma, una chapa frontal atornillada, o soldada en obra. Las vigas del descansillo también se unen con tornillos.
- **Llegada de la escalera.** Atornillada a una viga del piso que usted elige en una lista de las que están cerca, o anclada al borde de hormigón.
- **Postes, arriostramientos, tensores y ménsulas.** Placas base y de tope, cartelas, barras con tuercas y placas, soldadas al acero de arriba o ancladas a la losa de arriba, y placas de muro con anclajes.
- **Extremo libre para deslizar.** Para la deriva de entrepiso, el arranque o la llegada lleva agujeros alargados o grandes para el deslizamiento a cada lado que usted escriba. La llegada solo puede deslizar si va atornillada a una viga del piso.
- **Piezas de envío.** Indique la pieza más larga, la más ancha y la más pesada. Un tramo que pasa del límite se corta y se une con tornillos, o se le avisa cuando no se puede cortar.

Todo es acero común, con sus agujeros, tornillos, anclajes y soldaduras, así que va a las listas, los archivos NC, IFC, STEP y la revisión de interferencias. Los tamaños son valores iniciales que su ingeniero debe confirmar: su resistencia se comprueba cuando se pide (véase [Comprobar la resistencia de una escalera](topic:stair-strength)). Una unión que no cabe no se hace, y Problemas dice por qué. Nada queda suelto sin un aviso.

### Sus planos

Cada escalera tiene un nombre propio (ST-1, ST-2…; una barandilla sola es RL-1…) que se conserva al cambiarla. En {{ui:Planos}} tiene sus propias hojas, numeradas con ese nombre, además de las de conjunto y de pieza: una planta de cada nivel con su trazo desde los ejes, secciones con contrahuellas, niveles y altura libre, los anclajes en el piso con una hoja por nivel, un detalle de cada tipo de unión, el orden de montaje con marcas, pesos y tornillos, los peldaños, y una lista de corte con pesos.

Lo que todavía no hace:

- La resistencia se comprueba solo cuando se pide, y algunas cosas siempre dicen sin comprobar: véase [Comprobar la resistencia de una escalera](topic:stair-strength).
- No hace angulares de unión, asientos, placas dobladas ni placas embebidas en el hormigón con pernos de cortante, ni zapatas bajo los postes. La unión de un descansillo con acero del edificio la coloca usted: Problemas lo avisa.
- Los descansillos, los tubos, las zancas centrales y los tramos con contrahuellas cerradas no se cortan en piezas más cortas. Un tubo no se atornilla a otro tubo.
- No hace escalones en abanico ni tramos curvos. Para esos, vea [escaleras de caracol desde un formulario](topic:forms).
- La zanca a nivel no da un cuarto de vuelta, y los peldaños de rejilla o de bandeja no van sobre una sola zanca central.
- Un modelo con una escalera así no se puede guardar para 0.10, y una versión anterior dice que no puede leer el archivo.

## Conviene saber

- Es un punto de partida, no un diseño. El conjunto de normas solo limita la forma. La resistencia y la flecha se comprueban solo en una escalera con giros, descansillos y niveles, y solo cuando se pide: véase [Comprobar la resistencia de una escalera](topic:stair-strength).
- {{ui:Extremos de las zancas cortados a los forjados}}, marcado al empezar, corta el pie de la zanca a nivel sobre el forjado inferior y su extremo superior a plomo en el borde del forjado de arriba; sin marcar, los extremos van a escuadra. Una zanca con los extremos cortados no tiene archivo NC: envíe su plano de taller. La fijación de las zancas a los forjados no se detalla, salvo en las escaleras con giros, descansillos y niveles.
- Los postes de descansillo se apoyan en el forjado inferior. {{ui:Placas base bajo los pilares del descansillo}}, marcado al empezar, pone bajo cada uno una placa con cuatro agujeros de anclaje; los anclajes, el espesor de la placa y el forjado no se comprueban.
- Colocar la escalera como un único elemento en BimCraft todavía no está conectado.
