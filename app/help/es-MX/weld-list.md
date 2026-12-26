---
title: Lista de soldaduras, clase de ejecución y soldaduras de punto
summary: Asigne al proyecto, a un ensamblaje o a una conexión una clase de ejecución y un tratamiento de soldadura, diga el metal de aporte, descargue la lista de soldaduras y un reporte con el metal por comprar, y lea soldaduras de punto desde un archivo CSV de puntos.
keywords: soldadura, soldaduras, lista de soldaduras, clase de ejecución, EXC1, EXC2, EXC3, EXC4, tratamiento, esmerilada a ras, borde de soldadura repasado, martillada, calidad, inspección, exportar, CSV, JSON, soldadura de punto, soldaduras de punto, importar puntos, soldadura por resistencia, electrodo, metal de aporte, E7018, alambre, reporte de soldadura, rendimiento, metal depositado, espesor
from: d3f206c3
---

La pestaña {{ui:Soldaduras}} bajo la vista reúne lo que pide la revisión de calidad de un fabricante sobre las soldaduras. {{ui:Lista de soldaduras y soldaduras por puntos}} en el menú {{ui:Más}} del grupo {{ui:Salida}} también la abre.

## Clase de ejecución

1. En la pestaña {{ui:Soldaduras}}, elija la {{ui:Clase de ejecución del proyecto}}: {{ui:Sin definir}}, EXC1, EXC2, EXC3 o EXC4.
2. Para una conexión que difiera, selecciónela y elija su {{ui:Clase de ejecución}} en Propiedades.
3. Para todo un ensamblaje soldado, seleccione su miembro principal y elija la clase bajo el encabezado con la marca del ensamblaje.

Una soldadura toma la clase de su conexión o, si no, la de su ensamblaje o, si no, la del proyecto. La elección de un ensamblaje se guarda con su pieza principal, así que permanece con la pieza cuando cambia la marca. Una copia de un miembro o conexión empieza sin elección propia.

:::note
La clase es una etiqueta escrita en la lista de soldaduras. DetailCraft no le aplica ninguna norma de ejecución: no cambia el tamaño de ninguna soldadura ni ninguna revisión.
:::

## Tratamiento

{{ui:Tratamiento de soldadura}} funciona igual en una conexión o en un ensamblaje, sin valor por defecto del proyecto. La lista usual es {{ui:Tal como se soldó}}, {{ui:Rectificado a ras}}, {{ui:Pie de cordón pulido}} y {{ui:Martillado}}. En {{ui:Tratamientos de soldadura}}, en la pestaña, puede agregar los suyos (hasta 40) o quitar uno. Un tratamiento que se quita permanece en las soldaduras que ya lo tienen. {{ui:Lista habitual}} devuelve los cuatro.

## Electrodo o metal de aporte

El metal de aporte es el electrodo o el alambre de la soldadura, como E7018. Es un texto que usted da; DetailCraft nunca supone uno. Una soldadura de la que nadie dijo nada dice {{ui:Sin definir}}, y un renglón dice cuántas hay.

1. En la pestaña {{ui:Soldaduras}}, elija el {{ui:Electrodo / metal de aporte}} del proyecto. En la mayoría de los proyectos basta con eso.
2. Si el taller y la obra, o los filetes y las ranuras, usan distintos, marque {{ui:Taller y obra, filete y ranura por separado}} y elija cada uno.
3. Para una conexión, un ensamble soldado o una soldadura puesta a mano que sea distinta, selecciónela y elija su {{ui:Electrodo / metal de aporte}} en Propiedades. Varias conexiones o miembros seleccionados juntos toman la misma elección en un solo paso de deshacer.

Una soldadura puesta a mano toma el suyo o, si no tiene, el de su conexión, el de su ensamble o el del proyecto, en ese orden. La lista trae las clasificaciones AWS usuales. {{ui:Otro…}} acepta cualquier otro texto de hasta 40 letras y lo deja en la lista del proyecto. La lista admite 40 metales de aporte con algo propio.

DetailCraft avisa, sin cambiar nada, cuando la resistencia que se lee de la clasificación es:

- menor que la del metal de soldadura con la que se calculó una unión;
- menor que la que pide el acero de una soldadura de penetración completa, o más de un nivel por encima (AISC 360-22 J2);
- de un electrodo que no es de bajo hidrógeno, en un acero que solo se combina con esos (AWS D1.1:2020 Tabla 5.4).

Conoce A36, A500, A572 Gr 50, A588, A913 Gr 50 y A992. Cualquier otro acero, un electrodo inoxidable y una clasificación que no se puede leer dicen "sin verificar". Eso no es una aprobación.

Una copia de una conexión o de un miembro empieza sin metal de aporte propio. Si dos personas lo cambian por separado en el mismo proyecto, al unir las copias se pregunta cuál se conserva. El metal de aporte y el procedimiento de soldadura los aprueba un ingeniero, no esta lista.

## Varios a la vez

1. Seleccione dos o más conexiones, miembros soldados o ambos (Mayús+clic, o dibuje una ventana de selección).
2. En Propiedades, bajo el encabezado de calidad, elija la {{ui:Clase de ejecución}} o el {{ui:Tratamiento de soldadura}}. La elección se aplica a todos ellos y un solo deshacer la revierte.

Un campo muestra {{ui:Varios}} cuando los elementos seleccionados difieren; se deja como está hasta que elija un valor. {{ui:Predeterminado del proyecto}} quita de nuevo la clase propia de cada elemento. Un miembro representa a su ensamblaje soldado, y la elección propia de una conexión va antes que la de su ensamblaje. Los elementos seleccionados que no tienen soldaduras, como un empalme atornillado, se dejan fuera y se nombran en la línea de estado.

## La lista de soldaduras

{{ui:Exportar CSV}} y {{ui:Exportar JSON}} descargan una línea por soldadura: la marca del ensamblaje, las marcas de las piezas, el tipo, el tamaño, la longitud, la clase, el tratamiento, x, y, z y, para una soldadura de punto, su nombre. En la pestaña y en el archivo CSV, los tamaños, las longitudes y las posiciones siguen las unidades de los planos y listas elegidas en la configuración (milímetros, o pies y pulgadas a 1/16 pulg.); el archivo JSON va siempre en milímetros. Para una soldadura de filete, x, y, z es el punto medio de la parte soldada (la segunda pieza nombrada); para una soldadura de punto es el punto mismo. La columna que sigue es el metal de soldadura, un estimado: en un filete, su pierna al cuadrado entre 2 por su longitud; en una ranura con su bisel definido, según el bisel y la abertura de raíz; por 7850 kg/m³, sin sobremonta ni desperdicio. Una línea bajo la lista da el total y cuántas soldaduras no tienen estimado. La pestaña muestra las primeras 500 líneas; los archivos las incluyen todas. En el archivo JSON las claves están siempre en inglés. Después van las columnas para el reporte: el tamaño que cuenta y de qué es (el cateto de un filete, la garganta efectiva o el espesor de una soldadura de penetración completa), la parte más delgada y la más gruesa, los cordones ("2 x 742" son dos de 742 mm), si se hace en taller o en obra, la fase, el metal de aporte y el proceso. Los cordones van vacíos cuando solo se conoce la suma. Una soldadura entre dos ensambles dice obra, aunque no se haya marcado así.

:::note
Algunas longitudes no son las de las listas anteriores. Si compró o cobró con una lista anterior, hágala de nuevo y compare.

- Las piezas que usted unió con {{ui:Soldar en un solo ensamblaje}} se cuentan donde las dos se tocan, por cada lado que se suelda. Las listas anteriores tomaban la longitud de la pieza, tocara lo que tocara: un poste parado sobre una viga tenía la longitud del poste y no el contorno de su sección.
- Tres soldaduras de escaleras tienen ahora los dos lados y no uno: escalones con zancas, placas con vigas y cartelas con postes. La soldadura del puntal inclinado de una ménsula va alrededor de su corte.
:::

Las soldaduras de escaleras y barandales son valores de partida: el espesor de la pieza más delgada, 6 mm como máximo, redondeado hacia abajo al milímetro, no un cálculo. Una pieza de ellos que va al taller con un ensamblaje y no tiene soldadura en la lista, como una zanca con los escalones atornillados, se cuenta en una línea sobre la lista.

## El reporte de soldadura

{{ui:Reporte de soldadura…}}, en el menú {{ui:Más}} del grupo {{ui:Salida}}, o el botón de la pestaña {{ui:Soldaduras}}, abre una ventana que muestra el reporte según lo que elija. {{ui:PDF}} y {{ui:Excel}} lo guardan.

1. Elija qué soldaduras: todas, una fase, un ensamble, las de taller o las de obra, o {{ui:Solo lo seleccionado en el modelo}}. Cada página dice cuáles se tomaron.
2. Escriba el {{ui:Rendimiento (%)}} si su taller conoce el suyo.
3. Marque qué incluir: por tipo, tamaño y metal de aporte; metal depositado y por comprar; por ensamble; por fase; todas las soldaduras; lo que falta.

**Rendimiento.** De cada 100 kg de metal de aporte que se compran, solo una parte queda en la soldadura. El resto son colillas, escoria y salpicadura. DetailCraft usa 65 %, un valor típico, hasta que usted dé otro: un por ciento entero o medio de 10 a 100. Se guarda con el proyecto, y el reporte dice qué valor usó y de dónde salió. En la pestaña {{ui:Soldaduras}}, un metal de aporte puede tener el suyo, por ejemplo 80 para un alambre sólido. Vea los datos del fabricante, o pese lo que su taller compra y lo que deposita.

En el archivo de Excel el rendimiento es una celda y lo que hay que comprar es una fórmula, así que ahí puede probar otro valor.

**Un ejemplo a mano.** Tres columnas W14x68. Una viga W16x36 va entre las dos primeras, con placas de extremo y filetes de 6 mm. Una viga W18x35 va entre las dos últimas; sus patines se sueldan en obra con penetración completa y las placas de su alma llevan filetes de 8 mm. Todo con E7018, al 65 %:

| Soldadura | Longitud | Metal depositado | Por comprar |
|---|---|---|---|
| Taller, filete de 6 mm, 2 placas de extremo | 2 x 1485.2 = 2970.4 mm | 6² / 2 x 2970.4 x 7850 / 10⁹ = 0.420 kg | 0.646 kg |
| Taller, filete de 8 mm, 2 placas, por ambos lados | 4 x 226 = 904 mm | 8² / 2 x 904 x 7850 / 10⁹ = 0.227 kg | 0.349 kg |
| Obra, penetración completa, 4 patines de 10.8 mm | 4 x 152.4 = 609.6 mm | según el bisel y la abertura de raíz de la unión: 0.589 kg | 0.906 kg |
| Total | 4484.0 mm | 1.236 kg | 1.901 kg |

Un metro de filete de 8 mm son 0.251 kg depositados y 0.386 kg por comprar.

**Qué cuenta y qué no.**

- El metal es la sección de la soldadura por su longitud y por 7850 kg/m³. No incluye el refuerzo, lo que sobresale de la cara. Un taller que deposita más de lo que pide el plano compra más.
- Una soldadura sin bisel, sin tamaño, o una ranura abocinada está en las longitudes y no en el metal, y el reporte dice cuántas son.
- Una pieza unida en un solo ensamble se mide donde toca la pieza principal: los dos lados de una placa de canto o de una pieza que va a lo largo de la otra, y todo el contorno en el extremo de un poste o bajo una placa de tapa. Donde toca otras piezas no se cuenta: ponga esas soldaduras a mano.
- Cuando las dos no se tocan a lo largo de una línea (a 5 mm todavía se tocan), o una se mete en el acero de la otra, no se cuenta soldadura, y lo dicen el reporte y las propiedades de la pieza. Una pieza rolada, doblada o formada no se mide: se toma el doble de su longitud, y también se dice. No se miran los destajes ni los agujeros de la otra pieza.
- Un filete con tamaño distinto en cada lado se dice como dos soldaduras, cada una con su tamaño y su longitud. Una soldadura de penetración parcial o de bisel abocinado puesta a mano se dice por su garganta, o por la profundidad del bisel cuando no tiene garganta.
- Una soldadura de ranura hecha por las dos caras es una sola longitud. Una soldadura de tapón dice cuántos tapones tiene.
- Lo que el modelo avisa de una soldadura puesta a mano está también en el reporte: contada dos veces, sin marcar como de obra, o no hecha porque sus piezas se separaron.
- Una soldadura entre dos ensambles se hace en obra y va una sola vez, en uno de los dos.
- Las soldaduras por puntos no están en ninguna de las dos cosas. Las piezas que van soldadas y no tienen soldadura en el modelo se nombran en {{ui:Lo que falta, y avisos}}.
- Las longitudes de escaleras, barandales y escalas marinas son las de sus valores de partida.

Para que el metal de aporte vaya en las notas de los planos de ensamble, márquelo en [Elegir qué más dicen los planos](topic:drawings#choose-what-else-the-sheets-say).

## Soldaduras de punto desde un archivo CSV

Las soldaduras de punto no se pueden deducir del modelo, así que se leen desde un archivo.

1. Cree un archivo CSV con un punto por línea: `x,y,z` y, si los quiere, `diameter` y `name`. La línea de encabezado es opcional; con ella, las columnas pueden ir en cualquier orden. Los signos de punto y coma o los tabuladores sirven de separador, y entonces también se lee la coma decimal.
2. En la pestaña {{ui:Soldaduras}}, fije {{ui:Ajustar dentro de (mm)}} (5 mm para empezar).
3. Presione {{ui:Importar soldaduras por puntos (CSV)…}} y elija el archivo.

Cada punto se mueve a la cara de la placa más cercana dentro de esa distancia. Las placas son las de las conexiones y las que usted coloca; los patines y almas propios de un miembro no cuentan como placas aquí. Un punto más lejos de toda placa se rechaza, igual que uno donde ya hay una soldadura de punto. Las líneas rechazadas se listan con el motivo.

Las soldaduras de punto se ven como pequeñas marcas rojas en la vista, se guardan en el modelo y son un paso de deshacer por archivo. Permanecen donde están cuando se mueven miembros o placas: quítelas y vuelva a leer el archivo después de ese cambio. {{ui:Eliminar todas las soldaduras por puntos}} las borra, y la x junto a una la quita.

Una versión anterior de DetailCraft abre el modelo sin las clases, los tratamientos, los metales de aporte ni las soldaduras de punto, y un archivo guardado por ella ya no los contiene.

## Véase también

[Revisar las soldaduras donde se unen los miembros](topic:weld-checks), [Abrir, guardar y exportar archivos](topic:files).
