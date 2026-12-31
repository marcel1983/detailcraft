---
title: Reporte de materiales y peso por fase
summary: Longitudes de corte, cantidades, pesos y áreas de pintura por fase, con sus pernos y varillas, en tabla, CSV o PDF.
keywords: reporte, peso, tonelaje, kg, pintura, área de pintura, área superficial, recubrimiento, longitud de corte, lista de materiales, fase, BOM, csv, pdf
from: 875ebf90
---

En el grupo {{ui:Salida}}, abra {{ui:Más}} y elija {{ui:Reporte de peso por fase}}, o abra la pestaña {{ui:Por fase}} debajo de la vista. Muestra:

- **Resumen por fase**: para cada fase, el número de piezas, el peso de acero, el área de pintura, los pernos y anclas, y las varillas; luego los totales.
- **Una tabla por fase**: cada marca de pieza con su tipo, perfil, material, longitud de corte, cantidad, peso unitario, peso y área de pintura; luego sus pernos y anclas.
- **Concreto**: el volumen por pedir, por resistencia y fase, y elemento por elemento, en proyectos con concreto cuyas listas de varillas se escriben de la forma nueva ([Cuánto concreto pedir](topic:reinforced-concrete#how-much-concrete-to-order)).

{{ui:Descargar CSV}} guarda las mismas tablas en un solo archivo CSV (`<name> weight report.csv`). {{ui:Excel, todas las listas}} guarda todas las listas en un libro. {{ui:Descargar PDF}} genera un reporte en el tamaño de hoja de [Configuración de DetailCraft](topic:settings#drawings), con el resumen primero, cada fase después, las tablas largas continuando en la página siguiente, y todas las páginas numeradas. La pestaña y los dos archivos siguen las unidades de los planos y listas elegidas en la configuración: en pies y pulgadas, los pesos van en libras y las áreas de pintura en pies cuadrados.

## Cómo se calculan las cifras

- **Los pesos son brutos**, como en la lista de materiales: el peso por metro del perfil multiplicado por la longitud de corte. No se descuentan agujeros ni recortes, salvo que {{ui:Pesos en las listas y los planos}}, en la [configuración](topic:settings#drawings), pida pesos netos. Los pesos netos descuentan agujeros (también ranuras y avellanados), recortes, extremos cortados y huecos; los biseles de las soldaduras de ranura no se descuentan, y no se suman el metal de soldadura ni los pernos. Una placa con contorno propio se pesa siempre por su cara real.
- **El área de pintura** es el exterior del perfil a lo largo de la longitud de corte: en un perfil en I, todas las caras de los patines y el alma; en una placa, ambas caras y los cantos; en un tubo, solo el exterior. Los extremos y los agujeros no se cuentan.
- **Las varillas** son el peso de las barras de las zapatas de la fase y de sus vigas, columnas, losas y muros de concreto, y el de las varillas colocadas a mano en esa fase. Las varillas leídas de un archivo no están en ninguna fase: tienen su propia línea en el resumen. Todo suma el total de la [tabla de doblado](topic:reinforced-concrete#bar-marks-and-the-bending-schedule). Las hojas de malla soldada no están en estos pesos: una nota bajo las tablas da el suyo, y tienen [su propia lista](topic:reinforced-concrete#mesh-sheets).
- Las placas y pernos de una conexión cuentan en la fase de su miembro principal. Vea [Fases](topic:phases).

Con [marcas por fase](topic:phases#marks-per-phase) activadas, cada fase tiene sus propias marcas (1-b1, 2-b1). Con la opción desactivada, una marca puede aparecer en más de una fase: cada fase lista las piezas que tiene.
