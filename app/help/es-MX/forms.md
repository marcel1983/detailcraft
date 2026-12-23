---
title: Hacer una armadura, un marco rígido o una escalera de caracol desde un formulario
summary: Llene un formulario, vea el acero que hace y póngalo en el modelo en un solo paso como miembros, conexiones y soldaduras comunes. Abra de nuevo el formulario después para cambiarlo.
keywords: formulario, generador, armadura, cercha, pratt, howe, warren, abanico, arco, joist, marco rígido, nave, bodega, galpón, cartela, esquina, cumbrera, larguero, polín, contraflambeo, pata de gallo, puntal de alero, contraventeo, puerta, escalera de caracol, helicoidal, poste central, camisa, plantilla de peldaño, contraflecha, punto de trabajo, sección variable
from: 52fcceb6
---

{{ui:Desde un formulario}}, en el grupo {{ui:Colocar}}, hace una parte completa de la estructura con pocos números: una armadura, una fila de marcos rígidos con su techo o una escalera de caracol. Una imagen muestra el acero antes de hacerlo. Lo que hace es **acero común**: se numera, se dibuja, se lista y va a los archivos como el acero que usted coloca a mano.

**Aquí no se revisa la resistencia.** Los perfiles, placas, pernos y soldaduras del formulario son los suyos o los del ingeniero. Los valores con que abre son solo un punto de partida.

## Hacer una

1. Elija {{ui:Desde un formulario}} y uno de los tres botones {{ui:Nueva armadura}}, {{ui:Nuevos marcos rígidos}} o {{ui:Nueva escalera de caracol}}.
2. Diga dónde va. Una armadura puede ir de un cruce de ejes a otro ({{ui:Desde el cruce}}, {{ui:Hasta el cruce}}). Los marcos pueden ir sobre una retícula que ya tenga, también girada ({{ui:En una retícula}}), o hacer una ({{ui:Hacer una retícula en sus ejes}}).
3. Cambie los valores. Las listas de medidas se escriben como `1500 4x1800 1500`. También puede escribir pies y pulgadas.
4. Vea la imagen y las líneas de abajo. Una línea en rojo se debe corregir primero. Las demás dicen qué revisar.
5. Elija {{ui:Hacerla}}. {{ui:Deshacer}} la quita toda en un paso.

## Cambiarla después

Seleccione cualquiera de sus miembros y elija {{ui:Abrir su formulario}} en Propiedades, o elija {{ui:Desde un formulario}} y búsquela en la lista. Cambie un valor y elija {{ui:Hacerla de nuevo}}. Las piezas que siguen conservan sus números, y también las conexiones y soldaduras que usted puso en ellas.

También puede cambiar su acero a mano. El formulario lo nota: antes de hacer de nuevo el acero, lista lo que usted cambió y pregunta.

- {{ui:Dejar lo que cambié}} deja esas piezas como están y las saca del formulario. Lo demás se hace alrededor de ellas.
- {{ui:Hacer esas de nuevo desde el formulario}} descarta sus cambios.

{{ui:Sacarla del formulario}}, en Propiedades, hace lo primero con una pieza en cualquier momento. {{ui:Dejar el acero, quitar el formulario}}, en la lista, lo hace con todas.

Cuando mueve, gira o copia **todo** el acero de un formulario, el formulario va con él. Si mueve solo una parte, o lo refleja o lo inclina, ese acero sale del formulario y queda como acero común.

Si cambia la retícula de unos marcos, los marcos se quedan donde están. El formulario dice que la retícula cambió, y {{ui:Tomar la retícula como está ahora}} los lleva a ella.

## Armaduras

- **Formas**: cuerdas paralelas, una sola pendiente, a dos aguas o de arco hecho con tramos rectos. **Alma**: Pratt, Howe, Warren con y sin montantes, y abanico.
- **Tableros**: cuántos, o sus longitudes.
- **Cuerdas**: perfil I, canal, te, tubo cuadrado o redondo, o ángulo doble. **Alma**: ángulo sencillo o doble, canal, te o tubo. El formulario rechaza la pareja que no se puede unir y dice cuál usar.
- **Nudos**: miembros soldados directo a la cuerda, o placas con los miembros soldados o atornillados a ellas.
- **Puntos de trabajo**: sin excentricidad, todos los ejes llegan a un punto. Cuando los miembros se tocarían, el formulario puede alejar los puntos de trabajo y dice cuánto; el ingeniero debe saberlo.
- **Empalmes** en los tableros que usted diga: soldadura a tope en tubos, placas atornilladas en perfiles I.
- **Contraflecha** al centro, con la medida en cada nudo. El modelo se dibuja sin ella; los planos de las cuerdas la dicen.
- **Extremos**: libres, unidos a las columnas que haya ahí, o sobre placas de apoyo atornilladas a la viga o placa de abajo.

## Marcos rígidos y su techo

- Uno o varios claros, entrejes por lista, una cumbrera en cada claro, una sola para todos o una sola pendiente.
- Miembros laminados o de sección variable, cartelas, placas de extremo atornilladas o esquina a inglete, cumbrera atornillada y placas base con anclas.
- **Largueros de techo y muro** en C, Z, canal o tubo sobre clips: con separación en los marcos, traslapados (canales espalda con espalda) o de una sola pieza.
- **Puertas** en los muros laterales. Escriba `L2 3000x3000` para el muro izquierdo, segundo entreje, ancho por alto. Los largueros llegan hasta las jambas.
- **Contraflambeos, patas de gallo, puntales de alero** y ángulos en cruz en los entrejes de techo y muro que usted diga.

## Escaleras de caracol

- Un poste central, una camisa por peldaño o peldaños soldados al poste, peldaños de placa, de charola o un marco para rejilla comprada, un descanso con su barandal, pasamanos y balaustres, y una zanca exterior si la quiere.
- Si no da el número de contrahuellas, toma el menor que permite la regla elegida. La contrahuella, la huella en la línea de paso, el ancho libre, la altura libre, la altura del pasamanos y el espacio entre balaustres se comparan con la regla que usted elige. Cuando un límite no se leyó en la norma misma, el formulario lo dice: verifíquelo antes de confiar en él.
- El pasamanos y la zanca exterior se hacen en el modelo con tramos rectos cortos. El formulario y la hoja dan el radio, la pendiente y la longitud para mandarlos rolar de una pieza.

## Su hoja

Una armadura y una escalera de caracol tienen cada una una **hoja de trazo** al final del juego de planos. La de la armadura tiene los puntos de trabajo, los tableros, las alturas, la contraflecha y la marca de cada pieza. La de la escalera tiene la plantilla del peldaño, con el lugar de cada esquina y balaustre, y la zanca exterior desarrollada. Estas hojas muestran lo que dice el formulario; una pieza que usted cambió a mano está bien en su propio plano.

## Conviene saber

- Aquí no se hacen: ménsulas de grúa, láminas de cubierta, postes en los muros cabeceros, traslapes de largueros Z uno dentro de otro, cuerdas de perfil I con placas en una armadura que termina en punta, ni la unión del descanso de una escalera con el piso.
- Las cartelas, los miembros de sección variable, los nudos de armadura y las placas del contraventeo no tienen revisión de conexión. Donde la unión es una de las conexiones del programa, como una placa de extremo, sus revisiones funcionan como siempre.
- Las tuercas de los contraflambeos no están en las listas.
- {{ui:Guardar para 0.10}} deja fuera los formularios. Su acero va en la copia como acero común.
