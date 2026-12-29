---
title: Verificación de extremos rebajados
summary: Revise el extremo rebajado de una viga prefabricada de concreto (el dentellón, el acero de suspensión y la esquina reentrante) con las fórmulas de ACI 318-19, y véalo dibujado a escala. Una primera verificación para que la revise un ingeniero.
keywords: extremo rebajado, viga rebajada, extremo de viga con rebaje, media madera, dapped end, prefabricado, dentellón, acero de suspensión, estribos de suspensión, esquina reentrante, cortante por fricción, placa de apoyo, longitud de desarrollo, ACI 318-19
from: 26ec2a55
---

:::warning
Son primeras verificaciones para que las revise un ingeniero, no una aprobación de diseño. Parten de las cargas factorizadas que usted escribe; no se revisan los torones de pretensado en el dentellón, el acero de suspensión inclinado, el anclaje en el extremo de la viga ni el detallado sísmico.
:::

La pestaña {{ui:Extremos rebajados}} revisa un extremo rebajado: una viga prefabricada con un rebaje en su extremo, de modo que un dentellón de poco peralte descansa sobre el apoyo. Un extremo rebajado se puede escribir por sí solo, o colocar en un extremo de una viga de concreto del modelo, donde se dibujan su rebaje y sus varillas (véase más abajo). No se agrega nada a los informes impresos.

## Qué se introduce

Pulse {{ui:Agregar un extremo rebajado}}. Elija las {{ui:Unidades}} de este extremo: US (pulgadas, kip, psi) o SI (milímetros, kN, MPa). El cambio convierte las cifras; los resultados no cambian.

- **Geometría:** ancho y peralte de la viga, peralte del dentellón, longitud del dentellón desde el extremo de la viga hasta la cara del rebaje, longitud de la placa de apoyo y distancia del extremo de la viga a su centro, el claro de cortante a desde la reacción hasta el medio de los estribos de suspensión, cuánto pasan las varillas del dentellón de la cara del rebaje, y recubrimiento.
- **Materiales y cargas:** resistencias del concreto y de las varillas, el factor λ del concreto, la reacción factorizada Vu y la fuerza horizontal Nu. Nu se toma como mínimo 0.2 Vu.
- **Acero:** las varillas horizontales del dentellón, los estribos de suspensión (número, ramas, tamaño), y los amarres horizontales y verticales del dentellón (dos ramas cada uno).

El peralte d es el del dentellón menos el recubrimiento y media varilla del dentellón. La placa de apoyo se toma tan ancha como la viga.

## Colocarlo en una viga {#place-it-on-a-beam}

Agregue antes la viga en la pestaña {{ui:Concreto}}. En {{ui:En el modelo}} elija el extremo de viga en la lista (una viga seleccionada en la vista ya queda elegida) y pulse {{ui:Colocar en un extremo de viga}}. Un extremo de viga admite un solo extremo rebajado.

- La viga da entonces el ancho, el peralte y el recubrimiento; esos campos quedan en gris. Lo demás queda como usted lo escribió, y las verificaciones usan las medidas de la viga.
- La vista 3D muestra el rebaje y las varillas: las del dentellón (dobladas hacia arriba en el extremo de la viga y que pasan de la cara del rebaje lo que usted indicó), los estribos de suspensión en todo el peralte, los amarres horizontales y los verticales. Las varillas inferiores de la viga terminan en la cara de peralte completo y sus estribos quedan fuera del dentellón. Las varillas están en la lista de varillas.
- Haga clic en el dentellón en la vista para abrir esta pestaña en su registro. La hoja de la viga muestra el rebaje y, a su lado, el dibujo del extremo rebajado con el resumen de sus verificaciones.
- Mueva la viga o cambie su tamaño y el rebaje la sigue. Una viga de peralte insuficiente o demasiado corta para él, una verificación que no cumple y las varillas que chocan con las de la propia viga aparecen en {{ui:Problemas}}; nada se mueve por usted.
- {{ui:Quitar del modelo}}, o eliminar la viga, deja el registro en esta pestaña. Copiar la viga también lo copia.
- La exportación IFC escribe la viga con el perfil rebajado y sus varillas; DetailCraft vuelve a leer su propio archivo con el registro.

## Qué se revisa

Cada línea muestra su relación entre demanda y capacidad. Las líneas del dentellón, de la suspensión y del cortante llevan un factor de reducción de resistencia de 0.75, y la del apoyo, 0.65 (ACI 318-19 Tabla 21.2.1). Para el cortante por fricción, el acero de suspensión y los amarres, fy se toma como máximo 420 MPa (el grado de 60 ksi).

- **Flexión y tracción en el dentellón:** As = Vu a / (0.75 fy d) + Nu / (0.75 fy), frente a las varillas del dentellón.
- **Cortante directo** en la unión del dentellón con la viga, por fricción (22.9): Avf = Vu / (0.75 fy μ) con μ = 1.4λ; Vu frente a los límites superiores de 22.9; las varillas del dentellón frente a 2/3 Avf + el acero de tracción; los amarres horizontales frente a la mitad del mayor entre el acero de flexión y 2/3 Avf. La línea muestra el peor de estos.
- **Acero de suspensión** en la esquina reentrante: Ash = Vu / (0.75 fy).
- **Tensión diagonal en el dentellón:** 0.75 (Av fy + Ah fy + 2λ √fc' b d), con la raíz y el 2 en unidades psi, frente a Vu. Los amarres verticales (Av) y los horizontales (Ah) deben llevar cada uno al menos la mitad de la fuerza de acero necesaria.
- **Apoyo (22.8):** Vu frente a 0.65 × 0.85 fc' × longitud de la placa × ancho de la viga.
- **Anclaje (25.4):** la longitud de desarrollo recta de las varillas del dentellón más allá de la grieta probable (la grieta sale de la esquina a 45°), con el factor 1.3 para varillas con más de 300 mm de concreto debajo; y la longitud de desarrollo con gancho de los estribos de suspensión entre el fondo de la viga y la grieta, sin contar acero de confinamiento. La longitud recta supone una separación libre y un recubrimiento de al menos un diámetro de varilla.

Bajo la tabla aparecen dos límites del método: se recomienda un dentellón de al menos la mitad del peralte de la viga (un aviso), y a / d debe ser 1 o menos. Una línea de nota aparece cuando el acero de suspensión quedaría dentro del dentellón.

Una línea que no cumple está en {{ui:Problemas}}; selecciónela allí para abrir la pestaña en ese extremo. Cada edición es un paso de deshacer, y los extremos rebajados se guardan en el archivo del modelo.

## El dibujo

El dibujo muestra a escala lo que usted escribió: el extremo de la viga y el rebaje, la placa de apoyo y las cargas, las varillas del dentellón, los amarres horizontales y verticales, los estribos de suspensión y las dos grietas probables con líneas discontinuas. Es una imagen de sus datos, no un diseño de la disposición de las varillas.
