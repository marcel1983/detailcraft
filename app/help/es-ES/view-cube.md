---
title: El cubo de vista
summary: Haga clic en una cara, arista o esquina del cubo de la esquina de la vista para mirar desde allí, arrástrelo para orbitar, gire el anillo de la brújula, avance por las vistas de cara y vuelva a la vista inicial.
keywords: cubo de vista, viewcube, cubo, brújula, norte, vista inicial, vistas estándar, superior, frontal, derecha, iso, esquina, arista, orbitar, girar vista, icono de ejes, indicador de esquina, navegación
from: 69e915e2
---

El cubo de vista está en la esquina superior derecha de la vista 3D, bajo la barra de vista (solo en {{ui:3D}}: {{ui:Planta}} y {{ui:Alzado}} ya miran de frente al modelo). Gira con la vista, así que siempre indica hacia dónde mira: {{ui:Superior}} queda arriba, {{ui:Frontal}} mira hacia el sur (el lado desde el que se ven las rejillas con letras en {{ui:Alzado}}), {{ui:Derecha}} mira hacia el este, a lo largo de las rejillas numeradas. Permanece translúcido hasta que apunte hacia él.

## Mirar desde un lado, una arista o una esquina

1. Apunte al cubo. La parte bajo el puntero se ilumina: el centro de una cara, una arista (se ilumina en las dos caras que comparte) o una esquina (en las tres caras).
2. Haga clic. La vista gira para mirar desde allí, conservando el mismo centro y el mismo zoom.

Hay 26 posiciones en las que puede hacer clic: 6 caras ({{ui:Superior}}, {{ui:Inferior}}, {{ui:Frontal}}, {{ui:Posterior}}, {{ui:Izquierda}}, {{ui:Derecha}}), 12 aristas y 8 esquinas. Una esquina da la clásica vista en tres cuartos; una arista queda a medio camino entre dos caras.

Una vista de cara del cubo es una vista 3D, no {{ui:Planta}} ni {{ui:Alzado}}: no se corta nada y el modelo puede seguir girando.

## Orbitar arrastrando el cubo

Arrastre el cubo para girar la vista, igual que al orbitar en la propia vista. Un arrastre nunca se toma como un clic, así que puede agarrar el cubo por cualquier punto.

## El anillo de la brújula

El anillo bajo el cubo tiene N, E, S y O.

- **Arrastre el anillo** para girar el modelo sobre el eje vertical, como si estuviera sobre una plataforma giratoria. El anillo sigue al puntero.
- **Haga clic en una letra** para mirar desde ese lado, conservando la inclinación con la que mira hacia abajo. En una vista desde arriba, la letra en la que hizo clic pasa a la parte inferior de la pantalla.

## Vistas de cara: flechas

Cuando mira directamente a una cara, aparecen pequeñas flechas alrededor del cubo:

- Los cuatro **triángulos** llevan la cara de ese lado al frente: el triángulo sobre el cubo muestra la cara que estaba arriba, y así sucesivamente.
- Las dos **flechas curvas** de la parte superior derecha giran la imagen un cuarto de vuelta en sentido horario o antihorario, sin cambiar la cara desde la que mira. Úselas para girar una planta de modo que un muro largo quede a lo ancho de la pantalla.

## Inicio

El botón con forma de casa, arriba a la izquierda del cubo, vuelve a la vista inicial en tres cuartos y encaja todo el modelo en pantalla, igual que el botón de ajustar. {{key:Home}} hace lo mismo cuando el cubo tiene el foco del teclado.

## Con el teclado

{{key:Tab}} hasta el cubo, y después:

| Tecla | Hace |
|---|---|
| {{key:left}} / {{key:right}} | elige una cara, arista o esquina alrededor del cubo, en pasos de un octavo de vuelta (los lectores de pantalla indican cuál) |
| {{key:up}} / {{key:down}} | elige una posición más alta o más baja, hasta {{ui:Superior}} o hasta {{ui:Inferior}} |
| {{key:Enter}} o {{key:Space}} | mira desde la posición elegida |
| {{key:Shift+left}} / {{key:Shift+right}} | gira la vista un cuarto de vuelta sobre el eje vertical |
| {{key:Home}} | la vista inicial |
| {{key:Esc}} | sale del cubo |

Las teclas pulsadas en el cubo se quedan en el cubo: no activan herramientas de DetailCraft.

## Coloque el cubo donde quiera

Descanse el puntero sobre el cubo: aparece un pequeño agarre de puntos en su borde superior. Arrastre el agarre para mover el cubo a cualquier parte de la vista. Cerca de una esquina, del centro de una arista o de una arista (a unos 24 px) se ajusta allí con el margen habitual; en cualquier otro sitio queda libre. Arrastrar el cubo en sí sigue girando la vista, y un clic sigue eligiendo un lado. El icono de ejes se queda donde está; suelte el cubo sobre él y los dos cambian de lado.

El sitio se guarda como una fracción de la vista, así que se mantiene cuando la ventana cambia de tamaño y el cubo nunca sale de la vista. Cada vista de una ventana dividida usa el mismo sitio, y este navegador lo recuerda.

Con el teclado: vaya con Tab al agarre, pulse {{key:Enter}} para empezar a moverlo, use las flechas ({{key:Shift}} para pasos mayores) y después {{key:Enter}} para soltar el cubo o {{key:Esc}} para cancelar.

Para devolverlo, haga doble clic en el agarre o pulse **Restablecer posición** (se muestra mientras el cubo está fuera de su esquina). Elegir el cubo arriba o abajo en {{ui:Ajustes}} también lo pone en esa esquina y borra el sitio libre.

## Icono de ejes o nada en su lugar

Abra {{ui:Ajustes}} ({{key:Mod+,}}), la pestaña {{ui:DetailCraft}}, y ponga **Indicador de esquina** en {{ui:Cubo de vista}} (el predeterminado), {{ui:Icono de ejes}} (un pequeño marcador X, Y, Z abajo a la izquierda: X rojo, Y verde, Z azul) o {{ui:Ninguno}}. Este navegador recuerda la elección. Véase [Ajustes de DetailCraft](topic:settings#corner-indicator).
