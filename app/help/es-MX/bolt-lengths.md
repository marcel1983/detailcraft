---
title: Largo de los pernos
summary: Qué largo se da a los pernos de una conexión, según la tabla de su propia norma, y cómo llevar a ella las conexiones anteriores.
keywords: largo de perno, longitud, agarre, holgura, rondana, tuerca, rosca, vástago, corto, largo, pulgadas, fracción, A325, A490, F1852, F2280, A307, control de tensión, métrico, pedido
from: 02a83d2e
---

Una conexión, escalera o formulario nuevo da a cada perno el largo que pide su propia norma. Usted puede escribir otro; DetailCraft avisa cuando no sirve.

## Cómo se obtiene el largo

Largo = el acero que aprieta el perno + cada rondana que hay de verdad + lo que piden la tuerca y la rosca de ese diámetro, hasta el siguiente largo que se vende.

| Perno | De dónde salen los números | Largos |
| --- | --- | --- |
| A325, A490, F1852 y F2280 en pulgadas, de 1/2 a 1 1/2 | Manual del AISC, 16.ª edición, tabla 7-14, y ASME B18.2.6 | Cada 1/4 pulg |
| A325, A490 en medidas métricas, de M12 a M36 | Calculados con las medidas de ASME B18.2.6M: la rondana, la tuerca más alta y lo que el perno puede venir corto | Cada 5 mm hasta 100, cada 10 mm después |
| A307 en pulgadas | Calculados con las medidas de ASME B18.2.1 y B18.2.2, de la misma manera | Cada 1/4 pulg |
| Cualquier otro, por ejemplo 8.8 o 10.9 | No se ha leído una tabla para él | Agarre + holgura, hasta 5 mm |

Las rondanas de placa y las rondanas adicionales sobre una ranura también cuentan, bajo la cabeza y bajo la tuerca. Debajo de los pernos, {{ui:Propiedades}} dice cuál de estas reglas se usó.

Por ejemplo, un perno A325 de 3/4 a través de 1 pulg de acero: 1 + 5/32 de la rondana + 1 = 2 5/32, así que 2 1/4 pulg.

## Avisos

{{ui:Problemas}} lo dice, con el largo que serviría, también para un largo que usted escribió:

- **Corto.** No caben el acero, una rondana y la tuerca completa.
- **La rosca termina antes.** La tuerca podría topar con el vástago liso antes de apretar el acero. Se arregla con un perno más corto o una rondana más.
- **Un ancla** que sobresale de su placa menos que el alto de su tuerca.

Una revisión de resistencia según AISC 360-22 que supone la rosca fuera del plano de corte también mira el perno. Si el vástago liso puede terminar antes del último plano de corte, los pernos salen como «no revisado», con las dos distancias.

## Conexiones hechas antes

Conservan los largos, planos y archivos que tenían, por agarre y holgura, hasta que usted lo pida:

1. Elija {{ui:Largos de pernos según la norma…}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
2. Lea la lista: cada perno, su largo actual, el nuevo, cuántos son y dónde están.
3. Elija {{ui:Cambiar los largos}}. Un solo deshacer lo revierte todo.

Para una sola conexión, ponga {{ui:Largo de los pernos}} en {{ui:Según la norma del perno}} en {{ui:Propiedades}}. Los largos escritos a mano se quedan. Los pernos puestos uno por uno se cuentan, no se cambian: el modelo no dice qué aprietan.

## Conviene saber

- Las listas y los planos escriben el perno en pulgadas con su fracción: 57.2 (2 1/4") en milímetros, 2 1/4" en pies y pulgadas.
- Estos pernos se dibujan con las medidas reales de su cabeza, tuerca y rondana, en la vista, en STEP e IFC y en la [revisión de interferencias](topic:clash-check).
- Los pernos de más de 6 pulg pueden venir hasta 1/4 pulg cortos. En el peor caso la punta queda unas 0.05 pulg dentro de la tuerca. Además, el proveedor puede vender esos largos solo cada 1/2 pulg: pregúntele.
- Un modelo con estos pernos necesita una versión del programa que los conozca. {{ui:Guardar para 0.10}} escribe los largos como números fijos y dice cuántos no pudieron quedar iguales.
- La regla es una ayuda para pedir pernos. Un ingeniero y el proveedor tienen la última palabra.
