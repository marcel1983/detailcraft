---
title: Configurar ejes y niveles
summary: Escriba las líneas de ejes, sus separaciones y los niveles sobre los que se coloca cada miembro.
keywords: eje, ejes, líneas de eje, niveles, elevaciones, pisos, separación, configuración
from: d150d237
---

Los miembros se colocan en intersecciones de ejes, en un nivel, o [en cualquier otro punto](topic:work-planes). Configure primero los ejes y los niveles; puede cambiarlos después. Un modelo tiene una primera rejilla, a escuadra con X y Y, y hasta 20 más: giradas, oblicuas o radiales.

## Cómo funcionan aquí los ejes

- Las **líneas numeradas** van en un sentido; las **líneas con letra**, en el otro. Los nombres son solo costumbre: una etiqueta puede ser cualquier texto de hasta 8 caracteres (1, 2, 3 o A1, A2, o 10, 20).
- Usted escribe las etiquetas y las separaciones entre ellas, no coordenadas. La primera línea de cada conjunto está en 0.
- Las líneas numeradas son líneas de x constante; las líneas con letra son líneas de y constante. Así, una viga del eje 1 al 2 corre a lo largo de x, y una viga de A a B corre a lo largo de y.
- Todos los valores están en milímetros.

Un modelo nuevo empieza con las líneas numeradas 1 2 3 a 6000 6000, las líneas con letra A B a 6000 y dos niveles.

## Configurar los ejes

1. En el panel {{ui:Modelo}} a la izquierda, abra {{ui:Ejes}} si está plegado.
2. En {{ui:Ejes numerados}}, escriba las etiquetas separadas por espacios, por ejemplo `1 2 3 4 5`.
3. En el campo {{ui:Separaciones}} debajo, escriba una separación por cada tramo, por ejemplo `6000 6000 7500 6000`. Cuatro tramos para cinco líneas. Los iguales se pueden escribir juntos: `4x6000`.
4. Haga lo mismo en {{ui:Ejes con letra}} y su {{ui:Separaciones}}, por ejemplo `A B C` y `8000 8000`.
5. Elija {{ui:Aplicar ejes}}.

La barra de estado dice "Ejes actualizados." y la vista hace zoom a la nueva malla. Las comas también funcionan como separadores.

Si algo no cuadra, nada cambia y la barra de estado indica por qué, por ejemplo "Ejes numerados: dé una separación entre cada par de líneas (4)." Otras revisiones: las separaciones deben ser milímetros positivos, las etiquetas deben ser distintas, y puede haber como máximo 60 líneas en cada sentido.

:::note
Si un eje o un nivel que mueve tiene acero, se le pregunta antes de cambiar nada. Vea [¿El acero también se mueve?](#does-the-steel-move-too).
:::

## Agregar una rejilla girada, oblicua o radial

Un ala a 30 grados, un tramo de extremo oblicuo o una cubierta redonda llevan una rejilla propia.

1. En {{ui:Ejes}}, bajo {{ui:Más rejillas}}, elija {{ui:Agregar una rejilla}}.
2. Dele un nombre corto (W, Este …) y su {{ui:Tipo}}: {{ui:Recta (girada u oblicua)}} o {{ui:Radial (radios y anillos)}}.
3. Dé su origen: x y y, o {{ui:Elegirlo en la vista}} y haga clic. El origen de una rejilla recta es donde se cruzan sus dos primeros ejes; el de una radial, el centro.
4. En una rejilla recta escriba cuánto giran los ejes con letra y el ángulo entre los ejes: 90 es a escuadra, 70 es oblicua. Escriba etiquetas y separaciones como en la primera rejilla; `3x6000` son tres de 6000. Las separaciones se miden a lo largo de los ejes, como en un plano.
5. En una rejilla radial escriba el ángulo del primer radio, los ángulos entre los radios y un radio por cada anillo.
6. Marque los niveles en los que está y elija {{ui:Agregar la rejilla}}.

Los ángulos van en sentido antihorario desde la dirección X.

- **Nombres.** Un eje se escribe con su propia etiqueta. Cuando otra rejilla ya tiene esa etiqueta, todos los ejes de la nueva se escriben con su nombre: W-1, W-A. Así, A/1 es siempre un solo lugar.
- **Lo que la sigue.** Los puntos de la vista, {{ui:Agregar por ejes}}, las elevaciones, las plantas con sus globos, separaciones, ángulos y radios, la planta de anclas con sus diagonales (un tramo oblicuo tiene dos distintas, y se dan las dos), los lugares de las piezas, el orden de las marcas cuando [numera a lo largo de los ejes](topic:set-mark-rules) y el archivo IFC.
- **Las columnas y zapatas** colocadas en un cruce giran con la rejilla, y la barra de estado lo dice. Desmarque {{ui:Girar con su rejilla}} en {{ui:Propiedades}} para dejarlas a escuadra con el edificio.
- **Trazo.** Cada planta dice bajo su título desde dónde se traza la rejilla: a qué distancia está su primer cruce o su centro del primer cruce de la primera rejilla, y su giro.
- **Acero fuera de los ejes.** En un modelo con más de una rejilla, las plantas dan la distancia de los ejes a cada viga y columna que no está en ninguno, a lo largo de los ejes de su propia rejilla; una viga que no sigue ningún eje se ubica por sus dos extremos. La elevación de un plano inclinado hace lo mismo con los largueros. Las alturas de las vigas entre niveles no se acotan.
- **Placas base.** La planta de anclas muestra x, y en cada patrón, y su cuadro dice a lo largo de qué eje va la x de cada placa.
- **Un radio** tiene su elevación desde el centro, marcado 0, hacia afuera.
- **Desde un dibujo.** Las líneas de un DXF, DWG o PDF puesto debajo del modelo también pueden formar una rejilla girada, oblicua o radial ([Convertir sus líneas en ejes o piezas](topic:backgrounds#turn-its-lines-into-grid-lines-or-members)).
- La primera rejilla también puede estar solo en algunos niveles: márquelos en {{ui:La primera rejilla está en}}.
- Mover un eje de otra rejilla pregunta si su acero también va; girar o quitar una rejilla deja el acero donde está.

## Configurar los niveles

1. Abra {{ui:Niveles}} en el panel {{ui:Modelo}}.
2. Cada fila tiene un nombre de nivel y su elevación en milímetros. Edítelos como quiera.
3. Elija {{ui:Agregar nivel}} para otra fila. Se llama "Nivel 3" (y así sucesivamente) y se coloca 4000 mm por encima del nivel más alto; cambie ambos si lo necesita.
4. Para quitar un nivel, elija el botón × al final de su fila.
5. Elija {{ui:Aplicar niveles}}.

Nada cambia hasta que elija {{ui:Aplicar niveles}}. Los niveles se ordenan por elevación al aplicarlos. Cada nivel necesita un nombre, dos niveles no pueden compartir un nombre y debe conservar al menos un nivel.

Los niveles pueden estar bajo cero (un sótano en `-3500`) y no necesitan estar espaciados de manera uniforme.

## Cómo se usan los niveles

- Una columna colocada en un nivel sube hasta el siguiente nivel, o hasta el nivel que elija en {{ui:Hasta}}.
- Las vigas y las placas se colocan entre dos intersecciones, en el nivel en que haga clic.
- Las zapatas se colocan con su borde superior en el nivel en que haga clic.
- {{ui:Planta}} mira hacia abajo a un nivel a la vez.
- La exportación IFC crea un nivel de edificación por cada nivel.

## Deshacer

Los cambios de ejes y niveles son ediciones como cualquier otra: {{key:Mod+Z}} restaura el eje anterior.

## ¿El acero también se mueve? {#does-the-steel-move-too}

Cuando aplica un nivel, una separación u otra rejilla y hay acero en lo que se movió, una ventana dice qué pasaría. Todavía no ha cambiado nada.

- {{ui:Mover también el acero}}: una pieza se mueve cuando uno de sus extremos está en el eje o nivel. Con los dos extremos, se mueve completa; con uno, cambia de largo. También van las placas soldadas a ella, las zapatas unidas a su placa base, y los largueros y joists que se apoyan en ella.
- {{ui:Solo los ejes}} o {{ui:Solo los niveles}}: el acero se queda donde está.
- {{ui:Cancelar}}: no cambia nada.

{{ui:Ver en el modelo}} selecciona las piezas que se moverían y dibuja líneas punteadas a donde irían. El acero que está cerca del eje, pero no en él, también va si escribe hasta qué distancia buscar. Las piezas que se quedan aparecen con el motivo, por ejemplo bloqueada o enviada a producción. Los elementos de concreto y las escaleras no se mueven: la ventana dice cuántos hay. Un solo {{key:Mod+Z}} devuelve los ejes y el acero.

## Siguiente

[Colocar columnas, vigas y contraventeos](topic:place-members)
