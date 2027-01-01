---
title: Colocar zapatas con armadura
summary: Colocar zapatas rectangulares con sus parrillas, pedestales y barras de arranque, comprobarlas y sacar sus planos de armado y la tabla de doblado.
keywords: zapata, zapata aislada, zapata combinada, zapata corrida, pedestal, enano, parrilla superior, solape, longitud comercial, horquilla, plano de armado, cuadro de zapatas, cimentación, armadura, barras, losa de cimentación, arranques, espigas, tabla de doblado, lista de barras, hormigón, ganchos, recubrimiento
from: 38d30f7c
---

Este tema trata de zapatas rectangulares bajo un pilar o varios. Las vigas, los pilares, los forjados y los muros se tratan en [Detallar hormigón armado](topic:reinforced-concrete). Cada zapata lleva una parrilla inferior en ambos sentidos y, si lo desea, barras de arranque que salen hacia arriba desde ella. Una zapata ya colocada también puede tener pedestales, parrilla superior, barras solapadas y arranques para más pilares. Las barras son de tamaños US #3 a #11 o métricas BS 4449 H8 a H40.

## Colocar una zapata

1. Elija {{ui:Planta}} y seleccione el nivel de la cara superior de la zapata.
2. Elija {{ui:Zapata}} en el grupo {{ui:Colocar}}, o pulse {{key:F}}.
3. Defina la zapata en el panel {{ui:Propiedades}} (véase abajo), o deje los valores por defecto.
4. Haga clic en una intersección de rejilla, o en [cualquier otro punto](topic:work-planes). La zapata se centra en ella con su cara superior a la altura del nivel. La barra de estado indica, por ejemplo, "Zapata 2000 x 2000 x 600 bajo A/1."

También puede usar el formulario {{ui:Añadir por rejilla}} de la parte inferior del panel.

La zapata se dibuja transparente para que se vean sus barras, que se dibujan como tubos sólidos.

## Zapatas bajo muchos pilares

Elija {{ui:Desde un formulario}} en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico) y luego {{ui:Zapatas bajo pilares…}}. Sin nada seleccionado toma todos los pilares verticales con placa base; si quiere solo algunos, selecciónelos antes.

- Los pilares de un mismo perfil con placas de la misma medida forman un grupo, con su propia zapata y su pedestal. Con su casilla puede dejar fuera un grupo. La planta los muestra con la letra de su grupo.
- Cada zapata va a lo largo del alma del pilar, con su centro bajo él. La parte superior del pedestal queda en la cara inferior del mortero, y la placa base se une a la zapata.
- Antes de crearlas, la ventana avisa si unas zapatas se solapan, si una placa se sale del pedestal, o si los pernos de anclaje quedan muy cerca de su lado o fuera de sus estribos.
- Los pilares que ya tienen zapata la conservan. Marque la casilla para darles también las medidas nuevas, por ejemplo si cambiaron los pórticos. Una zapata que comparten varios pilares nunca se toca.
- **Las medidas son suyas o del ingeniero.** La ventana no elige una zapata para una carga. Vea [Comprobar zapatas](topic:foundation-checks).

## Ajustes de la zapata

| Campo | Por defecto | Notas |
|---|---|---|
| Longitud L (mm) | 2000 | En x; de 300 a 50000 |
| Anchura B (mm) | 2000 | En y; de 300 a 50000 |
| Canto H (mm) | 600 | De 150 a 10000 |
| Hormigón | 4000 psi | Texto, impreso en la exportación IFC. Las comprobaciones leen ahí la resistencia: 4000 psi, 28 MPa, 28,5 MPa, 210 kg/cm2 o C30/37. Para los solapes de las barras escriba 4500 psi y no 4,500 psi, y 20.6 MPa y no 210 kg/cm2: las comprobaciones leen los dos, los solapes solo el primero, y la zapata lo avisa |

**Parrilla inferior**

| Campo | Por defecto | Notas |
|---|---|---|
| Barras largas | #5 | Barras paralelas a L, la capa inferior |
| Separación (mm) | 250 | La mayor separación permitida; las barras se reparten uniformemente a esta separación o menos |
| Barras cortas | #5 | Barras paralelas a B, colocadas sobre las barras largas |
| Separación (mm) | 250 | Igual que arriba |
| Recubrimiento (mm) | 75 | Recubrimiento libre en todas las caras |
| Ganchos extremos | Activado | Dobla ambos extremos de cada barra de la parrilla en un gancho estándar de 90° (forma U); desactivado da barras rectas (forma S) |

**Barras de arranque**

| Campo | Por defecto | Notas |
|---|---|---|
| Barras de arranque | Activado | Desactívelas para una zapata sin arranques |
| Barra | #6 | |
| Barras en L / Barras en B | 2 / 2 | Una cuadrícula de barras, centrada en la zapata |
| Separación en L / Separación en B | 250 / 250 | Entre centros de barras |
| Saliente sobre la cara superior | 600 | Cuánto sobresalen las barras por encima de la cara superior de la zapata |
| Gancho inferior | Activado | Un gancho de 90° hacia fuera, apoyado en la parrilla (forma L) |

Bajo los campos, DetailCraft muestra la longitud de la pata del gancho de las barras largas, por ejemplo "Longitud de la pata del gancho para #5: 254 mm de exterior a exterior."

## Cambiar una zapata colocada

Seleccione la zapata (haga clic en su hormigón lejos de cualquier pilar, o en una de sus barras). Obtiene los mismos campos más {{ui:Centro x}}, {{ui:Centro y}}, {{ui:Cota superior z}} y {{ui:Giro (°)}}. Debajo, una tabla enumera las barras de esta zapata con sus marcas, cantidades y longitudes, y el volumen de hormigón en metros cúbicos.

Cada cambio se comprueba antes de guardarse. Un cambio que no se puede construir se rechaza y la barra de estado indica el motivo, por ejemplo "El recubrimiento no deja sitio para las barras en esta zapata.", "La zapata es demasiado poco canto para dos capas de barras dentro del recubrimiento." o "Las barras de arranque no caben dentro de la zapata con un recubrimiento de 75 mm."

Los cambios que se pueden construir pero requieren revisión aparecen bajo la zapata y en la pestaña {{ui:Problemas}}:

- "Barras #11 a 59.6 mm dejan menos de 35.8 mm libres (ACI 318-19 25.2.1)." La separación libre entre barras debe ser al menos el diámetro de la barra y al menos 25.4 mm.
- "Los ganchos #5 necesitan 254 mm de canto; solo caben 150 mm dentro del recubrimiento." Las barras cortas van sobre las largas, así que tienen un diámetro de barra menos. Las patas de los ganchos se acortan para caber, por lo que ya no son ganchos estándar.
- "Esta zapata está en el mismo lugar que otra." Dos zapatas, de cualquier tamaño, tienen el mismo centro y comparten parte de su canto, por ejemplo tras dos clics en una intersección. La barra de estado lo dice al colocar o pegar la segunda. El hormigón y las barras se cuentan en las dos hasta que mueva una o la borre. Las zapatas con centros distintos que se meten una en otra no aparecen aquí: las encuentran las [reglas de la comprobación de interferencias](topic:clash-check#check-by-rules-with-other-trades).
- "Los ganchos de arranque llegan al recubrimiento.", o cuánto salen del lado de la zapata. Cada gancho se comprueba contra el lado hacia el que apunta.
- "Las barras de arranque están más juntas que la separación libre mínima."

## Pedestales, parrilla superior, solapes y otros pilares

Están en el panel de una zapata ya colocada, cada cosa bajo su título.

**{{ui:Pedestales}}**: {{ui:Añadir un pedestal}} pone uno bajo el primer pilar de la zapata que no tenga, algo más ancho que su placa de base. Fije su lugar en la zapata, sus lados, altura y recubrimiento, sus barras y sus cercos.

- Las barras van {{ui:de una pieza, de la parrilla a la parte superior}}, o como {{ui:arranques y barras solapadas}} del mismo número y tamaño. Un solape de 0 se calcula: el mayor entre el de tracción y el de compresión, porque DetailCraft no conoce la carga.
- Los cercos empiezan 50 mm sobre la zapata. Los {{ui:Cercos arriba, para las barras de anclaje}} quedan a no más de 125 mm de la parte superior (ACI 318-19 10.7.6.1.5: al menos dos del #4 o tres del #3). Los {{ui:Cercos dentro de la zapata}} siguen hacia abajo hasta donde haya sitio: el más bajo queda por encima del punto donde las barras se doblan para sus ganchos. En un pedestal hecho antes de este cambio, el cerco más bajo se queda donde se dibujó; si queda dentro de los dobleces, Problemas lo dice, y {{ui:Poner el cerco más bajo por encima de los dobleces}}, en las propiedades del pedestal, lo mueve.
- Las {{ui:Horquillas}} sujetan las barras entre las esquinas donde lo pide ACI 318-19 25.7.2.3, con el gancho de 90° alternado de un extremo al otro. También puede poner una en cada barra, elegir las barras en una sección pequeña pedir ganchos de 135° en los dos extremos, o poner otros cercos cerrados dentro; véase [Cercos suplementarios](topic:concrete-column-reinforcement#crossties). La línea bajo la opción dice qué barras no están sujetas, y Problemas también, junto con lo que no cabe.
- La placa de base [se apoya entonces en el pedestal](topic:base-plates#base-plates-and-footings), no en la zapata. Use {{ui:Colocar la zapata bajo este pilar}} en el panel de la placa de base para llevar la parte superior del pedestal al mortero.

**{{ui:Barras cortas más juntas bajo el pilar}}**: para una zapata rectangular bajo un solo pilar. Las barras que cruzan el lado largo no se reparten por igual: la parte 2 / (β + 1) de ellas, con β el lado largo entre el corto, va en una franja del ancho del lado corto, centrada en el pedestal, en los arranques o, si no hay, en el centro de la zapata (ACI 318-19 13.3.3.3). DetailCraft reparte tantas barras como dé su separación y redondea hacia arriba, con no más de 3 H o 450 mm entre barras fuera de la franja. Avisa si las barras de fuera son menos que el acero mínimo de esa parte, o si el pilar no queda en el centro de la franja. Desactivado, las barras van con separación uniforme y el plano dice lo que pide la norma. Bajo varios pilares la separación sigue uniforme.

**{{ui:Parrilla superior}}**: una segunda parrilla bajo la cara superior, con el recubrimiento y los ganchos de la inferior. Sus separadores no están en la lista.

**{{ui:Solapes según la longitud comercial}}**: para zapatas largas. Las barras de las parrillas más largas que la longitud comercial se cortan y solapan, con los solapes de barras vecinas alternados, en lugares distintos. Cada solape queda dentro de la zapata y fuera de los ganchos. Si la zapata es demasiado corta para eso, todas las barras se solapan en un mismo lugar y DetailCraft lo indica. Si la longitud comercial es demasiado corta para el solape, las barras quedan de una pieza y también lo indica. Un solape de 0 se calcula: clase B de ACI 318-19 25.5.2.1, mayor en una parrilla superior con más de 300 mm de hormigón debajo, o EN 1992-1-1 8.7.3 para barras H. DetailCraft necesita la resistencia del hormigón, escrita como 28 MPa, 4000 psi o C30/37. Sin ella no hace solapes y lo indica.

**{{ui:Arranques de otros pilares}}**: para una zapata bajo varios pilares; cada grupo tiene su lugar, sus barras y su longitud sobre la zapata. Las {{ui:Barras de arranque}} de arriba siguen en el centro de la zapata; desactívelas si ahí no hay pilar.

DetailCraft avisa si un pedestal tiene muy poca o demasiada armadura, cercos muy delgados, muy separados o unos dentro de otros, barras que ningún cerco sujeta, poco recubrimiento, solapes cortos, barras que no entran lo suficiente en la zapata, y si hay barras más largas que la longitud comercial: cualquiera con los solapes desactivados, y con ellos activados las que no llevan solape, como cercos y arranques. Con barras H indica cuáles de estas cosas no se comprueban. La resistencia de un pedestal nunca se comprueba.

Un modelo con algo de esto se guarda para esta versión en adelante; {{ui:Guardar para 0.10}} lo indica y no guarda ninguna copia.

## El plano de armado

{{ui:Plano de armado}} en el panel muestra la hoja de esa zapata: planta, dos secciones, cada pedestal visto desde arriba, las barras con marca, tamaño, forma, cantidad, separación y longitud de corte, recubrimiento, niveles, volumen de hormigón, peso, y la placa de base y las barras de anclaje unidas a ella. Con parrilla superior, la planta muestra la inferior en su mitad de abajo y la superior en su mitad de arriba.

{{ui:Planos de armado}} en la pestaña {{ui:Hormigón}} los tiene todos: una tabla de zapatas (marca, cantidad, lugares, tamaños, niveles, barras, volumen y peso), una hoja por marca y las hojas de despiece. Las zapatas de una misma marca con otros anclajes o placas tienen cada una su hoja. Guarde una hoja o todas, en PDF o DXF. Las hojas se hacen del modelo cada vez y son para revisión por un ingeniero.

## Marcas de barras y tabla de doblado

Las barras idénticas (mismo tamaño, forma y dimensiones al milímetro) comparten una marca de barra en todas las zapatas. Las marcas se escriben `<número de barra>F<n>`: 5F1, 5F2 para barras #5, 6F1 para la primera barra #6, y así sucesivamente. Las zapatas con el mismo tamaño, hormigón, parrilla y arranques comparten una marca de zapata: F1, F2 …

1. Abra la pestaña {{ui:Tabla de doblado}} en la parte inferior. Cada fila es una marca de barra: tamaño, forma, dimensiones A, B y C, cantidad, longitud de corte, longitud total, volumen de acero, masa por metro, peso de cada una, peso total y uso de la barra. Debajo de las barras hay una línea de total por cada tamaño de barra y el total general. Consulte [Columnas de la tabla de doblado](topic:rebar-reference#bending-schedule-columns).
2. Elija {{ui:Descargar CSV}} en la pestaña, o {{ui:Doblado}} en el menú {{ui:Más}} del grupo {{ui:Salida}}, para `<name> bending schedule.csv`.

Las columnas que siguen, una tabla por elemento y el [plan de corte](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold) son iguales para todo el hormigón del proyecto.

Las formas son códigos propios de DetailCraft, no de una norma: S recta, L un doblez, U dos dobleces, T un cerco cerrado, X una horquilla. Las dimensiones son de exterior a exterior; la longitud de corte es la longitud exacta por la línea media a través de los dobleces. Véase [Referencia de armaduras](topic:rebar-reference).

## Lo que DetailCraft no comprueba

- El anclaje de las parrillas, y si las barras de arranque son lo bastante largas para un pilar de acero o uno que no está en el modelo.
- La resistencia de un pedestal y de la zapata; para la zapata véase [Comprobar cimentaciones](topic:foundation-checks).
- Pedestales girados respecto a su zapata, redondos o de otro hormigón; zapatas escalonadas o inclinadas; barras en los lados de una zapata profunda. No se hacen.
- La parte del tamaño del árido de la regla de separación libre (no conoce la dosificación).
- Una placa de base que no esté [unida a su zapata](topic:base-plates#base-plates-and-footings).

Véase también [Lo que aún no está incluido](topic:not-built-yet).
