---
title: Acciones de teclas y ratón
summary: Todos los atajos de teclado y las acciones de ratón, trackpad y pantalla táctil de DetailCraft, a partir del código.
keywords: teclado, atajos, teclas de acceso rápido, teclas, ratón, trackpad, táctil, ctrl, comando, chuleta
from: 4044d18d
---

Cómo se escriben las teclas en esta ayuda: [Teclas, ratones y trackpads](common:keys). En un Mac, {{key:Mod}} es la tecla Comando; en los demás equipos es Ctrl.

## Herramientas

Estas acciones funcionan cuando el cursor no está en un campo de texto o numérico.

| Tecla | Hace |
|---|---|
| {{key:V}} | {{ui:Seleccionar}} |
| {{key:B}} | {{ui:Viga}} |
| {{key:C}} | {{ui:Pilar}} |
| {{key:R}} | {{ui:Diagonal}} |
| {{key:P}} | {{ui:Placa}} |
| {{key:F}} | {{ui:Zapata}} |
| {{key:S}} | {{ui:Escalera}} |
| {{key:M}} | Mover la selección eligiendo dos puntos ([Seleccionar con ventana, mover, girar, reflejar, cambiar varios](topic:select-and-change)) |
| {{key:Esc}} | Suelte una ventana de selección que se esté arrastrando, o devuelva las piezas arrastradas a su sitio; cancele un desplazamiento, el primer punto de una viga, diagonal, placa o losa, todas las esquinas de una losa por puntos, o un pegado; devuelva a su sitio la parte superior de un muro que se esté arrastrando; termine una cadena de muros; pulse de nuevo para volver a {{ui:Seleccionar}}; en {{ui:Seleccionar}}, quite la selección. Con el menú {{ui:Más}} abierto, ciérrelo |
| {{key:Enter}} | Con {{ui:Muro}}, {{ui:Muro genérico}} o {{ui:Muro de bloque o ladrillo}}: termina la cadena de muros. Con {{ui:Losa}}, {{ui:Por puntos}}: termina la losa |
| {{key:Backspace}} | Mientras dibuja una losa {{ui:Por puntos}}: quita la última esquina. Con {{ui:Muro genérico}} o {{ui:Muro de bloque o ladrillo}}: deshace el último clic, o el último muro |
| {{key:Delete}} o {{key:Backspace}} | Borra la selección (todo lo seleccionado, en un único paso de deshacer) |

## Archivo y edición

| Tecla | Hace |
|---|---|
| {{key:Mod+S}} | Guarda el modelo (descarga). Funciona incluso mientras escribe en un campo |
| {{key:Mod+O}} | Abre un modelo. Funciona incluso mientras escribe en un campo |
| {{key:Mod+Z}} | Deshacer (fuera de los campos de texto; dentro de uno, deshace lo que haya escrito) |
| {{key:Mod+Y}} o {{key:Mod+Shift+Z}} | Rehacer |

## Copiar y pegar

Estas acciones funcionan cuando el cursor no está en un campo de texto o numérico (allí copian, pegan y seleccionan su texto como de costumbre). Cada pegado, corte, duplicado o borrado es un paso de deshacer. Más: [Copiar, pegar y duplicar](topic:copy-paste).

| Tecla | Hace |
|---|---|
| {{key:Mod+C}} | {{ui:Copiar}} los elementos de acero, zapatas, escaleras y elementos de hormigón seleccionados, con lo que les pertenece |
| {{key:Mod+X}} | {{ui:Cortar}}: copia la selección y después la borra, también el hormigón. Las imágenes se quedan |
| {{key:Mod+V}} | {{ui:Pegar}}: la copia sigue al puntero; haga clic en una intersección de rejilla para colocarla |
| {{key:Mod+Shift+V}} | {{ui:Pegar en el mismo lugar}}: en las coordenadas desde las que se copió |
| {{key:Mod+D}} | {{ui:Duplicar}}: una copia inmediata, desplazada según el desplazamiento de [Ajustes de DetailCraft](topic:settings) |
| {{key:Mod+A}} | {{ui:Seleccionar todo}}: todo lo de las fases visibles |
| {{key:Mod+F}} | {{ui:Seleccionar escribiendo}}: va a la casilla de la esquina superior izquierda de la vista |
| {{key:Mod+G}} | {{ui:Crear grupo}}: guarda las piezas seleccionadas como un [grupo](topic:select-and-change#groups) con nombre |
| {{key:Mod+Shift+G}} | {{ui:Disolver grupo}}: se quita el grupo y sus piezas se quedan |
| {{key:Esc}} | {{ui:No seleccionar nada}} |

Si ha seleccionado texto de la página (por ejemplo, en una tabla de informe) y nada del modelo, {{key:Mod+C}} copia el texto, como de costumbre.

{{ui:Nuevo}}, {{ui:Ejemplo}} y las exportaciones no tienen teclas; use la barra de herramientas.

Ninguna de estas teclas hace nada mientras esté abierto un cuadro de diálogo (la vista previa del plano de taller o una pregunta).

## Campos y paneles

| Tecla | Hace |
|---|---|
| {{key:Enter}} o {{key:Tab}} | Aplica un valor escrito (cada cambio es un paso de deshacer) |
| {{key:Enter}} en un campo de {{ui:Rejillas}}, {{ui:Niveles}}, {{ui:Perfil a medida}}, de agujero o de recorte | Lo mismo que pulsar el botón de ese formulario |
| {{key:Left}} {{key:Right}} | Se mueve entre las etapas, o entre las pestañas de la etapa abierta (todas las pestañas en el orden clásico), en el panel inferior cuando una tiene el foco |
| {{key:Esc}} | Cierra la vista previa del plano de taller o un cuadro de diálogo de pregunta (igual que {{ui:Cancelar}}) |

## Pantalla y ayuda

| Tecla | Hace |
|---|---|
| {{key:Ctrl+Shift+F}} | Alterna entre normal, pantalla completa y pantalla completa con las barras ocultas. Ctrl en cualquier equipo, incluido Mac |
| {{key:Mod+,}} | Abre {{ui:Ajustes}} ([Ajustes de DetailCraft](topic:settings)) |
| {{key:Esc}} | Sale de pantalla completa |
| {{key:F1}} | Abre esta ayuda |

## Ratón

| Acción | En 3D | En Planta y Alzado |
|---|---|---|
| Clic | Selecciona una pieza, o la coloca en la intersección más cercana cuando hay activa una herramienta de colocación (o pega en ese punto mientras pega) | Lo mismo |
| Clic en una pieza de un [grupo](topic:select-and-change#groups) | Selecciona todo el grupo; otro clic en esa pieza la selecciona sola | Lo mismo |
| {{key:Alt}} y clic | Selecciona solo esa pieza, no su grupo | Lo mismo |
| {{key:Shift}}, {{key:Ctrl}} o {{key:Mod}} y clic | Añade la pieza a la selección, o la quita; si es de un grupo, todo el grupo | Lo mismo |
| Pulse sobre una pieza seleccionada y arrastre | Mueve la selección por el nivel; con {{key:Mod}} pulsado, hacia arriba y hacia abajo | Mueve la selección (en un alzado: a lo largo de él y hacia arriba y abajo) |
| Arrastre con el botón izquierdo | Gira el modelo | Con {{ui:Seleccionar}}: una ventana de selección (hacia la derecha: completamente dentro; hacia la izquierda: tocando). Al colocar: desplaza la vista |
| {{key:Shift}} y arrastre con el botón izquierdo | Con {{ui:Seleccionar}}: una ventana de selección, añadida a la selección. Al colocar: desplaza la vista | Con {{ui:Seleccionar}}: una ventana de selección, añadida a la selección |
| {{key:Ctrl}} o {{key:Mod}} y arrastre con el botón izquierdo | Desplaza la vista | Nada |
| Arrastre con el botón derecho | Desplaza la vista | Desplaza la vista |
| Clic con el botón derecho | Con {{ui:Seleccionar}}: un menú con lo que se puede hacer con la pieza o la selección | Lo mismo |
| Rueda | Zoom hacia el centro de la vista | Zoom |
| Arrastre con el botón central | Zoom | Con {{ui:Seleccionar}}: desplaza la vista. Si no, zoom |
| Suelte un archivo `.detailcraft` en la aplicación | Lo abre | Lo abre |

Un clic solo cuenta si el puntero se mueve menos de unos 5 píxeles entre la pulsación y la liberación; un movimiento más largo es un arrastre.

## Trackpad

| Acción | Hace |
|---|---|
| Deslizamiento de dos dedos hacia arriba o abajo, o pellizco | Zoom |
| Pulse y arrastre | Gira (3D) o desplaza (Planta y Alzado) |
| {{key:Shift}} y pulse y arrastre | Desplaza en 3D |
| Clic con dos dedos | Clic derecho: abre el menú de la vista |

## Pantalla táctil

En una tableta o una pantalla táctil:

| Acción | Hace |
|---|---|
| Toque | Selecciona una pieza, o la coloca en la intersección de rejilla más cercana cuando hay activa una herramienta de colocación (un toque a una distancia de un dedo de ella cuenta). Una pieza de un grupo selecciona todo el grupo; tóquela otra vez para seleccionar solo esa pieza |
| Pulsación larga sobre una pieza | La añade a la selección, o la quita (lo que hace {{key:Shift}}+clic con ratón) |
| Un dedo sobre una pieza seleccionada, y arrastre | Mueve la selección, ajustándola a las intersecciones de rejilla |
| Un dedo en otro lugar | Gira el modelo (3D) o desplaza la vista (Planta y Alzado) |
| Dos dedos | Pellizcar para hacer zoom; mover juntos para desplazar |

Los botones, las listas y los campos son más grandes cuando la pantalla es solo táctil. Las ventanas de selección necesitan ratón; con los dedos, use toque y pulsación larga.

## Teclas que el navegador se reserva

Algunos atajos pertenecen al navegador y ninguna página puede usarlos, por ejemplo {{key:Mod+W}} (cerrar pestaña), {{key:Mod+T}} (nueva pestaña) y {{key:Mod+N}} (nueva ventana). Si {{key:Mod+Y}} abre el historial del navegador en lugar de rehacer, use {{key:Mod+Shift+Z}}.

Los atajos llegan a DetailCraft solo cuando la página tiene el teclado. Si una tecla no hace nada, o la acción la realiza el navegador, haga clic primero en una zona vacía de la ventana de DetailCraft (por ejemplo, después de escribir en la barra de direcciones).

## Dónde está Mover

{{ui:Mover}} está en el menú {{ui:Más}} del grupo {{ui:Editar}}, y su tecla es {{key:M}}: pulse el punto desde el que mueve y después el de destino. También puede arrastrar una pieza seleccionada por el nivel (mantenga {{key:Mod}} pulsado para arrastrar hacia arriba y abajo), o editar su {{ui:Inicio}} y su {{ui:Final}} en {{ui:Propiedades}}.

## Cuando aparece la tarjeta de trabajo

Mientras la tarjeta de trabajo está en pantalla, {{key:Esc}} hace lo mismo que su botón Detener: detiene ese trabajo (la tarjeta más nueva, si hay varias). No hace nada con una tarjeta que no tiene botón Detener, y un cuadro de texto o un diálogo que tiene el foco conserva su propio {{key:Esc}}. El trabajo que nunca abre la tarjeta no está cubierto.

Algunos trabajos largos que se ejecutan en segundo plano, como leer un archivo de Revit o STEP con su complemento, también tienen un botón {{ui:Ocultar}} en la tarjeta. Púlselo para seguir trabajando: la tarjeta se convierte en una pequeña píldora en la parte inferior derecha que dice cuántos trabajos se ejecutan, con el nombre y el progreso del más nuevo. Pulse la píldora (o llegue a ella con {{key:Tab}} y pulse {{key:Enter}}) para listar los trabajos, cada uno con {{ui:Detener}} donde se puede detener, y {{ui:Mostrar}} para devolver su tarjeta. {{key:Esc}} cierra la lista y nunca detiene un trabajo oculto. Cuando un trabajo oculto termina, se detiene o falla, una nota breve lo dice, y suena el sonido para trabajos largos si lo activó en Ajustes. Un trabajo que necesita toda la ventana no tiene {{ui:Ocultar}}.
