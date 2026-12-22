---
title: Lista de soldaduras, clase de ejecución y soldaduras puntuales
summary: Asigne al proyecto, a un conjunto o a una conexión una clase de ejecución y un tratamiento de soldadura, descargue la lista de soldaduras en CSV o JSON y lea soldaduras puntuales desde un archivo CSV de puntos.
keywords: soldadura, soldaduras, lista de soldaduras, clase de ejecución, EXC1, EXC2, EXC3, EXC4, tratamiento, esmerilada a ras, pie de soldadura repasado, martillada, calidad, inspección, exportar, CSV, JSON, soldadura puntual, soldaduras puntuales, importar puntos, soldadura por resistencia
from: b5242b1e
---

La pestaña {{ui:Soldaduras}} bajo la vista reúne lo que pide la comprobación de calidad de un fabricante sobre las soldaduras. {{ui:Lista de soldaduras y soldaduras por puntos}} en el menú {{ui:Más}} del grupo {{ui:Salida}} también la abre.

## Clase de ejecución

1. En la pestaña {{ui:Soldaduras}}, elija la {{ui:Clase de ejecución del proyecto}}: {{ui:Sin definir}}, EXC1, EXC2, EXC3 o EXC4.
2. Para una conexión que difiera, selecciónela y elija su {{ui:Clase de ejecución}} en Propiedades.
3. Para todo un conjunto soldado, seleccione su elemento principal y elija la clase bajo el encabezado con la marca del conjunto.

Una soldadura toma la clase de su conexión o, si no, la de su conjunto o, si no, la del proyecto. La elección de un conjunto se guarda con su pieza principal, así que permanece con la pieza cuando cambia la marca. Una copia de un elemento o conexión empieza sin elección propia.

:::note
La clase es una etiqueta escrita en la lista de soldaduras. DetailCraft no le aplica ninguna norma de ejecución: no cambia el tamaño de ninguna soldadura ni ninguna comprobación.
:::

## Tratamiento

{{ui:Tratamiento de soldadura}} funciona igual en una conexión o en un conjunto, sin valor por defecto del proyecto. La lista habitual es {{ui:Tal como soldada}}, {{ui:Rectificada a ras}}, {{ui:Pie de cordón pulido}} y {{ui:Martilleada}}. En {{ui:Tratamientos de soldadura}}, en la pestaña, puede añadir los suyos (hasta 40) o quitar uno. Un tratamiento que se quita permanece en las soldaduras que ya lo tienen. {{ui:Lista habitual}} devuelve los cuatro.

## Varios a la vez

1. Seleccione dos o más conexiones, elementos soldados o ambos (Mayús+clic, o dibuje una ventana de selección).
2. En Propiedades, bajo el encabezado de calidad, elija la {{ui:Clase de ejecución}} o el {{ui:Tratamiento de soldadura}}. La elección se fija en todos ellos y un solo deshacer la revierte.

Un campo muestra {{ui:Varios}} cuando los elementos seleccionados difieren; se deja como está hasta que elija un valor. {{ui:Predeterminado del proyecto}} quita de nuevo la clase propia de cada elemento. Un elemento representa a su conjunto soldado, y la elección propia de una conexión va antes que la de su conjunto. Los elementos seleccionados que no tienen soldaduras, como un empalme atornillado, se dejan fuera y se nombran en la línea de estado.

## La lista de soldaduras

{{ui:Exportar CSV}} y {{ui:Exportar JSON}} descargan una línea por soldadura: la marca del conjunto, las marcas de las piezas, el tipo, el tamaño, la longitud, la clase, el tratamiento, x, y, z y, para una soldadura puntual, su nombre. En la pestaña y en el archivo CSV, los tamaños, las longitudes y las posiciones siguen las unidades de los planos y listas elegidas en los ajustes (milímetros, o pies y pulgadas a 1/16 pulg.); el archivo JSON va siempre en milímetros. Para una soldadura en ángulo, x, y, z es el punto medio de la parte soldada (la segunda pieza nombrada); para una soldadura puntual es el punto mismo. La última columna es el metal de soldadura, un estimado: en una soldadura en ángulo, su cateto al cuadrado entre 2 por su longitud; en una soldadura a tope con su bisel definido, según el bisel y la abertura de raíz; por 7850 kg/m³, sin sobreespesor ni desperdicio. Una línea bajo la lista da el total y cuántas soldaduras no tienen estimado. La pestaña muestra las primeras 500 líneas; los archivos las incluyen todas. En el archivo JSON las claves están siempre en inglés.

Las soldaduras de escaleras y barandillas son valores de partida: el espesor de la pieza más delgada, 6 mm como máximo, redondeado a la baja al milímetro, no un cálculo. Una pieza de ellas que va al taller con un conjunto y no tiene soldadura en la lista, como una zanca con los peldaños atornillados, se cuenta en una línea sobre la lista.

## Soldaduras puntuales desde un archivo CSV

Las soldaduras puntuales no se pueden deducir del modelo, así que se leen desde un archivo.

1. Cree un archivo CSV con un punto por línea: `x,y,z` y, si los quiere, `diameter` y `name`. La línea de encabezado es opcional; con ella, las columnas pueden ir en cualquier orden. Los signos de punto y coma o los tabuladores sirven de separador, y entonces también se lee la coma decimal.
2. En la pestaña {{ui:Soldaduras}}, fije {{ui:Ajustar dentro de (mm)}} (5 mm para empezar).
3. Pulse {{ui:Importar soldaduras por puntos (CSV)…}} y elija el archivo.

Cada punto se mueve a la cara de la placa más cercana dentro de esa distancia. Las placas son las de las conexiones y las que usted coloca; las alas y almas propias de un elemento no cuentan como placas aquí. Un punto más lejos de toda placa se rechaza, igual que uno donde ya hay una soldadura puntual. Las líneas rechazadas se listan con el motivo.

Las soldaduras puntuales se ven como pequeñas marcas rojas en la vista, se guardan en el modelo y son un paso de deshacer por archivo. Permanecen donde están cuando se mueven elementos o placas: quítelas y vuelva a leer el archivo después de ese cambio. {{ui:Eliminar todas las soldaduras por puntos}} las borra, y la x junto a una la quita.

Una versión anterior de DetailCraft abre el modelo sin las clases, los tratamientos ni las soldaduras puntuales, y un archivo guardado por ella ya no los contiene.

## Véase también

[Comprobar las soldaduras donde se unen los miembros](topic:weld-checks), [Abrir, guardar y exportar archivos](topic:files).
