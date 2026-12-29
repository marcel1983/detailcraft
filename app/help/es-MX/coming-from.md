---
title: Viene de otro software de detallado
summary: Cómo se corresponden los hábitos de un paquete de detallado completo con DetailCraft, y las diferencias que sorprenden a los detallistas con experiencia.
keywords: cambio, migración, familiar, flujo de trabajo, comparación, diferencias, numeración, componentes, catálogo, planos, hábitos
from: 9f87efa4
---

Si detalla en Tekla Structures, la mayor parte de DetailCraft le resultará familiar: ejes, niveles, perfiles de un catálogo, piezas y ensambles, conexiones, numeración, archivos NC, IFC. La escala es muy distinta: Tekla Structures es un sistema de producción completo, y DetailCraft es una aplicación de navegador pequeña y temprana que realiza unas cuantas tareas de principio a fin. Esta página le indica dónde sus hábitos se trasladan y dónde no.

:::tip
Si sus manos conocen la cinta de Tekla Structures, elija el estilo de menú {{ui:Cinta de acero}} en {{ui:Configuración}} › {{ui:DetailCraft}} › {{ui:Menús, teclas y ratón}}: pestañas Modelado, Detallado, Editar, Planos, Fabricación y Vista, y el botón central hace encuadre. Si viene de AutoCAD y le gusta escribir comandos, {{ui:Dibujo clásico}} agrega una línea de comandos (BEAM, COLUMN, ENDPLATE, ZOOM …). Vea [Menús, teclas y ratón](topic:menus-keys-and-mouse).
:::

## Mapa rápido

| Está acostumbrado a | En DetailCraft |
|---|---|
| Crear ejes con coordenadas en un cuadro de diálogo de ejes | {{ui:Ejes}} en el panel izquierdo: etiquetas y separaciones entre líneas, no coordenadas absolutas. Las líneas numeradas van en una dirección, las líneas con letras en la otra. Al lado, rejillas giradas, oblicuas y radiales, escritas o sacadas de las líneas de un dibujo ([Configurar ejes y niveles](topic:grids-and-levels)) |
| Niveles como coordenadas Z de los ejes | Una lista aparte de {{ui:Niveles}}, con nombre y elevación por fila, aplicada con {{ui:Aplicar niveles}} |
| Elegir puntos en cualquier lugar con referencias a objetos | Las herramientas de colocación toman cruces de ejes, extremos, puntos medios, cruces, esquinas, puntos a escuadra con un miembro y distancias a lo largo de él, y las líneas de un [dibujo de fondo](topic:backgrounds); escriba `@1500,0` o `@2000<45` desde el último punto ([Dibujar fuera de los ejes](topic:work-planes)) |
| Dibujos de referencia debajo del modelo | {{ui:Dibujo como fondo…}}: DXF, DWG y PDF, con capas, escala, comparación de revisiones y líneas convertidas en rejillas de cualquier tipo y piezas ([Poner un dibujo debajo del modelo](topic:backgrounds)) |
| Modelos de referencia de otras disciplinas y un gestor de interferencias | {{ui:Modelo 3D de otra disciplina…}}: IFC, STEP, OBJ y STL, con comparación de revisiones ([Modelos de referencia](topic:reference-models)); la pestaña {{ui:Interferencias}} revisa por reglas y guarda el estado de cada interferencia ([Interferencias](topic:clash-check#revisar-por-reglas-con-otras-disciplinas)) |
| Nubes de puntos de escaneos láser y revisión de lo construido | {{ui:Nube de puntos de un escaneo láser…}}: LAS, LAZ, PLY, E57 y texto; planos, ejes y tubos sacados del escaneo, interferencias contra él y cuánto se aparta el acero construido del modelo ([Escaneos láser](topic:point-clouds)) |
| Historial del modelo, comparación de dos versiones y unión de dos copias | La pestaña {{ui:Comparar}}: versiones guardadas con nombre en el archivo, qué cambió y qué volver a emitir, recuperar todo o algunas piezas, y unir la copia en que trabajó un colega ([Guardar versiones, comparar y unir](topic:versions-and-compare)) |
| Los comandos de columna, viga y placa | {{ui:Columna}} ({{key:C}}), {{ui:Viga}} ({{key:B}}), {{ui:Contraviento}} ({{key:R}}), {{ui:Placa}} ({{key:P}}), {{ui:Zapata}} ({{key:F}}) |
| Cuadro de diálogo de propiedades de una pieza (doble clic en la pieza) | Un clic: el panel {{ui:Propiedades}} de la derecha siempre está activo; no hay cuadro de diálogo ni botón Modificar o Aplicar |
| Posición en el plano, rotación y ajustes de profundidad | {{ui:Posición}} (parte superior del acero, centrado o inferior en la línea) y {{ui:Rotación (°)}}. No hay desfases horizontales separados |
| El catálogo de perfiles | Una lista fija de 3,137 tamaños publicados (AISC W, S, M, HP, C, MC, L, WT, MT, ST, HSS, Pipe; AISI C, Z; europeos IPE, HEA, HEB, UPN; UK UB, UC, PFC, EA, UEA, SHS, RHS, CHS y secciones huecas conformadas en frío), más placas paramétricas y sus propias secciones {{ui:Perfil personalizado}} |
| Catálogo de materiales | Ocho grados en una lista: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275, S355 |
| Aplicar un componente de conexión y su cuadro de diálogo | Seleccione la viga y elija {{ui:Placas de extremo}}. Los ajustes aparecen en el panel {{ui:Propiedades}}. Hay nueve: placas de extremo, placas de cortante, ángulos de alma, placas de patín, placas de larguero, empalmes, placas de nudo, ingletes y placas base |
| Componentes que hacen una armadura, un marco rígido con su techo o una escalera de caracol | {{ui:Desde un formulario}} los hace como acero común, y su formulario se puede abrir de nuevo para cambiarlos. Vea [Hacer una armadura, un marco rígido o una escalera de caracol desde un formulario](topic:forms) |
| Placas cónicas, roladas y torcidas, y sus plantillas | {{ui:Desde un formulario}} las hace, con costuras, boquillas, una plantilla para trazar a mano y un DXF. El plano dice qué tan exacta es la plantilla. Vea [Rolar conos, tubos y placas torcidas](topic:rolled-and-twisted-plates) |
| Componentes de tanques | {{ui:Desde un formulario}} hace un tanque soldado: cuerpo por anillos, fondo (traslapado o a tope), placas anulares, ángulo superior, anillos rigidizadores y [anclajes con sus silletas](topic:tank-anchors), [registros, boquillas y coples](topic:tanks#manholes-nozzles-and-couplings), con soldaduras, pesos, capacidad, las revisiones con el viento y el sismo que usted da, el refuerzo de las aberturas, un [techo cónico con sus vigas radiales y su columna](topic:tanks#the-roof), sus planos y una memoria de cálculo. La resistencia de las vigas radiales y la columna no se revisa, y las escaleras y los demás accesorios todavía no están. Vea [Hacer un tanque](topic:tanks) |
| Conexión automática, o copiar una unión a uniones similares | Seleccione una conexión y elija {{ui:Aplicar a similares (n)}} |
| Numeración con series y números iniciales | {{ui:Reglas de marcas…}} en la pestaña {{ui:Lista de materiales}}: prefijo y primer número por tipo de pieza, fase, perfil, material o nombre, cifras, y qué hace iguales a dos piezas, con las marcas viejas y nuevas lado a lado antes de aplicar ([Definir sus propias reglas de marcas](topic:set-mark-rules)). No hay comando que ejecutar después de un cambio: las marcas se actualizan solas |
| Herramientas de corte, ajuste y corte por polígono | Despatines, extremos cortados a plomo o en ángulo, y en toda sección recta [muescas, despatines en ángulo en planta, aberturas, cortes por un contorno y segundos cortes planos](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut). Los recortes de conexión son automáticos |
| Cuadros de diálogo de pernos y agujeros | Los agujeros y los agujeros alargados se escriben por cara y posición; en una conexión, [estándar, holgados o ranurados](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) es uno de sus ajustes. Los pernos vienen de las conexiones, o uno por uno con {{ui:Perno individual}} |
| Informes y plantillas | Informes en pestañas en la parte inferior (problemas, materiales, doblado, pesos por fase, soldaduras, lista de corte y más), y descargas CSV. {{ui:Reportes propios…}} hace listas con sus propias columnas, grupos, totales y hoja ([Listas con su propio formato](topic:own-reports)) |
| Creación de planos y lista de planos | {{ui:Plano de taller}} hace una hoja por marca de pieza y {{ui:Planos}} las plantas, elevaciones y planos de ensamble, todo a la vez a partir del modelo. Puede emitirlos con revisiones, y mover, ocultar o agregar cotas en ellos; nada más de una hoja se edita |
| Exportación de archivos NC | {{ui:Archivos NC}}: un archivo DSTV por marca de pieza, comprimido en ZIP. {{ui:Revisar archivos NC…}} muestra cada uno tal como se lee, dice qué piezas se quedan sin archivo y por qué, y guarda las opciones de cada máquina ([Revisar cada archivo](topic:nc-export#check-each-file-and-choose-what-a-machine-takes)) |
| Exportación IFC | {{ui:IFC}}: IFC 4.3 o IFC4 de todo el modelo, con varillas |
| Archivos SDNF, CIS/2 y STEP | {{ui:Acero para otros programas…}} escribe los tres, de todo el modelo, una fase o la selección; SDNF y CIS/2 también se leen, con una tabla para los nombres de perfiles ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)) |
| Incidencias BCF en un programa de coordinación | {{ui:Incidencias con otras especialidades (BCF)…}}: leer, ir a la vista, contestar y escribir de vuelta, versiones 2.1 y 3.0 ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)) |
| Anidado de placas en un programa de corte | {{ui:Anidado de placas}}: formas verdaderas en sus láminas y retazos, movidas a mano si quiere, con dibujo, DXF y lista de corte de cada lámina. Sin código de máquina ([Acomodar placas en láminas para corte](topic:plate-nesting)) |
| Congelar o liberar para fabricación partes ya numeradas | {{ui:Enviar a producción…}} congela marcas, cantidades, planos, listas y archivos NC de las piezas que elija, y una revisión las vuelve a abrir ([Enviar a producción](topic:send-to-production)) |
| Estado de fabricación, lotes y embarques en un sistema de producción | La pestaña {{ui:Producción}}: etapas por pieza con historial y color, lotes con sus propias listas y archivos CNC, cargas de camión con dibujo y lista de embarque, y una tabla para enviar al taller y leer de vuelta ([Seguir la producción](topic:production), [Cargar camiones](topic:truck-loads)) |
| Varillas en cualquier pieza de concreto | Zapatas con parrillas, [pedestales](topic:footings-and-rebar) y varillas de arranque, y vigas, columnas, losas y muros rectangulares en la pestaña {{ui:Concreto}} ([Detallar vigas, columnas, losas y muros de concreto reforzado](topic:reinforced-concrete)) |
| Modelo guardado en una carpeta de proyecto, multiusuario | Un archivo `.detailcraft` en su computadora. Varias personas pueden trabajar a la vez en un modelo en una sesión de TeamWork ([Detallar una estructura en conjunto con TeamWork](topic:work-live)), o en modelos guardados en el servidor del propio taller, con personas, permisos y versiones ([El servidor del taller](topic:shop-server)) |
| Historial de deshacer | {{key:Mod+Z}} y {{key:Mod+Y}}, hasta 200 pasos, que se conservan hasta que abre o inicia otro modelo |

## Diferencias que confunden a la gente

### Las marcas cambian solas

No hay que ejecutar ningún paso de numeración. Las marcas se recalculan después de cada cambio, así que siempre están al día, pero también pueden renumerarse: si agrega una columna, la c3 de ayer puede ser ahora c4. Emitir un plano conserva las marcas que muestra, y {{ui:Fijar todas las marcas}} en la pestaña {{ui:Lista de materiales}} las conserva todas ([Fijar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)). Haga una cosa o la otra antes de que la lista de materiales, los archivos NC o los planos de taller salgan de su oficina.

### El botón central del ratón hace zoom; no hace encuadre

En la vista 3D: arrastrar con el botón izquierdo gira, arrastrar con el derecho hace encuadre, la rueda hace zoom, y arrastrar con el botón central también hace zoom. Mantener {{key:Ctrl}} o {{key:Mod}} mientras arrastra con el botón izquierdo también hace encuadre; mantener {{key:Shift}} dibuja una ventana de selección. La rueda hace zoom hacia el centro de la vista, no hacia el puntero. No hay selección de centro de rotación: el modelo gira alrededor del centro de la vista. Vea [Moverse por la vista 3D](topic:navigate-3d).

### Las columnas miran hacia un lado por defecto

Con rotación 0, los patines de una columna miran a lo largo de la dirección de los ejes numerados. Las vigas que van entre ejes con letra llegan al alma: las placas de extremo y las de cortante también van ahí, pero gire esas columnas 90° donde las quiera en un patín.

### Un plano de trabajo a la vez

La vista {{ui:Elevación}} toma cualquier eje recto y cualquier plano guardado con nombre, y el [juego de planos](topic:drawings) lleva una elevación de cada eje. Los [planos de trabajo](topic:work-planes) se toman de un nivel, un eje, tres puntos o una cara, y el que está en uso tiene su nombre en la barra de vista. Un plano no sigue al acero del que se tomó.

### Selección, copia y desplazamiento

Seleccione varias piezas con {{key:Shift}}+clic, con una ventana o un lazo, o con {{key:Mod+A}}, luego copie, corte, pegue (sobre una intersección de ejes, con un desfase escrito, o en el mismo lugar) y duplique, incluidas las conexiones ([Copiar, pegar y duplicar](topic:copy-paste)). Mueva, gire, refleje o repita la selección, y cambie el perfil, el material, la posición o el giro de muchos miembros a la vez ([Seleccionar por ventana, mover, girar, reflejar y cambiar varios](topic:select-and-change)). Recorte, extienda, divida y una miembros, y selecciónelos por varias propiedades a la vez.

### Los ejes no arrastran las piezas

Los miembros conservan sus coordenadas cuando cambia la separación de los ejes; nada se mueve con las líneas de eje. Cambie la malla antes de colocar el acero, o edite después las coordenadas de extremo de cada miembro.

### Las conexiones no se diseñan

Las conexiones colocan placas, agujeros, pernos y soldaduras a partir de los números que usted da, con advertencias de borde y de separación (AISC 360-22 o EN 1993-1-8, [Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)). Dos cosas proponen medidas: el {{ui:Piloto automático}} cuenta los pernos, y una placa de extremo con momento se puede dimensionar con su propia revisión, que dice qué cambió. Las revisiones ayudan, para que las valide un ingeniero: conexiones según AISC 360-22 ([Revisar una conexión según AISC 360](topic:connection-checks-aisc)), algunas según EN 1993-1-8 ([Revisar una conexión según EN 1993-1-8](topic:connection-checks)) y los perfiles I de acero según AISC 360 o EN 1993-1-1 ([Verificar miembros de acero según un código de diseño](topic:design-checks)).

### Los agujeros lejanos son tapones en la vista 3D

De cerca, los agujeros y ranuras son aberturas reales cuando la vista se detiene; más lejos se ven como tapones oscuros, para que un modelo grande siga siendo rápido. Son agujeros reales en los archivos NC, en los planos de taller y en el archivo IFC. {{ui:Agujeros y ranuras como aberturas reales en 3D}}, en la configuración, los apaga.

### Los pesos son brutos salvo que pida otra cosa

Al inicio, el peso del acero no descuenta agujeros ni recortes. Los pesos netos se eligen en la [configuración de DetailCraft](topic:settings#drawings). Los pernos se pesan aparte, en la lista de pernos.

### El modelo está en milímetros

La aplicación muestra milímetros, incluso para perfiles AISC; los planos, la lista de materiales y la lista de corte pueden ir en pies y pulgadas ([Pies y pulgadas](topic:drawings#feet-and-inches)). Puede escribir una longitud en pies y pulgadas, y se convierte a milímetros ([Longitudes en pies y pulgadas](topic:select-and-change#lengths-in-feet-and-inches)). Los nombres de perfil conservan su forma publicada (W12x50, HSS6x6x1/4).

### Los planos se vuelven a hacer, no se editan

Las hojas se hacen a partir del modelo cada vez que las abre. Para cambiar una, cambie el modelo y vuelva a hacerla. Lo que se conserva es lo que emitió: las revisiones, el registro y las marcas de esas hojas ([Emitir planos y revisiones](topic:drawings#issue-drawings-and-revisions)).

### Funciona en un navegador

Guardar descarga un archivo. Los atajos de teclado que el navegador reserva para sí no se pueden usar. DetailCraft no sube sus modelos: vea [Dónde van sus archivos](common:your-files).

## Lo que debe seguir haciendo en su software actual

Hoy DetailCraft sirve para marcos pequeños, para revisar una idea, para enseñar, o para producir archivos NC, planos de taller y planos de disposición general de trabajos sencillos de vigas y columnas. Siga usando el software que usa ahora para conexiones complejas, proyectos grandes y todo lo que aparezca en [Lo que todavía no está construido](topic:not-built-yet).
