---
title: Sus propios objetos en DetailCraft
summary: Guarde objetos en una lista privada que solo usted puede ver, vuelva a encontrarlos en DetailCraft y úselos aquí.
keywords: imagen de referencia, plano, biblioteca, mis objetos, objetos privados, equipos, instalaciones, carpeta de biblioteca, carpeta compartida, carpeta sincronizada, sin iniciar sesión
from: 833d025e
---

## Qué va a hacer

Mis objetos es su propia lista de objetos de la Biblioteca. Solo usted (y el personal, para retiradas) puede verla. DetailCraft los lista, y {{ui:Colocar como imagen}} pone uno a trabajar aquí.

## Pasos

1. Abra {{ui:Editar}}, después {{ui:Más}} y después {{ui:Mis objetos}}.
2. Si lo pide, elija {{ui:Iniciar sesión en la biblioteca}} y apruebe el inicio de sesión en la ventana que se abre. El inicio de sesión dura lo que dura esta sesión del navegador.
3. Para añadir un objeto, elija {{ui:Conservar un archivo}} y seleccione un archivo de objeto (`.json`, el archivo con el que se guarda un objeto en la Biblioteca). Seleccione varios a la vez para conservarlos juntos.
4. Busque por nombre, fabricante o modelo, y lea el plano, el fabricante, el modelo y la versión del objeto en su tarjeta.
5. Elija {{ui:Colocar como imagen}} en una tarjeta para usarlo.
6. Para sacar un objeto de la lista, elija {{ui:Quitar}} y confirme. El número sobre la lista muestra cuántos conserva.

## Qué hace {{ui:Colocar como imagen}}

{{ui:Colocar como imagen}} tiende el plano del objeto sobre un nivel como imagen de referencia a su tamaño real, en el centro de la rejilla (en el nivel de la planta si está en Planta; si no, el más bajo). Arrástrela a su sitio; un {{ui:Deshacer}} la quita. Una imagen de referencia se dibuja en 3D y en Planta y nunca forma parte del acero.

## Carpetas y mantener una carpeta en este equipo

Ordene sus objetos en carpetas (hasta cuatro niveles): elija {{ui:Nueva carpeta}} y después arrastre un objeto o una carpeta sobre la fila de una carpeta, o use {{ui:Mover a}} en una tarjeta. {{ui:Renombrar}} y {{ui:Quitar carpeta}} funcionan en una carpeta; quitar una carpeta sube sus objetos un nivel y no borra ninguno. La búsqueda mira en todas las carpetas. Las carpetas se guardan en su cuenta, así que aparecen en todas las aplicaciones que tienen Mis objetos.

En una carpeta, {{ui:Mantener en este equipo}} guarda sus archivos de objeto en este navegador, con una marca que muestra el espacio ocupado. Sin conexión, las carpetas mantenidas siguen listándose y sus objetos se pueden seguir usando. {{ui:Actualizar}} incorpora los cambios y {{ui:Dejar de mantener}} libera el espacio. Si el navegador no tiene espacio o se niega a guardar archivos, no se guarda nada y el panel lo dice.

## Una carpeta de biblioteca, sin iniciar sesión

DetailCraft también puede guardar sus propios objetos como archivos en una carpeta que usted elija, sin iniciar sesión. Ponga la carpeta donde un programa de sincronización o una unidad compartida ya la copie, y sus otros equipos verán los mismos objetos. Funciona en los navegadores basados en Chromium (Chrome, Edge) y en la aplicación de escritorio; donde el navegador no puede abrir una carpeta, el botón no aparece.

1. En {{ui:Mis objetos}}, elija {{ui:Elegir una carpeta de biblioteca…}} y seleccione la carpeta. Sus objetos aparecen enseguida, bajo el nombre de la carpeta, con sus propias carpetas hasta cuatro niveles.
2. Usar, buscar, {{ui:Guardar el archivo}}, {{ui:Mover a}}, arrastrar a una carpeta, {{ui:Nueva carpeta}}, {{ui:Renombrar}} y {{ui:Quitar carpeta}} funcionan igual que con los objetos de la cuenta. Aquí las carpetas son carpetas reales, y {{ui:Quitar}} en una tarjeta borra ese archivo (antes pregunta).
3. {{ui:Conservar un archivo}} escribe el objeto en la carpeta, con el nombre del objeto. Nunca escribe encima de un archivo: el segundo se llama `nombre (2).item.json`.
4. {{ui:Actualizar}} vuelve a leer la carpeta; también se lee cada vez que se abre el panel.
5. Este navegador recuerda la carpeta. En otra visita puede volver a pedir permiso: elija una vez la línea de la carpeta. {{ui:Dejar de usar esta carpeta}} la olvida y no borra nada.

Con la carpeta abierta y la sesión de la biblioteca iniciada se ven las dos listas, cada tarjeta lleva la marca {{ui:Carpeta}} o {{ui:Cuenta}}, y {{ui:Conservar un archivo}} pregunta dónde guardarlo.

Lo que la carpeta hace y no hace:

- Un programa de sincronización copia la carpeta; el panel por sí mismo no sincroniza nada.
- Cuando dos equipos cambian el mismo objeto a la vez, el programa de sincronización deja una segunda copia. Aparece con la marca {{ui:una copia que dejó un programa de sincronización}}; nada se une ni se borra por usted.
- Se listan hasta 2000 objetos y un archivo puede tener hasta 2 MB. Los archivos que pasan de ahí se cuentan como no listados, y otros archivos `.json` se cuentan como omitidos. Se dejan como están.
- Quien pueda abrir la carpeta puede leer y cambiar los archivos que contiene.
- Cambiar el nombre de una carpeta o quitarla aquí solo mueve los archivos de objeto. Los demás archivos se quedan donde están, y el panel dice cuántas carpetas quedaron. En la aplicación de escritorio, una carpeta que queda vacía no aparece en la lista.
- {{ui:Mantener en este equipo}} es solo para las carpetas de la cuenta; no se ofrece para la carpeta que usted eligió.
- Cada aplicación recuerda su propia carpeta. Elija la misma en otra aplicación para ver allí los mismos objetos.

## Conviene saber

- Los objetos de la cuenta están en su cuenta, no en el archivo en el que trabaja.
- {{ui:Cerrar sesión en la biblioteca}} olvida el inicio de sesión en esta pestaña del navegador.
- Los objetos de la cuenta guardados en una aplicación están en todas las aplicaciones que tienen Mis objetos.
