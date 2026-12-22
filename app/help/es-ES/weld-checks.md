---
title: Comprobar las soldaduras donde se unen los miembros
summary: Tras la comprobación de cálculo, compruebe las soldaduras en ángulo y a tope alrededor de cada miembro donde se une a otro miembro o a un apoyo, según AISC 360-16 capítulo J o EN 1993-1-8, y vea qué grupo de soldadura es el más utilizado y con qué combinación. Es una ayuda hasta que un ingeniero la haya revisado.
keywords: soldadura, soldaduras, comprobación de soldadura, soldadura en ángulo, soldadura a tope, penetración completa, AISC 360, EN 1993-1-8, grupo de soldadura, aprovechamiento, utilización, capacidad, unión, conexión, estructural, ingeniero
from: ddecd0f7
---

Para listar las soldaduras, darles una clase de ejecución o leer soldaduras puntuales, véase [Lista de soldaduras](topic:weld-list).

El bloque {{ui:Comprobaciones de soldadura}} de la pestaña {{ui:Análisis}}, bajo {{ui:Comprobaciones de cálculo}}, toma los esfuerzos del último pórtico resuelto y las combinaciones de resistencia que haya generado, y comprueba la soldadura alrededor de cada miembro en cada nudo: donde un miembro se une a otro o descansa sobre un apoyo.

:::warning
Es una **ayuda hasta que un ingeniero la haya revisado**. Comprueba una soldadura que rodea la sección, como un único grupo, a partir de los esfuerzos de extremo del propio pórtico. No lee el tamaño ni la longitud de las soldaduras que dibujó en los planos de taller, y no comprueba tornillos, placas, aplastamiento, cortante de bloque ni palanqueo. Sus resultados no son un sello de conformidad.
:::

## Ejecútela

1. Resuelva el pórtico en la pestaña {{ui:Análisis}}, elija una {{ui:Norma de cálculo}} en {{ui:Comprobaciones de cálculo}} y pulse {{ui:Generar combinaciones}} (la comprobación de soldadura necesita las mismas combinaciones de resistencia).
2. En {{ui:Comprobaciones de soldadura}}, fije el {{ui:Cateto del filete (mm, 0 = la pared, como máximo 8)}}. 0 significa que el cateto sigue a la pared más delgada de la sección, hasta 8 mm. Con la norma AISC, {{ui:Resistencia del metal de aportación F_EXX (MPa)}} es la resistencia del metal de aportación (482.6 MPa corresponde a un electrodo E70). Con EN 1993, la calidad del acero da la resistencia del metal de aportación y el factor de correlación.
3. Pulse {{ui:Comprobar soldaduras}}.

Cada línea de la tabla es un grupo de soldadura (un extremo de unión de un miembro). Los datos: el **aprovechamiento** de su comprobación que gobierna, el estado (cumple o no cumple), y qué comprobación y cláusula gobernaron con qué combinación. Un grupo que la comprobación no puede juzgar indica el motivo (sin calidad de acero, sin factor de correlación para esa calidad en la tabla 4.1 de EN 1993-1-8, sin soldadura en esa sección) en lugar de mostrar un número.

Si cambia el cateto o el metal de aportación, o edita el modelo, la tabla se borra porque era para los valores anteriores. Vuelva a pulsar {{ui:Comprobar soldaduras}}.

## Qué se comprueba

- **ASCE 7 + AISC 360:** metal de aportación de soldaduras en ángulo (J2.4(a); no se usa el incremento de J2.4(b) por una carga en ángulo con la soldadura, porque este método no considera cómo se deforman juntas las soldaduras), rotura por cortante del metal base (J4.2) y soldaduras a tope de penetración completa (tabla J2.5). Dos soldaduras en ángulo en las dos caras de un alma se reparten su espesor. Un ala cuyo metal base solo cumple con todo su espesor aparece como *no comprobada*.
- **EN 1990 + EN 1993:** soldaduras en ángulo por el método simplificado de EN 1993-1-8 4.5.3.3 y soldaduras a tope de 4.7.1.
- Cada grupo toma la calidad de los elementos que se unen ahí, la menos resistente.
- Avisos de detallado frente al cateto mínimo y máximo y la longitud mínima, con el valor con el que se compararon.

El grupo de soldadura se trata como una sección lineal y se carga por el método vectorial elástico: cada parte de la soldadura toma la fuerza del axil del miembro, ambos cortantes, la torsión y ambos momentos flectores, sumados como vectores.

## Qué no se comprueba

Las soldaduras de penetración parcial, las soldaduras oblicuas en ángulo, las soldaduras de tapón y de ranura, las soldaduras discontinuas, el método del centro instantáneo, el método direccional de EN, la fatiga y el cortante de bloque del metal base no están incluidos. Algunas constantes de las normas se escribieron a partir de las normas y todavía no se han comparado con un ejemplar impreso; el informe indica de dónde sale cada número ({{ui:Informe (PDF)}} incorpora las tablas de soldadura una vez que haya hecho la comprobación). Véase [Comprobar miembros de acero](topic:design-checks) y [Aún no incluido](topic:not-built-yet).
