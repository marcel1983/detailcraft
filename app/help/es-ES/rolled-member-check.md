---
title: Comprobar elementos curvados
summary: Esfuerzos sobre la curva real de arcos, vigas curvas y zancas helicoidales, y su resistencia según AISC 360-22 con la Guía de Diseño 33 del AISC. Lo que tiene que decir usted, lo que se comprueba y lo que no. Una ayuda para la revisión del ingeniero.
keywords: elemento curvado, barra curva, arco, viga curva, hélice, zanca helicoidal, escalera de caracol, análisis, comprobación de resistencia, torsión, pandeo, AISC 360, Guía de Diseño 33, LRFD, ASD, nieve, carga desbalanceada, empuje
from: c86d5969
---

La pestaña {{ui:Análisis}} sigue por su curva real a un elemento hecho con {{ui:Curva…}} o con {{ui:Curva: flecha (0 = recto)}}, y el bloque {{ui:Comprobación de elementos curvados}} comprueba su resistencia.

:::warning
Es una **ayuda de cálculo**. El ingeniero responsable tiene que revisar las normas, los apoyos, las cargas, las combinaciones y dónde está sujeto cada elemento. Un estado límite que no está programado, o al que le falta algo de usted, dice **sin comprobar** y por qué, y entonces el elemento nunca aparece como dentro de su resistencia. Cuando lo que falta es la comprobación de su esfuerzo principal, como el pandeo de un arco del que no ha dicho cómo está sujeto, o la torsión de un perfil I, ninguna razón representa al elemento: las líneas que sí se calcularon se siguen listando.
:::

## Qué hace el análisis con una curva

- Un elemento curvado es una fila de piezas cortas, cada una con la rigidez de su propio pedazo de arco o de hélice. Contra anillos, arcos, vigas curvas y vigas helicoidales de libro de texto, sus esfuerzos y movimientos quedan dentro de 0,2 %.
- Su peso y sus cargas cuentan sobre su **longitud real**. En un elemento de varios tramos o en una hélice, las distancias se miden sobre él. En uno curvado solo por su flecha se miden en la línea recta entre sus extremos, como sus taladros.
- Un elemento que lo toca entre sus extremos se une a él donde la curva está de verdad, a no más de 2 mm.
- La forma deformada y los diagramas se dibujan sobre la curva. En la tabla, un elemento curvado tiene una fila por cada tramo entre uniones.
- Las frecuencias, el espectro de respuesta, la historia en el tiempo y el término de segundo orden toman sus piezas como rectas: dentro de 1,5 %, más o menos.

:::note
Antes, el análisis tomaba todo elemento curvado como una línea recta entre sus extremos. Un modelo que tenga uno da ahora **otros esfuerzos** que en versiones anteriores: ejecútelo de nuevo y mire lo que depende de él.
:::

## Cargas que tiene que dar usted

- **Nieve o sobrecarga dada en planta**: una carga lineal es por cada metro del propio elemento. Multiplique la carga en planta por la longitud en planta y divídala entre la longitud real.
- **Cargas en la mitad del arco**: un arco suele estar peor con carga en una sola mitad. Haga un caso de carga para cada mitad, y viento donde corresponda.
- **Cargas al lado del elemento**: lo torsionan, como los peldaños a un lado de una zanca. Dibuje el brazo del que cuelgan y cargue el brazo.
- **Apoyos**: abra el elemento en el bloque y diga en qué se apoyan su inicio y su final: {{ui:un apoyo, libre de girar}} o {{ui:un apoyo, empotrado}}. Un arco empuja hacia fuera, y estos apoyos no ceden.
- **Combinaciones**: las LRFD desde {{ui:Comprobaciones de cálculo}}, las LRFD o ASD con {{ui:Crear combinaciones ASCE 7}}. La comprobación lee solo las del {{ui:Método}} que elija.

## Comprobar uno

1. Dé los apoyos y las cargas, haga las combinaciones y pulse {{ui:Calcular el análisis}}.
2. En {{ui:Comprobación de elementos curvados}} abra el elemento y pulse {{ui:Rellenar con sus uniones}}. Pone los lugares donde lo toca otro acero o un apoyo.
3. Quite los lugares que no impiden que se mueva **fuera del plano de su curva y que gire**. Una correa sobre un ala, por ejemplo, puede no impedir el giro.
4. Si trabaja como arco, diga en {{ui:Como arco, sus pies están}} cómo están sujetos sus pies.
5. Marque {{ui:Los esfuerzos tienen los efectos del Capítulo C de AISC 360-22 (segundo orden, rigidez reducida, desplome)}} solo cuando su ingeniero se haya asegurado de ello. El segundo orden (P-Delta) por sí solo no lo cubre todo.
6. Pulse {{ui:Comprobar elementos curvados}}. La tabla da cada estado límite con su sección o ecuación, lo requerido, lo disponible y la razón. {{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} lo llevan todo, con los valores usados y las suposiciones.

Lo que diga es del elemento con la longitud que tiene. Cuando la longitud cambia, el bloque lo pide otra vez.

## Lo que se comprueba

Para perfiles I laminados, tubos rectangulares y tubos redondos, curvados en cualquiera de sus ejes, LRFD o ASD:

- **Pandeo en el plano de la curva**, para un arco de una sola curva que sube entre un décimo y la mitad de su luz (Guía de Diseño 33, 6.3.1), y **fuera del plano** entre los lugares donde está sujeto (6.3.2).
- **Flexión en los dos ejes**, con la parte de la sección que la curva le quita (6.7, 7.8), y pandeo lateral torsional: más fácil cuando el momento abre la curva y más difícil cuando la cierra (6.4.2), y en vigas curvas en planta (7.4).
- **Torsión**: en un perfil I, como flexión lateral de cada ala entre los lugares sujetos contra giro (7.5.2); en un tubo, según H3 de AISC 360-22.
- **Cortante**, tracción, el alma comprimida entre las alas, y todo junto (H1, H3 y Guía de Diseño 33, 7.6).

## Lo que no se comprueba

- Perfiles en U, angulares, tes, angulares dobles y secciones soldadas; paredes o almas demasiado delgadas para esas reglas.
- El pandeo de una hélice. La sección de un tubo sí se comprueba en todos sus puntos; un perfil I curvado en hélice no tiene comprobación de su torsión.
- Un arco de varios tramos, muy plano o de más de media circunferencia, en pandeo en su propio plano.
- Un tramo entre dos lugares sujetos que es en parte recto y en parte curvo.
- Un radio menor que 10 veces el canto, y el propio curvado: pregunte al taller que lo curva.
- Secciones netas, taladros, cortes, uniones, cargas puntuales sobre un ala, límites de flecha, vibración y fatiga.
