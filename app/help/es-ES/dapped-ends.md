---
title: Comprobaciones de extremos rebajados
summary: Compruebe el extremo rebajado de una viga prefabricada de hormigón (el talón, el acero de suspensión y la esquina entrante) con las fórmulas de ACI 318-19, y véalo dibujado a escala. Una primera comprobación para que la revise un ingeniero.
keywords: extremo rebajado, viga rebajada, extremo de viga con rebaje, media madera, dapped end, prefabricado, talón, acero de suspensión, estribos de suspensión, esquina entrante, rozamiento por cortante, placa de apoyo, longitud de anclaje, ACI 318-19
from: 26ec2a55
---

:::warning
Son primeras comprobaciones para que las revise un ingeniero, no una aprobación de diseño. Parten de las cargas mayoradas que usted escribe; no se comprueban los torones de pretensado en el talón, el acero de suspensión inclinado, el anclaje en el extremo de la viga ni el detallado sísmico.
:::

La pestaña {{ui:Extremos rebajados}} comprueba un extremo rebajado: una viga prefabricada con un rebaje en su extremo, de modo que un talón de poco canto descansa sobre el apoyo. Un extremo rebajado se puede escribir por sí solo, o colocar en un extremo de una viga de hormigón del modelo, donde se dibujan su rebaje y sus barras (véase más abajo). No se añade nada a los informes impresos.

## Qué se introduce

Pulse {{ui:Añadir un extremo rebajado}}. Elija las {{ui:Unidades}} de este extremo: US (pulgadas, kip, psi) o SI (milímetros, kN, MPa). El cambio convierte las cifras; los resultados no cambian.

- **Geometría:** ancho y canto de la viga, canto del talón, longitud del talón desde el extremo de la viga hasta la cara del rebaje, longitud de la placa de apoyo y distancia del extremo de la viga a su centro, la luz de cortante a desde la reacción hasta el medio de los estribos de suspensión, cuánto pasan las barras del talón de la cara del rebaje, y recubrimiento.
- **Materiales y cargas:** resistencias del hormigón y de las barras, el factor λ del hormigón, la reacción mayorada Vu y la fuerza horizontal Nu. Nu se toma como mínimo 0.2 Vu.
- **Acero:** las barras horizontales del talón, los estribos de suspensión (número, ramas, tamaño), y los tirantes horizontales y verticales del talón (dos ramas cada uno).

El canto d es el del talón menos el recubrimiento y media barra del talón. La placa de apoyo se toma tan ancha como la viga.

## Colocarlo en una viga {#place-it-on-a-beam}

Añada antes la viga en la pestaña {{ui:Hormigón}}. En {{ui:En el modelo}} elija el extremo de viga en la lista (una viga seleccionada en la vista ya queda elegida) y pulse {{ui:Colocar en un extremo de viga}}. Un extremo de viga admite un solo extremo rebajado.

- La viga da entonces el ancho, el canto y el recubrimiento; esos campos quedan en gris. Lo demás queda como usted lo escribió, y las comprobaciones usan las medidas de la viga.
- La vista 3D muestra el rebaje y las barras: las del talón (dobladas hacia arriba en el extremo de la viga y que pasan de la cara del rebaje lo que usted indicó), los estribos de suspensión en todo el canto, los tirantes horizontales y los verticales. Las barras inferiores de la viga terminan en la cara de canto completo y sus estribos quedan fuera del talón. Las barras están en la lista de barras.
- Haga clic en el talón en la vista para abrir esta pestaña en su registro. La hoja de la viga muestra el rebaje y, a su lado, el dibujo del extremo rebajado con el resumen de sus comprobaciones.
- Mueva la viga o cambie su tamaño y el rebaje la sigue. Una viga de canto insuficiente o demasiado corta para él, una comprobación que no cumple y las barras que chocan con las de la propia viga aparecen en {{ui:Problemas}}; nada se mueve por usted.
- {{ui:Quitar del modelo}}, o eliminar la viga, deja el registro en esta pestaña. Copiar la viga también lo copia.
- La exportación IFC escribe la viga con el perfil rebajado y sus barras; DetailCraft vuelve a leer su propio archivo con el registro.

## Qué se comprueba

Cada línea muestra su relación entre demanda y capacidad. Las líneas del talón, de la suspensión y del cortante llevan un factor de reducción de resistencia de 0.75, y la del apoyo, 0.65 (ACI 318-19 Tabla 21.2.1). Para el rozamiento por cortante, el acero de suspensión y los tirantes, fy se toma como máximo 420 MPa (el grado de 60 ksi).

- **Flexión y tracción en el talón:** As = Vu a / (0.75 fy d) + Nu / (0.75 fy), frente a las barras del talón.
- **Cortante directo** en la unión del talón con la viga, por rozamiento (22.9): Avf = Vu / (0.75 fy μ) con μ = 1.4λ; Vu frente a los límites superiores de 22.9; las barras del talón frente a 2/3 Avf + el acero de tracción; los tirantes horizontales frente a la mitad del mayor entre el acero de flexión y 2/3 Avf. La línea muestra el peor de estos.
- **Acero de suspensión** en la esquina entrante: Ash = Vu / (0.75 fy).
- **Tracción diagonal en el talón:** 0.75 (Av fy + Ah fy + 2λ √fc' b d), con la raíz y el 2 en unidades psi, frente a Vu. Los tirantes verticales (Av) y los horizontales (Ah) deben llevar cada uno al menos la mitad de la fuerza de acero necesaria.
- **Apoyo (22.8):** Vu frente a 0.65 × 0.85 fc' × longitud de la placa × ancho de la viga.
- **Anclaje (25.4):** la longitud de anclaje recto de las barras del talón más allá de la grieta probable (la grieta sale de la esquina a 45°), con el factor 1.3 para barras con más de 300 mm de hormigón debajo; y la longitud de anclaje con gancho de los estribos de suspensión entre el fondo de la viga y la grieta, sin contar acero de confinamiento. La longitud recta supone una separación libre y un recubrimiento de al menos un diámetro de barra.

Bajo la tabla aparecen dos límites del método: se aconseja un talón de al menos la mitad del canto de la viga (un aviso), y a / d debe ser 1 o menos. Una línea de nota aparece cuando el acero de suspensión quedaría dentro del talón.

Una línea que no cumple está en {{ui:Problemas}}; selecciónela allí para abrir la pestaña en ese extremo. Cada edición es un paso de deshacer, y los extremos rebajados se guardan en el archivo del modelo.

## El dibujo

El dibujo muestra a escala lo que usted escribió: el extremo de la viga y el rebaje, la placa de apoyo y las cargas, las barras del talón, los tirantes horizontales y verticales, los estribos de suspensión y las dos grietas probables con líneas discontinuas. Es una imagen de sus datos, no un diseño de la disposición de las barras.
