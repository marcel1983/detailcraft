---
title: Reglas de marcas
summary: Cuándo exactamente dos piezas o dos conjuntos comparten marca, cómo se numeran las marcas y cómo funcionan las marcas de zapatas y de barras.
keywords: marcas, numeración, marca de pieza, marca de conjunto, prefijo, tolerancia, piezas idénticas, marcas de barras, marcas de zapatas
from: bb5c7d3f
---

DetailCraft recalcula cada marca tras cada cambio, así que las marcas siempre describen el modelo tal como está ahora. Solo se guardan las marcas que usted fija. Consulte [Comprobar marcas y la lista de materiales](topic:marks-and-bom) para saber cómo usarlas.

Estas son las reglas habituales. Un proyecto puede tener sus propios prefijos, primeros números, series e idea de qué hace iguales a dos piezas: consulte [Definir sus propias reglas de marcas](topic:set-mark-rules).

## Marcas de pieza

Dos piezas comparten marca de pieza cuando coinciden todos estos puntos:

1. El tipo de pieza (viga, pilar, diagonal o placa).
2. El nombre del perfil (sin distinguir mayúsculas).
3. El material (sin distinguir mayúsculas).
4. La longitud de corte, con una tolerancia de 1 mm.
5. Cada agujero: cara, posición a lo largo y a través, con 1 mm de tolerancia, y diámetro con 0.1 mm de tolerancia; la longitud y la dirección de una ranura; el diámetro, el ángulo y el lado de un avellanado; y si atraviesa una pared de un tubo o las dos.
6. Cada recorte: extremo, lado, longitud, profundidad (en los dos extremos de un recorte en ángulo) y radio de la esquina, con 1 mm de tolerancia; y cada ranura en las paredes de un tubo: lugar, longitud, anchura, qué paredes y la forma de su fondo.
7. Cada extremo cortado en ángulo y cada boca de pescado, y cuánto están girados entre sí alrededor de la pieza.
8. En una pieza curvada: el radio, el eje y el lado hacia el que se curva; con varios tramos, cada tramo y su longitud; en una hélice, su radio, giro, altura y mano. La izquierda y la derecha llevan marcas distintas. Su longitud, sus taladros y sus recortes se comparan a lo largo de la barra antes de curvarla.
9. En una placa: su contorno y sus huecos, sus plegados (lugar, ángulo, radio) y la preparación para soldar de sus bordes.
10. Los biseles para soldadura a tope que una unión hace en los extremos de las alas de un elemento.
11. En una viga con contraflecha: cuánta, y qué lado de la sección queda arriba. Una diferencia de hasta 0,1 mm cuenta como igual.
12. El {{ui:Acabado}} escrito para un elemento, por ejemplo galvanizado (sin distinguir mayúsculas).

El {{ui:Nombre}} del elemento no cuenta. Tampoco su posición en el modelo, su giro ni el sentido en que se dibujó, siempre que la pieza en sí sea la misma.

### Piezas volteadas

Una pieza se compara en todas las formas en que podría voltearse y que hacen coincidir su sección consigo misma. Si alguna de ellas la hace coincidir con otra pieza, comparten marca.

| Forma | Giros que cuentan |
|---|---|
| Perfiles en I, HSS rectangular, placas | De extremo a extremo (alrededor del eje vertical), de extremo a extremo (alrededor del eje horizontal), y boca abajo alrededor de su propia longitud |
| Perfiles en U | De extremo a extremo alrededor del eje horizontal solamente, para que el alma quede del mismo lado |
| C conformadas en frío | Como un perfil en U |
| Perfiles en T | De extremo a extremo alrededor del eje vertical solamente, para que el ala quede arriba |
| Perfiles en Z | Boca abajo alrededor de su propia longitud solamente |
| HSS redondo curvado o con boca de pescado | Cualquier giro alrededor de su propia longitud, y de extremo a extremo |
| Angulares, otro HSS redondo | Ninguno: se comparan tal como están colocados |

Así, una viga con un agujero cerca de su extremo izquierdo coincide con una viga con el mismo agujero cerca de su extremo derecho, y un pilar con agujeros en un ala coincide con un pilar con los mismos agujeros en la otra ala.

### Numeración

| Tipo | Prefijo de pieza | Prefijo de conjunto |
|---|---|---|
| Pilar | c | C |
| Viga | b | B |
| Diagonal | br | BR |
| Placa (colocada, placa de testa o placa de base) | p | P |
| Ángulo de alma de una conexión | a | |
| Zanca de escalera | st | ST |
| Barandilla | hr | HR |
| Escala | ld | LD |

Las marcas se numeran desde 1 dentro de cada prefijo. El orden es: pilares, luego vigas, diagonales, zancas de escalera, placas, barandillas, escalas y ángulos de alma; dentro de cada tipo, por nombre de perfil en orden natural (W8x10 antes que W12x26); y después las piezas más largas primero.

Como la numeración sigue ese orden, añadir o cambiar una pieza puede desplazar los números de otras. Sus propias reglas también pueden numerar por ejes o por niveles. Las marcas que se conservan porque se emitió un plano con ellas no se mueven: las demás se numeran alrededor de ellas ([Fijar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).

## Marcas de conjunto

- Cada pieza que no está soldada a otra pieza es la pieza principal de su propio conjunto.
- Las placas de testa van soldadas a su viga, y las placas de base a su pilar, así que pertenecen al conjunto de ese elemento.
- Dos conjuntos comparten marca cuando sus piezas principales comparten marca de pieza y sus piezas unidas tienen las mismas marcas en los mismos puntos (con 1 mm de tolerancia) y están puestas en el mismo sentido, permitiendo los mismos giros que la pieza principal, y las soldaduras entre ellas son iguales: tipo, tamaño, uno o ambos lados, todo alrededor y el bisel. La longitud y la clase de inspección de una soldadura no cuentan. Los conectores de perno soldados en taller también deben coincidir en tamaño y posición; los que se sueldan en obra no cuentan.
- El prefijo del conjunto sigue a la pieza principal: una viga con dos placas de testa es un conjunto B.

Las placas que coloque con la herramienta {{ui:Placa}} no van soldadas a nada, así que cada una es su propio conjunto P.

## Marcas de zapatas

Las zapatas con la misma longitud, anchura, profundidad, especificación del hormigón, malla inferior y barras de arranque comparten marca: F1, F2 … en el orden en que se colocaron. La posición y el giro no cuentan.

## Marcas de barras

Las barras con el mismo tamaño, forma y dimensiones A, B y C (redondeadas al milímetro) comparten marca en todas las zapatas. La marca es el número de barra, F, y un contador por tamaño de barra: 5F1, 5F2, 6F1. Una barra en sentido largo y una en sentido corto de una zapata cuadrada son la misma barra y comparten marca; la columna {{ui:Se usa en}} de la {{ui:Tabla de doblado}} enumera ambos usos.
