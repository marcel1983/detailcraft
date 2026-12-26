---
title: Comprobar miembros de acero según una norma de cálculo
summary: Genere combinaciones de carga a partir de ASCE 7 o EN 1990, compruebe cada perfil en I y tubo de acero según AISC 360 o EN 1993-1-1 y vea cuánta capacidad utiliza cada miembro. Es una ayuda hasta que un ingeniero la haya revisado.
keywords: cálculo, comprobación de cálculo, cálculo de acero, aprovechamiento, utilización, capacidad, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocódigo, combinaciones de carga, LRFD, Anexo Nacional, pandeo, pandeo lateral por torsión, cortante, flexión, interacción, estructural, estudiantes, ingeniero
from: 23271d94
---

Después de ejecutar el análisis, el bloque {{ui:Comprobaciones de cálculo}} de la pestaña {{ui:Análisis}} convierte sus esfuerzos en un veredicto para cada miembro de acero: qué parte de su capacidad utiliza la combinación más desfavorable.

:::warning
Es una **ayuda hasta que un ingeniero la haya revisado**. Usa esfuerzos de primer orden salvo que haya ejecutado el análisis con *Segundo orden (P-Delta)*, no comprueba la torsión, las partes esbeltas (clase 4), los perfiles soldados ni las uniones, y deja fuera lo que no puede comprobar, indicándolo. No sustituye la comprobación de un ingeniero, y sus resultados no son un sello de conformidad.
:::

## Elija una norma

{{ui:Norma de cálculo}} se guarda con el modelo; elija una de dos familias:

- **ASCE 7 + AISC 360** (EE. UU., LRFD): las combinaciones de carga de ASCE 7-16 §2.3.1 (con sismo, §2.3.6) y las comprobaciones de miembros de ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocódigo): las combinaciones de EN 1990 (ec. 6.10, o 6.10a y 6.10b) y las comprobaciones de miembros de EN 1993-1-1.

Después elija la {{ui:Calidad del acero}} (A992, A36 y otras; o S235 a S450, con la resistencia de límite elástico inferior por encima de 40 mm). Cada miembro se comprueba con el acero que dice su material; la calidad que elija es para los miembros que no dicen ninguna. Otros aceros de EE. UU. se toman de la tabla de las comprobaciones de uniones cuando el producto y el espesor corresponden: A53 Gr B, A588, A1085, A529, A913 y más grados de A572. Se conocen los tubos de A500 Gr B y Gr C. Uno **redondo** se comprueba con los límites elásticos del A500 anterior (290 y 315 MPa); si los certificados de fábrica son de la edición más nueva, márquelo junto a los resultados y se usan 315 y 345 MPa. El acero conformado en frío, como A653, no se comprueba.

## Genere las combinaciones

Asigne a cada hipótesis de carga su **tipo** (permanente, sobrecarga de uso, sobrecarga de cubierta, nieve, viento, sísmica) en la lista de hipótesis, y pulse {{ui:Generar combinaciones}}. DetailCraft escribe las combinaciones de la norma como combinaciones de sus hipótesis: todas las combinaciones de resistencia que la norma indica para los tipos que tiene, y combinaciones de servicio para la flecha. Generarlas de nuevo sustituye solo las que hizo el programa. Las que escribió usted mismo se mantienen; la última columna pregunta para qué es cada una: {{ui:resistencia}}, {{ui:servicio}} o {{ui:ninguna}}. Mientras no lo diga, ninguna comprobación la usa. Una hipótesis de tipo {{ui:Otra}} no se combina: no estará en ninguna combinación hasta que la ponga en una.

Cada combinación generada recuerda de qué hipótesis salió y de qué tipo eran. Cuando añade o quita una hipótesis, cambia su tipo, o cambia el SDS, el factor de redundancia o un valor del Anexo Nacional, las comprobaciones se detienen con {{ui:Las hipótesis de carga, o los coeficientes con que se combinan (SDS, redundancia, Anexo Nacional), han cambiado. Haz de nuevo las combinaciones.}} Un proyecto hecho antes de esto recibe un recordatorio y no se detiene. Las combinaciones de tensiones admisibles dicen {{ui:ASD: sin comprobar}}: las resistencias de las barras aquí son LRFD, y solo las uniones usan las ASD. Las hipótesis sísmicas entran con cada signo, porque el suelo se mueve en los dos sentidos. Con ASCE 7 toman el efecto vertical 0.2 SDS D y el factor de redundancia del bloque de emplazamiento sísmico; el mensaje que sale al hacerlas dice qué SDS se usó: el bloque Sísmico empieza en 1 g mientras no escriba el suyo. Si no hay SDS, un mensaje dice que falta el efecto vertical. Cuando hay demasiadas combinaciones para hacerlas todas, un mensaje dice cuántas quedaron fuera.

Para el Eurocódigo, los coeficientes son los **valores recomendados** del EN 1990 Anexo A1 (γG 1.35, γQ 1.5, los valores ψ de las cargas de uso, nieve y viento) y del EN 1993-1-1 (γM0 = γM1 = 1.0). Su país cambia algunos de ellos con su Anexo Nacional: abra {{ui:Valores del Anexo Nacional}}, escriba los suyos y vuelva a generar las combinaciones. Se guardan en el modelo. Las hipótesis de viento nunca actúan juntas: cada una tiene sus propias combinaciones. Una sobrecarga, nieve o viento que ayuda se deja fuera, así que cada una aparece también en combinaciones sin las demás. Tres o más casos de sobrecarga de uso junto a una carga principal entran todos juntos o ninguno.

## Compruebe los miembros

Pulse {{ui:Comprobar miembros}}. Para cada perfil en I y tubo de acero, la tabla muestra su **aprovechamiento** (solicitación entre capacidad: 100 % es el límite), su resultado, qué comprobación gobierna y qué combinación. Los miembros se colorean en el modelo: azul, poco aprovechado; verde, cerca de la mitad; ocre, cerca del límite; rojo, por encima; gris, sin comprobar; y **con rayas** cuando cumple lo comprobado pero algo suyo no se comprobó. Una clave junto a la vista dice lo mismo. Haga clic en el nombre de un miembro para seleccionarlo.

Los resultados significan:

- **Cumple las comprobaciones listadas**: se hicieron todas las comprobaciones de la lista para sus esfuerzos y ninguna pasa de 100 %.
- **Cumple lo comprobado**: algo suyo no se comprobó, y se nombra junto al resultado, por ejemplo *sin comprobar: torsión 5 kN·m*. El porcentaje es de lo demás.
- **Sin comprobar**: su esfuerzo principal no tiene comprobación aquí, por eso no se muestra ningún porcentaje. Así ocurre con una torsión que usa la barra más que todo lo comprobado, o más de un quinto de lo que la plastifica; con una compresión en una sección demasiado esbelta para esa comprobación, de más del 1 % de su límite elástico o el 5 % de su resistencia a pandeo, o mayor que todo lo comprobado; y con una barra que tiene un extremo libre de desplazarse, si cumple con su K y no cumpliría con K = 2: escriba K = 2, o ejecute el análisis con segundo orden.
- **Supera la resistencia**: algo pasa de 100 %, falte lo que falte por comprobar.

Cada miembro se cuenta una vez, como usted lo dibujó, aunque otros lo corten en piezas para el análisis.

**El cuadro sobre los resultados** dice lo que falta antes de que lea un número: cuántos miembros se comprobaron, qué casos de carga no están en ninguna combinación, los miembros que se cruzan sin estar unidos (no pasa esfuerzo entre ellos), y que los taladros y las uniones no se comprueban aquí. También es lo primero del informe.

**Lo que el programa supuso** se lista bajo ese cuadro: qué extremos son rígidos o articulados, cómo sujetan los apoyos, los factores K, dónde cuenta una barra como sujeta, primer o segundo orden, y los forjados. {{ui:Mostrar}} selecciona las barras de las que habla una línea y {{ui:Cambiar}} lleva al ajuste de donde sale. En la tabla de resultados, haz clic en las longitudes de una barra para leer qué las sujeta, por ejemplo *la sujetan: un apoyo – B-12*.

Las comprobaciones, con la cláusula que siguen (figuran en el informe):

- tracción, compresión con pandeo por flexión y por torsión, flexión respecto a los dos ejes con pandeo lateral por torsión, cortante y flexión con axil;
- flecha de las combinaciones de servicio frente al {{ui:Límite de flecha}} que fije (L/360 para empezar; es un valor del proyecto, no de la norma). Se mide en todo el miembro dibujado, vano por vano; un extremo libre, desde el punto del que cuelga. Uno más corto que un décimo del miembro no se juzga por separado: una viga que pasa un poco de su apoyo se mide por su vano.

**Longitudes.** La longitud arriostrada es una fracción de la longitud entre los puntos que sujetan la barra (1 = sin más arriostramientos); los arriostramientos se toman equidistantes desde el inicio. Una barra cuenta como sujeta donde otra barra la cruza y a su vez está apoyada o unida más allá, o donde la sujeta un apoyo o una planta, y solo en la dirección en que la sujetan. Una carga sola no sujeta nada, así que un pilar con una carga a media altura conserva toda su longitud. Los factores K multiplican la longitud para el pandeo. La tabla y el informe muestran las longitudes usadas; no se verifica si esas barras la sujetan de verdad, así que confírmelas. Donde la pieza siguiente sigue en línea más allá del extremo de una barra y nada sujeta esa unión, o las vigas de un pilar van ahí en una sola dirección, la longitud termina en esa unión y la barra aparece como *cumple lo comprobado*. **K = 1 y el desplazamiento lateral.** K = 1 es para un pórtico al que los arriostramientos o los muros no dejan moverse de lado. En un pórtico que puede desplazarse esconde buena parte de lo que toma un pilar: en un pórtico articulado con 1200 kN en cada pilar y 15 kN de lado, un pilar da 73 % con K = 1 y 84 % si se cuenta el desplazamiento. Por eso un pilar comprimido con K = 1 aparece como *cumple lo comprobado*, con *desplazamiento lateral del pórtico: no incluido*, hasta que respondas {{ui:¿El pórtico está arriostrado contra el desplazamiento lateral?}}, escribas el K de ese eje o le des al pilar su propio K. Calcular con segundo orden no lo responde por sí solo, porque AISC 360-22 (C2) pide además una rigidez menor e imperfecciones. No se pregunta por un pilar que los apoyos sujetan en los dos extremos, o que gira libremente en los dos. El porcentaje no cambia con tu respuesta.

Un voladizo no recibe ventaja por la forma de su diagrama de momentos (AISC 360 F1: Cb = 1.0).

## Qué no se comprueba

Un miembro muestra **sin comprobar**, con el motivo, en lugar de un número, cuando su sección no es una forma que conocen las comprobaciones (ángulos, perfiles en U y en T, C y Z conformadas en frío; los tubos rectangulares y redondos se comprueban cuando sus paredes son compactas), cuando es un perfil personalizado (soldado), cuando su acero no está en la lista, o cuando una parte es esbelta (AISC) o de clase 4 (Eurocódigo) en flexión. Una parte esbelta en compresión no tiene comprobación de compresión: con más del 1 % del límite elástico en compresión el miembro aparece *sin comprobar*; con menos, *cumple lo comprobado*. Las mismas dos respuestas recibe la flexión alrededor de los dos ejes a la vez con compresión en una sección esbelta. Un miembro aparece como *cumple lo comprobado* cuando está torsionado (torsión de más del 1 % de su límite a cortante), cuando tiene tornillos y tracción (no se comprueba la sección neta en sus taladros), cuando está comprimido con un extremo libre y K menor que 2, cuando es un pilar comprimido con K = 1 en un pórtico que puede desplazarse y nadie dijo que está arriostrado y, en el Eurocódigo, cuando es un voladizo, por pandeo lateral. Las soldaduras de los nudos tienen [su propia comprobación](topic:weld-checks). Tampoco están incluidos: torsión, pandeo por cortante junto con flexión, uniones atornilladas, fatiga, incendio y detallado sísmico. Los elementos curvados tienen [una comprobación propia](topic:rolled-member-check). Los miembros de hormigón y las cargas sísmicas tienen [sus propias comprobaciones](topic:concrete-and-seismic). Véase [Aún no incluido](topic:not-built-yet).

## El informe

{{ui:Informe (PDF)}} e {{ui:Informe (CSV)}} incorporan las tablas de cálculo una vez que haya hecho la comprobación: las ediciones de las normas, los ajustes y los valores del Anexo Nacional, el aprovechamiento por miembro, cada cláusula utilizada y, para cada miembro, la solicitación, la capacidad y el aprovechamiento de cada comprobación en su combinación que gobierna.
