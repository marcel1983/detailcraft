---
title: Hacer un tanque desde un formulario
summary: Dé el diámetro, los anillos y la chapa que compra, y obtenga el cuerpo de un tanque de acero soldado en placas curvadas, con costuras alternadas, soldaduras, pesos y capacidad; también su fondo, placas anulares, ángulo superior, anillos rigidizadores y aberturas. Con una norma elegida, se calculan los espesores que deje vacíos.
keywords: tanque, techo cónico, placa de techo, gajo, viga radial, columna central, placa de desgaste, tanque de almacenamiento, tanque de agua, cuerpo, envolvente, anillo, virola, placa del cuerpo, api 650, awwa d100, espesor, costura vertical, costura horizontal, capacidad, volumen, corrosión, sobreespesor, prueba con agua, prueba hidrostática, fondo del tanque, placa anular, ángulo superior, ángulo de coronamiento, anillo rigidizador, viento, velocidad del viento, sismo, sísmico, terremoto, anexo e, oleaje, volteo, deslizamiento, anclajes, edición, 13.ª edición, 2020, fondo traslapado, traslape, junta a tope, cjp, tira de respaldo, soldadura de filete, placa curvada, registro, boca de hombre, manhole, boquilla, cople, manguito, abertura, brida, tapa, placa de refuerzo
from: 2dec0270
---

{{ui:Desde un formulario}}, en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico), hace el **cuerpo** de un tanque soldado de eje vertical: anillos de placa curvada, uno sobre otro, cada uno con su altura, su espesor y su acero. Lo que hace es acero común, que se numera, se dibuja y se lista como cualquier otra [placa curvada](topic:rolled-and-twisted-plates).

También hace el **fondo**, las **placas anulares** bajo el cuerpo, el **ángulo superior**, los **anillos rigidizadores** y los [anclajes con sus silletas](topic:tank-anchors). Dibuja [los planos del tanque](topic:tanks#the-sheets-of-the-tank) y escribe su [memoria de cálculo](topic:tanks#the-calculation-report). Las [aberturas](topic:tanks#manholes-nozzles-and-couplings) (bocas de hombre, boquillas y manguitos) se agregan desde una lista. Un [techo cónico](topic:tanks#the-roof) con sus vigas radiales y su columna se pone con un botón. Las escaleras, las barandillas y los respiraderos todavía no están.

## Hacer uno

1. Elija {{ui:Desde un formulario}} y {{ui:Nuevo tanque}}.
2. Elija la {{ui:Norma}}, o ninguna. Con una norma, dé la densidad relativa del líquido y el sobreespesor por corrosión (0 si no hay).
3. Dé el diámetro y diga dónde se mide.
4. Dé los anillos, **desde abajo**: alturas como `4x1800` y espesores como `8 6 6 6`, o en pulgadas `5/16" 1/4"`. Separe los valores con espacios y ponga punto en los decimales: `6,35` se rechaza, porque se puede leer de dos maneras. Un solo valor vale para todos los anillos. Deje los espesores vacíos, o escriba `-` en un anillo, y el formulario toma la placa que calcula.
5. Dé la chapa que compra y lo que se recorta en sus extremos y lados.
6. Mire la imagen ({{ui:Desarrollado}} muestra el cuerpo extendido, desde fuera), la tabla y las líneas de abajo, y elija {{ui:Crearla}}.

La altura de un anillo va del centro de una costura horizontal al centro de la siguiente. La abertura entre placas se descuenta de las placas.

## Placas y costuras

- Todos los anillos tienen el mismo número de placas: las menos que caben en la chapa después del recorte, o las que usted escriba. Las placas de un anillo llevan todas la misma marca.
- Las costuras se corren en un anillo sí y otro no, media placa o la distancia que escriba. Si quedan más cerca de lo que pide API 650 (5.1.5.2), 5 veces la placa más gruesa, el formulario lo dice. AWWA D100 permite que queden en línea.
- Los anillos de distinto espesor comparten la línea del centro. Si dos difieren más de 3 mm, el formulario lo dice: el achaflanado del borde más grueso no se dibuja.
- La altura del anillo va a lo ancho de la chapa. Si un anillo es más alto que ese ancho después del recorte, el formulario dice cuánto falta. Puede que sus placas quepan de pie a lo largo de la chapa, pero entonces todos los anillos llevan ese número de placas: si son más, el formulario da el número y crea el tanque solo si usted lo escribe.
- Las costuras verticales y las horizontales tienen su propia {{ui:Junta}}, abertura, bisel y talón. Las dos pueden ser en V simple, por fuera o por dentro, o con bordes a escuadra. Bajo los campos, el formulario da el artículo de la norma y nombra las juntas usuales que no hace: doble V y U en las verticales; el bisel solo en la placa de arriba, y el ángulo superior soldado a tope al cuerpo, en las horizontales. Tampoco se dibujan. Una costura horizontal con bisel en las dos placas no está en la figura de API 650: el formulario y el plano lo dicen, y su procedimiento cualificado tiene que cubrirla. {{ui:Se arma en el taller}} dice qué soldaduras se hacen en obra.

## El espesor

Con API 650 (13.ª edición, marzo de 2020, con la errata 1) o ANSI/AWWA D100-21, el formulario calcula lo que cada anillo necesita por el líquido, la prueba con agua cuando la norma la tiene, la corrosión y el espesor mínimo. La tabla lo muestra junto a su placa, con lo que rige.

- Un anillo que dejó vacío toma la siguiente placa de {{ui:Espesores que se consiguen (mm; vacío: 3/16 a 1/2 in.)}}. La tabla lo marca como calculado y una línea dice qué placas se tomaron.
- Una placa que usted escribió nunca se cambia. Si es muy delgada, el formulario dice cuánto le falta y hace el tanque como lo escribió.
- Para un acero que el programa no conoce, escriba su nombre, fluencia y resistencia a tracción. Si un nombre no está en ninguna lista del programa, el formulario lo dice: nadie lo revisó.
- El primer anillo tiene su propio espesor mínimo, 6 mm (1/4 pulg), en tanques de 3.2 a 15 m (10.5 a 50 pies). Una placa en pulgadas usada en lugar de una métrica, como 3/16 pulg por 5 mm, necesita la aprobación del comprador, y el formulario dice cuáles.
- Sin norma no se calcula nada, y el formulario dice que nadie revisó los espesores.

:::warning
Es una ayuda, no una aprobación. La presión o el vacío, las cargas de la tubería en las aberturas, la cimentación y más quedan **sin revisar**, y [el viento](topic:tanks#the-wind) y [el sismo](topic:tanks#the-earthquake) solo se revisan cuando alguien los da: el formulario los lista cada vez. El ingeniero responsable decide qué edición de la norma necesita el tanque, y tiene que revisarlo.
:::

## El viento

El viento es una carga que alguien da. Abra {{ui:Viento}} en el formulario y tome la velocidad del documento del proyecto, **con su clase y su unidad**. El programa nunca propone una velocidad, y sin ella el viento queda «sin revisar».

Cada norma tiene su propia clase de velocidad. La que se escribió para una nunca se usa con otra ni se convierte:

| Norma | Clases de velocidad que admite |
|---|---|
| API 650, 13.ª edición (5.2.1 k) | {{ui:ráfaga de 3 segundos}}; {{ui:velocidad básica de ASCE 7-05}} con su factor de importancia; {{ui:velocidad básica de ASCE 7-10}} |
| API 650, 10.ª edición (3.9.7, 3.11) | {{ui:milla más rápida}} |
| AWWA D100-21 (3.1.6) | {{ui:velocidad básica de ASCE 7-16}}, con exposición y factor topográfico |

Elija también el {{ui:Techo}} que llevará: un tanque abierto, un techo sobre vigas y uno autosoportado se revisan de maneras distintas. Dé el peso del techo si lo conoce; lo que deje vacío cuenta como nada. El formulario dice entonces:

- **El borde superior de un tanque abierto.** El módulo de sección que se pide, el que tiene su ángulo o anillo junto con la franja de cuerpo que la norma permite, y el ángulo más ligero de la lista que alcanza, con el ala que va vertical. Un anillo cuenta como el de arriba si está en el último anillo de placa y a no más de 1225 mm (48 in) bajo el borde; 1100 mm (42 in) en la 10.ª edición y en AWWA D100. Las normas solo lo piden cerca del borde: estas cifras son las mayores que nombran para un anillo que sirve de pasillo, y tomarlas es nuestra lectura.
- **Anillos más abajo.** Si el cuerpo conserva su forma sin ellos y, si no, cuántos hacen falta y a qué altura, lejos de las costuras horizontales.
- **Volteo**, vacío y con su líquido, y **deslizamiento** del tanque vacío. Si la fricción no lo sostiene, cuánto líquido lo logra. El peso del ángulo superior y de los anillos cuenta contra el deslizamiento y para el tirón de los anclajes; en el volteo de API 650 solo cuentan el cuerpo y el techo.
- **Anclajes.** Si el viento los pide, cuántos y el tirón de cada uno. El formulario los agrega con sus silletas: véase [Anclar un tanque](topic:tank-anchors).

{{ui:Ponerlos en el tanque}} escribe en el formulario los ángulos y anillos que alcanzan. El ángulo superior conserva la posición de sus alas; solo si ninguno alcanza así se gira, y el texto lo dice. Si hace falta algo que el programa no puede poner, también lo dice. Revise el tanque y créelo, como siempre. Todos los anillos son de un mismo perfil: con un anillo arriba, los de más abajo llevan el mismo ángulo.

La memoria de cálculo da cada paso con su cláusula y su página, y quién dio el viento. `TK-1.1` también lo dice, y lo que no cumple está en la tabla de lo que no cumple.

**No incluye:** la presión interior junto con el viento, anillos armados, apoyos para un ala horizontal de más de 16 veces su espesor, ni presiones de un código nacional. AWWA D100 no da fricción para el deslizamiento por viento: el formulario da el coeficiente que necesitaría el tanque vacío y lo deja como no revisado.

## El sismo

El sismo es una carga que alguien da. Abra {{ui:Sismo}} en el formulario y tome sus cifras del estudio de suelos o del documento del proyecto. **El programa nunca propone una ni la deduce del país**; sin ellas el sismo queda «sin revisar».

Cada norma tiene sus propias cifras. Las que se escribieron para una nunca se usan con la otra:

| Norma | Qué admite |
|---|---|
| API 650, 13.ª edición (anexo E) | {{ui:aceleraciones de mapa, SS y S1 (API 650)}}, con TL; o {{ui:solo la aceleración máxima del terreno (API 650)}}; y el grupo de uso sísmico |
| AWWA D100-21 (sección 13) | {{ui:aceleraciones de mapa, SS y S1 (AWWA D100)}}, con TL; y la categoría de riesgo |

La 10.ª edición de API 650 trabaja con las zonas de un código más antiguo, y este programa no: [pase el tanque a la edición de 2020](topic:tanks#tanks-of-the-10th-edition) para revisarlo.

Dé también la clase del suelo, el uso del tanque y quién dio los datos. Un techo tiene que llevar su peso, y con API 650 su altura sobre el cuerpo, porque se mueve con el tanque: con el peso vacío no se revisa nada, pues dejarlo fuera no sería seguro. Diga cuánto de un techo soportado descansa en el cuerpo. Si lo deja vacío, cuenta por el lado malo: como nada donde sujeta el tanque, y todo donde comprime el cuerpo. El formulario dice entonces:

- **En la base.** El empuje y el momento, para dárselos a quien diseñe la cimentación.
- **Vuelco.** Si el tanque se sostiene solo, si su borde se levanta y, si no se sostiene, que necesita anclajes. Cuando bastarían chapas más gruesas bajo el cuerpo, dice cuáles y cuánto entran.
- **El cuerpo.** Cada anillo comprimido por el momento y tensionado por el líquido, contra lo que la norma permite. {{ui:Ponerlas en el tanque}} escribe en el formulario los anillos más gruesos que alcanzan, con sus soldaduras.
- **Deslizamiento**, y **anclajes**: los menos que se permiten, el tirón de cada uno y lo que tiene que resistir su silleta.
- **La ola.** Cuánto sube y la altura que se pide o se recomienda sobre el líquido.

Si el tanque llevará anclajes, elija {{ui:Sí, el tanque llevará anclajes}}. Eso solo calcula su número y su tirón. Para hacerlos, use el botón que ofrece el formulario: véase [Anclar un tanque](topic:tank-anchors). El viento y el sismo nunca se suman; cuando los dos piden anclajes, las notas dicen cuál tira más.

Lo que el programa tuvo que interpretar está dicho en las notas de la memoria. Dos cosas quedan al ingeniero, y en ellas el formulario no dice ni sí ni no:

- **La altura para la ola.** Para el grupo de uso sísmico III, API 650 se puede leer de dos maneras en la altura sobre el líquido. Entre las dos cifras queda sin decidir.
- **Los anclajes con AWWA D100-21.** Cuando la chapa bajo el cuerpo es tan gruesa que según su ecuación entraría más del 3.5 % del diámetro, el tanque puede sostenerse solo por los cálculos, pero la sección 13.5.4.1.2 pide entonces anclajes. El formulario da los dos anchos. Si el ingeniero quiere anclajes, diga en el formulario que el tanque los llevará.

Cuando el peso o la altura del techo que se dio para el viento no concuerda con el del sismo, las notas lo dicen: corrija el que esté mal.

**No incluye:** un espectro del sitio o de un código nacional, ni factores de un reglamento distintos de los de la norma; el suelo F; el suelo que se mueve junto con el tanque; la cimentación; las tuberías; la estructura y las columnas del techo; ni la presión interior junto con el sismo.

## La memoria de cálculo

{{ui:Memoria de cálculo}}, {{ui:Memoria (PDF)}} y {{ui:Memoria (CSV)}} están en el formulario, sobre la tabla de los anillos, y en la ventana de planos mientras se ve un plano de un tanque. El primero la abre en la pantalla; los otros la guardan. Sale en el idioma del programa.

- Nombra la norma con su edición y su errata, y da cada paso de cada anillo con su fórmula, cifras, resultado, artículo y página.
- **Cargas, y quién las dio.** Llene {{ui:Datos dados por}} y {{ui:Documento de los datos}}. Lo que nadie dio, como el viento o el sismo, está en la tabla como no dado y sin revisar. Si nadie dio el nivel del líquido, la tabla dice que el programa tomó el borde superior del cuerpo.
- **Lo que no cumple** tiene su propia tabla: lo que queda delgado, pequeño o angosto, y las reglas de la norma que el formulario encontró sin cumplir, como costuras verticales demasiado juntas. Si nada incumple, dice que eso no es una aprobación.
- Las placas que propuso el programa van señaladas. También las piezas cambiadas a mano: el cálculo es para lo que dice el formulario.
- Desde el formulario, la memoria lleva los datos que tiene en ese momento, y dice si aún no están en el modelo.
- Termina con todo lo que no se revisó, lo que el ingeniero responsable tiene que confirmar y una línea para quien la revisa.

Sin una norma no hay memoria, y el programa lo dice.

## Tanques de la 10.ª edición

Los tanques nuevos usan la 13.ª edición de API 650, de 2020. Un tanque que ya se calculó con la 10.ª (1998, con adendas hasta 2003) **sigue con ella**: los mismos espesores y las mismas cláusulas. El programa nunca lo cambia por su cuenta.

Para cambiarlo, abra su formulario y elija {{ui:Cambiar a la edición de 2020}}, debajo de la norma. El formulario muestra entonces lo que es distinto: las medidas que dejó vacías, calculadas de nuevo, las que escribió y ya no alcanzan o a las que ahora les falta otra cantidad, cuántas chapas tiene el fondo y si sus juntas se mueven, y los avisos que aparecen y desaparecen. En el modelo no cambia nada hasta que elija {{ui:Crearla de nuevo}}, y con deshacer una vez vuelve el tanque de antes.

Lo que suele cambiar: el primer anillo de un tanque pequeño; el fondo y las placas anulares sobresalen 50 mm de la **cara** exterior del cuerpo, y no 25 mm de su soldadura; ángulos superiores más grandes; y placas anulares más anchas cuando su acero es más resistente.

## Fondo, placas anulares, ángulo superior y anillos

Cada uno se hace solo si usted lo pide.

- **Fondo.** Una sola placa redonda, si sale de la chapa, o hileras de placas, traslapadas o a tope: vea [Elegir el fondo](topic:tanks#choose-the-bottom). El formulario acomoda las hileras para que los puntos donde se juntan tres placas queden a 300 mm o más entre sí y del cuerpo, y avisa cuando no se puede.
- **Placas anulares.** Van bajo el cuerpo, las menos que permite la chapa, con sus juntas lo más lejos posible de las costuras verticales. El fondo se apoya sobre ellas y se suelda en todo su borde. Si una junta del fondo termina en una de las suyas, el formulario da una dirección de las hileras que lo evita.
- **Soldadura del cuerpo al fondo.** Un filete en cada lado. Vacío, toma el tamaño mínimo de la norma: API 650 (5.1.5.7) o AWWA D100 (8.7). Unas placas anulares de más de 13 mm (1/2 pulg) pueden necesitar una ranura además del filete: el formulario dice su tamaño, y el modelo no la hace.
- **Ángulo superior.** Por fuera o por dentro del cuerpo, soldado sobre el borde del cuerpo y a lo largo de su punta.
- **Anillos rigidizadores.** Todos de un mismo ángulo, por fuera del cuerpo, a las alturas que usted dé. Se rechaza un anillo que tape una costura horizontal o que choque con otra pieza.

Con una norma, los espesores y anchos vacíos salen del cálculo, y una línea dice qué se tomó. Lo que usted escribe se respeta; si es menos de lo que pide la norma, el formulario lo dice. Sin norma, tiene que escribirlos.

La resistencia de estas soldaduras queda **sin revisar**. La del ángulo superior y los anillos al viento se revisa cuando [se da un viento](topic:tanks#the-wind). Los traslapes del fondo llevan un filete tan grande como el espesor de la placa, como piden las normas de tanques, y el plano lo dice; el panel de problemas no les aplica el máximo de AISC 360, que es menor.

**Todavía no se hacen:** un fondo traslapado sin placas anulares, bordes en U, un fondo con pendiente o con sumidero, un ángulo superior soldado a tope sobre el borde del cuerpo, ni anillos de otros perfiles.

## Elegir el fondo

{{ui:Fondo}} ofrece las juntas usuales de API 650 y AWWA D100, y explica cada una debajo de los campos.

| Opción | Qué es | Cláusulas (API 650, 13.ª edición) |
|---|---|---|
| {{ui:Placas traslapadas, filete por arriba}} | Cada placa se monta sobre la siguiente. Un filete continuo, tan grande como el espesor de la placa, sigue todos los bordes, solo por arriba. El traslape mínimo es de 5 veces la placa, y no hace falta dar más de 25 mm. Aquí necesita placas anulares | API 650 5.1.3.5, 5.1.5.4; AWWA D100 8.6.1, 8.13 |
| {{ui:Juntas a tope (CJP) con tira de respaldo}} | Placas a un mismo nivel, soldadas desde arriba con penetración completa sobre una tira punteada bajo la junta. V sencilla, o bordes a escuadra con abertura de 6 mm o más | API 650 5.1.5.5; AWWA D100 8.6.2 |
| {{ui:Juntas a tope (CJP) sin respaldo}} | Lo mismo sin tira: V sencilla, doble V o bordes a escuadra. Suele soldarse por los dos lados | API 650 5.1.5.5, figura 5.1 |
| {{ui:Una sola placa redonda}} | Sin juntas, para tanques pequeños | |

- Las juntas entre placas anulares siempre van a tope, con tira o sin ella (API 650, 5.1.5.6).
- Donde dos placas traslapadas salen sobre las placas anulares, la 13.ª edición cuenta tres placas en un mismo punto: el formulario deja esos traslapes a 300 mm (12 pulg) entre sí y del cuerpo, y avisa cuando no puede. Para eso el fondo puede quedar dividido de otra manera que con la 10.ª edición, a veces con más chapas. Las puntas de los traslapes que quedan a la vista llevan soldadura de sello: el plano lo dice, pero el modelo no tiene esa soldadura.
- Si deja vacía la abertura de raíz, el formulario toma la usual: 6 mm con tira o con bordes a escuadra, 2 mm sin tira. Lo dice. Manda su procedimiento de soldadura.
- El formulario avisa, según AWS D1.1 (2020, figura 5.1), de una V sobre tira tan cerrada que la soldadura quizá no llegue a la tira, de una abertura ancha sin tira y de bordes a escuadra con menos abertura que el espesor de la placa; también cuando queda poca tira bajo cada placa.
- Los biseles quedan en cada placa, en su plano y en sus datos. Las tiras son piezas con su marca, su peso y sus puntos de soldadura.
- **En el modelo las placas traslapadas son planas** y quedan uno, dos o tres espesores por encima de lo que tienen debajo, para que ninguna choque con otra. En obra se asientan antes de soldar. Su tamaño de corte, sus traslapes y su peso son los correctos.
- No se hace un fondo traslapado **sin** placas anulares. Bajo el cuerpo, las puntas de sus traslapes tienen que asentarse a un solo nivel (API 650, figura 5.3b), y el programa no puede dar esa forma. El formulario lo rechaza. También rechaza cualquier traslape en el fondo de un tanque según el anexo J (J.3.1.1): ahí elija juntas a tope, sin placas anulares.

## Bocas de hombre, boquillas y manguitos

Abra {{ui:Aberturas: bocas de hombre, boquillas, manguitos}} en el formulario y elija uno de los botones, como **+ Boca de hombre de 600 mm** o **+ Boquilla NPS 4**. Entra donde hay lugar: a la altura mínima de su tamaño y en el ángulo libre más cercano a 0°. Si el formulario todavía no está completo, el lugar se busca con lo que ya se sabe, y la línea de abajo lo dice: véalo otra vez al final. Después dé a cada una su nombre, tamaño, altura, ángulo y saliente. {{ui:Medidas por familia}} da cada medida de las tablas con su agujero, placa de refuerzo, brida y altura mínima, para el primer anillo y su sobreespesor por corrosión, y su **+** añade una. Cada abertura tiene su fila: púlsela para abrir o cerrar sus datos.

- Las **alturas** van del borde inferior del cuerpo al centro. Los **ángulos** van en sentido antihorario desde el 0° del tanque. El **saliente** va de la cara exterior del cuerpo a la cara de la brida; vacío, toma el usual.
- Con **API 650, 13.ª edición**, lo demás sale de sus tablas métricas: cuello, agujero del cuerpo, placa de refuerzo, brida, pernos, tapa y filetes. La tapa de una boca de hombre se calcula con el líquido (5.7.5.6). Puede escribir cualquiera en {{ui:Medidas propias (vacío: las de la tabla)}}; si alguna es menor que lo que pide la norma, el formulario lo dice.
- **Lo que usted escribe se juzga por sí mismo, no por el nombre del tamaño.** Un cuello más ancho que su tamaño toma la placa de refuerzo, la pared y la altura mínima del tamaño siguiente de la tabla, y la tapa se calcula con el círculo de pernos que escribió. Una medida que no es la de la tabla y que no tiene límite ahí, como otro círculo de pernos u otro diámetro de brida, dice {{ui:Sin revisar}} con su nombre, nunca que cumple.
- Con **AWWA D100, la 10.ª edición o sin norma** no se leyó ninguna tabla. El formulario pide cada medida, no toma ninguna de API 650, y las aberturas quedan sin revisar.

Para cada una el programa hace el agujero en la placa del cuerpo, la placa de refuerzo redonda, curvada según el cuerpo y con su agujero testigo, el cuello, la brida con su paso y sus agujeros, y las soldaduras. Una boca de hombre lleva además su tapa y sus pernos. Todo tiene marca, peso, plano y archivo de corte, y la placa del cuerpo se corta plana **con su agujero**. Los pernos de una boquilla vienen con su tubería.

**Dónde queda.** La tabla debajo del formulario, que también está en la memoria de cálculo, da la distancia libre desde el borde de su soldadura hasta la costura vertical, las horizontales, la soldadura del fondo, y la silleta, el anillo y la abertura más cercanos, junto a lo que pide la norma. Si queda muy cerca de una costura, el formulario dice por cuánto y qué ángulo o altura está libre, y la hace como usted la escribió. Lo que no se puede hacer se rechaza, también con el lugar libre: sobre una costura, en una silleta o un anillo, encima de otra abertura o fuera del borde del cuerpo.

:::warning
Las cargas de la tubería, los tornillos y las juntas **no se revisan**. El ingeniero tiene que revisarlas, y también el refuerzo que sigue.
:::

### El área de refuerzo

Un agujero le quita acero al cuerpo, y el acero que lo rodea tiene que compensarlo. Con **API 650, 13.ª edición**, el programa lo calcula para cada abertura de más de NPS 2 (5.7.2), y lo muestra en el formulario, en la memoria de cálculo con sus pasos y en el plano de las aberturas:

- **Lo que se pide:** el diámetro del agujero por el espesor que el cuerpo necesita a esa altura, con el líquido, en la prueba con agua y en un sismo si usted lo da. Antes se quita el sobreespesor por corrosión.
- **Lo que hay:** lo que le sobra al cuerpo junto al agujero, la placa de refuerzo, y el cuello cerca del cuerpo. Cada uno cuenta solo dentro de los límites del artículo, y un acero más débil cuenta menos.
- **Las soldaduras** que unen la placa de refuerzo y el cuello tienen que llevar esa carga. Con un sismo su resistencia no se revisa, y la lista de lo que no se revisó lo dice.
- **El agujero más grande sin placa de refuerzo** se dice para cada una.

Si no alcanza, el formulario dice cuánto falta y qué espesor o diámetro de placa de refuerzo bastaría. Esa placa se probó antes donde está la abertura: si ahí no cabe por las costuras, el fondo, las silletas u otras aberturas, el formulario dice qué estorba y en qué ángulo cabe. **Nunca cambia lo que usted escribió**: escríbalo usted en {{ui:Medidas propias (vacío: las de la tabla)}}. Si solo se puede decir en parte, porque no se conoce el acero del cuerpo o del cuello, o una medida, dice {{ui:Sin revisar}}.

Si el refuerzo de dos aberturas se junta, nada se cuenta dos veces: a la que le falta se le dice que se aleje.

- La memoria da también lo mínimo que pide API 650 para cada abertura, con su tabla o artículo, y cómo salen la tapa y la brida de una boca de hombre (5.7.5.6).
- Con placa de refuerzo, el agujero del cuerpo es al menos 13 mm más ancho que el cuello (figura 5.7b). El símbolo de la soldadura entre los dos da esa abertura real como su raíz: la placa de refuerzo queda detrás.
- Las bridas de las boquillas son anillos cortados de placa con las medidas de API 650 (tabla 5.8a). La norma toma las de ASME B16.5 si el comprador no dice otra cosa (5.7.6.1): confírmelo antes de cortarlas o comprarlas.
- Dos placas de refuerzo muy juntas necesitan una sola para las dos, y eso no se hace: mueva una.
- A partir de cierto espesor, la placa con su abertura necesita tratamiento térmico (5.7.4). El formulario dice cuándo, y eso queda para el ingeniero.
- **Todavía no se hacen:** asas, juntas, la bisagra o el pescante de una tapa pesada, caras realzadas, roscas de los manguitos, boquillas bajas que tocan el fondo, puertas de limpieza, aberturas sobre una costura, ni boquillas de más de NPS 24. La brida de 5 agujeros de 4 in. de los tanques atornillados (API 12B, AWWA D103) no está en la tabla.
- Hasta 40 aberturas en un tanque y 12 en una placa.

## El techo

Elija {{ui:Ponerle techo}} en el formulario. Pone un **techo cónico sobre vigas radiales** con valores usuales: pendiente 1:16, placas que caben en su hoja, tapa central, vigas radiales con una columna en el centro si el tanque tiene fondo, y el ángulo superior si no lo hay. Cambie el que quiera en el grupo {{ui:Techo}}; una casilla vacía toma un tamaño usual.

**Las placas.** El techo se hace de gajos, los menos que permita su hoja, y una tapa en el centro. Un gajo de cada dos va encima de sus dos vecinos, así que una sola forma sirve para todos. En un tanque grande cada gajo se hace de dos o más piezas, con sus juntas separadas de las del gajo de al lado. El borde descansa en el ángulo superior, con lugar para su soldadura. Cada pieza tiene su marca, su peso, su desarrollo y su archivo de corte; la tapa se rola con un agujero pequeño en la punta, que se cierra con soldadura.

**Vigas radiales y columna.** Las vigas radiales son perfiles en U con extremos a escuadra, dos pernos en cada extremo, una placa de unión en el cuerpo y otra en la placa redonda sobre la columna. El programa mantiene las placas de unión lejos de las costuras verticales y de las aberturas, o dice qué tan cerca quedan cuando usted escribe el ángulo. La columna es un tubo que **se apoya** en una placa de desgaste entre cuatro guías. Solo la placa de desgaste se suelda al fondo y solo las guías a la placa de desgaste, para que el fondo pueda subir y bajar bajo la columna. Las placas del techo no se sueldan a las vigas radiales.

**Lo que pide API 650.** Con la 13.ª edición el formulario compara la pendiente, el espesor, los traslapes, el número de vigas radiales, los espesores mínimos, la esbeltez de la columna y su pie con la sección 5.10, y dice qué no cumple. Si da las cargas del techo (muerta, viva, nieve y presión exterior), calcula también qué tan separadas pueden ir las vigas radiales con esas placas (5.10.4.4), y pone más cuando hacen falta. Con otra norma, o sin ella, no se presta ninguna cifra: queda sin revisar.

:::warning
La resistencia de las vigas radiales, de sus placas de unión y pernos, de la columna, y lo que cargan al cuerpo y al fondo **no se revisa** todavía. Un tamaño usual es un punto de partida, no una prueba. El ingeniero tiene que calcularlos. Las cargas que usted da se guardan para eso.
:::

**Su peso.** El formulario da el peso de las placas y de lo que las sostiene. Las revisiones por viento, sismo y anclajes usan solo el peso que **usted escribe** ahí: si no es el que se hace, el formulario y la memoria dicen los dos, y nada se cambia solo.

- El plano `TK-1.5` muestra el techo desde arriba, una mitad con sus placas y la otra con sus vigas radiales, el borde, el centro y el pie de la columna, las piezas y las notas de montaje.
- **Se rechaza**, con su motivo: una viga radial de más de 12,2 m (pide anillos de columnas), una placa de unión que topa con una abertura, vigas radiales que no sean perfiles en U, una columna que no sea un tubo redondo, y un techo autosoportado.
- **Todavía no se hace:** aberturas, respiraderos, escaleras y barandillas del techo; techos autosoportados; una unión del techo que cede primero (frágil); y anillos de columnas.

## Los planos del tanque

Salen con los demás planos. Para el tanque 1:

- **`TK-1.1`, general.** El alzado visto desde 270°, y la planta con sus grados, la flecha del norte y las costuras verticales del primer anillo. Al lado, los datos y quién los dio, la tabla de los anillos, los pesos y la capacidad; debajo, las notas, lo que no cumple, lo que el comprador tiene que aprobar (como una placa en pulgadas en lugar de una métrica) y lo que no se revisó.
- **`TK-1.2`, cuerpo desarrollado.** El cuerpo extendido, **visto desde fuera**: cada placa con su marca, las costuras, las alturas y los espesores, el ángulo superior, los anillos rigidizadores, las aberturas y una escala de grados. Los ángulos van en sentido antihorario vistos desde arriba, así que crecen hacia la derecha. La distancia de cada costura desde 0° se mide por la cara exterior de su propio anillo, al centro de la costura: márquela ahí con una cinta. Las juntas van en corte, con los símbolos de sus soldaduras. Las cifras debajo del cuerpo son las costuras del primer anillo, y las de encima, las del anillo superior; las demás están en la tabla. La marca que no cabe en su placa está a la derecha, junto a su anillo. En una hoja pequeña las juntas y las notas que no caben van en una segunda, `TK-1.2-2`, y la primera lo dice. Con aberturas, su tabla da la placa, el ángulo, la distancia desde 0°, la altura y el agujero de cada una, con las marcas de sus piezas; si no cabe, va en una hoja aparte.
- **`TK-1.3`, fondo**, solo si el tanque lo tiene.
- **`TK-1.5`, techo**, solo si se hace: vea [El techo](topic:tanks#the-roof).
- **`TK-1.7`, aberturas**, solo si las tiene, con un plano más si no caben (`TK-1.7-2`). Cada una va en sección por su centro y vista desde fuera, con su cuello, placa de refuerzo, agujero testigo, brida, tapa, agujeros de tornillos, soldaduras y cotas, y un detalle mayor del cuello en el cuerpo. Las iguales se dibujan una vez, con cuántas son, y el cuadro las nombra todas. Las más grandes, como una boca de hombre de 900 mm, se dibujan más grandes en un plano después de los otros. El cuadro da las medidas, los tornillos, el área pedida y la que hay.
- **`TK-1.6`, plano de anclajes**, solo si los tiene: véase [El plano de anclajes](topic:tank-anchors#the-anchor-plan).

Un tanque hecho con una versión anterior recibe los dos primeros al abrir {{ui:Planos}}. Los demás planos conservan su número y su revisión.

**El plano del fondo** muestra el fondo desde arriba con sus hileras a nivel, cada placa con su marca y a trazos lo que queda bajo otra; los diámetros del cuerpo, del fondo y de las placas anulares, y el ángulo de sus juntas; cada junta cortada, con su abertura de raíz y el símbolo de su soldadura; y notas sobre el orden de las placas.

## Peso y capacidad

El formulario da el peso de cada anillo y la capacidad dentro del cuerpo hasta su borde superior, con el espesor de cada anillo. Diga que el líquido llega a un rebosadero o a un nivel que da el ingeniero, y obtiene la capacidad hasta ese nivel y la altura libre que queda arriba.

## Conviene saber

- Hasta 20 anillos, 24 placas en cada uno y 30 m de diámetro. Un modelo admite 500 placas curvadas como máximo.
- Se cambia después como cualquier otro formulario: seleccione una placa y elija {{ui:Abrir su formulario}}. Véase [Cambiarla después](topic:forms#change-it-later). Con simetría, el acero deja el formulario.
- Una versión anterior del programa no puede abrir un proyecto con un tanque. Uno con techo o aberturas, o con un viento o un sismo dado, necesita esta versión.
