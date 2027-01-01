---
title: Chapa colaborante bajo una losa o chapa en una cubierta
summary: Pulse una losa de hormigón y su chapa colaborante se coloca sobre las vigas que tiene debajo, cortada en los bordes y huecos de la losa, y contada. Se tiene en cuenta el hormigón de los valles, y cada planta tiene su plano de chapa.
keywords: chapa colaborante, forjado colaborante, forjado mixto, chapa grecada, chapa de cubierta, losa mixta, nervios, valles, valle, hormigón sobre la chapa, LOSACERO, STUDRIBS, POURSTOP, conectores, remate de borde, STEELDECK, steel deck, steeldeck, 1.5 x 6, 2 x 12, 3 x 12, losacero 25, tipo B, tipo N, punto de soldadura, 36/4, solape lateral, plano de chapa
from: c6a0206b
---

{{ui:Chapa colaborante}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. El panel de una losa tiene el botón {{ui:Chapa bajo esta losa}}. En los menús de {{ui:Clásico de delineación}} puede escribir `STEELDECK`, `STUDRIBS` y `POURSTOP`.

:::warning
La chapa se distribuye, se dibuja y se cuenta. **No se comprueba**: luz, apuntalamiento, resistencia de chapa, losa y vigas, diafragma, succión, huecos y fuego corresponden a un ingeniero.
:::

## Colocar la chapa bajo una losa

1. Inicie la orden y pulse una losa. Pulse más losas para hacerlas juntas; un segundo clic suelta la losa.
2. Las chapas se ven enseguida. Elija la forma, el calibre y el sentido. {{ui:Girar los nervios}} los gira un cuarto de vuelta. El programa propone los nervios cruzados a las vigas que hay.
3. Mire {{ui:Canto de la losa}}. La línea de debajo dice cuánto hormigón hay sobre la chapa. Si cambia el canto, la cara inferior se queda sobre las vigas y la superior sube o baja.
4. Pulse {{ui:Colocar las chapas}} o Intro. Todo se deshace en un solo paso, también el canto nuevo.

La chapa sigue a su losa. Cambie el contorno, el canto o los huecos de la losa, o mueva una viga, y las chapas se colocan de nuevo. Bajo hormigón las chapas van a tope sobre una viga, sin solape.

## Formas y calibres

Las formas que se agarran al hormigón están primero en la lista. B y N son formas de cubierta: bajo una losa solo sirven de encofrado.

De algunas formas ningún documento público da todas las medidas. Para Losacero 25 escriba el espesor y el ancho medio del valle según el documento del proveedor. Mientras tanto el hormigón se cuenta macizo, y el programa lo dice.

Lo que deje vacío queda como **no indicado** en las listas y los dibujos. Nada se rellena por usted.

## Fijación, huecos y línea de arranque

Están plegados. El título de cada uno muestra lo que tiene ahora.

- {{ui:Fijación}}: la fijación en los apoyos, su patrón, y la de los solapes laterales con su separación. Sin ellas el plano dice que la fijación no está indicada.
- {{ui:Huecos}}: son los de la losa. Diga qué se hace en cada uno: nada, una chapa lisa, barras adicionales o un marco de acero. Es una nota para el taller y la obra, no un cálculo.
- {{ui:Línea de arranque}}: dónde empieza la primera chapa entera. {{ui:Repartirla}} deja iguales la primera y la última tira. {{ui:Alinearlas}} hace que los nervios continúen los de la chapa vecina.
- {{ui:Longitudes y extremos}} y {{ui:Más}}: chapa más larga y más corta, acabado, peso y cuánto pasan las chapas de cada borde.

## Cuando algo no encaja

El panel dice lo que ha encontrado, y algunas líneas tienen un botón que lo arregla:

| Lo que dice | Lo que hace el botón |
| --- | --- |
| Las vigas se meten en la losa o quedan bajas | {{ui:Apoyar la losa en las vigas}} mueve solo la losa |
| Las barras inferiores quedan dentro de los valles | {{ui:Quitar las barras inferiores}} o {{ui:Subirlas sobre la chapa}} |
| Los nervios no continúan los de la chapa vecina | {{ui:Alinearlas}} |
| Hay una tira estrecha en un borde | {{ui:Repartirla}} |
| Una chapa dibujada por puntos está bajo una losa | {{ui:Vincularla a la losa}} |
| La losa cambió, y una parte no tiene chapa, o la chapa sale de su borde | {{ui:Bajo toda la losa}}. No aparece si usted dividió la chapa |

## Chapa de cubierta, sin hormigón

Inicie la orden y pulse el acero de una cubierta: dos o más vigas o viguetas lado a lado, en un mismo plano. También se encuentran tres o más vigas a nivel que suben con la pendiente, como en una cubierta plana corriente. Los nervios cruzan ese acero. {{ui:Por puntos}} es para una planta o cubierta sin acero que pulsar; esa chapa se queda donde la dibujó.

Una viga derecha bajo una pendiente ligera se toma como apoyo mientras los bordes de su ala queden a no más de 5 mm de la chapa y la pendiente no pase del 10 %. Estos límites los propone el programa; no son de una norma. Si se superan, el programa dice que la viga no está girada con la pendiente.

## Conectores en los valles

Los conectores bajo una chapa colaborante solo caben en sus valles. Seleccione las vigas que cruzan los nervios y pulse {{ui:Conectores en los valles}}. Cada valle sobre la viga lleva un conector. En el panel de la viga puede elegir:

- cuántos van en cada valle, de uno a tres, y si los llevan todos los valles, o uno de cada dos o tres;
- {{ui:Una cantidad que me han dado}}: la cantidad del ingeniero se reparte entre los valles. Si no caben todos, el panel dice cuántos han entrado. El programa no calcula cuántos necesita una viga;
- en {{ui:Más}}, el lugar en el valle, la distancia a los extremos de la viga, y si se sueldan en taller o en obra.

**Los conectores nunca se mueven solos.** Cuando usted cambia la chapa, se quedan donde están. El panel de la viga, el de la chapa y la lista de problemas dicen cuántos ya no están en un valle. Pulse {{ui:Ajustar los conectores}} para distribuirlos de nuevo con las mismas opciones. Un solo deshacer lo devuelve.

Donde los nervios van a lo largo de la viga, puede quedar un nervio justo encima. El panel lo dice y ofrece mover la línea de arranque de la chapa para que ahí quede un valle. Las otras chapas de esa línea se mueven con ella. El panel también avisa cuando un conector está sobre un nervio, no queda entero dentro del hormigón, sobresale muy poco de la chapa o tiene poco hormigón encima. Son reglas de medida y lugar, no una comprobación de resistencia.

## Remates de borde

El remate de borde es la chapa plegada que retiene el hormigón en el borde de la losa. Seleccione la losa o su chapa y elija {{ui:Remates de borde}}: el panel de la chapa se abre en {{ui:Bordes}}. Elija con qué se cierra el {{ui:Borde de la losa}} y, debajo, el de los {{ui:Huecos}}. Abra un borde de la lista para darle otra cosa.

- {{ui:Remate de chapa fina}}: el espesor sale de una tabla, según el canto de la losa y cuánto pasa de la viga. Es un valor de tabla, no un cálculo, y no tiene en cuenta el giro de la viga. Donde la tabla no tiene valor, el panel dice {{ui:lo define un ingeniero}}. También puede escribir el espesor.
- {{ui:Chapa gruesa plegada}}: pulse {{ui:Hacer las chapas}}. Son piezas de acero con marcas y dibujos propios. Cuando cambie la losa, pulse {{ui:Hacerlas de nuevo}}.

El ala sobre la viga, el labio, la longitud de las piezas y las soldaduras son propuestas que puede cambiar. El tamaño de la soldadura lo da el ingeniero. En un borde sin viga debajo hay que escribir el vuelo, y ahí no se cuentan soldaduras: cómo se sujeta lo define el ingeniero. Un borde junto a otra losa no lleva nada.

## Hormigón, listas y plano de chapa

Los volúmenes de hormigón descuentan los nervios, así que pide lo que de verdad entra. El panel muestra los dos números, con nervios descontados y macizo. Las chapas están en la pestaña {{ui:Chapas}} de las listas, junto con las de cubiertas y fachadas.

Cada planta con chapa tiene su **plano de chapa** en los dibujos: chapas con marcas y longitudes, el sentido de los nervios, los huecos con su posición, las fijaciones y una sección. También lleva el número de conectores de cada viga, [40], su medida y a qué distancia van del centro del valle, y la marca, el espesor y el vuelo de cada remate de borde, PS1, con una sección por el borde. Cuando no todas las vigas llevan los mismos conectores, una letra después del número dice cuáles: [40] B. Los remates tienen su propia lista. Una chapa con pendiente del 1 % o más tiene su propio dibujo, visto de frente a ella, con las mismas notas.

## Lo que todavía no hace

- Solo se encuentran vigas y viguetas de acero. Sobre vigas o muros de hormigón las chapas se colocan, pero sin apoyos, y el programa lo dice.
- No se cuentan las fijaciones en las vigas que van a lo largo de los nervios. Las listas y los dibujos lo dicen.
- En el [archivo IFC](topic:ifc-export#sheets-and-steel-deck) las chapas llevan sus nervios, pero la losa sobre ellas va maciza. No tome de ese archivo volúmenes de hormigón. También lleva los remates de borde y los conectores, que vuelven con él.
- La comprobación de interferencias mira las chapas y los remates de borde, y dice qué los atraviesa. No mira los conectores, que atraviesan las chapas a propósito.

Consulte también [Cubrir una cubierta o una fachada con chapas](topic:sheeting).
