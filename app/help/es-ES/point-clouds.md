---
title: Mostrar un escaneo láser (nube de puntos) junto al acero
summary: Abra un escaneo LAS, LAZ, PLY, E57 o de texto, colóquelo, mida y enganche a él, saque planos, líneas de rejilla y tubos, compruebe el acero contra él y vea cuánto se aparta el acero construido del modelo.
keywords: nube de puntos, escaneo láser, escáner, levantamiento, como construido, edificio existente, las, laz, ply, e57, xyz, pts, csv, medir, enganchar, interferencia, plano, tubo, desviación, tolerancia, reforma, nivel, suelo
from: 56d47102
---

Una nube de puntos es lo que mide un escáner láser: millones de puntos sobre lo que hay en la obra. DetailCraft la muestra junto a su acero, para que modele encima y compruebe contra ella. Un escaneo es solo una referencia: nunca es acero, no tiene marcas y no está en ninguna lista ni modelo exportado.

Sus puntos **no se guardan en el modelo**. El modelo guarda el nombre del archivo, su lugar y sus ajustes. A quien abra el modelo en otro ordenador se le pide el mismo archivo.

## Añadir un escaneo

1. Elija {{ui:Nube de puntos de un escaneo láser…}} en el menú {{ui:Más}} del grupo {{ui:Colocar}}, o {{ui:Añadir un escaneo láser…}} en la pestaña {{ui:Nubes de puntos}}. También puede soltar un archivo LAS, LAZ, PLY, E57, XYZ o PTS sobre la vista.
2. En un archivo de texto, diga qué es cada columna. DetailCraft lo propone según las primeras líneas: compruébelo, sobre todo cuál es el este y cuál el norte.
3. Elija {{ui:Puntos que se guardan, como máximo}}. Un archivo más grande se aclara de forma pareja. Pulse {{ui:Leer los puntos}}. Se ve cuánto lleva y se puede detener.
4. Compruebe la medida que aparece. Si el archivo no dice su unidad, elíjala y compare la medida con algo que conozca.
5. Diga dónde va y pulse {{ui:Colocarlo}}.

| Dónde va | Úselo cuando |
|---|---|
| {{ui:En sus propias coordenadas}} | El escaneo y el modelo tienen el mismo cero |
| {{ui:Su centro en un cruce de ejes y su base en un nivel}} | Sus coordenadas son las de un levantamiento, lejos del cero, y lo colocará mejor después |
| {{ui:Por un punto que se marca}}, {{ui:Por dos puntos: también se gira}}, {{ui:Por tres puntos: también se inclina}} | Puede ver los mismos puntos en los dos |
| Con otro escaneo del modelo | Los dos son de un mismo levantamiento |

Las coordenadas de levantamiento de cualquier tamaño conservan su precisión: el escaneo se lleva al modelo, y el punto del archivo por el que se sujeta se ve en {{ui:Lugar}}.

## Colocarlo bien

Todo lo que se mida en el escaneo es tan bueno como su lugar. Acérquese antes de cada clic: un clic desde lejos toma el punto más cercano bajo el puntero, que puede estar a 100 mm.

- {{ui:Mover por un punto}} lo mueve. {{ui:Mover por dos puntos}} además lo gira, a nivel. {{ui:Mover por tres puntos}} además lo inclina. Tras dos o tres puntos, el mensaje dice cuánto queda entre ellos.
- O escriba su posición y su giro.
- **Un suelo que no está a nivel:** en {{ui:Sacar del escaneo}} elija {{ui:una cara en cualquier dirección}}, pulse {{ui:Marcar el lugar}}, haga clic en el suelo y luego en {{ui:Nivelar el escaneo con él}}.
- Pulse {{ui:Bloquear}} cuando esté bien, para que nadie lo mueva sin querer.

## Verlo

- {{ui:Color por}}: {{ui:sus propios colores}}, {{ui:intensidad}}, {{ui:altura}} o {{ui:un solo color}}; y {{ui:Tamaño del punto}}.
- {{ui:Se muestra en}}: visible o no en esta vista, en 3D, en las plantas y en los alzados. En una planta o alzado solo se ven los puntos cercanos; usted elige qué tan cerca.
- {{ui:Mostrar solo una parte}}: un corte en un nivel, una línea de rejilla o un plano de trabajo, con su espesor; o una caja alrededor del acero. {{ui:Leer solo la caja, más fino}} lee el archivo otra vez y usa todos los puntos en la caja.

Mientras gira la vista se dibujan menos puntos para que siga fluida; vuelven cuando se detiene.

## Medir y sacar cosas de él

Con una herramienta que pide un punto, el puntero también toma puntos del escaneo. Las esquinas del acero y los cruces de la rejilla van primero. La marca {{ui:Puntos de un escaneo láser}} lo apaga.

- {{ui:Medir de punto a punto}} y {{ui:Distancia mínima, acero a escaneo}} dan la distancia y sus partes en X, Y y Z.
- {{ui:Sacar del escaneo}}: haga clic en un suelo, un muro, la cara de un pilar o un tubo. DetailCraft encuentra la figura que pasa por los puntos alrededor del clic y dice su error típico y cuántos puntos dejó fuera. Con ella haga un plano de trabajo, una línea de rejilla o, de un tubo, su línea de centro con su diámetro.

Si se escaneó menos de un cuarto de un tubo, su diámetro es incierto, y el programa lo dice.

## Comprobar el acero contra él

{{ui:Interferencias}}, {{ui:Reglas y seguimiento}}, tiene dos reglas más cuando hay un escaneo: acero que se mete en él, y acero más cerca de él que una distancia que usted pone (apagada hasta que la encienda). Los resultados se comprueban, se aceptan, se imprimen y se envían como los demás ([Interferencias](topic:clash-check#revisar-por-reglas-con-otras-disciplinas)).

El escaneo no sabe a qué pertenecen sus puntos. Si el acero modelado ya está montado y se escaneó, cada pieza aparece contra sí misma: compare ese acero como se explica abajo, o déjelo fuera con una caja.

## Comparar el acero construido con el modelo

1. Coloque bien el escaneo, con algo que no sea el acero que quiere juzgar.
2. Abra {{ui:Acero construido, contra el modelo}}, escriba {{ui:Diferencia permitida (mm)}} y pulse {{ui:Comparar}}.
3. Los puntos toman color: verde dentro de la diferencia, hacia rojo por fuera del acero modelado, hacia azul por dentro.

| Columna | Qué dice |
|---|---|
| {{ui:95 % a menos de}} | El 95 % de los puntos de la pieza no está más lejos de sus caras que esto |
| {{ui:Movida (mm)}} | Cuánto se aparta la pieza de su lugar. Un signo de interrogación: las caras vistas no lo dicen, como a lo largo de una viga |
| {{ui:Resto}} | Lo que queda después de ese movimiento: la pieza está girada, curvada o es de otra medida |
| {{ui:Vista}} | Cuánto de su largo se escaneó |

Una pieza que no se vio, o con puntos en menos de una quinta parte de su largo, dice {{ui:sin comprobar}}, nunca correcta ni fuera: unos pocos puntos en su pie pueden ser del suelo. {{ui:Libro de cálculo (XLSX)}} e {{ui:Informe (PDF)}} guardan la lista. Esto compara con un escaneo; no juzga tolerancias de montaje: eso lo hacen el topógrafo y el ingeniero.

## Ponerlo detrás de un dibujo

En {{ui:Detrás de los dibujos}} marque las plantas y alzados. Cada una muestra una imagen clara de los puntos cercanos, dentro de la vista. La lámina nombra el escaneo y dice que es solo de referencia. Donde su archivo no está a mano, la lámina dice que falta el fondo. Un archivo DXF o DWG no lo lleva, y lo dice.

## Qué se lee

- **LAS** de 1.0 a 1.4, con todos sus formatos de punto. **LAZ** de los formatos de punto 0 a 3 y 6 a 8; un archivo que no se descomprime exactamente a lo que dice se rechaza.
- **PLY** como texto o como bytes. **E57** con sus puntos como números empaquetados en bits o como números simples, cada escaneo en su propia posición; sus fotografías no se leen.
- **Texto:** XYZ, PTS, CSV o TXT, con las columnas que usted elija. Un archivo PTX se rechaza: guárdelo como E57 o LAS.
- Un archivo de hasta 200 GB; se guardan como máximo 10 millones de puntos, y como máximo 20 escaneos en un modelo. El archivo se lee por partes, nunca completo.

Los formatos de los fabricantes de escáneres solo los leen sus propios programas: guarde ahí el escaneo como E57 o LAS. Las coordenadas en grados también se rechazan: guárdelo en un sistema proyectado.

{{ui:Guardar los puntos en este navegador}} permite abrir el modelo al día siguiente sin el archivo. Quite la marca, o pulse {{ui:Olvidarlos}}, en un ordenador que no sea suyo. Nada sale de su ordenador.
