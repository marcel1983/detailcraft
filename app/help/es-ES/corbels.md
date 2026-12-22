---
title: Comprobaciones de ménsulas
summary: Compruebe una ménsula de hormigón en un pilar según ACI 318-19 16.5, con rozamiento por cortante, la armadura principal de tracción, cercos cerrados y el apoyo bajo la placa, y vea su sección dibujada a escala. Una primera comprobación para que la revise un ingeniero.
keywords: ménsula, ménsula corta, prefabricado, rozamiento por cortante, armadura principal de tracción, cercos cerrados, placa de apoyo, pilar, ACI 318-19, 16.5, 22.9, 22.8
from: c4e8ad49
---

:::warning
Son primeras comprobaciones para que las revise un ingeniero, no una aprobación de diseño. Las comprobaciones parten de las cargas mayoradas que usted escribe; no se comprueban el anclaje de las barras principales, el propio pilar ni el detallado sísmico.
:::

La pestaña {{ui:Ménsulas}} comprueba una ménsula de hormigón en un pilar. No coloca nada en el modelo 3D.

## Qué se introduce

Pulse {{ui:Añadir una ménsula}}. En {{ui:Geometría y cargas}} indique el ancho, el canto en la cara del pilar h, el canto en el borde exterior h1, el vuelo, el recubrimiento, la distancia av de la cara del pilar al centro de la placa de apoyo, la carga vertical mayorada Vu y la fuerza hacia fuera Nuc en kN, y la placa. En {{ui:Materiales y barras}} indique las resistencias del hormigón y de las barras, si el plano de cortante se hormigona con el pilar o va contra hormigón endurecido y rugoso, y las barras principales y los cercos cerrados que ha elegido. El canto d se toma de h, el recubrimiento y media barra principal, hasta las barras superiores.

Salvo que marque {{ui:La tracción queda impedida por el detalle de apoyo}}, Nuc se toma como mínimo 0.2 Vu, y la línea lo indica cuando ha aumentado su dato.

## Qué se comprueba

Todas las líneas usan el coeficiente de reducción de resistencia 0.75 (tabla 21.2.1); el apoyo usa 0.65.

- **Alcance (16.5.1):** av / d debe ser 1 o menos y Nuc no debe superar Vu. Si no, la ménsula queda fuera del método, una línea lo indica y no se calcula armadura.
- **Cortante máximo (16.5.2.4):** Vu frente al menor de 0.2 fc bw d, (3.3 + 0.08 fc) bw d y 11 bw d, por 0.75. El límite es el mismo para un plano hormigonado con el pilar y para uno contra hormigón endurecido con rugosidad de unos 6 mm (tabla 22.9.4.4). Con hormigón ligero es distinto (16.5.2.5) y no se calcula: una nota lo indica.
- **Armadura por rozamiento por cortante (22.9):** Avf = Vu / (0.75 fy μ), con μ = 1.4λ para un plano hormigonado con el pilar y 1.0λ contra hormigón endurecido. Un fy de más de 420 MPa cuenta como 420 aquí (20.2.2.4), y una línea lo dice.
- **Flexión en la cara (16.5.4):** Mu = Vu av + Nuc (h − d), y de ahí la armadura Af; **armadura para la fuerza hacia fuera** An = Nuc / (0.75 fy).
- **Armadura principal de tracción (16.5.5.1):** la mayor de Af + An, (2/3) Avf + An y la cuantía mínima 0.04 (fc / fy) bw d, frente a las barras que ha elegido.
- **Cercos cerrados (16.5.5.2):** Ah = 0.5 (Asc − An), donde Asc es la armadura necesaria (no la que ha elegido), repartida en los dos tercios superiores de d bajo las barras principales, frente a los cercos que ha elegido (dos ramas cada uno).
- **Canto exterior:** el canto en el borde exterior, menos el recubrimiento y media barra, al menos la mitad de d. El borde se toma en el frente de la ménsula, que queda del lado de la seguridad respecto al borde exterior del área de apoyo de la norma.
- **Apoyo (22.8):** Vu frente a 0.65 × 0.85 fc × el área de la placa. No hay aumento por una superficie de apoyo mayor. Aparece una nota cuando la placa pasa del tramo recto de las barras principales o es más ancha que la ménsula.

Una línea que no cumple figura en {{ui:Problemas}} y desaparece cuando corrige el dato. Cada edición es un paso de deshacer, y las ménsulas se guardan en el archivo del modelo.

## La sección

El dibujo muestra a escala lo que ha introducido: el borde del pilar, el contorno con su cara inferior inclinada de h a h1, la placa en av, las cargas, las barras principales con su número, dobladas hacia abajo en el frente, los cercos cerrados en los dos tercios superiores de d, y las cotas. Es una imagen de sus datos, no un diseño de la disposición de las barras.

## Qué no se comprueba

El anclaje de las barras principales en la cara frontal (hace falta una barra transversal o placa soldada) y dentro del pilar, el pilar y el detallado sísmico: cada uno es una nota en la tabla, para que una línea que falta no se lea como que cumple.
