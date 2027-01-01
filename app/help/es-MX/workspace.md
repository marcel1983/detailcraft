---
title: Un recorrido por la pantalla
summary: Cada barra, panel y pestaña de DetailCraft por su nombre en pantalla, y para qué sirve cada uno.
keywords: pantalla, disposición, barra de herramientas, paneles, propiedades, barra de estado, informes, interfaz, ui, pestañas
from: ee053b5b
---

DetailCraft ocupa la ventana del navegador debajo de la barra de la aplicación. De arriba abajo: la barra de herramientas, luego tres columnas (el panel {{ui:Modelo}}, la vista y el panel {{ui:Propiedades}}), después las pestañas de informes y, por último, la barra de estado.

## La barra de la aplicación

La barra delgada de arriba del todo pertenece al sitio de CadCraft, no al modelo. Muestra el nombre y la versión de la aplicación, un enlace a {{ui:Acerca de DetailCraft}}, {{ui:Ayuda}} (o {{key:F1}}) para esta ayuda, {{ui:Guardar para usar sin conexión}}, el botón de modo de pantalla y el interruptor {{ui:Papel}} / {{ui:Modelo}}.

- {{ui:Guardar para usar sin conexión}} mantiene DetailCraft, su vista 3D y esta ayuda en su navegador para que se abra sin conexión. Muestra {{ui:Lista sin conexión}} una vez guardado; haga clic entonces para {{ui:Guardar de nuevo (obtener la versión más reciente)}} o {{ui:Quitar la copia sin conexión}}. Vea [Trabajar sin conexión](common:offline).
- {{ui:Papel}} da una pantalla clara y {{ui:Modelo}} una oscura. La vista 3D cambia de inmediato; nada de su modelo cambia.
- El botón de modo de pantalla y {{key:Ctrl+Shift+F}} alternan entre normal, pantalla completa y pantalla completa con las barras ocultas. {{key:Ctrl+Shift+F}} usa la tecla Control en cualquier computadora, incluidas las Mac. Con las barras ocultas, apunte al borde superior de la pantalla (o tóquelo) para que vuelvan. {{key:Esc}} sale de la pantalla completa.

## La barra de herramientas

La barra de herramientas tiene siete grupos; {{ui:Archivo}} y {{ui:Edición}} van primero. En un diseño con filas de herramientas, una caja de herramientas o conjuntos de herramientas, les sigue un grupo {{ui:Vista}}. Pase el cursor sobre un botón para ver qué hace y su tecla.

Esta página describe el orden {{ui:Por flujo de trabajo}}. Con {{ui:Clásico}}, en {{ui:Orden de los comandos}} de {{ui:Configuración}}, la barra tiene los grupos {{ui:Archivo}}, {{ui:Edición}}, {{ui:Colocar}}, {{ui:Conectar}} y {{ui:Salida}}: lo que aquí está en {{ui:Asistentes}} y {{ui:Refuerzo}} está allí en {{ui:Colocar}}. Vea [Orden de los comandos](topic:settings#order-of-the-commands).

| Grupo | Botones | Qué hacen |
|---|---|---|
| {{ui:Archivo}} | {{ui:Nuevo}}, {{ui:Abrir}}, {{ui:Importar IFC}}, {{ui:Guardar}}, {{ui:Guardar para 0.10}}, {{ui:Cerrar}}, {{ui:Ejemplo}} | Crean un modelo, abren un archivo `.detailcraft` guardado (o un `.detailcraft.json` anterior) o un archivo IFC, guardan uno (o una copia para la versión 0.10 y anteriores), lo cierran o abren el marco de ejemplo |
| {{ui:Colocar}} | {{ui:Seleccionar}}, {{ui:Columna}}, {{ui:Viga}}, {{ui:Contraviento}}, {{ui:Placa}}, {{ui:Perno individual}}, {{ui:Zapata}}, y en {{ui:Más}}: {{ui:Muro}}, {{ui:Losa}}, {{ui:Abertura, puerta o ventana}}, {{ui:Columna de concreto}}, {{ui:Viga de concreto}}, {{ui:Ejes}}, {{ui:Placa por contorno}}, {{ui:Viga de canto variable}}, {{ui:Soldadura individual}} | La herramienta que usa el siguiente clic en la vista. {{ui:Columna de concreto}} y {{ui:Viga de concreto}} abren la pestaña {{ui:Concreto}} lista para agregar el elemento por ejes y niveles; {{ui:Ejes}} va a los ejes en el panel izquierdo |
| {{ui:Asistentes}} | {{ui:Marco rígido}}, {{ui:Escalera}}, {{ui:Desde un formulario}}, {{ui:Acero de planta}}, y en {{ui:Más}}: {{ui:Armadura}}, {{ui:Largueros de techo y muro}}, {{ui:Plataforma}}, {{ui:Escalera de caracol}}, {{ui:Bastidor de tuberías}}, {{ui:Tanque}}, {{ui:Placa rolada o torcida}} | Hace una parte completa de la estructura con un formulario. Los primeros son los más usados. {{ui:Desde un formulario}} y {{ui:Acero de planta}} también listan lo que ya está en el modelo |
| {{ui:Refuerzo}} | {{ui:Colocar barra}} | Una barra en el concreto, a mano. Las barras de un elemento completo están en la pestaña {{ui:Concreto}} |
| {{ui:Conectar}} | {{ui:Placas de extremo}}, {{ui:Placa base}}, y en {{ui:Más}}: {{ui:Placas de cortante}}, {{ui:Ángulos de alma}}, {{ui:Placas de patín}}, {{ui:Soldar patines de viga}}, {{ui:Placas de larguero}}, {{ui:Empalme}}, {{ui:Placa de unión}}, {{ui:Unir placas base a zapatas}}, {{ui:Inglete}}, {{ui:Placas de momento sobre viga principal}}, {{ui:Similares}} | Agregan una conexión a los miembros seleccionados, o copian la conexión seleccionada a cada junta igual |
| {{ui:Edición}} | {{ui:Deshacer}}, {{ui:Rehacer}}, {{ui:Copiar}}, {{ui:Pegar}}, {{ui:Más}} | Retroceden y avanzan entre las ediciones; copian la selección y la pegan. {{ui:Más}} abre un menú con {{ui:Cortar}}, {{ui:Copiar}}, {{ui:Pegar}}, {{ui:Pegar en el mismo lugar}}, {{ui:Duplicar}}, {{ui:Desplazar}}, {{ui:Eliminar}}, {{ui:Seleccionar todo}} y {{ui:No seleccionar nada}}, cada uno con su tecla; [Mis objetos](topic:my-objects); {{ui:Recortar o extender…}}, {{ui:Dividir…}}, {{ui:Unir en uno}} y {{ui:Matriz de agujeros…}}; {{ui:Seleccionar similares}}, la selección por material, fase o ensamble y {{ui:Seleccionar por propiedades…}}; y {{ui:Bloquear}} y {{ui:Desbloquear}} |
| {{ui:Salida}} | {{ui:IFC}}, {{ui:USD}}, {{ui:Archivos NC}}, {{ui:Materiales}}, {{ui:Plano de taller}}, {{ui:Planos}}, y en {{ui:Más}}: {{ui:Doblado}}, {{ui:Planos de armado}}, {{ui:Lista de malla (CSV)}}, {{ui:Lista de soldaduras y soldaduras por puntos}}, {{ui:Reporte de peso por fase}}, {{ui:Archivo KISS para software de fabricación}}, {{ui:Revisar archivos NC…}}, {{ui:Archivos de corte (DXF)}}, {{ui:Comprobar con IDS…}} | Descargan una exportación, abren las hojas de planos o comprueban el modelo con un IDS |

Los botones y elementos de menú que no pueden actuar en este momento aparecen en gris, y al pasar el cursor sobre uno se indica por qué. {{ui:Placas de extremo}} necesita una viga seleccionada, {{ui:Placa base}} una columna seleccionada, {{ui:Similares}} una conexión seleccionada, {{ui:Plano de taller}} un modelo con piezas, {{ui:Copiar}} un miembro o zapata seleccionados, y {{ui:Pegar}} algo copiado. Vea [Copiar, pegar y duplicar](topic:copy-paste).

## El panel Modelo (izquierda)

- {{ui:Modelo}}: el {{ui:Nombre}} del modelo. Da nombre a cada archivo que guarda o exporta.
- {{ui:Campos del cuadro}}: un número de obra, un cliente y otras palabras para el cuadro de datos de las hojas de este modelo. Cerrado hasta que lo abra. Vea [Agregar un número de obra, un cliente o un campo propio](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own).
- {{ui:Ejes}}: las líneas de ejes y sus separaciones, y {{ui:Aplicar ejes}}. Vea [Configurar ejes y niveles](topic:grids-and-levels).
- {{ui:Niveles}}: una fila por nivel (nombre y elevación en mm), {{ui:Agregar nivel}} y {{ui:Aplicar niveles}}.
- {{ui:Grupos}}: los grupos guardados en el proyecto. Haga clic en un nombre para seleccionar sus piezas; la casilla de al lado las muestra o las oculta. Vea [Grupos](topic:select-and-change#groups).
- {{ui:Perfil personalizado}}: cree su propia sección paramétrica. Cerrado hasta que lo abra.
- {{ui:Marcas de pieza}}: cada marca de pieza del modelo con su perfil, longitud y cantidad. Haga clic en una marca para seleccionar la primera pieza con ella.

{{ui:Campos del cuadro}}, {{ui:Ejes}}, {{ui:Niveles}} y {{ui:Perfil personalizado}} se pliegan: haga clic en sus encabezados.

## La vista (centro)

La vista muestra el modelo en 3D. Encima, la barra de la vista tiene tres botones y una lista:

- {{ui:3D}}: gire libremente alrededor del modelo.
- {{ui:Planta}}: mire directamente hacia abajo a un nivel. Junto a los botones aparece una lista de niveles. Todo lo que esté a más de 1.5 m por encima del nivel se recorta para que pueda ver y hacer clic en el nivel con claridad.
- {{ui:Elevación}}: mire de frente a un eje (Eje A, Eje 1 …) o a un plano con nombre. Aparece una lista de ellos. Solo se muestra el acero dentro de su profundidad respecto a esa línea (1 m por cada lado salvo que la ajuste: {{ui:Profundidad}} en la barra de vista). Véase [Definir hasta dónde mira una elevación](topic:elevation-depth).
- El botón de ajuste en el extremo derecho de la barra de la vista hace zoom para mostrar todo el modelo.

Pequeños puntos marcan cada intersección de ejes en cada nivel. Mientras una herramienta de colocación está activa, el punto más cercano al puntero se ilumina y la barra de estado lo nombra, por ejemplo "A/2 en Nivel 1". Los colores distinguen los tipos de miembro: columnas, vigas, contraventos y placas tienen cada uno su color; los pernos y las varillas de anclaje tienen otro; las zapatas son translúcidas y la varilla se dibuja como tubos. Los agujeros se ven como tapones oscuros; los recortes, como cortes.

Cómo girar, desplazar y hacer zoom: [Moverse por la vista 3D](topic:navigate-3d).

Cuando el modelo está vacío, la vista muestra una breve lista de "Iniciar un modelo". También puede soltar un archivo de modelo guardado en cualquier parte de la vista para abrirlo.

## El panel Propiedades (derecha)

Lo que muestra este panel depende de lo que esté haciendo, y su encabezado lo indica: "Modelo", "Colocar una viga", "Viga b2", "Conexión de placa de extremo", "Placa base", "Zapata F1", "3 seleccionados" o "Pegar".

- **Nada seleccionado:** un resumen del modelo (miembros, conexiones, zapatas, piezas, marcas, pernos, peso del acero y de la varilla, ejes, niveles).
- **Una herramienta de colocación activa:** las opciones para la siguiente pieza (perfil, material, posición, rotación, y para columnas {{ui:Hasta}}), un resumen del perfil elegido y un formulario {{ui:Agregar por ejes}} para colocar sin hacer clic en la vista.
- **Un miembro seleccionado:** primero qué pieza es: su marca con su [estado](topic:set-mark-rules), su ensamble, su longitud de corte y su peso. Luego su perfil, material y posición, las conexiones en sus nodos, y el resto: nombre, acabado, fase, las coordenadas de sus dos extremos, sus agujeros y recortes, y botones para las conexiones, su plano de taller y {{ui:Eliminar}}.
- **Un elemento de concreto seleccionado:** su nombre, su tamaño y su refuerzo; luego sus traslapes, revisiones y varillas, y su fase.
- **Una conexión seleccionada:** cada ajuste de placa, perno y soldadura, los pernos y la soldadura que hace, sus advertencias, y {{ui:Aplicar a similares}}.
- **Una zapata seleccionada:** su tamaño, la malla inferior, las varillas de arranque y las marcas de varilla que usa; luego su posición y su fase.
- **Varias cosas seleccionadas:** cuántos miembros de cada tipo hay, su peso de acero, los elementos de concreto, conexiones y zapatas, y {{ui:Copiar}}, {{ui:Duplicar}} y {{ui:Eliminar}}.
- **Pegar:** lo que hay en el portapapeles, y formularios para pegar con un desfase escrito o sobre una intersección de ejes que usted elija de las listas.

Los campos numéricos toman efecto al pulsar {{key:Enter}} o al salir del campo. Cada cambio es un paso que puede deshacer.

## Las pestañas de informes (abajo)

El panel inferior tiene dos filas de pestañas. La primera tiene las etapas del trabajo; la segunda, las pestañas de la etapa abierta.

Con {{ui:Clásico}} en {{ui:Orden de los comandos}}, todas las pestañas están en una sola fila, sin etapas.

| Etapa | Pestañas | Para qué sirven |
|---|---|---|
| {{ui:Modelo}} | {{ui:Concreto}}, {{ui:Armazón}}, {{ui:Fondos}}, {{ui:Modelos de referencia}}, {{ui:Nubes de puntos}} | El concreto y sus varillas, los paneles de muro y piso, y los dibujos, modelos y escaneos sobre los que trabaja |
| {{ui:Uniones}} | {{ui:Conectar todo}}, {{ui:Soldaduras}} | Las conexiones propuestas para las juntas que no tienen, y la lista de soldaduras |
| {{ui:Revisar}} | {{ui:Problemas}}, {{ui:Interferencias}}, {{ui:Análisis}}, {{ui:Cimentación}}, {{ui:Ménsulas}}, {{ui:Extremos rebajados}}, {{ui:Congestión}} | Lo que está mal o conviene ver, las piezas que chocan entre sí, y las revisiones de marcos de acero y de concreto |
| {{ui:Listas}} | {{ui:Lista de materiales}}, {{ui:Por fase}}, {{ui:Tabla de doblado}} | Materiales, pesos y varillas, para leer o descargar |
| {{ui:Fabricar}} | {{ui:Lista de corte}}, {{ui:Anidado de placas}}, {{ui:Suministro}}, {{ui:Producción}} | Qué comprar y cortar, y en qué paso del taller va cada ensamble |
| {{ui:Montaje y coordinación}} | {{ui:Montaje}}, {{ui:Coordinación}}, {{ui:Comparar}} | El orden de montaje, las incidencias compartidas con otras personas y lo que cambió entre versiones |

Una etapa se abre en la última pestaña que usó en ella, y DetailCraft se abre en la pestaña que tenía abierta la última vez. {{ui:Revisar}} muestra entre paréntesis cuántos problemas e interferencias hay en total, para que los vea desde cualquier etapa; cuando da seguimiento a las interferencias con reglas, solo cuentan las nuevas.

Las tres pestañas más usadas:

- {{ui:Problemas}}: todo lo que DetailCraft no pudo construir o quiere que revise, con un botón {{ui:Seleccionar}} en cada línea. El panel de la señal de advertencia en la barra de la aplicación los agrupa por lo que está mal. La pestaña muestra el número entre corchetes.
- {{ui:Lista de materiales}}: piezas, ensamblajes, y pernos y varillas de anclaje, con pesos y un enlace {{ui:Descargar CSV}}. Haga clic en una marca de pieza para seleccionar esa pieza.
- {{ui:Tabla de doblado}}: cada marca de varilla de cada zapata, con un enlace {{ui:Descargar CSV}}.

Con una pestaña enfocada, {{key:Left}} y {{key:Right}} se mueven entre las pestañas de su fila.

## La barra de estado

La barra de la parte inferior tiene tres partes: la intersección de ejes bajo el puntero mientras se coloca, el último mensaje (lo que acaba de pasar o por qué se rechazó algo), y los totales de piezas, pernos, peso de acero y peso de varilla. Cuando una acción parece no hacer nada, lea primero el mensaje de aquí.

El título de la pestaña del navegador empieza con un punto (•) mientras el modelo tenga cambios que no ha guardado. Un modelo nuevo no lleva punto hasta que usted cambie algo en él; hasta entonces, abrir otro modelo en su lugar no pregunta nada.

## En una pantalla estrecha

Por debajo de unos 760 píxeles de ancho, la vista 3D ocupa toda la pantalla y la página no se desplaza. La barra de herramientas es una sola fila que se desliza de lado a lado. Una barra en la parte inferior tiene {{ui:Modelo}}, {{ui:Propiedades}} y {{ui:Reportes}} (las pestañas de reportes); toque una y ese panel se abre como una hoja sobre la vista. Solo hay una hoja abierta a la vez, así que tocar otro botón la cambia. Cierre una hoja con la X en su esquina, tocando su botón otra vez o tocando la vista. DetailCraft está diseñado para una pantalla de escritorio o laptop; un teléfono sirve para ver, no para detallar.
