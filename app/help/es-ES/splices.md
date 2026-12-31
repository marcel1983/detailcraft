---
title: Empalmes
summary: Une dos piezas de una viga o de un pilar extremo con extremo con cubrejuntas atornilladas, soldadura de obra o chapas de testa, también tubos y dos tamaños.
keywords: empalme, empalme de viga, empalme de pilar, cubrejuntas, placa de empalme, chapa de ala, chapa de alma, empalme atornillado, junta, tramo, conectar
from: 3c6bb648
---

Un empalme atornillado une dos piezas de un mismo perfil en I extremo con extremo: una placa cubrejuntas en el exterior de cada ala y una placa a cada lado del alma, atornilladas a través de ambas piezas. DetailCraft recorta las piezas hasta la separación, coloca las cuatro placas, taladra los agujeros en las placas y en ambas piezas, añade los tornillos y avisa de las distancias al borde, de la separación y del ajuste.

## Dónde funciona

- Dos vigas, o dos tramos de pilar, de **perfiles en I**, que se encuentran **extremo con extremo y alineados**: los extremos separados no más de 50 mm, las piezas paralelas y sobre una misma línea (con una tolerancia de 1 mm). Cualquiera de las dos piezas puede estar dibujada en cualquier sentido.
- Funcionan las piezas horizontales, inclinadas o verticales.
- También funcionan dos tamaños de una misma serie de canto, por ejemplo un pilar W14x90 sobre un W14x132: sus cantos pueden diferir hasta 50 mm. {{ui:Empalme}} une dos tamaños cuando selecciona las dos piezas; con una sola busca solo piezas del mismo perfil.
- Los tubos, y los perfiles I de canto más distinto, se unen de [otra forma](topic:splices#other-ways-to-make-a-splice). Dos perfiles en U de un mismo tamaño se sueldan [con penetración completa](topic:splices#welded-through). Se rechazan los angulares.

## Añadir empalmes

1. Dibuje las dos piezas de modo que se encuentren extremo con extremo. Para cortar una pieza ya dibujada, use [Dividir](topic:select-and-change#split).
2. Seleccione una (o ambas) y elija {{ui:Empalme}} en el menú {{ui:Conectar}} del grupo {{ui:Más}}.
3. Cada unión libre de las piezas seleccionadas con otra pieza del mismo perfil recibe un empalme; para dos tamaños seleccione las dos piezas. La barra de estado indica cuántos.

Seleccione el empalme (haga clic en una de sus placas) para cambiar sus ajustes en el panel derecho. {{ui:Aplicar a similares (n)}} copia el empalme en cada otra unión libre entre piezas del mismo perfil.

## Ajustes (mm)

| Ajuste | Valor predeterminado | Qué hace |
|---|---|---|
| Separación entre los extremos | 10 | Cada pieza se recorta la mitad de esta separación. Si las piezas se dibujaron más separadas, se quedan ahí y las chapas se hacen más largas |
| Diámetro del tornillo, agujero, calidad, margen de longitud | 20, 22, A325, 30 | Igual que en las placas de testa |
| Espesor de la chapa de ala | 12 | La placa tiene el mismo ancho que el ala |
| Filas de tornillos en el ala (cada lado) | 3 | Filas a lo ancho del ala, a cada lado de la unión |
| Paso de tornillos en el ala | 75 | A lo largo de la pieza |
| Gramil de tornillos en el ala | 0 | Entre las dos líneas de tornillos; 0 = ancho del ala menos 80 |
| Distancia al extremo en el ala | 40 | Del extremo de la pieza al primer tornillo, y del último tornillo al extremo de la placa |
| Espesor de la chapa de alma | 8 | Una a cada lado del alma |
| Filas de tornillos en el alma | 3 | A lo alto del alma, centradas |
| Columnas de tornillos en el alma (cada lado) | 2 | A lo largo de la pieza, a cada lado de la unión |
| Paso de tornillos en el alma, a lo alto del alma / a lo largo de la pieza | 75, 75 | |
| Distancia al extremo en el alma | 40 | Igual que en las alas |
| Altura de la chapa de alma | 0 | 0 = alma libre entre los acuerdos, menos 10 arriba y abajo |
| Material de la placa | A36 | Texto libre |

Las longitudes de las placas dependen de los tornillos: chapa de ala = separación + 2 × (2 × distancia al extremo + (filas − 1) × paso); las chapas de alma se calculan igual con sus columnas. Con los valores predeterminados, las chapas de ala miden 470 de largo.

## Otras formas de hacer un empalme

{{ui:Cómo se hace}} elige entre cuatro. Cada unión empieza con la que conviene a sus piezas: los tubos, y las piezas de canto muy distinto, empiezan con chapas de testa; las demás, con cubrejuntas atornilladas.

### Soldado en obra, penetración parcial

{{ui:Soldaduras de penetración parcial, en obra}} une las dos piezas con soldaduras a tope de penetración parcial. Una pieza se bisela en taller, la de arriba en un pilar, y la otra se corta a escuadra, así que el bisel es el ángulo de la preparación. Se sueldan en obra desde fuera:

- **Perfiles I** de un mismo canto: se sueldan las alas, y el alma conserva sus dos chapas atornilladas, que sujetan la pieza mientras se suelda.
- **Tubos** de un mismo tamaño, cuadrados, rectangulares o redondos: la soldadura va todo alrededor. La pieza debe sujetarse por otros medios hasta que esté soldada.
- Escriba {{ui:Soldadura: ángulo del bisel (°)}}, {{ui:Soldadura: separación en la raíz}} y, del ingeniero, {{ui:Soldadura: profundidad del bisel S}} y {{ui:Soldadura: garganta efectiva E}}. Mientras estén en 0 los planos dicen PENDIENTE. Salvo que la norma de cálculo del proyecto sea EN, un aviso dice cuándo la garganta es menor que la mínima de la Tabla J2.3 de AISC 360-22, o mayor que la que da la Tabla J2.1 para el bisel.
- El plano de taller de la pieza biselada anota el bisel en su extremo, y el detalle de obra lleva el símbolo de soldadura.
- Las piezas deben estar en un mismo eje y giradas igual.

### Con penetración completa

{{ui:Con penetración completa, en obra}} une las dos piezas con soldaduras de penetración completa. En dos perfiles en I se sueldan las dos alas sobre pletinas de respaldo de acero, y el alma conserva sus dos chapas atornilladas:

- Junto a cada ala se corta un **agujero de acceso** en las dos almas, para que la pletina y la soldadura pasen el alma. Con 0, su altura y su longitud se calculan según AISC 360-22 J1.6; un aviso dice cuándo lo que usted escribe es menor.
- Se bisela una pieza: la de arriba en un pilar. En un pilar las dos soldaduras se hacen desde fuera, con las pletinas dentro. En una viga las dos se hacen desde arriba, y la pletina del ala inferior queda debajo de ella.
- Con {{ui:Soldadura: separación en la raíz}} en 0 la raíz es de 6 mm, que va con un bisel de 45°. Una raíz de 10 mm va con 30°. De otro par se avisa: necesita un procedimiento de soldeo cualificado.
- Con {{ui:Altura de la placa de alma}} en 0 las chapas del alma son tan altas como cabe entre los agujeros de acceso. Un aviso dice cuándo las chapas que usted dimensiona tapan un agujero.
- Si las pletinas se dejan o se quitan después de soldar lo dice el ingeniero. Los agujeros de acceso van en el archivo NC de la viga, en el contorno de su alma.
- Ponga {{ui:Alma}} en {{ui:Soldada, penetración completa}} para soldar también el alma, entre los agujeros de acceso, desde un lado, con saneado de raíz y soldadura por el otro. Entonces no hay chapas: la pieza debe sujetarse por otros medios hasta que esté soldada.
- **Dos tamaños:** coloque las dos piezas centradas en una misma línea, y ponga {{ui:Dos tamaños}} en {{ui:Soldadura en pendiente y forros}}. La soldadura salva el escalón en pendiente, de 1 en 2.5 como máximo, y un forro llena lo que queda entre la pletina de respaldo y el ala más delgada. Un escalón mayor que el que alcanza el chaflán se rechaza, y se dice el mayor posible: amplíe el bisel o la raíz, o use chapas de testa.
- **Tubos** de un mismo tamaño y pared, cuadrados, rectangulares o redondos: una sola soldadura todo alrededor, sobre un **anillo de respaldo** interior. El anillo es una pletina plegada al interior del tubo; su longitud plana y sus pliegues están en su propio plano. Suelde sus extremos entre sí. Una pletina demasiado gruesa para las esquinas se rechaza, y se dice la más gruesa posible.
- **Dos perfiles en U** de un mismo tamaño: se sueldan desde fuera las dos alas y el dorso del alma, con saneado de raíz y soldadura por dentro. No hay pletina de respaldo.
- Un tubo o un perfil en U no tiene nada que lo sujete mientras se suelda: planifique cómo con el montador.

### Con chapas de testa

{{ui:Chapas de testa}} suelda en taller una chapa al extremo de cada pieza y atornilla las dos en obra. Une perfiles I, tubos rectangulares o tubos redondos, también **de dos tamaños**:

- {{ui:Chapa de testa, espesor}}, {{ui:Chapa de testa, ancho}}, {{ui:La chapa pasa del perfil}}, {{ui:Filas de tornillos}}, {{ui:Filas entre las alas, separación}}, {{ui:Entre los dos tornillos de una fila}} y {{ui:Cordón en ángulo a la pieza}} definen las chapas y los tornillos. En un tubo redondo las chapas son redondas y los tornillos van alrededor.
- Cada pieza se recorta el espesor de su propia chapa, y cada chapa viaja con su pieza.
- Hay avisos cuando un tornillo queda muy cerca del acero de una pieza, o cuando todos los tornillos quedan fuera de la pieza menor.

## Notas útiles

- Las placas pertenecen a la **primera pieza dibujada** de las dos (en sus propiedades se llama primera pieza): aparecen en su plano de conjunto y se entregan con ella, atornilladas, no soldadas. El plano de conjunto de la segunda pieza muestra solo sus agujeros.
- Los taladros pueden ser holgados o rasgados, y los tornillos con apriete ajustado, pretensados o de deslizamiento crítico: consulte [Taladros holgados y rasgados en las uniones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- Los tornillos del ala sujetan el ala y su placa; los del alma sujetan el alma y ambas chapas de alma. Las longitudes de los tornillos aparecen por separado en las propiedades.
- Los avisos usan los mínimos de EN 1993-1-8 de las demás conexiones (distancia al extremo y al borde 1.2 × agujero, paso 2.2 × agujero en la dirección de la pieza y 2.4 × agujero transversalmente), además de un aviso si una chapa de alma es más alta que el alma libre o si los tornillos del ala están demasiado cerca del alma para el acuerdo.
- Dos tamaños: cada chapa de ala es tan ancha como el ala más estrecha y se apoya en el ala que sobresale más de su lado; la otra pieza lleva un **forro** bajo esa chapa, tan grueso como el escalón (a 0.1 mm), desde la junta hasta el extremo de la chapa. El escalón depende de la {{ui:Posición}}, que debe ser la misma en las dos piezas (si es distinta, el empalme lo advierte y sus chapas siguen a la primera pieza): con {{ui:Centrada sobre la línea}} es la mitad de la diferencia de canto en las dos alas; con {{ui:Cara superior del acero sobre la línea}} las caras superiores quedan enrasadas y toda la diferencia se rellena en el ala inferior (con {{ui:Cara inferior sobre la línea}}, en la superior). Las chapas del alma van en la altura libre del alma que comparten las dos piezas y se separan según el alma más gruesa; la más delgada lleva un forro por cada lado. Un escalón menor de 1 mm no lleva forro. Cada forro va en el conjunto de la pieza que rellena, con taladros para los tornillos, cuyo apriete lo atraviesa.
- Un forro de más de 6 mm (1/4 in) se avisa: AISC 360 J5.2 reduce la resistencia a cortante de los tornillos salvo que el forro se desarrolle, lo que decide el ingeniero.
- DetailCraft no dimensiona el empalme a partir de las fuerzas. La [comprobación de resistencia](topic:connection-checks-aisc) dice lo que aguanta, para que la valide un ingeniero; a dos chapas de testa con momento les puede proponer medidas. Lo que no cubre dice no comprobado.
- Copiar ambas piezas copia su empalme; borrar cualquiera de las dos piezas borra el empalme.
