---
title: Guardar versiones, comparar y unir
summary: Guarde el modelo como está hoy con un nombre, vea qué cambió desde entonces y qué volver a emitir, recupere piezas y una las copias de dos personas.
keywords: versión, versiones, comparar, comparación, diferencia, qué cambió, revisión, recuperar, restaurar, deshacer, anterior, respaldo, unir, fusionar, dos copias, colega, conflicto, volver a emitir, diferencia de peso
from: b525f4d0
---

La pestaña {{ui:Comparar}} bajo la vista responde tres preguntas: qué no es igual que antes, qué hay que volver a emitir por eso y cómo volver atrás.

## Guardar una versión

1. Abra la pestaña {{ui:Comparar}} y elija {{ui:Guardar una versión…}}.
2. Póngale un nombre, por ejemplo "Emitido para aprobación", y una nota si quiere.
3. Guarde el modelo. Las versiones están dentro de su propio archivo `.detailcraft`.

Marque {{ui:Guardar una cada vez que se emitan planos}} para que se haga sola en cada emisión. Es un ajuste de este navegador.

- {{ui:Verla}} muestra la versión en 3D, solo para verla. El modelo no cambia.
- {{ui:Abrir como copia}} la abre como otro modelo. {{ui:Guardar como archivo}} la escribe en un archivo aparte.
- Un archivo admite hasta 100 versiones y 20 MB de ellas, para que guardar siga siendo rápido. Una estructura de 4700 miembros ocupa de 0.2 a 0.6 MB por versión.
- Una versión tiene el acero, las conexiones, zapatas, escaleras, hormigón, ejes, niveles, fases, reglas de marcas, y las notas y cambios de cotas de los planos. No tiene los registros de emisión, imágenes, fondos, modelos de referencia, resultados de interferencias ni incidencias con otras disciplinas.
- {{ui:Guardar para 0.10}} deja fuera las versiones y lo dice. En una sesión en vivo, una versión grande no llega a los demás.

## Ver qué cambió

Elija {{ui:Comparar}} junto a una versión, o {{ui:Comparar con un archivo…}} para otro archivo del modelo.

- Las piezas se emparejan por su número en el modelo. Si los archivos no son copias de un mismo modelo, o un número es otro, se emparejan por lugar y forma. La pestaña dice de qué manera se hizo y cuántas revisar.
- Si se movió todo el modelo, se dice una vez y no en cada pieza.
- La lista va conjunto por conjunto. Cada línea dice qué no es igual: sección, material, longitud, lugar, giro, taladros, cortes, soldaduras, tornillos, valores de una conexión, marcas, fase.
- Muestre solo lo que {{ui:Cambia un plano de taller}}, {{ui:Cambia el montaje}} o {{ui:Cambia el peso}}, un tipo de elemento, un tipo de cambio o una marca que escriba.
- {{ui:Uno sobre otro}} colorea las piezas en la vista: verde añadida, rojo quitada, ámbar movida, morado cambiada. Las aristas muestran dónde estaba la pieza. {{ui:Lado a lado}} pone la versión anterior al lado del modelo. Haga clic en una pieza de color para hallar su línea, o en {{ui:Ver}} en una línea para ir a la pieza.
- {{ui:Peso}} tiene la diferencia por sección, como la cuenta la lista de piezas: sin descontar taladros ni entalladuras, y sin tornillos ni metal de soldadura.

La comparación no se repite sola. Después de un cambio la pestaña lo dice: pulse {{ui:Comparar de nuevo}}.

## Ver qué ya estaba hecho

Cuando se lleva la [producción](topic:production) del modelo, la lista dice además, por cada conjunto que cambió, hasta dónde va en el taller y en qué camión salió:

- Se hizo antes de que la pieza cambiara: hay que revisar el acero.
- El acero está bien, pero la marca pintada es otra.
- El acero es como está ahora en el modelo, o se revisó después del cambio.
- La pieza ya no está en el modelo, o ahora está soldada a otra.

{{ui:Ya cortado o más avanzado}}, en la primera lista, muestra solo esas. Los informes en PDF, Excel y CSV lo llevan en su propia columna. Qué hacer con cada pieza se decide en la lista {{ui:Por revisar}} de la pestaña {{ui:Producción}}.

Solo dibujada o emitida no cuenta como hecha.

## Ver qué volver a emitir

{{ui:Volver a emitir}} enumera los planos, archivos NC y listas que ya no son iguales, con la revisión en que cada plano se emitió por última vez.

**Mire las marcas.** Después de un cambio, una marca puede nombrar otra pieza: la pestaña dice "b2 ahora es otra pieza; la de esta forma era b1". Un archivo de corte o una copia con esa marca en el taller queda equivocado desde entonces. Las marcas emitidas con revisión se conservan, así que esto pasa con las que no se emitieron.

Un plano de pieza o de conjunto aparece cuando cambió su propia pieza, sus marcas o su cantidad. Las plantas, elevaciones, planta de anclajes y detalles de obra aparecen cuando cambió acero que muestran: mírelos antes de emitir.

{{ui:Qué cambió desde que se emitió}} no necesita una versión. Toma cada plano emitido y dice si sus piezas están como en su última emisión. La tabla da las marcas que cambiaron. Las piezas añadidas después no están en esa lista.

El informe en PDF, Excel o CSV tiene las líneas que muestran los filtros y todas las demás tablas.

## Recuperar

- **Todo:** {{ui:Recuperar…}} junto a la versión. {{ui:Guardar lo de hoy como versión y recuperar}} es la forma segura. Los registros de emisión y lo que una versión no guarda quedan como están hoy. También el estado en taller, los lotes y las cargas de camión.
- **Algunas piezas:** compare con la versión, marque las líneas y elija {{ui:Recuperar lo elegido}}. Una pieza añadida después se quita. Antes de hacerlo ve qué más tiene que venir, como la viga de una conexión, qué conexiones se quitan o no vienen, y los problemas nuevos.

En los dos casos es un solo paso para deshacer. Las estructuras de formulario, barandillas y escalas solo vuelven con la versión completa.

Antes de recuperar una versión o una pieza se le dice qué piezas ya estaban hechas y son distintas de lo que tendrá el modelo, y cuáles vuelven a ser correctas. Las primeras pasan a la lista {{ui:Por revisar}}. Una pieza que vuelve tiene el estado que tenía.

## Unir las copias de dos personas

Dos personas tomaron el mismo archivo y cada una trabajó en él. Una abre su propia copia y elige {{ui:Unir la copia de un colega…}}.

1. Elija el archivo del colega. Tiene que ser una copia del mismo modelo; si no, la unión se rechaza.
2. Si los dos tienen una versión en común, ese es el punto de partida. Si no, indique el archivo del que partieron. Sin él no se puede distinguir una pieza que uno añadió de una que el otro borró.
3. Lo que solo uno cambió se toma solo. Aquello en lo que no coinciden se enumera, uno por uno: los dos lo cambiaron, uno borró lo que el otro cambió, dos conexiones en un extremo, una pieza que los dos modelaron. También los elementos de hormigón, las barras sueltas, las líneas de eje y los niveles se miran uno por uno.
4. Decida cada caso. Una pieza se toma entera de una copia: no se mezclan la longitud de una y los taladros de la otra.
5. {{ui:Guardar lo mío como versión y unir}}; después mire los problemas y haga la [revisión de interferencias](topic:clash-check).

Las piezas nuevas de las dos copias pueden tener el mismo número interno, que nadie ve. Entonces quedan todas, y las de la copia del compañero reciben otro número, con sus uniones, soldaduras, notas y registros. La pestaña dice cuántas. Las marcas no cambian por eso.

El estado en taller de las dos copias entra. Cuando los dos cambiaron el estado de las mismas piezas y el orden importa, como un corte marcado en una y quitado en la otra, se le pregunta cuál es la última palabra. Una carga o un lote que los dos cambiaron se toma entero de una copia. Si después una pieza está en dos camiones, se le pregunta en cuál se fue.

Para trabajar en un modelo al mismo tiempo, vea [Detallar en vivo](topic:work-live).

Si una copia envió piezas a producción y la otra las cambió, pregunta si se quedan como se enviaron o si se abre una revisión. Si las dos enviaron las mismas piezas, usted dice de qué envío son; el otro conserva sus archivos y lo dice ([Enviar a producción](topic:send-to-production)).

## Versiones en el servidor del taller

En un proyecto del [servidor del taller](topic:shop-server), {{ui:Versiones en el servidor del taller}} muestra las que el servidor guardó solo. {{ui:Comparar}} junto a una compara el modelo con ella, y desde ahí puede recuperar algunas piezas. {{ui:Comparar}} en la página del proyecto hace lo mismo.

## Lo que no hace

- No compara los planos línea por línea, solo el acero que muestran.
- El hormigón se indica elemento por elemento, no barra por barra.
- No dice quién hizo un cambio. En el servidor del taller sí lo dice {{ui:Cambios}}, en la página del proyecto.
