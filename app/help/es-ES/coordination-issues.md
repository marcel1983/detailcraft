---
title: Intercambiar incidencias con otras especialidades (BCF)
summary: Lea los archivos de incidencias de arquitectos, ingenieros y otras especialidades, vaya al lugar, conteste y envíe las suyas desde la vista, las interferencias o los problemas, como BCF 2.1 o 3.0.
keywords: bcf, bcfzip, incidencia, tema, coordinación, interferencia, comentario, punto de vista, imagen, rfi, arquitecto, ingeniero, instalaciones, buildingsmart
from: f85b7ab1
---

Una incidencia es una observación ligada a un lugar del modelo: un título, quién debe actuar, un estado, respuestas, y vistas con cámara, las piezas de las que trata y una imagen. Los programas de coordinación intercambian incidencias como archivos BCF. DetailCraft lee y escribe las versiones 2.1 y 3.0, y guarda las incidencias dentro del archivo del modelo.

## Leer un archivo

1. Suelte el archivo `.bcf` o `.bcfzip` sobre la vista, o elija {{ui:Incidencias con otras especialidades (BCF)…}} en el menú {{ui:Más}} del grupo {{ui:Salida}} y después {{ui:Leer BCF…}}.
2. Una ventana lista las incidencias y dice cómo está cada una frente al modelo: nueva, ya está aquí, o ya está aquí con algo nuevo. También dice cuántas de las piezas que señalan sus vistas están en este modelo, y qué no se entendió. Desmarque lo que no quiera.
3. Elija **Tomar … incidencias**. Es un solo paso de deshacer.

Si una incidencia ya está en el modelo, nada de lo dicho aquí se pierde: se conservan las respuestas y vistas de ambas, y el título, el estado y los demás datos salen de la que se cambió al último.

## Recorrer la lista

La pestaña {{ui:Coordinación}}, abajo, contiene la lista. Muestre las que no están cerradas, las que sí, o todas; o busque una palabra o una persona.

- {{ui:Ir a la vista}} pone la cámara donde la tenía la otra persona y selecciona las piezas.
- Abra una incidencia con un clic en su título: descripción, respuestas, vistas e imágenes. Escriba una respuesta; marque la casilla de al lado para enviar con ella su vista y las piezas seleccionadas.
- Cambie ahí el {{ui:Estado}}. {{ui:Editar…}} cambia el título, el tipo, la prioridad, la persona y la fecha.

Escriba su nombre una vez arriba de la lista: va en lo que usted escriba.

## Hacer las suyas

- {{ui:Nueva incidencia…}}: de la vista como la ve, con las piezas seleccionadas y una imagen.
- {{ui:De las interferencias}}: una por cada par de piezas que encontró la última [comprobación de interferencias](topic:clash-check). La pestaña {{ui:Interferencias}} tiene lo mismo como {{ui:Crear incidencias (BCF)}}. Después de una [comprobación por reglas](topic:clash-check#enviar-interferencias-a-otras-especialidades) también están las piezas de otras especialidades y el estado de cada interferencia. Si lo repite, una interferencia que ya está en la lista no se pone dos veces.
- {{ui:De los problemas}}: una por cada línea de la pestaña {{ui:Problemas}}.

## Enviar un archivo

Elija {{ui:Escribir BCF…}}, la versión, y todas las incidencias o las que muestra la lista. La versión 2.1 es la que lee la mayoría de los programas.

Lo que otros programas escribieron en una incidencia y DetailCraft no usa (enlaces, documentos, planos de corte, colores y lo que cada programa pone por su cuenta) se guarda y vuelve en el archivo. Cuando una incidencia llegó en una versión y usted escribe la otra, después de escribir se dice qué no tiene lugar en ella.

:::tip
El otro programa encuentra las piezas por los identificadores del archivo IFC. Envíele también el archivo IFC de este modelo ([Exportar IFC](topic:ifc-export)), escrito del mismo modelo.
:::

## Conviene saber

- Pruebe el archivo en el otro programa antes de confiar en él.
- Se leen archivos de hasta 200 MB. Las imágenes tienen que ser PNG o JPG. Un enlace dentro de una incidencia se guarda, nunca se abre.
- Las incidencias no salen en los planos ni cambian la referencia del modelo de una hoja.
- Una copia guardada con {{ui:Guardar para 0.10}} va sin ellas.
- DetailCraft no se conecta a un servidor de incidencias: usted intercambia archivos.
