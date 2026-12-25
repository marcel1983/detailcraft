---
title: Enviar a producción
summary: Congele lo que va al taller: sus marcas, cantidades, planos de partes y ensambles, listas y archivos NC quedan como se enviaron mientras el resto del proyecto sigue cambiando.
keywords: enviar a producción, liberar, congelar, congelado, envío, taller, fabricación, revisión, anular, cantidad, marcas, lote, entrega parcial, cambio después de enviar, reemitir
from: 4dcea56d
---

{{ui:Enviar a producción…}} sirve cuando una parte del proyecto ya va al taller y otra parte todavía va a cambiar. Lo que envía queda como se envió, con sus marcas, cantidades, planos de partes y ensambles, listas y archivos NC, y lo que cambie, numere o dibuje después no lo toca.

## Un ejemplo

Hay seis vigas iguales W16x26 de 6 m, todas con la marca B1. Tres van hoy al taller. Las otras tres las va a cambiar el cliente.

| Momento | Las tres que se enviaron | Las otras tres |
|---|---|---|
| Antes de enviar | B1, cantidad 6 en total | B1, las mismas seis |
| Presiona {{ui:Enviar a producción}} para tres | B1, cantidad 3, plano A-B1 rev. A. Congeladas | Pasan a ser B2, cantidad 3. Todavía no se emite nada de ellas |
| Alarga esas tres a 7 m | B1, cantidad 3: igual | B2, 7 m, cantidad 3 |
| Agrega otra viga de 6 m, igual a B1 | B1, cantidad 3: igual | La nueva recibe otra marca, B2, y las de 7 m pasan a ser B3: lo que no se ha enviado todavía puede cambiar de marca |
| Pide los archivos otra vez un mes después | Las mismas listas, archivos NC y planos que se enviaron | No están en esos archivos |

B1 queda cerrada: ninguna otra pieza recibe esa marca y su cantidad sigue siendo 3. Si alguien intenta cambiar una de las tres, el programa no lo permite y dice en qué envío se fue.

## Antes de presionarlo

- Las conexiones de lo que va ya están hechas. Una conexión agregada después pone agujeros o placas en la pieza, y eso no se permite.
- {{ui:Problemas}} no tiene nada grave de esas piezas.
- Ya revisó los planos de esas piezas, sus cotas y sus notas.
- Sabe qué piezas van: una fase, un lote, las que seleccione o una zona.
- El modelo está guardado.

## Enviar

1. Abra {{ui:Producción…}} en el menú {{ui:Más}} del grupo {{ui:Salida}} y, en {{ui:Envíos}}, presione {{ui:Enviar a producción…}}. El mismo comando está en el menú {{ui:Más}}. Si tenía piezas seleccionadas en el modelo, el programa propone esas.
2. En {{ui:Piezas}}, elija la {{ui:Fase}}, el {{ui:Lote}}, **Seleccionadas en el modelo** o la {{ui:Zona}} entre ejes y niveles.
3. Escriba un {{ui:Nombre}} si quiere, como Columnas, y revise la {{ui:Fecha}} y la {{ui:Persona}}.
4. En {{ui:Qué marca reciben}}, elija qué pasa con las piezas iguales que se quedan. Lo usual es la primera opción ([las tres opciones](topic:send-to-production#equal-pieces-that-stay)).
5. Lea {{ui:Revise antes de enviar}}. Ahí están las marcas y cantidades que van, las marcas que cambian en las piezas que se quedan, las hojas con su revisión y los archivos NC. Lo que ya se envió no se envía dos veces.
6. Si hay algo que ver con cuidado, como un problema grave o una marca sin plano, marque {{ui:Lo vi y quiero enviarlo así}}, o presione {{ui:Cancelar}} y corríjalo.
7. Presione {{ui:Enviar a producción}} abajo. Guarde {{ui:Listas (Excel)}}, {{ui:Archivos NC}} y {{ui:Planos (PDF)}} y entréguelos al taller.

El botón **?** cierra la ventana y abre esta página; lo que escribió sigue ahí al abrirla de nuevo. No se escribe nada hasta el paso 7, y un solo {{ui:Deshacer}} lo quita todo. {{ui:Guardar una versión del modelo con este envío}} guarda además el modelo completo de ese día, para [comparar o regresar](topic:versions-and-compare). {{ui:Marcar estas piezas como emitidas al taller}} pone esa etapa en [Producción](topic:production).

### Piezas iguales que se quedan

| Opción | Qué hace | Cuándo |
|---|---|---|
| {{ui:Marca nueva para ensambles y partes}} | La marca enviada se cierra. Las piezas iguales que se quedan, o que se hagan después, reciben otra | Casi siempre |
| {{ui:Marca nueva para ensambles; las partes iguales conservan la suya}} | Las vigas reciben otra marca, pero una placa o un ángulo que es igual en todas partes conserva una sola, y cada envío dice cuántas lleva | Ángulos y placas que se repiten en todo el proyecto |
| {{ui:La misma marca; se cuentan en el envío siguiente}} | B1 sigue siendo B1 para todas, y el plano y las listas de cada envío dan solo su cantidad. El envío siguiente de B1 es su revisión siguiente | Cuando el taller quiere una sola marca para piezas iguales, por entregas |

## Qué se congela y qué no

| Se congela | No se congela |
|---|---|
| La forma, el lugar, los agujeros, los cortes y las soldaduras de las piezas | Planos generales, elevaciones y detalles de conexión en obra: siguen al modelo. En ellos, las marcas enviadas no cambian |
| Las marcas de ensambles y partes | Las piezas que no se enviaron, también las que se unen con las enviadas |
| Las cantidades | IFC, KISS, DXF de placas y [acomodo de placas](topic:plate-nesting): se hacen con el modelo de hoy |
| Los planos de partes y ensambles, con su revisión | Etapas, lotes y cargas de camión: usted sigue marcando lo hecho |
| Las listas de partes, ensambles, pernos de taller y de obra, soldaduras, cortes y placas, y los archivos NC | El concreto y sus varillas: tienen [su propio registro de lo enviado](topic:reinforced-concrete#marks-after-a-list-was-sent) |

Las listas y los archivos NC son los mismos archivos, byte por byte. En los planos, cada línea, texto y cantidad queda como se envió; solo se vuelve a escribir el PDF que los contiene.

Una pieza que se queda y se une con una enviada puede cambiar, pero no de modo que altere los agujeros, placas o cortes de la enviada. Por ejemplo, una viga más peraltada necesita otros agujeros en su columna: si la columna ya se envió, el cambio no se permite y el mensaje dice qué hacer.

## Obtener los archivos otra vez

1. En {{ui:Producción}} › {{ui:Envíos}}, haga clic en el envío en la tabla, a menos que sus datos ya estén abajo: el recién enviado ya está abierto.
2. En {{ui:Archivos como se enviaron:}}, presione {{ui:Listas (Excel)}}, {{ui:Archivos NC}} o {{ui:Planos (PDF)}}.

Salen como se enviaron, sin importar cómo esté hoy el modelo. {{ui:Colorear el modelo por envío}} muestra qué piezas van en cada uno, y {{ui:Mostrar en el modelo}} selecciona las de uno.

## Cambiar algo que ya se envió

Primero avise al taller. Después:

1. En {{ui:Envíos}}, haga clic en el envío, si sus datos no están abiertos, y presione {{ui:Abrir revisión}}….
2. Elija si podrá cambiar todo el envío o solo las piezas seleccionadas en el modelo. Si el taller ya cortó o soldó algo, la ventana lo dice. Escriba el {{ui:Motivo}} y presione {{ui:Abrir la revisión}}.
3. Cambie el modelo. {{ui:Qué es diferente}} dice qué piezas cambiaron, se borraron o se agregaron, y qué había hecho ya el taller con ellas.
4. Presione **Enviar revisión B** (o C, y así), lea lo que va y envíelo. El taller recibe un paquete nuevo. Solo se emiten otra vez las hojas que cambiaron.

Lo que se envió antes se conserva en {{ui:Antes}}, con sus propios archivos. Cuando solo cambian algunas piezas de una marca, esas reciben otra y las demás conservan la suya: de tres B1, si una se alarga, B1 queda para dos y la tercera recibe una marca nueva. Si las tres cambian igual, siguen siendo B1. Pero si la misma marca también fue en otro envío, las que cambian siempre reciben una marca nueva, para que en el taller ninguna marca nombre dos piezas distintas.

Si abrió la revisión solo para algunas piezas y también tiene que cambiar otra de ese envío, selecciónela en el modelo y presione {{ui:Agregar las seleccionadas}}.

Si al final no cambia nada, presione {{ui:Cerrar sin cambios}} y las piezas quedan congeladas de nuevo.

### Agregar piezas iguales

- **Al mismo envío:** abra una revisión, seleccione las piezas nuevas en el modelo y presione {{ui:Agregar las seleccionadas}}. Toman la marca enviada y la revisión dice la cantidad nueva. Desde ese momento van con esa revisión: otro envío las deja fuera y lo dice.
- **En otro envío:** modélelas y envíelas cuando toque. Tienen su propia marca.

### Quitar una pieza, o todo el envío

- Una pieza: abra una revisión para ella, bórrela del modelo y envíe la revisión. Aparece como borrada, en la ventana y en las listas que recibe el taller. Si ya no queda nada del envío, envíe la revisión de todos modos: le dice al taller que todo queda cancelado.
- Todo el envío, porque no era ese: presione {{ui:Anular el envío}}…. El registro queda, tachado, con sus archivos. También se puede con una revisión abierta. Si el taller ya marcó algo como hecho, no se puede anular: abra una revisión.

Si acaba de enviarlo, basta con {{ui:Deshacer}}.

## Cuando varias personas trabajan en el proyecto

- En una [sesión en vivo](topic:work-live) o en el [servidor del taller](topic:shop-server), todos ven lo que se envió y nadie lo cambia.
- Si dos personas envían la misma pieza al mismo tiempo, cuenta la primera. La otra recibe un mensaje y envía lo que falte.
- Si alguien cambió una pieza justo antes de que usted la enviara, su envío se deshace y el mensaje dice qué pieza fue. Revísela y envíe de nuevo.
- En el servidor del taller, enviar pide el permiso de emitir. Abrir una revisión, agregarle piezas de ese envío o anular pide también el de desbloquear. Sin el permiso de cambiar el estado de producción, las piezas se envían pero no quedan marcadas como emitidas al taller, y la ventana lo dice. Quien solo tiene algunas fases o zonas del edificio puede enviar, abrir una revisión o anular un envío cuando todas sus piezas son de su parte, y también todas las demás piezas con las mismas marcas: las que se quedan recibirían otra marca. Lo demás lo hace alguien con permiso sobre toda la obra. Si alguien tiene [reservada](topic:shop-server#reserve-pieces-while-you-work-on-them) una pieza que usted envía, se le avisa, y se envía.
- Al [unir las copias de dos personas](topic:versions-and-compare#merge-the-copies-of-two-people), si una cambió lo que la otra envió, el programa pregunta: {{ui:Como se envió}}, o {{ui:Tomar el cambio y abrir revisión}}. Si una de las dos envió una revisión, sus piezas llegan como dice esa revisión, sin preguntar.

## Un proyecto que ya se había enviado antes de este botón

1. Guarde una copia del archivo.
2. Compare el modelo con los papeles que tiene el taller: marcas, cantidades y revisiones. Manda lo que el taller tiene en la mano.
3. Si algo de lo enviado ya cambió en el modelo, regréselo a como se envió antes de usar el botón, o déjelo fuera por ahora. [Comparar](topic:versions-and-compare#bring-back) puede traerlo de vuelta si guardó una versión de ese día.
4. Seleccione las piezas que ya se enviaron, abra {{ui:Enviar a producción…}} y ponga en {{ui:Fecha}} el día en que de verdad se enviaron, con una nota.
5. Lea la revisión previa. Lo que conviene ver es **Hojas que van como ya estaban emitidas**, con su número. Las hojas con revisión nueva son distintas de lo que se emitió, muchas veces en la cantidad: entonces entregue la hoja nueva al taller.
6. Si las marcas que aparecen no son las que tiene el taller, presione {{ui:Cancelar}}. El botón congela las marcas de hoy y no puede saber cuáles eran las anteriores.

## Dudas frecuentes

**¿Es lo mismo que bloquear?** No. [Bloquear](topic:select-and-change#lock-parts-and-assemblies) evita que cambie un miembro por error, pero sus marcas, cantidades y planos se vuelven a calcular. Lo enviado solo se abre con una revisión: {{ui:Desbloquear}} no lo abre.

**¿Es lo mismo que emitir los planos?** Enviar emite las hojas que lo necesitan, y además cierra la cantidad, guarda las listas y los archivos NC e impide los cambios. No hace falta emitirlas antes.

**¿Es lo mismo que un lote?** Un [lote](topic:production#make-lots) dice qué se fabrica junto, y sus listas se calculan otra vez cada vez. Puede enviar un lote completo.

**¿{{ui:Renumerar todo}} cambia lo enviado?** No. Las marcas enviadas se quedan.

**¿Puedo mover todo el edificio?** No mientras tenga piezas congeladas: el movimiento no se permite y no cambia nada.

**¿Por qué el plano en pantalla se ve un poco distinto del que se envió?** La ventana {{ui:Planos}} dibuja la hoja de hoy. La que se envió es la que entrega el envío.

**¿Ocupa mucho?** La ventana dice cuánto antes de enviar. Tres vigas ocupan unos 7 kB. Si no hay espacio, no se envía nada y se le dice qué liberar.

**¿Y un compañero con una versión anterior?** Un archivo con envíos no se abre ahí. {{ui:Guardar para 0.10}} hace una copia sin ellos. Ahí las piezas enviadas van bloqueadas y con sus marcas, pero esa versión puede desbloquearlas. Se niega cuando esa versión daría una marca enviada a otra pieza.
