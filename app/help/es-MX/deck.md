---
title: Losacero bajo una losa o lámina en un techo
summary: Haga clic en una losa de concreto y su losacero se coloca sobre las vigas que tiene debajo, cortada en los bordes y aberturas de la losa, y contada. Se toma en cuenta el concreto de los valles, y cada piso tiene su plano de losacero.
keywords: losacero, LOSACERO, lámina para losa, lámina para techo, entrepiso metálico, losa compuesta, crestas, valles, valle, concreto sobre la losacero, STEELDECK, steel deck, steeldeck, 1.5 x 6, 2 x 12, 3 x 12, losacero 25, tipo B, tipo N, punto de soldadura, 36/4, traslape lateral, plano de losacero
from: 11c70a65
---

{{ui:Losacero}} está en {{ui:Asistentes}} › {{ui:Más}}. En el orden clásico está al final de {{ui:Colocar}} › {{ui:Más}}. El panel de una losa tiene el botón {{ui:Losacero bajo esta losa}}. En los menús de {{ui:Dibujo clásico}} puede escribir `LOSACERO`.

:::warning
La losacero se distribuye, se dibuja y se cuenta. **No se revisa**: claro, apuntalamiento, resistencia de lámina, losa y vigas, diafragma, succión, aberturas y fuego le tocan a un ingeniero.
:::

## Colocar losacero bajo una losa

1. Inicie el comando y haga clic en una losa. Haga clic en más losas para hacerlas juntas; un segundo clic suelta la losa.
2. Las láminas se ven de inmediato. Elija la forma, el calibre y el sentido. {{ui:Girar las crestas}} las gira un cuarto de vuelta. El programa propone las crestas cruzadas a las vigas que hay.
3. Vea {{ui:Espesor de la losa}}. El renglón de abajo dice cuánto concreto hay sobre la losacero. Si cambia el espesor, la cara inferior se queda sobre las vigas y la superior sube o baja.
4. Presione {{ui:Colocar las láminas}} o Enter. Todo se deshace en un solo paso, también el espesor nuevo.

La losacero sigue a su losa. Cambie el contorno, el espesor o las aberturas de la losa, o mueva una viga, y las láminas se colocan de nuevo. Bajo concreto las láminas van a tope sobre una viga, sin traslape.

## Formas y calibres

Las formas que se agarran al concreto están primero en la lista. B y N son formas de techo: bajo una losa solo sirven de cimbra.

De algunas formas ningún documento público da todas las medidas. Para Losacero 25 escriba el espesor y el ancho medio del valle según el documento del proveedor. Mientras tanto el concreto se cuenta macizo, y el programa lo dice.

Lo que deje vacío queda como **no indicado** en las listas y los dibujos. Nada se llena por usted.

## Fijación, aberturas y línea de arranque

Están plegadas. El título de cada una muestra lo que tiene ahora.

- {{ui:Fijación}}: la fijación en los apoyos, su patrón, y la de los traslapes laterales con su separación. Sin ellas el plano dice que la fijación no está indicada.
- {{ui:Aberturas}}: son las de la losa. Diga qué se hace en cada una: nada, una lámina lisa, varillas adicionales o un marco de acero. Es una nota para el taller y la obra, no un diseño.
- {{ui:Línea de arranque}}: dónde empieza la primera lámina completa. {{ui:Repartirla}} deja iguales la primera y la última tira. {{ui:Alinearlas}} hace que las crestas continúen las de la losacero vecina.
- {{ui:Largos y extremos}} y {{ui:Más}}: lámina más larga y más corta, acabado, peso y cuánto pasan las láminas de cada borde.

## Cuando algo no cuadra

El panel dice lo que encontró, y algunos renglones tienen un botón que lo arregla:

| Lo que dice | Lo que hace el botón |
| --- | --- |
| Las vigas se meten en la losa o quedan bajas | {{ui:Apoyar la losa en las vigas}} mueve solo la losa |
| Las varillas inferiores quedan dentro de los valles | {{ui:Quitar las varillas inferiores}} o {{ui:Subirlas sobre la losacero}} |
| Las crestas no continúan las de la losacero vecina | {{ui:Alinearlas}} |
| Hay una tira angosta en un borde | {{ui:Repartirla}} |
| Una losacero dibujada por puntos está bajo una losa | {{ui:Ligarla a la losa}} |
| La losa cambió, y una parte no tiene losacero, o la losacero sale de su borde | {{ui:Bajo toda la losa}}. No aparece si usted dividió la losacero |

## Lámina para techo, sin concreto

Inicie el comando y haga clic en el acero de un techo: dos o más vigas o viguetas lado a lado, en un mismo plano. También se encuentran tres o más vigas a nivel que suben con la pendiente, como en un techo plano común. Las crestas cruzan ese acero. {{ui:Por puntos}} es para un piso o techo sin acero en el cual hacer clic; esa lámina se queda donde la dibujó.

Una viga derecha bajo una pendiente ligera se toma como apoyo mientras los bordes de su patín queden a no más de 5 mm de la lámina y la pendiente no pase de 10 %. Estos límites los propone el programa; no son de una norma. Si se pasan, el programa dice que la viga no está girada con la pendiente.

## Concreto, listas y plano de losacero

Los volúmenes de concreto descuentan las crestas, así que pide lo que en verdad entra. El panel muestra los dos números, con crestas descontadas y macizo. Las láminas están en la pestaña {{ui:Láminas}} de las listas, junto con las de techos y muros.

Cada piso con losacero tiene su **plano de losacero** en los dibujos: láminas con marcas y largos, el sentido de las crestas, las aberturas con su lugar, las fijaciones y un corte. Una lámina con pendiente de 1 % o más tiene su propio dibujo, visto de frente a ella, con las mismas notas.

## Lo que todavía no hace

- Este comando no distribuye pernos de cortante en los valles ni hace las tapas de borde para el colado.
- Solo se encuentran vigas y viguetas de acero. Sobre vigas o muros de concreto las láminas se colocan, pero sin apoyos, y el programa lo dice.
- No se cuentan las fijaciones en las vigas que van a lo largo de las crestas. Las listas y los dibujos lo dicen.
- En el [archivo IFC](topic:ifc-export#sheets-and-steel-deck) las láminas llevan sus crestas, pero la losa sobre ellas va maciza. No tome de ese archivo volúmenes de concreto.

Vea también [Cubrir un techo o un muro con láminas](topic:sheeting).
