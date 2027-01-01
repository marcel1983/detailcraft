---
title: Colocar zapatas con varillas
summary: Coloque zapatas rectangulares con sus parrillas, pedestales y varillas de arranque, revíselas y saque sus planos de armado y la tabla de doblado.
keywords: zapata, zapata aislada, zapata combinada, zapata corrida, pedestal, dado, parrilla superior, traslape, largo comercial, estribo suplementario, plano de armado, tabla de zapatas, cimentación, varilla, refuerzo, varillas, parrilla, arranques, pasadores, tabla de doblado, lista de varillas, concreto, ganchos, recubrimiento
from: 38d30f7c
---

Este tema trata de zapatas rectangulares bajo una columna o varias. Vigas, columnas, losas y muros están en [Detallar concreto reforzado](topic:reinforced-concrete). Cada zapata recibe una parrilla inferior en ambos sentidos y, si lo desea, varillas de arranque que salen hacia arriba. Una zapata ya colocada también puede tener pedestales, parrilla superior, varillas traslapadas y arranques para más columnas. Las varillas son de tamaños US #3 a #11 o métricas BS 4449 H8 a H40.

## Colocar una zapata

1. Elija {{ui:Planta}} y seleccione el nivel del borde superior de la zapata.
2. Elija {{ui:Zapata}} en el grupo {{ui:Colocar}}, o pulse {{key:F}}.
3. Ajuste la zapata en el panel {{ui:Propiedades}} (vea abajo), o conserve los valores predeterminados.
4. Haga clic en una intersección de ejes, o en [cualquier otro punto](topic:work-planes). La zapata queda centrada en ella con su borde superior en el nivel. La barra de estado indica, por ejemplo, "Zapata 2000 x 2000 x 600 bajo A/1."

También puede usar el formulario {{ui:Agregar por ejes}} en la parte inferior del panel.

La zapata se dibuja transparente para que vea sus varillas, que se dibujan como tubos sólidos.

## Zapatas bajo muchas columnas

Elija {{ui:Desde un formulario}} en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico) y luego {{ui:Zapatas bajo columnas…}}. Sin nada seleccionado toma todas las columnas verticales con placa base; si quiere solo algunas, selecciónelas antes.

- Las columnas de un mismo perfil con placas de la misma medida forman un grupo, con su propia zapata y su dado (pedestal). Con su casilla puede dejar fuera un grupo. La planta las muestra con la letra de su grupo.
- Cada zapata va a lo largo del alma de la columna, con su centro bajo ella. La parte superior del dado queda en la cara inferior del grout, y la placa base se une a la zapata.
- Antes de hacerlas, la ventana avisa si unas zapatas se enciman, si una placa se sale del dado, o si las anclas quedan muy cerca de su lado o fuera de sus estribos.
- Las columnas que ya tienen zapata la conservan. Marque la casilla para darles también las medidas nuevas, por ejemplo si cambiaron los marcos. Una zapata que comparten varias columnas nunca se toca.
- **Las medidas son suyas o del ingeniero.** La ventana no elige una zapata para una carga. Vea [Revisar zapatas](topic:foundation-checks).

## Configuración de la zapata

| Campo | Predeterminado | Notas |
|---|---|---|
| Longitud L (mm) | 2000 | En x; de 300 a 50000 |
| Ancho B (mm) | 2000 | En y; de 300 a 50000 |
| Profundidad H (mm) | 600 | De 150 a 10000 |
| Concreto | 4000 psi | Texto, impreso en la exportación IFC. Las verificaciones leen ahí la resistencia: 4000 psi, 28 MPa, 28,5 MPa, 210 kg/cm2 o C30/37. Para los traslapes de las varillas escriba 4500 psi y no 4,500 psi, y 20.6 MPa y no 210 kg/cm2: las verificaciones leen los dos, los traslapes solo el primero, y la zapata lo avisa |

**Parrilla inferior**

| Campo | Predeterminado | Notas |
|---|---|---|
| Varillas largas | #5 | Varillas a lo largo de L, la capa inferior |
| Separación (mm) | 250 | La separación máxima permitida; las varillas se reparten de manera uniforme a esta separación o menor |
| Varillas cortas | #5 | Varillas a lo largo de B, colocadas sobre las varillas largas |
| Separación (mm) | 250 | Igual que arriba |
| Recubrimiento (mm) | 75 | Recubrimiento libre en todas las caras |
| Ganchos en los extremos | Activado | Dobla ambos extremos de cada varilla de la parrilla en un gancho estándar de 90° (forma U); desactivado da varillas rectas (forma S) |

**Varillas de arranque**

| Campo | Predeterminado | Notas |
|---|---|---|
| Varillas de arranque | Activado | Desactívelas para una zapata sin arranques |
| Varilla | #6 | |
| Varillas a lo largo de L / Varillas a lo largo de B | 2 / 2 | Una malla de varillas, centrada en la zapata |
| Separación a lo largo de L / Separación a lo largo de B | 250 / 250 | Entre centros de varillas |
| Proyección sobre el borde superior | 600 | Cuánto sobresalen las varillas sobre el borde superior de la zapata |
| Gancho en la base | Activado | Un gancho de 90° hacia afuera, apoyado en la parrilla (forma L) |

Debajo de los campos, DetailCraft muestra la pata del gancho de las varillas largas, por ejemplo "Pata de gancho para #5: 254 mm de exterior a exterior."

## Cambiar una zapata colocada

Seleccione la zapata (haga clic en su concreto, lejos de cualquier columna, o en una de sus varillas). Obtendrá los mismos campos más {{ui:Centro x}}, {{ui:Centro y}}, {{ui:z superior}} y {{ui:Rotación (°)}}. Debajo, una tabla enumera las varillas de esta zapata con sus marcas, cantidades y longitudes, y el volumen de concreto en metros cúbicos.

Cada cambio se verifica antes de conservarse. Un cambio que no se puede construir se rechaza y la barra de estado indica por qué, por ejemplo "El recubrimiento no deja espacio para varillas en esta zapata.", "La zapata es demasiado poco profunda para dos capas de varillas dentro del recubrimiento." o "Las varillas de arranque no caben dentro de la zapata con 75 mm de recubrimiento."

Los cambios que se pueden construir pero que requieren revisión aparecen debajo de la zapata y en la pestaña {{ui:Problemas}}:

- "Las varillas #11 a 59.6 mm dejan menos de 35.8 mm libres (ACI 318-19 25.2.1)." La separación libre entre varillas debe ser al menos el diámetro de la varilla y al menos 25.4 mm.
- "Los ganchos #5 necesitan 254 mm de profundidad; solo caben 150 mm dentro del recubrimiento." Las varillas cortas van sobre las largas, así que tienen un diámetro de varilla menos. Las patas del gancho se recortan para caber, por lo que ya no son ganchos estándar.
- "Esta zapata está en el mismo lugar que otra." Dos zapatas, de cualquier tamaño, tienen el mismo centro y comparten parte de su altura, por ejemplo tras dos clics en una intersección. La barra de estado lo dice al colocar o pegar la segunda. El concreto y las varillas se cuentan en las dos hasta que desplace una o la elimine. Las zapatas con centros distintos que se meten una en otra no aparecen aquí: las encuentran las [reglas de la revisión de interferencias](topic:clash-check#check-by-rules-with-other-trades).
- "Los ganchos de arranque invaden el recubrimiento.", o cuánto salen del lado de la zapata. Cada gancho se verifica contra el lado hacia el que apunta.
- "Las varillas de arranque están más cerca que la separación libre mínima."

## Pedestales, parrilla superior, traslapes y otras columnas

Están en el panel de una zapata ya colocada, cada cosa bajo su título.

**{{ui:Pedestales}}**: {{ui:Agregar un pedestal}} pone uno bajo la primera columna de la zapata que no tenga, un poco más ancho que su placa base. Fije su lugar en la zapata, sus lados, altura y recubrimiento, sus varillas y sus estribos.

- Las varillas van {{ui:de una pieza, de la parrilla a la parte superior}}, o como {{ui:arranques y varillas traslapadas}} del mismo número y tamaño. Un traslape de 0 se calcula: el mayor entre el de tensión y el de compresión, porque DetailCraft no conoce la carga.
- Los estribos empiezan 50 mm sobre la zapata. Los {{ui:Estribos arriba, para las anclas}} quedan a no más de 125 mm de la parte superior (ACI 318-19 10.7.6.1.5: al menos dos del #4 o tres del #3). Los {{ui:Estribos dentro de la zapata}} siguen hacia abajo hasta donde haya lugar: el más bajo queda arriba del punto donde las varillas se doblan para sus ganchos. En un pedestal hecho antes de este cambio, el estribo más bajo se queda donde se dibujó; si queda dentro de los dobleces, Problemas lo dice, y {{ui:Poner el estribo más bajo arriba de los dobleces}}, en las propiedades del pedestal, lo mueve.
- Los {{ui:Estribos suplementarios}} sujetan las varillas entre las esquinas donde lo pide ACI 318-19 25.7.2.3, con el gancho de 90° alternado de un extremo al otro. También puede poner uno en cada varilla, elegir las varillas en una sección pequeña pedir ganchos de 135° en los dos extremos, o poner otros estribos cerrados dentro; vea [Estribos suplementarios](topic:concrete-column-reinforcement#crossties). La línea bajo la opción dice qué varillas no están sujetas, y Problemas también, junto con lo que no cabe.
- La placa base [se apoya entonces en el pedestal](topic:base-plates#base-plates-and-footings), no en la zapata. Use {{ui:Colocar la zapata bajo esta columna}} en el panel de la placa base para llevar la parte superior del pedestal al mortero.

**{{ui:Varillas cortas más juntas bajo la columna}}**: para una zapata rectangular bajo una sola columna. Las varillas que cruzan el lado largo no se reparten por igual: la parte 2 / (β + 1) de ellas, con β el lado largo entre el corto, va en una franja del ancho del lado corto, centrada en el pedestal, en los arranques o, si no hay, en el centro de la zapata (ACI 318-19 13.3.3.3). DetailCraft reparte tantas varillas como dé su separación y redondea hacia arriba, con no más de 3 H o 450 mm entre varillas fuera de la franja. Avisa si las varillas de fuera son menos que el acero mínimo de esa parte, o si la columna no queda en el centro de la franja. Desactivado, las varillas van con separación uniforme y el plano dice lo que pide el código. Bajo varias columnas la separación sigue uniforme.

**{{ui:Parrilla superior}}**: una segunda parrilla bajo la cara superior, con el recubrimiento y los ganchos de la inferior. Sus silletas no están en la lista.

**{{ui:Traslapes según el largo comercial}}**: para zapatas largas. Las varillas de las parrillas más largas que el largo comercial se cortan y traslapan, con los traslapes de varillas vecinas alternados, en lugares distintos. Cada traslape queda dentro de la zapata y fuera de los ganchos. Si la zapata es muy corta para eso, todas las varillas se traslapan en un mismo lugar y DetailCraft lo dice. Si el largo comercial es muy corto para el traslape, las varillas quedan de una pieza y también lo dice. Un traslape de 0 se calcula: clase B de ACI 318-19 25.5.2.1, mayor en una parrilla superior con más de 300 mm de concreto debajo, o EN 1992-1-1 8.7.3 para varillas H. DetailCraft necesita la resistencia del concreto, escrita como 28 MPa, 4000 psi o C30/37. Sin ella no hace traslapes y lo dice.

**{{ui:Arranques de otras columnas}}**: para una zapata bajo varias columnas; cada grupo tiene su lugar, sus varillas y su longitud sobre la zapata. Las {{ui:Varillas de arranque}} de arriba siguen en el centro de la zapata; desactívelas si ahí no hay columna.

DetailCraft avisa si un pedestal tiene muy poco o demasiado acero, estribos muy delgados, muy separados o unos dentro de otros, varillas que ningún estribo sujeta, poco recubrimiento, traslapes cortos, varillas que no entran lo suficiente en la zapata, y si hay varillas más largas que el largo comercial: cualquiera con los traslapes desactivados, y con ellos activados las que no llevan traslape, como estribos y arranques. Con varillas H dice cuáles de estas cosas no se revisan. La resistencia de un pedestal nunca se revisa.

Un modelo con algo de esto se guarda para esta versión en adelante; {{ui:Guardar para 0.10}} lo dice y no guarda ninguna copia.

## El plano de armado

{{ui:Plano de armado}} en el panel muestra la hoja de esa zapata: planta, dos cortes, cada pedestal visto desde arriba, las varillas con marca, tamaño, forma, cantidad, separación y longitud de corte, recubrimiento, niveles, volumen de concreto, peso, y la placa base y las anclas ligadas a ella. Con parrilla superior, la planta muestra la inferior en su mitad de abajo y la superior en su mitad de arriba.

{{ui:Planos de armado}} en la pestaña {{ui:Concreto}} los tiene todos: una tabla de zapatas (marca, cantidad, lugares, tamaños, niveles, varillas, volumen y peso), una hoja por marca y las hojas de doblado. Las zapatas de una misma marca con otras anclas o placas tienen cada una su hoja. Guarde una hoja o todas, en PDF o DXF. Las hojas se hacen del modelo cada vez y son para revisión de un ingeniero.

## Marcas de varilla y tabla de doblado

Las varillas idénticas (mismo tamaño, forma y dimensiones al milímetro) comparten una marca de varilla en todas las zapatas. Las marcas se escriben `<número de varilla>F<n>`: 5F1, 5F2 para varillas #5, 6F1 para la primera varilla #6, y así sucesivamente. Las zapatas con el mismo tamaño, concreto, varillas y pedestales comparten una marca de zapata: F1, F2 …

1. Abra la pestaña {{ui:Tabla de doblado}} en la parte inferior. Cada fila es una marca de varilla: tamaño, forma, dimensiones A, B y C, cantidad, longitud de corte, longitud total, volumen de acero, masa por metro, peso de cada una, peso total y para qué se usa la varilla. Debajo de las varillas hay una línea de total por cada tamaño de varilla y el total general. Vea [Columnas de la tabla de doblado](topic:rebar-reference#bending-schedule-columns).
2. Elija {{ui:Descargar CSV}} en la pestaña, o {{ui:Doblado}} en el menú {{ui:Más}} del grupo {{ui:Salida}}, para `<name> bending schedule.csv`.

Las columnas que siguen, una tabla por elemento y el [plan de corte](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold) son iguales para todo el concreto del proyecto.

Las formas son códigos propios de DetailCraft, no de una norma: S recta, L un doblez, U dos dobleces, T un estribo cerrado, X un estribo suplementario. Las dimensiones son de exterior a exterior; la longitud de corte es la longitud exacta del eje a través de los dobleces. Vea [Referencia de varillas](topic:rebar-reference).

## Lo que DetailCraft no verifica

- El desarrollo de las parrillas, y si las varillas de arranque son lo bastante largas para una columna de acero o una que no está en el modelo.
- La resistencia de un pedestal y de la zapata; para la zapata vea [Revisar cimentaciones](topic:foundation-checks).
- Pedestales girados respecto a su zapata, redondos o de otro concreto; zapatas escalonadas o inclinadas; varillas en los lados de una zapata profunda. No se hacen.
- La parte del tamaño del agregado de la regla de separación libre (no conoce la mezcla).
- Una placa base que no esté [unida a su zapata](topic:base-plates#base-plates-and-footings).

Vea también [Lo que todavía no está construido](topic:not-built-yet).
