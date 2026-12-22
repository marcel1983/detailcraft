---
title: Enviar archivos NC al taller
summary: Exporte los archivos NC DSTV de cada marca de pieza (perfiles en I, en U y en T, cantoneras, HSS y placas), comprimidos en zip, y compruébelos antes de que lleguen a una máquina.
keywords: nc, nc1, dstv, cnc, máquina, línea de vigas, línea de taladrado, corte de placas, exportar, fabricación, zip
from: 3007faec
---

DetailCraft escribe un archivo NC DSTV (`.nc1`) por cada marca de pieza, para perfiles en I, en U y en T, cantoneras, HSS rectangulares y redondos, y placas, y los reúne en un zip. Las líneas de vigas y las máquinas de placas leen estos archivos para serrar, taladrar y cortar.

## Exportar

1. Vacíe primero la pestaña {{ui:Problemas}}: una conexión que no se pudo construir no añade agujeros.
2. Guarde el modelo ({{key:Mod+S}}), para que los archivos NC coincidan con un modelo guardado.
3. Elija {{ui:Archivos NC}} en el grupo {{ui:Salida}}.
4. El navegador descarga `<name> NC.zip`. La barra de estado indica cuántos archivos contiene y muestra las marcas que no ha escrito ([Qué no se escribe](topic:nc-export#what-is-not-written)).

Dentro del zip, cada archivo lleva el nombre de su marca de pieza: `b1.nc1`, `c1.nc1`, `p1.nc1` … El zip no está comprimido y se abre con cualquier utilidad de zip.

Cuando la lista de corte empalma piezas, el zip incluye también un archivo por cada tramo que cortar, desde `TR-01.nc1`, y una tabla que dice dónde va cada uno ([Empalmar piezas para comprar menos barras](topic:cut-list#splice-pieces-to-buy-fewer-bars)).

Si el modelo no tiene piezas, la barra de estado lo indica.

## Qué contiene cada archivo

- **Cabecera (ST):** el nombre del modelo como pedido, la marca de pieza como plano y pieza, la fase de la pieza, la calidad del acero, la cantidad, el perfil y sus dimensiones, la masa por metro y la superficie de pintura por metro. Los cortes de sierra son a escuadra, salvo en los extremos de un perfil en I cortados en ángulo: ahí la cabecera lleva los ángulos del corte.
- **Contornos exteriores (AK):** el alma con los recortes practicados, y cada ala acortada donde un recorte la elimina. Una placa con contorno propio lleva su contorno real, y sus huecos como contornos interiores (IK).
- **Agujeros (BO):** cada agujero con su cara, posición y diámetro, incluidos los hechos por las uniones. Un agujero alargado lleva el recorrido y la dirección de la ranura.
- **Marca de pieza (SI):** la marca de pieza, de 10 mm de alto, en la cara frontal (el alma de un perfil I, la cara de una chapa), donde queda sobre el acero y libre de agujeros y de contornos marcados, indicada para que gire con la pieza. Una pieza sin un sitio así no lleva marca, y la barra de estado la muestra.
- **Contornos marcados (KO):** en un perfil I, dónde va cada chapa soldada a él: en el alma, por delante o por detrás, o en la cara exterior de un ala. Es la huella de una chapa que está de canto sobre él, como un rigidizador, y el contorno real de una que se apoya plana, cortado en los bordes de la cara. Un contorno cerrado para cada una, para que la máquina lo marque. Cuando no todas las piezas con la misma marca llevan sus chapas en los mismos sitios, el archivo que comparten no lleva ninguno de estos contornos, y la barra de estado muestra la marca: coloque esas chapas según los planos de conjunto.

Campo por campo, con las reglas de caras y coordenadas: [Campos del archivo NC](topic:nc1-fields).

## Qué no se escribe

- Algunas piezas se quedan **sin archivo NC**; la barra de estado muestra sus marcas. Son un tubo con ranuras cortadas en sus paredes, un tubo redondo con agujeros, una cantonera o un tubo redondo con recorte, una C o Z conformada en frío (el archivo no tiene sitio para sus labios ni su radio de pliegue), una pieza con un taladro donde su perfil no tiene acero (uno del ala inferior que quedó en una viga que pasó a ser una T), y cualquier pieza que no sea un perfil en I con un extremo cortado en ángulo o cortado para asentar sobre otro tubo. La rejilla tampoco lo lleva: se compra a medida.
- Contornos marcados en lo que no sea un perfil en I.
- Las preparaciones de borde y los avellanados van en parte como texto. La preparación de bordes para soldar de una placa se escribe con el ángulo y la distancia de la norma y como texto de cabecera; un agujero avellanado es un agujero simple con una línea de texto en la cabecera ([Preparación de bordes para soldar](topic:weld-preparation)).
- Los plegados y el curvado como forma: una placa plegada se escribe plana y una barra curvada se escribe recta, con los plegados o el radio como texto de cabecera.

## Comprobar antes de mecanizar

Los archivos NC de DetailCraft son verificados por su propio conjunto de pruebas, pero no se han ejecutado en las máquinas de su taller.

1. Abra los archivos en el visor NC de su taller o en el software de la máquina y compárelos con los planos de taller.
2. Compruebe una pieza de cada tipo en la máquina antes de lanzar un lote.
3. Compruebe cómo su software interpreta las coordenadas y de las alas y las caras de los perfiles en U. DetailCraft mide la y de las alas desde el borde posterior y coloca los perfiles en U sobre su espalda, como lo dibuja la norma (consulte [Campos del archivo NC](topic:nc1-fields#faces-and-coordinates)).
