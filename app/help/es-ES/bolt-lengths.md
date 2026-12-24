---
title: Longitud de los tornillos
summary: Qué longitud se da a los tornillos de una unión, según la tabla de su propia norma, y cómo llevar a ella las uniones anteriores.
keywords: longitud de tornillo, largo, agarre, holgura, arandela, tuerca, rosca, vástago, corto, largo, pulgadas, fracción, A325, A490, F1852, F2280, A307, control de tensión, métrico, pedido
from: 02a83d2e
---

Una unión, escalera o formulario nuevo da a cada tornillo la longitud que pide su propia norma. Usted puede escribir otra; DetailCraft avisa cuando no sirve.

## Cómo se obtiene la longitud

Longitud = el acero que aprieta el tornillo + cada arandela que hay de verdad + lo que piden la tuerca y la rosca de ese diámetro, hasta la siguiente longitud que se vende.

| Tornillo | De dónde salen los números | Longitudes |
| --- | --- | --- |
| A325, A490, F1852 y F2280 en pulgadas, de 1/2 a 1 1/2 | Manual del AISC, 16.ª edición, tabla 7-14, y ASME B18.2.6 | Cada 1/4 pulg |
| A325, A490 en medidas métricas, de M12 a M36 | Calculados con las medidas de ASME B18.2.6M: la arandela, la tuerca más alta y lo que el tornillo puede venir corto | Cada 5 mm hasta 100, cada 10 mm después |
| A307 en pulgadas | Calculados con las medidas de ASME B18.2.1 y B18.2.2, de la misma manera | Cada 1/4 pulg |
| Cualquier otro, por ejemplo 8.8 o 10.9 | No se ha leído una tabla para él | Agarre + holgura, hasta 5 mm |

Las arandelas de chapa y las arandelas adicionales sobre una ranura también cuentan, bajo la cabeza y bajo la tuerca. Debajo de los tornillos, {{ui:Propiedades}} dice cuál de estas reglas se usó.

Por ejemplo, un tornillo A325 de 3/4 a través de 1 pulg de acero: 1 + 5/32 de la arandela + 1 = 2 5/32, así que 2 1/4 pulg.

## Avisos

{{ui:Problemas}} lo dice, con la longitud que serviría, también para una longitud que usted escribió:

- **Corto.** No caben el acero, una arandela y la tuerca completa.
- **La rosca termina antes.** La tuerca podría topar con el vástago liso antes de apretar el acero. Se arregla con un tornillo más corto o una arandela más.
- **Un perno de anclaje** que sobresale de su placa menos que el alto de su tuerca.

Una comprobación de resistencia según AISC 360-22 que supone la rosca fuera del plano de corte también mira el tornillo. Si el vástago liso puede terminar antes del último plano de corte, los tornillos salen como «sin comprobar», con las dos distancias.

## Uniones hechas antes

Conservan las longitudes, los planos y archivos que tenían, por agarre y holgura, hasta que usted lo pida:

1. Elija {{ui:Longitudes de tornillos según la norma…}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
2. Lea la lista: cada tornillo, su longitud actual, la nueva, cuántos son y dónde están.
3. Elija {{ui:Cambiar las longitudes}}. Un solo deshacer lo revierte todo.

Para una sola unión, ponga {{ui:Longitud de los tornillos}} en {{ui:Según la norma del tornillo}} en {{ui:Propiedades}}. Las longitudes escritas a mano se quedan. Los tornillos puestos uno por uno se cuentan, no se cambian: el modelo no dice qué aprietan.

## Conviene saber

- Las listas y los planos escriben el tornillo en pulgadas con su fracción: 57.2 (2 1/4") en milímetros, 2 1/4" en pies y pulgadas.
- Estos tornillos se dibujan con las medidas reales de su cabeza, tuerca y arandela, en la vista, en STEP e IFC y en la [comprobación de interferencias](topic:clash-check).
- Los tornillos de más de 6 pulg pueden venir hasta 1/4 pulg cortos. En el peor caso la punta queda unas 0.05 pulg dentro de la tuerca. Además, el proveedor puede vender esas longitudes solo cada 1/2 pulg: pregúntele.
- Un modelo con estos tornillos necesita una versión del programa que los conozca. {{ui:Guardar para 0.10}} escribe las longitudes como números fijos y dice cuántos no pudieron quedar iguales.
- La regla es una ayuda para pedir tornillos. Un ingeniero y el proveedor tienen la última palabra.
