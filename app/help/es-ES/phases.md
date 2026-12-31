---
title: Fases
summary: Divida el modelo en fases (secuencias de montaje o entregas), muestre u oculte cada fase, asigne piezas a una fase y numere las marcas por fase.
keywords: fase, fases, gestor de fases, secuencia de montaje, entrega, lote, secuencia, ocultar fase, mostrar fase, filtro, numeración, prefijo de marca, por fase
from: 09fe49e1
---

Una fase es un grupo de piezas que se fabrican, entregan o montan juntas: una secuencia de montaje, una entrega, un lote. Cada pieza, cada zapata, cada escalera y cada elemento de hormigón (viga, pilar, losa o muro) está en una fase. Las barras leídas de un archivo no están en ninguna fase. Una conexión está en la fase de su pieza principal: la viga de una placa de extremo, el pilar de una placa base. Un modelo nuevo tiene una fase.

Para seguir lo que se le ha hecho a cada pieza, o dividir una fase en lotes para el taller, consulte [Seguir la producción](topic:production).

## El panel Fases

La sección {{ui:Fases}} del panel {{ui:Modelo}} enumera todas las fases:

- la casilla muestra u oculta la fase en la vista;
- el número, y un nombre que puede escribir (vacío = «Fase 2» y así sucesivamente);
- cuántas piezas contiene;
- el botón {{ui:×}} quita una fase. Solo puede quitarse una fase vacía: antes mueva sus piezas a otra fase.

{{ui:Añadir fase}} añade el siguiente número y lo convierte en la fase a la que van las piezas nuevas.

## Asignar piezas a una fase

- **Piezas nuevas:** {{ui:Las piezas nuevas van en}} elige la fase de todo lo que coloque a partir de ahora: piezas, zapatas, escaleras y elementos de hormigón.
- **Una pieza:** selecciónela y cambie {{ui:Fase}} en el panel {{ui:Propiedades}}.
- **Varias piezas:** selecciónelas (una ventana, {{key:Shift}}+clic, {{key:Mod+A}}) y cambie {{ui:Fase}} en la parte superior del panel {{ui:Propiedades}}. Muestra **Varios** cuando están en fases distintas. Un cambio equivale a un paso de deshacer. Los elementos de hormigón también se pueden seleccionar juntos y cambiar de una vez.

Las copias conservan la fase de la pieza de la que proceden, también al pegarlas en otro modelo (la fase se añade allí).

## Mostrar y ocultar fases

Una fase oculta no se dibuja en la vista, no se puede seleccionar ni capturar con una ventana de selección, y {{key:Mod+A}} la deja fuera. Sigue en la lista de materiales, en los informes, en los planos y en todas las exportaciones. Ocultar solo afecta a la vista: no se guarda y no tiene deshacer.

Para ocultar piezas sueltas en lugar de una fase, vea [Ver solo lo que necesita](topic:navigate-3d#show-only-what-you-need).

## Marcas por fase

Con **Numerar marcas por fase** activado (está activado de inicio) y piezas en más de una fase, cada fase se numera por separado y sus marcas empiezan por el número de fase: marcas de pieza 1-b1, 2-b1, marcas de conjunto 2-B1, cimentaciones 2-F1. Dos vigas idénticas en fases distintas tienen marcas diferentes, porque se fabrican y envían en momentos distintos. Con una sola fase en uso, las marcas no llevan prefijo. Desactívelo para numerar todo el modelo como uno solo, de modo que las piezas idénticas compartan marca sea cual sea su fase.

La fase se escribe en la exportación IFC (conjunto de propiedades DetailCraft, Phase), y {{ui:Importar IFC}} la lee de vuelta en las piezas de acero.

:::note
Los modelos con fases se guardan en el formato de archivo 2 de DetailCraft. La versión 0.3 de DetailCraft no puede abrirlos; esta versión sí abre archivos antiguos, con todas las piezas en la fase 1.
:::
