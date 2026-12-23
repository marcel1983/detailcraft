---
title: Poner un dibujo debajo del modelo
summary: Use un dibujo DXF, DWG o PDF como fondo en un nivel, una línea de rejilla o un plano, cálquelo, ajústese a él, convierta sus líneas en líneas de rejilla y piezas, y vea qué cambió una revisión más nueva.
keywords: fondo, plano de fondo, dibujo de referencia, dxf, dwg, pdf, calcar, ajustar, adjuntar, referencia externa, xref, escala, capas, revisión, comparar, rejilla desde dxf, piezas desde dxf, arquitecto, plano estructural
from: be497af1
---

Un fondo es un dibujo hecho por otra persona, puesto debajo del modelo para trabajar encima. DetailCraft lee archivos DXF (de texto o binarios, versiones R12 a 2018), archivos DWG (2000 a 2018) y las páginas de un PDF. Los fondos solo se ven en la pantalla. Nunca salen en una lámina, en una lista ni en un archivo exportado.

## Añadir un dibujo

1. Elija {{ui:Dibujo como fondo…}} en el menú {{ui:Más}} del grupo {{ui:Colocar}}, o suelte el archivo sobre la vista. Puede elegir varios archivos; se pregunta por cada uno, uno tras otro.
2. Mire la imagen. Si el dibujo está vacío en el espacio modelo, elija una de sus presentaciones en {{ui:Qué mostrar}}. En un PDF, elija la página.
3. Revise la unidad. Un DXF o un DWG suele decirla; si no la dice, elíjala. Un PDF siempre necesita la escala de su lámina, por ejemplo 50 para 1 : 50. Debajo de las casillas se muestra el tamaño que tendrá el dibujo en el modelo: compárelo con una medida que conozca.
4. Elija dónde está: un nivel, una línea de rejilla o un plano de tres puntos que marcará después con clics.
5. Elija {{ui:Colocarlo}}.

Si no conoce la escala, marque {{ui:Escalarlo después con una distancia conocida}}. Entonces hace clic en dos puntos del dibujo y escribe la distancia real.

La ventana enumera lo que no se muestra como está en el archivo, como sombreados, imágenes u otros dibujos a los que hace referencia. Un archivo dañado, o que solo se puede leer en parte, se rechaza, y el mensaje dice qué hacer.

## Trabajar con él

Cada fondo está en la pestaña {{ui:Fondos}}, abajo. Haga clic en su nombre para abrir sus ajustes.

- {{ui:Mover con dos puntos}}: haga clic en un punto del dibujo y después en su lugar.
- {{ui:Alinear con dos puntos}}: un punto y su lugar, y después otro punto y su lugar. El dibujo se mueve y gira, no se escala. Si las dos distancias difieren, se le dice por cuánto.
- {{ui:Escalar con una distancia}}: haga clic en dos puntos y escriba la distancia real entre ellos.
- {{ui:Intensidad}}, {{ui:Un solo color suave}} y {{ui:Dibujar encima del modelo}} cambian su aspecto.
- {{ui:Copiar a un nivel}} pone el mismo dibujo en otro nivel.
- La lista de capas muestra y oculta capas. A las capas ocultas no se ajusta nada.
- {{ui:Bloquear}} evita que se mueva, se reemplace o se elimine por error.

La planta muestra los fondos que están en su nivel, el alzado los de su línea de rejilla y 3D todos.

## Ajustarse a él

Mientras coloca piezas, el puntero se ajusta a los extremos, puntos medios, centros y cruces de las líneas de un fondo, y también a la rejilla. La barra de estado dice qué encontró y en qué dibujo. Puede ajustarse a las líneas de un PDF cuando la página tiene líneas de verdad; una página escaneada es una imagen y no tiene ninguna.

## Convertir sus líneas en líneas de rejilla o piezas

1. Abra el fondo y elija {{ui:Sacar la rejilla}} o {{ui:Sacar piezas}}.
2. Elija las líneas: haga clic en ellas, tome una capa entera, o elija {{ui:Líneas en un recuadro}} y haga clic en dos esquinas.
3. Revise la lista. Se leen los nombres de las líneas de rejilla y los perfiles escritos junto a las líneas; se dice lo que no se ha podido leer. Puede cambiar un nombre o un perfil, o quitar una fila.
4. Pulse el botón. Nada se crea antes de eso, y un solo Deshacer lo quita todo.

Las líneas a menudo no llegan hasta la pilar o el cruce al que van. La lista lo dice. Escriba una distancia en {{ui:Los extremos van al cruce de rejilla o extremo de pieza más cerca de (mm)}} para llevar esos extremos hasta ahí.

Las líneas de rejilla se sacan de un fondo que está horizontal, de líneas a lo largo de X o Y. En un nivel, las líneas se convierten en vigas; en un plano vertical, en pilares, vigas o diagonales según su inclinación.

## Reemplazarlo por una revisión más nueva

Elija {{ui:Reemplazar por una revisión más nueva…}}. El archivo nuevo queda exactamente donde estaba el anterior. Se muestra qué cambió: lo quitado en rojo, lo nuevo en verde. La pestaña cuenta los cambios, enumera los lugares para que pueda ir a cada uno, enumera los textos que cambiaron y nombra las piezas que están sobre líneas quitadas. {{ui:Descargar CSV}} guarda la lista.

Si en el archivo nuevo movieron todo el dibujo, se le avisa y puede volver a ponerlo en su lugar.

## Guardado en el modelo o solo enlazado

- {{ui:guardarlo dentro del modelo}}: quien abra el modelo tiene el dibujo. El archivo del modelo crece con él.
- {{ui:solo enlazarlo}}: el modelo recuerda qué archivo era. Al abrir el modelo, entregue el archivo otra vez en la pestaña {{ui:Fondos}}. No se acepta otro archivo en su lugar.

Un modelo con fondos necesita esta versión o una más nueva. {{ui:Guardar para 0.10}} los deja fuera y lo dice.

## Límites

- Los archivos DWG anteriores a 2000 no se leen. Guárdelos como DXF.
- No se muestran otros dibujos a los que el archivo hace referencia. Agregue cada uno como otro fondo.
- Los sombreados y las áreas rellenas muestran solo su contorno, y las imágenes dentro de un dibujo solo su marco.
- Una viga dibujada con dos líneas no se reconoce como una sola pieza: elija su línea de centro.
- Como máximo 30 fondos en un modelo, un millón de líneas en cada uno y archivos de hasta 80 MB.
