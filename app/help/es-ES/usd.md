---
title: Exportar el modelo de acero como USD
summary: Escriba cada pieza y cada conjunto como USD para programas de renderizado, montaje de escenas y otro software 3D, con marcas, perfiles y pesos.
keywords: usd, usda, usdc, usdz, openusd, exportar, acero, conjunto, marcas, perfiles, renderizado
from: 975c9f6a
---

1. Elija {{ui:USD}} en el grupo {{ui:Salida}}.
2. Seleccione {{ui:Texto (.usda)}}, {{ui:Binario (.usdc)}} o {{ui:Paquete (.usdz)}}.

Cada conjunto es un objeto que contiene sus piezas; cada pieza es su sección a lo largo de su longitud, con los recortes hechos. Cada pieza lleva su marca de pieza, perfil, calidad, longitud y peso. Todo está en metros, con Z hacia arriba. Un elemento curvo se escribe como está curvado, a no más de 0,5 mm de su curva, y su longitud es la de la barra; una chapa plegada se escribe plegada.

:::note
Los agujeros de tornillo, los tornillos, los conectores de perno, las soldaduras, las zapatas y las chapas de cubiertas, fachadas y forjados con sus remates, canalones y remates de borde no están en las mallas USD. Están en las salidas IFC, NC y BOM.
:::
