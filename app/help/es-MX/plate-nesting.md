---
title: Acomodar placas en láminas para corte
summary: Ponga las placas planas del trabajo en sus láminas por su forma verdadera, muévalas a mano, conserve los retazos y obtenga dibujo, DXF y lista de corte de cada lámina.
keywords: anidado de placas, anidado, acomodo, lámina, placa, corte, plasma, oxicorte, láser, chorro de agua, dxf, ancho de corte, entrada de corte, retazo, sobrante, chatarra, existencias, cartabón, atiesador, grabar, marca, lista de corte, sentido de laminación
from: 5fad3dd5
---

La pestaña {{ui:Anidado de placas}} toma las placas planas del modelo (placas, cartabones, atiesadores, placas de extremo y placas dobladas ya desplegadas), las separa por espesor y acero y las acomoda en las láminas que usted tiene o puede comprar. Ábrala con {{ui:Anidado de placas…}} en el menú {{ui:Más}} del grupo {{ui:Salida}}.

## Indique sus láminas

Elija {{ui:Existencias de lámina}} y luego {{ui:Agregar una lámina…}}. Dé el espesor, el acero, el largo y el ancho, cuántas {{ui:Hay}} y si {{ui:Se puede comprar}}. El precio es opcional. El sentido de laminación va a lo largo.

- Para una pieza que quedó de otro trabajo marque {{ui:Es un retazo (se usa antes que las láminas enteras)}}. Si no es un rectángulo, escriba su contorno esquina por esquina, por ejemplo `0,0 1500,0 1500,600 700,600 700,1200 0,1200`.
- Las existencias son de su taller, para todos los trabajos. Se guardan en este navegador. {{ui:Guardar en un archivo}} y {{ui:Abrir de un archivo…}} las llevan a otra computadora.
- Las láminas que usa otro anidado de este trabajo y que aún no se cortan aparecen en {{ui:Apartadas}}. Otros trabajos no saben de ellas hasta que se cortan.

## Acomodar

1. Elija {{ui:Anidado nuevo…}}.
2. En {{ui:Qué acomodar}} tome todo el trabajo, una fase, un lote o lo que seleccionó en el modelo. En {{ui:Elegir las placas}} puede dejar marcas fuera, o pedir que el largo de una marca vaya en el sentido de laminación.
3. Indique el {{ui:Ancho de corte (mm)}}, el acero que queda {{ui:Entre piezas (mm)}} y el {{ui:Margen de orilla (mm)}}. El espacio entre dos orillas terminadas es el acero entre piezas más un ancho de corte de cada lado. El espacio a la orilla de la lámina es el margen más un ancho de corte.
4. Elija el {{ui:Giro}}: ninguno, medias vueltas, cuartos de vuelta o cualquier ángulo. Las placas nunca se voltean.
5. Pulse {{ui:Acomodar}}. Puede seguir viendo el modelo, o cancelar.

- Las piezas chicas van dentro de los huecos de otras si esa casilla está marcada.
- Una placa doblada se gira para que sus líneas de doblez crucen el sentido de laminación, salvo que quite la marca.
- Las [placas roladas, cónicas y torcidas](topic:rolled-and-twisted-plates) se acomodan por su plantilla plana, con las líneas para formarlas. La aplicación no las empalma: si una es más larga que la lámina, divídala en su formulario. Si la plantilla es aproximada, la lámina lo dice: deje sobrante y recorte después de formar.
- Primero se usan los retazos, luego las láminas en existencia y al final las que se compran.
- Las mismas placas con los mismos ajustes dan el mismo acomodo. Solo puede ser distinto si el {{ui:Tiempo límite (s)}} corta el trabajo antes, y entonces la pestaña lo dice.
- Entre los acomodos comparados siempre hay uno simple por cajas, así que el resultado no compra más que ese. Es un buen acomodo, no está probado que sea el mejor.
- Al terminar, una segunda revisión, más lenta, mide cada placa contra sus vecinas y la orilla. Si encuentra una falla, el acomodo no se guarda.

## Placas que no caben

Se listan en {{ui:Placas sin lugar}} con el motivo: más larga que todas las láminas, no hay lámina de ese espesor y acero, o las láminas se acabaron. Para una placa que solo es demasiado larga, la lista dice dónde se podría empalmar. Marque {{ui:Acomodar en tramos empalmados la pieza más larga que las láminas}} para acomodar los tramos, marcados `p7 (1/2)`, `p7 (2/2)`. La junta y su soldadura no están en el modelo: las decide el ingeniero.

## Cambiarlo a mano

Haga clic en una placa de la lámina para elegirla; {{key:Shift}} agrega más. Arrástrela, muévala con las flechas, escriba su lugar, gírela con {{ui:Girar 90°}} o por un ángulo, o mándela a otra lámina.

- **Rojo:** choca con otra placa o se sale de la lámina. **Naranja:** más cerca de lo que pidió.
- {{ui:Fijar}} deja una placa donde está. Una placa que usted mueve queda fija.
- {{ui:Acomodar de nuevo…}} respeta las placas fijas y las láminas cortadas y acomoda el resto.
- {{ui:Deshacer}} regresa cada paso.

## Entregarlo al taller

- {{ui:Dibujos (PDF)}}: una primera hoja con las listas y luego una hoja por lámina, con las placas numeradas en el orden de corte, sus marcas, una tabla y los retazos. Cada retazo tiene su tamaño y sus esquinas, medidas desde la esquina inferior izquierda de la lámina.
- {{ui:DXF de esta lámina}} y {{ui:DXF de todas las láminas}}: a tamaño real, en milímetros. Capas:

| Capa | Qué lleva |
|---|---|
| SHEET | La orilla de la lámina. No se corta |
| DRILL | Agujeros que solo se marcan, hasta la medida que usted dé |
| HOLES | Agujeros redondos y ovalados |
| INSIDE | Los demás huecos |
| OUTSIDE | Los contornos |
| LEADS | Entradas de corte, si les da un largo |
| MARK | Las marcas como texto para grabar |
| BEND | Líneas de doblez. No se cortan |
| FORMING | Líneas para rolar o torcer una placa. No se cortan |
| REMNANT | La línea que separa un retazo |
| NOTES | Lo que debe leer una persona, como la preparación de orillas |

- Los contornos van en el orden de corte: los agujeros y huecos de una placa antes que su contorno, y las placas dentro de un hueco antes que ese hueco. Algunos programas de corte los ordenan otra vez.
- Las orillas son las verdaderas. Indique el ancho de corte en su programa de corte.
- {{ui:Listas (Excel)}} y {{ui:Listas (CSV)}}: las láminas, las láminas por comprar, cada placa con su lugar y el peso contra la [lista de materiales](topic:marks-and-bom).

Una lámina con placas que chocan no recibe DXF, y su dibujo dice que no se debe cortar.

## Cuando una lámina se corta

{{ui:Marcar como cortada…}} guarda la fecha y la persona, saca la lámina de las existencias y mete sus retazos. También dice qué conjuntos ya tienen todo su acero cortado y les pone la etapa en [Producción](topic:production). Un conjunto con otro acero, como una viga con sus placas de extremo, solo se lista, salvo que indique que el otro acero también está cortado. {{ui:No está cortada}} lo regresa. Si en su lugar usa deshacer, las existencias no cambian hasta que pulse {{ui:Poner al día las existencias}}.

## Cuando el modelo cambia

La pestaña y la lista {{ui:Problemas}} nombran las láminas que ya no están bien y dicen por qué: una placa ya no está, o tiene otra forma, espesor, acero o marca. Las placas nuevas se listan como sin lámina. Nada se mueve solo: use {{ui:Acomodar de nuevo…}}. Una lámina cortada se queda como se cortó.

## Lo que aquí no se hace

- **Código de máquina** (código G, ESSI y similares) y velocidades de corte. El DXF va al programa de su mesa.
- Cortes comunes a dos placas, puentes entre placas, corte en bisel y placas volteadas.
- Unas mismas existencias usadas desde varias computadoras al mismo tiempo.
- Un modelo con anidados de placas se guarda en el formato de archivo 13, que un DetailCraft anterior no puede abrir. Una copia guardada con {{ui:Guardar para 0.10}} va sin ellos.

Revise el DXF en su programa de corte antes de cortar.
