---
title: Campos del archivo NC
summary: Lo que DetailCraft escribe en cada archivo NC DSTV, campo por campo, y cómo se miden las caras y las coordenadas.
keywords: nc1, dstv, archivo nc, bloque st, ak, bo, cabecera, caras, coordenadas, cnc, formato
from: 42f16c18
---

Cada archivo `.nc1` describe una marca de pieza. Las líneas terminan en CR LF. Los campos de texto contienen ASCII simple; los demás caracteres se convierten en «?». Un campo de texto que empieza con dos asteriscos, como el nombre de un modelo, se escribe como "* *", porque una línea que empieza con dos asteriscos es un comentario. La segunda línea es un comentario, `** DetailCraft <mark>.nc1`.

## Cabecera (ST)

| Campo | Perfil en I, en U | Cantonera | HSS rectangular | HSS redondo | Placa |
|---|---|---|---|---|---|
| Orden | El nombre del modelo | ← | ← | ← | ← |
| Plano, pieza | Marca de pieza | ← | ← | ← | ← |
| Fase | La fase de la pieza, o 1 | ← | ← | ← | ← |
| Calidad del acero | El grado del material | ← | ← | ← | ← |
| Cantidad | Número de piezas con esta marca | ← | ← | ← | ← |
| Perfil | El nombre del perfil, por ejemplo W16x26 | ← | ← | ← | `PL<t>*<width>` |
| Código de perfil | I o U (perfil en U) | L | M | RO | B |
| Longitud | Longitud de corte | ← | ← | ← | Longitud |
| Altura | Canto d | Ala | Altura | Diámetro | Ancho de la placa |
| Ancho de ala | bf | Ala | Ancho | Diámetro | 0 |
| Espesor de ala | tf | t | Pared t | Pared t | 0 |
| Espesor de alma | tw | t | Pared t | Pared t | Espesor de la placa |
| Radio | Radio de acuerdo (0 para perfiles en U AISC) | 0 | Radio de esquina exterior | 0 | 0 |
| Peso por metro | kg/m | kg/m | kg/m | kg/m | kg/m² |
| Superficie de pintura por metro | Perímetro exterior, m²/m | ← | ← | ← | 2 (ambas caras, m²/m²) |
| Ángulos de sierra (4 campos) | 0 (a escuadra); con un extremo cortado en ángulo, sus ángulos en grados | ← | ← | 0 | ← |
| Campos de texto (4) | Notas de curvado, plegados, preparación para soldar y avellanados cuando la pieza los tiene; si no, `-` | ← | ← | ← | ← |

Las placas siguen la columna de la norma «para chapas». Una C o Z conformada en frío lleva el código SO, su canto, su ancho, su espesor y su radio interior de pliegue. La norma no tiene columna para tubos redondos: DetailCraft escribe el diámetro como altura y como ancho de ala, y la pared como ambos espesores.

## Contornos exteriores (AK)

- **Perfiles en I y en U:** el alma (v), con una muesca por cada recorte, con su esquina interior redondeada si el recorte tiene radio y su borde largo inclinado si el recorte va en ángulo; cada ala (o y u), acortada en un extremo donde un recorte es al menos tan profundo como el ala (en un recorte inclinado, hasta el último punto donde lo es). Los contornos de un perfil en I siguen el extremo cortado en ángulo.
- **HSS rectangular:** ambas paredes laterales (v y h), con muescas para los recortes, y las paredes superior e inferior (o y u).
- **Perfiles en T:** el alma (u) con la muesca de cada recorte, y el ala (v), acortada donde un recorte es al menos tan profundo como el ala.
- **Cantoneras:** un rectángulo por ala (v y u). Los recortes en cantoneras no se escriben: una pieza así figura como no escrita. Una diagonal de cantonera atornillada a una [cartela de diagonal](topic:brace-gussets) tiene sus agujeros en el ala atornillada: v para el ala a lo largo de u de la pieza, y u para el ala a lo largo de v.
- **HSS redondo:** un rectángulo sobre v, el tubo visto de frente (longitud × diámetro). Con algo cortado en él, el tubo va [desarrollado](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections).
- **Placas:** un rectángulo sobre la cara v, o el contorno real de una placa con contorno propio, con sus huecos como contornos interiores (IK).

Cada contorno está cerrado (el primer punto se repite al final) y va en sentido antihorario.

## Agujeros (BO)

Una línea por agujero: cara, x, y, diámetro, profundidad 0 (pasante). Se incluyen todos los agujeros, los que usted escribió y los que crean las conexiones. Un agujero que atraviesa las paredes laterales de un HSS rectangular se escribe dos veces, una sobre v y otra sobre h.

## Caras y coordenadas

Cada perfil se coloca como lo dibuja la figura de posiciones de perfiles de la norma (DSTV 1998, p. 7): x a lo largo de la pieza, Y a través, Z hacia arriba desde la cara posterior, con el punto cero en la esquina exterior. DetailCraft nunca refleja una pieza para ajustarla a la figura.

| Cara | Perfil en I | Perfil en U | Cantonera | HSS rectangular | Placa |
|---|---|---|---|---|---|
| v | Alma, delante | Alma, visto desde el lado de las alas | El ala a lo largo de u de la pieza | Pared lateral en −u | La cara de la placa |
| h | | | | Pared lateral en +u | |
| o | Ala superior | **Ala inferior** | | Pared superior | |
| u | Ala inferior | **Ala superior** | El ala a lo largo de v de la pieza | Pared inferior | |

- **x** recorre la pieza desde su inicio de corte.
- **Perfiles en I y HSS rectangulares:** y en el alma o en las paredes laterales se mide desde la cara inferior del perfil; y en un ala, o en las paredes superior e inferior, desde su borde en el lado posterior (lado +u de la pieza).
- **Perfiles en U:** van tumbados sobre su espalda con las alas hacia arriba, como en la figura de la norma. Así, y en el alma va desde el exterior del ala superior hacia abajo, el ala superior es la cara u y el ala inferior la cara o, y y en un ala va desde el dorso del alma hacia la punta del ala.
- **Cantoneras:** y en cada ala, desde el talón.
- **Perfiles en T:** código de perfil T; altura d, ancho de ala bf, espesor de ala tf, espesor de alma tw. El alma es la cara u, con y desde el exterior del ala hacia abajo; el ala es la cara v, con y desde su borde en el lado posterior. Compruebe una pieza en su máquina antes de una serie.
- **Placas:** y desde el borde −u de la placa.

**Tubos HSS rectangulares:** un agujero en el lateral se escribe en las dos caras, v y h, salvo que atraviese una sola pared (una [placa de correa](topic:purlin-cleats) en la pared cercana): entonces va en la cara de esa pared.

**Agujeros alargados** son filas BO con la letra l después de la profundidad, y luego tres números: el recorrido a lo largo de x, el recorrido a lo largo de y y un ángulo, en sentido antihorario. x e y de la fila son el centro del primer extremo redondo de la ranura, no su centro, y el diámetro es su ancho. No todas las máquinas cortan ranuras: consúltelo con su taller antes de enviar el archivo.

Compruebe cómo su software de máquina interpreta las caras de los perfiles en U antes de cortar: algunos programas los invierten.

## Ranuras, tubos redondos y perfiles conformados en frío

- **HSS rectangular con ranuras:** una ranura en un extremo es una muesca en el contorno de cada pared que corta; una ranura lejos de los extremos es una abertura (IK).
- **Perfiles en I con agujeros de acceso para soldar:** el contorno del alma sigue el interior del ala hasta el final del agujero y vuelve por él, con sus arcos. Las alas quedan enteras.
- **Extremos cortados en ángulo:** los contornos siguen el corte en cualquier sección, y la cabecera lleva sus dos ángulos, sobre la cara frontal y sobre la inferior. En una chapa, la inclinación en el espesor es un ángulo en el borde, como una preparación para soldar. La x empieza en el primer acero, salvo en un perfil en I que solo tiene este corte.
- **Tubos redondos con agujeros, ranuras o extremos con forma** (código RO): un contorno en v, el exterior desarrollado: x a lo largo del tubo, y alrededor, tan ancho como el perímetro exterior, visto por fuera. La norma no dice dónde está y = 0; DetailCraft la pone donde no se corta nada y lo dice en una línea de texto, `DESARROLLADO, Y=0 A 255 GRADOS DE ARRIBA`: grados alrededor del tubo desde arriba, por el frente, como los de la plantilla de la boca de pez. Un agujero redondo en el centro del tubo es una fila BO por cada lado; uno fuera del centro, o uno alargado a través del tubo, es una abertura con su borde verdadero.
- **C y Z conformadas en frío** (código SO): la sección como una línea cerrada (PR), con sus pliegues en tramos rectos cortos; sin contornos (AK); agujeros en v (alma), u y o (alas); un plano en cada extremo cortado (SC): un punto y la dirección hacia fuera del acero.
- **Líneas de plegado** (KA), si se eligen: dos puntos en la chapa plana, el ángulo, positivo hacia la cara que se ve, y el radio interior.
- **Biseles de los extremos de vigas y tubos**, si se eligen: en el borde del contorno, el ángulo, positivo si se corta desde la cara que se ve y negativo desde la otra, y la medida que queda a escuadra.

## No se escribe

La lista de lo que se deja fuera, y de las piezas que se quedan sin archivo, está en [Enviar archivos NC al taller](topic:nc-export#what-is-not-written). El diámetro grande y el ángulo de un avellanado se escriben solo como texto de cabecera; véase [Preparación de bordes para soldar](topic:weld-preparation). La marca de pieza (SI) y los contornos de las placas soldadas a un perfil en I (KO) sí se escriben.
