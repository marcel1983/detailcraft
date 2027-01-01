---
title: Colocar placas y añadir perfiles a medida
summary: Coloque placas sueltas por espesor y ancho, y defina sus propias secciones de tipo I, U, cantonera, T, C o Z conformada en frío, tubo o pletina.
keywords: placa, plana, perfil a medida, perfil de usuario, paramétrico, sección, forma, sección transversal, pl
from: f958cfa8
---

## Colocar una placa

Una placa se coloca como una viga: va entre dos intersecciones, con su ancho transversal y su espesor hacia arriba.

1. Elija {{ui:Placa}} en el grupo {{ui:Colocar}}, o pulse {{key:P}}.
2. En el panel {{ui:Propiedades}}, defina {{ui:Espesor (mm)}} y {{ui:Ancho (mm)}}. Por defecto es 20 x 200 en A36.
3. Ajuste {{ui:Material}} y {{ui:Giro (°)}} si hace falta. Un giro de 90 pone la placa de canto.
4. Haga clic en dos intersecciones, o use el formulario {{ui:Añadir por rejilla}}.

El nombre de perfil de la placa se escribe `PL<espesor>x<ancho>`, por ejemplo PL20x200. Su longitud es la distancia entre los dos puntos.

Para cambiar el tamaño de una placa colocada, selecciónela y cambie {{ui:Espesor (mm)}} o {{ui:Ancho (mm)}}. Para cualquier otra forma, véase [Chapas de cualquier forma](topic:shaped-plates).

Una placa puede tener hasta 500 mm de espesor y 5000 mm de ancho. Una medida fuera de esos límites, o 0, se rechaza: la barra de estado indica la medida y su intervalo, por ejemplo "Ancho de la placa debe estar entre 1 y 5000 mm.", y la placa queda como estaba.

Las placas que usted coloca son piezas independientes (marca p, conjunto P). Las placas de extremo y las placas base que crean las conexiones también son placas, pero se cambian a través de su conexión; consulte [Placas de extremo](topic:end-plates).

## Plegar una chapa

Una chapa rectangular se puede plegar en plegadora, en todo su ancho. Seleccione la chapa; en {{ui:Plegados}} del panel {{ui:Propiedades}}, escriba dónde va la línea de plegado ({{ui:A (mm sobre la chapa plana)}}, desde el inicio de la chapa), el {{ui:Ángulo (°)}}, el {{ui:Sentido}} ({{ui:Hacia arriba}} o {{ui:Hacia abajo}}) y el {{ui:Radio interior}} (al principio, el espesor de la chapa), y elija {{ui:Añadir plegado}}. Añada más de la misma forma; la cruz junto a un plegado lo quita.

- La línea de la chapa es la chapa plana tal como se corta: su longitud es la longitud en plano, medida a medio espesor. El primer tramo queda sobre la línea; cada plegado gira lo que viene después.
- {{ui:Hacia arriba}} es hacia la cara superior de la chapa, la que muestra su plano de taller.
- Cada plegado ocupa (radio interior + medio espesor) × su ángulo de chapa plana. Un plegado que no cabe entre los extremos y el plegado siguiente se rechaza. Una chapa admite hasta 8 plegados.
- Un plegado va de lado a lado de la chapa. Para uno a lo largo, como un ángulo o un perfil en U hechos de chapa, elija {{ui:Plegarla a lo largo}} antes del primer plegado: la longitud de la chapa pasa a ser su anchura, hasta 5000 mm, y nada se mueve en el modelo.
- La vista 3D, las plantas, los alzados y los archivos IFC y USD muestran la chapa plegada; su plano de taller la muestra plana, con cada línea de plegado nombrada (B1, B2 …), su posición, una nota por plegado y una vista lateral con sus medidas exteriores. El archivo NC es la chapa plana, con sus plegados en una nota, y como líneas de plegado (KA) cuando usted [las elige](topic:nc-export#check-each-file-and-choose-what-a-machine-takes). El archivo de corte (DXF) es la chapa plana con cada línea de plegado en una capa propia, BEND, con su ángulo, su sentido y su radio interior. El plano de conjunto de la propia chapa la dibuja plana, como se corta, y lo dice; su vista 3D la muestra plegada. Si va soldada o atornillada a otra pieza, el plano de conjunto de esa pieza la dibuja plegada.
- Las comprobaciones de colisiones y de constructibilidad, el plan de {{ui:Montaje}} y las soldaduras puntuales leídas de un archivo ven la chapa plana. Las chapas con contorno propio todavía no se pueden plegar.

## Añadir un perfil a medida

Cuando la sección que necesita no está en el catálogo, créela a partir de sus dimensiones. Un perfil a medida pertenece al modelo y se guarda con él. Para usarlo en todos los modelos nuevos, guárdelo en {{ui:Mis perfiles}}, como se describe en «Guardar un perfil para modelos nuevos» más abajo.

1. En el panel {{ui:Modelo}} de la izquierda, abra {{ui:Perfil a medida}}.
2. Escriba un {{ui:Nombre}}, por ejemplo `W8x18-custom` o `RHS 120x80x5`. No puede ser un nombre del catálogo ni parecer un nombre de placa.
3. Elija una {{ui:Forma}}: {{ui:Perfil en I}}, {{ui:Perfil en U}}, {{ui:Cantonera de lados iguales}}, {{ui:Tubo rectangular}}, {{ui:Tubo redondo}}, {{ui:Pletina}}, {{ui:Perfil en T}}, {{ui:C conformado en frío}} o {{ui:Z conformado en frío}}.
4. Rellene las dimensiones que aparecen, todas en milímetros:

| Forma | Dimensiones |
|---|---|
| Perfil en I | Canto d, ancho de ala bf, espesor de alma tw, espesor de ala tf, radio de acuerdo r (puede ser 0) |
| Perfil en U | Canto d, ancho de ala bf, espesor de alma tw, espesor de ala tf (esquinas rectas) |
| Cantonera de lados iguales | Ancho b (cada ala), espesor t |
| Tubo rectangular | Altura h, ancho b, espesor t (radio exterior de esquina 2t) |
| Tubo redondo | Diámetro D, espesor t |
| Pletina | Ancho b, espesor t |
| Perfil en T | Canto d, ancho de ala bf, alma tw, ala tf, radio de acuerdo r (puede ser 0) |
| C conformado en frío | Canto d, ancho de ala bf, labio c (longitud exterior; 0 = sin labio), espesor t, radio interior de pliegue R (puede ser 0) |
| Z conformado en frío | Las mismas, y el ángulo del labio respecto al ala, de 30° a 90° |

5. Deje marcado {{ui:Guardar en Mis perfiles}} para tenerlo en todos los modelos nuevos (véase abajo), o desmárquelo para conservarlo solo en este modelo.
6. Elija {{ui:Añadir perfil}}.

La barra de estado indica «Perfil "…" añadido; está en todas las listas de perfiles, en la sección A medida». Aparece en la lista bajo el formulario y al final de todas las listas de {{ui:Perfil}}.

DetailCraft comprueba que la forma pueda existir. Verá mensajes como «El alma y las alas no caben dentro del canto y el ancho.», «El radio de acuerdo es demasiado grande para el ala.» o «El espesor de pared es demasiado grande.» Corrija los números y elija {{ui:Añadir perfil}} de nuevo.

### Qué obtienen los perfiles a medida

- Masa por metro a partir del área × 7850 kg/m³ (los tamaños del catálogo usan el peso publicado).
- Los perfiles en I a medida reciben agujeros, recortes, placas de extremo, archivos NC y planos de taller, como los perfiles en I del catálogo.
- Las pletinas a medida se comportan como placas.
- Los perfiles en T a medida reciben agujeros en el alma y el ala, recortes, archivos NC y planos de taller. Las C y Z conformadas en frío reciben agujeros, planos de taller y archivos NC (como sección especial, para máquinas que las aceptan), pero no recortes.
- Los perfiles en U, las cantoneras y los tubos a medida reciben agujeros, y los perfiles en U y los tubos rectangulares también recortes. Un tubo redondo con agujeros va desarrollado en su archivo NC.

### Editar o quitar un perfil a medida

Los perfiles propios del modelo aparecen bajo el formulario, cada uno con sus botones.

- {{ui:Editar}} devuelve el nombre y las medidas al formulario. Corríjalos y elija {{ui:Guardar cambios}}, o {{ui:Cancelar}} para dejar el perfil como estaba. Es un solo paso de deshacer.
- Cada elemento, escalera, unión y registro de estructura de planta con ese perfil lo sigue al momento, y también las uniones guardadas y los grupos hechos con un formulario, también si le da otro nombre. Los pesos, cortes y uniones se calculan de nuevo, y {{ui:Problemas}} indica lo que ya no encaja.
- Las medidas se comprueban como en un perfil nuevo. La forma solo se puede cambiar mientras nada use el perfil; si no, añada un perfil nuevo y déselo a los elementos.
- Los planos ya emitidos aparecen como cambiados, con nubes de revisión alrededor de las piezas que tienen el perfil. Las marcas emitidas se quedan con sus piezas.
- {{ui:Seleccionar}}, presente cuando algo usa el perfil, selecciona los elementos, las escaleras y las uniones que lo usan. La estructura de planta se nombra por su número (w5, por ejemplo): ábrala desde {{ui:Colocar}} › {{ui:Estructura de planta}}.
- {{ui:Quitar}} saca un perfil que nada usa. Con cualquier otro, la barra de estado indica qué lo usa y cuántos son, y se queda.
- El perfil de un elemento bloqueado, o de una pieza soldada a uno, no cambia hasta que lo desbloquee.
- Con {{ui:Guardar en Mis perfiles}} marcado al guardar, el perfil corregido ocupa también el lugar del anterior en Mis perfiles. Los demás modelos conservan el que tienen.
- Los elementos copiados antes de dar otro nombre a su perfil traen consigo el perfil antiguo al pegarlos.
- Un panel de entramado hace perfiles propios (TIM… y LGS…). Si cambia las medidas de uno, el panel no se coloca de nuevo hasta que dé otro nombre a su perfil cambiado.
- En una sesión en vivo, si dos personas cambian a la vez el mismo perfil, o una lo quita o le cambia el nombre mientras la otra coloca un elemento con él, la segunda edición se retira y se avisa a esa persona.

## Guardar un perfil para modelos nuevos

{{ui:Mis perfiles}}, bajo el formulario, es su propia lista de perfiles a medida. Se guarda en este navegador, en este ordenador, no en un archivo de modelo ni en su cuenta.

- Un perfil añadido con {{ui:Guardar en Mis perfiles}} marcado entra en la lista. Cada modelo nuevo, incluido el que DetailCraft abre al iniciarlo, empieza con todos ellos en sus listas de perfiles.
- Un perfil que ya está en un modelo pero no en la lista tiene un botón {{ui:Guardar}} al lado.
- En un modelo que no tenga uno de sus perfiles (un archivo antiguo, por ejemplo), elija {{ui:Usar aquí}} para añadirlo.
- {{ui:Quitar}} saca un perfil de la lista. Los modelos que ya lo usan conservan su propia copia.
- Un modelo que abra mantiene los perfiles guardados en su archivo. Abrir un archivo nunca cambia su lista.
- Un nombre que ya está en la lista con dimensiones distintas se rechaza: dé al nuevo otro nombre.
- Borrar los datos del sitio del navegador, o usar otro navegador u otro ordenador, empieza con una lista vacía. Una ventana privada no puede conservarla; la aplicación lo indica.
