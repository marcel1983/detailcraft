---
title: Lo que todavía no está disponible
summary: Lo que esta versión temprana de DetailCraft aún no puede hacer y qué hacer hoy en su lugar.
keywords: límites, limitaciones, falta, hoja de ruta, no compatible, próximamente, previsto, alternativa, pendiente
from: b030bada
---

DetailCraft es una versión temprana. Esta página indica lo que todavía no hace, para que pueda planificar. Nada de lo que aquí se indica es una promesa de fecha.

## Modelado

| Aún no | Alternativa, hoy |
|---|---|
| Recortar, dividir o unir elementos plegados y armados, chapas con contorno propio y elementos curvados solo por su flecha; recortar un extremo que tiene una unión | Cambie la curva, los plegados, los tamaños o el contorno en {{ui:Propiedades}}; elimine la unión, recorte y añádala de nuevo ([Recortar, dividir y unir elementos](topic:select-and-change#trim-split-and-join-members)) |
| Reflejar en un plano inclinado; matrices a lo largo de una trayectoria o en dos direcciones a la vez; elegir con el puntero la línea de un giro | Reflejar funciona en planta; girar funciona en planta o alrededor de una línea que usted escribe ([Mover, girar o reflejar](topic:select-and-change#move-rotate-or-mirror)); una matriz hace copias en línea o girando en planta ([Crear una matriz de la selección](topic:select-and-change#array-a-selection)): haga la matriz de la primera fila y luego la de toda la fila |
| Planos de trabajo que sigan a una barra cuando se mueve; un alzado desarrollado a lo largo de un anillo; líneas de rejilla curvas | Tome de nuevo el plano desde la cara; un alzado de un [plano con nombre](topic:work-planes) por cada vano de un anillo |
| Elementos de hormigón y acero de planta escritos sobre las líneas de [otra rejilla](topic:grids-and-levels#add-a-turned-skewed-or-radial-grid) | Colóquelos por la primera rejilla y luego muévalos o gírelos |
| Agujeros dibujados como cortes reales en la vista 3D | Los agujeros se ven como tapones oscuros; son reales en todas las exportaciones |
| Cortes en angulares, tubos redondos y C y Z conformadas en frío, cortes en ángulo en planta, otros cortes y herrajes | Cortes en perfiles en I, en U, en T y tubos rectangulares: horizontales o inclinados en el alma, a escuadra o con radio en la esquina interior ([Añadir taladros y cortes](topic:holes-and-copes#add-a-cope)) |
| El agujero de una boca de pez en el tubo en el que asienta, su bisel a través de la pared y su forma en el archivo IFC; un tubo redondo cortado para asentar en un tubo rectangular | El extremo de un tubo redondo se corta para asentar en otro tubo redondo, con su plantilla en el plano de taller ([Extremos cortados a plomo o en ángulo](topic:end-cuts)) |
| Elementos curvos en los archivos SDNF y CIS/2; una hélice leída del archivo IFC de otro programa; conectores de perno en ellos, angulares dobles curvados y un elemento curvado que cambia de tamaño a lo largo | {{ui:Curva…}} curva un elemento en arco, en varios tramos o en hélice, con extremos y uniones que siguen la curva ([Curvar un elemento](topic:place-members#curve-a-member-rolled)) |
| El número de conectores de perno que necesita una viga mixta, su resistencia y la losa que va encima; conectores en una viga curvada, en una viga soldada a otra como parte de ella y en la comprobación de colisiones | Escriba el número que da el ingeniero en {{ui:Conectores de perno}} ([Poner conectores de perno en una viga](topic:place-members#put-shear-studs-on-a-beam)). Sus tamaños y separaciones se comprueban con AISC 360-22; el recubrimiento, los bordes de la losa y el límite de separación de 8 espesores de losa, no |
| Chapas plegadas en la comprobación de colisiones contra otro acero; plegar una chapa con contorno propio; plegados a lo largo | Plegar una chapa rectangular a lo ancho en {{ui:Propiedades}} ([Plegar una chapa](topic:plates-and-profiles#bend-a-plate)) |
| Postes de muchos lados planos, fondos abombados y esferas; refuerzo alrededor de las aberturas de una envolvente; placas formadas leídas de un archivo IFC | Cilindros, conos, piezas de rectángulo a redondo y placas helicoidales y torcidas, con sus plantillas ([Curvar conos, tubos y placas torcidas](topic:rolled-and-twisted-plates)) |
| La pestaña de montaje y los archivos NC, IFC y KISS en pies y pulgadas; ejes, niveles y perfiles personalizados escritos en pies y pulgadas | Los planos, la lista de materiales, el informe de peso por fase, la lista de soldaduras, la lista de corte y la lista de chapas pueden ir en pies y pulgadas, con pesos en libras ([Planos de disposición general y de conjunto](topic:drawings)); casi todas las demás longitudes se pueden escribir en pies y pulgadas, y se convierten a milímetros ([Seleccionar con ventana, mover, girar, reflejar y cambiar varios](topic:select-and-change)) |
| Editar o quitar un perfil a medida que algo del modelo usa | Dé antes otro perfil a esas barras, o añada el corregido con un nombre nuevo ([Editar o quitar un perfil a medida](topic:plates-and-profiles#edit-or-remove-a-custom-profile)) |

## Escaleras

| Aún no | Alternativa, hoy |
|---|---|
| Peldaños compensados y la meseta de una escalera de caracol unida al forjado | Tramos rectos ([Escaleras](topic:stairs)) y escaleras de caracol ([desde un formulario](topic:forms)). El [generador de escaleras de acero](topic:steel-stair) añade descansillos, pasamanos con barrotes y peldaños de rejilla o de bandeja plegada, y escaleras en L y en U de varios niveles |
| Barandillas de barra plana o secciones abiertas, en escaleras de caracol, en una escalera con una sola zanca central, y tubos que terminen en los postes o rodeen los tensores de un descansillo | [Barandillas](topic:railings) de tubo en tramos rectos, descansillos, bordes de losa y vigas; dibuje las demás como elementos |
| En una escalera con giros, descansillos y niveles: angulares de unión, asientos, placas embebidas en el hormigón, zapatas bajo sus postes y la unión de un descansillo con el acero del edificio | Sus demás [uniones](topic:steel-stair) se hacen con tamaños iniciales que su ingeniero debe confirmar; estas las coloca usted |
| En la comprobación de resistencia de una escalera: las bandejas delgadas, el efecto palanca y el desgarro en bloque, el quiebro de una zanca de tubo, los productos comprados como rejilla y vidrio | La comprobación dice «sin comprobar» con el motivo y enumera las fuerzas para el ingeniero ([Comprobar la resistencia de una escalera](topic:stair-strength)) |
| Cortes de extremo de zancas contra los forjados en la escalera simple | Sus zancas se cortan a escuadra: córtelas en el software de su taller |

## Conexiones

DetailCraft construye estas uniones:

- **Cortante:** [chapas de testa](topic:end-plates) atornilladas, enrasadas o prolongadas, desde una viga de perfil en I en posición normal, a nivel o con pendiente, a escuadra o en ángulo, hasta el ala o el alma de un pilar de perfil en I, o con tornillos que atraviesan un tubo cuadrado; [cartelas de cortante](topic:shear-tabs) desde una viga, a escuadra, sesgada o con pendiente, hasta un pilar o el alma de otra viga, también una sola chapa que atraviesa un pilar tubular; [ángulos de alma](topic:clip-angles), chapas plegadas para una viga hasta a 45° de la escuadra en planta, asientos, o un perfil T en su lugar.
- **Momento:** [chapas de ala](topic:flange-plates) con una cartela de cortante desde una viga a escuadra y a nivel hasta un pilar; [alas de viga soldadas a un pilar](topic:welded-beam-flanges), en su ala o en su alma, con agujeros de acceso; seis [uniones precalificadas](topic:prequalified-connections) de AISC 358-22; [placas de momento](topic:moment-plates-over-a-girder) que unen dos vigas sobre una jácena.
- **Piezas en línea o en esquina:** [empalmes](topic:splices) entre dos perfiles en I, dos tubos o dos perfiles en U, atornillados, soldados o con chapas de testa; un [inglete](topic:mitres) entre dos perfiles en I, solo cortado, con chapas de testa atornilladas o soldado con penetración completa.
- **Diagonales:** [una sola cartela para las diagonales de un nudo](topic:bracing-gussets); una [cartela para una sola diagonal](topic:brace-gussets).
- **Pie de pilar y cubierta:** [placas de base](topic:base-plates) con cualquier disposición de barras de anclaje, rigidizadores, agujeros para mortero y una llave de cortante en su hueco; [placas embebidas en hormigón](topic:embedded-plates) con pernos conectadores en el extremo de una viga; [placas de correa](topic:purlin-cleats).
- **Propias:** un nudo que modela una vez y [guarda como unión propia](topic:my-connections), con sus números.

| Aún no | Alternativa, hoy |
|---|---|
| Fuerzas de una cartela en una viga con pendiente, o con fuerza pasada al pilar cuando dos diagonales comparten una esquina; la comprobación de la cartela entre esas dos diagonales, y de la placa base bajo una cartela | [Cartelas de arriostramiento](topic:bracing-gussets) da las fuerzas en los bordes en los demás casos; estas las calcula el ingeniero |
| Alas de viga soldadas a un tubo redondo, placas que atraviesan un tubo, una placa alrededor de un tubo compartida por dos vigas; uniones precalificadas de AISC 358 aparte de la sección reducida, las chapas de testa extendidas, la de chapas de ala atornilladas y la soldada, y cualquiera de ellas en una viga con pendiente o sesgada o en el alma de un pilar | Alas soldadas a un tubo rectangular o cajón, o a una placa que lo rodea: consulte [Alas de viga soldadas](topic:welded-beam-flanges#at-a-tube-column) y [Uniones a momento precalificadas](topic:prequalified-connections). A un tubo redondo llegan las [cartelas de cortante](topic:shear-tabs) |
| Cartelas en un inglete, en un empalme o a media viga; chapas de respaldo en un inglete soldado | Una cartela en una [chapa de testa](topic:end-plates), también en una viga con pendiente o sesgada; un [inglete](topic:mitres) soldado por los dos lados; añada otras placas a mano como piezas sueltas |
| Chapas de testa con tornillos ciegos (que se aprietan por un solo lado) en un tubo, en un tubo redondo, o en un tubo con una viga con pendiente o en ángulo | Una [chapa de testa en el alma](topic:end-plates#to-a-tube-column) con tornillos que atraviesan un tubo cuadrado o rectangular, o [cartelas de cortante](topic:shear-tabs) |
| Chapas plegadas a más de 45° en planta o en una viga con pendiente; asientos rigidizados hechos de una T o dos angulares | [Cartelas de cortante](topic:shear-tabs) para esos ángulos; los ángulos de alma aceptan una viga con pendiente; un asiento con angular superior, sin rigidizar o con una chapa rigidizadora bajo el asiento, es una opción de los [ángulos de alma](topic:clip-angles) |
| Empalmes soldados de dos tamaños con un escalón mayor que el que la soldadura puede salvar en pendiente, o de cantos muy distintos; forros en cuña; tubos o perfiles en U de dos tamaños con penetración completa | Un escalón salvado en pendiente con la soldadura y con forros, para dos perfiles en I de tamaño parecido; chapas de testa para los demás ([Empalmes](topic:splices)) |
| La separación máxima de tornillos para acero autopatinable sin pintar | Separación mínima y distancias al borde según AISC 360-22 o EN 1993-1-8 ([Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)) |
| Comprobaciones de resistencia de chapas de testa con cuatro tornillos por fila o sesgadas en planta, de una cartela bajo el ala traccionada, y de empalmes según EN | Una ayuda de cálculo para las demás uniones según AISC 360-22, con medidas propuestas para las chapas de testa que resisten momento ([Comprobar una unión según AISC 360-22](topic:connection-checks-aisc)), y para cartelas de cortante, chapas de testa a cortante, placas de base y cartelas según EN 1993-1-8 ([Comprobar una unión según EN 1993-1-8](topic:connection-checks)), para que la revise un ingeniero |
| Barras corrugadas en una placa embebida, y una en una viga inclinada o en ángulo o con dos piezas en ella | [Placas embebidas](topic:embedded-plates) con pernos conectadores en el extremo de una viga a nivel y a escuadra |
| Comprobación de anclajes adhesivos, de un pilar metido en el hormigón que toma el cortante, de una placa base con momento en los dos sentidos a la vez, y de la zapata o el muro que sostiene los anclajes | [Barras y pernos hormigonados, y anclajes mecánicos con los datos del fabricante](topic:anchors-in-concrete), según ACI 318 capítulo 17; el ingeniero hace lo demás |
| Rasgados más largos que los de la tabla de AISC, rasgados en las dos piezas de una unión, y tamaños de taladro de EN 1090, en chapas de testa, empalmes, cartelas y chapas de ala | Los taladros holgados, los rasgados cortos y los rasgados largos de AISC 360-22 son ahí un ajuste: consulte [Taladros y cortes](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) |

## Análisis

| Aún no | Alternativa, hoy |
|---|---|
| Comprobaciones de diseño de elementos de acero más allá de los perfiles en I y los tubos: cantoneras, perfiles en U y en T, perfiles conformados en frío, formas soldadas, piezas esbeltas o de clase 4, torsión; hormigón: esbeltez frente a desplazamiento lateral, torsión, detallado sísmico, muros, y la flecha y el punzonamiento de losas | La pestaña {{ui:Análisis}} comprueba perfiles en I y tubos de acero según AISC 360 o EN 1993-1-1 ([Comprobar piezas de acero según una norma de diseño](topic:design-checks)); el resto lo deja marcado como «no comprobado»; un ingeniero revisa todo |
| Elementos curvados: pandeo de una hélice y de un arco de varios tramos, torsión de un perfil I curvado en hélice; perfiles en U, angulares, tes y secciones soldadas curvadas; una curva más cerrada que 10 veces el canto | El análisis sigue la curva real, y los perfiles I y los tubos se comprueban hasta donde llegan las reglas ([Comprobar elementos curvados](topic:rolled-member-check)) |
| Análisis de pandeo y de vibración | El análisis de segundo orden es solo P-Delta (elástico); no hay análisis de pandeo (modal, espectro de respuesta, historia en el tiempo y pushover están en la pestaña Análisis) |
| Comprobaciones de diseño revisadas por un ingeniero | Hasta entonces son solo una ayuda: compruebe dos o tres piezas a mano o en el software de su ingeniero antes de fiarse de ellas |
| Cargas de forjado y de nieve generadas a partir de áreas; viento en edificios abiertos o flexibles | Aplique las cargas a las piezas a mano, en kN/m o kN. El viento en un edificio cerrado y rígido sí se genera ([Viento, emplazamiento sísmico y combinaciones ASCE 7](topic:wind-seismic-combinations)) |
| Desplazamientos de piezas, uniones excéntricas, diagonales solo a tracción, placas y cimentaciones en el pórtico | Las piezas se analizan sobre sus líneas de trabajo; las diagonales resisten tracción y compresión |

## Armadura

| Aún no | Alternativa, hoy |
|---|---|
| Pilares redondos, espirales, vigas inclinadas o curvas, losas que no sean rectangulares, muros que no sean rectos | Vigas, pilares, losas y muros rectangulares ([Detallar hormigón armado](topic:reinforced-concrete)) |
| Barras colocadas a mano en 3D, o repartidas a lo largo de una trayectoria 3D | Barras colocadas según una regla sobre un ancho o una zona: número fijo, separación máxima, número a una separación, luz libre mínima; las barras principales de una viga por luz libre mínima ([Colocar según una regla](topic:reinforced-concrete#set-out-by-a-rule)) |
| Barras acodadas para formar un solape | Solapes escalonados, a intervalos iguales o en las posiciones que escriba (o arrastrados a lo largo de la barra de una viga), con zonas libres de solapes ([Dónde van los solapes](topic:reinforced-concrete#where-the-laps-go)) |
| Barras de esquina en huecos, armadura de punzonamiento, armado sísmico (ACI 318-19 capítulo 18) | Refuerzos (trimmers) a cada lado de un hueco; compruebe el resto usted mismo |
| Leer los archivos propios de un programa de cálculo estructural | Exporte IFC desde él: sus IfcReinforcingBar entran como barras ([Barras de un archivo IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Códigos de forma distintos de recta, un doblez y en U; tipos de ACI 315 para barras rectas y con un gancho | Las tres formas se imprimen como BS 8666 00, 11, 21 o ACI tipo 2; consulte [Referencia de armaduras](topic:rebar-reference) |
| Barras métricas distintas de BS 4449 H8–H40 (p. ej., CSA 10M–35M) | Nombres métricos blandos ASTM #10–#36, o barras BS |

## Planos y exportaciones

| Aún no | Alternativa, hoy |
|---|---|
| Hojas verticales de menos de 297 mm de ancho (A4, ANSI B) | A4 y ANSI B apaisadas, verticales desde A3 y ANSI C, A0, ANSI E o un tamaño propio ([Planos de conjunto y de disposición general](topic:drawings)) |
| Soldaduras a tope del modelo que no sean de bisel | Los planos de conjunto llevan símbolos de soldadura en ángulo, CJP y PJP (bisel simple o doble). El plano propio de una chapa lleva el símbolo de cada una de sus soldaduras, con la flecha en el borde o en la cara donde se hace la soldadura y la pieza a la que se suelda en la cola; el plano de un elemento indica la soldadura en texto, y lleva los símbolos cuando el proyecto los activa ([Símbolos de soldadura en el plano de un elemento](topic:shop-drawings#weld-symbols-on-a-members-drawing)). Cualquier otro símbolo se puede [poner a mano en una hoja](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet) |
| Símbolos de soldadura y cotas automáticas en las secciones, detalles y vistas que usted añade; un corte que dobla en esquina | Añada en la vista las cotas que necesite ([Mover u ocultar una cota](topic:drawings#move-or-hide-a-dimension)); las vistas principales y las secciones con letra de un plano de conjunto llevan los símbolos de soldadura; trace una sección por cada tramo del corte |
| Desde dónde se cuentan las posiciones, cadena u ordenadas, y el espacio entre cifras en las tres vistas apiladas; cajetín, tabla de ubicaciones o empalmes de taller de una sola hoja | Esas filas siguen la altura de las cifras y las unidades; lo demás vale para todo el juego ([Reglas por tipo de pieza y de hoja](topic:drawings#rules-by-kind-of-part-and-sheet)) |
| Pasar a mano una pieza a otro espacio o a otra hoja de piezas pequeñas; dos tamaños de espacio en una hoja | {{ui:Agrupar piezas pequeñas…}} llena las hojas por marca, espesor, perfil o tamaño ([Agrupar piezas pequeñas en una hoja](topic:shop-drawings#put-small-parts-together-on-a-sheet)) |
| Dibujo libre en una hoja, más allá de [cotas](topic:drawings#move-or-hide-a-dimension), [secciones, detalles y vistas](topic:drawings#cut-a-section-enlarge-a-detail-or-add-a-view), [marcas, símbolos de soldadura y vistas movidos](topic:drawings#move-or-hide-marks-weld-symbols-and-views) y [notas, símbolos de soldadura y figuras](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet): figuras con más puntos, penetración excesiva (melt-through) y soldaduras combinadas en un mismo lado del símbolo, seleccionar y mover varias cosas a la vez | Cambie el modelo y vuelva a generar el plano; anote el PDF con una aplicación de PDF como MarkupCraft |
| El modelo a escala real en el espacio modelo con las hojas como presentaciones | Cada hoja es un DWG o DXF a tamaño real del papel, con objetos de cota ([Planos de conjunto y de disposición general](topic:drawings#download)) |
| Archivos IFC comprimidos o escritos como XML, sólidos en DWG o DXF y archivos propios de otros programas como modelo de referencia; un modelo de referencia en una lámina, o sus piezas convertidas en acero | Pida un archivo IFC, STEP, OBJ o STL normal ([Mostrar el modelo 3D de otra disciplina](topic:reference-models)); {{ui:Importar IFC}} convierte en acero un archivo IFC |
| Acero, muros o tubos reconocidos por sí solos en un escaneo láser; escaneos en PTX o en el formato propio de un fabricante de escáneres, las fotografías de un escaneo, más de 10 millones de puntos a la vez; un escaneo en un archivo DXF o DWG | Haga clic en cada cara o tubo para sacar de él un plano o una línea de centro; guarde el escaneo como E57 o LAS; lea solo una caja, con todos sus puntos ([Escaneos láser](topic:point-clouds)) |
| Un dibujo de fondo en una lámina o en un archivo exportado; archivos DWG anteriores a 2000 como fondo; una viga dibujada con dos líneas reconocida como una pieza | Los fondos son para la pantalla; guarde los DWG antiguos como DXF; elija la línea de centro de la viga ([Poner un dibujo debajo del modelo](topic:backgrounds)) |
| Archivos NC de cantoneras y tubos redondos con un rebaje, de cortes que se juntan, y de un tubo redondo curvado con un extremo cortado para asentar en otro tubo | Estas piezas se quedan sin archivo NC, y {{ui:Revisar archivos NC…}} dice por qué; consulte [Enviar archivos NC al taller](topic:nc-export#what-is-not-written) |
| Tornillos, soldaduras, rebajes, ejes, cargas y piezas curvas leídos de SDNF y CIS/2; sólidos de STEP convertidos en acero; conexión en vivo con un servidor de incidencias (BCF) | Se leen piezas, chapas y taladros, y lo demás se cuenta ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)); las incidencias van por archivo ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)) |
| Código de máquina para mesas de corte (código G, ESSI), velocidades de corte, cortes comunes a dos piezas, puentes, corte en bisel; piezas volteadas en la chapa | {{ui:Anidado de chapas}} coloca las piezas en sus chapas por su forma verdadera y escribe un DXF de cada chapa para el programa de su mesa ([Colocar piezas en chapas para corte](topic:plate-nesting)) |
| Horas de trabajo, costes, compras, y existencias más allá de las chapas de un ordenador; conexión en vivo con un sistema de producción; leer etiquetas con la cámara; códigos de barras; peso por eje, ataduras y permisos de carretera de un camión | {{ui:Producción}} guarda las etapas, los lotes y las cargas, lee la tabla del taller e imprime etiquetas con código QR ([Seguir la producción](topic:production), [Cargar camiones](topic:truck-loads)) |
| Sitios de piezas soldadas marcados en tubos redondos y perfiles conformados en frío en los archivos NC | Se escriben la marca de pieza (SI) y las chapas soldadas a un perfil I (KO), y toda pieza soldada en toda cara plana cuando usted [lo elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes) |
| Agujeros de tornillos, tornillos, conectores de perno, soldaduras y cimentaciones en la exportación USD | Están en las salidas IFC, NC y de lista de materiales; consulte [Exportar el modelo de acero a USD](topic:usd) |
| Traer conexiones, cimentaciones, agujeros rectangulares, chapas plegadas y agujeros en una sola pared lateral de un tubo redondo desde un archivo IFC | {{ui:Importar IFC}} trae vigas, pilares, piezas, placas, rejillas, niveles, agujeros redondos y alargados, recortes, tornillos y barras de armadura, y su informe enumera lo que dejó fuera |
| Pesos de tornillos métricos, barras de anclaje y calidades que no sean A325 y A490; tuercas y arandelas en tornillos colocados sueltos | La lista de tornillos los cuenta y dice cuántos no tienen peso ([Marcas y lista de materiales](topic:marks-and-bom)) |
| Conectores de perno de un archivo IFC de otro programa como conectores de su viga | Entran como tornillos sueltos, cada uno en su sitio. Los de un archivo IFC escrito por DetailCraft vuelven a su viga |
| Diseños de informe personalizados | Los archivos CSV y un libro de Excel con todas las listas, que se abren en cualquier hoja de cálculo ([Abrir, guardar y exportar archivos](topic:files#exports)) |

## Paneles

| Aún no | Alternativa, hoy |
|---|---|
| Mover los informes de la parte inferior ({{ui:Problemas}}, {{ui:Lista de materiales}}, {{ui:Tabla de doblado}}) | Solo se mueven los paneles {{ui:Modelo}} y {{ui:Propiedades}}. Consulte [Organizar los paneles](common:arrange-panels) |

## Trabajo en equipo y guardado

| Aún no | Alternativa, hoy |
|---|---|
| Guardado en la nube y sincronización entre ordenadores | Guarde los archivos `.detailcraft` y compártalos como cualquier otro archivo, o tenga los modelos en un ordenador de su propia red, donde todos trabajan en ellos ([El servidor del taller](topic:shop-server)). El guardado en la nube todavía no está disponible |
| Cursores de otras personas y etiquetas de «está editando» en una sesión de TeamWork; rejillas, niveles y fases combinados elemento a elemento | Las ediciones siguen combinándose (rejillas, niveles y fases se combinan por completo; gana el cambio más reciente); consulte [Detallar una estructura en equipo, en directo](topic:work-live) |
| Comparar dos versiones de un plano línea por línea, o el hormigón barra por barra; mezclar lo que dos personas cambiaron en una pieza; quién hizo cada cambio, salvo en el servidor del taller | La pestaña {{ui:Comparar}} dice qué cambió en el acero y a qué planos afecta; al unir, cada pieza se toma entera de una copia ([Guardar versiones, comparar y unir](topic:versions-and-compare)) |

## Plataformas

- DetailCraft está pensado para pantallas de escritorio, portátil o tableta. También funciona en el móvil: el modelo conserva la pantalla y los paneles, y los informes se abren como hojas desde una barra inferior, pero hay poco espacio para los paneles.
- Para usarlo sin conexión, primero debe guardar DetailCraft para uso sin conexión, con {{ui:Guardar para uso sin conexión}} en la barra de la aplicación; cuando muestre {{ui:Listo sin conexión}}, todo lo de esta versión funciona sin conexión. Consulte [Trabajo sin conexión](common:offline).

Si alguna de estas carencias bloquea su trabajo, háganoslo saber a través de la [página de soporte](https://getcadcraft.com/support); nos ayuda a decidir qué desarrollar después.
