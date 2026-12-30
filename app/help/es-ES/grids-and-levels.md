---
title: Configurar rejillas y niveles
summary: Escriba las líneas de rejilla, sus separaciones y los niveles sobre los que se coloca cada barra.
keywords: rejilla, rejillas, ejes, líneas de rejilla, niveles, cotas, plantas, forjados, separación, configuración
from: d150d237
---

Las barras se colocan en intersecciones de rejilla, a una altura de nivel, o [en cualquier otro punto](topic:work-planes). Defina primero las rejillas y los niveles; puede cambiarlos después. Un modelo tiene una primera rejilla, a escuadra con X e Y, y hasta 20 más: giradas, oblicuas o radiales.

## Cómo funcionan aquí las rejillas

- Las **líneas numeradas** van en un sentido, las **líneas con letras** en el otro. Los nombres son solo costumbre: una etiqueta puede ser cualquier texto de hasta 8 caracteres (1, 2, 3 o A1, A2, o 10, 20).
- Escriba las etiquetas y las separaciones entre ellas, no las coordenadas. La primera línea de cada conjunto está en 0.
- Las líneas numeradas son líneas de x constante; las líneas con letras son líneas de y constante. Así, una viga de la rejilla 1 a la 2 discurre a lo largo de x, y una viga de A a B discurre a lo largo de y.
- Todos los valores están en milímetros.

Un modelo nuevo empieza con las líneas numeradas 1 2 3 en 6000 6000, las líneas con letras A B en 6000, y dos niveles.

## Definir las rejillas

1. En el panel {{ui:Modelo}} de la izquierda, abra {{ui:Rejillas}} si está plegado.
2. En {{ui:Líneas numeradas}}, escriba las etiquetas separadas por espacios, por ejemplo `1 2 3 4 5`.
3. En el campo {{ui:Separaciones}} de debajo, escriba una separación por cada tramo, por ejemplo `6000 6000 7500 6000`. Cuatro tramos para cinco líneas. Los iguales se pueden escribir juntos: `4x6000`.
4. Haga lo mismo en {{ui:Líneas con letras}} y su {{ui:Separaciones}}, por ejemplo `A B C` y `8000 8000`.
5. Elija {{ui:Aplicar rejillas}}.

La barra de estado indica "Rejillas actualizadas." y la vista se amplía a la nueva rejilla. Las comas también valen como separadores.

Si algo no cuadra, no cambia nada y la barra de estado indica por qué, por ejemplo "Rejillas numeradas: indique una separación entre cada par de líneas (4)." Otras comprobaciones: las separaciones deben ser milímetros positivos, las etiquetas deben ser distintas, y puede haber como máximo 60 líneas en cada sentido.

:::note
Si una línea o un nivel que mueve tiene acero, se le pregunta antes de cambiar nada. Vea [¿El acero también se mueve?](#does-the-steel-move-too).
:::

## Añadir una rejilla girada, oblicua o radial

Un ala a 30 grados, un vano extremo oblicuo o una marquesina redonda llevan una rejilla propia.

1. En {{ui:Rejillas}}, bajo {{ui:Más rejillas}}, elija {{ui:Añadir una rejilla}}.
2. Póngale un nombre corto (W, Este …) y su {{ui:Tipo}}: {{ui:Recta (girada u oblicua)}} o {{ui:Radial (radios y anillos)}}.
3. Dé su origen: x e y, o {{ui:Elegirlo en la vista}} y haga clic. El origen de una rejilla recta es donde se cruzan sus dos primeras líneas; el de una radial, el centro.
4. En una rejilla recta escriba cuánto giran las líneas con letra y el ángulo entre las líneas: 90 es a escuadra, 70 es oblicua. Escriba etiquetas y separaciones como en la primera rejilla; `3x6000` son tres de 6000. Las separaciones se miden a lo largo de las líneas, como en un plano.
5. En una rejilla radial escriba el ángulo del primer radio, los ángulos entre los radios y un radio por cada anillo.
6. Marque los niveles en los que está y elija {{ui:Añadir la rejilla}}.

Los ángulos van en sentido antihorario desde la dirección X.

- **Nombres.** Una línea se escribe con su propia etiqueta. Cuando otra rejilla ya tiene esa etiqueta, todas las líneas de la nueva se escriben con su nombre: W-1, W-A. Así, A/1 es siempre un solo sitio.
- **Lo que la sigue.** Los puntos de la vista, {{ui:Añadir por rejilla}}, los alzados, las plantas con sus globos, separaciones, ángulos y radios, la planta de anclajes con sus diagonales (un vano oblicuo tiene dos distintas, y se dan ambas), los sitios de las piezas, el orden de las marcas cuando [numera a lo largo de la rejilla](topic:set-mark-rules) y el archivo IFC.
- **Los pilares y zapatas** colocados en un cruce giran con la rejilla, y la barra de estado lo dice. Desmarque {{ui:Girar con su rejilla}} en {{ui:Propiedades}} para dejarlos a escuadra con el edificio.
- **Replanteo.** Cada planta dice bajo su título desde dónde se replantea la rejilla: a qué distancia está su primer cruce o su centro del primer cruce de la primera rejilla, y su giro.
- **Acero fuera de las líneas.** En un modelo con más de una rejilla, las plantas dan la distancia de las líneas de rejilla a cada viga y pilar que no está en ninguna, a lo largo de las líneas de su propia rejilla; una viga que no sigue ninguna línea se sitúa por sus dos extremos. El alzado de un plano inclinado hace lo mismo con las correas. Las alturas de las vigas entre niveles no se acotan.
- **Placas base.** La planta de anclajes muestra x, y en cada patrón, y su tabla dice a lo largo de qué línea va la x de cada placa.
- **Un radio** tiene su alzado desde el centro, marcado 0, hacia fuera.
- **Desde un dibujo.** Las líneas de un DXF, DWG o PDF puesto debajo del modelo también pueden formar una rejilla girada, oblicua o radial ([Convertir sus líneas en líneas de rejilla o piezas](topic:backgrounds#turn-its-lines-into-grid-lines-or-members)).
- La primera rejilla también puede estar solo en algunos niveles: márquelos en {{ui:La primera rejilla está en}}.
- Mover una línea de otra rejilla pregunta si su acero también va; girar o quitar una rejilla deja el acero donde está.

## Definir los niveles

1. Abra {{ui:Niveles}} en el panel {{ui:Modelo}}.
2. Cada fila tiene un nombre de nivel y su cota en milímetros. Edítelos como quiera.
3. Elija {{ui:Añadir nivel}} para otra fila. Se llama "Nivel 3" (y así sucesivamente) y se coloca 4000 mm por encima del nivel más alto; cambie ambos si lo necesita.
4. Para eliminar un nivel, elija el botón × al final de su fila.
5. Elija {{ui:Aplicar niveles}}.

Nada cambia hasta que elija {{ui:Aplicar niveles}}. Los niveles se ordenan por cota al aplicarlos. Cada nivel necesita un nombre, dos niveles no pueden compartir nombre, y debe quedar al menos un nivel.

Los niveles pueden estar bajo cero (un sótano en `-3500`) y no necesitan estar espaciados por igual.

## Cómo se usan los niveles

- Un pilar colocado en un nivel sube hasta el siguiente nivel, o hasta el nivel que elija en {{ui:Hasta}}.
- Las vigas y las placas se colocan entre dos intersecciones, en el nivel en que hace clic.
- Las zapatas se colocan con su cara superior en el nivel en que hace clic.
- {{ui:Planta}} mira hacia abajo a un solo nivel cada vez.
- La exportación IFC crea una planta de edificio por cada nivel.

## Deshacer

Los cambios de rejilla y de nivel son ediciones como cualquier otra: {{key:Mod+Z}} devuelve la rejilla anterior.

## ¿El acero también se mueve? {#does-the-steel-move-too}

Cuando aplica un nivel, una separación u otra rejilla y hay acero en lo que se movió, una ventana dice qué pasaría. Todavía no ha cambiado nada.

- {{ui:Mover también el acero}}: una pieza se mueve cuando uno de sus extremos está en el eje o nivel. Con los dos extremos, se mueve entera; con uno, cambia de longitud. También van las chapas soldadas a ella, las zapatas unidas a su placa base, y las correas y joists que se apoyan en ella.
- {{ui:Solo los ejes}} o {{ui:Solo los niveles}}: el acero se queda donde está.
- {{ui:Cancelar}}: no cambia nada.

{{ui:Ver en el modelo}} selecciona las piezas que se moverían y dibuja líneas punteadas a donde irían. El acero que está cerca del eje, pero no en él, también va si escribe hasta qué distancia buscar. Las piezas que se quedan aparecen con el motivo, por ejemplo bloqueada o enviada a producción. Los elementos de hormigón y las escaleras no se mueven: la ventana dice cuántos hay. Un solo {{key:Mod+Z}} devuelve los ejes y el acero.

## Siguiente

[Colocar pilares, vigas y riostras](topic:place-members)
