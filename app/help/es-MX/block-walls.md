---
title: Muros de block y tabique
summary: Dibuje un muro con dos clics y queda detallado por piezas: hiladas, piezas enteras, medias y cortadas, puertas y ventanas, los largos que no obligan a cortar, un plano con su elevación y una lista para comprar. Sin refuerzo y sin resistencia.
keywords: muro de block, muro de tabique, mampostería, block de concreto, tabique, tabicón, hilada, hiladas, cuatrapeado, juntas alineadas, junta corrida, mortero, junta, medio block, corte, desperdicio, largo modular, dintel, puerta, ventana, BLOCKWALL, BRICKWALL, MURODEBLOCK, LISTABLOCKS
from: 67a1eb82
---

{{ui:Muro de block o tabique}} está en {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Dibujo clásico}} puede escribir `MURODEBLOCK`, y `LISTABLOCKS` para las listas.

:::warning
Esto es **solo detalle y colocación**. No hay refuerzo definido: ni varillas, ni estribos, ni colado de celdas, ni castillos, ni dalas. No se revisan resistencia, estabilidad, dinteles, cimentación ni diseño sísmico. Eso le toca a un ingeniero.
:::

## Dibujar los muros

1. Elija la {{ui:Pieza}} y la altura. La primera vez el programa toma la primera pieza de su lista.
2. Haga clic donde empieza el muro y donde termina. Cada clic siguiente agrega un muro desde el final del anterior.
3. Presione Enter para terminar, o haga clic otra vez en el primer punto para cerrar la cadena. Backspace quita el último muro.

Cada muro es un paso de deshacer. En {{ui:Más}} están el nombre, el lado de la línea marcada, el desplante, las juntas, el aparejo, dónde empieza la hilada 1 y el desperdicio.

Las esquinas no se resuelven. Cada muro se cuenta por separado, así que donde se juntan dos muros las piezas de la esquina se cuentan en los dos. {{ui:Problemas}}, la lista y el plano lo dicen.

## A partir de un muro genérico

Seleccione un [muro genérico](topic:reinforced-concrete#generic-walls) recto de tipo {{ui:Mampostería}} con la parte superior a nivel, elija la pieza y presione {{ui:Detallar este muro}}. Se conservan sus extremos, lado, aberturas, nombre, grupo y fase. Su espesor pasa a ser el de la pieza, y se le avisa. Un solo deshacer devuelve el muro genérico.

## Las piezas

Las medidas de la lista son las de la pieza misma, sin la junta. Salvo los blocks de Estados Unidos son una **propuesta**: cambian de un fabricante a otro, así que verifíquelas en obra. Con {{ui:Otra medida…}} escribe largo, alto, espesor y de dónde sale la medida.

En pies y pulgadas los blocks de Estados Unidos aparecen primero, con juntas de 3/8 pulg.

## Largos sin piezas cortadas

El panel dice cuántas hiladas tiene el muro y cuántas piezas son enteras, medias y cortadas. Si es el largo lo que obliga a cortar, ofrece los largos más cercanos que no lo hacen y, a veces, una junta vertical un poco más ancha o más angosta. Un clic lo aplica. Nada cambia por sí solo.

También puede haber cortes por una abertura o por la parte de arriba. Cada abertura tiene botones que llevan su lado a una junta y su antepecho o su parte alta a una hilada.

## Puertas, ventanas y huecos

{{ui:Abertura, puerta o ventana}} funciona en estos muros como en los demás: haga clic en el muro. Arrastre los puntos de una abertura, o ábrala en el panel y escriba su lugar y su medida. Lo que queda sobre o bajo una abertura, si es muy bajo para una pieza cortada, se completa con mortero; {{ui:Problemas}} y el plano dicen dónde. Los dinteles no se hacen.

## El plano

Cada muro tiene una lámina en {{ui:Planos}}, MW-01, MW-02 y así:

- su elevación por hiladas, con las piezas cortadas rayadas y con letra;
- las plantas de las hiladas 1 y 2, con una flecha que indica desde dónde se ve la elevación;
- la cuenta de sus piezas, sus notas y las cotas de las aberturas.

Un muro largo o alto sigue en más láminas. En un papel chico la cuenta va en una lámina aparte.

## Las listas

La pestaña {{ui:Muros de block}} tiene los muros, las piezas cortadas con sus medidas y las piezas por comprar, de todos los muros, por muro o por fase, también en CSV. Están además en el libro con todas las listas.

- Cada pieza cortada cuenta como una entera, y cada media también. Lo que sobra de ellas no se aprovecha.
- El desperdicio y el mortero solo se cuentan si usted los escribe, y la lista dice cuándo el mortero incluye desperdicio. El mortero va en litros por metro cuadrado, según el fabricante de la pieza.
- Las piezas no están en ningún peso.

## Con el resto del programa

- Los muros se ven en 3D con una línea en cada hilada, y se pueden mover, copiar, agrupar, poner en fases y ocultar.
- Salen en el [archivo IFC](topic:ifc-export#what-is-in-the-file) y regresan de él como estaban.
- [Revisar por reglas](topic:clash-check#check-by-rules-with-other-trades) encuentra el acero que se mete en ellos.
- Un proyecto con estos muros [necesita esta versión de DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

Los muros curvos, los de parte superior inclinada y los divididos en dos no se hacen por piezas. Consulte [Lo que todavía no está disponible](topic:not-built-yet).
