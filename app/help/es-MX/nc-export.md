---
title: Enviar archivos NC al taller
summary: Exporte los archivos NC DSTV de cada marca de pieza (secciones I, canales, ángulos, tes, HSS, placas), comprimidos en un ZIP, y revíselos antes de que lleguen a una máquina.
keywords: nc, nc1, dstv, cnc, máquina, línea de vigas, línea de taladrado, corte de placas, exportar, fabricación, zip
from: 3007faec
---

DetailCraft escribe un archivo NC DSTV (`.nc1`) por cada marca de pieza, para secciones I, canales, ángulos, tes, HSS rectangulares y redondas, y placas, y los agrupa en un ZIP. Las líneas de vigas y las máquinas de placas leen estos archivos para aserrar, taladrar y cortar.

## Exportar

1. Primero limpie la pestaña {{ui:Problemas}}: una conexión que no se pudo construir no agrega perforaciones.
2. Guarde el modelo ({{key:Mod+S}}), para que los archivos NC coincidan con un modelo guardado.
3. Elija {{ui:Archivos NC}} en el grupo {{ui:Salida}}.
4. El navegador descarga `<nombre> NC.zip`. La barra de estado indica cuántos archivos contiene y enumera las marcas que no escribió ([Qué no se escribe](topic:nc-export#what-is-not-written)).

Dentro del ZIP, cada archivo se nombra según su marca de pieza: `b1.nc1`, `c1.nc1`, `p1.nc1` … El ZIP no está comprimido y se abre con cualquier programa para archivos ZIP.

Cuando la lista de corte empalma piezas, el zip trae también un archivo por cada tramo a cortar, desde `TR-01.nc1`, y una tabla que dice dónde va cada uno ([Empalmar piezas para comprar menos barras](topic:cut-list#splice-pieces-to-buy-fewer-bars)).

Si el modelo no tiene piezas, la barra de estado lo indica.

## Qué contiene cada archivo

- **Encabezado (ST):** el nombre del modelo como pedido, la marca de pieza como dibujo y pieza, la fase de la pieza, el grado del acero, la cantidad, el perfil y sus dimensiones, la masa por metro y la superficie de pintura por metro. Los cortes de sierra son a escuadra, salvo en los extremos de un perfil I cortados en ángulo: ahí el encabezado lleva los ángulos del corte.
- **Contornos exteriores (AK):** el contorno del alma con los recortes ya retirados, y el contorno de cada patín acortado donde un recorte lo elimina. Una placa con contorno propio lleva su contorno real, y sus huecos como contornos interiores (IK).
- **Perforaciones (BO):** cada perforación con su cara, posición y diámetro, incluidas las hechas por las conexiones. Una perforación alargada lleva el recorrido y la dirección de la ranura.
- **Marca de pieza (SI):** la marca de pieza, de 10 mm de alto, en la cara del frente (el alma de un perfil I, la cara de una placa), donde queda sobre el acero y libre de perforaciones y de contornos marcados, indicada para que gire con la pieza. Una pieza sin un lugar así no lleva marca, y la barra de estado la enumera.
- **Contornos marcados (KO):** en un perfil I, dónde va cada placa soldada a él: en el alma, por el frente o por detrás, o en la cara exterior de un patín. Es la huella de una placa que está de canto sobre él, como un rigidizador, y el contorno real de una que se apoya plana, cortado en los bordes de la cara. Un contorno cerrado para cada una, para que la máquina lo marque. Cuando no todas las piezas con la misma marca llevan sus placas en los mismos lugares, el archivo que comparten no lleva ninguno de estos contornos, y la barra de estado enumera la marca: coloque esas placas según los planos de ensamble.

Campo por campo, con las reglas de caras y coordenadas: [Campos del archivo NC](topic:nc1-fields).

## Qué no se escribe

- Algunas piezas se quedan **sin archivo NC**; la barra de estado enumera sus marcas. Son un tubo con ranuras cortadas en sus paredes, un tubo redondo con perforaciones, un ángulo o un tubo redondo con un recorte, una C o Z formada en frío (el archivo no tiene lugar para sus labios ni su radio de doblez), una pieza con una perforación donde su perfil no tiene acero (una del patín inferior que quedó en una viga que pasó a ser te), y cualquier pieza que no sea un perfil I con un extremo cortado en ángulo o cortado para asentar sobre otro tubo. La rejilla tampoco lo lleva: se compra a medida.
- Contornos marcados en lo que no sea un perfil I.
- Las preparaciones de borde y los avellanados van en parte como texto. La preparación de bordes para soldar de una placa se escribe con el ángulo y la distancia de la norma y como texto de cabecera; un agujero avellanado es un agujero simple con una línea de texto en la cabecera ([Preparación de bordes para soldar](topic:weld-preparation)).
- Los dobleces y el rolado como forma: una placa doblada se escribe plana y un miembro rolado se escribe recto, con los dobleces o el radio como texto de cabecera.

## Revise antes de maquinar

Los archivos NC de DetailCraft son verificados por su propio conjunto de pruebas, pero no se han ejecutado en las máquinas de su taller.

1. Abra los archivos en el visor NC de su taller o en el software de la máquina y compárelos con los planos de taller.
2. Revise una pieza de cada tipo en la máquina antes de correr un lote.
3. Revise cómo su software interpreta las coordenadas y de los patines y las caras de los canales: DetailCraft mide la y de los patines desde el borde trasero, y acuesta los canales sobre su espalda como lo dibuja la norma (vea [Campos del archivo NC](topic:nc1-fields#faces-and-coordinates)).
