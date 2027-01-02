---
title: Muros de bloque y ladrillo
summary: Dibuje un muro con dos clics y queda detallado por piezas: hiladas, piezas enteras, medias y cortadas, puertas y ventanas, las longitudes que no obligan a cortar, un plano con su alzado y una lista para comprar; con pilares de atado y zunchos si los elige. Sin resistencia.
keywords: muro de bloque, muro de ladrillo, fábrica, albañilería, bloque de hormigón, ladrillo, hilada, hiladas, a matajunta, junta corrida, mortero, junta, medio bloque, corte, mermas, longitud modular, dintel, puerta, ventana, fábrica confinada, muro confinado, pilar de atado, zuncho, castillo, dala, NTC, CASTILLO, DALA, BLOCKWALL, BRICKWALL, MURODEBLOCK, LISTABLOCKS
from: 56bd1e33
---

{{ui:Muro de bloque o ladrillo}} está en {{ui:Colocar}} › {{ui:Más}}. En los menús de {{ui:Clásico de delineación}} puede escribir `MURODEBLOCK`, y `LISTABLOCKS` para las listas.

:::warning
Esto es **solo detalle y colocación**. Un muro solo de piezas no lleva barras ni relleno de celdas. No se comprueban resistencia, estabilidad, dinteles, cimentación ni sismo. Eso corresponde a un ingeniero.
:::

## Dibujar los muros

1. Elija la {{ui:Pieza}} y la altura. La primera vez el programa toma la primera pieza de su lista.
2. Pulse donde empieza el muro y donde termina. Cada pulsación siguiente añade un muro desde el final del anterior.
3. Pulse Intro para terminar, o pulse otra vez el primer punto para cerrar la cadena. Retroceso quita el último muro.

Cada muro es un paso de deshacer. En {{ui:Más}} están el nombre, el lado de la línea marcada, el arranque, las juntas, el aparejo, dónde empieza la hilada 1 y las mermas.

Las esquinas de muros solo de piezas no se resuelven. Cada muro se cuenta por separado, así que donde se encuentran dos muros las piezas de la esquina se cuentan en los dos. {{ui:Problemas}}, la lista y el plano lo dicen.

## A partir de un muro genérico

Seleccione un [muro genérico](topic:reinforced-concrete#generic-walls) recto de tipo {{ui:Fábrica de ladrillo o bloque}} con la parte superior a nivel, elija la pieza y pulse {{ui:Detallar este muro}}. Se conservan sus extremos, lado, huecos, nombre, grupo y fase. Su espesor pasa a ser el de la pieza, y se le avisa. Un solo deshacer devuelve el muro genérico.

## Las piezas

Las medidas de la lista son las de la pieza misma, sin la junta. Salvo los bloques de Estados Unidos son una **propuesta**: cambian de un fabricante a otro, así que compruébelas en obra. Con {{ui:Otra medida…}} escribe longitud, altura, espesor y de dónde sale la medida.

En pies y pulgadas los bloques de Estados Unidos aparecen primero, con juntas de 3/8 pulg.

## Longitudes sin piezas cortadas

El panel dice cuántas hiladas tiene el muro y cuántas piezas son enteras, medias y cortadas. Si es la longitud lo que obliga a cortar, ofrece las longitudes más cercanas que no lo hacen y, a veces, una junta vertical algo más ancha o más estrecha. Una pulsación la aplica. Nada cambia por sí solo.

También puede haber cortes por un hueco o por la parte de arriba. Cada hueco tiene botones que llevan su lado a una junta y su antepecho o su dintel a una hilada.

## Puertas, ventanas y huecos

{{ui:Hueco, puerta o ventana}} funciona en estos muros como en los demás: pulse el muro. Arrastre los puntos de un hueco, o ábralo en el panel y escriba su lugar y su medida. Lo que queda sobre o bajo un hueco, si es demasiado bajo para una pieza cortada, se completa con mortero; {{ui:Problemas}} y el plano dicen dónde. Los dinteles no se hacen.

## Pilares de atado y zunchos

Marque {{ui:Con pilares de atado y zunchos}} en el formulario o en el panel, y el muro pasa a ser confinado. Primero elige la clase de edificación y la medida y las barras de pilares y zunchos. En {{ui:Estribos, recubrimiento, solapes y pie}} está lo demás. Lo que deje vacío ahí se calcula. Quite la marca y el muro queda otra vez solo de piezas; cada cambio es un paso de deshacer.

El programa pone un pilar de atado en cada extremo, en los cruces, a los lados de los huecos que lo necesitan, y entre ellos donde la distancia lo pide. Los zunchos van al pie, arriba, y donde lo pide un hueco o la altura.

- **Con un clic.** {{ui:Pilar de atado o zuncho}} está en {{ui:Colocar}} › {{ui:Más}}, o escriba `CASTILLO`, o `DALA` para empezar con los zunchos. Haga clic en un muro para añadir uno, y en uno para quitarlo. El pilar que se quitó vuelve con un clic en su sitio. Los zunchos necesitan un alzado o la vista 3D.
- **Por número.** La lista de lugares del panel dice dónde está cada uno y por qué. Escriba un número para añadir o mover, o pulse {{ui:Quitar}}.

Un pilar de un extremo, de un cruce o de un hueco no se mueve: va con él. Donde se cruzan dos muros confinados hay un solo pilar para los dos, y quitarlo cambia los dos. Desde el panel de cualquiera de los dos se vuelve a poner.

El muro se compara con los mínimos de armado de la **NTC-Mampostería 2023** (Ciudad de México). {{ui:Problemas}} da el apartado de lo que no cumple y qué hacer. Los valores marcados como propuesta o de una sola fuente hay que confirmarlos. El texto leído no es la copia oficial, y ninguna comparación dice que el muro resista. El técnico responsable da la clase de edificación y cómo entran las barras en la cimentación.

Los planos añaden las secciones de cada tipo, los cruces, el pie y una tabla de tipos. Las listas añaden el hormigón y el encofrado, y las barras van en la lista de doblado.

## El plano

Cada muro tiene una hoja en {{ui:Planos}}, MW-01, MW-02 y así:

- su alzado por hiladas, con las piezas cortadas rayadas y con letra;
- las plantas de las hiladas 1 y 2, con una flecha que indica desde dónde se ve el alzado;
- el recuento de sus piezas, sus notas y las cotas de los huecos.

Un muro largo o alto sigue en más hojas. En un papel pequeño el recuento va en una hoja aparte.

## Las listas

La pestaña {{ui:Muros de bloque}} tiene los muros, las piezas cortadas con sus medidas y las piezas por comprar, de todos los muros, por muro o por fase, también en CSV. Están además en el libro con todas las listas.

- Cada pieza cortada cuenta como una entera, y cada media también. Lo que sobra de ellas no se aprovecha.
- Las mermas y el mortero solo se cuentan si usted los escribe, y la lista dice cuándo el mortero incluye mermas. El mortero va en litros por metro cuadrado, según el fabricante de la pieza.
- Las piezas no están en ningún peso.

## Con el resto del programa

- Los muros se ven en 3D con una línea en cada hilada, y se pueden mover, copiar, agrupar, poner en fases y ocultar.
- Salen en el [archivo IFC](topic:ifc-export#what-is-in-the-file) y vuelven de él como estaban.
- [Comprobar por reglas](topic:clash-check#check-by-rules-with-other-trades) encuentra el acero que se mete en ellos.
- Un proyecto con estos muros [necesita esta versión de DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

Los muros curvos, los de parte superior inclinada y los divididos en dos no se hacen por piezas. Consulte [Lo que todavía no está desarrollado](topic:not-built-yet).
