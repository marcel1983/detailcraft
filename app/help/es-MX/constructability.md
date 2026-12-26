---
title: Revisiones de constructibilidad
summary: Problemas de lo que un detallista detecta a simple vista: un perno al que una llave no llega, pernos demasiado juntos para el dado, soldaduras de filete fuera de sus límites de tamaño, soldaduras que una antorcha no alcanza, tubos que retienen agua y vigas que no se pueden meter entre sus apoyos.
keywords: constructibilidad, holgura de montaje, juego, girar la viga, viga entre columnas, llave de tuercas, dado, acceso a pernos, apriete, tamaño de soldadura, soldadura de filete, soldadura mínima, soldadura máxima, agua, agujero de ventilación, agujero de drenaje, galvanizado, sección hueca, problemas
from: 5a70c329
---

DetailCraft busca seis tipos de problemas que ninguna revisión de resistencia encuentra, y los lista en el panel {{ui:Problemas}}. Son advertencias y notas para revisar, no errores: el modelo se sigue construyendo.

La revisión corre después de la imagen, poco a poco, para que usted siga trabajando. Hasta que termina, {{ui:Problemas}} dice que se está revisando el modelo; un informe pedido entretanto la espera.

## Un perno al que una llave no alcanza

Para cada perno, DetailCraft coloca un dado sobre la cabeza y sobre la tuerca. El dado es un cilindro tan ancho como la tuerca de esquina a esquina más una pared de 4 mm, de 60 mm de largo. Si un alma de viga, un patín, una placa o un contraventeo se mete dentro de ese cilindro, el problema indica la conexión, cuántos pernos, qué pieza estorba y a qué distancia está del perno.

También se revisan los pernos de los marcos y las escaleras, y los que usted coloca sueltos. Sus uniones no tienen una conexión que nombrar, así que el renglón da las marcas de las piezas que unen, el lugar y el nivel. Las uniones iguales van en un solo renglón, que dice de cuántos pernos se trata. En estos pernos DetailCraft revisa todo el largo del dado, así que encuentra una lámina de cualquier espesor. En los de una conexión revisa cada cuarta parte de él, así que puede no ver una placa delgada que esté atravesada fuera de esos cuatro lugares.

No se revisan las anclas ni un perno suelto que atraviesa una sola pieza, porque el modelo no dice a dónde va su tuerca. Una nota dice cuántos de estos hay.

El dado es un dado de impacto típico. Una llave de tuercas necesita menos espacio, y una herramienta más grande, más. Pida a su asistente conectado que ejecute `constructability_check` con otro `socketLength` para ver cómo cambia la respuesta.

## Pernos demasiado juntos para el dado

El dado sobre un perno no debe tocar la cabeza del siguiente. Los pernos de una conexión que estén más cerca que el ancho del dado más la cabeza del vecino se listan con la separación encontrada y la separación necesaria.

## Separación de pernos y distancias al borde

Todo perno de una conexión o de una escalera, y todo perno que usted coloque, se compara con la separación y las distancias al borde mínimas de una norma. Cuál: la elegida en {{ui:Código de diseño}}, en la pestaña {{ui:Análisis}}. Si no hay ninguna elegida, decide el grado del perno: un nombre ASTM (A325, A490, A307, F1554) va con AISC 360-22; una clase como 8.8 o 10.9, con EN 1993-1-8 tabla 3.3 (borde 1.2 × agujero, paso 2.2 × agujero, gramil 2.4 × agujero, 1.5 × agujero en ranuras), como antes. Con EN 1993-1-8, los pernos de una escalera y los que usted coloque se miden en la pieza terminada: 1.2 × agujero a un borde (1.5 en una ranura) y 2.2 × agujero entre centros. El modelo no dice en qué sentido van cargados, así que el 2.4 transversal a la carga lo revisa usted.

Con AISC 360-22, cada agujero con perno se mide en la pieza terminada, después de recortes, cortes de extremo y esquinas cortadas:

| Límite | Sección |
|---|---|
| Pernos a 2 2/3 diámetros o más entre centros, y un diámetro de acero entre dos agujeros o ranuras; menos de 3 diámetros es una nota, porque se prefieren 3 | J3.4 |
| Del centro de un agujero a cualquier borde: tabla J3.4 para pernos en pulgadas, tabla J3.4M para métricos; más para un agujero agrandado o una ranura que va hacia el borde (tablas J3.5 y J3.5M) | J3.5 |
| A menos de un diámetro de un borde: se dice aparte, porque requiere la aprobación del ingeniero responsable | J3.5, nota de la tabla |
| El perno más cercano a un borde, a no más de 12 veces el espesor, 6 pulg. (150 mm) como máximo; los pernos de una fila entre placas, a no más de 24 veces la más delgada, 12 pulg. (300 mm) como máximo. Para placas, ángulos, patines y el alma de una te; los rellenos y lainas no cuentan | J3.6 |

Cada línea de {{ui:Problemas}} da la pieza, la distancia encontrada, el límite y su sección; de cada pieza, el peor lugar. Una medida métrica que no está en la tabla toma la distancia de la siguiente mayor. La separación más corta para acero intemperizable sin pintar no se revisa, porque el modelo no dice qué va pintado. Son distancias, no resistencia: el aplastamiento y desgarre (J3.11) y el bloque de cortante (J4) son del ingeniero.

## Tamaños de soldadura de filete

AISC 360-16 Tabla J2.4 fija la soldadura de filete más pequeña según el espesor de la parte más delgada (3 mm hasta 6.35 mm de espesor, 5 mm hasta 12.7, 6 mm hasta 19.05, 8 mm por encima), y J2.2b la más grande a lo largo de un borde de material: no mayor que el material cuando es más delgado que 6.35 mm, y si no, 1.6 mm menos. Las conexiones con el mismo tamaño sobre el mismo espesor se listan como un solo problema.

El tamaño mínimo usa la parte más delgada que nombra la soldadura. El máximo es solo para un traslape, donde una placa o el ala de un ángulo queda plana sobre otra pieza y la soldadura corre por su borde: una soldadura de 8 mm a lo largo de un ala de 6.35 mm se lista. Donde una pieza queda de pie sobre otra (una placa de extremo, una placa base, una placa de cortante, un rigidizador), la cláusula no fija un máximo y no se lista nada.

## Agua y ventilación

- Un **extremo superior abierto** de una sección hueca que está vertical o inclinada más de 10° deja entrar la lluvia.
- Una sección hueca **cerrada en ambos extremos** necesita un agujero de ventilación y uno de drenaje; el galvanizado por inmersión en caliente y la presión del aire calentado los exigen.

## Se puede meter la viga

Para cada viga a nivel sujeta en sus dos extremos, DetailCraft compara su longitud, con las placas y ángulos que el taller le fija, con la distancia libre entre las caras de sus dos apoyos. Las vigas de una misma marca van en un solo renglón, con las cifras de la peor. A las que solo les falta juego les toca un renglón para toda la obra.

| Lo que encuentra | Qué revisar |
|---|---|
| La viga es más larga que el espacio entre sus apoyos | Una advertencia. Su longitud y sus uniones, antes de cortarla |
| Menos de 1.5 mm de juego | Una nota. Cómo se va a meter, y las tolerancias. Las uniones ponen placas y ángulos pegados al apoyo, así que es común mientras no se deje una separación |
| Entre dos vigas, más larga que el espacio al meterla girada a nivel, medida de esquina a esquina | Una nota. Solo entra forzándola, o con los ángulos de un extremo sueltos; una viga sin ángulos necesita otra unión en un extremo |
| Entre las almas de dos columnas, más larga que el espacio menos 3 mm al bajarla inclinada | Una nota. Dejar suelto el ángulo superior del asiento o los ángulos de un extremo, donde los tenga, u otra unión |

Entre los patines de dos columnas la viga puede entrar de lado, así que solo se revisan su longitud y su juego. Lo mismo se hace donde sus dos apoyos son de distinto tipo. Las reglas de esquina a esquina siguen el manual de AISC *Detailing for Steel Construction*, 3.ª edición, páginas 7-80 a 7-82. Los 1.5 mm son una cifra nuestra.

Son consejos sobre las cifras del modelo, no un plan de montaje. No se revisan las vigas inclinadas, curvas o que llegan a un apoyo en ángulo, ni las que tienen un extremo que ninguna conexión sujeta, ni otro acero que estorbe en el camino.

## ¿Puede el soldador alcanzarla?

Una soldadura de filete se hace con la antorcha a medio camino entre las dos caras que une. Para cada soldadura de filete en todo el contorno (una placa extrema, una placa base, una placa de inglete), la revisión toma el contorno de la sección de la pieza en la placa y, cada 20 mm, traza una trayectoria de antorcha hacia afuera a 45° desde el punto donde su boquilla (radio de 10 mm al inicio) libera primero ambas caras, durante otros 30 mm. Si la trayectoria choca con el patín propio de la viga o con otra pieza, se lista esa parte de la soldadura con la pieza y la distancia. Estos números son típicos, no los de una norma: pida a su fabricante el proceso y la boquilla. Las soldaduras a lo largo de dos bordes (una lengüeta de cortante) no se ubican y no se revisan.
