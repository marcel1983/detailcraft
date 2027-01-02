---
title: Códigos de un proyecto
summary: Una sola pantalla muestra los códigos de acero, de concreto y de mampostería de un proyecto, para qué se usa cada uno y qué se revisaría distinto antes de cambiarlo.
keywords: código, códigos, norma, normas, código de diseño, código de acero, código de concreto, AISC, Eurocódigo, EN 1993, EN 1992, ACI 318, NTC, norma de mampostería, cambiar el código, código desconocido, CODES, CODIGOS
from: 3fc6f97b
---

Presione {{ui:Códigos de este proyecto}} bajo el nombre del modelo. En los menús de {{ui:Dibujo clásico}} puede escribir `CODIGOS`.

- {{ui:Acero}}: la resistencia de miembros y conexiones con pernos, y las distancias entre pernos. Es la misma elección que en la pestaña {{ui:Análisis}}. Si no elige ninguno, cada perno se revisa según su grado.
- {{ui:Concreto}}: traslapes, anclaje y ganchos de las varillas, y las revisiones de concreto reforzado. Es la misma elección que en {{ui:Norma de diseño y materiales}} de la pestaña {{ui:Concreto}}.
- {{ui:Mampostería}}: dónde van y cómo se detallan los castillos y las dalas de los [muros confinados](topic:block-walls#tie-columns-and-bond-beams), no su resistencia. Sin elegir ninguna también se comparan con la NTC-Mampostería 2023, y sus planos dicen que no hay ninguna elegida. El texto leído no es la copia oficial.

## Cambiar un código

1. Elija otro código en la lista. Todavía no cambia nada.
2. Lea qué se revisaría distinto: elementos cuyas varillas tendrían otros largos, revisiones que no pasan, conexiones cuyas distancias entre pernos siguen otro código, y si hay que correr otra vez el análisis. En un modelo grande presione antes {{ui:Mostrar qué cambiaría}}.
3. Presione {{ui:Usar este código}}. Es un paso de deshacer.

Otro código de acero trae también su grado de acero usual. Una varilla colocada a mano conserva su forma, pero un gancho o un traslape que sigue el código puede cambiar su largo, y la pantalla dice cuántas son. Las varillas tomadas de un archivo conservan sus largos.

:::warning
Cambiar un código no revisa el diseño de la estructura. El código lo elige el ingeniero responsable.
:::

## Un código de concreto que aquí no se conoce

Un archivo puede nombrar un código de concreto que esta versión no tiene. El nombre se conserva y se muestra, y la pantalla dice con qué código se calculan los largos mientras tanto. Si elige otro, solo Deshacer recupera el primero. Una copia guardada para la versión 0.10 no puede llevar ese nombre, y se le avisa.

Ver esta pantalla no guarda nada en el archivo. En un proyecto central solo cambia un código quien puede cambiar todo; los demás pueden leerlos.
