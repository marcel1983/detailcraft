---
title: Comprobaciones de constructibilidad
summary: Problemas de lo que un detallista detecta a simple vista: un tornillo al que una llave no llega, tornillos demasiado juntos para la llave de vaso, soldaduras en ángulo fuera de sus límites de tamaño, soldaduras a las que un soplete no llega, tubos que retienen agua y vigas que no se pueden meter entre sus apoyos.
keywords: constructibilidad, holgura de montaje, girar la viga, viga entre pilares, llave, llave de vaso, acceso a tornillos, apriete, tamaño de soldadura, soldadura en ángulo, soldadura mínima, soldadura máxima, agua, orificio de ventilación, orificio de drenaje, galvanizado, sección hueca, problemas
from: 5a70c329
---

DetailCraft busca seis tipos de problema que ninguna comprobación de resistencia encuentra, y los enumera en el panel {{ui:Problemas}}. Son avisos y notas que revisar, no errores: el modelo se construye igualmente.

La comprobación se hace después de la imagen, poco a poco, para que usted siga trabajando. Hasta que termina, {{ui:Problemas}} dice que se está comprobando el modelo; un informe pedido entretanto la espera.

## Un tornillo al que una llave no llega

Para cada tornillo, DetailCraft pone un vaso sobre la cabeza y sobre la tuerca. El vaso es un cilindro tan ancho como la tuerca entre sus esquinas más una pared de 4 mm, de 60 mm de largo. Si un alma de viga, un ala, una placa o una diagonal queda dentro de ese cilindro, el problema indica la unión, cuántos tornillos, qué pieza estorba y a qué distancia está del tornillo.

También se comprueban los tornillos de los pórticos y las escaleras, y los que usted coloca sueltos. Sus uniones no tienen una conexión que nombrar, así que la línea da las marcas de las piezas que unen, el lugar y el nivel. Las uniones iguales van en una sola línea, que dice de cuántos tornillos se trata. En estos tornillos DetailCraft mira todo el largo del vaso, así que encuentra una chapa de cualquier espesor. En los de una conexión mira cada cuarta parte de él, así que puede no ver una placa delgada que esté atravesada fuera de esos cuatro lugares.

No se comprueban los pernos de anclaje ni un tornillo suelto que atraviesa una sola pieza, porque el modelo no dice a dónde va su tuerca. Una nota dice cuántos de estos hay.

El vaso es una llave de impacto típica. Una llave de boca necesita menos espacio, y una herramienta mayor, más. Pida a su asistente conectado que ejecute `constructability_check` con otro `socketLength` para ver cómo cambia la respuesta.

## Tornillos demasiado juntos para el vaso

El vaso sobre un tornillo no debe tocar la cabeza del siguiente. Los tornillos de una unión más cercanos que la anchura del vaso más la cabeza del vecino se listan con la separación encontrada y la separación necesaria.

## Separación de tornillos y distancias al borde

Todo tornillo de una unión o de una escalera, y todo tornillo que usted coloque, se compara con la separación y las distancias al borde mínimas de una norma. Cuál: la elegida en {{ui:Norma de cálculo}}, en la pestaña {{ui:Análisis}}. Si no hay ninguna elegida, decide la calidad del tornillo: un nombre ASTM (A325, A490, A307, F1554) va con AISC 360-22; una clase como 8.8 o 10.9, con EN 1993-1-8 tabla 3.3 (borde 1.2 × agujero, paso 2.2 × agujero, gramil 2.4 × agujero, 1.5 × agujero en ranuras), como antes. Con EN 1993-1-8, los tornillos de una escalera y los que usted coloque se miden en la pieza terminada: 1.2 × agujero a un borde (1.5 en una ranura) y 2.2 × agujero entre centros. El modelo no dice en qué sentido van cargados, así que el 2.4 transversal a la carga lo comprueba usted.

Con AISC 360-22, cada agujero con tornillo se mide en la pieza terminada, después de recortes, cortes de extremo y esquinas cortadas:

| Límite | Sección |
|---|---|
| Tornillos a 2 2/3 diámetros o más entre centros, y un diámetro de acero entre dos agujeros o ranuras; menos de 3 diámetros es una nota, porque se prefieren 3 | J3.4 |
| Del centro de un agujero a cualquier borde: tabla J3.4 para tornillos en pulgadas, tabla J3.4M para métricos; más para un agujero agrandado o una ranura que va hacia el borde (tablas J3.5 y J3.5M) | J3.5 |
| A menos de un diámetro de un borde: se dice aparte, porque requiere la aprobación del proyectista responsable | J3.5, nota de la tabla |
| El tornillo más cercano a un borde, a no más de 12 veces el espesor, 6 pulg. (150 mm) como máximo; los tornillos de una fila entre chapas, a no más de 24 veces la más delgada, 12 pulg. (300 mm) como máximo. Para chapas, ángulos, alas y el alma de una T; los forros y calces no cuentan | J3.6 |

Cada línea de {{ui:Problemas}} da la pieza, la distancia encontrada, el límite y su sección; de cada pieza, el peor lugar. Una medida métrica que no está en la tabla toma la distancia de la siguiente mayor. La separación más corta para acero autopatinable sin pintar no se comprueba, porque el modelo no dice qué va pintado. Son distancias, no resistencia: el aplastamiento y desgarre (J3.11) y el bloque de cortante (J4) son del ingeniero.

## Tamaños de soldadura en ángulo

AISC 360-16 tabla J2.4 fija la soldadura en ángulo mínima según el espesor de la pieza más delgada (3 mm hasta 6.35 mm de espesor, 5 mm hasta 12.7, 6 mm hasta 19.05, 8 mm por encima), y J2.2b la máxima a lo largo de un borde de material: no mayor que el material cuando este tiene menos de 6.35 mm, y en otro caso 1.6 mm menos. Las uniones con el mismo tamaño sobre el mismo espesor se listan como un solo problema.

El tamaño mínimo usa la pieza más delgada nombrada por la soldadura. El máximo es solo para un solape, donde una placa o el ala de un angular queda plana sobre otra pieza y la soldadura corre por su borde: una soldadura de 8 mm a lo largo de un ala de 6.35 mm aparece en la lista. Donde una pieza queda de pie sobre otra (una placa de extremo, una placa base, una cartela de cortante, un rigidizador), la cláusula no fija un máximo y no se lista nada.

## Agua y ventilación

- Un **extremo superior abierto** de una sección hueca que está vertical o inclinada más de 10° deja entrar la lluvia.
- Una sección hueca **cerrada por ambos extremos** necesita un orificio de ventilación y otro de drenaje; el galvanizado en caliente y la presión del aire calentado exigen uno.

## Se puede meter la viga

Para cada viga a nivel sujeta en sus dos extremos, DetailCraft compara su longitud, con las placas y angulares que el taller le fija, con la distancia libre entre las caras de sus dos apoyos. Las vigas de una misma marca van en una sola línea, con las cifras de la peor. A las que solo les falta holgura les toca una línea para toda la obra.

| Lo que encuentra | Qué revisar |
|---|---|
| La viga es más larga que el espacio entre sus apoyos | Un aviso. Su longitud y sus uniones, antes de cortarla |
| Menos de 1.5 mm de holgura | Una nota. Cómo se va a meter, y las tolerancias. Las uniones ponen placas y angulares pegados al apoyo, así que es común mientras no se deje una separación |
| Entre dos vigas, más larga que el espacio al meterla girada a nivel, medida de esquina a esquina | Una nota. Solo entra forzándola, o con los angulares de un extremo sueltos; una viga sin angulares necesita otra unión en un extremo |
| Entre las almas de dos pilares, más larga que el espacio menos 3 mm al bajarla inclinada | Una nota. Dejar suelto el angular superior del asiento o los angulares de un extremo, donde los tenga, u otra unión |

Entre las alas de dos pilares la viga puede entrar de lado, así que solo se comprueban su longitud y su holgura. Lo mismo se hace donde sus dos apoyos son de distinto tipo. Las reglas de esquina a esquina siguen el manual de AISC *Detailing for Steel Construction*, 3.ª edición, páginas 7-80 a 7-82. Los 1.5 mm son una cifra nuestra.

Son consejos sobre las cifras del modelo, no un plan de montaje. No se comprueban las vigas inclinadas, curvas o que llegan a un apoyo en ángulo, ni las que tienen un extremo que ninguna unión sujeta, ni otro acero que estorbe en el camino.

## ¿Puede llegar el soldador?

Una soldadura en ángulo se hace con el soplete a medio camino entre las dos caras que une. Para cada soldadura en ángulo a todo el contorno (una placa de testa, una placa de base, una placa a inglete), la comprobación toma el contorno de la sección del miembro en la placa y, cada 20 mm, traza una trayectoria del soplete hacia fuera a 45° desde el punto donde su boquilla (radio de 10 mm para empezar) libra ambas caras por primera vez, durante otros 30 mm. Si la trayectoria choca con el ala de la propia viga o con otra pieza, esa parte de la soldadura se lista con la pieza y la distancia. Estos números son típicos, no los de una norma: pida a su fabricante el proceso y la boquilla. Las soldaduras a lo largo de dos bordes (una pletina de cortante) no se localizan y no se comprueban.
