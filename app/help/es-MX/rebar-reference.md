---
title: Referencia de varillas
summary: Tamaños de barra, dimensiones de ganchos, códigos de forma, longitudes de corte y columnas de la tabla de doblado que usa DetailCraft.
keywords: varilla, tamaños de barra, ganchos, diámetro de doblado, códigos de forma, longitud de corte, tabla de doblado, lista de barras, astm a615, aci 318
from: cdb0da53
---

## Tamaños de barra

De la Tabla 1 de ASTM A615/A615M (designaciones en unidades inglesas). Los milímetros y los kg/m son conversiones exactas de los valores publicados en pulgadas y lb/ft. Las listas muestran cada tamaño así, por ejemplo, «#5 (15.9 mm)».

| Barra | Diámetro (mm) | Masa (kg/m) | Área (mm²) | Diámetro interior de doblado | Pata de gancho de 90°, de exterior a exterior (mm) |
|---|---|---|---|---|---|
| #3 | 9.5 | 0.560 | 71 | 6 db | 152 |
| #4 | 12.7 | 0.994 | 129 | 6 db | 203 |
| #5 | 15.9 | 1.552 | 200 | 6 db | 254 |
| #6 | 19.1 | 2.235 | 284 | 6 db | 305 |
| #7 | 22.2 | 3.042 | 387 | 6 db | 356 |
| #8 | 25.4 | 3.973 | 510 | 6 db | 406 |
| #9 | 28.7 | 5.060 | 645 | 8 db | 487 |
| #10 | 32.3 | 6.404 | 819 | 8 db | 548 |
| #11 | 35.8 | 7.907 | 1006 | 8 db | 609 |

En [Configuración de DetailCraft](topic:settings) ({{ui:Varilla}}), los **Nombres de barra ASTM** pueden mostrar estas barras con sus nombres métricos blandos de A615M: #3 = #10, #4 = #13, #5 = #16, #6 = #19, #7 = #22, #8 = #25, #9 = #29, #10 = #32, #11 = #36 (las mismas barras; la Tabla 1 de ACI 315-99 incluye ambos).

### Barras métricas (BS 4449)

| Barra | Diámetro (mm) | kg/m | Radio mínimo de doblado r (mm) | Pata de gancho = proyección en extremo P (mm) |
|---|---|---|---|---|
| H8 | 8 | 0.395 | 16 | 115 |
| H10 | 10 | 0.617 | 20 | 120 |
| H12 | 12 | 0.888 | 24 | 125 |
| H16 | 16 | 1.578 | 32 | 130 |
| H20 | 20 | 2.466 | 70 | 190 |
| H25 | 25 | 3.853 | 87 | 240 |
| H32 | 32 | 6.313 | 112 | 305 |
| H40 | 40 | 9.865 | 140 | 380 |

La masa es la sección nominal por 7850 kg/m³. El radio y la proyección en extremo son los mínimos de BS 8666:2020 (su tabla de dimensiones mínimas; el diámetro de antes es 2r). Las zapatas con barras BS reciben patas de gancho de P y longitudes de corte según las fórmulas de BS 8666 de abajo. Elegir acero europeo en la configuración inicia nuevas zapatas con mallas H16 y barras de arranque H20 en concreto C30/37.

## Ganchos

Barras ASTM: ganchos estándar de 90° según la Tabla 25.3.1 de ACI 318-19: diámetro interior de doblado de 6 db para #3 a #8 y de 8 db para #9 a #11, con una extensión recta de 12 db después del doblez. La pata del gancho, medida de exterior a exterior, es igual a la mitad del diámetro de doblado + db + 12 db.

Si el gancho de una barra de malla no cabe en el peralte de la zapata dentro del recubrimiento, DetailCraft acorta la pata para que quepa y muestra una advertencia.

## Formas

Las barras de las parrillas y los arranques de una zapata usan tres de las formas de abajo: S, L y U. La tabla de doblado las imprime como códigos de DetailCraft, como tipos de ACI 315 o como códigos de forma de BS 8666: elija **Códigos de forma de la tabla de doblado** en [Configuración de DetailCraft](topic:settings) ({{ui:Varilla}}).

| Código | Forma | Dimensiones |
|---|---|---|
| S | Recta | A = longitud |
| L | Un doblez de 90° | A = pata principal, B = pata del gancho, ambas de exterior a exterior |
| U | Dos dobleces de 90° del mismo lado | A = tramo central, B y C = las dos patas, de exterior a exterior |
| T | Estribo cerrado con dos ganchos de 135° | A = ancho y B = altura, por fuera; C = el extremo recto del gancho |
| K | Cualquier otro doblez | A, B, C … = las ramas, de eje a eje, hasta donde se cortarían; una varilla colocada a mano puede dar a cada esquina su propio radio y puede salirse de un plano |

Estas cinco son las formas de una [varilla colocada a mano](topic:reinforced-concrete#bars-placed-by-hand-and-sets-along-a-path). Sus dobleces son los de la misma varilla en un elemento de concreto, y su longitud de corte se calcula igual. Una varilla colocada también puede tener [un gancho o una pieza en cada extremo, y quiebros](topic:reinforced-concrete#ends-cranks-flip-and-split); los ganchos y los quiebros suman a la longitud de corte.

Las barras de malla con {{ui:Ganchos en los extremos}} activado son U; si no, S. Las barras de arranque con {{ui:Gancho en la parte inferior}} activado son L; si no, S.

Los estribos y amarres cerrados de vigas y columnas son de forma T, o T90 cuando sus ganchos son de 90° en lugar de 135°: A y B son el ancho y el alto exteriores, C la cola recta del gancho. Los de un pedestal son iguales. Los estribos suplementarios, de un pedestal o de una columna, son de forma X: A el exterior sobre los dos ganchos, B la cola recta del gancho de 135°, C la del gancho de 90°. Con 135° en los dos extremos la forma es X135, y B y C son iguales; la tabla dice X135 con cualquier opción de códigos de forma, porque no es el número de ninguna norma.

Las varillas de columna dobladas hacia el traslape de una más angosta son de forma Z: A, B y C son el tramo de abajo, el inclinado y el de arriba, sobre el eje de la varilla de doblez a doblez, y D lo que el extremo se aparta de la línea del tramo de abajo, de eje a eje. La tabla dice Z con cualquier opción de códigos de forma, porque no se leyó su número en ninguna norma. Vea [Varillas de columna bajo una columna más angosta](topic:reinforced-concrete#column-bars-under-a-narrower-column).

| DetailCraft | BS 8666:2020 | ACI 315-99 (Fig. 10) |
|---|---|---|
| S | 00, L = A | sin número de tipo |
| L | 11, L = A + B − 0.5r − d | sin número de tipo: la figura no tiene barra con un solo gancho |
| U | 21, A y C las patas, B el tramo central: L = A + B + C − r − 2d | Tipo 2, ganchos A y G, recta B |

Con códigos de BS 8666 o ACI 315, las columnas A, B y C de la tabla siguen la nomenclatura de esa norma (el tramo central de una U es B).

## Longitud de corte

En barras BS 4449, la longitud de corte es la fórmula de BS 8666 del código de forma de la barra (arriba). En barras ASTM es la longitud exacta del eje de la barra: los tramos rectos más los dobleces como arcos de radio igual a la mitad del diámetro de doblado más la mitad del diámetro de la barra. No se calcula a partir de una tabla de descuentos por doblez, así que puede diferir en unos pocos milímetros de una tabla que sí los use.

Un estribo cerrado con ganchos de 135° (T), de w × h entre ejes, radio de doblez r al eje y cola recta t, mide 2(w + h) − 8r + 3πr + 2t: cuatro lados rectos, tres dobleces de 90°, dos de 135° que rodean la varilla de la esquina y dos colas. Las varillas BS 4449 de forma T también usan esta longitud. Ejemplo: 320 × 320 mm exteriores en #3 son 1426 mm.

## Disposición

- Malla inferior: las barras a lo largo de L forman la capa inferior, y las barras a lo largo de B descansan sobre ellas. Cada juego se reparte uniformemente en la zapata dentro del recubrimiento, con la separación que dé o menor, con al menos dos barras. En una zapata rectangular las cortas pueden ir [más juntas bajo la columna](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns).
- Parrilla superior: las barras a lo largo de L son la capa de arriba, las de B van debajo, con los ganchos hacia abajo.
- Barras de arranque: una retícula de barras a lo largo de L y de B, con las separaciones que dé, centrada en la zapata, apoyada en la malla y sobresaliendo por encima de la parte superior la proyección que dé. Cada gancho apunta hacia afuera.

## Verificaciones

| Verificación | Regla | Resultado |
|---|---|---|
| Espacio para las barras | El recubrimiento de ambos lados deja espacio para las barras | Se rechaza si no |
| Peralte para dos capas | El peralte menos dos recubrimientos aloja ambas capas de malla | Se rechaza si no |
| Barras de arranque caben | La retícula de arranque cabe dentro del recubrimiento | Se rechaza si no |
| Separación libre | Al menos el mayor de 25.4 mm y db (ACI 318-19 25.2.1; no se verifica el tamaño del agregado) | Advertencia |
| Peralte del gancho | La pata del gancho cabe en el peralte dentro del recubrimiento | Advertencia, pata acortada |
| Ganchos de arranque | Cada gancho queda fuera del recubrimiento, y dentro del concreto, en el lado hacia el que apunta | Advertencia |

## Traslapes en varillas largas

Una varilla más larga que el largo comercial se corta en piezas que se traslapan. La longitud de traslape es la del código: ACI 318-19 25.5.2.1 (clase A o clase B según la proporción de varillas traslapadas en una sección y el acero dispuesto) y EN 1992-1-1 8.7.3 (α6 según la proporción traslapada, de 1.0 a 1.5). Con el patrón escalonado se traslapa como máximo la mitad de las varillas en una sección, así que la longitud se calcula para esa proporción. Las piezas de distinta longitud reciben sus propias marcas de varilla, y la tabla pesa cada traslape. Véase "Dónde van los traslapes" en [Detallar concreto armado](topic:reinforced-concrete#where-the-laps-go).

## Columnas de la tabla de doblado

La pestaña {{ui:Tabla de doblado}} y su CSV tienen estas columnas: Marca de barra, Tamaño, Forma, A (mm), B (mm), C (mm), Cantidad, Longitud de corte (mm), Longitud total (m), Volumen (dm³), kg/m, Peso unitario (kg), Peso total (kg), Uso.

En un proyecto que escribe sus listas de varillas a la manera nueva siguen tres columnas: Elemento, Acero y Nota. La nota es para una varilla cuya forma no se puede decir con las tres dimensiones.

La columna de volumen y los totales por tamaño de varilla están en la versión de laboratorio. El volumen es el del acero de todas las varillas de una marca: el área de la varilla (de la tabla de varillas, o π d²/4 para un tamaño leído de un archivo que la tabla no tiene) por la longitud total. 1 dm³ es un litro, o 0.001 m³. Para las barras BS 4449, el volumen por 7850 kg/m³ da el peso; los pesos y áreas de ASTM son las cifras nominales publicadas, así que los dos difieren un poco.

Después de las varillas viene una línea de total por cada tamaño, del menor al mayor, con su cantidad, longitud total, volumen y peso, y luego el total general, que es la suma de esas líneas. Cada línea se redondea como se escribe, así que el total general puede diferir en 0.1 kg del peso de armado que muestra Propiedades. La hoja impresa de doblado muestra la misma columna de volumen y los mismos totales. Las piezas de extremo se listan en sus propias filas y no entran en los totales.
