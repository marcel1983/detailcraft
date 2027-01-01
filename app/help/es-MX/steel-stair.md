---
title: Generador de escaleras de acero
summary: Una escalera de acero a partir de la altura de piso a piso, el recorrido y el ancho: desnivel y huella según un conjunto de reglas que usted elige, descansos, barandales y balaustres, planos de taller y una lista de corte con pesos. Cuando un descanso o un tramo tiene más notas o piezas de las que caben en su hoja de ensamble, van en hojas aparte (A-ST3 N, A-ST3 L), con la posición de cada pieza.
keywords: escalera de acero, generador de escaleras, zanca, peldaño, placa antiderrapante, rejilla de piso, charola doblada, descanso, pasamanos, balaustres, desnivel, huella, osha, ibc, approved document k, lista de corte, pesos, plano de taller, escalera en l, escalera en u, media vuelta, cuarto de vuelta, descanso sobre postes, tensores, altura libre, hueco, charola con concreto
from: ee08ede7
---

El generador de escaleras crea una escalera de acero completa a partir de unos cuantos números: las zancas, los peldaños, los descansos cuando el tramo es demasiado alto, los pasamanos con postes y balaustres, los agujeros de fijación en las zancas, una lista de corte con pesos y los planos de taller. Parte de la herramienta {{ui:Escalera}}, como la escalera sencilla (ver Escaleras), con un interruptor adicional.

## Colocar una escalera de acero

1. Elija {{ui:Escalera}} en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico), o presione {{key:S}}.
2. A la derecha, marque {{ui:Usar el generador de escaleras de acero}}.
3. Elija el **conjunto de reglas** para el lugar donde se construye la escalera, el **desnivel** (de piso a piso; 0 = hasta el siguiente nivel), el **recorrido disponible** (0 = que lo decida la regla), el **ancho libre** y el **tipo de peldaño**: placa antiderrapante, rejilla de piso o charola de placa doblada.
4. Defina la sección de la zanca, los descansos (según la regla, o un número), los pasamanos (ambos lados, uno, ninguno), la altura del barandal y la separación de balaustres.
5. Haga clic en una intersección de rejilla: ese es el pie de la primera contrahuella.

Seleccione la escalera (haga clic en una zanca, peldaño o barandal) para cambiar cualquier ajuste; las propiedades muestran las contrahuellas, la huella, la inclinación, los tramos y descansos, el acero que contiene, la lista de corte y las fuentes del conjunto de reglas.

## Los conjuntos de reglas

El conjunto de reglas limita la forma de la escalera: el desnivel y la huella, 2 × contrahuella + huella, la inclinación, el descanso, la altura del barandal y la abertura más grande. DetailCraft ofrece los siguientes; la región es un ajuste, no una suposición. Abra **De dónde salen los números de este conjunto de reglas** en las propiedades: cada número indica su fuente y dice qué tan bien se verificó.

- **International Building Code 2021**: contrahuella de 4 a 7 in., peldaño de al menos 11 in., barandales de 34 a 38 in. El límite de 12 ft entre descansos se muestra como *no leído*, y los números de barandal como leídos en material de apoyo que cita el código: confírmelos antes de usarlos.
- **OSHA 29 CFR 1910.25 y 1910.29** (escaleras industriales estándar): de 30° a 50°, contrahuella de 9.5 in. como máximo, peldaño de al menos 9.5 in., al menos 22 in. de ancho, descansos tan anchos como la escalera y 30 in. de profundidad, y un pasamanos superior usado como barandal de 36 a 38 in. Estos datos se leyeron en el propio reglamento.
- **Approved Document K 2013, Inglaterra** (escaleras de acceso general y de servicio): los rangos de desnivel y huella, y 2 × contrahuella + huella de 550 a 700 mm, leídos en el informe encargado por el gobierno que los tabula. El documento no da a DetailCraft una altura de barandal, así que se usa la altura que usted defina y la lista de Problemas lo indica.

Un conjunto de reglas que no aparece aquí no se supone: la escalera sigue entonces la regla de confort sencilla de 600 a 650 mm e indica que no tiene regla.

## Lo que calcula

- **Contrahuellas y huella.** Las mínimas contrahuellas cuya 2 × contrahuella + huella quede en el centro del rango de la regla, sin que la huella baje del mínimo de la regla. Si se da un recorrido, la huella es el recorrido entre los peldaños y se indica cualquier valor fuera de la regla.
- **Tramos y descansos.** Un tramo más alto de lo que permite la regla se divide con un descanso tan ancho como la escalera y no menor que el mínimo de la regla; también puede pedir descansos. Un descanso es un marco de dos vigas laterales y dos ángulos transversales bajo una cubierta, sobre dos postes con placas base.
- **Peldaños.** La placa antiderrapante es una placa soldada (6 mm por defecto; el patrón en relieve no se suma al peso). Una charola de placa doblada es una sola lámina con un retorno en la nariz. Un peldaño atornillado lleva una placa de extremo soldada debajo de cada lado, que se atornilla a través del alma de la zanca: dos agujeros 2 mm mayores que el perno, a 0.3 y 0.7 de la profundidad, pero no más separados de lo que permite AISC 360-22 J3.6, 24 veces el espesor de la placa extrema (96 mm con 4 mm). Una escalera guardada con una versión anterior conserva sus agujeros; para corregirlos, marque {{ui:Separar los pernos del peldaño a lo sumo 24 veces el espesor de la placa extrema (AISC 360-22 J3.6)}} en sus propiedades. Los pernos salen en la lista de pernos. Las zancas de canal llevan los patines hacia afuera cuando los peldaños van atornillados, y hacia adentro cuando van soldados. La rejilla de piso se compra con sus placas de extremo: las listas la llaman rejilla y no tiene archivo NC, archivo de corte ni plano de taller. Se dibuja como una placa del mismo peso (profundidad de la barra portante × espesor ÷ separación); las barras transversales y el fleje no se cuentan, y la lista de corte lo indica.
- **Barandales.** Un pasamanos superior de tubo sobre postes a lo largo de cada tramo y cada descanso, con una separación de balaustres por la que no pase una esfera mayor que la abertura de la regla (100 mm como máximo por defecto). Los postes y balaustres de un tramo se cortan a la pendiente, y cada esquina de un descanso tiene un solo poste.

## Planos, lista de corte y exportación

- El tramo es un solo ensamble; los barandales son otro (ambos lados son el mismo ensamble, hecho dos veces). Cada uno tiene su plano de ensamble, y el plano de la zanca muestra sus agujeros.
- La **hoja de la escalera** (ST-…) muestra la zanca de cada tramo en línea recta y con sus cortes, con las estaciones de agujeros anotadas desde el extremo inferior, y el detalle del peldaño: sección, nariz, retorno, largo desarrollado de la lámina y la placa de extremo con sus agujeros.
- {{ui:Lista de corte y pesos}} en las propiedades enumera cada sección y longitud con cantidades y kilogramos; {{ui:Descargar la lista de corte (CSV)}} la guarda.
- Todo va a la lista de materiales y a IFC como piezas ordinarias (IfcMember, IfcColumn, IfcPlate). También se hacen sus archivos NC, incluida una zanca de canal con extremos inclinados; la rejilla no lleva, porque se compra a medida.

## Escaleras con giros, descansos y niveles

Para una escalera en L o en U, de varios niveles, con descansos sobre postes, tensores o ménsulas, o con peldaños rellenos de concreto, elija {{ui:Escalera}} y luego {{ui:Escalera con giros, descansos y niveles…}}. Una ventana muestra la escalera en planta y elevación, con sus cotas, mientras la llena. No se crea nada hasta que presione {{ui:Crear la escalera}} o {{ui:Colocarla con un clic}}.

1. **Lugar y niveles.** Elija la intersección de ejes del primer escalón y los niveles de arranque y llegada; los niveles intermedios pasan a ser los de la escalera. También puede escribir las coordenadas y alturas.
2. **Distribución.** Recta, en L o en U, con giro a la izquierda o a la derecha, el ancho libre, la separación entre tramos, la huella y la profundidad del descanso (0 = según el conjunto de reglas). El nivel siguiente va sobre el de abajo o continúa desde él.
3. **Niveles.** Deje vacías las contrahuellas y se reparten según el conjunto de reglas, o escríbalas por tramo, por ejemplo 10+9. En una escalera de varios niveles, cada uno puede tener su altura, distribución y giro.
4. **Acabados.** Escriba lo que se coloca sobre los pisos, peldaños y descansos. Las contrahuellas quedan iguales en las superficies terminadas, así que la primera y la última del acero pueden ser distintas.
5. **Zancas.** Un canal con los patines hacia afuera o hacia adentro, una solera, un tubo o un perfil de ala ancha; una a cada lado, o un tubo o perfil de ala ancha al centro. En un descanso terminan en su viga, o se doblan y siguen a nivel (en línea recta y en U) con soldadura de penetración completa a inglete o a plomo.
6. **Peldaños.** Placa antiderrapante plana o doblada, charola con concreto o rejilla; soldados, sobre ángulos de apoyo o con placas extremas atornilladas; contrahuellas abiertas o cerradas. Una escalera nueva empieza con placa doblada: una placa plana del ancho de una escalera se flexiona demasiado, salvo que sea gruesa.
7. **Descansos.** El piso, las vigas y atiesadores debajo, y su apoyo: postes con placas base y contravientos, tensores, ménsulas en un muro, o acero del edificio que usted marca en una lista del que está cerca. Cada descanso puede tener su propio apoyo.
8. **Conexiones y piezas de envío.** Lo que fija la escalera y cómo se divide para el camión; vea abajo.
9. **Hueco en el piso.** Escriba su tamaño y el espesor de la losa, o presione {{ui:Hueco mínimo por el que pasa}}. La ventana dice por qué lado no cabe la escalera, y por cuánto. Un mismo hueco sirve para todos los niveles, así que con alturas distintas puede ser más largo de lo que alguno necesita; la ventana también dice cuando el hueco quita el piso bajo el pie del tramo siguiente.
10. **Barandal.** Presione {{ui:Agregar barandal}} para poner barandales y pasamanos a cada lado, en los descansos y alrededor del hueco. Vea [Barandales](topic:railings).

La ventana también dice cuánto acero y concreto hay y la menor **altura libre**, medida desde las narices y los descansos en vertical hasta el acero del modelo, incluidos los tramos de la propia escalera, y hasta el borde de la losa alrededor del hueco. Lo que no es acero (muros, ductos, plafones, modelos de referencia) no se revisa.

Para cambiarla, seleccione la escalera y presione {{ui:Cambiar esta escalera…}}. Las piezas que se quedan conservan su nombre, con las soldaduras, marcas, cotas y notas que usted les agregó. Si se quita una pieza que tiene algo suyo, la ventana cuenta lo que se pierde y pregunta antes. Una escalera hecha antes se abre en la misma forma con {{ui:Abrir en la forma con giros y niveles…}}: cambia solo al presionar el botón, y su barandal viene con ella.

### Conexiones y piezas de envío

Una escalera nueva trae sus conexiones; una hecha antes de que existieran no lleva ninguna hasta que presione {{ui:Hacer las conexiones}}. {{ui:Quitar las conexiones}} las retira.

- **Arranque en la losa.** Un ángulo o una placa base con anclas.
- **Zanca a viga del descanso.** Una placa atornillada al alma, una placa extrema atornillada, o soldada en obra. Las vigas del descanso también se unen con pernos.
- **Llegada de la escalera.** Atornillada a una viga del piso que usted elige en una lista de las que están cerca, o anclada al borde de concreto.
- **Postes, contravientos, tensores y ménsulas.** Placas base y de tope, cartelas, barras con tuercas y placas, soldadas al acero de arriba o ancladas a la losa de arriba, y placas de muro con anclas.
- **Extremo libre para deslizar.** Para la deriva de entrepiso, el arranque o la llegada lleva agujeros alargados o grandes para el deslizamiento a cada lado que usted escriba. La llegada solo puede deslizar si va atornillada a una viga del piso.
- **Piezas de envío.** Indique la pieza más larga, la más ancha y la más pesada. Un tramo que pasa del límite se corta y se une con pernos, o se le avisa cuando no se puede cortar.

Todo es acero común, con sus agujeros, pernos, anclas y soldaduras, así que va a las listas, los archivos NC, IFC, STEP y la revisión de interferencias. Los tamaños son valores iniciales que su ingeniero debe confirmar: su resistencia se revisa cuando usted lo pide (vea [Revisar la resistencia de una escalera](topic:stair-strength)). Una conexión que no cabe no se hace, y Problemas dice por qué. Nada queda suelto sin un aviso.

### Sus planos

Cada escalera tiene un nombre propio (ST-1, ST-2…; un barandal solo es RL-1…) que se conserva al cambiarla. En {{ui:Planos}} tiene sus propias hojas, numeradas con ese nombre, además de las de ensamble y de pieza: una planta de cada nivel con su trazo desde los ejes, secciones con contrahuellas, niveles y altura libre, las anclas en el piso con una hoja por nivel, un detalle de cada tipo de conexión, el orden de montaje con marcas, pesos y pernos, los peldaños, y una lista de corte con pesos.

Lo que todavía no hace:

- La resistencia se revisa solo cuando usted lo pide, y algunas cosas siempre dicen sin revisar: vea [Revisar la resistencia de una escalera](topic:stair-strength).
- No hace ángulos de conexión, asientos, placas dobladas ni placas embebidas en el concreto con pernos de cortante, ni zapatas bajo los postes. La conexión de un descanso con acero del edificio la coloca usted: Problemas lo avisa.
- Los descansos, los tubos, las zancas centrales y los tramos con contrahuellas cerradas no se cortan en piezas más cortas. Un tubo no se atornilla a otro tubo.
- No hace escalones en abanico ni tramos curvos. Para esos, vea [escaleras de caracol desde un formulario](topic:forms).
- La zanca a nivel no da un cuarto de vuelta, y los peldaños de rejilla o de charola no van sobre una sola zanca central.
- Un modelo con una escalera así no se puede guardar para 0.10, y una versión anterior dice que no puede leer el archivo.

## Conviene saber

- Esto es un punto de partida, no un diseño. El conjunto de reglas solo limita la forma. La resistencia y la flecha se revisan solo en una escalera con giros, descansos y niveles, y solo cuando usted lo pide: vea [Revisar la resistencia de una escalera](topic:stair-strength).
- {{ui:Extremos de la zanca cortados a los pisos}}, marcado al empezar, corta el pie de la zanca a nivel sobre el piso inferior y su extremo superior a plomo en el borde del piso de arriba; sin marcar, los extremos van a escuadra. Una zanca con los extremos cortados no tiene archivo NC: envíe su plano de taller. La fijación de las zancas a los pisos no se detalla, salvo en las escaleras con giros, descansos y niveles.
- Los postes de descanso llegan hasta el piso inferior. {{ui:Placas base bajo los postes del descanso}}, marcado al empezar, pone bajo cada uno una placa con cuatro perforaciones de anclaje; los anclajes, el espesor de la placa y el piso no se revisan.
- Colocar la escalera como un solo elemento en BimCraft todavía no está conectado.
