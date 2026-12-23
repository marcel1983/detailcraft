---
title: Cargar camiones y hacer listas de embarque
summary: Ponga conjuntos en camiones o contenedores con sus propios límites, revise medidas, peso y equilibrio, y haga el dibujo de carga y la lista de embarque.
keywords: camión, tráiler, remolque, contenedor, carga, plan de carga, embarque, envío, lista de embarque, lista de bultos, envío, entrega, atado, caja, centro de gravedad, centro de peso, equilibrio, embarque parcial, tornillos sueltos, precinto
from: 68c4a83a
---

En la pestaña {{ui:Producción}}, en {{ui:Cargas de camión}} usted dice qué va en cada camión. {{ui:Cargas de camión…}} en el menú {{ui:Más}} del grupo {{ui:Salida}} la abre.

:::warning
DetailCraft solo revisa medidas, peso y equilibrio. Las ataduras, el peso por eje, lo que aguanta la madera y los permisos de carretera corresponden a usted y al transportista.
:::

## Hacer las cargas

- {{ui:Carga nueva}}… hace una vacía. Póngale piezas por marca y cantidad, o selecciónelas en el modelo y pulse {{ui:Poner las seleccionadas}}.
- {{ui:Proponer cargas}}… llena los camiones que hagan falta. Primero van las más largas y pesadas, cada una en el lugar libre más bajo donde queda apoyada a los dos lados de su centro de peso. Es una primera idea: revísela y mueva lo que quiera. Si la carga queda muy hacia el frente o hacia atrás, lo que va una cosa detrás de otra cambia de lugar.

Escriba la longitud, el ancho y el alto del camión y **el peso que puede llevar**, según sus papeles. Al principio no hay ningún peso, para que no confíe en un número que no es suyo. Las dos medidas de contenedor ponen medidas interiores usuales: compárelas con las del suyo.

Una pieza demasiado larga, ancha, alta o pesada para el camión se nombra, con su medida y el límite.

## Mover las cosas en el camión

El dibujo muestra la carga desde arriba, desde el lado izquierdo y desde atrás. Cada cosa se dibuja con su medida exterior real, con sus chapas, y descansa como una caja sobre lo que se cargó antes. El frente del camión está a la izquierda del dibujo; por eso, desde arriba, su lado izquierdo está abajo.

- Arrastre una pieza en la vista desde arriba, o haga clic en ella y use las flechas del teclado (con {{key:Shift}}, pasos más grandes).
- Debajo del dibujo, escriba su lugar, gírela punta por punta o acuéstela de costado, o cambie el orden de carga.
- {{ui:Mover toda la carga}} mueve todo junto los milímetros que usted escriba.

Lo que está mal sale en rojo, en palabras: se pasa del extremo, del lado o del alto, pesa demasiado, no está apoyada a los dos lados de su centro de peso, o el centro de peso de la carga está muy lejos del medio. Usted decide cuánto es demasiado en {{ui:El camión y sus límites}}.

## Atados

Seleccione piezas pequeñas en el modelo y pulse {{ui:Atar las seleccionadas}}…. Viajan como una sola cosa, con la medida exterior y el peso de la caja que usted escriba.

## Los papeles

- {{ui:Dibujo de carga y lista (PDF)}}: la carga desde tres lados con las marcas, dónde va cada pieza, cada capa por separado cuando hay varias, y la lista de embarque con lugar para firmar, en su cajetín.
- {{ui:Lista (Excel)}} y **CSV**: la misma lista para una hoja de cálculo.

En {{ui:Lo que dice la lista de embarque}}, escriba la dirección, el transportista, el conductor, el número del camión, el del precinto y las notas. {{ui:Tornillos de obra que van sueltos}} son los que unen las piezas de esta carga, todos los de la obra o ninguno, con la reserva que usted pida.

## Enviar y recibir

1. {{ui:Enviar}}… deja la lista de embarque como está y marca las piezas como embarcadas. Si algo de la carga no está bien, le pide decir que ya lo revisó. También lo pide cuando el taller marca una etapa, como cortado o soldado, y piezas de esta carga todavía no la tienen. Una carga no sale con una pieza que ya no está en el modelo o que ya salió. Si dos personas envían la misma pieza en dos camiones, solo sale uno de los dos.
2. {{ui:Recibida}}… marca las piezas como recibidas. Señale las que no llegaron: quedan otra vez por embarcar y pueden ir en otra carga.

Después de enviar, un cambio del modelo no cambia la lista. {{ui:Deshacer el envío}} abre la carga otra vez.

{{ui:Verlas}}, junto a lo que falta por embarcar, da una tabla por marca: en total, embarcadas, recibidas, previstas y por embarcar. Se descarga en CSV o Excel.

## Conviene saber

- Aquí las piezas son cajas: una armadura o un pórtico ocupa todo el espacio a su alrededor, y nada se mete dentro de otra pieza.
- El centro de peso a lo largo de la pieza cuenta sus placas. A lo ancho de un perfil en U o un angular se toma en el medio de la sección, a unos centímetros del real.
- Una cosa descansa sobre la más alta de las que tiene debajo, con madera. Otra un poco más baja también cuenta como apoyo, con madera más gruesa.
- Las etapas, los lotes, las etiquetas y la tabla para el taller están en [Seguir la producción](topic:production).
