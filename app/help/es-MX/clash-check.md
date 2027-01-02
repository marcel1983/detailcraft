---
title: Revisar interferencias
summary: Encuentre miembros, placas y zapatas que se meten unos en otros, dejando fuera las partes que una conexión pretende unir, y vaya a cada interferencia.
keywords: espacio libre, reglas de interferencias, sitio para la llave, interferencia aceptada, informe de interferencias, piezas repetidas, interferencia, revisión de interferencias, colisión, solapamiento, intersección, interferencia dura, coordinación, revisar modelo
from: 29f3cdce
---

Abra la pestaña {{ui:Interferencias}} bajo la vista y elija {{ui:Revisar ahora}}. DetailCraft revisa cada par de partes en las fases mostradas: acero contra acero, acero contra una zapata y pernos. Lo que encuentra se agrupa **ensamblaje por ensamblaje** y por causa, lo más grave primero. Los lugares parecidos son una línea, con cuántos hay. Cada línea tiene:

- los dos ensamblajes, por marca, y las piezas de ellos que se encuentran;
- **Solapamiento (mm)**: qué tan dentro de la otra parte está un punto de una, hasta la cara más cercana;
- **Cerca**: la intersección de ejes y el nivel donde está, o sus coordenadas;
- {{ui:Mostrar}}: selecciona ambas partes y lleva el lugar al centro de la vista.

El título de la pestaña muestra cuántas interferencias encontró la última revisión. La revisión no se ejecuta sola: después de cambiar el modelo, la lista lo indica, y {{ui:Revisar ahora}} la ejecuta de nuevo.

## Causas y propuestas

| Causa | Propuesta |
|---|---|
| {{ui:Extremo sin conexión}} | Agregar la placa de cortante o la placa de nudo que falta, o cortar el miembro hasta que quede libre |
| {{ui:Contravientos que se cruzan}} | Mover uno de ellos más allá del otro |
| {{ui:Miembro contra miembro}} | Agregar la conexión que falta, donde eso lo despeje |
| {{ui:Extremo a escuadra de una viga con pendiente}} | Cortar el extremo [a plomo](topic:end-cuts) |
| {{ui:Pernos}}, {{ui:Placas}}, {{ui:Piezas de una misma conexión}}, {{ui:Acero dentro de una zapata}} | Ninguna: la pestaña dice qué hacer a mano |

- Una propuesta solo se muestra después de **probarla en una copia**: allí los dos ensamblajes quedan libres uno de otro, y lo que se cortó o movió no choca con nada con lo que antes no chocara.
- {{ui:Aplicar}} la hace en todos los lugares parecidos; {{ui:Aplicar estas propuestas}} hace todas las de una causa. Después la revisión se ejecuta de nuevo y dice cuántas interferencias había y hay. Es un paso de deshacer.
- No se propone un corte de más de 300 mm.
- Nada cambia hasta que lo aplique, y un miembro con una conexión, una placa o un agujero en ese extremo, o soldado a otro miembro, nunca se recorta hacia atrás ni se mueve. Si el miembro lo hizo un bastidor de tuberías o una plataforma, DetailCraft pregunta antes si quiere separarlo ([Acero de planta](topic:plant-steel)).
- Una propuesta despeja el acero, y nada más. **No se revisa la resistencia.** Un extremo que se recortó sigue necesitando su conexión, y una conexión nueva empieza con medidas que no son un diseño. Haga que el ingeniero las apruebe.

## Revisar por reglas, con otras disciplinas {#check-by-rules-with-other-trades}

{{ui:Reglas y seguimiento}}, arriba en la pestaña, revisa por reglas y lleva la cuenta de cada interferencia. Es la vista para un [modelo de referencia](topic:reference-models): ductos, tuberías, el concreto de un arquitecto.

1. Abra {{ui:Reglas}} para ver qué se compara con qué. Cada regla se puede activar o desactivar, cambiar, eliminar o agregar.
2. Pulse {{ui:Revisar ahora}}. Una revisión larga muestra cuánto lleva y se puede detener.
3. {{ui:Mostrar}} va a una interferencia, con sus dos piezas en rojo y azul.
4. Seleccione algunas y elija {{ui:Revisada}}, o {{ui:Aceptar…}} con un motivo y un nombre.

| Regla | Encuentra |
|---|---|
| {{ui:No deben tocarse}} | Dos piezas que se meten una en otra más de los milímetros dados |
| {{ui:Espacio libre}} | Dos piezas más cercanas que la distancia dada, por ejemplo 50 mm del acero a un ducto |
| {{ui:Sitio para la llave}} | Un perno con menos largo libre que el número dado detrás de su cabeza o de su tuerca |
| {{ui:Pieza repetida}} | La misma pieza dos veces en un lugar |

Una regla puede ser para todo el acero o solo para sus miembros, placas o escaleras; para pernos, anclas, zapatas, concreto y varillas; y para todos los modelos de referencia, uno de ellos, o un tipo, capa o sistema de él. Al empezar hay 15 reglas activas. El espacio libre hasta los modelos de referencia está ahí, desactivado: actívelo y dé su distancia. Aquí las zapatas se revisan entre sí. En un proyecto con las [varillas de vigas junto a las de columnas](topic:reinforced-concrete#beams-at-the-columns) hay una más, varillas contra varillas. Deja fuera los estribos y amarres contra las varillas de otro elemento, y las varillas que se traslapan en una columna o sobre una zapata.

Con [muros genéricos](topic:reinforced-concrete#generic-walls) en el proyecto hay seis más, para el grupo {{ui:Muros genéricos}}. Tres están activas: acero, pernos y sitio para la llave. Tres están desactivadas: anclas, zapatas y concreto, que bien pueden estar dentro de un muro que ya existe. Un proyecto con reglas propias no las recibe solo: presione {{ui:Agregar las reglas de muros genéricos}}. {{ui:Causas y propuestas}} no revisa los muros genéricos.

Con [muros de block o tabique](topic:block-walls) hay tres más, para el grupo {{ui:Muros de block y tabique}}. Dos están activas: acero y modelos de referencia. La de concreto está desactivada, porque un muro así se apoya en él y queda junto a él. Un proyecto con reglas propias las recibe con {{ui:Agregar las reglas de muros de block}}. Si un tubo va dentro de un castillo de un muro confinado, se dice en la lista, el libro y el PDF: la NTC-Mampostería 2023 no lo permite.

Con [láminas, canalones](topic:sheeting) o [losacero](topic:deck) en el proyecto hay once más. Siete están activas: láminas contra acero, concreto y zapatas, canalones y bajadas contra los mismos tres, y todo ello, con los remates, contra los modelos de referencia. Cuatro están desactivadas: láminas contra pernos y muros genéricos, y remates contra acero y pernos. Donde una losa tiene [fronteras de colado](topic:deck#pour-stops) hay cuatro más: contra acero, concreto y zapatas, activas, y contra pernos, desactivada.

- Una lámina es una interferencia solo cuando algo la **atraviesa**. Su renglón dice {{ui:atraviesa la lámina}} en lugar de una profundidad.
- El acero que sostiene las láminas, lo que solo se apoya en ellas y la losa sobre la losacero no se avisan. Tampoco las columnas de acero que suben a través de una losacero: la losacero se corta alrededor de ellas en obra. Una columna de concreto sí se avisa. Las fronteras de colado siguen las mismas reglas: su losa, su losacero, sus vigas y las columnas de acero no se avisan, y las placas de un borde de placa doblada no se avisan contra la losa y la losacero que cierran. Dos de esas placas en una esquina sí se avisan hasta que las corte para que ajusten.
- Donde pasa un ducto, un tubo o la ménsula de una marquesina, corte una abertura en las láminas ([Cambiarlas](topic:sheeting#change-them)); entonces ya no es interferencia.
- Los 5 mm de estas reglas son propuesta nuestra; escriba los suyos. La placa base de una jamba de puerta puede subir hasta 25 mm sobre el pie de una lámina de muro, donde la lámina se corta en obra; también es propuesta nuestra. No se ve una cosa de menos de 10 mm de grueso que esté en el plano de la lámina.
- Un proyecto con reglas propias no las recibe solo: presione {{ui:Agregar las reglas de láminas}}. El mismo botón agrega las de las fronteras de colado. {{ui:Causas y propuestas}} no revisa las láminas.

Las distancias se miden entre los sólidos, no entre las cajas que los rodean. Una tubería que pasa entre los patines de una viga no es una interferencia.

### El estado de una interferencia

Una interferencia es {{ui:Nueva}}, {{ui:Revisada}}, {{ui:Aceptada}} o {{ui:Resuelta}}. Los estados se guardan en el modelo. Una interferencia aceptada no vuelve como nueva, salvo que una de sus piezas haya cambiado o se haya movido; entonces es nueva otra vez, lo dice, y conserva el motivo por el que se aceptó. La que ya no se encuentra pasa a resuelta. Aquella cuya regla está desactivada, o cuyo modelo de referencia está oculto o no se entregó, conserva su estado y se cuenta aparte: no se revisó.

### Entregarla a otros

- **Excel**: una fila por interferencia, con su estado, distancia, lugar en los ejes, coordenadas y los id de sus dos piezas en sus archivos IFC; y una hoja con lo que se revisó.
- **PDF**: las reglas, lo que no se revisó y cada interferencia con una imagen (las primeras 200).
- {{ui:Imagen}}: una interferencia como JPEG.

Llevan las interferencias que seleccionó o, si no, todas las que se muestran.

### Lo que no se revisó

El final de la lista dice qué comparó cada regla y qué no compara ninguna de las reglas en uso. Léalo antes de decir que una obra no tiene interferencias. Siempre quedan fuera: las anclas y las varillas contra el concreto donde están, las soldaduras, los conectores de cortante y el sitio para la llave en los pernos puestos uno por uno.

## Pernos

Un perno es una interferencia cuando atraviesa acero que no tiene agujero para él, cuando su agujero es más chico que el perno, o cuando su cabeza o tuerca quedan dentro del acero: las tuercas de una placa de extremo contra una placa entre los patines de la columna, por ejemplo. Los pernos colocados uno a uno, o leídos de un archivo IFC, se revisan igual: se supone que su tuerca va donde termina el acero de sus agujeros. Un perno que sobresale de ese acero menos de medio diámetro se toma como roscado, sin tuerca. Las anclas no se revisan. El espacio para la llave está en [Constructibilidad](topic:constructability).

## Lo que no es una interferencia

- Partes que solo se tocan: una placa contra un patín, una placa base sobre su zapata, dos miembros de extremo a extremo. **Tolerancia (mm)** fija cuánto pueden meterse dos partes una en otra antes de contar (1 mm al inicio; hasta 50).
- Los miembros que une una conexión, entre sí: la viga y la columna de una placa de extremo, las dos piezas de un empalme. La conexión pretende que se encuentren. En una [placa de unión de contravientos](topic:bracing-gussets) se revisan de todos modos, porque el extremo de la viga es de otra conexión.
- Una placa de unión en un tubo cuya ranura es solo una nota en el plano.
- La llave de cortante de una placa base en la zapata bajo ella (queda dentro de un hueco de mortero).
- Un perno en sus propios agujeros, las anclas y las varillas de refuerzo.
- Las partes de una misma escalera, escalera de mano, baranda o plataforma entre sí.
- Partes en fases ocultas. Vea [Fases](topic:phases).

Un contraventeo o viga que entra en una columna sin conexión entre ellos **sí** es una interferencia: esa unión todavía necesita una conexión. El contraventeo del marco de ejemplo lo muestra: no tiene placa de nudo. Selecciónelo y elija {{ui:Placa de nudo}} ([Placas de nudo de contraventeos](topic:brace-gussets)) y sus interferencias desaparecen.

## Piezas de una misma conexión

Las placas y los ángulos de una conexión pueden tocar sus miembros y tocarse entre sí, nada más. Donde se meten en ellos, como una placa de extremo en la curva entre el alma y el patín de una columna, o dos ángulos más anchos que el espacio entre sus patines, la lista dice {{ui:Piezas de una misma conexión}}. Cambie las medidas de la conexión hasta que sus piezas solo se toquen.

## Enviar interferencias a otras especialidades

{{ui:Crear incidencias (BCF)}}, junto a {{ui:Revisar ahora}}, hace una incidencia por cada par de piezas, con su vista, para enviarla como archivo BCF: [Intercambiar incidencias con otras especialidades](topic:coordination-issues).

Si las interferencias se encontraron [por reglas](topic:clash-check#check-by-rules-with-other-trades), el botón toma las que marcó, o las que están en la lista, y la incidencia lleva lo que se decidió: {{ui:Nueva}} es {{ui:Abierta}}, {{ui:Revisada}} es {{ui:En curso}}, {{ui:Aceptada}} es {{ui:Cerrada}}, y una interferencia resuelta es una incidencia {{ui:Resuelta}}, con la nota, el nombre y la fecha como respuesta. Dos interferencias de las mismas dos piezas son una sola incidencia, con el estado de la menos resuelta. Cada línea de la lista tiene entonces un enlace a su incidencia. Pulse otra vez el botón después de otra revisión: las incidencias ya hechas se ponen al día, también las de interferencias resueltas.

Si alguien le envía un archivo BCF con interferencias revisadas o aceptadas en otra copia del modelo, aparece {{ui:Tomar sus estados}} sobre la lista. Solo toma el estado de una interferencia cuyas dos piezas están como estaban cuando se decidió.

## Bueno saber

- {{ui:Causas y propuestas}} no revisa las zapatas entre sí; las [reglas](topic:clash-check#check-by-rules-with-other-trades) sí. Dos en el mismo lugar aparecen además en {{ui:Problemas}} ([Colocar zapatas](topic:footings-and-rebar#change-a-placed-footing)).
- El solapamiento mide la profundidad dentro del material, así que un miembro que se mete en el alma o el patín delgado de una columna muestra solo unos pocos milímetros aunque entre mucho.
- Las partes se revisan tal como están cortadas: se toman en cuenta los recortes, los extremos cortados en ángulo y el corte de una viga en sus placas de extremo. Los agujeros redondos no. Un miembro curvo se revisa por su forma verdadera, a no más de 0.5 mm de su curva. Si se roló solo por su flecha, sus conexiones están a escuadra con la línea entre sus extremos, así que esas placas y pernos se revisan contra esa línea, y las notas lo dicen. Una placa doblada se revisa como queda doblada, y sus pernos en los agujeros de cada tramo. Las muescas, aberturas y ranuras son espacio libre. Contra los [modelos de referencia](topic:reference-models) se revisan como son.
