---
title: Comprobar los anclajes en el hormigón
summary: Compruebe el hormigón alrededor de anclajes y pernos conectadores según ACI 318 capítulo 17, indique cómo baja el cortante, use armadura de anclaje, tome tamaños mayores y entregue un informe al ingeniero. Es una ayuda hasta que un ingeniero la revise.
keywords: anclaje, barra de anclaje, perno de anclaje, ACI 318, capítulo 17, desprendimiento, extracción, desprendimiento lateral, palanca, distancia al borde, empotramiento, levantamiento, tope de cortante, rozamiento, armadura de anclaje, horquilla, post-instalado, sismo, perno conectador, Design Guide 1
from: f65f6069
---

Unos anclajes con resistencia de sobra todavía pueden arrancar un pedazo del hormigón. Esta comprobación mira ese pedazo: bajo las placas base, en las [placas embebidas](topic:embedded-plates) y en los pies, postes, placas de muro y barandillas de una [escalera](topic:stair-strength).

:::warning
Es una **ayuda hasta que un ingeniero la revise**. Usted dice cómo es el hormigón; DetailCraft no lo sabe. Lo que quede vacío y haga falta sale **sin comprobar**, y entonces la respuesta nunca es "todos dentro de 1". La zapata, el muro o la losa en sí son otra comprobación.
:::

## Comprobar los anclajes de una placa base

1. Seleccione la placa base y dele sus fuerzas en {{ui:Comprobación de resistencia, AISC 360-22}}. Use LRFD: ACI 318 no tiene otras cargas. Añada también el caso con menos carga hacia abajo, porque muchas veces es el peor para los anclajes.
2. Pulse {{ui:Comprobar los anclajes en el hormigón}}.
3. Elija la {{ui:Norma}}: ACI 318-19 o ACI 318-25. Pregunte a su ingeniero cuál usa la obra.
4. En {{ui:Bordes y espesor}}, tómelos de la zapata donde [se apoya](topic:base-plates#base-plates-and-footings) la placa, o escríbalos. En un pedestal, sus lados son los bordes y su altura es el espesor, salvo que las barras sigan dentro de la zapata. Un lado vacío se toma como lejano, y el informe lo dice.
5. Diga cómo terminan los anclajes en el hormigón: con tuerca o cabeza, con o sin arandela de placa, o con gancho.
6. En {{ui:El cortante baja por}}, elija el rozamiento, el tope de cortante o los anclajes. Mientras no elija, el cortante queda sin comprobar.
7. Lea la tabla, el dibujo y {{ui:Sin comprobar}}.

El dibujo muestra los bordes del hormigón, lo que se desprende a tracción y hacia un borde, y la tracción de cada anclaje.

## Cómo baja el cortante

| Camino | Qué se comprueba | Cuidado |
|---|---|---|
| Rozamiento bajo la placa | 0.4 veces lo que presiona hacia abajo en el mismo caso | No se cuenta contra un sismo, ni cuando nada presiona hacia abajo |
| El tope de cortante | El hormigón que presiona, el pedazo que desprende, el tope, su soldadura y la placa | Al menos cuatro anclajes; el tope solo sostiene el cortante perpendicular a su cara ancha |
| Los anclajes | Acero, desprendimiento hacia cada borde, palanca, la flexión del anclaje a través del mortero, y tracción con cortante | Los taladros son grandes. Solo la fila que va adelante toma el cortante, salvo que las arandelas de placa estén soldadas o, con taladros redondos, usted diga que ningún anclaje puede deslizar |

No se comprueba un pilar metido en el hormigón que toma el cortante con sus propias caras.

Cuando la placa tiene [rasgados para los anclajes](topic:base-plates), un anclaje desliza en su rasgado hasta que se suelda su arandela, diga usted lo que diga, y los anclajes pueden quedar fuera del centro: mida otra vez los bordes cuando estén hormigonados. Cómo flectan las arandelas sobre rasgados o taladros muy anchos sale sin comprobar, salvo que el cortante baje por fricción o por una llave y nada tire.

## Armadura de anclaje

Cuando el pedazo que se desprende es débil, unas horquillas o estribos pueden sostenerlo. En {{ui:Armadura de anclaje}} indique la barra, sus ramas y dónde está. La comprobación toma entonces las barras en lugar del desprendimiento, y mira su largo a los dos lados de él. DetailCraft no dibuja estas barras en la zapata: el plano de anclajes las nombra, y sus planos de hormigón deben mostrarlas.

## Sismo

Marque la casilla en {{ui:Sismo}} cuando su ingeniero lo diga. Luego elija cuál de los caminos de ACI 318 17.10 siguen las fuerzas. DetailCraft no aumenta las fuerzas: deben ser las del camino que elija.

## Anclajes post-instalados

Su resistencia sale solo del informe del fabricante. Escriba lo que el informe da para ese anclaje en su hormigón. Nada se llena por usted, y lo que falta sale sin comprobar. Solo anclajes mecánicos: los adhesivos no se comprueban.

## Tomar tamaños mayores

{{ui:Proponer tamaños}} prueba anclajes más profundos y gruesos, una placa más gruesa y un tope mayor. Muestra cada cambio, y un solo deshacer los quita todos. Nunca cambia el hormigón, sus bordes ni el número de anclajes. Cuando no alcanza, dice qué sigue sobre 1 y qué más ayuda.

## En los planos

El plano de anclajes muestra, para cada arreglo, la profundidad y lo que sobresale, en qué terminan los anclajes, el hormigón más allá de los anclajes de fuera, y la armadura de anclaje cuando la usa. {{ui:Informe (PDF)}} añade el dibujo, las fuerzas de cada anclaje, cada estado límite con su sección de ACI 318, y lo que el ingeniero debe confirmar.

## Qué no se comprueba

- Anclajes adhesivos, y anclajes en hormigón ligero sobre chapa nervada.
- Una placa base con momento en los dos sentidos a la vez, y una con tope que se flecta en los dos sentidos mientras los anclajes tiran.
- Un tope de cortante que no está a escuadra con los bordes del hormigón.
- Barras con cabeza como armadura de anclaje; anclajes donde una pieza de hormigón fluye en un sismo; fatiga e impacto.
- La zapata, losa o muro en sí, y otros anclajes, taladros o juntas cerca de estos.

Siguiente: [Poner una placa con pernos en el hormigón](topic:embedded-plates).
