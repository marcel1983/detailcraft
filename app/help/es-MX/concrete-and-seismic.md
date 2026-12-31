---
title: Revisar miembros de concreto y generar cargas sísmicas
summary: Defina el refuerzo de vigas y columnas de concreto, revíselos según ACI 318-19, genere fuerzas laterales equivalentes según ASCE 7-22 en diafragmas rígidos y vea la deriva de entrepiso. Una ayuda para que un ingeniero lo revise.
keywords: concreto, concreto reforzado, ACI 318, ACI 318-19, varilla, viga, columna, cortante, amarres, sísmico, sismo, fuerza lateral equivalente, ELF, ASCE 7-22, deriva, deriva de entrepiso, pisos, diafragma rígido, peso de entrepiso, utilización, estructural, ingeniero, pretensado, presforzado, prefabricado, torón, transferencia, losa alveolar, doble te
from: 53419a71
---

Los bloques {{ui:Miembros de concreto}} y {{ui:Cargas sísmicas}} de la pestaña {{ui:Análisis}} revisan vigas y columnas de concreto reforzado, y generan las fuerzas laterales de un sismo sobre los pisos de un marco. Ambos siguen la ejecución de la pestaña {{ui:Análisis}} y se guardan con el modelo.

:::warning
Los resultados son **para la revisión de un ingeniero**: una ayuda hasta que alguien la haya revisado. Las revisiones de concreto usan fuerzas de primer orden, excepto que una columna en un marco que usted llama sin desplazamiento se diseña para su momento amplificado, sin amplificación por desplazamiento, sin diseño a torsión, sin detallado sísmico (capítulo 18 de ACI) y sin detallado de amarres. Las cargas sísmicas excluyen la amplificación torsional y los efectos P-delta; el factor de redundancia y el efecto sísmico vertical entran con las combinaciones. Las cargas de viento tienen su propio bloque: vea [Viento, sitio sísmico y combinaciones ASCE 7](topic:wind-seismic-combinations).
:::

## Dibuje los miembros

Dibuje los miembros de concreto como rectángulos: un perfil de {{ui:Placa}} como `PL400x400` para una columna y `PL300x600` para una viga da la sección. Las columnas y vigas se colocan como cualquier otro miembro.

## Defina las secciones

El bloque {{ui:Miembros de concreto}} lista cada sección que usan los miembros. Presione {{ui:Preparar como concreto…}} en las que son de concreto. DetailCraft lee el ancho **b** (a lo largo del eje y propio del miembro) y el peralte **h** (a lo largo de z) del perfil dibujado, y luego pide:

- el **recubrimiento** hasta el centro de las varillas, y las varillas **superiores**, **inferiores** y **laterales** (cuántas y de qué diámetro) para una viga, o una **jaula de columna** (varillas a lo largo de b y a lo largo de h, qué diámetro, amarres en espiral) para una columna;
- los **amarres**: ramas, diámetro y separación;
- lo que el miembro **actúa como**: una viga, una columna, o se decide según sus fuerzas (un miembro vertical, o uno que lleve más de 0.10 f′c Ag, es una columna).

Defina f′c, el límite de fluencia de las varillas fy y el de los amarres fyt (420 MPa como máximo cuenta para cortante), K, y si el marco es con desplazamiento o sin desplazamiento arriba de ellos. Una sección configurada como concreto se analiza como concreto: E = 4700 √f′c, 2400 kg/m³, y por defecto con **secciones agrietadas** (columnas 0.70 Ig, vigas 0.35 Ig; ACI 318-19 Tabla 6.6.3.1.1(a)). Elija {{ui:Secciones brutas}} para desactivarlo.

## Haga las combinaciones y revise

Asigne a cada caso de carga su tipo, luego {{ui:Generar combinaciones}}: ACI 318-19 toma las combinaciones de resistencia de ASCE 7 (§5.3.1). Presione {{ui:Revisar concreto}} y cada miembro recibe una utilización, coloreada en el modelo como las revisiones de acero: flexión y acero mínimo (22.2, 9.6.1.2), deformación controlada por tensión (9.3.3.1), cortante con los amarres (22.5, 9.6.3), separación de amarres, y carga axial con momento para columnas (22.4, con el método de Bresler para flexión biaxial). Una viga a tensión, o con una compresión grande, también se revisa con su carga axial y su momento juntos. Un miembro donde la sección dibujada difiere de la b × h que escribió aparece como *revisado parcialmente*, igual que una columna esbelta o una torsión por encima del umbral: esos no se diseñan.

Los miembros que superan su capacidad se listan en {{ui:Problemas}}; acepte uno con una razón, o corrija la sección.

## Pisos y cargas sísmicas

Un piso es un nivel donde el marco está unido por una losa rígida (un **diafragma rígido**). En el bloque {{ui:Cargas sísmicas}} presione {{ui:Buscar pisos}}: propone los niveles donde vigas horizontales cierran un tablero, cada uno con una casilla que empieza sin marcar. Marque solo los que tienen una losa de concreto o un diafragma de verdad: todos los puntos de un piso rígido se mueven juntos, y un piso que no existe hace que diagonales y columnas parezcan mejores de lo que son. Los largueros que dan la vuelta a todas las fachadas también cierran una crujía, y no son un piso. No se propone un techo inclinado ni marcos que nada une; si una losa sí los sujeta, elija {{ui:Agregar un piso}} y escriba su altura. Los pisos que ya tiene se quedan. Quitar un piso con fuerzas de viento o sismo pregunta primero; hasta que esas fuerzas se hagan de nuevo, las revisiones no se ejecutan. Luego asigne a cada piso su **peso sísmico**, escrito o leído: {{ui:Tomar pesos de los casos}} suma las cargas verticales de los casos a los que dé un factor (el caso muerto es 1; agregue 0.25 en un caso vivo de almacenamiento o nieve en un techo plano, como pide ASCE 7-22 12.7.2). La carga vertical de cada nodo va al piso en o sobre él, así que una columna entre dos pisos da la mitad de su peso a cada uno.

Complete los valores de diseño: SDS, SD1, S1, R, Ie, Cd, TL, el sistema estructural (para el periodo) y la categoría de riesgo. {{ui:Hacer casos sísmicos}} calcula luego el periodo a partir de la altura del edificio (12.8.2.1), el cortante basal V = Cs W (12.8.1), lo reparte hacia arriba entre los pisos (12.8.3) y escribe cuatro casos de carga, en X y en Y, con la torsión accidental de 5 % en cada dirección (12.8.4.2). Las fuerzas por nivel y la revisión de deriva de entrepiso (12.8.6, Tabla 12.12-1, la deriva Cd δxe / Ie contra 0.020 hsx) aparecen después de una ejecución; una deriva por encima de su límite también es un problema. Presione {{ui:Generar combinaciones}} de nuevo para incluir los casos sísmicos en las combinaciones.

**El periodo del análisis.** El periodo aproximado Ta sale de la altura del edificio. Cuando haya ejecutado el análisis con los casos sísmicos, {{ui:Tomar el periodo del análisis}} lee cuánto se movió cada piso bajo las fuerzas y calcula el periodo por el método de Rayleigh, T = 2π √(Σ w δ² / (g Σ f δ)), una vez para X y otra para Y; los casos sísmicos se generan de nuevo con él. El periodo usado nunca es mayor que Cu·Ta (ASCE 7-22 12.8.2), así que un modelo flexible no puede bajar el cortante basal por debajo de ese valor. Tome el periodo de nuevo después de la segunda ejecución: se estabiliza en uno o dos pasos. Desmarque {{ui:Periodo del análisis}} para volver a Ta.

**Columnas esbeltas (ACI 318-19 6.6.4.5).** Para un marco que usted llama sin desplazamiento, una columna cuyo k·ℓu/r sea mayor que 34 + 12·M1/M2 (como máximo 40), con M1/M2 negativo en curvatura simple y positivo en curvatura doble, se diseña para el momento amplificado Mc = δns · M2: δns = Cm / (1 − Pu / 0.75 Pc), Pc = π² (EI)eff / (k ℓu)² con (EI)eff = 0.4 Ec Ig / (1 + βdns), y el momento mínimo de Pu (15 + 0.03 h). βdns (0.6 al inicio) es la parte de la carga axial mayorada que es sostenida: escríbala usted. Una columna cuyo Pu alcance 0.75 Pc falla con su propia revisión, y también una cuyo momento crezca más de 1.4 veces (6.2.5.3): necesita una sección mayor. El informe enumera los números de cada columna esbelta. En un marco con **desplazamiento**, una columna esbelta sigue *revisada parcialmente*: su amplificación necesita un análisis de segundo orden, que no está construido.

**Losas.** Cuando el modelo tiene placas, un bloque {{ui:Armadura de losa}} toma los momentos de placa de cada combinación de resistencia y, con la regla de Wood–Armer (flexión y torsión juntas), calcula el acero que necesita cada capa por metro: inferior y superior, en x y en y. Usted da el espesor, el recubrimiento y las varillas; las varillas en y quedan por dentro de las varillas en x de la misma cara. La tabla muestra lo necesario contra lo dado, y el cortante unidireccional contra φVc, y una capa que quede corta es un problema con su cláusula. Cuando las varillas son demasiadas para que la losa quede controlada por tensión (ACI 318-19 7.3.3.1), más varillas aportan poco: esa capa se juzga por su resistencia φMn, sin contar las varillas de la otra cara, y es un problema aunque φMn baste. También lo es una capa cuyo momento no lo resiste ningún acero con ese espesor: su acero necesario se muestra como un guion. La deflexión, el punzonamiento en columnas y las varillas de refuerzo de borde en aberturas no están cubiertos, y un momento sobre un apoyo converge lentamente con placas de cuatro nodos.

Cada piso que enumere se vuelve un diafragma rígido en el análisis: sus vigas no llevan fuerza axial por el movimiento del piso. La exportación de CraftScript no se hace para un modelo con pisos.

## El informe

{{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} agregan las tablas de concreto (supuestos, utilización por miembro, cada cláusula), los parámetros sísmicos y el cortante basal, las fuerzas en los pisos y la tabla de deriva.

## Una viga pretensada

El bloque {{ui:Viga pretensada (ACI 318-19)}} está en la pestaña {{ui:Análisis}}, con los bloques de concreto. Revisa una viga pretensada (prefabricada), simplemente apoyada y con carga uniforme, a partir de los datos que usted escribe: no lee el marco dibujado, así que no hace falta dibujar ningún miembro. Sirve para miembros como vigas prefabricadas, y para secciones rectangulares o con patines, como una losa alveolar o una doble te, si escribe sus propiedades.

Está en la versión de laboratorio (0.16). Es una ayuda: los resultados son **para la revisión de un ingeniero**. Los números de cláusula y los límites son de la edición en SI y no se han comparado con un ejemplar impreso ni con un ejemplo resuelto publicado.

### Qué se escribe

- **Sección**: un {{ui:Rectángulo}} (ancho b, peralte h) o {{ui:Propiedades escritas}}: área A, momento de inercia I, centroide sobre la cara inferior yb, peralte h, ancho b de la cara en compresión, ancho del alma bw y espesor del patín hf (0 cuando no hay patín).
- **Torón**: el área de todos los torones juntos, fpu, el tipo de acero, el esfuerzo al tensar fpi, la excentricidad bajo el centroide al centro del claro y en los extremos, y el diámetro. Mientras no los escriba, fpi se mantiene en 0.75 fpu y la excentricidad en los extremos igual a la del centro del claro.
- **Pérdidas**: el porcentaje del esfuerzo al tensar que se pierde en la transferencia y en total. Las pérdidas se escriben, no se calculan. El total nunca es menor que la pérdida en la transferencia ni mayor que 50 %.
- **Concreto**: f'ci en la transferencia, f'c, λ y el peso volumétrico.
- **Claro y cargas**: el claro, el peso propio (déjelo vacío para calcularlo a partir del área), la carga muerta sobrepuesta y la carga viva, cada una por metro de longitud.

Un dato fuera de su intervalo se ajusta al límite más cercano. Las longitudes se escriben y se muestran en la unidad de pantalla; el diámetro del torón se muestra en mm cuando una unidad métrica de pantalla lo redondearía. Las áreas van en mm², el momento de inercia en mm⁴, los esfuerzos en MPa, las cargas en kN/m y los momentos en kN·m. Los datos se guardan con el modelo y cada cambio es un paso de deshacer. Presione {{ui:Revisar la viga}}; después de un cambio, presiónelo de nuevo.

### Qué significa cada línea

La tensión es positiva. Una línea dice {{ui:Cumple}}, {{ui:No cumple}}, {{ui:Revisar}} (algo que usted debe resolver y que no se diseña aquí) o {{ui:No revisado}}.

- **Esfuerzo en el torón al tensar**: contra el menor de 0.94 fpy y 0.80 fpu (Tabla 20.3.2.5.1).
- **Transferencia** (24.5.3): los esfuerzos arriba y abajo al centro del claro (con el peso propio) y en los extremos. Una compresión sobre su límite no cumple. Una tensión sobre su límite dice Revisar: ahí hace falta refuerzo adherido, y no se diseña aquí.
- **Servicio** (24.5.2.1, 24.5.4): los esfuerzos al centro del claro con la carga sostenida (peso propio y carga muerta sobrepuesta) y con la carga total, y la clase: U (sin agrietamiento), T (en transición) o C (agrietada). En la clase C, las líneas de esfuerzo dicen Revisar.
- **Resistencia a flexión**: φMn contra Mu, el mayor de 1.4 D y 1.2 D + 1.6 L. El esfuerzo del torón en resistencia es el aproximado de 20.3.2.3.1, sin contar otro refuerzo. Cuando el esfuerzo que queda después de las pérdidas es menor que 0.5 fpu, la línea no se revisa. En una sección con patín cuya zona de compresión es más profunda que el patín, la línea dice Revisar.
- **Resistencia mínima** (9.6.2.1): φMn contra 1.2 Mcr. No se aplica ninguna excepción.
- **Longitud de transferencia** y **longitud de desarrollo** (25.4.8.1), para torón: Revisar cuando la longitud de desarrollo es mayor que la mitad del claro.

Las líneas que no cumplen y las que dicen Revisar aparecen en el panel Problemas, y la tabla forma parte del informe del análisis (PDF y CSV), que puede guardar después de ejecutar el análisis.

### Qué no se revisa

Cortante, torsión, deflexión y contraflecha, y la zona de anclaje en los extremos. Tampoco están incluidos: el cálculo de las pérdidas, trazos de torón desviado o desadherido más allá de las dos excentricidades, otro refuerzo, vigas continuas, cargas puntuales ni los esfuerzos en servicio en los extremos.

Para una ménsula en una columna, vea [Revisiones de ménsulas](topic:corbels).
Para el extremo rebajado de una viga prefabricada, vea [Verificación de extremos rebajados](topic:dapped-ends).
