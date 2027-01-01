---
title: Configuración de DetailCraft
summary: Empiece nuevos miembros como perfiles estadounidenses o europeos, defina qué tanto se desplaza una copia con Duplicar, elija si las copias llevan sus conexiones, y muestre u oculte pernos en la vista 3D.
keywords: configuración, preferencias, tamaño de hoja, tamaño de papel, planos, opciones, acero, aisc, en, europeo, perfiles estadounidenses, perfil predeterminado, grado, s355, a992, desfase de duplicado, desfase al pegar, copiar conexiones, pernos, barras de anclaje, ocultar pernos, restablecer, buscar ajustes, encontrar un ajuste, tamaño propio, vertical, cajetín, nombre de la oficina, dirección, dibujado por, configuración de hojas, guardar configuración, cargar configuración, exportar ajustes, importar ajustes, compartir ajustes, compañero, estándar de la oficina
from: 8fd1b603
---

Abra {{ui:Configuración}} con el engranaje de la barra de la aplicación o con {{key:Mod+,}}. La primera pestaña, {{ui:DetailCraft}}, contiene la configuración propia de esta aplicación; {{ui:General}} contiene la que comparten todas las aplicaciones de CadCraft (tema, barra de herramientas, paneles). La configuración de DetailCraft existe solo en la aplicación: la cambia aquí, surte efecto de inmediato y este navegador la recuerda. No se guarda en el archivo de su modelo.

## Miembros nuevos

Con qué perfiles y grados empiezan las herramientas de colocación:

| Herramienta | Perfiles estadounidenses (AISC), A992 | Perfiles europeos (EN), S355 |
|---|---|---|
| {{ui:Viga}} | W16x26, A992 | IPE300, S355 |
| {{ui:Columna}} | W12x50, A992 | HEB200, S355 |
| {{ui:Contraviento}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Placa}} | A36 | S355 |

Los perfiles estadounidenses son el inicio. {{ui:Tubos HSS nuevos (acero de EE. UU.)}} los empieza en A500 Gr C o, si es lo que tiene su proveedor, en A500 Gr B. La opción europea empieza los contraventeos con un HEA160; para uno hueco elija un tamaño SHS, RHS o CHS ([Catálogo de perfiles](topic:profile-catalog)). Aún puede elegir cualquier perfil y grado para la siguiente pieza en el panel {{ui:Propiedades}} mientras una herramienta de colocación esté activa. Los miembros que ya están en el modelo conservan su propio perfil y grado.

## Material que se muestra primero

Una columna y una viga tienen un solo botón para acero y concreto. Elija {{ui:Acero}} o {{ui:Concreto}} en {{ui:Material que se muestra primero}} y el botón abre siempre con ese material, y la lista de piezas del Explorador, en los diseños con cinta, empieza por él. El otro sigue en la flecha. {{ui:Ambos}}, que es el inicio, muestra el último que usó.

Los estilos de menú del diseño clásico conservan el último usado.

## Orden de los comandos {#order-of-the-commands}

Dónde está cada comando en la barra de herramientas, en las pestañas de las cintas y en las pestañas de informes. Los comandos, sus teclas, las palabras que escribe y el menú del botón derecho son los mismos en los dos.

- {{ui:Por flujo de trabajo}}: los grupos siguen el trabajo, desde el modelado hasta el montaje. Un usuario nuevo empieza con este.
- {{ui:Clásico}}: el orden que DetailCraft tenía antes. También tiene los comandos más nuevos, casi todos en {{ui:Más}} o en una flecha.

Si ya usaba DetailCraft, se queda en {{ui:Clásico}} y un aviso ofrece el orden nuevo una sola vez. El cambio se aplica de inmediato, y su modelo, su selección y la herramienta en uso quedan como están. {{ui:Restablecer la configuración de DetailCraft}} no cambia esta opción.

Una barra de herramientas que usted acomodó sigue acomodada en los dos. Si la acomoda otra vez en uno de ellos, los botones de los grupos que solo tiene el otro regresan a su lugar original.

## Duplicar y pegar

- **Desfase (mm)**: x, y y z. {{ui:Duplicar}} ({{key:Mod+D}}) coloca la copia a esta distancia del original, y el formulario {{ui:Pegar con desfase (mm, desde el original)}} comienza con ella. Inicia en 6000, 0, 0: una crujía de 6 m a lo largo de los ejes numerados. Defínala con la separación de sus crujías, o con una altura de nivel en z para copiar un piso hacia arriba.
- **Copiar placas de extremo y placas base con sus miembros** (activado al inicio): una conexión se copia con una copia solo cuando se copian todos los miembros que une. Desmárquela para copiar miembros y zapatas sin sus conexiones, por ejemplo para probar una conexión distinta en la copia.

Vea [Copiar, pegar y duplicar](topic:copy-paste).

## Vista 3D

**Mostrar pernos y barras de anclaje** (activado al inicio). Desmárquelo para ocultarlos en la vista y ver los agujeros y placas de una unión congestionada. Los pernos ocultos no se pueden seleccionar con clic; haga clic en la placa para seleccionar la conexión. La lista de materiales, los planos y cada exportación siguen incluyendo todos los pernos y barras.

Visto de cerca, un perno tiene su cabeza hexagonal, su rondana y su tuerca, con medidas según su diámetro, y una barra de anclaje tiene su rondana y su tuerca sobre la placa base. Sirven para ver cuánto espacio deja una unión; la [lista de materiales](topic:marks-and-bom) cuenta esas mismas tuercas y rondanas. De lejos, y en un modelo con más de 25,000 pernos, los pernos son cilindros simples para que la vista se mueva tan rápido como siempre.

## Indicador de esquina

Lo que se muestra en la esquina de la vista 3D: **Cubo de vistas** (el inicial; arriba a la derecha: haga clic en una cara, arista o esquina para mirar desde allí, arrástrelo para orbitar, arrastre su anillo de brújula para girar el modelo), **Icono de ejes** (un pequeño marcador X, Y, Z abajo a la izquierda que gira con la vista: X en rojo, Y en verde, Z en azul) o **Ninguno**. Solo aplica en {{ui:3D}}; {{ui:Planta}} y {{ui:Elevación}} no muestran ninguno. Vea [El cubo de vistas](topic:view-cube).

## Restablecer

{{ui:Restablecer la configuración de DetailCraft}} en la parte inferior del cuadro de diálogo devuelve estas opciones a sus valores iniciales (perfiles estadounidenses, desfase 6000, 0, 0, conexiones copiadas, pernos visibles, casillas de su oficina vacías y su logotipo quitado), junto con las de {{ui:General}}.

## Planos

**Tamaño de hoja**: la hoja en la que se hacen los planos y los planos de taller: A4, A3 (el inicial), A2, A1, A0, ANSI B, ANSI C, ANSI D o ANSI E, en horizontal, y desde A3 y ANSI C hacia arriba también en vertical. Las ventanas de {{ui:Planos}} y de planos de taller tienen la misma lista.

**Tamaño personalizado (mm)**: escriba un ancho y una altura, o elija {{ui:Tamaño personalizado (los cuadros de abajo)}} en la lista, y los planos van en esa hoja. Puede medir de 297 a 2000 mm de ancho y de 210 a 2000 mm de alto: en una hoja más angosta no caben las notas y las tablas de los planos, por eso A4 y ANSI B tampoco se ofrecen en vertical. En una hoja vertical o alta las vistas se acomodan como en una horizontal, a la escala que permite su ancho; el resto de la altura queda libre. En una larga y baja es el ancho lo que queda libre. Vea [Planos de disposición general y de ensamble](topic:drawings).

**Cómo se acotan los planos de pieza y de ensamble**: en cadena, desde un extremo o ambas, la altura de las cifras, los espacios iguales en una sola cifra y qué grupos se acotan (agujeros, bordes de las piezas soldadas, alturas, totales). Vea [Elegir cómo se acotan](topic:drawings#choose-how-dimensions-are-made).

**Pesos en las listas y los planos**: {{ui:Bruto}} (el valor inicial), {{ui:Bruto y neto}} o {{ui:Neto}}, para la lista de materiales, el reporte de peso y las listas de piezas de los planos. Vea [Reporte de peso](topic:weight-report).

**Agregar láminas de aprobación** (desactivado al inicio): las plantas y elevaciones otra vez, con la sección de cada miembro en lugar de su marca. **Listar dónde va cada ensamble** (desactivado al inicio): una tabla en cada plano de ensamble con el lugar de todos los ensambles de esa marca. **Cortar una sección en cada grupo de placas** (desactivado al inicio): secciones con letra en los planos de ensamble en lugar de las vistas de los dos extremos. Vea [Cómo se escriben las cotas](topic:drawings#how-the-dimensions-are-written).

## Plantilla de proyecto

{{ui:Plantilla de proyecto}} fija la hoja, las cotas, las capas CAD, las barras de compra y los empalmes en este navegador, y en el modelo abierto sus [reglas de cotas](topic:drawings#rules-by-kind-of-part-and-sheet), la configuración de planos que guarde y la numeración de marcas. Si alguna hoja emitida va a aparecer como cambiada, pregunta antes. {{ui:Guardar estos ajustes como plantilla}} escribe todo en un archivo para sus colegas. Una plantilla de antes de que hubiera reglas no toca las del modelo.

## Su oficina {#your-office}

**Nombre de la oficina**, **Dirección** (tres líneas) y **Dibujado por**: se imprimen en el cajetín de los planos de disposición general, de ensamble y de taller. Rellene los que quiera; los demás se dejan fuera. Vea [Planos de disposición general y de ensamble](topic:drawings#put-your-office-on-the-title-block). Un número de obra, un cliente y otras palabras de una sola obra no son ajustes: van en el modelo ([Agregar un número de obra, un cliente o un campo propio](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own)).

**Logotipo**: una imagen PNG o JPEG para los mismos cajetines. Elija {{ui:Elegir un logotipo…}} y mire la imagen que aparece: eso es lo que se imprime. {{ui:Quitar el logotipo}} la quita.

- El archivo puede tener 5 MB, y la imagen 6000 pixeles por lado. Una imagen más grande de lo que necesita un cajetín (1000 pixeles por lado) se reduce, y una con mucho detalle todavía más, para que ocupe poco lugar en el navegador. Un SVG u otro tipo de archivo se rechaza con un mensaje, y se queda el logotipo que tenía.
- Un PNG puede ser transparente: se ve el papel.
- Se guarda en este navegador. Un colega que abra su modelo imprime su propio logotipo o ninguno. El modelo tiene el de usted solo en las hojas que usted emita, en las [copias que se guardan de ellas](topic:drawings#see-and-print-a-sheet-as-it-was-issued): quien reciba el archivo puede ver esas hojas.
- Es para los cajetines de DetailCraft. Un cajetín propio, elegido en {{ui:Cajetines…}}, lleva el logotipo que se carga ahí.

## Dar su configuración de hojas a un compañero {#give-your-sheet-set-up-to-a-colleague}

{{ui:Archivo de configuración de hojas}} pone los ajustes de sus hojas en un archivo pequeño, para que una oficina no los escriba otra vez en cada computadora.

1. Elija {{ui:Guardar configuración de hojas}}. El archivo se llama `Configuración de hojas de DetailCraft.json`. Cámbiele el nombre si quiere y envíelo como cualquier archivo.
2. En la otra computadora, abra {{ui:Configuración}}, pestaña {{ui:DetailCraft}}, y elija {{ui:Cargar configuración de hojas…}}. ({{ui:Abrir}} es para modelos y no acepta este archivo.)
3. Lea la lista: cada ajuste distinto, con su valor de ahora y el del archivo. Todavía no ha cambiado nada. Elija {{ui:Usar esta configuración}} para tomarlo todo, o {{ui:Cancelar}}. Cerrar la ventana de ajustes también es un no.

En el archivo van el tamaño de hoja, el lugar del cajetín, cómo se acotan los planos, las unidades de los planos y las listas, los nombres de capas de los archivos DWG y DXF, los nombres de las varillas ASTM, los códigos de forma de la tabla de doblado, y el nombre y la dirección de su oficina.

No van en el archivo:

- **Dibujado por**. Cada persona escribe el suyo, y cargar un archivo no lo toca.
- Un cajetín propio: su dibujo, su logotipo y los datos escritos para él. Dé también [su archivo](topic:drawings#use-your-offices-title-block).
- El **logotipo**. Envíe la imagen aparte, y su colega la elige una vez.
- Las [reglas por tipo de pieza](topic:drawings#rules-by-kind-of-part-and-sheet), la numeración de marcas, las barras de compra y los empalmes. Los lleva la {{ui:Plantilla de proyecto}}.
- Nada del modelo abierto: su nombre, sus piezas, sus emisiones de hojas ni las cotas que movió en un plano.
- Los demás ajustes de esta página, como el acero de los miembros nuevos, la vista 3D, los archivos KISS y NC, y las longitudes de compra de la lista de corte.

Para volver atrás, elija {{ui:Volver a la configuración anterior}}. Retrocede un archivo, y está disponible hasta que cierre o recargue la aplicación o restablezca los ajustes. Un ajuste que haya cambiado a mano desde entonces conserva su cambio. Para guardar su propia configuración más tiempo, guárdela en un archivo antes de cargar otra.

El nombre y la dirección de la oficina van juntos: un archivo que los trae cambia las cuatro líneas, y uno que no los trae deja las suyas. Un valor que esta versión no conoce se queda como está en su computadora y se nombra; una entrada que no es un ajuste de hojas se omite y se cuenta. Un archivo que no es una configuración de hojas, o que viene de una versión más nueva del formato, se rechaza y no cambia nada.

Las hojas se vuelven a hacer con los ajustes nuevos, así que las hojas ya emitidas pueden aparecer como cambiadas, igual que tras cambiar a mano estos ajustes. Si alguna va a aparecer así, DetailCraft pregunta antes. Un ajuste que el proyecto abierto guarda por sí mismo se cambia en el proyecto; los demás, en este navegador.

## Varilla

- **Nombres de barra ASTM**: #3 a #11, o los métricos blandos #10 a #36 para las mismas barras.
- **Códigos de forma de la tabla de doblado**: los S, L, U de DetailCraft; los tipos de ACI 315; o los códigos de forma de BS 8666. Vea [Referencia de varillas](topic:rebar-reference).

## Arrastrar para seleccionar

**Rectángulo** (como antes) o **Lazo**: una línea a mano alzada, con {{key:Space}} para alternar entre dentro, tocando y borde mientras arrastra. Vea [Seleccionar con una ventana](topic:select-and-change#select-with-a-window).

## Buscar en la configuración

Escriba en la casilla **Buscar en configuración** en la parte superior de {{ui:Configuración}} (o presione {{key:Ctrl+F}} mientras Configuración está abierto) para encontrar un ajuste sin saber en qué pestaña o sección está. La búsqueda mira el nombre del ajuste, su texto de ayuda y el nombre de la sección en la que está, en las dos pestañas. Cada palabra que escribe estrecha la lista; una sección cuyo propio nombre coincide muestra todo lo que contiene. Mientras busca, la lista de secciones se aparta y cada coincidencia se muestra una tras otra, con las partes plegadas que contienen una coincidencia abiertas. Si nada coincide, Configuración dice "Ninguna configuración coincide". Presione {{key:Esc}} para vaciar la casilla (presiónelo otra vez para cerrar Configuración), o elija una pestaña para volver a la vista normal.
