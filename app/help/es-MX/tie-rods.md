---
title: Varillas con horquillas y templador
summary: Convierta un contraviento en una varilla redonda con una horquilla en la cartela de cada extremo y un templador para apretarla, con el largo de sus roscas en el plano.
section: tasks
order: 34
keywords: varilla, tensor, tirante, redondo, contraviento de varilla, horquilla, clevis, templador, tensor de rosca, pasador, varilla roscada, rosca izquierda, cartela, contraviento, conectar
from: 8cc46624
---

Esta varilla es una barra redonda que solo trabaja en tensión. En cada extremo se enrosca en una **horquilla**, cuyas dos quijadas abrazan una cartela con un perno o pasador que atraviesa las tres. Un **templador** en la varilla la aprieta.

## Hacer una varilla con horquillas

1. Dibuje el contraviento de columna a columna (o a una viga) como cualquier otro, con cualquier sección, y selecciónelo.
2. En el grupo {{ui:Conectar}}, abra {{ui:Más}} y elija {{ui:Varilla con horquillas}}.
3. Elija la {{ui:Varilla}}, en pulgadas o milímetros, y el {{ui:Pasador o perno de la horquilla}}.
4. Marque {{ui:Con templador}} y diga a qué distancia queda del extremo inferior, para que una persona lo alcance. En una varilla corta va a la mitad.
5. Elija {{ui:Hacer}}. Con deshacer una vez vuelve todo a como estaba.

La sección de la pieza cambia a la varilla redonda, de acero A36. Si el contraviento ya tenía una cartela, se queda, con su horquilla. Un extremo que no llega a una columna o viga queda sin horquilla, y la ventana dice cuántos hay.

Con templador la varilla queda en dos piezas, cada una con su marca. La ventana trabaja solo con contravientos rectos, no con vigas ni con piezas hechas con un formulario.

## Cambiarla

Seleccione la cartela para cambiar su horquilla: {{ui:Número de horquilla}} en automático toma la menor que admite la varilla y el pasador. Si una es muy chica, el mensaje lo dice, con el número que sí queda. Seleccione el templador para cambiar cuánto se separan las varillas adentro ({{ui:Entre las puntas de las varillas, adentro}}, 75): eso es lo que queda para apretar.

Si tiene dos varillas del mismo diámetro que se encuentran a tope, {{ui:Templador}}, en el mismo menú, las une.

## En los planos y las listas

- El plano de cada varilla da el largo de sus roscas y dice cuál es **izquierda**. Un templador necesita una de cada una.
- Las horquillas y los templadores se compran. Van en una línea cada uno en las listas, con el peso de la tabla, y no llevan archivo de corte.
- Sus medidas son típicas, de las tablas 15-4 y 15-6 del Manual AISC (15.ª edición). Lo que usted compre puede variar un poco: confírmelo con el fabricante antes de cortar las varillas.

## Lo que no se revisa

No se revisa la resistencia de la varilla, sus roscas, la horquilla, el pasador, la cartela ni el templador: el fabricante da la resistencia de lo que vende, y un ingeniero tiene que elegirlos. El [análisis del marco](topic:frame-analysis) toma la varilla como una sola pieza recta, articulada en sus cartelas. También puede ponerla en compresión, y una varilla así no resiste ninguna: su ingeniero debe dejar fuera de la cuenta la que quedaría comprimida.
