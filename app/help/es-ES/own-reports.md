---
title: Listas con su propio formato
summary: Haga una lista de materiales, de compra, de taller, de embarque, de tornillos o de soldaduras con sus columnas, su orden, sus totales y su hoja, véala con el modelo abierto y guárdela en PDF, hoja de cálculo o CSV.
keywords: informe, informes, informe propio, informe a medida, reporte, plantilla, lista, columnas, filtro, grupo, subtotal, total, ordenar, fórmula, columna calculada, lista de compra, lista de taller, casillas, lista de embarque, lista de tornillos, lista de soldaduras, inspector, resumen de pesos, libras, pies, hoja de cálculo, pdf, csv, logotipo, firma
from: 002d648a
---

{{ui:Informes propios}} hace la lista como la quiere su taller. Elija {{ui:Informes propios…}} en el menú {{ui:Más}} del grupo {{ui:Salida}}, o {{ui:Informes propios}} junto a {{ui:Excel, todas las listas}} en las pestañas de las listas.

Las cifras son las de las listas usuales: las mismas piezas, marcas, longitudes y pesos. Un formato solo dice cuáles se muestran y cómo.

## Use un formato listo

Los formatos están a la izquierda y la lista a la derecha, como va a salir impresa, con el modelo abierto. En {{ui:Listos para usar}} hay quince: lista de materiales, de compra con longitudes comerciales, de taller con casillas para marcar, de embarque por camión, de tornillos por unión, de soldaduras para el inspector, pesos, placas, lista para la sierra, escaleras, barras de hormigón, producción por lote, cambios entre versiones y tornillos en obra por unión.

1. Elija un formato y mire la lista.
2. Elija {{ui:Guardar PDF}}, {{ui:Guardar Excel}} o {{ui:Guardar CSV}}.

- En Excel los números son números, los subtotales y el total son fórmulas, y el encabezado queda a la vista. Las longitudes en pies y pulgadas van en pulgadas decimales.
- La lista de compra y la de la sierra usan las longitudes comerciales de la [lista de corte](topic:cut-list). Una pieza más larga que cualquiera de ellas se nombra debajo de la lista.
- La lista de cambios necesita una comparación abierta en la pestaña {{ui:Comparar}}.

## Haga el suyo

1. Elija un formato parecido a lo que quiere y luego {{ui:Copiar y cambiar}}. Los listos quedan como están.
2. Cámbielo en las cinco partes de abajo. La lista de la derecha lo sigue.
3. Elija {{ui:Guardar el formato}}.

- {{ui:Qué lista, idioma, unidades}}: piezas, conjuntos, tornillos, soldaduras, placas, barras por comprar, barras, cortes, barras de hormigón o cambios; el idioma de los encabezados; milímetros o pies y pulgadas, kilogramos o libras.
- {{ui:Columnas}}: añádalas, quítelas y muévalas. Escriba otro encabezado sobre el usual. El botón de los controles da el ancho, el lado, la unidad, los decimales y si se suma. Hay columnas para marcar, para escribir y para numerar las líneas.
- {{ui:Qué líneas: filtros}}: por ejemplo perfil contiene W12; W16, o longitud más de 6000. Un filtro sin valor no cuenta. Los números se comparan como los muestra la lista, en su unidad y con sus decimales. Escriba 6000 o 6000.5, sin coma en los miles. En un tipo, una fase o un artículo puede elegir varios.
- {{ui:Grupos, orden y totales}}: hasta tres grupos, como fase, lote, camión, unión o plano, cada uno con su subtotal y en hoja nueva si quiere.
- {{ui:Hoja, encabezado, notas y firmas}}: papel, alto del texto, logotipo, encabezado, pie, una nota y hasta cuatro líneas para firmar. {{ui:Logotipo y datos del proyecto…}} abre los [cajetines](topic:drawings#use-your-offices-title-block), donde se guardan el logotipo y los datos del proyecto.

Las líneas que dicen lo mismo en todas las columnas se juntan, y se suman su cantidad y su peso. {{ui:Una línea por cada pieza}} las deja separadas.

## Una columna calculada

Elija {{ui:Calculada}} en {{ui:Añadir columna}} y escriba una fórmula. Las columnas van entre corchetes, y {{ui:Poner una columna en la fórmula…}} las escribe por usted.

- `[Peso] * 1.05` añade 5 por ciento.
- `roundup([Cantidad] * 1.1; 0)` añade 10 por ciento y redondea hacia arriba.

Hay + − * /, paréntesis, `round` (redondear), `roundup` (hacia arriba), `min` y `max`. Escriba los decimales con punto y separe con punto y coma los números entre paréntesis. La fórmula lee los números en las unidades de la lista, antes de redondearlos. Una línea a la que le falta un valor queda vacía, y un mensaje dice cuántas son.

## Guárdelo y délo a otros

- **En este navegador**: para usted, en cualquier modelo que abra.
- {{ui:Poner en el modelo}}: lo tiene todo el que abra el modelo, también en el [servidor del taller](topic:shop-server), donde añadir o cambiar uno necesita el derecho a detallar. Las versiones anteriores del programa no abren un modelo que tenga formatos.
- {{ui:Guardar como archivo}} y {{ui:Leer un archivo}}: para dárselo a otra persona. Lo que el programa no puede usar de un archivo se deja fuera, y dice cuánto fue.

Una lista con muchas columnas puede no caber en la hoja. El programa dice cuántos milímetros necesita: quite una columna, o elija un papel más grande o un texto más pequeño. Una lista de más de 1000 páginas no se guarda en PDF: guárdela en Excel o CSV, o use filtros.

## Vea también

- [Marcas y lista de materiales](topic:marks-and-bom)
- [Seguir la producción](topic:production)
- [Abrir, guardar y exportar archivos](topic:files#exports)
