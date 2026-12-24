---
title: Reglas de marcas
summary: Cuándo exactamente dos piezas o dos ensamblajes comparten una marca, cómo se numeran las marcas y cómo funcionan las marcas de zapatas y de varillas.
keywords: marcas, numeración, marca de pieza, marca de ensamblaje, prefijo, tolerancia, piezas idénticas, marcas de varillas, marcas de zapatas
from: bb5c7d3f
---

DetailCraft recalcula cada marca después de cada cambio, así que las marcas siempre describen el modelo tal como está ahora. Solo se guardan las marcas que usted fija. Vea [Revisar marcas y la lista de materiales](topic:marks-and-bom) para saber cómo usarlas.

Estas son las reglas habituales. Un proyecto puede tener sus propios prefijos, primeros números, series e idea de qué hace iguales a dos piezas: vea [Definir sus propias reglas de marcas](topic:set-mark-rules).

## Marcas de pieza

Dos piezas comparten una marca de pieza cuando coinciden todos estos puntos:

1. El tipo de pieza (viga, columna, contraviento o placa).
2. El nombre del perfil (no distingue mayúsculas).
3. El material (no distingue mayúsculas).
4. La longitud de corte, dentro de 1 mm.
5. Cada agujero: cara, posición a lo largo y a lo ancho, dentro de 1 mm, y diámetro dentro de 0.1 mm; el largo y la dirección de una ranura; el diámetro, el ángulo y el lado de un avellanado; y si atraviesa una pared de un tubo o las dos.
6. Cada corte: extremo, lado, longitud, profundidad (en los dos extremos de un corte en ángulo) y radio de la esquina, dentro de 1 mm; y cada ranura en las paredes de un tubo: lugar, largo, ancho, qué paredes y la forma de su fondo.
7. Cada extremo cortado en ángulo y cada boca de pescado, y cuánto están girados entre sí alrededor de la pieza.
8. En una pieza rolada: el radio, el eje y el lado hacia el que se rola; con varios tramos, cada tramo y su largo; en una hélice, su radio, giro, altura y mano. La izquierda y la derecha llevan marcas distintas. Su longitud, sus agujeros y sus cortes se comparan a lo largo de la barra antes de rolarla.
9. En una placa: su contorno y sus huecos, sus dobleces (lugar, ángulo, radio) y la preparación para soldar de sus bordes.
10. Los biseles para soldadura de ranura que una conexión hace en los extremos de los patines de un miembro.
11. En una viga con contraflecha: cuánta, y qué lado de la sección queda arriba. Una diferencia de hasta 0.1 mm cuenta como igual.
12. El {{ui:Acabado}} escrito para un miembro, por ejemplo galvanizado (no distingue mayúsculas).

El {{ui:Nombre}} del miembro no cuenta. Tampoco su posición en el modelo, su rotación ni la forma en que se dibujó, siempre que la pieza sea la misma.

### Piezas volteadas

Una pieza se compara de todas las formas en que podría voltearse y que hagan coincidir su sección consigo misma. Si alguna de ellas la hace coincidir con otra pieza, comparten una marca.

| Forma | Giros que cuentan |
|---|---|
| Perfiles en I, HSS rectangulares, placas | De extremo a extremo (sobre el eje vertical), de extremo a extremo (sobre el eje horizontal), y boca abajo sobre su propia longitud |
| Canales | De extremo a extremo sobre el eje horizontal únicamente, para que el alma quede del mismo lado |
| C formadas en frío | Como un canal |
| Tes | De extremo a extremo sobre el eje vertical únicamente, para que el patín quede arriba |
| Zs | Boca abajo sobre su propia longitud únicamente |
| HSS redondos rolados o con boca de pescado | Cualquier giro sobre su propia longitud, y de extremo a extremo |
| Ángulos, otros HSS redondos | Ninguno: se comparan tal como están colocados |

Así, una viga con un agujero cerca de su extremo izquierdo coincide con una viga con el mismo agujero cerca de su extremo derecho, y una columna con agujeros en un patín coincide con una columna con los mismos agujeros en el otro patín.

### Numeración

| Tipo | Prefijo de pieza | Prefijo de ensamblaje |
|---|---|---|
| Columna | c | C |
| Viga | b | B |
| Contraviento | br | BR |
| Placa (colocada, placa de extremo o placa base) | p | P |
| Ángulo de alma de una conexión | a | |
| Zanca de escalera | st | ST |
| Barandal | hr | HR |
| Escalera marina | ld | LD |

Las marcas se numeran desde 1 dentro de cada prefijo. El orden es: columnas, luego vigas, contravientos, zancas de escalera, placas, barandales, escaleras marinas y ángulos de alma; dentro de cada tipo, por nombre de perfil en orden natural (W8x10 antes que W12x26); después, las piezas más largas primero.

Como la numeración sigue ese orden, agregar o cambiar una pieza puede desplazar los números de otras. Sus propias reglas también pueden numerar por ejes o por niveles. Las marcas que se conservan porque se emitió un plano con ellas no se mueven: las demás se numeran alrededor de ellas ([Fijar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).

## Marcas de ensamblaje

- Toda pieza que no esté soldada a otra pieza es la pieza principal de su propio ensamblaje.
- Las placas de extremo se sueldan a su viga, y las placas base a su columna, así que pertenecen al ensamblaje de ese miembro.
- Dos ensamblajes comparten una marca cuando sus piezas principales comparten una marca de pieza y sus piezas unidas tienen las mismas marcas en los mismos lugares (dentro de 1 mm) y están puestas en el mismo sentido, permitiendo los mismos giros que la pieza principal, y las soldaduras entre ellas son iguales: tipo, tamaño, uno o ambos lados, todo alrededor y el bisel. La longitud y la clase de inspección de una soldadura no cuentan. Los pernos de cortante soldados en taller también deben coincidir en tamaño y lugar; los que se sueldan en obra no cuentan.
- El prefijo del ensamblaje sigue a la pieza principal: una viga con dos placas de extremo es un ensamblaje B.

Las placas que coloque con la herramienta {{ui:Placa}} no están soldadas a nada, así que cada una es su propio ensamblaje P.

## Marcas de zapatas

Las zapatas con la misma longitud, ancho, profundidad, texto de concreto, malla inferior y varillas de arranque comparten una marca: F1, F2 … en el orden en que se colocaron. La posición y la rotación no cuentan.

## Marcas de varillas

Las varillas con el mismo tamaño, forma y dimensiones A, B y C (redondeadas al milímetro) comparten una marca en todas las zapatas. La marca es el número de varilla, F y un contador por tamaño de varilla: 5F1, 5F2, 6F1. Una varilla en el sentido largo y una en el sentido corto de una zapata cuadrada son la misma varilla y comparten una marca; la columna {{ui:Uso}} del cuadro de cortes enumera ambos usos.
