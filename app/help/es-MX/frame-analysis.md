---
title: Analizar el marco
summary: Fuerzas, reacciones y deflexiones de vigas, columnas y contraventeos tal como están dibujados, bajo casos de carga y combinaciones que defina. Una ayuda de análisis, no una revisión de código; las revisiones de diseño son un paso aparte.
keywords: análisis, análisis estructural, análisis de marco, método de rigideces, cargas, caso de carga, combinación, carga muerta, carga viva, peso propio, reacciones, momento flector, cortante, fuerza axial, deflexión, forma deformada, apoyos, articulado, empotrado, liberación, informe, pdf, csv, craftscript, frame3d
from: d3bc3154
---

La pestaña {{ui:Análisis}} en la parte inferior encuentra las fuerzas en cada viga, columna y contraventeo del modelo, las reacciones en las bases de las columnas y cuánto se flexionan los miembros, para las cargas que usted indique.

:::warning
Es una **ayuda de análisis, no una revisión de código**. El análisis no aplica ningún código de diseño: no dimensiona miembros, no revisa capacidades ni conexiones, ni elige factores de carga. Un ingeniero revisa el modelo, sus cargas y apoyos, y decide qué significan los números. Para revisiones de miembros según ASCE 7 / AISC 360 o EN 1990 / EN 1993-1-1, vea [Revisar miembros de acero según un código de diseño](topic:design-checks), un paso aparte que también es una ayuda.
:::

## Ejecutarlo

La pestaña tiene cinco pasos, en el orden en que se usan: {{ui:Marco}} (cómo sujetan los extremos, las bases y los apoyos), {{ui:Cargas}}, {{ui:Combinaciones}}, {{ui:Resultados}} (ejecutar y revisar) e {{ui:Informe}}. El título de cada uno dice cómo está, en rojo cuando falta algo. Abra los que necesite: se quedan abiertos, y lo que tenía a medio escribir no se pierde cuando cambia otra cosa.

1. Abra la pestaña {{ui:Análisis}}.
2. Seleccione uno o más miembros en la vista, elija un {{ui:Caso}}, una {{ui:Carga}} y una {{ui:Dirección}}, escriba el valor y pulse {{ui:Agregar carga}}. Una carga repartida a lo largo de un miembro va en kN/m; una carga puntual, en kN. {{ui:Hacia abajo (gravedad)}} es la habitual.
3. Pulse {{ui:Ejecutar análisis}}.

La tabla enumera para cada miembro la fuerza axial N mayor, los cortantes Vz y Vy, los momentos flectores My y Mz, la torsión T y su deflexión, con el momento mayor primero; haga clic en el nombre de un miembro para seleccionarlo. Debajo están las reacciones en cada apoyo. {{ui:Sobre el modelo}} dibuja la forma deformada, o una acción como diagrama junto a cada miembro con su valor mayor escrito en su lugar. Los resultados quedan desactualizados en cuanto cambia el modelo: vuelva a ejecutarlo. Las cargas y los apoyos siguen al miembro donde se pusieron; los que se quedan sin lugar aparecen con los resultados.

Cada carga, caso y ajuste es un paso de deshacer ({{key:Mod+Z}}) y se guarda en el archivo del modelo.

## Una fuerza total sobre varios miembros

Esto está en la compilación de laboratorio.

Un tanque, un equipo o una pila de material que se apoya en varios miembros se puede escribir como un solo número. En el bloque Cargas elija la {{ui:Carga}} {{ui:Fuerza total sobre miembros}}, seleccione los miembros, escriba la {{ui:Fuerza total (kN)}}, elija una {{ui:Dirección}} (hacia abajo, o según X, Y o Z del modelo) y cómo se {{ui:Reparto}}:

- {{ui:Por longitud}}: una carga lineal, el total dividido por las longitudes sumadas, en cada miembro. Un miembro más largo recibe más.
- {{ui:Por igual}}: cada miembro recibe la misma fuerza, repartida en su propio largo.

Por ejemplo, 24 kN en vigas de 3, 4 y 5 m: por longitud reciben 6, 8 y 10 kN (2 kN/m cada una); por igual reciben 8 kN cada una (2.667, 2 y 1.6 kN/m). La tabla bajo el formulario muestra el largo, el reparto y la carga lineal de cada miembro, y la suma; presione {{ui:Agregar carga}}.

La carga sigue siendo una línea en la lista, con {{ui:Editar}} y {{ui:Eliminar}}: cambie el número y los repartos siguen. Mientras edita puede quitar un miembro en la tabla, o seleccionar miembros y presionar {{ui:Agregar los miembros seleccionados}}, y después {{ui:Guardar carga}}. Los repartos se calculan a partir de los miembros tal como están cada vez: si cambia el largo de un miembro, cambian, y si se elimina un miembro, los demás llevan el total entero, lo que dicen la lista y el informe. {{key:Mod+Z}} lo devuelve. Si no queda ninguno de los miembros, la carga no se aplica.

Esto es estática por una regla simple, **no por rigidez**: un miembro más rígido no recibe más, y no se mira dónde se apoya realmente la cosa. Cada reparto se distribuye por igual en todo el largo del miembro, a lo largo del largo real de un miembro inclinado. Si eso no describe su caso, dé a cada miembro su propia carga. El informe lista el total, la regla, el reparto de cada miembro y una verificación de que los repartos suman el total. Una edición de la aplicación anterior a esta función abre el archivo sin la carga total y no da ningún mensaje: revise las cargas allí antes de confiar en sus resultados. Si guarda el modelo allí, la carga total ya no está en el archivo.

## Casos de carga y combinaciones

El análisis empieza con tres: **Muerta** (el peso propio de los miembros, a partir de sus secciones dibujadas y 7850 kg/m³), **Viva** (vacía) y **Muerta + viva**. Agregue casos propios (viento, nieve …): {{ui:Agregar un caso}} pregunta de qué tipo es, porque el tipo decide las combinaciones. Agregue también combinaciones: una combinación suma los casos con los factores que escriba. El análisis es lineal, así que cada caso se resuelve una vez y las combinaciones son sumas. Escriba los factores usted mismo, o elija un código de diseño y deje que {{ui:Generar combinaciones}} escriba los del código ([Revisar miembros de acero según un código de diseño](topic:design-checks)).

## De qué está hecho el marco

- Vigas, columnas y contraventeos, cada uno sobre su línea de trabajo (la línea que dibujó), con las propiedades reales de la sección calculadas a partir de su contorno. Placas, escaleras, zapatas y pernos no forman parte del marco.
- Un miembro se divide donde termina en él el extremo de otro miembro, así que una viga que llega a una columna a media altura se une allí.
- Un miembro rolado se analiza **sobre su curva real**, con sus cargas y su peso sobre su longitud real. Vea [Revisar miembros rolados](topic:rolled-member-check).
- **Bases de columna**: empotradas (el inicio) o articuladas (sujetas en su lugar y contra la torsión, libres de girar). Una placa base siempre hace un apoyo. Una columna que se apoya en una viga no recibe un apoyo propio, salvo que tenga placa base; los resultados lo dicen.
- **Lo que queda fuera se dice primero**, sobre los resultados y en el informe: una carga o un apoyo suyo cuyo punto o miembro ya no existe, una carga más allá del extremo de su miembro y un extremo que no toca nada (se analiza como voladizo).
- **Extremos de viga**: una placa de extremo es rígida; una placa de cortante es articulada. {{ui:Extremos de viga sin conexión}} define el resto. Los **contraventeos** están articulados en ambos extremos.
- Seleccione uno o varios miembros (todo un piso de vigas) para dar a sus extremos, o a las bases de las columnas, una regla propia. Un campo muestra **Mixto** cuando los miembros seleccionados difieren y no cambia nada hasta que elija; una elección se escribe en cada miembro seleccionado en un paso de deshacer (en la compilación de laboratorio).
- La distancia de una carga puntual desde el inicio de su miembro se puede escribir: seleccione el miembro y cambie el campo junto a la carga en la lista bajo el bloque Cargas (en la compilación de laboratorio).
- **Apoyos suyos y miembros fuera**: vea [Apoyos y miembros fuera del análisis](topic:frame-analysis#supports-and-members-left-out).
- Acero en todo: E = 200 GPa, G = 77 GPa.

Si el marco puede moverse sin flexionar nada (un mecanismo, como bases articuladas sin contraventeo en una dirección), la ejecución se detiene y dice dónde y en qué dirección. Primero lista los extremos que no tocan nada, cada uno con el miembro más cercano y a qué distancia está, y {{ui:Mostrarlos}} selecciona sus miembros: una correa que termina junto a una viga de marco no sostiene nada, y esa es la causa más común. Una primero esos extremos, porque un apoyo puesto ahí escondería la separación; o deje fuera los que solo están dibujados, con el botón en {{ui:Marco}}. Si no hay extremos sueltos, sujete ese punto con un apoyo, una unión rígida o un contraventeo.

## Apoyos y miembros fuera del análisis {#supports-and-members-left-out}

**Un apoyo en cualquier lugar.** Las bases de las columnas siguen la regla de arriba. Para sujetar un miembro en otro lugar, abra {{ui:Marco}}, seleccione uno o varios miembros y, en {{ui:Apoyos puestos a mano}}, elija el inicio, el final o {{ui:A una distancia}} (mm desde su inicio) y {{ui:Qué sujeta}}: empotrado, articulado, deslizante en X, Y o Z, o libre, que quita la base que dan las reglas. Pulse {{ui:Poner apoyo}}. La lista los muestra todos; ahí puede cambiar o quitar cada uno.

En medio de un miembro, el cálculo lo corta en el apoyo y el modelo no cambia. Las fuerzas, la deflexión y las revisiones se siguen dando para el miembro completo. El apoyo va con su miembro cuando usted lo mueve, gira, refleja o copia, y se queda en el mismo lugar de él cuando el miembro se corta o se recorta. Si su miembro o su lugar ya no existen, los resultados lo dicen y dan la forma de quitarlo. Ejemplo: una viga de 6 m con 10 kN/m, sujeta en sus extremos y a 2 m del inicio, da 2.5, 41.25 y 16.25 kN cuando los tres apoyos no se hunden.

**Dejar fuera un miembro.** Selecciónelo y pulse {{ui:Dejar fuera los miembros seleccionados}}: un pasamanos o una correa que solo está dibujada no tiene por qué detener el marco. Sigue en el modelo, en los planos y en las listas, pero el cálculo se hace sin su rigidez, su peso, sus cargas, su base ni sus revisiones, y sin los apoyos puestos en él. No se inventa nada en su lugar: una columna que se apoyaba en él no recibe una base. Una carga en un nudo se queda mientras haya ahí otro miembro. {{ui:Devolver}} lo deshace.

Un miembro fuera del análisis **nunca cuenta como revisado**. Se nombra sobre los resultados y en los informes, con las cargas que se fueron con él, caso por caso; sus conexiones dicen «sin revisar»; la vista 3D lo dibuja con una línea de trazos siempre que se ven resultados o colores; y la pestaña de cimentación dice que faltan sus cargas. Marque {{ui:Mostrar en el modelo los apoyos y los miembros fuera}} para ver ambos en la vista 3D, también antes de ejecutar.

Un proyecto con un apoyo en medio de un miembro o con un miembro fuera del análisis necesita esta versión para abrirse. La copia para 0.10 va sin ellos, y lo dice.

## Signos

N > 0 es tensión. My > 0 pone en tensión el lado −z local del miembro: una viga que se hunde bajo gravedad tiene My > 0. Mz > 0 pone en tensión el lado −y local. La deflexión se mide desde la línea recta entre los extremos del miembro que dibujó, o entre las columnas en que se apoya; en un voladizo es el movimiento del extremo libre. El eje z local de un miembro apunta hacia arriba (para una columna, a lo largo de X); sus ejes locales giran con la rotación del miembro.

## El informe

**Un informe para el ingeniero que revisa.** Elija {{ui:Corto}} o {{ui:Completo, con las fuerzas de cada miembro}} en {{ui:Informe para revisar}}, el papel (A4 o carta) y presione {{ui:Hacerlo (PDF)}}. Trae, en este orden: lo que falta, un dibujo con los nombres de los miembros y otro con los de los nudos, lo que el programa supuso, materiales y secciones, cada nudo con sus coordenadas y su apoyo, cada miembro con sus extremos y longitudes, **cada carga con su valor, dirección y lugar, caso por caso**, las combinaciones con sus factores y su cláusula, la suma de las cargas contra las reacciones de cada caso, las reacciones mayores y menores, los miembros más usados y todos los que pasan de su capacidad, lo que no se revisó y por qué, y los desplazamientos. Una carga que no encontró lugar en el marco aparece en la lista con {{ui:NO APLICADA: no tiene lugar en el marco}}. El completo agrega las fuerzas, reacciones y desplazamientos de cada caso y las tablas de cada revisión. Es una ayuda: la última línea de cada página dice quién debe revisarlo. Un marco de unos 70 miembros ocupa menos de 12 páginas en el corto.

{{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} siguen como estaban y contienen todo: los supuestos en que se construyó el marco, secciones, casos y combinaciones y, luego, para cada caso y combinación, las reacciones (con las sumas de cargas y reacciones, que se equilibran), las fuerzas de los miembros y los desplazamientos, y una envolvente de todos los casos. {{ui:Exportar como CraftScript}} escribe el mismo marco como un script para el espacio de trabajo Script de PartCraft, donde la función de biblioteca `frame3d` lo resuelve paso a paso en código legible.

## Método

Método de rigideces directas, lineal y de primer orden salvo que marque Segundo orden (P-Delta): miembros de viga-columna de dos nodos con rigideces axial, de torsión y de dos flexiones (sin deformación por cortante, sin alabeo), liberaciones de extremo por condensación estática, y cargas a lo largo de los miembros mediante sus propias funciones de forma. Sus respuestas se comparan con los casos clásicos de libro de texto (voladizos, vigas simples, empotradas y continuas, un pórtico, una rejilla en torsión, una armadura).

**Segundo orden (P-Delta).** Marque *Segundo orden (P-Delta)* junto a Ejecutar: cada combinación se resuelve de nuevo con las fuerzas axiales de los miembros actuando sobre el marco deformado (cada miembro dividido en 4 partes, para que también cuente la flexión entre sus extremos), hasta que las fuerzas axiales se estabilizan. La línea de resultado indica el número de pasadas y el mayor desplazamiento lateral de un nivel sobre el de primer orden, con el nivel y la dirección; los momentos, deflexiones, revisiones de diseño e informe usan entonces estos resultados. Por encima de la carga crítica elástica del marco, la ejecución se detiene y lo indica, y cuando las fuerzas axiales no se estabilizan no hay resultado. Es elástico con rotaciones pequeñas, solo flexional, sin reducción de rigidez ni cargas nocionales (no es por sí solo el método de análisis directo de AISC); con una losa, un muro o un piso rígido **no se hace**: las fuerzas son de primer orden, y el cuadro sobre los resultados lo dice.

**Frecuencias naturales (elementos finitos).** El bloque {{ui:Elementos finitos: frecuencias naturales}} bajo los resultados encuentra los modos más bajos del mismo modelo con el motor de elementos finitos: vigas con sus liberaciones de extremo, losas y muros como láminas planas de cuatro nodos, pisos rígidos y apoyos. Elija cuántos modos (3, 6, 10 o 20) y el elemento de losa (la lámina de cuatro nodos para losas gruesas o delgadas, o la de losa delgada), y pulse {{ui:Calcular las frecuencias}}. {{ui:Piezas por miembro}} dice en cuántas se corta cada miembro recto: con 1, la primera frecuencia de una viga puede salir cerca de 11 % alta, y una nota lo dice; {{ui:Usar 4 piezas por miembro}} los corta más fino. Los tres bloques de abajo usan una pieza. La tabla da la frecuencia de cada modo en Hz, su periodo en segundos y su masa modal efectiva en X, Y y Z como porcentaje de la masa que puede moverse; {{ui:Mostrar en el modelo}} dibuja cualquier modo como se dibuja la forma deformada. La masa es la densidad del material por el volumen: las cargas no agregan masa, y un material sin densidad no tiene. El informe (PDF, CSV) incluye la tabla. Es elástico y solo para movimientos pequeños, y aquí no se genera ninguna carga sísmica ni de viento a partir de un código. No es una revisión de código; su ingeniero revisa los resultados.

**Espectro de respuesta, historia en el tiempo y empuje progresivo.** Tres bloques más están debajo de las frecuencias, usando el mismo modelo de elementos finitos. La masa para todos ellos es la densidad del material más las cargas gravitacionales hacia abajo de los casos que marque, cada una multiplicada por un factor que escriba (por ejemplo, Muerta con 1 y Viva con la parte que cuente como masa).

{{ui:Espectro de respuesta}} lee cada modo de un espectro que usted da (una tabla de periodo y aceleración, o la forma ASCE 7 a partir de SDS, SD1 y TL; el botón {{ui:Usar los valores del bloque Sísmico}} copia esos valores del bloque Sísmico) y combina los modos por CQC, SRSS, la regla del diez por ciento o una suma absoluta; luego combina las direcciones X, Y y Z (100 % + 30 % o SRSS). Da el cortante basal, las derivas de entrepiso, las fuerzas en los extremos de los miembros y una tabla de modos que advierte cuando los modos usados llevan menos del 90 % de la masa. Puede escalar los resultados por un factor o hasta un cortante basal que escriba; el bloque nunca calcula por sí mismo ese cortante basal. Los resultados no tienen signo.

{{ui:Historia en el tiempo}} aplica una aceleración del suelo por superposición modal (exacta para las rectas del registro entre puntos) o por integración directa (aceleración media de Newmark con amortiguamiento de Rayleigh). La entrada es un seno o pulso inventado (siempre marcado como sintético), un registro que pegue, o un archivo de texto que abra (tiempo y aceleración, una aceleración por línea con un paso, o un archivo estilo PEER con encabezado DT=; en g o m/s²). Da el desplazamiento de la azotea (para un movimiento en Z, el movimiento vertical del nivel superior) y el cortante basal contra el tiempo, la deriva de cada nivel y la envolvente de las fuerzas en los extremos de los miembros. Los modelos con un registro muy largo lo conservan solo durante la sesión.

{{ui:Empuje progresivo}} empuja la azotea lateralmente en pasos pequeños (patrón como el primer modo, o uniforme), con articulaciones plásticas en los extremos de miembros con sección en I. Una articulación cede en el momento plástico, que disminuye al crecer la fuerza axial (calculado a partir de la forma dibujada, sin considerar los filetes); el endurecimiento es opcional, el P-delta es opcional, y se puede aplicar primero una combinación gravitacional. Da la curva de capacidad (cortante basal contra desplazamiento de la azotea), la primera articulación, y el estado y la rotación plástica de cada articulación. {{ui:Calcular la historia no lineal}} ejecuta las mismas articulaciones bajo el registro del bloque {{ui:Historia en el tiempo}}, en modelos pequeños. Las articulaciones se forman solo en los extremos de los miembros (ponga un nodo donde deba formarse una dentro de un claro); un miembro liberado en ambos extremos no tiene ninguna, y no se modelan la fluencia ni el pandeo de los contraventeos; las losas y muros siguen elásticos; no se dan criterios de aceptación. No es una revisión de código; su ingeniero revisa los resultados. La configuración se guarda con el modelo, y el informe incluye las tablas.

Aún no construido: análisis de pandeo, una corrección de masa faltante para el espectro de respuesta, escalamiento de registros, criterios de aceptación para articulaciones (la respuesta dinámica sí está, arriba), áreas y cargas de viento generadas automáticamente (las fuerzas sísmicas en pisos están en [Revisar miembros de concreto y generar cargas sísmicas](topic:concrete-and-seismic)), excentricidades de miembros y contraventeos que solo trabajan a tensión. Vea [Lo que todavía no está construido](topic:not-built-yet).
