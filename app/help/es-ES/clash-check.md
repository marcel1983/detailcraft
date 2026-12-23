---
title: Comprobar interferencias
summary: Encuentre miembros, placas y zapatas que se introducen unos en otros, dejando fuera las piezas que una unión pretende unir, y vaya a cada interferencia.
keywords: interferencia, comprobación de interferencias, colisión, solapamiento, interferencia dura, coordinación, comprobar modelo
from: 6f14ff2c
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

## Conviene saber

- El solapamiento mide la profundidad dentro del material, así que un miembro que entra en el alma o en el ala delgada de un pilar muestra solo unos pocos milímetros aunque entre mucho.
- Las piezas se comprueban tal como se cortan: se tienen en cuenta los recortes, los extremos cortados en ángulo y el recorte de una viga en sus chapas de testa. Los agujeros no. Un elemento curvado se comprueba como si fuera recto, en la línea entre sus extremos, y una placa plegada como si fuera plana: compruébelos a la vista.
