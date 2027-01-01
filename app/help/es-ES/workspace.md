---
title: Recorrido por la pantalla
summary: Cada barra, panel y pestaña de DetailCraft con su nombre en pantalla y para qué sirve cada una.
keywords: pantalla, diseño, barra de herramientas, paneles, propiedades, barra de estado, informes, interfaz, ui, pestañas
from: ee053b5b
---

DetailCraft ocupa la ventana del navegador debajo de la barra de aplicación. De arriba abajo: la barra de herramientas, después tres columnas (el panel {{ui:Modelo}}, la vista y el panel {{ui:Propiedades}}), luego las pestañas de informes y, por último, la barra de estado.

## La barra de aplicación

La barra fina de la parte superior pertenece al sitio de CadCraft, no al modelo. Muestra el nombre y la versión de la aplicación, un enlace a {{ui:Acerca de DetailCraft}}, {{ui:Ayuda}} (o {{key:F1}}) para esta ayuda, {{ui:Guardar para uso sin conexión}}, el botón de modo de pantalla y el conmutador {{ui:Papel}} / {{ui:Modelo}}.

- {{ui:Guardar para uso sin conexión}} mantiene DetailCraft, su vista 3D y esta ayuda en su navegador para que se abra sin conexión. Una vez guardado muestra {{ui:Listo sin conexión}}; haga clic entonces para ver {{ui:Guardar de nuevo (obtener la versión más reciente)}} o {{ui:Quitar la copia sin conexión}}. Consulte [Trabajar sin conexión](common:offline).
- {{ui:Papel}} da una pantalla clara y {{ui:Modelo}} una oscura. La vista 3D cambia de inmediato; nada de su modelo cambia.
- El botón de modo de pantalla y {{key:Ctrl+Shift+F}} alternan entre normal, pantalla completa y pantalla completa con las barras ocultas. {{key:Ctrl+Shift+F}} usa la tecla Control en todos los equipos, también en Mac. Con las barras ocultas, sitúe el puntero en el borde superior de la pantalla (o toque ese borde) para mostrarlas de nuevo. {{key:Esc}} sale de la pantalla completa.

## La barra de herramientas

La barra de herramientas tiene siete grupos; {{ui:Archivo}} y {{ui:Editar}} van primero. En un diseño con filas de herramientas, una caja de herramientas o conjuntos de herramientas, les sigue un grupo {{ui:Vista}}. Pase el ratón sobre un botón para ver qué hace y su tecla.

Esta página describe el orden {{ui:Por flujo de trabajo}}. Con {{ui:Clásico}}, en {{ui:Orden de los comandos}} de {{ui:Ajustes}}, la barra tiene los grupos {{ui:Archivo}}, {{ui:Editar}}, {{ui:Colocar}}, {{ui:Conectar}} y {{ui:Salida}}: lo que aquí está en {{ui:Asistentes}} y {{ui:Armado}} está allí en {{ui:Colocar}}. Consulte [Orden de los comandos](topic:settings#order-of-the-commands).

| Grupo | Botones | Qué hacen |
|---|---|---|
| {{ui:Archivo}} | {{ui:Nuevo}}, {{ui:Abrir}}, {{ui:Importar IFC}}, {{ui:Guardar}}, {{ui:Guardar para 0.10}}, {{ui:Cerrar}}, {{ui:Ejemplo}} | Crean un modelo, abren un archivo `.detailcraft` guardado (o un `.detailcraft.json` más antiguo) o un archivo IFC, guardan uno (o una copia para la versión 0.10 y anteriores), lo cierran o abren el marco de ejemplo |
| {{ui:Colocar}} | {{ui:Seleccionar}}, {{ui:Pilar}}, {{ui:Viga}}, {{ui:Diagonal}}, {{ui:Placa}}, {{ui:Tornillo individual}}, {{ui:Zapata}}, y en {{ui:Más}}: {{ui:Muro}}, {{ui:Losa}}, {{ui:Hueco, puerta o ventana}}, {{ui:Pilar de hormigón}}, {{ui:Viga de hormigón}}, {{ui:Rejillas}}, {{ui:Chapa por contorno}}, {{ui:Viga de canto variable}}, {{ui:Soldadura individual}} | La herramienta que usa el siguiente clic en la vista. {{ui:Pilar de hormigón}} y {{ui:Viga de hormigón}} abren la pestaña {{ui:Hormigón}} lista para añadir el elemento por líneas de rejilla y niveles; {{ui:Rejillas}} va a las rejillas en el panel izquierdo |
| {{ui:Asistentes}} | {{ui:Pórtico}}, {{ui:Escalera}}, {{ui:Desde un formulario}}, {{ui:Estructura de planta}}, y en {{ui:Más}}: {{ui:Celosía}}, {{ui:Correas de cubierta y fachada}}, {{ui:Plataforma}}, {{ui:Escalera de caracol}}, {{ui:Bastidor de tuberías}}, {{ui:Tanque}}, {{ui:Placa curvada o torcida}} | Hace una parte completa de la estructura con un formulario. Los primeros son los más usados. {{ui:Desde un formulario}} y {{ui:Estructura de planta}} también listan lo que ya está en el modelo |
| {{ui:Armado}} | {{ui:Colocar barra}} | Una barra en el hormigón, a mano. Las barras de un elemento completo están en la pestaña {{ui:Hormigón}} |
| {{ui:Conectar}} | {{ui:Chapas de testa}}, {{ui:Placa de base}}, y en {{ui:Más}}: {{ui:Cartelas de cortante}}, {{ui:Ángulos de alma}}, {{ui:Chapas de ala}}, {{ui:Soldar alas de viga}}, {{ui:Placas de correa}}, {{ui:Empalme}}, {{ui:Cartela}}, {{ui:Unir placas de base a zapatas}}, {{ui:Inglete}}, {{ui:Placas de momento sobre jácena}}, {{ui:Similares}} | Añaden una conexión a los elementos seleccionados, o copian la conexión seleccionada a cada unión similar |
| {{ui:Editar}} | {{ui:Deshacer}}, {{ui:Rehacer}}, {{ui:Copiar}}, {{ui:Pegar}}, {{ui:Más}} | Retroceden y avanzan por las ediciones; copian la selección y la pegan. {{ui:Más}} abre un menú con {{ui:Cortar}}, {{ui:Copiar}}, {{ui:Pegar}}, {{ui:Pegar en el mismo lugar}}, {{ui:Duplicar}}, {{ui:Mover}}, {{ui:Borrar}}, {{ui:Seleccionar todo}} y {{ui:No seleccionar nada}}, cada uno con su tecla; [Mis objetos](topic:my-objects); {{ui:Recortar o extender…}}, {{ui:Dividir…}}, {{ui:Unir en uno}} y {{ui:Matriz de taladros…}}; {{ui:Seleccionar similares}}, la selección por material, fase o conjunto y {{ui:Seleccionar por propiedades…}}; y {{ui:Bloquear}} y {{ui:Desbloquear}} |
| {{ui:Salida}} | {{ui:IFC}}, {{ui:USD}}, {{ui:Archivos NC}}, {{ui:Lista}}, {{ui:Plano de taller}}, {{ui:Planos}}, y en {{ui:Más}}: {{ui:Doblado}}, {{ui:Planos de armado}}, {{ui:Lista de malla (CSV)}}, {{ui:Lista de soldaduras y soldaduras por puntos}}, {{ui:Informe de pesos por fase}}, {{ui:Archivo KISS para software de fabricación}}, {{ui:Revisar archivos NC…}}, {{ui:Archivos de corte (DXF)}}, {{ui:Comprobar con IDS…}} | Descargan una exportación, abren las hojas de planos o comprueban el modelo con un IDS |

Los botones y elementos de menú que no pueden actuar en ese momento aparecen atenuados, y al pasar el ratón sobre uno se indica el motivo. {{ui:Chapas de testa}} necesita una viga seleccionada, {{ui:Placa de base}} un pilar seleccionado, {{ui:Similares}} una conexión seleccionada, {{ui:Plano de taller}} un modelo con piezas, {{ui:Copiar}} una barra o zapata seleccionada, y {{ui:Pegar}} algo copiado. Consulte [Copiar, pegar y duplicar](topic:copy-paste).

## El panel Modelo (izquierda)

- {{ui:Modelo}}: el {{ui:Nombre}} del modelo. Da nombre a cada archivo que guarda o exporta.
- {{ui:Campos del cajetín}}: un número de obra, un cliente y otras palabras para el cajetín de las hojas de este modelo. Cerrado hasta que lo abra. Consulte [Añadir un número de obra, un cliente o un campo propio](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own).
- {{ui:Rejillas}}: las líneas de rejilla y sus separaciones, y {{ui:Aplicar rejillas}}. Consulte [Configurar rejillas y niveles](topic:grids-and-levels).
- {{ui:Niveles}}: una fila por nivel (nombre y cota en mm), {{ui:Añadir nivel}} y {{ui:Aplicar niveles}}.
- {{ui:Grupos}}: los grupos guardados en el proyecto. Haga clic en un nombre para seleccionar sus piezas; la casilla de al lado las muestra o las oculta. Consulte [Grupos](topic:select-and-change#groups).
- {{ui:Perfil a medida}}: cree su propia sección paramétrica. Cerrado hasta que lo abra.
- {{ui:Marcas de pieza}}: cada marca de pieza del modelo con su perfil, longitud y cantidad. Haga clic en una marca para seleccionar la primera pieza con esa marca.

{{ui:Campos del cajetín}}, {{ui:Rejillas}}, {{ui:Niveles}} y {{ui:Perfil a medida}} se pliegan: haga clic en sus encabezados.

## La vista (centro)

La vista muestra el modelo en 3D. Encima, la barra de vista tiene tres botones y una lista:

- {{ui:3D}}: gire libremente alrededor del modelo.
- {{ui:Planta}}: mire directamente hacia abajo a un nivel. Junto a los botones aparece una lista de niveles. Todo lo que esté a más de 1,5 m por encima del nivel se oculta, para que pueda ver y seleccionar bien el nivel.
- {{ui:Alzado}}: mire de frente a una línea de rejilla (Rejilla A, Rejilla 1 …) o a un plano con nombre. Aparece una lista de ellos. Solo se muestra el acero dentro de su profundidad respecto a esa línea (1 m por cada lado salvo que la ajuste: {{ui:Profundidad}} en la barra de vista). Véase [Definir hasta dónde mira un alzado](topic:elevation-depth).
- El botón de ajustar en el extremo derecho de la barra de vista amplía para mostrar todo el modelo.

Pequeños puntos marcan cada intersección de rejillas en cada nivel. Mientras una herramienta de colocación está activa, el punto más cercano al puntero se ilumina y la barra de estado lo nombra, por ejemplo «A/2 en Nivel 1». Los colores distinguen los tipos de elemento: pilares, vigas, diagonales y placas tienen cada uno su color; los tornillos y las barras de anclaje, otro; las zapatas son translúcidas y la armadura se dibuja como tubos. Los agujeros se ven como tapones oscuros; los recortes, cortados.

Cómo girar, desplazar y ampliar: [Moverse por la vista 3D](topic:navigate-3d).

Cuando el modelo está vacío, la vista muestra una breve lista de «Empezar un modelo». También puede soltar un archivo de modelo guardado en cualquier parte de la vista para abrirlo.

## El panel Propiedades (derecha)

Lo que muestra este panel depende de lo que esté haciendo, y su encabezado lo indica: «Modelo», «Colocar una viga», «Viga b2», «Conexión de chapa de testa», «Placa de base», «Zapata F1», «3 seleccionados» o «Pegar».

- **Nada seleccionado:** un resumen del modelo (barras, conexiones, zapatas, piezas, marcas, tornillos, peso de acero y de armadura, rejillas, niveles).
- **Una herramienta de colocación activa:** las opciones de la siguiente pieza (perfil, material, posición, rotación y, para los pilares, {{ui:Hasta}}), un resumen del perfil elegido y un formulario de {{ui:Añadir por rejilla}} para colocar sin hacer clic en la vista.
- **Una barra seleccionada:** primero qué pieza es: su marca con su [estado](topic:set-mark-rules), su conjunto, su longitud de corte y su peso. Luego su perfil, material y posición, las uniones en sus nudos, y el resto: nombre, acabado, fase, las coordenadas de sus dos extremos, sus agujeros y recortes, y botones para conexiones, su plano de taller y {{ui:Borrar}}.
- **Un elemento de hormigón seleccionado:** su nombre, su tamaño y su armadura; luego sus solapes, comprobaciones y barras, y su fase.
- **Una conexión seleccionada:** cada ajuste de placa, tornillo y soldadura, los tornillos y la soldadura que genera, sus advertencias, y {{ui:Aplicar a similares}}.
- **Una zapata seleccionada:** su tamaño, el emparrillado inferior, las barras de arranque y las marcas de barra que usa; luego su posición y su fase.
- **Varios elementos seleccionados:** cuántas barras de cada tipo hay, su peso de acero, los elementos de hormigón, conexiones y zapatas, y {{ui:Copiar}}, {{ui:Duplicar}} y {{ui:Borrar}}.
- **Pegar:** lo que hay en el portapapeles, y formularios para pegar con un desplazamiento escrito o sobre una intersección de rejillas que elija de las listas.

Los campos numéricos se aplican al pulsar {{key:Enter}} o al salir del campo. Cada cambio es un paso que puede deshacer.

## Las pestañas de informes (abajo)

El panel inferior tiene dos filas de pestañas. La primera tiene las etapas del trabajo; la segunda, las pestañas de la etapa abierta.

Con {{ui:Clásico}} en {{ui:Orden de los comandos}}, todas las pestañas están en una sola fila, sin etapas.

| Etapa | Pestañas | Para qué sirven |
|---|---|---|
| {{ui:Modelo}} | {{ui:Hormigón}}, {{ui:Entramado}}, {{ui:Fondos}}, {{ui:Modelos de referencia}}, {{ui:Nubes de puntos}} | El hormigón y sus armaduras, los paneles de pared y forjado, y los dibujos, modelos y escaneos sobre los que trabaja |
| {{ui:Uniones}} | {{ui:Conectar todo}}, {{ui:Soldaduras}} | Las conexiones propuestas para las uniones que no tienen, y la lista de soldaduras |
| {{ui:Revisar}} | {{ui:Problemas}}, {{ui:Interferencias}}, {{ui:Análisis}}, {{ui:Cimentación}}, {{ui:Ménsulas}}, {{ui:Extremos rebajados}}, {{ui:Congestión}} | Lo que está mal o conviene ver, las piezas que chocan entre sí, y las comprobaciones de pórticos de acero y de hormigón |
| {{ui:Listas}} | {{ui:Lista de materiales}}, {{ui:Por fase}}, {{ui:Tabla de doblado}} | Materiales, pesos y armaduras, para leer o descargar |
| {{ui:Fabricar}} | {{ui:Lista de corte}}, {{ui:Anidado de chapas}}, {{ui:Suministro}}, {{ui:Producción}} | Qué comprar y cortar, y en qué paso del taller está cada conjunto |
| {{ui:Montaje y coordinación}} | {{ui:Montaje}}, {{ui:Coordinación}}, {{ui:Comparar}} | El orden de montaje, las incidencias compartidas con otras personas y lo que cambió entre versiones |

Una etapa se abre en la última pestaña que usó en ella, y DetailCraft se abre en la pestaña que tenía abierta la última vez. {{ui:Revisar}} muestra entre paréntesis cuántos problemas e interferencias hay en total, para que los vea desde cualquier etapa; cuando hace el seguimiento de las interferencias con reglas, solo cuentan las nuevas.

Las tres pestañas más usadas:

- {{ui:Problemas}}: todo lo que DetailCraft no pudo construir o le pide revisar, con un botón {{ui:Seleccionar}} en cada línea. El panel de la señal de aviso en la barra de la aplicación los agrupa por lo que está mal. La pestaña muestra el número entre corchetes.
- {{ui:Lista de materiales}}: piezas, conjuntos, tornillos y barras de anclaje, con pesos y un enlace {{ui:Descargar CSV}}. Haga clic en una marca de pieza para seleccionar esa pieza.
- {{ui:Tabla de doblado}}: cada marca de barra de cada zapata, con un enlace {{ui:Descargar CSV}}.

Con una pestaña enfocada, {{key:Left}} y {{key:Right}} se mueven entre las pestañas de su fila.

## La barra de estado

La barra de la parte inferior tiene tres partes: la intersección de rejillas bajo el puntero mientras se coloca, el último mensaje (lo que acaba de ocurrir o por qué se rechazó algo) y los totales acumulados de piezas, tornillos, peso de acero y peso de armadura. Cuando una acción parece no hacer nada, lea primero el mensaje de esta barra.

El título de la pestaña del navegador empieza con un punto (•) mientras el modelo tenga cambios sin guardar. Un modelo nuevo no lleva punto hasta que usted cambie algo en él; hasta entonces, abrir otro modelo en su lugar no pregunta nada.

## En una pantalla estrecha

Por debajo de unos 760 píxeles de ancho, la vista 3D ocupa toda la pantalla y la página no se desplaza. La barra de herramientas es una sola fila que se desliza lateralmente. Una barra en la parte inferior tiene {{ui:Modelo}}, {{ui:Propiedades}} e {{ui:Informes}} (las pestañas de informes); toque una y ese panel se abre como una hoja sobre la vista. Solo hay una hoja abierta a la vez, así que tocar otro botón la cambia. Cierre una hoja con la X en su esquina, tocando su botón otra vez o tocando la vista. DetailCraft está diseñado para una pantalla de escritorio o portátil; un teléfono sirve para mirar, no para detallar.
