---
title: Revisar las anclas en el concreto
summary: Revise el concreto alrededor de anclas y pernos de cabeza según ACI 318 capítulo 17, indique cómo baja el cortante, use refuerzo de anclaje, tome tamaños mayores y entregue un informe al ingeniero. Es una ayuda hasta que un ingeniero la revise.
keywords: ancla, varilla de anclaje, perno de anclaje, ACI 318, capítulo 17, desprendimiento, extracción, desprendimiento lateral, palanca, distancia al borde, empotramiento, levantamiento, llave de cortante, fricción, refuerzo de anclaje, horquilla, posinstalada, sismo, perno de cabeza, Design Guide 1
from: f65f6069
---

Unas anclas con resistencia de sobra todavía pueden arrancar un pedazo del concreto. Esta revisión mira ese pedazo: bajo las placas base, en las [placas embebidas](topic:embedded-plates) y en los pies, postes, placas de muro y barandales de una [escalera](topic:stair-strength).

:::warning
Es una **ayuda hasta que un ingeniero la revise**. Usted dice cómo es el concreto; DetailCraft no lo sabe. Lo que quede vacío y haga falta sale **sin revisar**, y entonces la respuesta nunca es "todos dentro de 1". La zapata, el muro o la losa en sí son otra revisión.
:::

## Revisar las anclas de una placa base

1. Seleccione la placa base y dele sus fuerzas en {{ui:Revisión de resistencia, AISC 360-22}}. Use LRFD: ACI 318 no tiene otras cargas. Agregue también el caso con menos carga hacia abajo, porque muchas veces es el peor para las anclas.
2. Presione {{ui:Revisar las anclas en el concreto}}.
3. Elija el {{ui:Código}}: ACI 318-19 o ACI 318-25. Pregunte a su ingeniero cuál usa la obra.
4. En {{ui:Bordes y espesor}}, tómelos de la zapata donde [se apoya](topic:base-plates#base-plates-and-footings) la placa, o escríbalos. En un pedestal, sus lados son los bordes y su altura es el espesor, salvo que las anclas sigan dentro de la zapata. Un lado vacío se toma como lejano, y el informe lo dice.
5. Diga cómo terminan las anclas en el concreto: con tuerca o cabeza, con o sin placa de rondana, o con gancho.
6. En {{ui:El cortante baja por}}, elija la fricción, la llave de cortante o las anclas. Mientras no elija, el cortante queda sin revisar.
7. Lea la tabla, el dibujo y {{ui:Sin revisar}}.

El dibujo muestra los bordes del concreto, lo que se desprende en tensión y hacia un borde, y la tensión de cada ancla.

## Cómo baja el cortante

| Camino | Qué se revisa | Cuidado |
|---|---|---|
| Fricción bajo la placa | 0.4 veces lo que presiona hacia abajo en el mismo caso | No se cuenta contra un sismo, ni cuando nada presiona hacia abajo |
| La llave de cortante | El concreto que presiona, el pedazo que desprende, la llave, su soldadura y la placa | Al menos cuatro anclas; la llave solo sostiene el cortante perpendicular a su cara ancha |
| Las anclas | Acero, desprendimiento hacia cada borde, palanca, la flexión del ancla a través del mortero, y tensión con cortante | Los agujeros son grandes. Solo la fila que va adelante toma el cortante, salvo que las rondanas de placa estén soldadas o, con agujeros redondos, usted diga que ningún ancla puede deslizar |

No se revisa una columna metida en el concreto que toma el cortante con sus propias caras.

Cuando la placa tiene [ranuras para las anclas](topic:base-plates), un ancla desliza en su ranura hasta que se suelda su rondana, sin importar lo que usted haya dicho, y las anclas pueden quedar fuera del centro: mida otra vez los bordes cuando estén coladas. Cómo se flexionan las rondanas sobre ranuras o agujeros muy anchos sale sin revisar, salvo que el cortante baje por fricción o por una llave y nada jale.

## Refuerzo de anclaje

Cuando el pedazo que se desprende es débil, unas horquillas o estribos pueden sostenerlo. En {{ui:Refuerzo de anclaje}} indique la varilla, sus ramas y dónde está. La revisión toma entonces las varillas en lugar del desprendimiento, y mira su largo a los dos lados de él. DetailCraft no dibuja estas varillas en la zapata: el plano de anclas las nombra, y sus planos de concreto deben mostrarlas.

## Sismo

Marque la casilla en {{ui:Sismo}} cuando su ingeniero lo diga. Luego elija cuál de los caminos de ACI 318 17.10 siguen las fuerzas. DetailCraft no aumenta las fuerzas: deben ser las del camino que elija.

## Anclas posinstaladas

Su resistencia sale solo del informe del fabricante. Escriba lo que el informe da para esa ancla en su concreto. Nada se llena por usted, y lo que falta sale sin revisar. Solo anclas mecánicas: las adhesivas no se revisan.

## Tomar tamaños mayores

{{ui:Proponer tamaños}} prueba anclas más profundas y gruesas, una placa más gruesa y una llave mayor. Muestra cada cambio, y un solo deshacer los quita todos. Nunca cambia el concreto, sus bordes ni el número de anclas. Cuando no alcanza, dice qué sigue sobre 1 y qué más ayuda.

## En los planos

El plano de anclas muestra, para cada arreglo, la profundidad y lo que sobresale, en qué terminan las anclas, el concreto más allá de las anclas de afuera, y el refuerzo de anclaje cuando lo usa. {{ui:Informe (PDF)}} agrega el dibujo, las fuerzas de cada ancla, cada estado límite con su sección de ACI 318, y lo que el ingeniero debe confirmar.

## Qué no se revisa

- Anclas adhesivas, y anclas en concreto ligero sobre lámina.
- Una placa base con momento en los dos sentidos a la vez, y una con llave que se flexiona en los dos sentidos mientras las anclas jalan.
- Una llave de cortante que no está a escuadra con los bordes del concreto.
- Varillas con cabeza como refuerzo de anclaje; anclas donde una pieza de concreto fluye en un sismo; fatiga e impacto.
- La zapata, losa o muro en sí, y otras anclas, agujeros o juntas cerca de estas.

Siguiente: [Poner una placa con pernos en el concreto](topic:embedded-plates).
