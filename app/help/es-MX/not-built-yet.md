---
title: Lo que todavía no está desarrollado
summary: Lo que esta versión temprana de DetailCraft todavía no puede hacer, y qué hacer en su lugar hoy.
keywords: límites, limitaciones, faltantes, hoja de ruta, no compatible, próximamente, planeado, solución alterna, pendiente
from: b030bada
---

DetailCraft es una versión temprana. Esta página enumera lo que todavía no hace, para que pueda planear alrededor de ello. Nada aquí es una promesa de fecha.

## Modelado

| Todavía no | En su lugar, hoy |
|---|---|
| Recortar, dividir o unir miembros doblados y armados, placas con contorno propio y miembros rolados solo por su flecha; recortar un extremo que tiene una conexión | Cambie la curva, los dobleces, los tamaños o el contorno en {{ui:Propiedades}}; elimine la conexión, recorte y agréguela de nuevo ([Recortar, dividir y unir miembros](topic:select-and-change#trim-split-and-join-members)) |
| Reflejar en un plano inclinado; matrices a lo largo de una trayectoria o en dos direcciones a la vez; elegir con el puntero la línea de un giro | Reflejar funciona en planta; girar funciona en planta o alrededor de una línea que usted escribe ([Desplazar, girar o aplicar simetría](topic:select-and-change#move-rotate-or-mirror)); una matriz hace copias en línea o girando en planta ([Hacer una matriz de la selección](topic:select-and-change#array-a-selection)): haga la matriz de la primera fila y luego la de toda la fila |
| Planos de trabajo que sigan a un miembro cuando se mueve; una elevación desarrollada a lo largo de un anillo; ejes curvos | Tome de nuevo el plano desde la cara; una elevación de un [plano con nombre](topic:work-planes) por cada tramo de un anillo |
| Elementos de concreto y acero de planta escritos sobre los ejes de [otra rejilla](topic:grids-and-levels#add-a-turned-skewed-or-radial-grid) | Colóquelos por la primera rejilla y luego muévalos o gírelos |
| Perforaciones dibujadas como cortes reales en la vista 3D | Las perforaciones se ven como tapones oscuros; son reales en todas las exportaciones |
| Despatines en ángulos, tubos redondos y C y Z formadas en frío, despatines cortados en ángulo en planta, otros cortes y herrajes | Despatines en secciones I, canales, tes y tubos rectangulares: horizontales o con el corte inclinado en el alma, a escuadra o con radio en la esquina interior ([Agregar agujeros y despatines](topic:holes-and-copes#add-a-cope)) |
| El agujero de una boca de pescado en el tubo en el que asienta, su bisel a través de la pared y su forma en el archivo IFC; un tubo redondo cortado para asentar en un tubo rectangular | El extremo de un tubo redondo se corta para asentar en otro tubo redondo, con su plantilla en el plano de taller ([Extremos cortados a plomo o en ángulo](topic:end-cuts)) |
| Miembros curvos en los archivos SDNF y CIS/2; una hélice leída del archivo IFC de otro programa; pernos de cortante en ellos, ángulos dobles rolados y un miembro rolado que cambia de tamaño a lo largo | {{ui:Curva…}} rola un miembro en arco, en varios tramos o en hélice, con extremos y conexiones que siguen la curva ([Curvar un miembro](topic:place-members#curve-a-member-rolled)) |
| La cantidad de pernos de cortante que necesita una viga compuesta, su resistencia y la losa que va encima; pernos en una viga rolada, en una viga soldada a otra como parte de ella y en la revisión de choques | Escriba la cantidad que da el ingeniero en {{ui:Pernos de cortante}} ([Poner pernos de cortante en una viga](topic:place-members#put-shear-studs-on-a-beam)). Sus tamaños y separaciones se revisan con AISC 360-22; el recubrimiento, los bordes de la losa y el límite de separación de 8 espesores de losa, no |
| Placas dobladas en la revisión de choques contra otro acero; doblar una placa con contorno propio; dobleces a lo largo | Doblar una placa rectangular a lo ancho en {{ui:Propiedades}} ([Doblar una placa](topic:plates-and-profiles#bend-a-plate)) |
| Postes de muchos lados planos, tapas abombadas y esferas; refuerzo alrededor de las aberturas de una envolvente; placas formadas leídas de un archivo IFC | Cilindros, conos, piezas de rectángulo a redondo y placas helicoidales y torcidas, con sus plantillas ([Rolar conos, tubos y placas torcidas](topic:rolled-and-twisted-plates)) |
| La pestaña de montaje y los archivos NC, IFC y KISS en pies y pulgadas; ejes, niveles y perfiles personalizados escritos en pies y pulgadas | Los planos, la lista de materiales, el reporte de peso por fase, la lista de soldaduras, la lista de corte y la lista de placas pueden ir en pies y pulgadas, con pesos en libras ([Planos de disposición general y de ensamble](topic:drawings)); casi todas las demás longitudes se pueden escribir en pies y pulgadas, y se convierten a milímetros ([Seleccionar con ventana, desplazar, girar, simetría y cambiar varios](topic:select-and-change)) |
| Editar o quitar un perfil personalizado que algo en el modelo usa | Dé antes otro perfil a esos miembros, o agregue el corregido con un nombre nuevo ([Editar o quitar un perfil personalizado](topic:plates-and-profiles#edit-or-remove-a-custom-profile)) |

## Escaleras

| Todavía no | En su lugar, hoy |
|---|---|
| Escalones en abanico y el descanso de una escalera de caracol unido al piso | Tramos rectos ([Escaleras](topic:stairs)) y escaleras de caracol ([desde un formulario](topic:forms)). El [generador de escaleras de acero](topic:steel-stair) agrega descansos, pasamanos con balaustres y peldaños de rejilla o de charola doblada, y escaleras en L y en U de varios niveles |
| Barandales de barra plana o secciones abiertas, en escaleras de caracol, en una escalera con una sola zanca central, y tubos que terminen en los postes o rodeen los tensores de un descanso | [Barandales](topic:railings) de tubo en tramos rectos, descansos, bordes de losa y vigas; dibuje los demás como miembros |
| En una escalera con giros, descansos y niveles: ángulos de conexión, asientos, placas embebidas en el concreto, zapatas bajo sus postes y la conexión de un descanso con el acero del edificio | Sus demás [conexiones](topic:steel-stair) se hacen con tamaños iniciales que su ingeniero debe confirmar; estas las coloca usted |
| En la revisión de resistencia de una escalera: las charolas delgadas, el efecto de palanca y el bloque de cortante, el quiebre de una zanca de tubo, los productos comprados como rejilla y vidrio | La revisión dice «sin revisar» con el motivo y enumera las fuerzas para el ingeniero ([Revisar la resistencia de una escalera](topic:stair-strength)) |
| Cortes en el extremo de las zancas contra los pisos en la escalera simple | Sus zancas se cortan a escuadra: córtelas en el software de su taller |

## Conexiones

DetailCraft construye estas conexiones:

- **Cortante:** [placas de extremo](topic:end-plates) con pernos, a ras o extendidas, desde una viga de sección I vertical, a nivel o inclinada, a escuadra o en ángulo, hasta el patín o el alma de una columna de sección I, o con pernos que atraviesan un tubo cuadrado; [placas de cortante](topic:shear-tabs) desde una viga, a escuadra, sesgada o inclinada, hasta una columna o el alma de otra viga, también una sola placa que atraviesa una columna tubular; [ángulos de alma](topic:clip-angles), placas dobladas para una viga hasta a 45° de la escuadra en planta, asientos, o un perfil T en su lugar.
- **Momento:** [placas de patín](topic:flange-plates) con una placa de cortante desde una viga a escuadra y a nivel hasta una columna; [patines de viga soldados a una columna](topic:welded-beam-flanges), en su patín o en su alma, con agujeros de acceso; seis [conexiones precalificadas](topic:prequalified-connections) de AISC 358-22; [placas de momento](topic:moment-plates-over-a-girder) que unen dos vigas sobre una viga principal.
- **Piezas en línea o en esquina:** [empalmes](topic:splices) entre dos perfiles I, dos tubos o dos canales, con pernos, soldados o con placas de extremo; un [inglete](topic:mitres) entre dos perfiles I, solo cortado, con placas de extremo y pernos o soldado con penetración completa.
- **Contravientos:** [una sola placa para los contravientos de un nudo](topic:bracing-gussets); una [placa para un solo contraviento](topic:brace-gussets).
- **Pie de columna y techo:** [placas base](topic:base-plates) con cualquier arreglo de anclas, rigidizadores, agujeros para mortero y una llave de cortante en su hueco; [placas embebidas en concreto](topic:embedded-plates) con pernos de cabeza en el extremo de una viga; [placas de larguero](topic:purlin-cleats).
- **Propias:** un nudo que modela una vez y [guarda como conexión propia](topic:my-connections), con sus números.

| Todavía no | En su lugar, hoy |
|---|---|
| Fuerzas de una placa de unión en una viga con pendiente, o con fuerza pasada a la columna cuando dos contravientos comparten una esquina; la revisión de la placa entre esos dos contravientos, y de la placa base bajo una placa de unión | [Placas de unión de contravientos](topic:bracing-gussets) da las fuerzas en los bordes en los demás casos; estas las calcula el ingeniero |
| Patines de viga soldados a un tubo redondo, placas que atraviesan un tubo, una placa alrededor de un tubo compartida por dos vigas; conexiones precalificadas de AISC 358 aparte de la sección reducida, las placas de extremo extendidas, la de placas de patín atornilladas y la soldada, y cualquiera de ellas en una viga con pendiente o sesgada o en el alma de una columna | Patines soldados a un tubo rectangular o cajón, o a una placa que lo rodea: vea [Patines de viga soldados](topic:welded-beam-flanges#at-a-tube-column) y [Conexiones a momento precalificadas](topic:prequalified-connections). A un tubo redondo llegan las [placas de cortante](topic:shear-tabs) |
| Cartelas en un inglete, en un empalme o a media viga; placas de respaldo en un inglete soldado | Una cartela en una [placa de extremo](topic:end-plates), también en una viga con pendiente o sesgada; un [inglete](topic:mitres) soldado por los dos lados; agregue otras placas a mano como piezas sueltas |
| Placas de extremo con pernos ciegos (que se aprietan por un solo lado) en un tubo, en un tubo redondo, o en un tubo con una viga inclinada o en ángulo | Una [placa de extremo en el alma](topic:end-plates#to-a-tube-column) con pernos que atraviesan un tubo cuadrado o rectangular, o [placas de cortante](topic:shear-tabs) |
| Placas dobladas a más de 45° en planta o en una viga con pendiente; asientos rigidizados hechos de una te o dos ángulos | [Placas de cortante](topic:shear-tabs) para esos ángulos; los ángulos de alma aceptan una viga con pendiente; un asiento con ángulo superior, sin rigidizar o con una placa rigidizadora bajo el asiento, es una opción de los [ángulos de alma](topic:clip-angles) |
| Empalmes soldados de dos tamaños con un escalón más grande que el que la soldadura puede salvar en pendiente, o de peraltes muy distintos; placas de relleno en cuña; tubos o canales de dos tamaños con penetración completa | Un escalón salvado en pendiente con la soldadura y con lainas, para dos perfiles I de tamaño parecido; placas de extremo para los demás ([Empalmes](topic:splices)) |
| La separación máxima de pernos para acero intemperizable sin pintar | Separación mínima y distancias al borde según AISC 360-22 o EN 1993-1-8 ([Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances)) |
| Revisiones de resistencia de placas de extremo con cuatro pernos por fila o sesgadas en planta, de una cartela bajo el patín jalado, y de empalmes según EN | Una ayuda de cálculo para las demás conexiones según AISC 360-22, con medidas propuestas para las placas de extremo que resisten momento ([Revisar una conexión según AISC 360-22](topic:connection-checks-aisc)), y para placas de cortante, placas de extremo a cortante, placas base y placas de unión según EN 1993-1-8 ([Revisar una conexión según EN 1993-1-8](topic:connection-checks)), para que la revise un ingeniero |
| Varillas corrugadas en una placa embebida, y una en una viga inclinada o en ángulo o con dos piezas en ella | [Placas embebidas](topic:embedded-plates) con pernos de cabeza en el extremo de una viga a nivel y a escuadra |
| Revisión de anclas adhesivas, de una columna metida en el concreto que toma el cortante, de una placa base con momento en los dos sentidos a la vez, y de la zapata o el muro que sostiene las anclas | [Anclas coladas, pernos de cabeza, y anclas mecánicas con los datos del fabricante](topic:anchors-in-concrete), según ACI 318 capítulo 17; el ingeniero hace lo demás |
| Ranuras más largas que las de la tabla de AISC, ranuras en las dos piezas de una unión, y tamaños de agujero de EN 1090, en placas de extremo, empalmes, placas de unión y placas de patín | Los agujeros holgados, las ranuras cortas y las ranuras largas de AISC 360-22 son ahí un ajuste: vea [Agujeros y despatines](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) |

## Análisis

| Todavía no | En su lugar, hoy |
|---|---|
| Verificaciones de diseño de miembros de acero más allá de secciones I y tubos: ángulos, canales, tes, perfiles formados en frío, perfiles soldados, piezas esbeltas o de clase 4, torsión; concreto: esbeltez por desplome, torsión, detallado sísmico, muros, y la deflexión y el punzonamiento de losas | La pestaña {{ui:Análisis}} verifica secciones I y tubos de acero según AISC 360 o EN 1993-1-1 ([Verificar miembros de acero según un código de diseño](topic:design-checks)); lo demás queda marcado como "no verificado"; un ingeniero revisa todo |
| Miembros rolados: pandeo de una hélice y de un arco de varios tramos, torsión de un perfil I rolado en hélice; canales, ángulos, tes y secciones soldadas roladas; una curva más cerrada que 10 veces el peralte | El análisis sigue la curva real, y los perfiles I y los tubos se revisan hasta donde llegan las reglas ([Revisar miembros rolados](topic:rolled-member-check)) |
| Análisis de pandeo, vibración | El segundo orden es solo P-Delta (elástico); no hay análisis de pandeo (modal, espectro de respuesta, historia en el tiempo y empuje lateral están en la pestaña Análisis) |
| Verificaciones de diseño que un ingeniero haya revisado | Son una ayuda hasta entonces: verifique dos o tres miembros a mano o en el software de su ingeniero antes de confiar en ellas |
| Cargas de piso y de nieve generadas a partir de áreas; viento en edificios abiertos o flexibles | Coloque las cargas en las piezas a mano, en kN/m o kN. El viento en un edificio cerrado y rígido sí se genera ([Viento, sitio sísmico y combinaciones ASCE 7](topic:wind-seismic-combinations)) |
| Desfases de miembros, uniones excéntricas, contravientos que solo trabajan a tensión, placas y cimentaciones en el marco | Los miembros se analizan sobre sus líneas de trabajo; los contravientos resisten tensión y compresión |

## Varillas

| Todavía no | En su lugar, hoy |
|---|---|
| Columnas redondas, espirales, vigas inclinadas o curvas, losas que no sean rectangulares, muros que no sean rectos | Vigas, columnas, losas y muros rectangulares ([Detallar concreto reforzado](topic:reinforced-concrete)) |
| Varillas colocadas a mano en 3D, o repartidas a lo largo de una trayectoria 3D | Varillas colocadas según una regla sobre un ancho o una zona: número fijo, separación máxima, número a una separación, luz libre mínima; las varillas principales de una viga por luz libre mínima ([Colocar según una regla](topic:reinforced-concrete#set-out-by-a-rule)) |
| Varillas dobladas para formar un traslape | Traslapes escalonados, a intervalos iguales o en las posiciones que escriba (o arrastrados a lo largo de la varilla de una viga), con zonas libres de traslapes ([Dónde van los traslapes](topic:reinforced-concrete#where-the-laps-go)) |
| Varillas de esquina en aberturas, refuerzo de cortante por punzonado, detallado sísmico (ACI 318-19 capítulo 18) | Refuerzos de borde a cada lado de una abertura; revise el resto usted mismo |
| Leer los archivos propios de un programa de diseño estructural | Exporte IFC desde ese programa: sus IfcReinforcingBar entran como varillas ([Varillas de un archivo IFC](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Códigos de forma más allá de recta, un doblez y en U; tipos ACI 315 para varillas rectas y con un gancho | Las tres formas se imprimen como BS 8666 00, 11, 21 o ACI tipo 2; vea [Referencia de varillas](topic:rebar-reference) |
| Varillas métricas distintas de BS 4449 H8–H40 (por ejemplo CSA 10M–35M) | Nombres ASTM de métrica blanda #10–#36, o varillas BS |

## Dibujos y exportaciones

| Todavía no | En su lugar, hoy |
|---|---|
| Hojas verticales de menos de 297 mm de ancho (A4, ANSI B) | A4 y ANSI B en horizontal, en vertical desde A3 y ANSI C, A0, ANSI E o un tamaño propio ([Dibujos de disposición general y de ensamble](topic:drawings)) |
| Soldaduras de ranura del modelo que no sean de bisel | Los planos de ensamble llevan símbolos de filete, CJP y PJP (bisel sencillo o doble). El plano propio de una placa lleva el símbolo de cada una de sus soldaduras, con la flecha en el borde o en la cara donde se hace la soldadura y la pieza a la que se suelda en la cola; el plano de un miembro indica la soldadura como texto, y lleva los símbolos cuando el proyecto los activa ([Símbolos de soldadura en el plano de un miembro](topic:shop-drawings#weld-symbols-on-a-members-drawing)). Cualquier otro símbolo se puede [poner a mano en una hoja](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet) |
| Símbolos de soldadura y cotas automáticas en las secciones, detalles y vistas que usted agrega; un corte que dobla en esquina | Agregue en la vista las cotas que necesite ([Mover u ocultar una cota](topic:drawings#move-or-hide-a-dimension)); las vistas principales y las secciones con letra de un plano de ensamble llevan los símbolos de soldadura; trace una sección por cada tramo del corte |
| Desde dónde se cuentan las posiciones, cadena u ordenadas, y el espacio entre cifras en las tres vistas apiladas; cajetín, tabla de ubicaciones o empalmes de taller de una sola hoja | Esas filas siguen la altura de las cifras y las unidades; lo demás vale para todo el juego ([Reglas por tipo de pieza y de hoja](topic:drawings#rules-by-kind-of-part-and-sheet)) |
| Pasar a mano una pieza a otro espacio o a otra hoja de piezas pequeñas; dos tamaños de espacio en una hoja | {{ui:Agrupar piezas pequeñas…}} llena las hojas por marca, espesor, perfil o tamaño ([Agrupar piezas pequeñas en una hoja](topic:shop-drawings#put-small-parts-together-on-a-sheet)) |
| Dibujo libre en una hoja, más allá de [cotas](topic:drawings#move-or-hide-a-dimension), [secciones, detalles y vistas](topic:drawings#cut-a-section-enlarge-a-detail-or-add-a-view), [marcas, símbolos de soldadura y vistas movidos](topic:drawings#move-or-hide-marks-weld-symbols-and-views) y [notas, símbolos de soldadura y figuras](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet): figuras con más puntos, penetración excesiva (melt-through) y soldaduras combinadas en un mismo lado del símbolo, seleccionar y mover varias cosas a la vez | Cambie el modelo y vuelva a generar el dibujo; marque el PDF en una aplicación de PDF como MarkupCraft |
| El modelo a escala real en espacio modelo con las hojas como presentaciones | Cada hoja es un DWG o DXF de tamaño completo del papel, con objetos de cota ([Dibujos de disposición general y de ensamble](topic:drawings#download)) |
| Archivos IFC comprimidos o escritos como XML, sólidos en DWG o DXF y archivos propios de otros programas como modelo de referencia; un modelo de referencia en una lámina, o sus piezas convertidas en acero | Pida un archivo IFC, STEP, OBJ o STL normal ([Mostrar el modelo 3D de otra disciplina](topic:reference-models)); {{ui:Importar IFC}} convierte en acero un archivo IFC |
| Acero, muros o tubos reconocidos por sí solos en un escaneo láser; escaneos en PTX o en el formato propio de un fabricante de escáneres, las fotografías de un escaneo, más de 10 millones de puntos a la vez; un escaneo en un archivo DXF o DWG | Haga clic en cada cara o tubo para sacar de él un plano o una línea de centro; guarde el escaneo como E57 o LAS; lea solo una caja, con todos sus puntos ([Escaneos láser](topic:point-clouds)) |
| Un dibujo de fondo en una lámina o en un archivo exportado; archivos DWG anteriores a 2000 como fondo; una viga dibujada con dos líneas reconocida como una pieza | Los fondos son para la pantalla; guarde los DWG antiguos como DXF; elija la línea de centro de la viga ([Poner un dibujo debajo del modelo](topic:backgrounds)) |
| Archivos NC de ángulos y tubos redondos con un despatín, de cortes que se juntan, y de un tubo redondo rolado con un extremo cortado para asentar en otro tubo | Estas piezas se quedan sin archivo NC, y {{ui:Revisar archivos NC…}} dice por qué; vea [Enviar archivos NC al taller](topic:nc-export#what-is-not-written) |
| Pernos, soldaduras, despatines, ejes, cargas y piezas curvas leídos de SDNF y CIS/2; sólidos de STEP convertidos en acero; conexión en vivo con un servidor de incidencias (BCF) | Se leen piezas, placas y agujeros, y lo demás se cuenta ([Enviar acero a otros programas y leer el de ellos](topic:exchange-steel)); las incidencias van por archivo ([Intercambiar incidencias con otras especialidades](topic:coordination-issues)) |
| Código de máquina para mesas de corte (código G, ESSI), velocidades de corte, cortes comunes a dos placas, puentes, corte en bisel; placas volteadas en la lámina | {{ui:Anidado de placas}} acomoda las placas en sus láminas por su forma verdadera y escribe un DXF de cada lámina para el programa de su mesa ([Acomodar placas en láminas para corte](topic:plate-nesting)) |
| Horas de trabajo, costos, compras, y existencias más allá de las láminas de una computadora; conexión en vivo con un sistema de producción; leer etiquetas con la cámara; códigos de barras; peso por eje, amarres y permisos de carretera de un camión | {{ui:Producción}} guarda las etapas, los lotes y las cargas, lee la tabla del taller e imprime etiquetas con código QR ([Seguir la producción](topic:production), [Cargar camiones](topic:truck-loads)) |
| Lugares de piezas soldadas marcados en tubos redondos y secciones formadas en frío en los archivos NC | Se escriben la marca de pieza (SI) y las placas soldadas a un perfil I (KO), y toda pieza soldada en toda cara plana cuando usted [lo elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes) |
| Perforaciones para pernos, pernos, pernos de cortante, soldaduras y cimentaciones en la exportación USD | Están en las salidas IFC, NC y lista de materiales; vea [Exportar el modelo de acero a USD](topic:usd) |
| Traer conexiones, cimentaciones, perforaciones rectangulares, placas dobladas y perforaciones en una sola pared lateral de un tubo redondo desde un archivo IFC | {{ui:Importar IFC}} trae vigas, columnas, miembros, placas, ejes, niveles, perforaciones redondas y alargadas, recortes, pernos y varillas de refuerzo, y su informe enumera lo que dejó fuera |
| Pesos de pernos métricos, anclas y grados que no sean A325 y A490; tuercas y rondanas en pernos colocados sueltos | La lista de pernos los cuenta y dice cuántos no tienen peso ([Marcas y lista de materiales](topic:marks-and-bom)) |
| Pernos de cortante de un archivo IFC de otro programa como pernos de su viga | Entran como pernos sueltos, cada uno en su lugar. Los de un archivo IFC escrito por DetailCraft vuelven a su viga |
| Diseños personalizados de informes | Los archivos CSV y un libro de Excel con todas las listas, que se abren en cualquier hoja de cálculo ([Abrir, guardar y exportar archivos](topic:files#exports)) |

## Paneles

| Todavía no | En su lugar, hoy |
|---|---|
| Mover los informes de la parte inferior ({{ui:Problemas}}, {{ui:Lista de materiales}}, {{ui:Tabla de doblado}}) | Solo los paneles {{ui:Modelo}} y {{ui:Propiedades}} se pueden mover. Vea [Organizar los paneles](common:arrange-panels) |

## Trabajo en equipo y guardado

| Todavía no | En su lugar, hoy |
|---|---|
| Guardado en la nube y sincronización entre computadoras | Guarde archivos `.detailcraft` y compártalos como cualquier archivo, o tenga los modelos en una computadora de su propia red, donde todos trabajan en ellos ([El servidor del taller](topic:shop-server)). El guardado en la nube todavía no está disponible |
| Cursores de otras personas y etiquetas de "está editando" en una sesión de TeamWork en vivo; ejes, niveles y fases fusionados elemento por elemento | Las ediciones siguen fusionándose (ejes, niveles y fases se reemplazan completos, gana el cambio más reciente); vea [Detallar una estructura juntos, en vivo](topic:work-live) |
| Comparar dos versiones de un plano línea por línea, o el concreto varilla por varilla; mezclar lo que dos personas cambiaron en una pieza; quién hizo cada cambio, salvo en el servidor del taller | La pestaña {{ui:Comparar}} dice qué cambió en el acero y a qué planos afecta; al unir, cada pieza se toma entera de una copia ([Guardar versiones, comparar y unir](topic:versions-and-compare)) |

## Plataformas

- DetailCraft está hecho para la pantalla de una computadora de escritorio, portátil o tableta. También funciona en un teléfono: el modelo conserva la pantalla y los paneles, e informes se abren como hojas desde una barra en la parte inferior, pero hay poco espacio para los paneles.
- El uso sin conexión requiere primero guardar DetailCraft para usar sin conexión, con {{ui:Guardar para usar sin conexión}} en la barra de la aplicación; cuando diga {{ui:Lista sin conexión}}, todo lo de esta versión funciona sin conexión. Vea [Trabajar sin conexión](common:offline).

Si alguno de estos faltantes bloquea su trabajo, háganoslo saber en la [página de soporte](https://getcadcraft.com/support); nos ayuda a decidir qué desarrollar después.
