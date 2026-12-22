---
title: Campos del archivo NC
summary: Qué escribe DetailCraft en cada archivo NC DSTV, campo por campo, y cómo se miden las caras y las coordenadas.
keywords: nc1, dstv, archivo nc, bloque st, ak, bo, encabezado, caras, coordenadas, cnc, formato
from: db41e2ee
---

Cada archivo `.nc1` describe una marca de pieza. Las líneas terminan con CR LF. Los campos de texto llevan ASCII simple; los demás caracteres se convierten en "?". La segunda línea es un comentario, `** DetailCraft <marca>.nc1`.

## Encabezado (ST)

| Campo | Sección I, canal | Ángulo | HSS rectangular | HSS redondo | Placa |
|---|---|---|---|---|---|
| Pedido, dibujo y pieza | Nombre del modelo | ← | ← | ← | ← |
| Dibujo, pieza | Marca de pieza | ← | ← | ← | ← |
| Fase | La fase de la pieza, o 1 | ← | ← | ← | ← |
| Calidad del acero | El grado del material | ← | ← | ← | ← |
| Cantidad | Número de piezas con esta marca | ← | ← | ← | ← |
| Perfil | El nombre del perfil, por ejemplo W16x26 | ← | ← | ← | `PL<t>*<ancho>` |
| Código de perfil | I o U (canal) | L | M | RO | B |
| Longitud | Longitud de corte | ← | ← | ← | Longitud |
| Altura | Peralte d | Ala | Altura | Diámetro | Ancho de la placa |
| Ancho del patín | bf | Ala | Ancho | Diámetro | 0 |
| Espesor del patín | tf | t | Pared t | Pared t | 0 |
| Espesor del alma | tw | t | Pared t | Pared t | Espesor de la placa |
| Radio | Radio de empalme (0 para canales AISC) | 0 | Radio exterior de esquina | 0 | 0 |
| Peso por metro | kg/m | kg/m | kg/m | kg/m | kg/m² |
| Superficie de pintura por metro | Perímetro exterior, m²/m | ← | ← | ← | 2 (ambas caras, m²/m²) |
| Ángulos de corte (4 campos) | 0 (escuadra); en un perfil I con un extremo cortado en ángulo, sus ángulos en grados | 0 | 0 | 0 | 0 |
| Campos de texto (4) | Notas de rolado, dobleces, preparación para soldar y avellanados cuando la pieza los tiene; si no, `-` | ← | ← | ← | ← |

Las placas siguen la columna de la norma "para las láminas". La norma no tiene columna para tubos redondos: DetailCraft escribe el diámetro como altura y como ancho de patín, y la pared como ambos espesores.

## Contornos exteriores (AK)

- **Secciones I y canales:** el alma (v), con una muesca por cada recorte, con su esquina interior redondeada si el recorte tiene radio y su borde largo inclinado si el recorte va en ángulo; cada patín (o y u), acortado en un extremo donde un recorte tenga al menos la profundidad del patín (en un recorte inclinado, hasta el último punto donde la tiene). Los contornos de un perfil I siguen el extremo cortado en ángulo.
- **HSS rectangular:** ambas paredes laterales (v y h), con muescas para los recortes, y las paredes superior e inferior (o y u).
- **Tes:** el alma (u) con la muesca de cada recorte, y el patín (v), acortado donde un recorte tiene al menos la profundidad del patín.
- **Ángulos:** un rectángulo por ala (v y u). Los recortes en ángulos no se escriben: esa pieza aparece como no escrita. Un contraviento de ángulo atornillado a una [cartela](topic:brace-gussets) tiene sus perforaciones en el ala atornillada: v para el ala a lo largo de u de la pieza, u para el ala a lo largo de v.
- **HSS redondo:** un rectángulo en v, el tubo visto de frente (longitud × diámetro).
- **Placas:** un rectángulo en la cara v, o el contorno real de una placa con contorno propio, con sus huecos como contornos interiores (IK).

Cada contorno está cerrado (el primer punto se repite al final) y recorre en sentido antihorario.

## Perforaciones (BO)

Una línea por perforación: cara, x, y, diámetro, profundidad 0 (pasante). Se incluyen todas las perforaciones, las que usted escribió y las que hicieron las conexiones. Una perforación que atraviesa las paredes laterales de un HSS rectangular se escribe dos veces, una en v y otra en h.

## Caras y coordenadas

Cada perfil se coloca como lo dibuja la figura de posiciones de perfiles de la norma (DSTV 1998, p. 7): x a lo largo de la pieza, Y a través, Z hacia arriba desde la cara trasera, con el punto cero en la esquina exterior. DetailCraft nunca refleja una pieza para ajustarla a la figura.

| Cara | Sección I | Canal | Ángulo | HSS rectangular | Placa |
|---|---|---|---|---|---|
| v | Alma, de frente | Alma, vista desde el lado de las puntas de los patines | El ala a lo largo de u de la pieza | Pared lateral en −u | La cara de la placa |
| h | | | | Pared lateral en +u | |
| o | Patín superior | Patín **inferior** | | Pared superior | |
| u | Patín inferior | Patín **superior** | El ala a lo largo de v de la pieza | Pared inferior | |

- **x** corre a lo largo de la pieza desde su inicio de corte.
- **Secciones I y HSS rectangulares:** y en el alma o en las paredes laterales se mide desde la cara inferior del perfil; y en un patín o en las paredes superior e inferior se mide desde su borde del lado trasero (el lado +u de la pieza).
- **Canales:** se apoyan sobre su espalda con las puntas hacia arriba, como en la figura de la norma. Así, y en el alma corre desde la cara exterior del patín superior hacia abajo; el patín superior es la cara u y el inferior la cara o; y y en un patín corre desde la espalda del alma hacia la punta.
- **Ángulos:** y en cada ala desde el talón.
- **Tes:** código de perfil T; altura d, ancho del patín bf, espesor del patín tf, espesor del alma tw. El alma es la cara u, con y desde la cara exterior del patín hacia abajo; el patín es la cara v, con y desde su borde del lado trasero. Revise una pieza en su máquina antes de una serie.
- **Placas:** y desde el borde −u de la placa.

**Tubos HSS rectangulares:** una perforación en el costado se escribe en ambas caras, v y h, salvo que pase por una sola pared (una [placa de larguero](topic:purlin-cleats) en la pared cercana): entonces va en la cara de esa pared.

**Perforaciones alargadas** son filas BO con la letra l después de la profundidad, y luego tres números: el recorrido a lo largo de x, el recorrido a lo largo de y y un ángulo, en sentido antihorario. x e y de la fila son el centro del primer extremo redondo de la ranura, no su centro, y el diámetro es su ancho. No todas las máquinas cortan ranuras: consúltelo con su taller antes de enviar el archivo.

Revise cómo su software de máquina interpreta las caras de los canales antes de cortar: algunos programas los voltean al revés.

## No se escribe

La lista de lo que se deja fuera, y de las piezas que se quedan sin archivo, está en [Enviar archivos NC al taller](topic:nc-export#what-is-not-written). El diámetro grande y el ángulo de un avellanado se escriben solo como texto de cabecera; véase [Preparación de bordes para soldar](topic:weld-preparation). La marca de pieza (SI) y los contornos de las placas soldadas a un perfil I (KO) sí se escriben.
