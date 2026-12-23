---
title: Crear una celosía, un pórtico o una escalera de caracol desde un formulario
summary: Rellene un formulario, vea la estructura que crea y póngala en el modelo en un solo paso como barras, uniones y soldaduras normales. Vuelva a abrir el formulario más tarde para cambiarla.
keywords: formulario, generador, celosía, cercha, pratt, howe, warren, abanico, arco, joist, pórtico, nave, almacén, cartela, esquina, cumbrera, correa, tirantilla, tornapuntas, puntal de alero, arriostramiento, puerta, escalera de caracol, helicoidal, poste central, casquillo, plantilla de peldaño, contraflecha, punto de trabajo, sección variable
from: 52fcceb6
---

{{ui:Desde un formulario}}, en el grupo {{ui:Colocar}}, crea una parte completa de la estructura con pocos números: una celosía, una fila de pórticos con su cubierta o una escalera de caracol. Una imagen muestra la estructura antes de crearla. Lo que crea es **estructura normal**: se numera, se dibuja, se lista y va a los archivos como la que usted coloca a mano.

**Aquí no se comprueba la resistencia.** Los perfiles, placas, tornillos y soldaduras del formulario son los suyos o los del ingeniero. Los valores con que abre son solo un punto de partida.

## Crear una

1. Elija {{ui:Desde un formulario}} y uno de los tres botones {{ui:Nueva celosía}}, {{ui:Nuevos pórticos}} o {{ui:Nueva escalera de caracol}}.
2. Diga dónde va. Una celosía puede ir de un cruce de ejes a otro ({{ui:Desde el cruce}}, {{ui:Hasta el cruce}}). Los pórticos pueden ir sobre una retícula que ya tenga, también girada ({{ui:Sobre una retícula}}), o hacer una ({{ui:Crear una retícula en sus ejes}}).
3. Cambie los valores. Las listas de medidas se escriben como `1500 4x1800 1500`. También puede escribir pies y pulgadas.
4. Vea la imagen y las líneas de abajo. Una línea en rojo se debe corregir primero. Las demás dicen qué mirar.
5. Elija {{ui:Crearla}}. {{ui:Deshacer}} la quita toda en un paso.

## Cambiarla después

Seleccione cualquiera de sus barras y elija {{ui:Abrir su formulario}} en Propiedades, o elija {{ui:Desde un formulario}} y búsquela en la lista. Cambie un valor y elija {{ui:Crearla de nuevo}}. Las piezas que siguen conservan sus números, y también las uniones y soldaduras que usted puso en ellas.

También puede cambiar su estructura a mano. El formulario lo nota: antes de crear de nuevo la estructura, lista lo que usted cambió y pregunta.

- {{ui:Conservar lo que cambié}} deja esas piezas como están y las saca del formulario. Lo demás se crea alrededor de ellas.
- {{ui:Crear esas de nuevo desde el formulario}} descarta sus cambios.

{{ui:Sacarla del formulario}}, en Propiedades, hace lo primero con una pieza en cualquier momento. {{ui:Dejar el acero, quitar el formulario}}, en la lista, lo hace con todas.

Cuando mueve, gira o copia **toda** la estructura de un formulario, el formulario va con ella. Si mueve solo una parte, o la refleja o la inclina, esa estructura sale del formulario y queda como estructura normal.

Si cambia la retícula de unos pórticos, los pórticos se quedan donde están. El formulario dice que la retícula cambió, y {{ui:Tomar la retícula como está ahora}} los lleva a ella.

## Celosías

- **Formas**: cordones paralelos, una sola pendiente, a dos aguas o de arco hecho con tramos rectos. **Alma**: Pratt, Howe, Warren con y sin montantes, y abanico.
- **Paneles**: cuántos, o sus longitudes.
- **Cordones**: perfil I, UPN, T, tubo cuadrado o redondo, o angular doble. **Alma**: angular simple o doble, UPN, T o tubo. El formulario rechaza la pareja que no se puede unir y dice cuál usar.
- **Nudos**: barras soldadas directamente al cordón, o placas con las barras soldadas o atornilladas a ellas.
- **Puntos de trabajo**: sin excentricidad, todos los ejes llegan a un punto. Cuando las barras se tocarían, el formulario puede alejar los puntos de trabajo y dice cuánto; el ingeniero debe saberlo.
- **Empalmes** en los paneles que usted diga: soldadura a tope en tubos, placas atornilladas en perfiles I.
- **Contraflecha** al centro, con la medida en cada nudo. El modelo se dibuja sin ella; los planos de los cordones la dicen.
- **Extremos**: libres, unidos a las columnas que haya ahí, o sobre placas de apoyo atornilladas a la viga o placa de abajo.

## Pórticos y su cubierta

- Una o varias luces, vanos por lista, una cumbrera en cada luz, una sola para todas o una sola pendiente.
- Barras laminadas o de sección variable, cartelas, chapas de testa atornilladas o esquina a inglete, cumbrera atornillada y placas de base con barras de anclaje.
- **Correas de cubierta y fachada** en C, Z, UPN o tubo sobre ejiones: con separación en los pórticos, solapadas (perfiles U espalda con espalda) o de una sola pieza.
- **Puertas** en las fachadas laterales. Escriba `L2 3000x3000` para la fachada izquierda, segundo vano, ancho por alto. Las correas llegan hasta las jambas.
- **Tirantillas, tornapuntas, puntales de alero** y angulares en cruz en los vanos de cubierta y fachada que usted diga.

## Escaleras de caracol

- Un poste central, un casquillo por peldaño o peldaños soldados al poste, peldaños de placa, de bandeja o un bastidor para rejilla comprada, una meseta con su barandilla, pasamanos y balaustres, y una zanca exterior si la quiere.
- Si no da el número de contrahuellas, toma el menor que permite la regla elegida. La contrahuella, la huella en la línea de paso, el ancho libre, la altura libre, la altura del pasamanos y el espacio entre balaustres se comparan con la regla que usted elige. Cuando un límite no se leyó en la norma misma, el formulario lo dice: verifíquelo antes de confiar en él.
- El pasamanos y la zanca exterior se hacen en el modelo con tramos rectos cortos. El formulario y la hoja dan el radio, la pendiente y la longitud para encargarlos curvados de una pieza.

## Su hoja

Una celosía y una escalera de caracol tienen cada una una **hoja de replanteo** al final del conjunto de planos. La de la celosía tiene los puntos de trabajo, los paneles, las alturas, la contraflecha y la marca de cada pieza. La de la escalera tiene la plantilla del peldaño, con el lugar de cada esquina y balaustre, y la zanca exterior desarrollada. Estas hojas muestran lo que dice el formulario; una pieza que usted cambió a mano está bien en su propio plano.

## Conviene saber

- Aquí no se hacen: ménsulas de grúa, chapas de cubierta, postes en los hastiales, solapes de correas Z una dentro de otra, cordones de perfil I con placas en una celosía que termina en punta, ni la unión de la meseta de una escalera con el forjado.
- Las cartelas, las barras de sección variable, los nudos de celosía y las placas del arriostramiento no tienen comprobación de unión. Donde la unión es una de las uniones del programa, como una chapa de testa, sus comprobaciones funcionan como siempre.
- Las tuercas de las tirantillas no están en las listas.
- {{ui:Guardar para 0.10}} deja fuera los formularios. Su estructura va en la copia como estructura normal.
