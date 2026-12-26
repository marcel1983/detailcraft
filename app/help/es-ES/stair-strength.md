---
title: Comprobar la resistencia de una escalera
summary: Calcule las cargas, fuerzas y resistencia de una escalera de acero con sus descansillos según AISC 360-22 y la Guía de Diseño 34 del AISC, vea qué no alcanza, use tamaños mayores y entregue un informe al ingeniero. Es una ayuda hasta que un ingeniero la revise.
keywords: resistencia de escalera, comprobación de escalera, cálculo de escalera, zanca, flecha del peldaño, viga de descansillo, carga en barandilla, pasamanos, vibración, sobrecarga, LRFD, ASD, AISC 360, Guía de Diseño 34, ASCE 7, viento, sismo, informe, ingeniero
from: 795e7cc4
---

Una [escalera con giros, descansillos y niveles](topic:steel-stair#stairs-with-turns-landings-and-storeys) se puede comprobar con las cargas que usted da. DetailCraft forma un pórtico con sus zancas, descansillos, postes, tensores, ménsulas y riostras, con los apoyos propios de la escalera, y comprueba cada pieza y unión.

:::warning
Es una **ayuda hasta que un ingeniero la revise**. El ingeniero estructural responsable tiene que revisar las cargas, las suposiciones y los resultados. Lo que no se calcula dice **sin comprobar**, con el motivo, y una escalera con una línea así nunca aparece como aprobada. Cuando una pieza que soporta carga no tiene comprobación de lo que soporta, como una zanca de un acero que el programa no conoce o un peldaño de rejilla, el resultado empieza con **Sin comprobar** y nombra esas piezas; la razón que va al lado es la de lo demás.
:::

## Comprobar una escalera

1. Seleccione la escalera y pulse {{ui:Comprobar resistencia…}}, o púlselo en la ventana de la escalera mientras la cambia.
2. Elija el método (LRFD o ASD) y el uso de la escalera. El uso pone las cargas usuales, y usted puede cambiar cualquiera. Una escalera con reglas OSHA empieza con cargas de lugar de trabajo, y la ventana avisa cuando el uso y las reglas no van juntos.
3. Si la escalera está a la intemperie, abra {{ui:Viento (escalera a la intemperie)}} y escriba la velocidad del viento del lugar. Para sismo, abra {{ui:Sismo}} y escriba los datos del edificio. Los tiene el ingeniero estructural.
4. Lea la respuesta de arriba y luego el croquis con la relación más alta de cada pieza. Una relación mayor que 1 no alcanza.
5. Abra un grupo, por ejemplo los peldaños, para ver cada estado límite con su ecuación, lo que se necesita y lo que hay.

Mirar no cambia nada. Sus cargas se guardan en la escalera cuando cambia una o usa tamaños nuevos. Una escalera hecha antes con el generador recto se tiene que abrir primero en la forma con giros y niveles.

## Usar tamaños mayores

Cuando algo pasa de 1, pulse {{ui:Proponer tamaños mayores}}. La ventana enumera cada cambio, el peso antes y después, y lo que todavía pasa de 1. {{ui:Usar estos tamaños}} los hace todos en un paso, y un solo deshacer regresa los anteriores. Algunas cosas necesitan otra forma u otro apoyo, no un tamaño mayor, y la lista dice cuáles.

## Lo que comprueba

- **Cargas.** Peso del acero, hormigón y acabados, sobrecarga repartida y concentrada en tramos y descansillos, cargas en barandillas, y viento y sismo si usted los da, con las combinaciones de ASCE 7-22. El peso de la barandilla es el mayor entre el que usted da y el hecho.
- **Piezas largas.** Flexión, cortante, compresión, tracción, torsión, pandeo lateral con lo que de verdad sujetan los peldaños, el quiebre donde la zanca pasa a nivel, y la flecha.
- **Peldaños y pisos.** Chapa, chapa doblada, ángulos de apoyo, extremos atornillados, rigidizadores y sus soldaduras.
- **Uniones y bases.** Soldaduras, tornillos, chapas de cortante, placas de extremo, empalmes, placas de unión, placas base y el acero de los anclajes, donde la escalera las tiene.
- **Barandillas.** Tubos superiores, intermedios e inferiores, postes, balaustres, cada uno por su lado más débil cuando se empuja hacia él, y la soldadura o placa al pie de cada poste y el rigidizador bajo él, donde la escalera los tiene.
- **Vibración.** La frecuencia y la aceleración de un tramo cuando baja una persona, con la Guía de Diseño 11 del AISC.

## Lo que dice sin comprobar

- El hormigón alrededor de los anclajes, según ACI 318 capítulo 17, mientras no se dé: abra {{ui:Anclajes en el hormigón}}, pulse el botón de cada lugar (piso, muro, bajo una losa, barandilla) y dé el espesor y los bordes. Véase [Comprobar los anclajes en el hormigón](topic:anchors-in-concrete).
- Las bandejas delgadas (acero conformado en frío) y el hormigón que las llena. El hormigón cuenta solo como peso.
- Una chapa plana de peldaño que sale del soporte de una sola zanca central.
- Rejilla, vidrio, cables y otros productos comprados: use las tablas del fabricante.
- Lo que impide que un descansillo colgado se balancee, cuando nada de la escalera lo hace. La comprobación lo supone sujeto ahí y le da la fuerza.
- El tiro de los cables en los postes de los extremos, y el alma de un perfil U bajo un poste que está donde se unen dos piezas.
- El efecto de palanca en tornillos y el bloque de cortante de las placas, y la flexión de tapas, arandelas, placas de muro y ángulos del pie.
- El quiebre de una zanca de tubo, y el giro que un poste de barandilla le da a la zanca.
- Las fuerzas de sismo mayores para soldaduras al edificio, y para anclajes si no se elige un camino de ACI 318 17.10.
- Toda unión que la escalera aún no tiene, y una escalera sin barandilla.

No se incluyen nieve, lluvia ni cargas de otras partes del edificio. Tampoco la resistencia del edificio bajo la escalera: el informe enumera las fuerzas que la escalera le pasa.

## El informe

{{ui:Informe (PDF)}} da el croquis, los tamaños, las cargas, las combinaciones, las fuerzas, las fuerzas en el edificio, cada línea con los números usados, lo que no se comprobó, las suposiciones, lo que el ingeniero debe confirmar y una línea para la revisión. {{ui:Informe (CSV)}} da lo mismo como tabla.
