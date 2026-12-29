---
title: Procedencia de otro software de detallado
summary: Cómo los hábitos de un paquete completo de detallado se corresponden con DetailCraft, y las diferencias que sorprenden a los detallistas experimentados.
keywords: cambio, migrar, familiar, flujo de trabajo, comparación, diferencias, numeración, componentes, catálogo, planos, hábitos
from: 9f87efa4
---

Si detalla en Tekla Structures, la mayor parte de DetailCraft le resultará familiar: rejillas, niveles, perfiles de un catálogo, piezas y conjuntos, uniones, numeración, archivos NC, IFC. La escala es muy distinta: Tekla Structures es un sistema de producción completo, y DetailCraft es una aplicación de navegador pequeña y temprana que hace unas pocas tareas de principio a fin. Esta página le indica dónde se mantienen sus hábitos y dónde no.

:::tip
Si tiene asimilada la cinta de Tekla Structures, elija el estilo de menú {{ui:Cinta de acero}} en {{ui:Ajustes}} › {{ui:DetailCraft}} › {{ui:Menús, teclas y ratón}}: pestañas Modelado, Detallado, Editar, Planos, Fabricación y Vista, y el botón central desplaza la vista. Si viene de AutoCAD y le gusta escribir comandos, {{ui:Clásico de delineación}} añade una línea de comandos (BEAM, COLUMN, ENDPLATE, ZOOM …). Véase [Menús, teclas y ratón](topic:menus-keys-and-mouse).
:::

## Mapa rápido

| Lo que ya conoce | En DetailCraft |
|---|---|
| Crear rejillas con coordenadas en un cuadro de rejilla | {{ui:Rejillas}} en el panel izquierdo: etiquetas y separaciones entre líneas, no coordenadas absolutas. Las líneas numeradas van en un sentido, las líneas con letras en el otro. Al lado, rejillas giradas, oblicuas y radiales, escritas o sacadas de las líneas de un dibujo ([Configurar rejillas y niveles](topic:grids-and-levels)) |
| Niveles como coordenadas Z de la rejilla | Una lista aparte, {{ui:Niveles}}, con nombre y cota por fila, que se aplica con {{ui:Aplicar niveles}} |
| Elegir puntos en cualquier lugar con ajustes a objetos | Las herramientas de colocación toman cruces de rejilla, extremos, puntos medios, cruces, esquinas, puntos a escuadra con una barra y distancias a lo largo de ella, y las líneas de un [dibujo de fondo](topic:backgrounds); escriba `@1500,0` o `@2000<45` desde el último punto ([Dibujar fuera de la rejilla](topic:work-planes)) |
| Dibujos de referencia debajo del modelo | {{ui:Dibujo como fondo…}}: DXF, DWG y PDF, con capas, escala, comparación de revisiones y líneas convertidas en rejillas de cualquier tipo y piezas ([Poner un dibujo debajo del modelo](topic:backgrounds)) |
| Modelos de referencia de otras disciplinas y un gestor de interferencias | {{ui:Modelo 3D de otra disciplina…}}: IFC, STEP, OBJ y STL, con comparación de revisiones ([Modelos de referencia](topic:reference-models)); la pestaña {{ui:Interferencias}} revisa por reglas y guarda el estado de cada interferencia ([Interferencias](topic:clash-check#revisar-por-reglas-con-otras-disciplinas)) |
| Nubes de puntos de escaneos láser y revisión de lo construido | {{ui:Nube de puntos de un escaneo láser…}}: LAS, LAZ, PLY, E57 y texto; planos, líneas de rejilla y tubos sacados del escaneo, interferencias contra él y cuánto se aparta el acero construido del modelo ([Escaneos láser](topic:point-clouds)) |
| Historial del modelo, comparación de dos versiones y unión de dos copias | La pestaña {{ui:Comparar}}: versiones guardadas con nombre en el archivo, qué cambió y qué volver a emitir, recuperar todo o algunas piezas, y unir la copia en que trabajó un colega ([Guardar versiones, comparar y unir](topic:versions-and-compare)) |
| Los comandos de pilar, viga y placa | {{ui:Pilar}} ({{key:C}}), {{ui:Viga}} ({{key:B}}), {{ui:Diagonal}} ({{key:R}}), {{ui:Placa}} ({{key:P}}), {{ui:Zapata}} ({{key:F}}) |
| Cuadro de propiedades de una pieza (doble clic en la pieza) | Un clic: el panel {{ui:Propiedades}} de la derecha está siempre activo; no hay cuadro de diálogo ni botón Modificar o Aplicar |
| Posición en el plano, giro y ajustes de profundidad | {{ui:Posición}} (cara superior del acero, centrado o inferior en la línea) y {{ui:Giro (°)}}. No hay desplazamientos horizontales aparte |
| El catálogo de perfiles | Una lista fija de 3,137 perfiles publicados (AISC W, S, M, HP, C, MC, L, WT, MT, ST, HSS, Pipe; AISI C, Z; europeos IPE, HEA, HEB, UPN; británicos UB, UC, PFC, EA, UEA, SHS, RHS, CHS y secciones huecas conformadas en frío), además de placas paramétricas y sus propias secciones {{ui:Perfil a medida}} |
| El catálogo de materiales | Ocho calidades en una lista: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275, S355 |
| Aplicar un componente de conexión y su cuadro | Seleccione la viga y elija {{ui:Chapas de testa}}. Los ajustes aparecen en el panel {{ui:Propiedades}}. Hay nueve: chapas de testa, cartelas de cortante, ángulos de alma, chapas de ala, placas de correa, empalmes, cartelas, ingletes y placas de base |
| Componentes que crean una celosía, un pórtico con su cubierta o una escalera de caracol | {{ui:Desde un formulario}} los crea como estructura normal, y su formulario se puede volver a abrir para cambiarlos. Véase [Crear una celosía, un pórtico o una escalera de caracol desde un formulario](topic:forms) |
| Placas cónicas, curvadas y torcidas, y sus plantillas | {{ui:Desde un formulario}} las crea, con costuras, boquillas, una plantilla para trazar a mano y un DXF. El plano dice lo exacta que es la plantilla. Véase [Curvar conos, tubos y placas torcidas](topic:rolled-and-twisted-plates) |
| Componentes de tanques | {{ui:Desde un formulario}} crea un tanque soldado: cuerpo por anillos, fondo (traslapado o a tope), placas anulares, ángulo superior, anillos rigidizadores y [anclajes con sus silletas](topic:tank-anchors), [bocas de hombre, boquillas y manguitos](topic:tanks#manholes-nozzles-and-couplings), con soldaduras, pesos, capacidad, las revisiones con el viento y el sismo que usted da, el refuerzo de las aberturas, un [techo cónico con sus vigas radiales y su columna](topic:tanks#the-roof), sus planos y una memoria de cálculo. La resistencia de las vigas radiales y la columna no se revisa, y las escaleras y los demás accesorios todavía no están. Véase [Hacer un tanque](topic:tanks) |
| Conexión automática, o copiar una unión a uniones similares | Seleccione una unión y elija {{ui:Aplicar a similares (n)}} |
| Numerar con series y números de inicio | {{ui:Reglas de marcas…}} en la pestaña {{ui:Lista de materiales}}: prefijo y primer número por tipo de pieza, fase, perfil, material o nombre, cifras, y qué hace iguales a dos piezas, con las marcas viejas y nuevas lado a lado antes de aplicar ([Definir sus propias reglas de marcas](topic:set-mark-rules)). No hay comando que ejecutar tras un cambio: las marcas se actualizan solas |
| Herramientas de corte, ajuste y corte poligonal | Entallas, extremos cortados a plomo o en ángulo, y en toda sección recta [muescas, entallas en ángulo en planta, aberturas, cortes por un contorno y segundos cortes planos](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut). Los recortes de unión son automáticos |
| Cuadros de tornillos y agujeros | Los agujeros y los agujeros alargados se escriben por cara y posición; en una unión, [estándar, holgados o rasgados](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) es uno de sus ajustes. Los tornillos proceden de las uniones, o uno a uno con {{ui:Tornillo individual}} |
| Informes y plantillas | Informes en pestañas en la parte inferior (problemas, materiales, doblado, pesos por fase, soldaduras, lista de corte y más), y descargas en CSV. {{ui:Informes propios…}} hace listas con sus propias columnas, grupos, totales y hoja ([Listas con su propio formato](topic:own-reports)) |
| Creación de planos y lista de planos | {{ui:Plano de taller}} hace una hoja por marca de pieza y {{ui:Planos}} las plantas, alzados y planos de conjunto, todo a la vez a partir del modelo. Puede emitirlos con revisiones, y mover, ocultar o añadir cotas en ellos; nada más de una hoja se edita |
| Exportación de archivos NC | {{ui:Archivos NC}}: un archivo DSTV por marca de pieza, comprimido en ZIP. {{ui:Revisar archivos NC…}} muestra cada uno tal como se lee, dice qué piezas se quedan sin archivo y por qué, y guarda las opciones de cada máquina ([Revisar cada archivo](topic:nc-export#check-each-file-and-choose-what-a-machine-takes)) |
| Archivos SDNF, CIS/2 y STEP | {{ui:Acero para otros programas…}} escribe los tres, de todo el modelo, una fase o la selección; SDNF y CIS/2 también se leen, con una tabla para los nombres de perfiles ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)) |
| Incidencias BCF en un programa de coordinación | {{ui:Incidencias con otras especialidades (BCF)…}}: leer, ir a la vista, contestar y escribir de vuelta, versiones 2.1 y 3.0 ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)) |
| Anidado de chapas en un programa de corte | {{ui:Anidado de chapas}}: formas verdaderas en sus chapas y restos, movidas a mano si quiere, con plano, DXF y lista de corte de cada chapa. Sin código de máquina ([Colocar piezas en chapas para corte](topic:plate-nesting)) |
| Congelar o liberar para fabricación piezas ya numeradas | {{ui:Enviar a producción…}} congela marcas, cantidades, planos, listas y archivos NC de las piezas que elija, y una revisión las vuelve a abrir ([Enviar a producción](topic:send-to-production)) |
| Estado de fabricación, lotes y embarques en un sistema de producción | La pestaña {{ui:Producción}}: etapas por pieza con historial y color, lotes con sus propias listas y archivos CNC, cargas de camión con dibujo y lista de embarque, y una tabla para enviar al taller y leer de vuelta ([Seguir la producción](topic:production), [Cargar camiones](topic:truck-loads)) |
| Exportación IFC | {{ui:IFC}}: IFC 4.3 o IFC4 de todo el modelo, con armaduras |
| Armadura en cualquier pieza de hormigón | Zapatas con parrillas, [pedestales](topic:footings-and-rebar) y barras de arranque, y vigas, pilares, losas y muros rectangulares en la pestaña {{ui:Hormigón}} ([Detallar vigas, pilares, losas y muros de hormigón armado](topic:reinforced-concrete)) |
| Modelo guardado en una carpeta de proyecto, con varios usuarios | Un archivo `.detailcraft` en su ordenador. Varias personas pueden trabajar a la vez en un modelo en una sesión de TeamWork ([Detallar una estructura en equipo con TeamWork](topic:work-live)), o en modelos guardados en el servidor del propio taller, con personas, permisos y versiones ([El servidor del taller](topic:shop-server)) |
| Historial de deshacer | {{key:Mod+Z}} y {{key:Mod+Y}}, hasta 200 pasos, que se conservan hasta que abre o inicia otro modelo |

## Diferencias que desconciertan

### Las marcas cambian solas

No hay que ejecutar ningún paso de numeración. Se recalcula todo tras cada cambio, así que las marcas siempre están al día, pero también pueden renumerarse: añada un pilar y el c3 de ayer puede ser ahora c4. Emitir un plano conserva las marcas que muestra, y {{ui:Fijar todas las marcas}} en la pestaña {{ui:Lista de materiales}} las conserva todas ([Fijar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)). Haga una cosa o la otra antes de que la lista de materiales, los archivos NC o los planos de taller salgan de su oficina.

### El botón central del ratón amplía; no desplaza

En la vista 3D: arrastrar con el botón izquierdo gira, arrastrar con el derecho desplaza, la rueda amplía, y arrastrar con el botón central también amplía. Mantener {{key:Ctrl}} o {{key:Mod}} mientras arrastra con el izquierdo también desplaza; mantener {{key:Shift}} dibuja una ventana de selección. La rueda amplía hacia el centro de la vista, no hacia el puntero. No hay selección de centro de giro: el modelo gira alrededor del centro de la vista. Véase [Moverse por la vista 3D](topic:navigate-3d).

### Los pilares miran en una dirección por defecto

Con giro 0 las alas de un pilar miran en la dirección de la rejilla numerada. Las vigas que van entre líneas con letras acometen en el alma: las chapas de testa y las cartelas de cortante también van ahí, pero gire esos pilares 90° donde las quiera en un ala.

### Un plano de trabajo cada vez

La vista {{ui:Alzado}} toma cualquier línea de rejilla recta y cualquier plano guardado con nombre, y el [juego de planos](topic:drawings) lleva un alzado de cada línea de rejilla. Los [planos de trabajo](topic:work-planes) se toman de un nivel, una línea de rejilla, tres puntos o una cara, y el que está en uso tiene su nombre en la barra de vista. Un plano no sigue al acero del que se tomó.

### Selección, copia y movimiento

Seleccione varias piezas con {{key:Shift}}+clic, con una ventana o un lazo, o con {{key:Mod+A}}, y después cópielas, córtelas, péguelas (en un nudo de rejilla, con un desplazamiento escrito o en el mismo sitio) o duplíquelas, uniones incluidas ([Copiar, pegar y duplicar](topic:copy-paste)). Mueva, gire, refleje o repita la selección, y cambie el perfil, el material, la posición o el giro de muchos elementos a la vez ([Seleccionar por ventana, mover, girar, reflejar y cambiar varios](topic:select-and-change)). Recorte, extienda, divida y una elementos, y selecciónelos por varias propiedades a la vez.

### Las rejillas no arrastran los miembros

Los miembros conservan sus coordenadas al cambiar la separación de la rejilla; nada se mueve con las líneas de rejilla. Cambie la rejilla antes de colocar el acero, o edite después las coordenadas de cada extremo de miembro.

### Las uniones no se diseñan

Las uniones colocan placas, agujeros, tornillos y soldaduras a partir de los números que usted da, con avisos de distancia al borde y de separación (AISC 360-22 o EN 1993-1-8, [Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)). Dos cosas proponen medidas: el {{ui:Piloto automático}} cuenta los tornillos, y una chapa de testa con momento se puede dimensionar con su propia comprobación, que dice qué cambió. Las comprobaciones ayudan, para que las valide un ingeniero: uniones según AISC 360-22 ([Comprobar una unión según AISC 360](topic:connection-checks-aisc)), algunas según EN 1993-1-8 ([Comprobar una unión según EN 1993-1-8](topic:connection-checks)) y los perfiles de acero en I según AISC 360 o EN 1993-1-1 ([Comprobar piezas de acero según una norma de diseño](topic:design-checks)).

### Los agujeros lejanos son tapones en la vista 3D

De cerca, los agujeros y ranuras son aberturas reales cuando la vista se detiene; más lejos aparecen como tapones oscuros, para que un modelo grande siga siendo rápido. Son agujeros reales en los archivos NC, en los planos de taller y en el archivo IFC. {{ui:Agujeros y ranuras como aberturas reales en 3D}}, en los ajustes, los apaga.

### Los pesos son brutos salvo que pida otra cosa

Al principio, el peso del acero no descuenta agujeros ni entallas. Los pesos netos se eligen en los [ajustes de DetailCraft](topic:settings#drawings). Los tornillos se pesan aparte, en la lista de tornillos.

### El modelo está en milímetros

La aplicación muestra milímetros, incluso para perfiles AISC; los planos, la lista de materiales y la lista de corte pueden ir en pies y pulgadas ([Pies y pulgadas](topic:drawings#feet-and-inches)). Puede escribir una longitud en pies y pulgadas, y se convierte a milímetros ([Longitudes en pies y pulgadas](topic:select-and-change#lengths-in-feet-and-inches)). Los nombres de perfil conservan su forma publicada (W12x50, HSS6x6x1/4).

### Los planos se vuelven a hacer, no se editan

Las hojas se hacen a partir del modelo cada vez que las abre. Para cambiar una, cambie el modelo y vuelva a hacerla. Lo que se conserva es lo que ha emitido: las revisiones, el registro y las marcas de esas hojas ([Emitir planos y revisiones](topic:drawings#issue-drawings-and-revisions)).

### Funciona en un navegador

Guardar descarga un archivo. Los atajos de teclado que el navegador reserva para sí no se pueden usar. DetailCraft no sube sus modelos: véase [Dónde van sus archivos](common:your-files).

## Lo que debe seguir haciendo en su software actual

Hoy DetailCraft sirve para pórticos pequeños, para comprobar una idea, para enseñar, o para producir archivos NC, planos de taller y planos de disposición general de trabajos sencillos de vigas y pilares. Mantenga las uniones complejas, los proyectos grandes y todo lo que aparece en [Lo que todavía no está construido](topic:not-built-yet) en el software que usa ahora.
