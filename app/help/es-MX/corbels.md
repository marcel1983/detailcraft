---
title: Revisiones de ménsulas
summary: Revise una ménsula de concreto en una columna según ACI 318-19 16.5, con fricción por cortante, el acero principal de tensión, estribos cerrados y el apoyo bajo la placa, y vea su sección dibujada a escala. Una primera revisión para que un ingeniero la revise.
keywords: ménsula, cartela, prefabricado, fricción por cortante, acero principal de tensión, estribos cerrados, placa de apoyo, columna, ACI 318-19, 16.5, 22.9, 22.8
from: 8eeac99c
---

:::warning
Son primeras revisiones para que un ingeniero las revise, no una aprobación de diseño. Las revisiones parten de las cargas mayoradas que usted escribe; no se revisan el anclaje de las barras principales, la columna en sí ni el detallado sísmico.
:::

La pestaña {{ui:Ménsulas}} revisa una ménsula de concreto en una columna. Una ménsula se puede escribir por sí sola, o colocar en una cara de una columna de concreto del modelo, donde se dibujan la ménsula y sus varillas (véase más abajo).

## Qué se escribe

Presione {{ui:Agregar una ménsula}}. En {{ui:Geometría y cargas}} dé el ancho, el peralte en la cara de la columna h, el peralte en el borde exterior h1, el saliente, el recubrimiento, la distancia av de la cara de la columna al centro de la placa de apoyo, la carga vertical mayorada Vu y la fuerza hacia afuera Nuc en kN, y la placa. En {{ui:Materiales y barras}} dé las resistencias del concreto y de las barras, si el plano de cortante se cuela con la columna o va contra concreto endurecido y rugoso, y las barras principales y los estribos cerrados que eligió. El peralte d se toma de h, el recubrimiento y media barra principal, hasta las barras de arriba.

Salvo que marque {{ui:La tensión está impedida por el detalle de apoyo}}, Nuc se toma como mínimo 0.2 Vu, y la línea lo dice cuando aumentó su dato.

## Colocarla en una columna

Agregue antes la columna en la pestaña {{ui:Concreto}}. En {{ui:En el modelo}} elija la columna, la cara y la altura de la superficie de apoyo (la parte superior de la placa de apoyo), y pulse {{ui:Colocar en una columna}}. Cuando un extremo rebajado ya colocado está sobre esa columna, su cara y su nivel se rellenan solos.

- La cara de la columna da el ancho; escriba un ancho menor para usarlo. Las demás cifras quedan como usted las escribió.
- La vista 3D muestra la ménsula (h junto a la columna, h1 en el frente), su placa de apoyo como una placa delgada, las varillas principales ancladas en la columna con un gancho hacia abajo, una varilla de montaje a lo ancho del frente y los estribos cerrados. Están en la lista de varillas. Haga clic en la ménsula para abrir esta pestaña en su registro.
- Cuando el apoyo de un extremo rebajado ya colocado descansa sobre la placa (dentro de ella en planta, con niveles a menos de 5 mm), los dos quedan vinculados. {{ui:Tomar de la viga de apoyo}} copia el cortante Vu y la longitud de apoyo del extremo rebajado. Una viga más ancha que la placa, o una placa del extremo que sobresale de ella, aparece en {{ui:Problemas}}.
- También aparecen una ménsula fuera de la altura de la columna, una verificación que no cumple y varillas que chocan con las de la columna. {{ui:Quitar del modelo}}, o eliminar la columna, deja el registro en esta pestaña.
- La exportación IFC escribe la ménsula como un elemento propio (IfcBuildingElementProxy, tipo de objeto CORBEL) bajo la columna, con sus varillas.

Esta pestaña está en unidades SI (mm, kN, MPa), sean cuales sean las unidades que muestra el modelo.

## Qué se revisa

Todas las líneas usan el factor de reducción de resistencia 0.75 (Tabla 21.2.1); el apoyo usa 0.65.

- **Alcance (16.5.1):** av / d debe ser 1 o menos y Nuc no debe superar Vu. Si no, la ménsula queda fuera del método, una línea lo dice y no se calcula acero.
- **Cortante máximo (16.5.2.4):** Vu contra el menor de 0.2 fc bw d, (3.3 + 0.08 fc) bw d y 11 bw d, por 0.75. El límite es el mismo para un plano colado con la columna y para uno contra concreto endurecido con rugosidad de unos 6 mm (tabla 22.9.4.4). Con concreto ligero es distinto (16.5.2.5) y no se calcula: una nota lo dice.
- **Acero por fricción por cortante (22.9):** Avf = Vu / (0.75 fy μ), con μ = 1.4λ para un plano colado con la columna y 1.0λ contra concreto endurecido. Un fy de más de 420 MPa cuenta como 420 aquí (20.2.2.4), y una línea lo dice.
- **Flexión en la cara (16.5.4):** Mu = Vu av + Nuc (h − d), y de ahí el acero Af; **acero para la fuerza hacia afuera** An = Nuc / (0.75 fy).
- **Acero principal de tensión (16.5.5.1):** el mayor de Af + An, (2/3) Avf + An y la cantidad mínima 0.04 (fc / fy) bw d, contra las barras que eligió.
- **Estribos cerrados (16.5.5.2):** Ah = 0.5 (Asc − An), donde Asc es el acero requerido (no el que eligió), repartido en los dos tercios superiores de d bajo las barras principales, contra los estribos que eligió (dos ramas cada uno).
- **Peralte exterior:** el peralte en el borde exterior, menos el recubrimiento y media barra, al menos la mitad de d. El borde se toma en el frente de la ménsula, que queda del lado seguro respecto al borde exterior del área de apoyo del código.
- **Apoyo (22.8):** Vu contra 0.65 × 0.85 fc × el área de la placa. No hay aumento por una superficie de apoyo mayor. Aparece una nota cuando la placa pasa del tramo recto de las barras principales o es más ancha que la ménsula.

Una línea que no cumple aparece en {{ui:Problemas}} y desaparece cuando corrige el dato. Cada edición es un paso de deshacer, y las ménsulas se guardan en el archivo del modelo.

## La sección

El dibujo muestra a escala lo que escribió: el borde de la columna, el contorno con su cara inferior inclinada de h a h1, la placa en av, las cargas, las barras principales con su cantidad, dobladas hacia abajo en el frente, los estribos cerrados en los dos tercios superiores de d, y las cotas. Es una imagen de sus datos, no un diseño del acomodo de las barras.

## Qué no se revisa

El anclaje de las barras principales en la cara frontal (hace falta una barra transversal o placa soldada) y dentro de la columna, la columna y el detallado sísmico: cada uno es una nota en la tabla, para que una línea que falta no se lea como que cumple.
