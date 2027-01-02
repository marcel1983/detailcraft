---
title: Comprobar interferencias
summary: Encuentre miembros, placas y zapatas que se introducen unos en otros, dejando fuera las piezas que una unión pretende unir, y vaya a cada interferencia.
keywords: espacio libre, reglas de interferencias, sitio para la llave, interferencia aceptada, informe de interferencias, piezas repetidas, interferencia, comprobación de interferencias, colisión, solapamiento, interferencia dura, coordinación, comprobar modelo
from: 29f3cdce
---

Abra la pestaña {{ui:Interferencias}} bajo la vista y elija {{ui:Comprobar ahora}}. DetailCraft examina cada par de piezas en las fases mostradas: acero contra acero, acero contra una zapata y tornillos. Lo que encuentra se agrupa **conjunto por conjunto** y por causa, lo más grave primero. Los lugares parecidos son una línea, con cuántos hay. Cada línea tiene:

- los dos conjuntos, por marca, y las piezas de ellos que se encuentran;
- **Solapamiento (mm)**: cuánto se mete un punto de una pieza dentro de la otra, hasta la cara más cercana;
- **Cerca**: el nudo de rejilla y el nivel donde está, o sus coordenadas;
- {{ui:Mostrar}}: selecciona ambas piezas y lleva el lugar al centro de la vista.

El título de la pestaña indica cuántas interferencias encontró la última comprobación. La comprobación no se ejecuta sola: después de cambiar el modelo, la lista lo indica, y {{ui:Comprobar ahora}} la vuelve a ejecutar.

## Causas y propuestas

| Causa | Propuesta |
|---|---|
| {{ui:Extremo sin conexión}} | Añadir la cartela de cortante o la cartela que falta, o cortar el elemento hasta que quede libre |
| {{ui:Arriostramientos que se cruzan}} | Mover uno de ellos más allá del otro |
| {{ui:Barra contra barra}} | Añadir la conexión que falta, donde eso lo despeje |
| {{ui:Extremo a escuadra de una viga con pendiente}} | Cortar el extremo [a plomo](topic:end-cuts) |
| {{ui:Tornillos}}, {{ui:Chapas}}, {{ui:Piezas de una misma unión}}, {{ui:Acero dentro de una zapata}} | Ninguna: la pestaña dice qué hacer a mano |

- Una propuesta solo se muestra después de **probarla en una copia**: allí los dos conjuntos quedan libres uno de otro, y lo que se cortó o movió no choca con nada con lo que antes no chocara.
- {{ui:Aplicar}} la hace en todos los lugares parecidos; {{ui:Aplicar estas propuestas}} hace todas las de una causa. Después la comprobación se ejecuta de nuevo y dice cuántas interferencias había y hay. Es un paso de deshacer.
- No se propone un corte de más de 300 mm.
- Nada cambia hasta que lo aplique, y un elemento con una conexión, una placa o un agujero en ese extremo, o soldado a otro elemento, nunca se recorta hacia atrás ni se mueve. Si el elemento lo hizo un bastidor de tuberías o una plataforma, DetailCraft pregunta antes si quiere separarlo ([Acero de planta](topic:plant-steel)).
- Una propuesta despeja el acero, y nada más. **No se mira la resistencia.** Un extremo que se cortó hacia atrás sigue necesitando su conexión, y una conexión nueva empieza con medidas que no son un cálculo. Haga que el ingeniero las apruebe.

## Revisar por reglas, con otras disciplinas {#check-by-rules-with-other-trades}

{{ui:Reglas y seguimiento}}, arriba en la pestaña, revisa por reglas y lleva la cuenta de cada interferencia. Es la vista para un [modelo de referencia](topic:reference-models): conductos, tuberías, el hormigón de un arquitecto.

1. Abra {{ui:Reglas}} para ver qué se compara con qué. Cada regla se puede activar o desactivar, cambiar, eliminar o agregar.
2. Pulse {{ui:Comprobar ahora}}. Una revisión larga muestra cuánto lleva y se puede detener.
3. {{ui:Mostrar}} va a una interferencia, con sus dos piezas en rojo y azul.
4. Seleccione algunas y elija {{ui:Revisada}}, o {{ui:Aceptar…}} con un motivo y un nombre.

| Regla | Encuentra |
|---|---|
| {{ui:No deben tocarse}} | Dos piezas que se meten una en otra más de los milímetros dados |
| {{ui:Espacio libre}} | Dos piezas más cercanas que la distancia dada, por ejemplo 50 mm del acero a un conducto |
| {{ui:Sitio para la llave}} | Un tornillo con menos largo libre que el número dado detrás de su cabeza o de su tuerca |
| {{ui:Pieza repetida}} | La misma pieza dos veces en un lugar |

Una regla puede ser para todo el acero o solo para sus elementos, chapas o escaleras; para tornillos, anclajes, zapatas, hormigón y varillas; y para todos los modelos de referencia, uno de ellos, o un tipo, capa o sistema de él. Al empezar hay 15 reglas activas. El espacio libre hasta los modelos de referencia está ahí, desactivado: actívelo y dé su distancia. Aquí las zapatas se revisan entre sí. En un proyecto con las [barras de vigas junto a las de pilares](topic:reinforced-concrete#beams-at-the-columns) hay una más, armaduras contra armaduras. Deja fuera los cercos y estribos contra las barras de otro elemento, y las barras que se solapan en un pilar o sobre una zapata.

Con [muros genéricos](topic:reinforced-concrete#generic-walls) en el proyecto hay seis más, para el grupo {{ui:Muros genéricos}}. Tres están activas: acero, tornillos y sitio para la llave. Tres están desactivadas: anclajes, zapatas y hormigón, que bien pueden estar dentro de un muro que ya existe. Un proyecto con reglas propias no las recibe automáticamente: pulse {{ui:Añadir las reglas de muros genéricos}}. {{ui:Causas y propuestas}} no comprueba los muros genéricos.

Con [muros de bloque o ladrillo](topic:block-walls) hay tres más, para el grupo {{ui:Muros de bloque y ladrillo}}. Dos están activas: acero y modelos de referencia. La de hormigón está desactivada, porque un muro así se apoya en él y queda junto a él. Un proyecto con reglas propias las recibe con {{ui:Añadir las reglas de muros de bloque}}. Si un tubo va dentro de un pilar de atado de un muro confinado, se dice en la lista, el libro y el PDF: la NTC-Mampostería 2023 no lo permite.

Con [chapas, canalones](topic:sheeting) o [chapa colaborante](topic:deck) en el proyecto hay once más. Siete están activas: chapas contra acero, hormigón y zapatas, canalones y bajantes contra los mismos tres, y todo ello, con los remates, contra los modelos de referencia. Cuatro están desactivadas: chapas contra tornillos y muros genéricos, y remates contra acero y tornillos. Donde una losa tiene [remates de borde](topic:deck#pour-stops) hay cuatro más: contra acero, hormigón y zapatas, activas, y contra tornillos, desactivada.

- Una chapa es una interferencia solo cuando algo la **atraviesa**. Su línea dice {{ui:atraviesa la chapa}} en lugar de una profundidad.
- El acero que sostiene las chapas, lo que solo se apoya en ellas y la losa sobre la chapa colaborante no se avisan. Tampoco los pilares de acero que suben a través de una chapa colaborante: la chapa se corta alrededor de ellos en obra. Un pilar de hormigón sí se avisa. Los remates de borde siguen las mismas reglas: su losa, su chapa, sus vigas y los pilares de acero no se avisan, y las chapas de un borde de chapa gruesa plegada no se avisan contra la losa y la chapa colaborante que cierran. Dos de esas chapas en una esquina sí se avisan hasta que las corte para que ajusten.
- Donde pasa un conducto, un tubo o la ménsula de una marquesina, corte un hueco en las chapas ([Cambiarlas](topic:sheeting#change-them)); entonces ya no es interferencia.
- Los 5 mm de estas reglas son propuesta nuestra; escriba los suyos. La placa de base de una jamba de puerta puede subir hasta 25 mm sobre el pie de una chapa de fachada, donde la chapa se corta en obra; también es propuesta nuestra. No se ve una cosa de menos de 10 mm de grueso que esté en el plano de la chapa.
- Un proyecto con reglas propias no las recibe automáticamente: pulse {{ui:Añadir las reglas de chapas}}. El mismo botón añade las de los remates de borde. {{ui:Causas y propuestas}} no comprueba las chapas.

Las distancias se miden entre los sólidos, no entre las cajas que los rodean. Una tubería que pasa entre las alas de una viga no es una interferencia.

### El estado de una interferencia

Una interferencia es {{ui:Nueva}}, {{ui:Revisada}}, {{ui:Aceptada}} o {{ui:Resuelta}}. Los estados se guardan en el modelo. Una interferencia aceptada no vuelve como nueva, salvo que una de sus piezas haya cambiado o se haya movido; entonces es nueva otra vez, lo dice, y conserva el motivo por el que se aceptó. La que ya no se encuentra pasa a resuelta. Aquella cuya regla está desactivada, o cuyo modelo de referencia está oculto o no se entregó, conserva su estado y se cuenta aparte: no se revisó.

### Entregarla a otros

- **Excel**: una fila por interferencia, con su estado, distancia, lugar en los ejes, coordenadas y los id de sus dos piezas en sus archivos IFC; y una hoja con lo que se revisó.
- **PDF**: las reglas, lo que no se revisó y cada interferencia con una imagen (las primeras 200).
- {{ui:Imagen}}: una interferencia como JPEG.

Llevan las interferencias que seleccionó o, si no, todas las que se muestran.

### Lo que no se revisó

El final de la lista dice qué comparó cada regla y qué no compara ninguna de las reglas en uso. Léalo antes de decir que una obra no tiene interferencias. Siempre quedan fuera: los anclajes y las varillas contra el hormigón donde están, las soldaduras, los conectores de cortante y el sitio para la llave en los tornillos puestos uno por uno.

## Tornillos

Un tornillo es una interferencia cuando atraviesa acero que no tiene agujero para él, cuando su taladro es menor que el tornillo, o cuando su cabeza o tuerca quedan dentro del acero: las tuercas de una chapa de testa contra una placa entre las alas del pilar, por ejemplo. Los tornillos colocados uno a uno, o leídos de un archivo IFC, se comprueban igual: se supone que su tuerca va donde termina el acero de sus taladros. Un tornillo que sobresale de ese acero menos de medio diámetro se toma como roscado, sin tuerca. Las barras de anclaje no se comprueban. El sitio para la llave está en [Constructibilidad](topic:constructability).

## Lo que no es una interferencia

- Piezas que solo se tocan: una placa contra un ala, una placa de base sobre su zapata, dos miembros extremo con extremo. **Tolerancia (mm)** fija cuánto pueden introducirse dos piezas una en otra antes de contar (1 mm por defecto; hasta 50).
- Las barras que une una unión, entre sí: la viga y el pilar de una chapa de testa, los dos tramos de un empalme. La unión pretende que se encuentren. En una [cartela de arriostramiento](topic:bracing-gussets) se comprueban igualmente, porque el extremo de la viga es de otra unión.
- Una cartela en un tubo cuya ranura es solo una nota en el plano.
- La llave de cortante de una placa de base en la zapata bajo ella (se asienta en un hueco de mortero).
- Un tornillo en sus propios agujeros, las barras de anclaje y la armadura.
- Las piezas de una misma escalera, escala, barandilla o plataforma entre sí.
- Piezas en fases ocultas. Véase [Fases](topic:phases).

Una diagonal o una viga que entra en un pilar sin unión entre ambos **sí** es una interferencia: esa junta todavía necesita una unión. La diagonal del marco de ejemplo lo muestra: no tiene cartela. Selecciónela y elija {{ui:Cartela}} ([Cartelas de diagonales](topic:brace-gussets)), y sus interferencias desaparecen.

## Piezas de una misma unión

Las chapas y los angulares de una unión pueden tocar sus barras y tocarse entre sí, nada más. Donde se meten en ellas, como una chapa de testa en el acuerdo entre el alma y el ala de un pilar, o dos angulares más anchos que el espacio entre sus alas, la lista dice {{ui:Piezas de una misma unión}}. Cambie las medidas de la unión hasta que sus piezas solo se toquen.

## Enviar interferencias a otras especialidades

{{ui:Crear incidencias (BCF)}}, junto a {{ui:Comprobar ahora}}, hace una incidencia por cada par de piezas, con su vista, para enviarla como archivo BCF: [Intercambiar incidencias con otras especialidades](topic:coordination-issues).

Si las interferencias se encontraron [por reglas](topic:clash-check#check-by-rules-with-other-trades), el botón toma las que marcó, o las que están en la lista, y la incidencia lleva lo que se decidió: {{ui:Nueva}} es {{ui:Abierta}}, {{ui:Revisada}} es {{ui:En curso}}, {{ui:Aceptada}} es {{ui:Cerrada}}, y una interferencia resuelta es una incidencia {{ui:Resuelta}}, con la nota, el nombre y la fecha como respuesta. Dos interferencias de las mismas dos piezas son una sola incidencia, con el estado de la menos resuelta. Cada línea de la lista tiene entonces un enlace a su incidencia. Pulse otra vez el botón después de otra comprobación: las incidencias ya hechas se ponen al día, también las de interferencias resueltas.

Si alguien le envía un archivo BCF con interferencias revisadas o aceptadas en otra copia del modelo, aparece {{ui:Tomar sus estados}} sobre la lista. Solo toma el estado de una interferencia cuyas dos piezas están como estaban cuando se decidió.

## Conviene saber

- {{ui:Causas y propuestas}} no comprueba las zapatas entre sí; las [reglas](topic:clash-check#check-by-rules-with-other-trades) sí. Dos en el mismo lugar aparecen además en {{ui:Problemas}} ([Colocar zapatas](topic:footings-and-rebar#change-a-placed-footing)).
- El solapamiento mide la profundidad dentro del material, así que un miembro que entra en el alma o en el ala delgada de un pilar muestra solo unos pocos milímetros aunque entre mucho.
- Las piezas se comprueban tal como se cortan: se tienen en cuenta los recortes, los extremos cortados en ángulo y el recorte de una viga en sus chapas de testa. Los agujeros redondos no. Un elemento curvo se comprueba por su forma verdadera, a no más de 0,5 mm de su curva. Si se curvó solo por su flecha, sus uniones están a escuadra con la línea entre sus extremos, así que esas chapas y tornillos se comprueban contra esa línea, y las notas lo dicen. Una chapa plegada se comprueba como queda plegada, y sus tornillos en los taladros de cada tramo. Las muescas, aberturas y ranuras son espacio libre. Contra los [modelos de referencia](topic:reference-models) se comprueban como son.
