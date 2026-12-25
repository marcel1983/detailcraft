---
title: Armar un pilar rectangular de hormigón
summary: Ejemplo resuelto de detallado de un pilar rectangular de hormigón en DetailCraft: colóquelo, dele barras longitudinales y cercos, lea las comprobaciones, el solape encima y las marcas de barras, y dibuje su hoja de taller.
keywords: pilar de hormigón, pilar rectangular, armadura de pilar, barras longitudinales, barras verticales, cercos, estribos, cercos suplementarios, cercos transversales, empalme por solape, solape, barras de arranque, cuantía de pilar, 1 por ciento, 8 por ciento, separación de cercos, ACI 318-19 25.7.2, EN 1992-1-1 9.5, plano de taller, marcas de barras, 8C1, 3C2
from: 1028be7f
---

Este tema lleva un pilar cuadrado desde cero hasta un detalle comprobado, dibujado y con su lista de barras. Las reglas generales de vigas, losas y muros están en [Detallar hormigón armado](topic:reinforced-concrete); esto es la parte del pilar, con números que puede reproducir.

:::warning
DetailCraft detalla las barras que usted le da. No las diseña. Las barras de abajo son valores de partida para el ejemplo, no una recomendación: el ingeniero responsable elige el tamaño, el número y la separación.
:::

## Qué es un pilar aquí

Un pilar rectangular tiene un ancho (a lo largo de su x local) y un canto transversal (a lo largo de su y local), un recubrimiento libre hasta los cercos, barras longitudinales en cada cara y cercos cerrados. Al girarlo, gira todo el conjunto; las caras siguen siendo "cara de ancho" y "cara de canto".

- Las barras longitudinales se dan como el número en una cara de ancho y el número en una cara de canto. Las barras de esquina cuentan en ambas, así que 3 y 3 dan 8 barras; 4 y 4 dan 12.
- Los cercos son rectángulos cerrados con dos ganchos en una esquina, de 135° o de 90°, doblados alrededor de la barra de esa esquina. El primer cerco está a una distancia fija sobre el suelo (y bajo el siguiente); las zonas de extremo tienen una separación menor, y la zona central una mayor.
- Lo que hacen las barras en la parte superior: prolongarse y solaparse con las barras de encima, doblarse con ganchos de 90° hacia el forjado, o detenerse bajo la parte superior.

## El pilar trabajado

Un pilar de 400 × 400 mm, 3600 mm entre el forjado de arriba y el de abajo, barras longitudinales #8, cercos #3, 40 mm de recubrimiento libre, f'c 28 MPa, fy 420 MPa, ACI 318-19, interior.

1. Abra la pestaña {{ui:Hormigón}} y defina las líneas de rejilla y los niveles sobre los que se apoya el pilar (panel izquierdo).
2. En {{ui:Añadir por rejilla}}, elija {{ui:Pilar de hormigón}}, seleccione el nudo de rejilla y los dos niveles, ponga {{ui:Ancho (mm)}} y {{ui:Canto transversal (mm)}} en 400, y elija {{ui:Añadir}}.
3. En el panel {{ui:Propiedades}} establezca:
   - {{ui:Recubrimiento libre (mm)}} 40;
   - {{ui:Barras longitudinales}} #8, {{ui:Barras en una cara de anchura}} 3, {{ui:Barras en una cara de canto}} 3;
   - {{ui:Cercos}} #3, {{ui:Ganchos}} 135°, {{ui:Separación entre (mm)}} 300, {{ui:Longitud de la zona de extremo (mm)}} 600, {{ui:Separación en las zonas de extremo (mm)}} 150, {{ui:Primero desde la cara (mm)}} 50;
   - {{ui:Barras en la cabeza}} {{ui:Prolongadas y solapadas con las barras de arriba}}.

Cada cambio es un paso de deshacer.

### Lo que obtiene

| Parte | Resultado |
|---|---|
| Barras longitudinales | 8 barras #8 (un anillo de 3 × 3), cada una de 4375 mm: el pilar de 3600 mm más un solape de 775 mm encima |
| Solape | 757 mm necesarios para un solape a compresión (ACI 318-19 25.5.5.1, fy 420), 775 mm dispuestos: la necesidad redondeada al siguiente múltiplo de 25 mm |
| Cercos | 17 cercos #3, cada uno con una longitud de corte de unos 1426 mm, separados 150 mm en las dos zonas de extremo de 600 mm y 300 mm entre ellas |
| Cuantía | 2.5 % de la sección bruta (límites de 1 % a 8 %, ACI 318-19 10.6.1.1) |
| Separación libre de las barras | 112 mm (se necesitan al menos 40 mm, ACI 318-19 25.2.3) |
| Separación de cercos | 300 mm (permitido 400 mm: el menor de 16 diámetros de barra, 48 diámetros de cerco y el lado menor, ACI 318-19 25.7.2.1) |
| Tamaño de cerco | #3 (permitido hasta 9.5 mm, ACI 318-19 25.7.2.2) |

Todos estos valores están en la lista {{ui:Comprobaciones}} del elemento; el solape también está en {{ui:Solapes y anclajes}}.

## Cercos suplementarios

Con un solo cerco perimetral, solo quedan sujetas las barras de esquina. ACI 318-19 25.7.2.3 pide que la esquina de un cerco sujete una de cada dos barras, y que ninguna quede a más de 150 mm libres de una sujeta. Con 3 barras en una cara, como arriba, se cumple. Con 4 o más barras en una cara no se cumple, y DetailCraft nombra las barras que ningún cerco sujeta ({{ui:Comprobaciones}} y Problemas).

{{ui:Cercos suplementarios}}, en el panel {{ui:Propiedades}}, tiene las opciones:

- {{ui:suplementarios, según la regla}}: uno en una de cada dos barras, o en todas cuando están a más de 150 mm entre sí;
- {{ui:suplementarios, en todas las barras}};
- {{ui:suplementarios, yo elijo las barras}}: haga clic en las barras de la sección pequeña, o marque sus números debajo;
- {{ui:otros cercos cerrados, yo elijo las barras}}: véase [Otros cercos cerrados](topic:concrete-column-reinforcement#further-closed-ties).

Un cerco suplementario tiene un gancho de 135° en un extremo y uno de 90° en el otro, y rodea el cerco y las barras de las dos caras. En el cerco siguiente va girado. {{ui:Gancho de 135° en los dos extremos}} los hace iguales; la lista llama entonces X135 a la forma, en lugar de X. Van en cada cerco, justo debajo, o encima al pie del pilar, donde no hay sitio abajo. Cuando las barras están tan cerca que los ganchos de dos vecinos se tocarían, van en dos capas.

Cuando las barras llevan gancho arriba, los suplementarios de los últimos cercos van debajo de los dobleces, porque ahí las barras se apartan de la cara del cerco. Si los cercos están tan juntos que no queda sitio debajo de los dobleces, los de más arriba no llevan suplementarios: la línea bajo la opción y un problema dicen cuántos.

La línea bajo la opción dice cuántas barras están sujetas. Un cerco suplementario que no cabe en el recubrimiento, o que chocaría con una barra o con otro, se dibuja y se lista, pero sus barras no cuentan como sujetas y un problema dice por qué. Aparecen en la vista 3D, en la sección de la hoja de taller con su marca, en la tabla de doblado, en los pesos y en el archivo IFC.

Los pilares que ya estaban en un proyecto no los tienen hasta que usted los elija. En un proyecto nuevo, los pilares colocados con {{ui:Añadir por rejilla}} empiezan con los de la regla; {{ui:Cercos suplementarios de los pilares nuevos}}, en los ajustes de la pestaña {{ui:Hormigón}}, lo cambia. Con EN 1992-1-1 se dibujan y se listan, pero no se comprueba si las barras sujetas son suficientes.

Para EN 1992-1-1, DetailCraft comprueba el tamaño de barra (al menos 8 mm), el número de barras (al menos 4), el área de acero (del 0.2 % al 4 % de la sección), la separación libre y la separación de cercos (9.5.2 y 9.5.3).

## Otros cercos cerrados {#further-closed-ties}

Un pilar alargado, de 300 × 800 mm por ejemplo, se arma a menudo con dos o tres cercos cerrados en cada nivel: el exterior y otros dentro. Elija {{ui:otros cercos cerrados, yo elijo las barras}} y haga clic en las barras que deben sujetar sus esquinas.

Las barras elegidas de un lado se toman de dos en dos, desde una esquina. Un cerco cerrado rodea cada par y lo que haya entre las dos, en ambas caras. Si son impares, la del medio lleva un cerco suplementario. Así, 1, 2, 3 y 4 dan un cerco alrededor de 1 y 2 y otro alrededor de 3 y 4; 1, 2 y 3 dan uno alrededor de 1 y 3, y un suplementario en la 2. La sección pequeña los dibuja con cada clic.

Ejemplo: 300 × 800 mm, 40 mm de recubrimiento, cercos #3, seis barras #6 en cada lado largo, elegidas de la 1 a la 4. En cada nivel hay dos cercos de 220 × 194 mm por fuera, de 973 mm de barra cada uno, y todas las barras quedan sujetas.

Llevan los ganchos del cerco exterior y van justo debajo de él, y los suplementarios debajo de ellos; al pie del pilar, donde no hay sitio abajo, todos van encima, y la hoja lo dice. Así, un nivel ocupa más alto que con solo suplementarios. Problemas avisa cuando dos niveles ya no caben uno sobre otro, y cuando un cerco no cabe alrededor de sus barras; esas no cuentan como sujetas. Los pedestales tienen la misma opción.

Los cercos en rombo no se hacen: use suplementarios. Un proyecto con otros cercos cerrados no se abre en una versión que no los conoce, y ella lo dice.

## El solape, la zapata y el pilar inferior

- Cuando **una zapata del modelo está bajo el pilar**, el pilar se solapa con las barras de arranque de la zapata, y ese solape también se comprueba.
- Cuando **otro pilar del modelo está bajo él**, se solapa con las barras de ese pilar.
- Introduzca su propia {{ui:Longitud de solape (mm, 0 = según necesidad)}} para anularlo; uno menor que el necesario es un problema y se marca con * en la tabla.
- Por defecto se usan solapes a compresión ({{ui:Solape a compresión}} en los ajustes); elija {{ui:Solape a tracción}} cuando el pilar pueda estar en tracción.

## Marcas, lista y hoja de taller

Las barras idénticas comparten una marca: las barras longitudinales del pilar de arriba son 8C1, y sus cercos, 17C2 (primero el número, luego la letra C de pilar y el número correlativo). Aparecen en la pestaña {{ui:Tabla de doblado}}, con la longitud de corte y el peso, y en el CSV de {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}}.

Elija {{ui:Plano de taller}} junto al pilar para obtener una hoja con el pilar en alzado (todas las barras, su marca, las zonas de cercos y el solape acotados) y una sección en el centro con los cercos y los suplementarios de un nivel, seguida de la hoja de doblado de barras. Guárdela con {{ui:Esta hoja en PDF}}.

## Lo que no hace esto

- Pilares redondos, espirales y pilares que no son rectangulares: no construidos.
- Cercos en rombo y detallado sísmico (ACI 318-19 capítulo 18): no construidos. Eso incluye la separación y los ganchos que el capítulo 18 pide a los cercos suplementarios.
- Un solape escalonado en el forjado: allí todas las barras se solapan en una misma sección. Las barras más largas que la longitud comercial pueden solaparse a separaciones iguales, escalonadas o en las posiciones que usted elija: véase [Dónde van los solapes](topic:reinforced-concrete#where-the-laps-go).
- Si las barras bastan para la carga: eso es el diseño del ingeniero.
