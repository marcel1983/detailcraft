---
title: Armar un pilar rectangular de hormigón
summary: Ejemplo resuelto de detallado de un pilar rectangular de hormigón en DetailCraft: colóquelo, dele barras longitudinales y cercos, lea las comprobaciones, el solape encima y las marcas de barras, y dibuje su hoja de taller.
keywords: pilar de hormigón, pilar rectangular, armadura de pilar, barras longitudinales, barras verticales, cercos, estribos, cercos suplementarios, cercos transversales, empalme por solape, solape, barras de arranque, cuantía de pilar, 1 por ciento, 8 por ciento, separación de cercos, ACI 318-19 25.7.2, EN 1992-1-1 9.5, plano de taller, marcas de barras, 8C1, 3C2
from: 8930b50c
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

Con un solo cerco perimetral, solo quedan sujetas las barras de esquina. Con 3 barras en una cara, como arriba, es suficiente. Con 4 o más barras en una cara no lo es según ACI 318-19, y DetailCraft nombra las barras que ningún cerco sujeta ({{ui:Comprobaciones}} y Problemas).

{{ui:Cercos suplementarios}}, en el panel {{ui:Propiedades}}, tiene las opciones:

- {{ui:suplementarios, según la regla}}: uno en una de cada dos barras, o en todas cuando están a más de 150 mm libres; con EN 1992-1-1, donde esa norma los pide (las reglas están más abajo);
- {{ui:suplementarios, en todas las barras}};
- {{ui:suplementarios, yo elijo las barras}}: haga clic en las barras de la sección pequeña, o marque sus números debajo;
- {{ui:otros cercos cerrados, yo elijo las barras}}: véase [Otros cercos cerrados](topic:concrete-column-reinforcement#further-closed-ties).

Un cerco suplementario tiene un gancho de 135° en un extremo y uno de 90° en el otro, y rodea el cerco y las barras de las dos caras. En el cerco siguiente va girado. {{ui:Gancho de 135° en los dos extremos}} los hace iguales; la lista llama entonces X135 a la forma, en lugar de X. Van en cada cerco, justo debajo, o encima al pie del pilar, donde no hay sitio abajo. Cuando las barras están tan cerca que los ganchos de dos vecinos se tocarían, van en dos capas.

Cuando las barras llevan gancho arriba, los suplementarios de los últimos cercos van debajo de los dobleces, porque ahí las barras se apartan de la cara del cerco. Si los cercos están tan juntos que no queda sitio debajo de los dobleces, los de más arriba no llevan suplementarios: la línea bajo la opción y un problema dicen cuántos.

La línea bajo la opción dice cuántas barras están sujetas. Un cerco suplementario que no cabe en el recubrimiento, o que chocaría con una barra o con otro, se dibuja y se lista, pero sus barras no cuentan como sujetas y un problema dice por qué. Aparecen en la vista 3D, en la sección de la hoja de taller con su marca, en la tabla de doblado, en los pesos y en el archivo IFC.

Los pilares que ya estaban en un proyecto no los tienen hasta que usted los elija. En un proyecto nuevo, los pilares colocados con {{ui:Añadir por rejilla}} empiezan con los de la regla; {{ui:Cercos suplementarios de los pilares nuevos}}, en los ajustes de la pestaña {{ui:Hormigón}}, lo cambia.

Las reglas, que {{ui:Comprobaciones}} y Problemas señalan cuando no se cumplen:

- **ACI 318-19 25.7.2.3**: están sujetas todas las barras de esquina y una de cada dos de las demás, y ninguna queda a más de 150 mm libres de una sujeta. Así, 4 o más barras en una cara necesitan suplementarios, y 3 necesitan uno solo cuando la del medio está a más de 150 mm libres de las de esquina. Con más de 150 mm libres entre vecinas, se sujetan todas.
- **EN 1992-1-1 9.5.3 (6)**: ninguna barra está a más de 150 mm de una sujeta. La cláusula habla de barras en la zona comprimida; DetailCraft considera así todas las caras del pilar. Mide la distancia entre centros de barras, la lectura más estricta. {{ui:suplementarios, según la regla}} pone los mínimos que la cumplen, repartidos por igual.

Los suplementarios de la regla se calculan de nuevo cuando cambian el tamaño o las barras. Los que usted elige se quedan en las barras que eligió, contadas desde la esquina donde empieza la cara; la elección parte de los que había. Un suplementario en una barra de una cara de anchura cruza el canto del pilar hasta la misma barra de la otra cara; uno en una cara de canto cruza la anchura. Todos son del tamaño de barra de los cercos, con los ganchos de ACI 318-19 25.3.5 para las dos normas. En la tabla de doblado, A es la longitud de fuera a fuera, B la cola del gancho de 135° y C la cola del gancho de 90°.

En el pilar del ejemplo, ponga {{ui:Barras en una cara de anchura}} en 5 y ensanche el pilar a 600 mm: con {{ui:suplementarios, según la regla}}, la barra central de cada cara de anchura recibe un suplementario en los 17 cercos.

Los cercos transversales de un proyecto guardado con la versión 0.17 se leen como estos: donde la norma los pedía, según la regla; elegidos a mano, en las mismas barras.

Para EN 1992-1-1, DetailCraft también comprueba el tamaño de barra (al menos 8 mm), el número de barras (al menos 4), el área de acero (del 0.2 % al 4 % de la sección), la separación libre y la separación de cercos (9.5.2 y 9.5.3).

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

## Pilares de pórticos de momentos {#columns-of-moment-frames}

El ingeniero dice si los pilares forman parte de un pórtico ordinario, intermedio o especial de momentos. El programa no puede saberlo y nunca lo elige. Dígalo para el proyecto en {{ui:Pórtico de momentos del que forman parte los pilares y las vigas (ACI 318, capítulo 18)}}, en la pestaña {{ui:Hormigón}}, o para un pilar en {{ui:Pórtico de momentos}}, donde un pilar también puede ser {{ui:no forma parte del pórtico que resiste sismos}}. Decirlo no cambia ninguna barra. Las comprobaciones del pilar miran entonces más cosas, todas medidas en las barras como se dibujan:

| | Intermedio (18.4.3) | Especial (18.7) |
| --- | --- | --- |
| Zonas extremas, desde la cara de cada viga | lo mayor entre un sexto de la altura libre, el lado mayor y 450 mm | lo mismo |
| Cercos ahí | lo menor entre 8 diámetros de barra, 200 mm y la mitad del lado menor (Grado 550: 6 y 150 mm) | lo menor entre un cuarto del lado menor, 6 diámetros de barra (Grado 550: 5) y de 100 a 150 mm según la distancia entre barras sujetas |
| Primer cerco | la mitad de esa separación | la mitad de esa separación |
| Cercos en el centro | según el cortante que resisten | 6 diámetros de barra (5) y 150 mm |
| Barras sujetas y cantidad de cercos | | no más de 350 mm entre barras sujetas; el área de las ramas en los dos sentidos |
| Solapes | en cualquier lugar | solo en la mitad central de la altura libre, como solapes en tracción, con cercos juntos |
| Tamaño, hormigón, cuantía y grosor de las barras | | 300 mm y 0,4, 21 MPa, 6%, 1,25 longitudes de anclaje en la mitad de la altura |

Algunos límites dependen de una fuerza. Mientras no dé {{ui:Mayor compresión axial con sismo, Pu (kN)}} o {{ui:Cortante que resisten los cercos, Vs (kN)}}, la comprobación dice "no se comprueba" y desde qué fuerza importa.

Nada se corrige solo. Lo hacen dos botones, y ambos dicen antes qué cambiaría, qué comprobaciones fallarían o cumplirían, y qué seguiría sin cumplir:

- {{ui:Poner estas zonas…}} cambia solo los cercos del pilar: sus ganchos, las zonas extremas, las separaciones y el primer cerco. Nunca añade cercos suplementarios ni toma un cerco más grueso: eso lo elige el ingeniero. {{ui:Poner las zonas en todos los pilares…}} lo hace en todos los pilares de un pórtico intermedio o especial. Las zonas empiezan en las vigas solo donde {{ui:Cercos de pilar dentro de los nudos con vigas}} está en {{ui:en todos los nudos}}; en un proyecto donde los cercos suben por el pilar sin tener en cuenta las vigas, las comprobaciones lo dicen cuando ahí no cumple una zona, y cuando las zonas ya están bien escritas el botón ofrece cambiar ese ajuste.
- {{ui:Poner el solape a media altura…}} es para pórticos especiales. Las barras del pilar empiezan más arriba ({{ui:Sus barras empiezan, mm sobre el pie}}), y las de abajo, de un pilar o de una zapata, suben hasta ellas. Dice que no donde el solape no cabe. Un solape en el forjado nunca cumple en un pórtico especial.

Por ejemplo, un pilar de 600 × 600 mm con 12 barras #8, recubrimiento de 40 mm, f'c 28 MPa y 3000 mm libres en un pórtico especial necesita zonas extremas de 600 mm. Cuatro ramas de #3 cada 100 mm son 284 mm², menos que los 345 mm² necesarios; cuatro ramas de #4 sí bastan.

Cada hoja de un elemento de hormigón, de una zapata y de la lista de barras, la lista en la pantalla y sus archivos CSV dicen entonces qué pórtico se eligió y que el diseño es del ingeniero.

Los nudos sin cercos no van con un pórtico intermedio o especial: esa opción declara que el pórtico no es parte de lo que resiste sismos. La comprobación de cada uno de esos pilares falla entonces y dice qué elegir.

:::warning
No se comprueba, y siempre se dice: el cortante que producen las resistencias de los extremos, que los pilares sean más resistentes que las vigas, los nudos, los pilares bajo muros que se interrumpen, y que el acero sea ASTM A706. En categoría sísmica D, E o F tampoco se comprueba, para un pilar de pórtico especial sobre una zapata: que sus cercos sigan dentro de la zapata donde está cerca de su borde (18.13.2.4), ni que los ganchos de sus barras miren hacia el centro del pilar (18.13.2.3); las esperas se dibujan hacia fuera. Las vigas de estos pórticos tienen [su propia parte](topic:reinforced-concrete#beams-of-moment-frames). Con el Eurocódigo 2 no se comprueba nada de esto: estas reglas son de ACI 318. Donde no hay vigas en el modelo, se toma como libre toda la altura, y la comprobación lo dice.
:::

## Marcas, lista y hoja de taller

Las barras idénticas comparten una marca: las barras longitudinales del pilar de arriba son 8C1, y sus cercos, 17C2 (primero el número, luego la letra C de pilar y el número correlativo). Aparecen en la pestaña {{ui:Tabla de doblado}}, con la longitud de corte y el peso, y en el CSV de {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}}.

Elija {{ui:Plano de taller}} junto al pilar para obtener una hoja con el pilar en alzado (todas las barras, su marca, las zonas de cercos y el solape acotados) y una sección en el centro con los cercos y los suplementarios de un nivel, seguida de la hoja de doblado de barras. Guárdela con {{ui:Esta hoja en PDF}}.

## Lo que no hace esto

- Pilares redondos, espirales y pilares que no son rectangulares: no construidos.
- Cercos en rombo: no construidos. Del capítulo 18 de ACI 318 solo se comprueba lo que dice la parte "Pilares de pórticos de momentos" de este tema; los ganchos sísmicos en los dos extremos de los cercos suplementarios los elige usted.
- Un solape escalonado en el forjado: allí todas las barras se solapan en una misma sección. Las barras más largas que la longitud comercial pueden solaparse a separaciones iguales, escalonadas o en las posiciones que usted elija: véase [Dónde van los solapes](topic:reinforced-concrete#where-the-laps-go).
- Posiciones de solape barra a barra: todas las barras de un pilar siguen un mismo patrón (pasos iguales, escalonado o las posiciones que usted escribe en {{ui:Solapes de los grupos de barras}}). Las posiciones por barra son solo para vigas.
- Si las barras bastan para la carga: eso es el diseño del ingeniero.
