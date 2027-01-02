---
title: Normas de un proyecto
summary: Una sola pantalla muestra la norma de acero y la de hormigón de un proyecto, para qué se usa cada una y qué se comprobaría de otra forma antes de cambiarla.
keywords: norma, normas, código, norma de cálculo, norma de acero, norma de hormigón, AISC, Eurocódigo, EN 1993, EN 1992, ACI 318, cambiar la norma, norma desconocida, CODES, CODIGOS
from: 5fd63cad
---

Pulse {{ui:Normas de este proyecto}} bajo el nombre del modelo. En los menús de {{ui:Clásico de delineación}} puede escribir `CODIGOS`.

- {{ui:Acero}}: la resistencia de barras y uniones atornilladas, y las distancias entre tornillos. Es la misma elección que en la pestaña {{ui:Análisis}}. Si no elige ninguna, cada tornillo se comprueba según su clase.
- {{ui:Hormigón}}: solapes, anclaje y ganchos de las barras, y las comprobaciones de hormigón armado. Es la misma elección que en {{ui:Norma de cálculo y materiales}} de la pestaña {{ui:Hormigón}}.

## Cambiar una norma

1. Elija otra norma en la lista. Todavía no cambia nada.
2. Lea qué se comprobaría de otra forma: elementos cuyas barras tendrían otras longitudes, comprobaciones que no se cumplen, uniones cuyas distancias entre tornillos siguen otra norma, y si hay que calcular otra vez el análisis. En un modelo grande pulse antes {{ui:Mostrar qué cambiaría}}.
3. Pulse {{ui:Usar esta norma}}. Es un paso de deshacer.

Otra norma de acero trae también su tipo de acero habitual. Una barra colocada a mano conserva su forma, pero un gancho o un solape que sigue la norma puede cambiar su longitud, y la pantalla dice cuántas son. Las barras tomadas de un archivo conservan sus longitudes.

:::warning
Cambiar una norma no comprueba el cálculo de la estructura. La norma la elige el ingeniero responsable.
:::

## Una norma de hormigón que aquí no se conoce

Un archivo puede nombrar una norma de hormigón que esta versión no tiene. El nombre se conserva y se muestra, y la pantalla dice con qué norma se calculan las longitudes mientras tanto. Si elige otra, solo Deshacer recupera la primera. Una copia guardada para la versión 0.10 no puede llevar ese nombre, y se le avisa.

Ver esta pantalla no guarda nada en el archivo. En un proyecto central solo cambia una norma quien puede cambiar todo; los demás pueden leerlas.
