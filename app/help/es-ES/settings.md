---
title: Ajustes de DetailCraft
summary: Empiece nuevas piezas como perfiles estadounidenses o europeos, defina cuánto se desplaza una copia con Duplicar, elija si las copias llevan sus uniones, y muestre u oculte los tornillos en la vista 3D.
keywords: ajustes, preferencias, tamaño de hoja, tamaño de papel, planos, opciones, acero, aisc, en, europeo, perfiles estadounidenses, perfil predeterminado, calidad, s355, a992, desplazamiento de duplicado, desplazamiento al pegar, copiar uniones, tornillos, barras de anclaje, ocultar tornillos, restablecer, buscar ajustes, encontrar un ajuste, tamaño propio, vertical, cajetín, nombre de la oficina, dirección, dibujado por, configuración de hojas, guardar ajustes, cargar ajustes, exportar ajustes, importar ajustes, compartir ajustes, compañero, estándar de la oficina
from: 8fd1b603
---

Abra {{ui:Ajustes}} con el engranaje de la barra de la aplicación o con {{key:Mod+,}}. La primera pestaña, {{ui:DetailCraft}}, contiene los ajustes propios de esta aplicación; {{ui:General}} contiene los que comparten todas las aplicaciones de CadCraft (tema, barra de herramientas, paneles). Los ajustes de DetailCraft solo existen en la aplicación: los cambia aquí, surten efecto de inmediato y este navegador los recuerda. No se guardan en su archivo de modelo.

## Piezas nuevas

Qué perfiles y calidades usan al principio las herramientas de colocación:

| Herramienta | Perfiles US (AISC), A992 | Perfiles europeos (EN), S355 |
|---|---|---|
| {{ui:Viga}} | W16x26, A992 | IPE300, S355 |
| {{ui:Pilar}} | W12x50, A992 | HEB200, S355 |
| {{ui:Diagonal}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Placa}} | A36 | S355 |

Los perfiles US (AISC) son el punto de partida. {{ui:Tubos HSS nuevos (acero de EE. UU.)}} los empieza en A500 Gr C o, si es lo que tiene su proveedor, en A500 Gr B. La opción europea empieza las diagonales con un HEA160; para una hueca elija un tamaño SHS, RHS o CHS ([Catálogo de perfiles](topic:profile-catalog)). Aún puede elegir cualquier perfil y calidad para la siguiente pieza en el panel {{ui:Propiedades}} mientras una herramienta de colocación está activa. Las piezas que ya están en el modelo conservan su propio perfil y calidad.

## Material que se muestra primero

Un pilar y una viga tienen un solo botón para acero y hormigón. Elija {{ui:Acero}} u {{ui:Hormigón}} en {{ui:Material que se muestra primero}} y el botón abre siempre con ese material, y la lista de piezas del Explorador, en los diseños con cinta, empieza por él. El otro sigue en la flecha. {{ui:Ambos}}, que es el inicio, muestra el último que ha usado.

Los estilos de menú del diseño clásico conservan el último usado.

## Orden de los comandos {#order-of-the-commands}

Dónde está cada comando en la barra de herramientas, en las pestañas de las cintas y en las pestañas de informes. Los comandos, sus teclas, las palabras que escribe y el menú del botón derecho son los mismos en los dos.

- {{ui:Por flujo de trabajo}}: los grupos siguen el trabajo, desde el modelado hasta el montaje. Un usuario nuevo empieza con este.
- {{ui:Clásico}}: el orden que DetailCraft tenía antes. También tiene los comandos más nuevos, casi todos en {{ui:Más}} o en una flecha.

Si ya usaba DetailCraft, se queda en {{ui:Clásico}} y un aviso ofrece el orden nuevo una sola vez. El cambio se aplica al momento, y su modelo, su selección y la herramienta en uso quedan como están. {{ui:Restablecer los ajustes de DetailCraft}} no cambia este ajuste.

Una barra de herramientas que usted ordenó a su gusto sigue así en los dos. Si la ordena otra vez en uno de ellos, los botones de los grupos que solo tiene el otro vuelven a su lugar original.

## Duplicar y pegar

- **Desplazamiento (mm)**: x, y y z. {{ui:Duplicar}} ({{key:Mod+D}}) coloca la copia a esta distancia del original, y el formulario {{ui:Pegar por desplazamiento (mm, desde el original)}} empieza con él. Empieza en 6000, 0, 0: un vano de 6 m a lo largo de los ejes numerados. Ajústelo a la separación de sus vanos, o a una altura de nivel en z para copiar una planta hacia arriba.
- **Copiar chapas de testa y placas de base con sus elementos** (activado al inicio): una unión llega con una copia solo cuando se copian todas las piezas que une. Desactívelo para copiar piezas y zapatas sin sus uniones, por ejemplo para probar otra unión en la copia.

Véase [Copiar, pegar y duplicar](topic:copy-paste).

## Vista 3D

**Mostrar tornillos y barras de anclaje** (activado al inicio). Desactívelo para ocultarlos en la vista y ver los taladros y placas de una unión congestionada. Los tornillos ocultos no se pueden pulsar; pulse la placa para seleccionar la unión. La lista de materiales, los planos y todas las exportaciones siguen incluyendo todos los tornillos y barras.

Visto de cerca, un tornillo tiene su cabeza hexagonal, su arandela y su tuerca, con medidas según su diámetro, y una barra de anclaje tiene su arandela y su tuerca sobre la placa base. Sirven para ver cuánto sitio deja una unión; la [lista de materiales](topic:marks-and-bom) cuenta esas mismas tuercas y arandelas. De lejos, y en un modelo con más de 25.000 tornillos, los tornillos son cilindros simples para que la vista se mueva tan rápido como siempre.

## Indicador de esquina

Lo que aparece en la esquina de la vista 3D: **Cubo de vista** (el inicial, arriba a la derecha: pulse una cara, arista o vértice para mirar desde allí, arrástrelo para orbitar, arrastre su anillo de brújula para girar el modelo), **Icono de ejes** (un pequeño marcador X, Y, Z abajo a la izquierda que gira con la vista: X rojo, Y verde, Z azul) o **Ninguno**. Solo en {{ui:3D}}; {{ui:Planta}} y {{ui:Alzado}} no muestran ninguno. Véase [El cubo de vista](topic:view-cube).

## Restablecer

{{ui:Restablecer los ajustes de DetailCraft}} al pie del cuadro devuelve estos ajustes a su valor inicial (perfiles US, desplazamiento 6000, 0, 0, uniones copiadas, tornillos visibles, casillas de su oficina vacías y su logotipo quitado), junto con los de {{ui:General}}.

## Planos

**Tamaño de hoja**: la hoja en la que se hacen los planos y los planos de taller: A4, A3 (el inicial), A2, A1, A0, ANSI B, ANSI C, ANSI D o ANSI E, apaisada, y desde A3 y ANSI C hacia arriba también vertical. Las ventanas de {{ui:Planos}} y de plano de taller tienen la misma lista.

**Tamaño personalizado (mm)**: escriba un ancho y una altura, o elija {{ui:Tamaño personalizado (las casillas de abajo)}} en la lista, y los planos van en esa hoja. Puede medir de 297 a 2000 mm de ancho y de 210 a 2000 mm de alto: en una hoja más estrecha no caben las notas y las tablas de los planos, por eso A4 y ANSI B tampoco se ofrecen en vertical. En una hoja vertical o alta las vistas se colocan como en una apaisada, a la escala que permite su anchura; el resto de la altura queda libre. En una larga y baja es el ancho lo que queda libre. Véase [Planos de conjunto y de disposición general](topic:drawings).

**Cómo se acotan los planos de pieza y de conjunto**: en cadena, desde un extremo o ambas, la altura de las cifras, los espacios iguales en una sola cifra y qué grupos se acotan (taladros, bordes de las piezas soldadas, alturas, totales). Véase [Elija cómo se acota](topic:drawings#choose-how-dimensions-are-made).

**Pesos en las listas y los planos**: {{ui:Bruto}} (el valor inicial), {{ui:Bruto y neto}} o {{ui:Neto}}, para la lista de materiales, el informe de pesos y las listas de piezas de los planos. Vea [Informe de pesos](topic:weight-report).

**Añadir láminas de aprobación** (desactivado al inicio): las plantas y alzados otra vez, con la sección de cada elemento en lugar de su marca. **Listar dónde va cada conjunto** (desactivado al inicio): una tabla en cada plano de conjunto con el lugar de todos los conjuntos de esa marca. **Cortar una sección en cada grupo de placas** (desactivado al inicio): secciones con letra en los planos de conjunto en lugar de las vistas de los dos extremos. Véase [Cómo se escriben las cotas](topic:drawings#how-the-dimensions-are-written).

## Plantilla de proyecto

{{ui:Plantilla de proyecto}} fija la hoja, las cotas, las capas CAD, las barras de compra y los empalmes en este navegador, y en el modelo abierto sus [reglas de cotas](topic:drawings#rules-by-kind-of-part-and-sheet), la configuración de planos que guarde y la numeración de marcas. Si alguna hoja emitida va a aparecer como cambiada, pregunta antes. {{ui:Guardar estos ajustes como plantilla}} escribe todo en un archivo para sus colegas. Una plantilla de antes de que hubiera reglas no toca las del modelo.

## Su oficina {#your-office}

**Nombre de la oficina**, **Dirección** (tres líneas) y **Dibujado por**: se imprimen en el cajetín de los planos de disposición general, de conjunto y de taller. Rellene los que quiera; los demás se dejan fuera. Consulte [Planos de disposición general y de conjunto](topic:drawings#put-your-office-on-the-title-block). Un número de obra, un cliente y otras palabras de una sola obra no son ajustes: van en el modelo ([Añadir un número de obra, un cliente o un campo propio](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own)).

**Logotipo**: una imagen PNG o JPEG para los mismos cajetines. Elija {{ui:Elegir un logotipo…}} y mire la imagen que aparece: eso es lo que se imprime. {{ui:Quitar el logotipo}} la quita.

- El archivo puede tener 5 MB, y la imagen 6000 píxeles por lado. Una imagen mayor de lo que necesita un cajetín (1000 píxeles por lado) se reduce, y una con mucho detalle todavía más, para que ocupe poco sitio en el navegador. Un SVG u otro tipo de archivo se rechaza con un mensaje, y se queda el logotipo que tenía.
- Un PNG puede ser transparente: se ve el papel.
- Se guarda en este navegador. Un colega que abra su modelo imprime su propio logotipo o ninguno. El modelo tiene el de usted solo en las hojas que usted emita, en las [copias que se guardan de ellas](topic:drawings#see-and-print-a-sheet-as-it-was-issued): quien reciba el archivo puede ver esas hojas.
- Es para los cajetines de DetailCraft. Un cajetín propio, elegido en {{ui:Cajetines…}}, lleva el logotipo que se carga ahí.

## Dar su configuración de hojas a un compañero {#give-your-sheet-set-up-to-a-colleague}

{{ui:Archivo de configuración de hojas}} pone los ajustes de sus hojas en un archivo pequeño, para que una oficina no los escriba otra vez en cada ordenador.

1. Elija {{ui:Guardar configuración de hojas}}. El archivo se llama `Configuración de hojas de DetailCraft.json`. Cámbiele el nombre si quiere y envíelo como cualquier archivo.
2. En el otro ordenador, abra {{ui:Ajustes}}, pestaña {{ui:DetailCraft}}, y elija {{ui:Cargar configuración de hojas…}}. ({{ui:Abrir}} es para modelos y no acepta este archivo.)
3. Lea la lista: cada ajuste distinto, con su valor de ahora y el del archivo. Todavía no ha cambiado nada. Elija {{ui:Usar esta configuración}} para tomarlo todo, o {{ui:Cancelar}}. Cerrar la ventana de ajustes también es un no.

En el archivo van el tamaño de hoja, el lugar del cajetín, cómo se acotan los planos, las unidades de los planos y las listas, los nombres de capas de los archivos DWG y DXF, los nombres de las barras ASTM, los códigos de forma de la tabla de doblado, y el nombre y la dirección de su oficina.

No van en el archivo:

- **Dibujado por**. Cada persona escribe el suyo, y cargar un archivo no lo toca.
- Un cajetín propio: su dibujo, su logotipo y los datos escritos para él. Dé también [su archivo](topic:drawings#use-your-offices-title-block).
- El **logotipo**. Envíe la imagen aparte, y su colega la elige una vez.
- Las [reglas por tipo de pieza](topic:drawings#rules-by-kind-of-part-and-sheet), la numeración de marcas, las barras de compra y los empalmes. Los lleva la {{ui:Plantilla de proyecto}}.
- Nada del modelo abierto: su nombre, sus piezas, sus emisiones de hojas ni las cotas que movió en un plano.
- Los demás ajustes de esta página, como el acero de las piezas nuevas, la vista 3D, los archivos KISS y NC, y las longitudes de compra de la lista de corte.

Para volver atrás, elija {{ui:Volver a la configuración anterior}}. Retrocede un archivo, y está disponible hasta que cierre o recargue la aplicación o restablezca los ajustes. Un ajuste que haya cambiado a mano desde entonces conserva su cambio. Para guardar su propia configuración más tiempo, guárdela en un archivo antes de cargar otra.

El nombre y la dirección de la oficina van juntos: un archivo que los trae cambia las cuatro líneas, y uno que no los trae deja las suyas. Un valor que esta versión no conoce se queda como está en su ordenador y se nombra; una entrada que no es un ajuste de hojas se omite y se cuenta. Un archivo que no es una configuración de hojas, o que viene de una versión más nueva del formato, se rechaza y no cambia nada.

Las hojas se vuelven a hacer con los ajustes nuevos, así que las hojas ya emitidas pueden aparecer como cambiadas, igual que tras cambiar a mano estos ajustes. Si alguna va a aparecer así, DetailCraft pregunta antes. Un ajuste que el proyecto abierto guarda por sí mismo se cambia en el proyecto; los demás, en este navegador.

## Armadura

- **Nombres de barra ASTM**: de #3 a #11, o los métricos blandos de #10 a #36 para las mismas barras.
- **Códigos de forma de la tabla de doblado**: S, L, U de DetailCraft; tipos de ACI 315; o códigos de forma de BS 8666. Véase [Referencia de armadura](topic:rebar-reference).

## Arrastre para seleccionar

**Rectángulo** (como antes) o **Lazo**: una línea a mano alzada, con {{key:Space}} para cambiar entre dentro, tocar y valla mientras arrastra. Véase [Seleccionar con una ventana](topic:select-and-change#select-with-a-window).

## Buscar en los ajustes

Escriba en la casilla **Buscar ajustes** en la parte superior de {{ui:Ajustes}} (o pulse {{key:Ctrl+F}} mientras Ajustes está abierto) para encontrar un ajuste sin saber en qué pestaña o sección está. La búsqueda mira el nombre del ajuste, su texto de ayuda y el nombre de la sección en la que está, en las dos pestañas. Cada palabra que escribe estrecha la lista; una sección cuyo propio nombre coincide muestra todo lo que contiene. Mientras busca, la lista de secciones se aparta y cada coincidencia se muestra una tras otra, con las partes plegadas que contienen una coincidencia abiertas. Si nada coincide, Ajustes dice "Ningún ajuste coincide". Pulse {{key:Esc}} para vaciar la casilla (púlselo otra vez para cerrar Ajustes), o elija una pestaña para volver a la vista normal.
