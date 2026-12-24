---
title: Dibujar fuera de la rejilla y en un plano de trabajo
summary: Tome extremos, puntos medios y caras del acero, escriba puntos a partir de otro, fije un plano de trabajo en un nivel, una línea de rejilla, tres puntos o una cara, y guárdelo con un nombre.
keywords: plano de trabajo, ajuste, referencia a objetos, fuera de rejilla, desfase, relativo, polar, coordenadas, distancia a lo largo, punto medio, extremo, cara, inclinado, plano de cubierta, plano con nombre, mover y copiar en un plano, alzado de un plano
from: 84ff6ad7
---

No todo el acero empieza en un cruce de rejilla. Mientras coloca algo, el puntero también toma lugares del acero, usted puede escribir un punto, y un plano de trabajo mantiene todos los puntos en un mismo lugar plano: la línea de un pórtico, la pendiente de una cubierta, la cara de un pilar.

## Tomar lugares del acero

Elija una herramienta de colocación ({{ui:Pilar}}, {{ui:Viga}}, {{ui:Diagonal}}, {{ui:Placa}}, {{ui:Zapata}} y las demás) y acerque el puntero a lo que quiere. Un pequeño letrero a su lado dice qué se toma, y la barra de estado, dónde está. En {{ui:Puntos}}, en el panel {{ui:Propiedades}}, marque lo que toma el puntero:

- **{{ui:Cruces de la rejilla}}**, de todas las rejillas.
- **{{ui:Extremos}}**, **{{ui:Puntos medios}}** y **{{ui:Cruces de piezas}}**: sobre la línea con la que se dibuja una barra, no sobre su acero cortado.
- **{{ui:Perpendicular a una pieza}}**: el lugar de una barra que queda a escuadra desde el primer punto.
- **{{ui:Esquinas del acero}}** y **{{ui:Bordes del acero}}**: de las piezas como quedan hechas, también las placas.
- **{{ui:Sobre una pieza o un eje}}**: cualquier lugar a lo largo, redondeado al {{ui:Paso de captura (mm)}}.
- **{{ui:Cualquier punto del plano}}**: también el espacio vacío, en el plano de trabajo, o en el nivel o la línea que esté viendo.

**Una distancia a lo largo de una barra.** Escríbala en {{ui:Distancia a lo largo de una pieza (mm)}}, por ejemplo `1500`, y señale la barra cerca de uno de sus extremos: se toma el lugar a 1500 mm de ese extremo.

## Escribir un punto

Escriba en {{ui:Escribir un punto}} y pulse {{key:Enter}}:

| Escriba | Es |
|---|---|
| `6000, 7000, 4000` | x, y, z en el edificio |
| `1200, 800` | a lo ancho y a lo alto en el plano de trabajo; solo cuando hay uno |
| `@1500, 0` | desde el último punto: en el plano de trabajo, sus dos direcciones; si no, x e y (y z) del edificio |
| `@2000<45` | a 2000 mm del último punto, a 45 grados |

El último punto es el que tomó con un clic o escribió. Para medir desde otro, elija {{ui:Desde un punto…}} y haga clic en él: no coloca nada. El texto sobre ese botón dice desde dónde se mide.

## Fijar un plano de trabajo

La lista {{ui:Plano de trabajo}} de la barra de vista tiene los niveles, las líneas de todas las rejillas y los planos que guardó. El plano de un [dibujo de fondo](topic:backgrounds) se toma en sus ajustes, con {{ui:Dibujar en su plano}}. En {{ui:Nuevo}}:

- **{{ui:Tres puntos…}}**: su origen, un punto en su primera dirección y cualquier otro punto del plano.
- **{{ui:Cara del acero…}}**: haga clic en una cara de una barra o de una placa. En un elemento curvo, el plano toca la cara donde ha hecho clic, y una cara que sigue plana a lo largo de la curva es un solo plano. Las chapas dobladas y conformadas no tienen una única cara; use tres puntos.

Mientras un plano está en uso, su nombre está en la barra de vista y el plano se dibuja en el modelo con sus dos direcciones, x′ e y′. Todo punto que elija o escriba cae en él: lo que se toma por delante o por detrás se lleva a escuadra hasta el plano, y el letrero dice cuánto. {{ui:Verlo de frente}} gira la vista de frente al plano. {{ui:Sin plano de trabajo}} lo quita.

En {{ui:Planos de trabajo}}, en el panel {{ui:Modelo}}, puede mover el plano hacia usted o alejarlo una distancia, y guardarlo.

## Mover y copiar en el plano

- Arrastre una pieza seleccionada: se queda en el plano, y sus extremos toman los lugares que hay en él.
- Elija {{ui:Mover}} ({{key:M}}), haga clic en el punto de partida y en el de llegada, o escriba `@1000<90`. Marque {{ui:Conservar el original (hacer una copia)}} en el panel para copiar.

## Guardar un plano con un nombre

1. En {{ui:Planos de trabajo}}, escriba un nombre y elija {{ui:Guardar}}.
2. Ahora está en la lista de planos de trabajo y en la lista de {{ui:Alzado}}, donde tiene su propia {{ui:Profundidad}}.
3. Marque {{ui:Dibujo}} a su lado para tener un alzado de él en los [planos](topic:drawings), con las líneas que lo cruzan, y sus niveles cuando es vertical. La hoja aparece cuando hay barras dentro de su profundidad.

:::note
Un plano guardado se queda donde está. No sigue al pilar o a la viga del que se tomó: cuando el acero se mueva, tome el plano de nuevo.
:::

Un archivo con otras rejillas o planos guardados no se puede abrir en versiones anteriores. {{ui:Guardar para 0.10}} escribe una copia sin ellos y dice cuántos quedaron fuera; el acero queda donde estaba.

Véase también [Configurar rejillas y niveles](topic:grids-and-levels) y [Colocar pilares, vigas y diagonales](topic:place-members).
