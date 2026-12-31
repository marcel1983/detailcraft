---
title: Empalmes
summary: Una dos piezas de una viga o columna de extremo a extremo con placas empernadas, soldadura de obra o placas de extremo, también tubos y dos tamaños.
keywords: empalme, empalme de viga, empalme de columna, placa de cubierta, placa de empalme, placa de patín, placa de alma, empalme empernado, junta, tramo, conectar
from: 3c6bb648
---

Un empalme empernado une dos piezas de un mismo perfil en I de extremo a extremo: una placa de cubierta por fuera de cada patín y una placa a cada lado del alma, empernadas a través de ambas piezas. DetailCraft recorta las piezas hasta la separación, coloca las cuatro placas, perfora los agujeros en las placas y en ambas piezas, agrega los pernos y advierte sobre las distancias al borde, el espaciamiento y el ajuste.

## Dónde funciona

- Dos vigas, o dos tramos de columna, de **perfiles en I**, que se unen de extremo a extremo **en línea**: los extremos a no más de 50 mm entre sí, las piezas paralelas y sobre una misma línea (dentro de 1 mm). Cualquiera de las dos piezas puede estar dibujada en cualquier dirección.
- Funcionan las piezas horizontales, inclinadas o verticales.
- También funcionan dos tamaños de una misma serie de peralte, por ejemplo una columna W14x90 sobre una W14x132: sus peraltes pueden diferir hasta 50 mm. {{ui:Empalme}} une dos tamaños cuando selecciona las dos piezas; con una sola busca solo piezas del mismo perfil.
- Los tubos, y los perfiles I de peralte más distinto, se unen de [otra forma](topic:splices#other-ways-to-make-a-splice). Dos canales de un mismo tamaño se sueldan [con penetración completa](topic:splices#welded-through). Se rechazan los ángulos.

## Agregar empalmes

1. Dibuje las dos piezas de modo que se unan de extremo a extremo. Para cortar un miembro que ya está dibujado, use [Dividir](topic:select-and-change#split).
2. Seleccione una (o ambas) y elija {{ui:Empalme}} en el menú {{ui:Más}} del grupo {{ui:Conectar}}.
3. Cada unión libre de las piezas seleccionadas con otra pieza del mismo perfil recibe un empalme; para dos tamaños seleccione las dos piezas. La barra de estado indica cuántos.

Seleccione el empalme (haga clic en una de sus placas) para cambiar sus opciones en el panel derecho. {{ui:Aplicar a similares (n)}} copia el empalme a cada otra unión libre entre piezas del mismo perfil.

## Opciones (mm)

| Opción | Predeterminado | Qué hace |
|---|---|---|
| Separación entre los extremos | 10 | Cada pieza se recorta la mitad de este valor. Si las piezas se dibujaron más separadas, se quedan ahí y las placas se hacen más largas |
| Diámetro del perno, agujero, grado, margen de longitud | 20, 22, A325, 30 | Igual que en las placas de extremo |
| Espesor de la placa de patín | 12 | La placa tiene el ancho del patín |
| Filas de pernos en el patín (cada lado) | 3 | Filas a lo ancho del patín, a cada lado de la unión |
| Paso de pernos en el patín | 75 | A lo largo del miembro |
| Gramil de pernos en el patín | 0 | Entre las dos líneas de pernos; 0 = ancho del patín menos 80 |
| Distancia al extremo del patín | 40 | Del extremo del miembro al primer perno, y del último perno al extremo de la placa |
| Espesor de la placa de alma | 8 | Una a cada lado del alma |
| Filas de pernos en el alma | 3 | A lo alto del alma, centradas |
| Columnas de pernos en el alma (cada lado) | 2 | A lo largo del miembro, a cada lado de la unión |
| Paso de pernos en el alma, a lo alto del alma / a lo largo del miembro | 75, 75 | |
| Distancia al extremo del alma | 40 | Igual que en los patines |
| Altura de la placa de alma | 0 | 0 = el alma libre entre los radios de unión, menos 10 arriba y abajo |
| Material de la placa | A36 | Texto |

Las longitudes de las placas se derivan de los pernos: placa de patín = separación + 2 × (2 × distancia al extremo + (filas − 1) × paso); las placas de alma se calculan igual con sus columnas. Con los valores predeterminados, las placas de patín miden 470 de largo.

## Otras formas de hacer un empalme

{{ui:Cómo se hace}} elige entre cuatro. Cada unión empieza con la que conviene a sus piezas: los tubos, y las piezas de peralte muy distinto, empiezan con placas de extremo; las demás, con placas empernadas.

### Soldado en obra, penetración parcial

{{ui:Soldaduras de penetración parcial, en obra}} une las dos piezas con soldaduras de ranura de penetración parcial. Una pieza se bisela en taller, la de arriba en una columna, y la otra se corta a escuadra, así que el bisel es el ángulo de la ranura. Se sueldan en obra desde afuera:

- **Perfiles I** de un mismo peralte: se sueldan los patines, y el alma conserva sus dos placas con pernos, que sostienen la pieza mientras se suelda.
- **Tubos** de un mismo tamaño, cuadrados, rectangulares o redondos: la soldadura va todo alrededor. La pieza debe sostenerse por otros medios hasta que esté soldada.
- Escriba {{ui:Soldadura: ángulo del bisel (°)}}, {{ui:Soldadura: abertura de raíz}} y, del ingeniero, {{ui:Soldadura: profundidad del bisel S}} y {{ui:Soldadura: garganta efectiva E}}. Mientras estén en 0 los planos dicen PENDIENTE. Salvo que la norma de diseño del proyecto sea EN, un aviso dice cuándo la garganta es menor que la mínima de la Tabla J2.3 de AISC 360-22, o mayor que la que da la Tabla J2.1 para el bisel.
- El plano de taller de la pieza biselada anota el bisel en su extremo, y el detalle de obra lleva el símbolo de soldadura.
- Las piezas deben estar en un mismo eje y giradas igual.

### Con penetración completa

{{ui:Con penetración completa, en obra}} une las dos piezas con soldaduras de penetración completa. En dos perfiles I se sueldan los dos patines sobre barras de respaldo de acero, y el alma conserva sus dos placas con pernos:

- Junto a cada patín se corta un **agujero de acceso** en las dos almas, para que la barra y la soldadura pasen el alma. Con 0, su altura y su largo se calculan según AISC 360-22 J1.6; un aviso dice cuándo lo que usted escribe es menor.
- Se bisela una pieza: la de arriba en una columna. En una columna las dos soldaduras se hacen desde afuera, con las barras adentro. En una viga las dos se hacen desde arriba, y la barra del patín inferior queda debajo de él.
- Con {{ui:Soldadura: abertura de raíz}} en 0 la raíz es de 6 mm, que va con un bisel de 45°. Una raíz de 10 mm va con 30°. De otro par se avisa: necesita un procedimiento de soldadura probado.
- Con {{ui:Altura de la placa de alma}} en 0 las placas del alma son tan altas como cabe entre los agujeros de acceso. Un aviso dice cuándo las placas que usted dimensiona tapan un agujero.
- Si las barras se dejan o se quitan después de soldar lo dice el ingeniero. Los agujeros de acceso van en el archivo NC de la viga, en el contorno de su alma.
- Ponga {{ui:Alma}} en {{ui:Soldada, penetración completa}} para soldar también el alma, entre los agujeros de acceso, desde un lado, con resanado de raíz y soldadura por el otro. Entonces no hay placas: la pieza debe sostenerse por otros medios hasta que esté soldada.
- **Dos tamaños:** coloque las dos piezas centradas en una misma línea, y ponga {{ui:Dos tamaños}} en {{ui:Soldadura en pendiente y lainas}}. La soldadura salva el escalón en pendiente, de 1 en 2.5 como máximo, y una laina llena lo que queda entre la barra de respaldo y el patín más delgado. Un escalón mayor que el que alcanza la ranura se rechaza, y se dice el mayor posible: amplíe el bisel o la raíz, o use placas de extremo.
- **Tubos** de un mismo tamaño y pared, cuadrados, rectangulares o redondos: una sola soldadura todo alrededor, sobre un **anillo de respaldo** interior. El anillo es una solera doblada al interior del tubo; su largo plano y sus dobleces están en su propio plano. Suelde sus extremos entre sí. Una barra muy gruesa para las esquinas se rechaza, y se dice la más gruesa posible.
- **Dos canales** de un mismo tamaño: se sueldan desde afuera los dos patines y la espalda del alma, con resanado de raíz y soldadura por dentro. No hay barra de respaldo.
- Un tubo o un canal no tiene nada que lo sostenga mientras se suelda: planee cómo con el montador.

### Con placas de extremo

{{ui:Placas de extremo}} suelda en taller una placa al extremo de cada pieza y une las dos con pernos en obra. Une perfiles I, tubos rectangulares o tubos redondos, también **de dos tamaños**:

- {{ui:Placa de extremo, espesor}}, {{ui:Placa de extremo, ancho}}, {{ui:La placa pasa del perfil}}, {{ui:Filas de pernos}}, {{ui:Filas entre los patines, separación}}, {{ui:Entre los dos pernos de una fila}} y {{ui:Filete a la pieza}} definen las placas y los pernos. En un tubo redondo las placas son redondas y los pernos van alrededor.
- Cada pieza se recorta el espesor de su propia placa, y cada placa viaja con su pieza.
- Hay avisos cuando un perno queda muy cerca del acero de una pieza, o cuando todos los pernos quedan fuera de la pieza menor.

## Conviene saber

- Las placas pertenecen a la **primera pieza dibujada** de las dos (sus propiedades la llaman la primera pieza): aparecen en su plano de ensamblaje y se envían con ella, empernadas, no soldadas. El plano de ensamblaje de la segunda pieza muestra solo sus agujeros.
- Los agujeros pueden ser holgados o ranurados, y los pernos con apriete ajustado, pretensados o de deslizamiento crítico: vea [Agujeros holgados y ranurados en las conexiones](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- Los pernos de patín sujetan el patín y su placa; los pernos de alma sujetan el alma y ambas placas de alma. Las longitudes de los pernos se listan aparte en las propiedades.
- Las advertencias usan los mínimos de EN 1993-1-8 de las demás conexiones (distancia al extremo y al borde de 1.2 × agujero, paso de 2.2 × agujero a lo largo y 2.4 × agujero a lo ancho), además de una placa de alma más profunda que el alma libre y pernos de patín demasiado cerca del alma para el radio de unión.
- Dos tamaños: cada placa de patín es tan ancha como el patín más angosto y se apoya en el patín que sobresale más de su lado; la otra pieza lleva un **relleno** bajo esa placa, tan grueso como el escalón (a 0.1 mm), desde la junta hasta el extremo de la placa. El escalón depende de la {{ui:Posición}}, que debe ser la misma en las dos piezas (si es distinta, el empalme lo advierte y sus placas siguen a la primera pieza): con {{ui:Centrado en la línea}} es la mitad de la diferencia de peralte en los dos patines; con {{ui:Parte superior del acero sobre la línea}} las caras superiores quedan a ras y toda la diferencia se rellena en el patín inferior (con {{ui:Parte inferior sobre la línea}}, en el superior). Las placas del alma van en la altura libre del alma que comparten las dos piezas y se separan según el alma más gruesa; la más delgada lleva un relleno por cada lado. Un escalón menor de 1 mm no lleva relleno. Cada relleno va en el ensamble de la pieza que rellena, con agujeros para los pernos, cuyo agarre lo atraviesa.
- Un relleno de más de 6 mm (1/4 in) se advierte: AISC 360 J5.2 reduce la resistencia a cortante de los pernos salvo que el relleno se desarrolle, lo que decide el ingeniero.
- DetailCraft no dimensiona el empalme a partir de las fuerzas. La [revisión de resistencia](topic:connection-checks-aisc) dice lo que aguanta, para que la valide un ingeniero; a dos placas de extremo con momento les puede proponer medidas. Lo que no cubre dice no revisado.
- Copiar ambas piezas copia su empalme; borrar cualquiera de las dos piezas lo borra.
