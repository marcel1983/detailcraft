---
title: Seleccionar con ventana, desplazar, girar, simetría y cambiar varios
summary: Arrastre una ventana para seleccionar, arrastre las piezas seleccionadas para desplazarlas, desplace, gire o aplique simetría a la selección (o a una copia), recorte, divida o junte miembros, o cambie el perfil, material, posición o rotación de varios miembros a la vez.
keywords: lazo, lasso, borde, selección a mano alzada, arrastrar, arrastrar y soltar, mover arrastrando, ajuste, ventana, captura, selección por recuadro, arrastrar para seleccionar, seleccionar varios, desplazar, girar, simetría, voltear, copiar, cambiar varios, varios miembros, perfil, material, posición, rotación, varía, línea de rejilla, recortar, extender, dividir, partir, cortar cada 6 m, cada cierta longitud, tramos, largo comercial, sobrante, unir, filtro de selección, seleccionar por propiedades, grupo, grupos, agrupar, desagrupar
from: 452d20fd
---

Cada una de estas acciones es un solo paso de deshacer: una vez {{key:Mod+Z}} lo revierte todo.

## Ver lo seleccionado

{{ui:Ver selección}}, en la pestaña {{ui:Vista}}, en {{ui:Editar}} y con el botón derecho, lleva lo seleccionado al centro de la vista. Una planta o una elevación lo muestra solo si su corte permite verlo.

En los diseños con cinta, el Explorador también lista las vistas: 3D, la planta de cada nivel y la elevación de cada eje. Un clic abre una.

## Seleccionar con una ventana

- En {{ui:Planta}} y {{ui:Elevación}}, arrastre con el botón izquierdo desde un espacio vacío. En {{ui:3D}}, mantenga presionado {{key:Shift}} y arrastre (un arrastre simple gira el modelo).
- Arrastre **hacia la derecha** para una ventana: toma lo que queda completamente dentro, dibujada con borde continuo.
- Arrastre **hacia la izquierda** para una captura: toma todo lo que toque, dibujada con línea discontinua.
- Mantenga presionado {{key:Shift}} al iniciar el arrastre para agregar a la selección en lugar de reemplazarla.
- Una planta o una elevación solo ofrece lo que muestra: las piezas recortadas por encima de la planta, o más lejos de la línea de rejilla de la elevación que su [profundidad](topic:elevation-depth) (1 m salvo que la ajuste), no se seleccionan.
- {{key:Esc}} durante el arrastre cancela la ventana.

### Lazo

Elija **Lazo** en {{ui:Arrastrar para seleccionar}} en [configuración de DetailCraft](topic:settings) y el mismo arrastre dibujará una línea libre en lugar de un rectángulo.

- Su primer movimiento lateral decide cómo selecciona: **hacia la derecha**, lo que queda completamente dentro (línea continua); **hacia la izquierda**, lo que toca (discontinua).
- Presione {{key:Space}} mientras arrastra para cambiar entre dentro, tocar y **borde**: una línea abierta que toma todo lo que cruza (punteada, naranja).
- {{key:Shift}} para agregar y {{key:Esc}} para cancelarlo funcionan igual que con la ventana.

:::touch
En una pantalla táctil, un dedo encuadra la planta y la elevación como antes; seleccione piezas tocándolas.
:::

En {{ui:Planta}} y {{ui:Elevación}}, encuadre la vista con el botón derecho o el central mientras la herramienta {{ui:Seleccionar}} esté activa.

### Seleccionar escribiendo

La casilla de la esquina superior izquierda de la vista siempre está ahí. Haga clic en ella, o presione {{key:Mod+F}}, y escriba lo que busca. Las piezas se iluminan en la vista mientras escribe; {{key:Enter}} las selecciona.

| Escriba | Encuentra |
|---|---|
| `W16x26`, `W16` | Ese perfil, o todos los W16. `*` vale por cualquier texto: `W12*` |
| `B2` | La pieza con esa marca de pieza o de ensamble. Las mayúsculas cuentan cuando dos marcas solo se distinguen por ellas |
| `A992` | Ese material |
| `viga`, `zapata`, `placa base`, `muro genérico` | Ese tipo de pieza o de conexión |
| `nivel 2`, `fase 2` | Lo que está en ese nivel o en esa fase |
| `largo > 6000`, `3000-6000` | Las piezas de esa longitud, en mm. También sirve `largo 6m` o `> 6 m` |
| `Marco 1`, `grupo Marco 1` | Las piezas de ese [grupo](#groups) |

- Escriba las palabras juntas para pedir todas a la vez: `columna W12 fase 1`. Sepárelas con una coma para pedir cualquiera de ellas: `B1, B2`.
- Debajo de la casilla aparece lo que hay en el modelo que coincide, con el número de piezas. Elija con {{key:Down}} y {{key:Enter}}, o con un clic. Si una palabra es a la vez una marca y un material, se ofrecen las dos; `marca A36` o `material A36` dice cuál.
- {{ui:Seleccionar}} toma las piezas encontradas, {{ui:Agregar}} las suma a lo que estaba seleccionado, {{ui:Quitar}} las saca de ahí y {{ui:Ver}} las lleva al centro de la vista.
- La flecha muestra sus últimas búsquedas. La estrella junto a la cantidad guarda lo que escribió como favorito, en este navegador.
- La marca de una placa o un ángulo que es de una conexión encuentra la conexión completa: la cantidad es de conexiones.
- Una viga, una losa o una zapata está en el nivel de su cara superior; una columna, un muro o un contraviento, en el nivel donde empieza. Las piezas de una fase oculta no se incluyen, salvo que pida esa fase.

### Seleccionar por propiedades

Elija {{ui:Seleccionar por propiedades…}} en el menú {{ui:Edición}} › {{ui:Más}} para seleccionar miembros por tipo, perfil, material, fase, marca de pieza o de ensamble, longitud, si están bloqueados, y si tienen alguna conexión, contraflecha o pernos de cortante.

- Indique solo lo que cuenta. {{ui:Miembros que cumplen}} dice si un miembro debe cumplir {{ui:todo lo indicado}} o {{ui:cualquiera de los datos}}. El número de los que cumplen aparece mientras escribe.
- En una casilla de texto, separe varios valores con comas; `*` vale por cualquier texto. `W12*, HSS4x4*` encuentra todos los W12 y todos los HSS4x4.
- La longitud es la de corte; en un miembro rolado, a lo largo de su curva. Los dos límites cuentan.
- {{ui:Los miembros encontrados}} pueden pasar a ser la selección, agregarse a ella, quitarse de ella, o ser lo único que se conserva de ella.
- Los miembros en fases ocultas quedan fuera, salvo que pida su fase.

### Grupos {#groups}

Un grupo es una selección guardada con un nombre, de acero, de concreto o de los dos. Se guarda en el proyecto. No une ni suelda nada, y no cambia ninguna marca, lista ni plano.

1. Seleccione dos o más piezas y elija {{ui:Crear grupo}} en {{ui:Propiedades}}, en {{ui:Edición}} › {{ui:Más}} o en el menú del botón derecho, o presione {{key:Mod+G}}.
2. Escriba el nombre en {{ui:Nombre del grupo}}. Mientras no lo haga, se llama "Grupo 1", "Grupo 2", etc.

| Para | Haga esto |
|---|---|
| Seleccionar todo el grupo | Clic en cualquiera de sus piezas |
| Seleccionar una sola pieza | Otro clic en esa pieza, o {{key:Alt}}+clic desde el principio |
| Agregar todo el grupo a lo seleccionado, o quitarlo | {{key:Shift}}+clic en una de sus piezas. En una pantalla táctil, déjela presionada |
| Meter más piezas | Seleccione el grupo y esas piezas, y elija {{ui:Agregar al grupo}} |
| Sacar piezas | Selecciónelas y elija {{ui:Sacar del grupo}} |
| Quitar el grupo sin borrar sus piezas | {{ui:Disolver grupo}} ({{key:Mod+Shift+G}}) |

- Con el grupo seleccionado, desplazar, copiar, girar, simetría, matriz, ocultar y eliminar actúan sobre todo el grupo. La copia de un grupo completo es otro grupo con el siguiente nombre libre: la copia de "Marco 1" es "Marco 2". Si corta un grupo completo y lo pega, conserva su nombre. Si copia solo una parte de un grupo, la copia no queda en ninguno.
- Una pieza está como máximo en un grupo: si la pone en otro, sale del anterior, y la barra de estado lo dice.
- Si una ventana de selección toma una pieza de un grupo, se selecciona el grupo completo. Las piezas ocultas no se seleccionan; el panel dice cuántas son, y {{ui:Mostrarlas y seleccionar todo}} las vuelve a mostrar.
- Si divide un miembro, un muro o una columna de concreto de un grupo, todos los tramos siguen en el grupo. Si junta dos piezas, la que resulta queda en el grupo de la primera, o en el de la otra si la primera no tiene. Una conexión no está en ningún grupo: va con las piezas que une.
- {{ui:Grupos}}, en el panel {{ui:Modelo}}, y el Explorador de los diseños con cinta enumeran los grupos. En la casilla de búsqueda, escriba el nombre del grupo.
- Un proyecto con grupos necesita esta versión; uno sin grupos se guarda como antes.

## Arrastrar piezas para desplazarlas

1. Primero seleccione las piezas (clic, {{key:Shift}}+clic o una ventana).
2. Presione sobre una de las piezas seleccionadas y arrastre. Se mueve toda la selección; un contorno discontinuo muestra adónde va.
3. Suelte para colocarla. {{key:Esc}} antes de soltar devuelve todo a su lugar.

- En {{ui:3D}} y {{ui:Planta}}, las piezas se mueven a lo largo del nivel. Mantenga presionado {{key:Mod}} al iniciar el arrastre en {{ui:3D}} para moverlas hacia arriba y hacia abajo.
- En {{ui:Elevación}} se mueven dentro de la elevación: a lo largo de la línea de rejilla y hacia arriba y abajo.
- La pieza que sostiene se ajusta a una intersección de ejes u otro [lugar del acero](topic:work-planes) cuando su extremo llega a pocos píxeles de uno (el lugar se ilumina y la barra de estado la nombra). En otros casos, el desplazamiento avanza en pasos de 10 mm.
- Presionar sobre una pieza que no está seleccionada sigue girando o encuadrando la vista, así que un arrastre nunca mueve algo por accidente.
- El arrastre es un solo paso de deshacer, igual que {{ui:Desplazar}}. Las conexiones siguen a sus miembros.

### Estirar un miembro por un extremo

Seleccione un miembro: aparece una agarradera azul en cada uno de sus extremos. Presione sobre una agarradera y arrastre para mover solo ese extremo; el otro se queda en su lugar. El extremo se mueve en el mismo plano y se ajusta a las intersecciones de rejilla igual que una pieza completa, y la barra de estado da la nueva longitud. Los agujeros conservan su distancia x desde el inicio y los despatines se quedan en su propio extremo, como cuando escribe los extremos en {{ui:Propiedades}}: después de arrastrar el inicio, revise los agujeros. Una pieza soldada a otra no tiene agarraderas: va con su pieza principal.

## Cambiar una propiedad en varios miembros

Seleccione dos o más miembros. Bajo **Cambiar en todos** en el panel {{ui:Propiedades}}:

- {{ui:Perfil}}, {{ui:Posición}}: para las vigas, columnas y contraventeos que haya entre ellos.
- {{ui:Espesor de placa (mm)}} y {{ui:Ancho de placa (mm)}}: para las placas.
- {{ui:Material}} y {{ui:Rotación (°)}}: para todos.

Un campo muestra **Varía** cuando los miembros no coinciden. Elija o escriba un valor y todos los miembros a los que aplique lo tomarán; la barra de estado dice cuántos cambiaron y cuántos conservaron el suyo.

Los campos numéricos del panel {{ui:Propiedades}} también aceptan un cálculo: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. Un cálculo que no se pueda leer se rechaza, y la barra de estado indica dónde está el error.

## Longitudes en pies y pulgadas {#lengths-in-feet-and-inches}

Una longitud se puede escribir con su unidad, y se convierte a milímetros: pies y pulgadas (`12'-6 1/2"`, `12'6`, `3/4"`, `6 in`, `3 ft 6 in`) o métricas (`450mm`, `45 cm`, `1.2 m`). Se combinan con un cálculo: `(24'-0")/3`, `12'-6" + 300` (un número sin unidad sumado a una longitud son milímetros). Un número sin unidad se lee como antes. El modelo sigue en milímetros; los planos y las listas pueden ir en pies y pulgadas ([configuración de DetailCraft](topic:settings#drawings)).

`24'-6"` es una sola longitud. Ponga espacios alrededor del guion para restar: `24' - 6"` es 23'-6". Escriba una unidad solo en un campo de longitud: un campo de ángulo o de cantidad no la rechaza. Los campos que no aceptan cálculos tampoco aceptan una unidad y siguen en milímetros sin más, como las separaciones de {{ui:Ejes}}, {{ui:Niveles}} y {{ui:Perfil personalizado}} en el panel {{ui:Modelo}} y {{ui:Longitudes comerciales (mm)}} en la lista de corte.

## Desplazar, girar o aplicar simetría {#move-rotate-or-mirror}

Seleccione miembros, zapatas y elementos de concreto, juntos o uno solo, y luego use **Desplazar, girar, simetría** en el panel {{ui:Propiedades}}. Las conexiones no se mueven por sí solas: siguen a sus miembros. Si mueve una viga pero no su columna, la barra de estado indica cuántas conexiones unen ahora un miembro movido con uno que se quedó, y [Problemas](topic:troubleshooting) dice si ya no encajan.

El acero y el concreto se mueven juntos, en un solo paso. Una viga, columna, losa o muro de concreto lleva consigo sus aberturas, varillas, ménsulas, extremos rebajados y las varillas colocadas a mano en él. Las varillas leídas de un archivo solo llevan el nombre de su elemento: selecciónelas también si deben ir con él; si no, la barra de estado dice cuántas se quedaron. Si un elemento de concreto no se puede poner donde iría, no se mueve nada y la barra de estado dice cuál y por qué.

- **Desplazar:** escriba x, y y z en milímetros y elija {{ui:Desplazar}}. O elija {{ui:Precisar dos puntos}} (o presione {{key:M}}): haga clic en el punto de origen y luego en el de destino, o [escríbalo](topic:work-planes). Un contorno discontinuo sigue al puntero.
- **Girar en planta:** escriba el ángulo (en sentido antihorario, visto desde arriba) y elija alrededor de qué girar: el centro de la selección o una intersección de rejilla. Las columnas giran con el marco.
- **Girar alrededor de una línea (levantar, abatir):** para girar acero alrededor de una línea que no es vertical. Escriba el ángulo y elija la línea: a lo largo de x o de y por el centro de la selección en su nivel más bajo, o {{ui:Por dos puntos}} que usted escribe en milímetros. El ángulo sigue la regla de la mano derecha alrededor de la línea (del primer punto al segundo; a lo largo de +x o +y). Un marco dibujado de pie se puede acostar con 90 o -90, y una armadura dibujada acostada se puede levantar. Las secciones giran con sus miembros. El concreto, las zapatas y las escaleras no pueden inclinarse: se quedan donde están y la barra de estado dice cuántas piezas. Las conexiones siguen a sus miembros, pero la mayoría necesita una columna vertical o una viga a nivel: [Problemas](topic:troubleshooting) dice cuáles ya no ajustan.
- **Simetría:** elija una línea de rejilla, un [plano de trabajo](topic:work-planes) con nombre, un nivel, o {{ui:Un plano por tres puntos}} que usted escribe. En un plano que no es vertical solo el acero se refleja; el concreto, las zapatas y las escaleras se quedan donde están, y la barra de estado dice cuántas piezas. La imagen reflejada es el mismo perfil volteado al otro lado: un perfil I conserva sus patines, un canal se orienta hacia el otro lado (su parte superior e inferior se intercambian), y los agujeros y recortes van con la pieza. Un muro o una viga en simetría conserva su inicio, y sus varillas, traslapes y malla cambian de lado con él. Si los traslapes o las varillas de una losa se miden desde un lado en las dos direcciones, en la simetría esas distancias empiezan en el lado opuesto: la barra de estado dice qué losa es, para que la revise.
- Marque **Conservar el original (crear una copia)** para dejar la selección donde está y desplazar, girar o aplicar simetría a una copia. Sus conexiones la acompañan cuando {{ui:Copiar placas de extremo y placas base con sus miembros}} esté activado en [configuración de DetailCraft](topic:settings).

Girar en planta gira alrededor de una línea vertical, y la simetría respecto a una línea de rejilla se aplica en un plano vertical; así, los niveles siguen nivelados y las zapatas siguen verticales.

## Hacer una matriz de la selección

**Matriz (copias a paso igual)**, debajo de **Desplazar, girar, simetría** en el panel {{ui:Propiedades}}, hace varias copias de la selección de una vez. El original se queda donde está.

1. Escriba el número de **Copias** (de 1 a 100).
2. Elija cómo se distribuyen:
   - **En línea:** escriba el paso en x, y y z en milímetros. Cada copia queda un paso más allá de la anterior, así que 4 copias a un paso de 6000 en y llenan las cuatro crujías siguientes.
   - **Girando en planta:** escriba el ángulo entre copias y elija alrededor de qué giran: el centro de la selección o una intersección de rejilla. Todas las copias juntas deben girar menos de una vuelta completa; 3 copias a 90° hacen cuatro en anillo con el original.
   - **En dos direcciones:** escriba el paso de la primera fila, {{ui:Filas más}} y el paso de fila a fila. 2 copias y 1 fila más hacen un campo de 3 por 2 con el original.
   - **A lo largo de un miembro:** escriba la separación, o 0 para repartirlas parejo hasta su extremo, y marque {{ui:Girar en planta con él}} para girar cada copia como gira el miembro. Elija {{ui:Hacer copias}} y haga clic en el miembro que se va a seguir, recto o rolado. Las copias quedan a plomo.
3. Elija {{ui:Hacer copias}}.

Los elementos de concreto se repiten con todo lo que llevan, y las copias conservan el nombre que usted escribió. Un proyecto admite como máximo 50 ménsulas y 50 extremos rebajados; si las copias pasaran de ahí, no se hace ninguna.

Las copias quedan seleccionadas, y {{key:Ctrl}}+{{key:Z}} las quita todas en un solo paso. Sus conexiones las acompañan cuando {{ui:Copiar placas de extremo y placas base con sus miembros}} está activado en [configuración de DetailCraft](topic:settings), y las copias de las mismas piezas reciben las mismas marcas.

## Recortar, dividir y unir miembros

Están en **Recortar, dividir, unir, agujeros** en el panel {{ui:Propiedades}} de uno o varios miembros seleccionados, y en el menú {{ui:Edición}} › {{ui:Más}}. Lo que está en un miembro se queda donde está en el modelo, en la pieza que lo lleva: agujeros, despatines, cortes de extremo, conexiones, piezas soldadas, pernos de cortante, y las cargas y reglas de extremo del [análisis de marcos](topic:frame-analysis).

### Recortar o extender

Un extremo de cada miembro seleccionado se mueve a lo largo de la línea del propio miembro hasta donde encuentra algo.

1. En {{ui:Hasta}}, elija la cara o la línea de centro de un miembro, un nivel o un eje. En la cara, una viga termina en el primer acero que encuentra: el patín de una columna, o su alma entre los patines.
2. En {{ui:Qué extremo}}, deje {{ui:El más cercano}} o elija el inicio o el final.
3. Escriba la separación que quiera dejar, si la hay. Marque **Cortar el extremo a su inclinación** para cortar un miembro que llega en ángulo paralelo a lo que encuentra, en lugar de a escuadra.
4. Elija {{ui:Recortar o extender}}. Si eligió un miembro con clic, haga clic en él en la vista; {{key:Esc}} cancela.

Para agregar una placa de extremo, una placa de cortante u otra conexión en ese extremo, recorte hasta la línea de centro, no hasta la cara. La conexión busca la línea del otro miembro, y ella misma corta la viga en la cara.

Los agujeros y las cargas del acero que se corta se van con él, y la barra de estado los cuenta. Para un extremo con una conexión, elija en {{ui:Una conexión en ese extremo}}: {{ui:Detenerse y avisarme}} (como viene), {{ui:Conservarla, si todavía queda bien}} o {{ui:Quitarla}}. Una conexión se conserva solo donde todavía se puede construir después de recortar; si no, nada cambia y la barra de estado dice por qué. Una placa base sigue el pie de su columna. Un despatín o un corte de extremo va con el extremo en que está.

Con un solo muro de concreto seleccionado, y nada más, {{ui:Recortar o extender…}} lleva la parte superior del muro a la cara inferior de una viga o a un plano: vea [Recortar un muro a una viga o un plano](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

### Dividir {#split}

Elija dónde: a una distancia del inicio o del final, en piezas iguales, cada cierta longitud, donde cruza otro miembro, en un punto de la retícula con un clic, en un punto que escriba, o en un nivel o eje. El corte es a escuadra del miembro. {{ui:Separación entre piezas (mm)}} se abre por partes iguales a cada lado del corte, y las piezas iguales siguen siendo iguales. Las piezas quedan separadas: agregue un [empalme](topic:splices) para conectarlas.

**Cada cierta longitud.** Úselo cuando un miembro es más largo que el acero que compra o que puede transportar.

1. Seleccione uno o varios miembros. En {{ui:Dónde}} elija {{ui:Cada cierta longitud}}.
2. Escriba la {{ui:Longitud de cada pieza (mm)}}, y la separación si quiere dejar una.
3. En {{ui:El sobrante va}} elija {{ui:Al final}}, {{ui:Al inicio}} o {{ui:Repartido por igual en los dos extremos}}. La vista marca **Inicio** y **Final** en cada miembro, y cada corte.
4. Lea en qué queda cada miembro y elija {{ui:Dividir}}.

Una viga de 14400 mm cortada cada 6000 da, de inicio a final:

| El sobrante va | Piezas |
|---|---|
| Al final | 2 × 6000 + 2400 |
| Al inicio | 2400 + 2 × 6000 |
| Repartido por igual en los dos extremos | 1200 + 2 × 6000 + 1200 |

- Las longitudes son las del acero mismo, no las de la línea que dibujó. Una viga que empieza detrás de una placa de extremo da piezas reales de 6000 mm. Las distancias de las otras opciones se miden en la línea dibujada.
- Si la longitud cabe un número exacto de veces, no hay sobrante. La separación cuenta: se descuenta del sobrante.
- Cada miembro se corta desde su propio inicio. Dos vigas dibujadas en sentidos opuestos dejan el sobrante en lados opuestos del edificio, así que fíjese en las marcas.
- Una pieza más corta que el peralte del miembro sí se hace, pero el formulario se lo señala.
- Un miembro que no es más largo que la longitud escrita queda entero. También queda entero si el sobrante mide menos de 10 mm, o si un corte tocaría un agujero, una conexión o cualquier otra cosa de la lista de abajo. El formulario lo nombra y dice por qué, con la distancia del corte desde el inicio, y la barra de estado lo repite después. El programa no mueve un corte por su cuenta: cambie la longitud o el lugar del sobrante.
- De un miembro salen hasta 100 piezas, y de una sola división hasta 2000. Las marcas se ven con 20 miembros seleccionados o menos; con más de 200, el formulario no los enumera.

Las columnas de concreto se dividen de la misma manera: vea [Dividir columnas de concreto](topic:reinforced-concrete#split-concrete-columns). Las vigas de concreto no se dividen.

Con un solo muro de concreto seleccionado, y nada más, {{ui:Dividir…}} lo divide donde haga clic: vea [Dividir un muro](topic:reinforced-concrete#divide-a-wall).

Una división se rechaza donde pasaría por un agujero, un despatín, un corte de extremo, una conexión o una pieza soldada. En el [análisis de marcos](topic:frame-analysis), una división sin separación deja rígidos los extremos cortados donde los ajustes articulan los extremos libres de ese tipo, así que el miembro trabaja como antes. Un modelo que aún no tiene ajustes de análisis no tiene dónde guardar eso: al crearlos, ponga esos extremos como rígidos, o las piezas quedan articuladas en el corte (así quedan los contravientos, salvo que lo cambie).

### Unir en uno

Seleccione miembros que estén uno a continuación del otro en una misma línea, a no más de 50 mm, con el mismo tipo, perfil, material, fase y orientación de la sección. {{ui:Unir en uno}} los convierte en un solo miembro y quita el empalme entre ellos. Cualquier otra conexión, un despatín o un corte de extremo en la junta se debe quitar primero. Si solo uno tiene ajustes de soldadura propios, el miembro unido los conserva; si son distintos, iguálelos primero.

### Contraflecha y pernos de cortante

- Los **pernos de cortante** se quedan en su lugar sobre el acero. Después de dividir, cada pieza tiene los pernos que estaban en ella; su reparto en {{ui:Pernos de cortante}} se escribe de nuevo para decirlo. Un perno en el corte, o en el acero cortado, se quita, y la barra de estado dice cuántos. La longitud que se agrega al extender o al unir no lleva.
- La **contraflecha** es de la viga completa, así que la barra de estado siempre pide revisarla. Un recorte la deja como la dio. Después de dividir, cada pieza conserva la curva que tenía el acero: media viga tiene la cuarta parte de la contraflecha, y una pieza que tendría menos de 0.5 mm no lleva. Al unir las piezas vuelve la contraflecha de la viga.
- Dos vigas cuyas contraflechas no forman una sola curva, o cuyos pernos son distintos en tamaño, hileras, losa o lugar de soldadura, no se unen: la barra de estado dice qué igualar.

### Cuando algo no se puede hacer

Con varios miembros seleccionados, los que no se pueden cambiar quedan como están, y la barra de estado da la razón. Los miembros bloqueados y las placas formadas no se recortan, dividen ni unen. Las vigas de canto variable y las placas dobladas sí, a escuadra de su línea, y no se cortan por un doblez. Una placa con contorno propio se corta por la línea, a cualquier ángulo; se puede acortar pero no alargar, y dos de esas placas se unen donde comparten un borde recto entero. Un miembro rolado sí, a lo largo de su propia línea, cuando tiene varios tramos o es una hélice o sus extremos siguen la curva; el que se roló solo por su flecha no, hasta que marque {{ui:Los extremos, agujeros y conexiones siguen la curva}} en {{ui:Curva…}}. Las piezas roladas se unen donde una sigue suavemente a la otra, y dos hélices cuando son partes de una sola. Cada comando es un solo paso de deshacer. Para un patrón de agujeros en muchos miembros, vea [Agregar agujeros y despatines](topic:holes-and-copes#add-an-array-of-holes).

## Bloquear piezas y ensambles

Bloquee los miembros que ya terminó, para que nada los cambie por error mientras trabaja en el resto del modelo. Selecciónelos y elija {{ui:Bloquear}} en el menú {{ui:Edición}} › {{ui:Más}}, o {{ui:Bloquear}} al final de las {{ui:Propiedades}} de un miembro.

- Un miembro bloqueado no se puede desplazar, estirar, cambiar de forma, cortar, agujerear, renombrar, pasar a otra fase ni borrar. Tampoco las piezas soldadas a él: bloquee el miembro principal de un ensamble para bloquear todo el ensamble.
- No se le puede agregar, cambiar ni borrar ninguna conexión, porque las placas, agujeros y pernos de una conexión están en sus miembros.
- Un cambio que tocaría algo bloqueado se rechaza completo, y la barra de estado lo dice. Si borra una columna bloqueada junto con una viga libre, no se borra ninguna.
- Sus {{ui:Propiedades}} dicen que está bloqueado y muestran {{ui:Desbloquear}}. En una pieza soldada a un miembro bloqueado muestran {{ui:Desbloquear el ensamble}}. {{ui:Desbloquear}} en el menú {{ui:Edición}} › {{ui:Más}} desbloquea los miembros seleccionados. Su plano de taller sí se puede abrir: eso no cambia nada.
- El bloqueo se guarda en el archivo. Una copia de un miembro bloqueado no queda bloqueada. {{key:Ctrl}}+{{key:Z}} deshace un bloqueo como cualquier otro cambio.
- Bloquear no congela marcas, cantidades ni planos. Para lo que ya va al taller, use [Enviar a producción](topic:send-to-production).
