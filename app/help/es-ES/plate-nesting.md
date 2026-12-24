---
title: Colocar piezas en chapas para corte
summary: Ponga las piezas planas del trabajo en sus chapas por su forma verdadera, muévalas a mano, conserve los restos y obtenga plano, DXF y lista de corte de cada chapa.
keywords: anidado de chapas, anidado, chapa, pieza, corte, plasma, oxicorte, láser, chorro de agua, dxf, anchura de corte, entrada de corte, resto, retal, chatarra, existencias, cartela, rigidizador, grabar, marca, lista de corte, sentido de laminación
from: 5fad3dd5
---

La pestaña {{ui:Anidado de chapas}} toma las piezas planas del modelo (chapas, cartelas, rigidizadores, chapas de testa y chapas plegadas ya desarrolladas), las separa por espesor y acero y las coloca en las chapas que tiene o puede comprar. Ábrala con {{ui:Anidado de chapas…}} en el menú {{ui:Más}} del grupo {{ui:Salida}}.

## Indique sus chapas

Elija {{ui:Existencias de chapa}} y luego {{ui:Añadir una chapa…}}. Dé el espesor, el acero, la longitud y la anchura, cuántas {{ui:Hay}} y si {{ui:Se puede comprar}}. El precio es opcional. El sentido de laminación va a lo largo.

- Para una pieza que quedó de otro trabajo marque {{ui:Es un resto (se usa antes que las chapas enteras)}}. Si no es un rectángulo, escriba su contorno esquina por esquina, por ejemplo `0,0 1500,0 1500,600 700,600 700,1200 0,1200`.
- Las existencias son de su taller, para todos los trabajos. Se guardan en este navegador. {{ui:Guardar en un archivo}} y {{ui:Abrir de un archivo…}} las llevan a otro ordenador.
- Las chapas que usa otro anidado de este trabajo y que aún no se han cortado aparecen en {{ui:Apartadas}}. Otros trabajos no saben de ellas hasta que se cortan.

## Colocar

1. Elija {{ui:Anidado nuevo…}}.
2. En {{ui:Qué colocar}} tome todo el trabajo, una fase, un lote o lo que ha seleccionado en el modelo. En {{ui:Elegir las piezas}} puede dejar marcas fuera, o pedir que la longitud de una marca vaya en el sentido de laminación.
3. Indique la {{ui:Anchura de corte (mm)}}, el acero que queda {{ui:Entre piezas (mm)}} y el {{ui:Margen del borde (mm)}}. El espacio entre dos bordes terminados es el acero entre piezas más una anchura de corte a cada lado. El espacio al borde de la chapa es el margen más una anchura de corte.
4. Elija el {{ui:Giro}}: ninguno, medias vueltas, cuartos de vuelta o cualquier ángulo. Las piezas nunca se voltean.
5. Pulse {{ui:Colocar}}. Puedes seguir viendo el modelo, o cancelar.

- Las piezas pequeñas van dentro de los huecos de otras si esa casilla está marcada.
- Una pieza doblada se gira para que sus líneas de doblez crucen el sentido de laminación, salvo que quite la marca.
- Las [chapas curvadas, cónicas y torcidas](topic:rolled-and-twisted-plates) se colocan por su plantilla plana, con las líneas para conformarlas. La aplicación no las empalma: si una es más larga que la chapa de almacén, divídala en su formulario. Si la plantilla es aproximada, la hoja lo dice: deje sobrante y recorte después de conformar.
- Primero se usan los restos, luego las chapas en existencia y al final las que se compran.
- Las mismas piezas con los mismos ajustes dan el mismo resultado. Solo puede ser distinto si el {{ui:Tiempo límite (s)}} corta el trabajo antes, y entonces la pestaña lo dice.
- Entre los resultados comparados siempre hay uno simple por cajas, así que no se compra más que con ese. Es un buen resultado, no está probado que sea el mejor.
- Al terminar, una segunda comprobación, más lenta, mide cada pieza contra sus vecinas y el borde. Si encuentra un fallo, el resultado no se guarda.

## Piezas que no caben

Se listan en {{ui:Piezas sin lugar}} con el motivo: más larga que todas las chapas, no hay chapa de ese espesor y acero, o las chapas se han acabado. Para una pieza que solo es demasiado larga, la lista dice dónde se podría empalmar. Marque {{ui:Colocar en tramos empalmados la pieza más larga que las chapas}} para colocar los tramos, marcados `p7 (1/2)`, `p7 (2/2)`. La unión y su soldadura no están en el modelo: las decide el ingeniero.

## Cambiarlo a mano

Haga clic en una pieza de la chapa para elegirla; {{key:Shift}} añade más. Arrástrela, muévala con las flechas, escriba su lugar, gírela con {{ui:Girar 90°}} o por un ángulo, o mándela a otra chapa.

- **Rojo:** choca con otra pieza o se sale de la chapa. **Naranja:** más cerca de lo que ha pedido.
- {{ui:Fijar}} deja una pieza donde está. Una pieza que mueve queda fija.
- {{ui:Colocar de nuevo…}} respeta las piezas fijas y las chapas cortadas y coloca el resto.
- {{ui:Deshacer}} revierte cada paso.

## Entregarlo al taller

- {{ui:Dibujos (PDF)}}: una primera hoja con las listas y luego una hoja por chapa, con las piezas numeradas en el orden de corte, sus marcas, una tabla y los restos. Cada resto tiene su tamaño y sus esquinas, medidas desde la esquina inferior izquierda de la chapa.
- {{ui:DXF de esta chapa}} y {{ui:DXF de todas las chapas}}: a tamaño real, en milímetros. Capas:

| Capa | Qué lleva |
|---|---|
| SHEET | El borde de la chapa. No se corta |
| DRILL | Agujeros que solo se marcan, hasta la medida que dé |
| HOLES | Agujeros redondos y rasgados |
| INSIDE | Los demás huecos |
| OUTSIDE | Los contornos |
| LEADS | Entradas de corte, si les da una longitud |
| MARK | Las marcas como texto para grabar |
| BEND | Líneas de doblez. No se cortan |
| FORMING | Líneas para curvar o torcer una chapa. No se cortan |
| REMNANT | La línea que separa un resto |
| NOTES | Lo que debe leer una persona, como la preparación de bordes |

- Los contornos van en el orden de corte: los agujeros y huecos de una pieza antes que su contorno, y las piezas dentro de un hueco antes que ese hueco. Algunos programas de corte los ordenan otra vez.
- Los bordes son los verdaderos. Indique la anchura de corte en su programa de corte.
- {{ui:Listas (Excel)}} y {{ui:Listas (CSV)}}: las chapas, las chapas por comprar, cada pieza con su lugar y el peso contra la [lista de materiales](topic:marks-and-bom).

Una chapa con piezas que chocan no recibe DXF, y su dibujo dice que no se debe cortar.

## Cuando una chapa se corta

{{ui:Marcar como cortada…}} guarda la fecha y la persona, saca la chapa de las existencias y mete sus restos. También dice qué conjuntos ya tienen todo su acero cortado y les pone la etapa en [Producción](topic:production). Un conjunto con otro acero, como una viga con sus chapas de testa, solo se lista, salvo que indique que el otro acero también está cortado. {{ui:No está cortada}} lo revierte. Si en su lugar usa deshacer, las existencias no cambian hasta que pulse {{ui:Poner al día las existencias}}.

## Cuando el modelo cambia

La pestaña y la lista {{ui:Problemas}} nombran las chapas que ya no están bien y dicen por qué: una pieza ya no está, o tiene otra forma, espesor, acero o marca. Las piezas nuevas se listan como sin chapa. Nada se mueve solo: use {{ui:Colocar de nuevo…}}. Una chapa cortada se queda como se cortó.

## Lo que aquí no se hace

- **Código de máquina** (código G, ESSI y similares) y velocidades de corte. El DXF va al programa de su mesa.
- Cortes comunes a dos piezas, puentes entre piezas, corte en bisel y piezas volteadas.
- Unas mismas existencias usadas desde varios ordenadores al mismo tiempo.
- Un modelo con anidados de chapas se guarda en el formato de archivo 13, que un DetailCraft anterior no puede abrir. Una copia guardada con {{ui:Guardar para 0.10}} va sin ellos.

Revise el DXF en su programa de corte antes de cortar.
