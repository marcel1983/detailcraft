---
title: Refuerce una columna rectangular de concreto
summary: Un ejemplo resuelto de detallado de una columna rectangular de concreto en DetailCraft: colóquela, dele varillas longitudinales y amarres, lea las revisiones, el traslape encima y las marcas de varilla, y dibuje su hoja de taller.
keywords: columna de concreto, columna rectangular, refuerzo de columna, varillas longitudinales, varillas verticales, amarres, estribos, ganchos, estribos suplementarios, amarres transversales, traslape, empalme, varillas de arranque, cuantía de acero de columna, 1 por ciento, 8 por ciento, separación de amarres, ACI 318-19 25.7.2, EN 1992-1-1 9.5, plano de taller, marcas de varilla, 8C1, 3C2
from: 8930b50c
---

Este tema toma una columna cuadrada desde cero hasta un detalle revisado, dibujado y listado. Las reglas generales para vigas, losas y muros están en [Detallar concreto reforzado](topic:reinforced-concrete); esta es la parte de la columna, con números que usted puede reproducir.

:::warning
DetailCraft detalla las varillas que usted le da. No las diseña. Las varillas de abajo son valores iniciales para el ejemplo, no una recomendación: el ingeniero responsable elige el tamaño, el número y la separación.
:::

## Qué es una columna aquí

Una columna rectangular tiene un ancho (a lo largo de su x local) y un peralte transversal (a lo largo de su y local), un recubrimiento libre hasta los amarres, varillas longitudinales en cada cara y amarres cerrados. Al rotarla, gira todo el conjunto; las caras siguen siendo "cara de ancho" y "cara de peralte".

- Las varillas longitudinales se dan como el número en una cara de ancho y el número en una cara de peralte. Las varillas de esquina cuentan en ambas, así que 3 y 3 dan 8 varillas; 4 y 4 dan 12.
- Los amarres son rectángulos cerrados con dos ganchos en una esquina, de 135° o 90°, doblados alrededor de la varilla de esa esquina. El primer amarre está a una distancia fija sobre el piso (y bajo el siguiente), las zonas de extremo tienen una separación más cerrada, y el centro, una más abierta.
- Qué hacen las varillas en la parte superior: continuar y traslapar con las varillas de arriba, doblarse hacia adentro con ganchos de 90° en el piso, o terminar bajo la parte superior.

## La columna de ejemplo

Una columna de 400 × 400 mm, 3600 mm entre el piso de arriba y el de abajo, varillas longitudinales #8, amarres #3, recubrimiento libre de 40 mm, f'c 28 MPa, fy 420 MPa, ACI 318-19, interior.

1. Abra la pestaña {{ui:Concreto}} y defina los ejes y niveles sobre los que se apoya la columna (panel izquierdo).
2. En {{ui:Agregar por ejes}}, elija {{ui:Columna de concreto}}, seleccione la intersección de ejes y los dos niveles, defina {{ui:Ancho (mm)}} y {{ui:Peralte transversal (mm)}} en 400, y elija {{ui:Agregar}}.
3. En el panel {{ui:Propiedades}} defina:
   - {{ui:Recubrimiento libre (mm)}} 40;
   - {{ui:Varillas longitudinales}} #8, {{ui:Varillas en una cara de ancho}} 3, {{ui:Varillas en una cara de peralte}} 3;
   - {{ui:Amarres}} #3, {{ui:Ganchos}} 135°, {{ui:Separación entre (mm)}} 300, {{ui:Longitud de la zona de extremo (mm)}} 600, {{ui:Separación en las zonas de extremo (mm)}} 150, {{ui:El primero desde la cara (mm)}} 50;
   - {{ui:Varillas en la parte superior}} {{ui:Continuar y traslapar con las varillas de arriba}}.

Cada cambio es un paso de deshacer.

### Lo que obtiene

| Parte | Resultado |
|---|---|
| Varillas longitudinales | 8 varillas #8 (un anillo de 3 × 3), cada una de 4375 mm de largo: la columna de 3600 mm más un traslape de 775 mm encima |
| Traslape | 757 mm necesarios para un traslape a compresión (ACI 318-19 25.5.5.1, fy 420), 775 mm dados: la necesidad redondeada al siguiente múltiplo de 25 mm |
| Amarres | 17 amarres #3, cada uno con una longitud de corte de unos 1426 mm, con separación de 150 mm en las dos zonas de extremo de 600 mm y de 300 mm entre ellas |
| Cuantía de acero | 2.5 % de la sección bruta (límites de 1 % a 8 %, ACI 318-19 10.6.1.1) |
| Separación libre de las varillas | 112 mm (se necesitan al menos 40 mm, ACI 318-19 25.2.3) |
| Separación de amarres | 300 mm (permitido 400 mm: lo menor de 16 diámetros de varilla, 48 diámetros de amarre y el lado menor, ACI 318-19 25.7.2.1) |
| Tamaño de amarre | #3 (permitido hasta 9.5 mm, ACI 318-19 25.7.2.2) |

Todos estos están en la lista de {{ui:Verificaciones}} del elemento; el traslape también está en {{ui:Traslapes y anclaje}}.

## Estribos suplementarios

Con un solo amarre perimetral, solo se sostienen las varillas de esquina. Con 3 varillas en una cara, como arriba, es suficiente. Con 4 o más varillas en una cara no lo es según ACI 318-19, y DetailCraft nombra las varillas que ningún estribo sujeta ({{ui:Verificaciones}} y Problemas).

{{ui:Estribos suplementarios}}, en el panel {{ui:Propiedades}}, tiene las opciones:

- {{ui:suplementarios, según la regla}}: uno en una de cada dos varillas, o en todas cuando están a más de 150 mm libres; con EN 1992-1-1, donde esa norma los pide (las reglas están más abajo);
- {{ui:suplementarios, en todas las varillas}};
- {{ui:suplementarios, yo elijo las varillas}}: haga clic en las varillas de la sección pequeña, o marque sus números debajo;
- {{ui:otros estribos cerrados, yo elijo las varillas}}: vea [Otros estribos cerrados](topic:concrete-column-reinforcement#further-closed-ties).

Un estribo suplementario tiene un gancho de 135° en un extremo y uno de 90° en el otro, y rodea el estribo y las varillas de las dos caras. En el estribo siguiente va volteado. {{ui:Gancho de 135° en los dos extremos}} los hace iguales; la lista llama entonces X135 a la forma, en lugar de X. Van en cada estribo, justo debajo, o encima al pie de la columna, donde no hay lugar abajo. Cuando las varillas están tan cerca que los ganchos de dos vecinos se tocarían, van en dos capas.

Cuando las varillas llevan gancho arriba, los suplementarios de los últimos estribos van debajo de los dobleces, porque ahí las varillas se apartan de la cara del estribo. Si los estribos están tan juntos que no queda lugar debajo de los dobleces, los de más arriba no llevan suplementarios: la línea bajo la opción y un problema dicen cuántos.

La línea bajo la opción dice cuántas varillas están sujetas. Un estribo suplementario que no cabe en el recubrimiento, o que chocaría con una varilla o con otro, se dibuja y se lista, pero sus varillas no cuentan como sujetas y un problema dice por qué. Aparecen en la vista 3D, en la sección de la hoja de taller con su marca, en la tabla de doblado, en los pesos y en el archivo IFC.

Las columnas que ya estaban en un proyecto no los tienen hasta que usted los elija. En un proyecto nuevo, las columnas puestas con {{ui:Agregar por ejes}} empiezan con los de la regla; {{ui:Estribos suplementarios de las columnas nuevas}}, en los ajustes de la pestaña {{ui:Concreto}}, lo cambia.

Las reglas, que {{ui:Verificaciones}} y Problemas señalan cuando no se cumplen:

- **ACI 318-19 25.7.2.3**: están sujetas todas las varillas de esquina y una de cada dos de las demás, y ninguna queda a más de 150 mm libres de una sujeta. Así, 4 o más varillas en una cara necesitan suplementarios, y 3 necesitan uno solo cuando la del medio está a más de 150 mm libres de las de esquina. Con más de 150 mm libres entre vecinas, se sujetan todas.
- **EN 1992-1-1 9.5.3 (6)**: ninguna varilla está a más de 150 mm de una sujeta. La cláusula habla de varillas en la zona comprimida; DetailCraft considera así todas las caras de la columna. Mide la distancia entre centros de varillas, la lectura más estricta. {{ui:suplementarios, según la regla}} pone los mínimos que la cumplen, repartidos por igual.

Los suplementarios de la regla se calculan de nuevo cuando cambian el tamaño o las varillas. Los que usted elige se quedan en las varillas que eligió, contadas desde la esquina donde empieza la cara; la elección parte de los que había. Un suplementario en una varilla de una cara de ancho cruza el peralte de la columna hasta la misma varilla de la otra cara; uno en una cara de peralte cruza el ancho. Todos son del tamaño de varilla de los estribos, con los ganchos de ACI 318-19 25.3.5 para las dos normas. En la tabla de doblado, A es la longitud de fuera a fuera, B la cola del gancho de 135° y C la cola del gancho de 90°.

En la columna del ejemplo, ponga {{ui:Varillas en una cara de ancho}} en 5 y ensanche la columna a 600 mm: con {{ui:suplementarios, según la regla}}, la varilla central de cada cara de ancho recibe un suplementario en los 17 estribos.

Los estribos transversales de un proyecto guardado con la versión 0.17 se leen como estos: donde la norma los pedía, según la regla; elegidos a mano, en las mismas varillas.

Para EN 1992-1-1, DetailCraft también revisa el tamaño de varilla (al menos 8 mm), el número de varillas (al menos 4), el área de acero (0.2 % a 4 % de la sección), la separación libre y la separación de los estribos (9.5.2 y 9.5.3).

## Otros estribos cerrados {#further-closed-ties}

Una columna alargada, de 300 × 800 mm por ejemplo, se amarra a menudo con dos o tres estribos cerrados en cada nivel: el exterior y otros dentro. Elija {{ui:otros estribos cerrados, yo elijo las varillas}} y haga clic en las varillas que deben sujetar sus esquinas.

Las varillas elegidas de un lado se toman de dos en dos, desde una esquina. Un estribo cerrado rodea cada par y lo que haya entre las dos, en ambas caras. Si son impares, la de en medio lleva un estribo suplementario. Así, 1, 2, 3 y 4 dan un estribo alrededor de 1 y 2 y otro alrededor de 3 y 4; 1, 2 y 3 dan uno alrededor de 1 y 3, y un suplementario en la 2. La sección pequeña los dibuja con cada clic.

Ejemplo: 300 × 800 mm, 40 mm de recubrimiento, estribos #3, seis varillas #6 en cada lado largo, elegidas de la 1 a la 4. En cada nivel hay dos estribos de 220 × 194 mm por fuera, de 973 mm de varilla cada uno, y todas las varillas quedan sujetas.

Llevan los ganchos del estribo exterior y van justo debajo de él, y los suplementarios debajo de ellos; al pie de la columna, donde no hay sitio abajo, todos van encima, y la hoja lo dice. Así, un nivel ocupa más alto que con solo suplementarios. Problemas avisa cuando dos niveles ya no caben uno sobre otro, y cuando un estribo no cabe alrededor de sus varillas; esas no cuentan como sujetas. Los pedestales tienen la misma opción.

Los estribos en rombo no se hacen: use suplementarios. Un proyecto con otros estribos cerrados no se abre en una versión que no los conoce, y ella lo dice.

## El traslape, la zapata y la columna de abajo

- Cuando **una zapata del modelo queda bajo la columna**, la columna se traslapa con las varillas de arranque de la zapata, y ese traslape también se revisa.
- Cuando **otra columna del modelo queda bajo ella**, se traslapa con las varillas de esa columna.
- Dé su propia {{ui:Longitud de traslape (mm, 0 = según se requiera)}} para sustituirla; una más corta de lo necesario es un problema y se marca con * en la tabla.
- Los traslapes a compresión se usan por defecto ({{ui:Traslape a compresión}} en la configuración); elija {{ui:Traslape a tensión}} cuando la columna pueda quedar en tensión.

## Columnas de marcos a momento {#columns-of-moment-frames}

El ingeniero dice si las columnas son parte de un marco ordinario, intermedio o especial a momento. El programa no puede saberlo y nunca lo elige. Dígalo para el proyecto en {{ui:Marco a momento del que son parte las columnas y las vigas (ACI 318, capítulo 18)}}, en la pestaña {{ui:Concreto}}, o para una columna en {{ui:Marco a momento}}, donde una columna también puede ser {{ui:no es parte del marco que resiste sismos}}. Decirlo no cambia ninguna varilla. Las revisiones de la columna miran entonces más cosas, todas medidas en las varillas como se dibujan:

| | Intermedio (18.4.3) | Especial (18.7) |
| --- | --- | --- |
| Zonas extremas, desde la cara de cada viga | lo mayor entre un sexto de la altura libre, el lado mayor y 450 mm | lo mismo |
| Estribos ahí | lo menor entre 8 diámetros de varilla, 200 mm y la mitad del lado menor (Grado 550: 6 y 150 mm) | lo menor entre un cuarto del lado menor, 6 diámetros de varilla (Grado 550: 5) y de 100 a 150 mm según la distancia entre varillas sujetas |
| Primer estribo | la mitad de esa separación | la mitad de esa separación |
| Estribos en el centro | según el cortante que resisten | 6 diámetros de varilla (5) y 150 mm |
| Varillas sujetas y cantidad de estribos | | no más de 350 mm entre varillas sujetas; el área de las ramas en los dos sentidos |
| Traslapes | en cualquier lugar | solo en la mitad central de la altura libre, como traslapes a tensión, con estribos juntos |
| Tamaño, concreto, cuantía y grosor de las varillas | | 300 mm y 0.4, 21 MPa, 6%, 1.25 longitudes de desarrollo en la mitad de la altura |

Algunos límites dependen de una fuerza. Mientras no dé {{ui:Mayor compresión axial con sismo, Pu (kN)}} o {{ui:Cortante que resisten los estribos, Vs (kN)}}, la revisión dice "no se verifica" y desde qué fuerza importa.

Nada se corrige solo. Lo hacen dos botones, y ambos dicen antes qué cambiaría, qué revisiones fallarían o cumplirían, y qué seguiría sin cumplir:

- {{ui:Poner estas zonas…}} cambia solo los estribos de la columna: sus ganchos, las zonas extremas, las separaciones y el primer estribo. Nunca agrega estribos suplementarios ni toma un estribo más grueso: eso lo elige el ingeniero. {{ui:Poner las zonas en todas las columnas…}} lo hace en todas las columnas de un marco intermedio o especial. Las zonas empiezan en las vigas solo donde {{ui:Estribos de columna dentro de los nudos con vigas}} está en {{ui:en todos los nudos}}; en un proyecto donde los estribos suben por la columna sin tomar en cuenta las vigas, las verificaciones lo dicen cuando ahí no cumple una zona, y cuando las zonas ya están bien escritas el botón ofrece cambiar ese ajuste.
- {{ui:Poner el traslape a media altura…}} es para marcos especiales. Las varillas de la columna empiezan más arriba ({{ui:Sus varillas empiezan, mm sobre el pie}}), y las de abajo, de una columna o de una zapata, suben hasta ellas. Dice que no donde el traslape no cabe. Un traslape en el piso nunca cumple en un marco especial.

Por ejemplo, una columna de 600 × 600 mm con 12 varillas #8, recubrimiento de 40 mm, f'c 28 MPa y 3000 mm libres en un marco especial necesita zonas extremas de 600 mm. Cuatro ramas de #3 cada 100 mm son 284 mm², menos que los 345 mm² necesarios; cuatro ramas de #4 sí bastan.

Cada hoja de un elemento de concreto, de una zapata y de la lista de varillas, la lista en la pantalla y sus archivos CSV dicen entonces qué marco se eligió y que el diseño es del ingeniero.

Los nudos sin estribos no van con un marco intermedio o especial: esa opción declara que el marco no es parte de lo que resiste sismos. La verificación de cada una de esas columnas falla entonces y dice qué elegir.

:::warning
No se verifica, y siempre se dice: el cortante que producen las resistencias de los extremos, que las columnas sean más resistentes que las vigas, los nudos, las columnas bajo muros que se interrumpen, y que el acero sea ASTM A706. En categoría sísmica D, E o F tampoco se verifica, para una columna de marco especial sobre una zapata: que sus estribos sigan dentro de la zapata donde está cerca de su borde (18.13.2.4), ni que los ganchos de sus varillas miren hacia el centro de la columna (18.13.2.3); los arranques se dibujan hacia afuera. Las vigas de estos marcos tienen [su propia parte](topic:reinforced-concrete#beams-of-moment-frames). Con el Eurocódigo 2 no se verifica nada de esto: estas reglas son de ACI 318. Donde no hay vigas en el modelo, se toma como libre toda la altura, y la revisión lo dice.
:::

## Marcas, listado y hoja de taller

Las varillas idénticas comparten una marca: las varillas longitudinales de la columna de arriba son 8C1, y sus amarres 17C2 (primero el número, luego la letra del tipo C de columna y el número consecutivo). Aparecen en la pestaña {{ui:Tabla de doblado}}, con la longitud de corte y el peso, y en el CSV de {{ui:Salida}} › {{ui:Más}} › {{ui:Doblado}}.

Elija {{ui:Plano de taller}} junto a la columna para obtener una hoja con la columna en elevación (cada varilla, su marca, las zonas de amarre y el traslape acotados) y una sección en el centro con los estribos y los suplementarios de un nivel, seguida de la hoja de doblado de varillas. Guarde {{ui:Esta hoja en PDF}}.

## Lo que esto no hace

- Columnas redondas y espirales, y columnas que no son rectangulares: no construidas.
- Estribos en rombo: no construidos. Del capítulo 18 de ACI 318 solo se revisa lo que dice la parte "Columnas de marcos a momento" de este tema; los ganchos sísmicos en los dos extremos de los estribos suplementarios los elige usted.
- Un traslape escalonado en el piso: allí todas las varillas se traslapan en una misma sección. Las varillas más largas que la longitud comercial pueden traslaparse a separaciones iguales, escalonadas o en las posiciones que usted elija: vea [Dónde van los traslapes](topic:reinforced-concrete#where-the-laps-go).
- Posiciones de traslape varilla por varilla: todas las varillas de una columna siguen un mismo patrón (pasos iguales, escalonado o las posiciones que usted escribe en {{ui:Traslapes de los grupos de barras}}). Las posiciones por varilla son solo para vigas.
- Si las varillas bastan para la carga: eso es el diseño del ingeniero.
