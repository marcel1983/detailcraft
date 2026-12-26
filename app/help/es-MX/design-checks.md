---
title: Revisar miembros de acero según un código de diseño
summary: Genere combinaciones de carga según ASCE 7 o EN 1990, revise cada perfil I y tubo de acero según AISC 360 o EN 1993-1-1 y vea qué parte de su capacidad usa cada miembro. Es una ayuda hasta que un ingeniero lo haya revisado.
keywords: diseño, revisión de diseño, diseño de acero, utilización, capacidad, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocódigo, combinaciones de carga, LRFD, Anexo Nacional, pandeo, pandeo lateral-torsional, cortante, flexión, interacción, estructural, estudiantes, ingeniero
from: 4c1db8ab
---

Después de ejecutar el análisis, el bloque {{ui:Revisiones de diseño}} de la pestaña {{ui:Análisis}} convierte sus fuerzas en un veredicto para cada miembro de acero: qué parte de su capacidad usa la combinación más desfavorable.

:::warning
Es una **ayuda hasta que un ingeniero lo haya revisado**. Usa fuerzas de primer orden salvo que haya ejecutado el análisis con *Segundo orden (P-Delta)*, no revisa torsión, partes esbeltas (clase 4), perfiles soldados ni conexiones, y deja fuera lo que no puede revisar y lo indica. No sustituye la revisión de un ingeniero, y sus resultados no son un sello.
:::

## Elegir un código

{{ui:Código de diseño}} se guarda con el modelo; elija una de dos familias:

- **ASCE 7 + AISC 360** (EE. UU., LRFD): las combinaciones de carga de ASCE 7-16 §2.3.1 (con sismo, §2.3.6) y las revisiones de miembros de ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocódigo): las combinaciones de EN 1990 (Ec. 6.10, o 6.10a y 6.10b) y las revisiones de miembros de EN 1993-1-1.

Luego elija el {{ui:Grado del acero}} (A992, A36 y otros; o S235 a S450, con la resistencia de fluencia inferior por encima de 40 mm). Cada miembro se revisa con el acero que dice su material; el grado que elija es para los miembros que no dicen ninguno. Otros aceros de EE. UU. se toman de la tabla de las revisiones de conexiones cuando el producto y el espesor corresponden: A53 Gr B, A588, A1085, A529, A913 y más grados de A572. Se conocen los tubos de A500 Gr B y Gr C. Uno **circular** se revisa con las fluencias del A500 anterior (290 y 315 MPa); si los certificados de la fábrica son de la edición más nueva, márquelo junto a los resultados y se usan 315 y 345 MPa. El acero formado en frío, como A653, no se revisa.

## Generar las combinaciones

Asigne a cada caso de carga su **tipo** (muerta, viva, viva de techo, nieve, viento, sísmica) en la lista de casos y luego pulse {{ui:Generar combinaciones}}. DetailCraft escribe las combinaciones del código como combinaciones de sus casos: todas las combinaciones de resistencia que el código lista para los tipos que usted tiene, y combinaciones de servicio para la deflexión. Generarlas de nuevo reemplaza solo las que hizo el programa. Las que usted escribió por su cuenta se conservan; la última columna pregunta para qué es cada una: {{ui:resistencia}}, {{ui:servicio}} o {{ui:ninguna}}. Mientras no lo diga, ninguna revisión la usa. Un caso de tipo {{ui:Otra}} no se combina: no estará en ninguna combinación hasta que usted lo ponga en una.

Cada combinación generada recuerda de qué casos salió y de qué tipo eran. Cuando agrega o quita un caso, cambia su tipo, o cambia el SDS, el factor de redundancia o un valor del Anexo Nacional, las revisiones se detienen con {{ui:Los casos de carga, o los factores con que se combinan (SDS, redundancia, Anexo Nacional), cambiaron. Haga de nuevo las combinaciones.}} Un proyecto hecho antes de esto recibe un recordatorio y no se detiene. Las combinaciones de esfuerzos permisibles dicen {{ui:ASD: sin revisar}}: las resistencias de los miembros aquí son LRFD, y solo las conexiones usan las ASD. Los casos sísmicos entran con cada signo, porque el suelo se mueve en los dos sentidos. Con ASCE 7 toman el efecto vertical 0.2 SDS D y el factor de redundancia del bloque de sitio sísmico; el mensaje que sale al hacerlas dice qué SDS se usó: el bloque Sísmico empieza en 1 g mientras no escriba el suyo. Si no hay SDS, un mensaje dice que falta el efecto vertical. Cuando hay demasiadas combinaciones para hacerlas todas, un mensaje dice cuántas quedaron fuera.

Para el Eurocódigo, los factores son los **valores recomendados** del Anexo A1 de EN 1990 (γG 1.35, γQ 1.5, los valores ψ de cargas impuestas, nieve y viento) y de EN 1993-1-1 (γM0 = γM1 = 1.0). El Anexo Nacional de su país cambia algunos de ellos: abra {{ui:Valores del Anexo Nacional}}, escriba los suyos y vuelva a generar las combinaciones. Se guardan en el modelo. Los casos de viento nunca actúan juntos: cada uno tiene sus propias combinaciones. Una carga viva, de nieve o de viento que ayuda se deja fuera, así que cada una aparece también en combinaciones sin las demás. Tres o más casos de carga viva junto a una carga principal entran todos juntos o ninguno.

## Revisar los miembros

Pulse {{ui:Revisar miembros}}. Para cada perfil I y tubo de acero, la tabla muestra su **utilización** (demanda sobre capacidad: 100 % es el límite), su resultado, qué revisión rige y qué combinación la determina. Los miembros se colorean en el modelo: azul poco utilizado, verde cerca de la mitad, ocre cerca del límite, rojo por encima del límite, gris sin revisar y **con rayas** cuando cumple lo revisado pero algo suyo no se revisó. Una clave junto a la vista dice lo mismo. Haga clic en el nombre de un miembro para seleccionarlo.

Los resultados significan:

- **Cumple las revisiones listadas**: se hicieron todas las revisiones de la lista para sus fuerzas y ninguna pasa de 100 %.
- **Cumple lo revisado**: algo suyo no se revisó, y se nombra junto al resultado, por ejemplo *sin revisar: torsión 5 kN·m*. El porcentaje es de lo demás.
- **Sin revisar**: su fuerza principal no tiene revisión aquí, por eso no se muestra ningún porcentaje. Así pasa con una torsión que usa el miembro más que todo lo revisado, o más de un quinto de lo que lo hace fluir; con una compresión en una sección demasiado esbelta para esa revisión, de más de 1 % de su fluencia o 5 % de su resistencia al pandeo, o mayor que todo lo revisado; y con un miembro que tiene un extremo libre de moverse de lado, si cumple con su K y no cumpliría con K = 2: escriba K = 2, o ejecute el análisis con segundo orden.
- **Sobre su capacidad**: algo pasa de 100 %, falte lo que falte por revisar.

Cada miembro se cuenta una vez, como usted lo dibujó, aunque otros lo corten en piezas para el análisis.

**El cuadro sobre los resultados** dice lo que falta antes de que lea un número: cuántos miembros se revisaron, qué casos de carga no están en ninguna combinación, los miembros que se cruzan sin estar unidos (no pasa fuerza entre ellos), y que los agujeros y las conexiones no se revisan aquí. También es lo primero del informe.

**Lo que el programa supuso** se lista bajo ese cuadro: qué extremos son rígidos o articulados, cómo sujetan los apoyos, los factores K, dónde cuenta un miembro como sujeto, primer o segundo orden, y los pisos. {{ui:Mostrar}} selecciona los miembros de los que habla una línea y {{ui:Cambiar}} lleva al ajuste de donde sale (si es un apoyo dado al pie de una columna, antes selecciona esa columna). En la tabla de resultados, haga clic en las longitudes de un miembro para leer qué las sujeta, por ejemplo *lo sujetan: un apoyo – B-12*.

Las revisiones, con la cláusula que sigue cada una (se listan en el informe):

- tensión, compresión con pandeo por flexión y por torsión, flexión alrededor de ambos ejes con pandeo lateral-torsional, cortante, y flexión con fuerza axial;
- deflexión de las combinaciones de servicio contra el {{ui:Límite de deflexión}} que defina (L/360 para empezar; es un valor del proyecto, no del código). Se mide en todo el miembro dibujado, claro por claro; un extremo libre, desde el punto del que cuelga. Uno más corto que un décimo del miembro no se juzga por separado: una viga que pasa un poco de su apoyo se mide por su claro.

**Longitudes.** La longitud arriostrada es una proporción de la longitud entre los puntos que sujetan al miembro (1 = sin más arriostramientos); los arriostramientos se toman equidistantes desde el inicio. Un miembro cuenta como sujeto donde otro miembro lo cruza y a su vez está apoyado o unido más allá, o donde lo sujeta un apoyo o un piso, y solo en la dirección en que lo sujetan. Una carga sola no sujeta nada, así que una columna con una carga a media altura conserva toda su longitud. Los factores K multiplican la longitud para el pandeo. La tabla y el reporte muestran las longitudes usadas; no se verifica si esos miembros la sujetan de verdad, así que confírmelas. Donde la pieza siguiente sigue en línea más allá del extremo de un miembro y nada sujeta esa unión, o las vigas de una columna van ahí en una sola dirección, la longitud termina en esa unión y el miembro aparece como *cumple lo revisado*. **K = 1 y el desplazamiento lateral.** K = 1 es para un marco al que los arriostres o los muros no dejan moverse de lado. En un marco que puede desplazarse esconde buena parte de lo que toma una columna: en un pórtico articulado con 1,200 kN en cada columna y 15 kN de lado, una columna da 73 % con K = 1 y 84 % si se cuenta el desplazamiento. Por eso una columna comprimida con K = 1 aparece como *cumple lo revisado*, con *desplazamiento lateral del marco: no incluido*, hasta que responda {{ui:¿El marco está arriostrado contra el desplazamiento lateral?}}, escriba el K de ese eje o le dé a la columna su propio K. Ejecutar con segundo orden no lo responde por sí solo, porque AISC 360-22 (C2) pide además una rigidez menor e imperfecciones. No se pregunta por una columna que los apoyos sujetan en los dos extremos, o que gira libremente en los dos; un apoyo con resorte cede, así que no es una respuesta. **Resortes.** Un resorte sujeta una longitud solo si es tan rígido como debe ser un arriostre: 8 veces la compresión, más 20 veces el momento entre la altura de patín a patín, dividido entre 0.75 veces la longitud (AISC 360-22 Apéndice 6, Ec. A-6-4a y A-6-8a; se usa también con el Eurocódigo, que no da un valor para esto). Con uno más blando el miembro aparece como *cumple lo revisado*, con *sujeto por un resorte demasiado blando para sujetarlo*: ponga ahí un resorte más rígido o un apoyo de verdad, o pida a un ingeniero que calcule esa longitud. El porcentaje no cambia con su respuesta.

Un voladizo no recibe ventaja por la forma de su diagrama de momentos (AISC 360 F1: Cb = 1.0).

## Lo que no se revisa

Un miembro muestra **sin revisar**, con la razón, en lugar de un número cuando su sección no es una forma que conocen las revisiones (ángulos, canales, tes, C y Z formadas en frío; los tubos rectangulares y circulares se revisan cuando sus paredes son compactas), cuando es una forma personalizada (soldada), cuando su acero no está en la lista, o cuando una parte es esbelta (AISC) o de clase 4 (Eurocódigo) en flexión. Una parte esbelta en compresión no tiene revisión de compresión: con más del 1 % de la fluencia en compresión el miembro aparece *sin revisar*; con menos, *cumple lo revisado*. Las mismas dos respuestas recibe la flexión alrededor de los dos ejes a la vez con compresión en una sección esbelta. Un miembro aparece como *cumple lo revisado* cuando está torcido (torsión de más del 1 % de su fluencia por cortante), cuando tiene tornillos y tensión (no se revisa la sección neta en sus agujeros), cuando está comprimido con un extremo libre y K menor que 2, cuando es una columna comprimida con K = 1 en un marco que puede desplazarse y nadie dijo que está arriostrado, cuando solo lo sujeta un resorte demasiado blando y, en el Eurocódigo, cuando es un voladizo, por pandeo lateral. Las soldaduras en las uniones tienen [su propia revisión](topic:weld-checks). Tampoco están incluidos: torsión, pandeo por cortante combinado con flexión, conexiones atornilladas, fatiga, incendio y detallado sísmico. Los miembros rolados tienen [una revisión propia](topic:rolled-member-check). Los miembros de concreto y las cargas sísmicas tienen [sus propias revisiones](topic:concrete-and-seismic). Vea [Aún no disponible](topic:not-built-yet).

## El informe

{{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} incorporan las tablas de diseño una vez que haya revisado: las ediciones de los códigos, la configuración y los valores del Anexo Nacional, la utilización por miembro, cada cláusula usada y, para cada miembro, la demanda, la capacidad y la utilización de cada revisión en su combinación que rige.
