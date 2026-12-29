---
title: Tirantes con horquillas y tensor
summary: Convierta una diagonal en un redondo con una horquilla en la cartela de cada extremo y un tensor de rosca para apretarlo, con la longitud de sus roscas en el plano.
section: tasks
order: 34
keywords: tirante, redondo, varilla, tensor, tensor de rosca, horquilla, clevis, bulón, varilla roscada, rosca a izquierdas, cartela, diagonal, arriostramiento, conectar
from: 8cc46624
---

Un tirante es un redondo que solo trabaja a tracción. En cada extremo se enrosca en una **horquilla**, cuyas dos orejas abrazan una cartela con un tornillo o bulón que atraviesa las tres. Un **tensor de rosca** en el redondo lo aprieta.

## Hacer un tirante

1. Dibuje la diagonal de pilar a pilar (o a una viga) como cualquier otra, con cualquier sección, y selecciónela.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Tirante con horquillas}}.
3. Elija el {{ui:Redondo}}, en pulgadas o milímetros, y el {{ui:Bulón o tornillo de la horquilla}}.
4. Marque {{ui:Con tensor de rosca}} e indique a qué distancia queda del extremo inferior, para que una persona lo alcance. En un redondo corto va en el centro.
5. Elija {{ui:Hacer}}. Con deshacer una vez vuelve todo a como estaba.

La sección de la pieza cambia al redondo, de acero A36. Si la diagonal ya tenía una cartela, se queda, con su horquilla. Un extremo que no llega a un pilar o viga queda sin horquilla, y la ventana dice cuántos hay.

Con tensor, el redondo queda en dos piezas, cada una con su marca. La ventana trabaja solo con diagonales rectas, no con vigas ni con piezas hechas con un formulario.

## Cambiarlo

Seleccione la cartela para cambiar su horquilla: {{ui:Número de horquilla}} en automático toma la menor que admite el redondo y el bulón. Si una es demasiado pequeña, el mensaje lo dice, con el número que sí sirve. Seleccione el tensor para cambiar cuánto se separan los redondos dentro ({{ui:Entre las puntas de los redondos, dentro}}, 75): eso es lo que queda para apretar.

Si tiene dos redondos del mismo diámetro que se encuentran a tope, {{ui:Tensor de rosca}}, en el mismo menú, los une.

## En los planos y las listas

- El plano de cada redondo da la longitud de sus roscas y dice cuál es **a izquierdas**. Un tensor necesita una de cada una.
- Las horquillas y los tensores se compran. Van en una línea cada uno en las listas, con el peso de la tabla, y no llevan archivo de corte.
- Sus medidas son típicas, de las tablas 15-4 y 15-6 del Manual AISC (15.ª edición). Lo que usted compre puede variar un poco: confírmelo con el fabricante antes de cortar los redondos.

## Lo que no se comprueba

No se comprueba la resistencia del redondo, sus roscas, la horquilla, el bulón, la cartela ni el tensor: el fabricante da la resistencia de lo que vende, y un ingeniero tiene que elegirlos. El [análisis del pórtico](topic:frame-analysis) toma el redondo como una sola pieza recta, articulada en sus cartelas. También puede ponerlo a compresión, y un tirante no resiste ninguna: su ingeniero debe dejar fuera del cálculo el que quedaría comprimido.
