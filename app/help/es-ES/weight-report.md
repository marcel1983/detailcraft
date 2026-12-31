---
title: Informe de material y peso por fase
summary: Longitudes de corte, cantidades, pesos y superficies de pintura de cada fase, con sus tornillos y su armadura, en tabla, CSV o PDF.
keywords: informe, peso, tonelaje, kg, pintura, área de pintura, superficie, recubrimiento, longitud de corte, lista de material, fase, lista de materiales, csv, pdf
from: 875ebf90
---

En el grupo {{ui:Salida}}, abra {{ui:Más}} y elija {{ui:Informe de pesos por fase}}, o abra la pestaña {{ui:Por fase}} bajo la vista. Muestra:

- **Resumen por fase**: para cada fase, el número de piezas, el peso del acero, la superficie de pintura, los tornillos y pernos de anclaje, y la armadura; después, los totales.
- **Una tabla por fase**: cada marca de pieza con su tipo, perfil, material, longitud de corte, cantidad, peso unitario, peso y superficie de pintura; después, sus tornillos y pernos de anclaje.
- **Hormigón**: el volumen por pedir, por resistencia y fase, y elemento por elemento, en proyectos con hormigón cuyas listas de barras se escriben de la forma nueva ([Cuánto hormigón pedir](topic:reinforced-concrete#how-much-concrete-to-order)).

{{ui:Descargar CSV}} guarda las mismas tablas en un único archivo CSV (`<name> weight report.csv`). {{ui:Excel, todas las listas}} guarda todas las listas en un libro. {{ui:Descargar PDF}} genera un informe en el tamaño de hoja de los [ajustes de DetailCraft](topic:settings#drawings), con el resumen primero, cada fase después, las tablas largas continuadas en la página siguiente y todas las páginas numeradas. La pestaña y los dos archivos siguen las unidades de los planos y listas elegidas en los ajustes: en pies y pulgadas, los pesos van en libras y las superficies de pintura en pies cuadrados.

## Cómo se calculan las cifras

- **Los pesos** son brutos, como en la lista de materiales: el peso del perfil por metro multiplicado por la longitud de corte. No se descuentan los agujeros ni los recortes, salvo que {{ui:Pesos en las listas y los planos}}, en los [ajustes](topic:settings#drawings), pida pesos netos. Los pesos netos descuentan agujeros (también ranuras y avellanados), rebajes, extremos cortados y huecos; los biseles de las soldaduras a tope no se descuentan, y no se suman el metal de soldadura ni los tornillos. Una chapa con contorno propio se pesa siempre por su cara real.
- **La superficie de pintura** es el exterior de la sección a lo largo de la longitud de corte: en un perfil en I, todas las caras de las alas y del alma; en una chapa, ambas caras y los cantos; en un tubo, solo el exterior. Los extremos y los agujeros no se cuentan.
- **La armadura** es el peso de las barras de las zapatas de la fase y de sus vigas, pilares, losas y muros de hormigón, y el de las colocadas a mano en esa fase. Las barras leídas de un archivo no están en ninguna fase: tienen su propia línea en el resumen. Todo suma el total de la [tabla de doblado](topic:reinforced-concrete#bar-marks-and-the-bending-schedule). Los paneles de malla soldada no están en estos pesos: una nota bajo las tablas da el suyo, y tienen [su propia lista](topic:reinforced-concrete#mesh-sheets).
- Las chapas y los tornillos de una conexión cuentan en la fase de su pieza principal. Véase [Fases](topic:phases).

Con [marcas por fase](topic:phases#marks-per-phase) activadas, cada fase tiene sus propias marcas (1-b1, 2-b1). Desactivadas, una marca puede aparecer en más de una fase: cada fase lista las piezas que tiene.
