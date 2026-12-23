---
title: Revisar interferencias
summary: Encuentre miembros, placas y zapatas que se meten unos en otros, dejando fuera las partes que una conexión pretende unir, y vaya a cada interferencia.
keywords: interferencia, revisión de interferencias, colisión, solapamiento, intersección, interferencia dura, coordinación, revisar modelo
from: 6f14ff2c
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

## Bueno saber

- El solapamiento mide la profundidad dentro del material, así que un miembro que se mete en el alma o el patín delgado de una columna muestra solo unos pocos milímetros aunque entre mucho.
- Las partes se revisan tal como están cortadas: se toman en cuenta los recortes, los extremos cortados en ángulo y el corte de una viga en sus placas de extremo. Los agujeros no. Un miembro rolado se revisa como si fuera recto, en la línea entre sus extremos, y una placa doblada como si fuera plana: revíselos a la vista.
