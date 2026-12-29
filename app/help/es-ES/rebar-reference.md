---
title: Referencia de armadura
summary: Diámetros de barra, dimensiones de ganchos, códigos de forma, longitudes de corte y columnas de la tabla de doblado que usa DetailCraft.
keywords: armadura, diámetros de barra, ganchos, diámetro de doblado, códigos de forma, longitud de corte, tabla de doblado, lista de barras, astm a615, aci 318
from: cdb0da53
---

## Diámetros de barra

Según ASTM A615/A615M Tabla 1 (designaciones en unidades inglesas). Los milímetros y los kg/m son conversiones exactas de los valores publicados en pulgadas y lb/ft. Las listas muestran cada tamaño así, por ejemplo: "#5 (15.9 mm)".

| Barra | Diámetro (mm) | Masa (kg/m) | Área (mm²) | Diámetro interior de doblado | Patilla del gancho de 90°, de extremo a extremo (mm) |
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

En [Ajustes de DetailCraft](topic:settings) ({{ui:Armadura}}), **nombres de barra ASTM** puede mostrar estas barras con sus nombres métricos blandos A615M: #3 = #10, #4 = #13, #5 = #16, #6 = #19, #7 = #22, #8 = #25, #9 = #29, #10 = #32, #11 = #36 (las mismas barras; ACI 315-99 Tabla 1 recoge ambos).

### Barras métricas (BS 4449)

| Barra | Diámetro (mm) | kg/m | Radio mínimo de doblado r (mm) | Patilla del gancho = proyección en extremo P (mm) |
|---|---|---|---|---|
| H8 | 8 | 0.395 | 16 | 115 |
| H10 | 10 | 0.617 | 20 | 120 |
| H12 | 12 | 0.888 | 24 | 125 |
| H16 | 16 | 1.578 | 32 | 130 |
| H20 | 20 | 2.466 | 70 | 190 |
| H25 | 25 | 3.853 | 87 | 240 |
| H32 | 32 | 6.313 | 112 | 305 |
| H40 | 40 | 9.865 | 140 | 380 |

La masa es la sección nominal por 7850 kg/m³. El radio y la proyección en extremo son los mínimos de BS 8666:2020 (su tabla de dimensiones mínimas; el antiguo diámetro es 2r). Las zapatas con barras BS reciben patillas de P y longitudes de corte según las fórmulas de BS 8666 de abajo. Si elige acero europeo en los ajustes, las zapatas nuevas empiezan con parrillas H16 y barras de arranque H20 en hormigón C30/37.

## Ganchos

Barras ASTM: ganchos estándar de 90° de ACI 318-19 Tabla 25.3.1: diámetro interior de doblado de 6 db para #3 a #8 y de 8 db para #9 a #11, con una prolongación recta de 12 db después de la curva. La patilla del gancho, medida de extremo a extremo, es la mitad del diámetro de doblado + db + 12 db.

Si el gancho de una barra de parrilla no cabe en el canto de la zapata dentro del recubrimiento, DetailCraft acorta la patilla para que quepa y muestra una advertencia.

## Formas

Las barras de las parrillas y los arranques de una zapata usan tres de las formas de abajo: S, L y U. La tabla de doblado las imprime con los códigos de DetailCraft, como tipos de ACI 315 o como códigos de forma de BS 8666: elija **Códigos de forma de la tabla de doblado** en [Ajustes de DetailCraft](topic:settings) ({{ui:Armadura}}).

| Código | Forma | Dimensiones |
|---|---|---|
| S | Recta | A = longitud |
| L | Una curva de 90° | A = pierna principal, B = pierna del gancho, ambas de extremo a extremo |
| U | Dos curvas de 90° hacia el mismo lado | A = central, B y C = las dos patillas, de extremo a extremo |
| T | Cerco cerrado con dos ganchos de 135° | A = anchura y B = altura, por fuera; C = el extremo recto del gancho |
| K | Cualquier otro doblez | A, B, C … = las ramas, de eje a eje, hasta donde se cortarían; una barra colocada a mano puede dar a cada esquina su propio radio y puede salirse de un plano |

Estas cinco son las formas de una [barra colocada a mano](topic:reinforced-concrete#bars-placed-by-hand-and-sets-along-a-path). Sus dobleces son los de la misma barra en un elemento de hormigón, y su longitud de corte se calcula igual. Una barra colocada también puede tener [un gancho o una pieza en cada extremo, y quiebros](topic:reinforced-concrete#ends-cranks-flip-and-split); los ganchos y los quiebros suman a la longitud de corte.

Las barras de parrilla con {{ui:Ganchos en los extremos}} activado son U; sin él, son S. Las barras de arranque con {{ui:Gancho en la parte inferior}} activado son L; sin él, son S.

Los estribos y cercos cerrados de vigas y pilares son de forma T, o T90 cuando sus ganchos son de 90° en lugar de 135°: A y B son el ancho y el alto exteriores, C la cola recta del gancho. Los de un pedestal son iguales. Las horquillas de un pedestal y los cercos suplementarios de un pilar son de forma X: A el exterior sobre los dos ganchos, B la cola recta del gancho de 135°, C la del gancho de 90°. Con 135° en los dos extremos la forma es X135, y B y C son iguales; la tabla dice X135 con cualquier opción de códigos de forma, porque no es el número de ninguna norma.

Las barras de pilar dobladas hacia el solape de uno más estrecho son de forma Z: A, B y C son el tramo de abajo, el inclinado y el de arriba, sobre el eje de la barra de doblado a doblado, y D lo que el extremo se aparta de la línea del tramo de abajo, de eje a eje. La tabla dice Z con cualquier opción de códigos de forma, porque no se leyó su número en ninguna norma. Consulte [Barras de pilar bajo un pilar más estrecho](topic:reinforced-concrete#column-bars-under-a-narrower-column).

| DetailCraft | BS 8666:2020 | ACI 315-99 (Fig. 10) |
|---|---|---|
| S | 00, L = A | sin número de tipo |
| L | 11, L = A + B − 0.5r − d | sin número de tipo: la figura no tiene barras con un solo gancho |
| U | 21, A y C las patillas, B la central: L = A + B + C − r − 2d | Tipo 2, ganchos A y G, recta B |

Con los códigos BS 8666 o ACI 315, las columnas A, B y C de la tabla siguen la notación de esa norma (la central de una U es B).

## Longitud de corte

Para barras BS 4449, la longitud de corte es la fórmula de BS 8666 del código de forma de la barra (arriba). Para barras ASTM es la longitud exacta del eje de la barra: los tramos rectos más las curvas como arcos de medio diámetro de doblado más medio diámetro de la barra. No se calcula a partir de una tabla de descuentos por doblado, así que puede diferir unos pocos milímetros de una tabla que sí los use.

Un cerco cerrado con ganchos de 135° (T), de w × h entre ejes, radio de doblado r al eje y cola recta t, mide 2(w + h) − 8r + 3πr + 2t: cuatro lados rectos, tres dobleces de 90°, dos de 135° que rodean la barra de la esquina y dos colas. Las barras BS 4449 de forma T también usan esta longitud. Ejemplo: 320 × 320 mm exteriores en #3 son 1426 mm.

## Disposición

- Parrilla inferior: las barras a lo largo de L forman la capa inferior, y las barras a lo largo de B descansan sobre ellas. Cada conjunto se reparte de forma uniforme por la zapata dentro del recubrimiento, a la separación indicada o menor, con al menos dos barras. En una zapata rectangular las cortas pueden ir [más juntas bajo el pilar](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns).
- Parrilla superior: las barras a lo largo de L son la capa de arriba, las de B van debajo, con los ganchos hacia abajo.
- Barras de arranque: una malla de barras a lo largo de L y a lo largo de B, a las separaciones indicadas, centrada en la zapata, apoyada en la parrilla y sobresaliendo por encima de la cara superior la proyección indicada. Cada gancho apunta hacia fuera.

## Comprobaciones

| Comprobación | Regla | Resultado |
|---|---|---|
| Espacio para las barras | El recubrimiento a ambos lados deja espacio para las barras | Rechazado si no |
| Canto para dos capas | El canto menos dos recubrimientos aloja ambas capas de la parrilla | Rechazado si no |
| Ajuste de los arranques | La malla de arranque cabe dentro del recubrimiento | Rechazado si no |
| Separación libre | Al menos el mayor entre 25.4 mm y db (ACI 318-19 25.2.1; no se comprueba el tamaño del árido) | Advertencia |
| Canto del gancho | La pierna del gancho cabe en el canto dentro del recubrimiento | Advertencia, pierna acortada |
| Ganchos de arranque | Cada gancho queda fuera del recubrimiento, y dentro del hormigón, en el lado hacia el que apunta | Advertencia |

## Solapes en barras largas

Una barra más larga que la longitud comercial se corta en piezas que se solapan. La longitud de solape es la del código: ACI 318-19 25.5.2.1 (clase A o clase B según la proporción de barras solapadas en una sección y el acero dispuesto) y EN 1992-1-1 8.7.3 (α6 según la proporción solapada, de 1.0 a 1.5). Con el patrón escalonado se solapa como máximo la mitad de las barras en una sección, así que la longitud se calcula para esa proporción. Las piezas de distinta longitud reciben sus propias marcas de barra, y la tabla pesa cada solape. Véase "Dónde van los solapes" en [Detallar hormigón armado](topic:reinforced-concrete#where-the-laps-go).

## Columnas de la tabla de doblado

La pestaña {{ui:Tabla de doblado}} y su CSV tienen estas columnas: Marca de barra, Tamaño, Forma, A (mm), B (mm), C (mm), Cantidad, Longitud de corte (mm), Longitud total (m), Volumen (dm³), kg/m, Peso unitario (kg), Peso total (kg) y Utilizada para.

En un proyecto que escribe sus listas de barras a la manera nueva siguen tres columnas: Elemento, Acero y Nota. La nota es para una barra cuya forma no se puede decir con las tres dimensiones.

La columna de volumen y los totales por tamaño de barra están en la versión de laboratorio. El volumen es el del acero de todas las barras de una marca: el área de la barra (de la tabla de barras, o π d²/4 para un tamaño leído de un archivo que la tabla no tiene) por la longitud total. 1 dm³ es un litro, o 0.001 m³. Para las barras BS 4449, el volumen por 7850 kg/m³ da el peso; los pesos y áreas de ASTM son las cifras nominales publicadas, así que los dos difieren un poco.

Después de las barras viene una línea de total por cada tamaño, del menor al mayor, con su cantidad, longitud total, volumen y peso, y luego el total general, que es la suma de esas líneas. Cada línea se redondea como se escribe, así que el total general puede diferir en 0.1 kg del peso de armado que muestra Propiedades. La hoja impresa de doblado muestra la misma columna de volumen y los mismos totales. Las piezas de extremo se listan en sus propias filas y no entran en los totales.
