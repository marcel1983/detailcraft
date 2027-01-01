---
title: Enviar archivos NC al taller
summary: Exporte los archivos NC DSTV de cada marca de pieza (secciones I, canales, ángulos, tes, HSS, placas), comprimidos en un ZIP, y revíselos antes de que lleguen a una máquina.
keywords: nc, nc1, dstv, cnc, máquina, línea de vigas, línea de taladrado, corte de placas, exportar, fabricación, zip
from: b737ee0e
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

## Revisar cada archivo y elegir qué acepta una máquina

En {{ui:Salida}} › {{ui:Más}} elija {{ui:Revisar archivos NC…}}. Se abre en la pieza seleccionada. La lista de la izquierda tiene todas las marcas de pieza: un punto verde tiene su archivo, un cuadro amarillo tiene algo que revisar, un aro vacío no tiene archivo, y se dice el motivo. Tampoco lo tiene una pieza corta cuyos extremos inclinados se encuentran: su contorno se cruzaría consigo mismo.

- **La imagen** se dibuja solo con el texto del archivo, no con el modelo: el contorno de cada cara, perforaciones, aberturas, marcas, biseles y líneas de doblez. {{ui:Inicio}} y {{ui:Fin}} amplían los extremos de una pieza larga.
- **La lista de abajo** dice qué lleva el archivo, compara sus perforaciones y su longitud con la pieza, y dice qué queda para el plano de taller.
- {{ui:Guardar su DXF}} guarda una placa a tamaño real, y {{ui:Guardar el tubo desarrollado en DXF}} un tubo redondo, para cortarlo plano o envolverlo.
- {{ui:Ver otro archivo NC…}} muestra igual un archivo de otro programa. Nada de él entra al modelo.

{{ui:Qué acepta esta máquina}} tiene las opciones de una máquina. Dele un nombre y elija {{ui:Guardar estas opciones}}: desde entonces {{ui:Archivos NC}} también escribe para esa máquina. Se guardan en esta computadora, no en el modelo.

| Opción | Qué hace |
|---|---|
| {{ui:Dónde van las piezas soldadas}} | Sin marcar, placas sobre vigas y columnas (como siempre), o toda pieza soldada en toda cara plana: una columna en su placa base, una placa de nudo en un tubo |
| {{ui:Se marca con}} | Punzón o trazador (KO), o polvo (PU) |
| {{ui:Marca de pieza sobre el acero (SI)}} | Quítela para una máquina que no puede marcar |
| {{ui:Ranuras, agujeros de acceso para soldar, tubos redondos desarrollados y extremos en ángulo}} | Si se quita, esas piezas se quedan sin archivo y se enumeran |
| {{ui:Canales y Z formados en frío, como sección especial (SO)}} | Si se quita, se quedan sin archivo |
| {{ui:Líneas de doblez de placas dobladas (KA)}} | Normalmente apagada: los dobleces van como texto en el encabezado |
| {{ui:Biseles de soldadura en los extremos de vigas y tubos}} | Normalmente apagada: están solo en los planos |
| {{ui:También los tubos redondos sin cortes, desarrollados}} | Normalmente apagada: un tubo redondo sin nada cortado es un rectángulo, longitud por diámetro |
| {{ui:Un archivo por}} | Cada marca de pieza con su cantidad, o cada pieza con cantidad 1. Con uno por pieza, cada una lleva marcadas sus propias piezas soldadas |
| {{ui:Nombres de archivo}} | Un patrón con palabras entre llaves, como `{order}-{mark}`. Dos archivos nunca reciben el mismo nombre, tampoco cuando solo cambian las mayúsculas; si hubo que cambiar un nombre, se dice. Cuando las [reglas de marcas](topic:set-mark-rules) dan a cada pieza un número de posición y la pieza lleva la marca de su conjunto, el archivo de la pieza B5/2 es `B5-2.nc1` |

{{ui:Como siempre}} devuelve los archivos que DetailCraft siempre escribió; {{ui:Todo lo que el formato puede decir}} enciende todo lo que la norma tiene dónde poner. No todas las máquinas lo leen todo.

## Qué contiene cada archivo

- **Encabezado (ST):** el nombre del modelo como pedido, la marca de pieza como dibujo y pieza, la fase de la pieza, el grado del acero, la cantidad, el perfil y sus dimensiones, la masa por metro y la superficie de pintura por metro. Los cortes de sierra son a escuadra, salvo en los extremos de un perfil I cortados en ángulo: ahí el encabezado lleva los ángulos del corte.
- **Contornos exteriores (AK):** el contorno del alma con los recortes ya retirados, y el contorno de cada patín acortado donde un recorte lo elimina. Una placa con contorno propio lleva su contorno real, y sus huecos como contornos interiores (IK). Las ranuras de un tubo rectangular son muescas y aberturas de las paredes que cortan, un agujero de acceso para soldar es parte del contorno del alma, un corte en radio es un arco en los contornos de los dos patines (con la opción de ranuras y agujeros de acceso activada), y un extremo cortado en ángulo está en los contornos de cualquier sección.
- **Tubos redondos con perforaciones, ranuras o extremos con forma:** el exterior del tubo desarrollado, tan ancho como su perímetro, con la curva de cada extremo y abertura. Una línea del encabezado dice en qué punto de la vuelta se abre.
- **C y Z formadas en frío:** una sección especial (código SO) con su forma dibujada en el archivo (PR), sus perforaciones y un plano por cada extremo cortado en ángulo (SC).
- **Perforaciones (BO):** cada perforación con su cara, posición y diámetro, incluidas las hechas por las conexiones. Una perforación alargada lleva el recorrido y la dirección de la ranura.
- **Marca de pieza (SI):** la marca de pieza, de 10 mm de alto, en la cara del frente (el alma de un perfil I, la cara de una placa), donde queda sobre el acero y libre de perforaciones y de contornos marcados, indicada para que gire con la pieza. Una pieza sin un lugar así no lleva marca, y la barra de estado la enumera.
- **Contornos marcados (KO):** en un perfil I, dónde va cada placa soldada a él: en el alma, por el frente o por detrás, o en la cara exterior de un patín. Es la huella de una placa que está de canto sobre él, como un rigidizador, y el contorno real de una que se apoya plana, cortado en los bordes de la cara. Un contorno cerrado para cada una, para que la máquina lo marque. Cuando no todas las piezas con la misma marca llevan sus placas en los mismos lugares, el archivo que comparten no lleva ninguno de estos contornos, y la barra de estado enumera la marca: coloque esas placas según los planos de ensamble.

Campo por campo, con las reglas de caras y coordenadas: [Campos del archivo NC](topic:nc1-fields).

## Qué no se escribe

- Algunas piezas se quedan **sin archivo NC**; la barra de estado enumera sus marcas, y {{ui:Revisar archivos NC…}} da el motivo de cada una. Son una pieza con una perforación donde no tiene acero (una del patín inferior que quedó en una viga que pasó a ser te, o una que pasa del costado de un tubo redondo); un tubo con una ranura que entra en sus esquinas redondeadas; un corte que termina dentro del espesor de una pared, que deja una pared en dos partes o que atraviesa una pared en ángulo dentro de la pieza; una placa con contorno propio y además un corte de extremo; una C o Z formada en frío con muescas o aberturas; y un tubo rolado con cortes o con un extremo cortado para asentar en otro tubo, cuyos lugares en la barra recta no se calculan. Lo que se compra tampoco lo lleva: la rejilla de cubiertas, peldaños y descansos, que llega a la medida, y piezas como horquillas y joists. Sus marcas aparecen en la barra de estado, aquí y con los archivos DXF de corte. Las muescas en ángulos, canales, tes y tubos, y los cortes que se juntan, van en el contorno de cada pared.
- Una boca de pescado o un extremo en ángulo no lleva el bisel a través de la pared del tubo: el contorno es el del exterior.
- Contornos marcados en lo que no sea un perfil I, salvo que elija {{ui:Toda pieza soldada, en toda cara plana}}. No se marca nada en tubos redondos, en secciones formadas en frío ni en las esquinas redondeadas de un tubo.
- Las preparaciones de borde y los avellanados van en parte como texto. La preparación de bordes para soldar de una placa se escribe con el ángulo y la distancia de la norma y como texto de cabecera; un agujero avellanado es un agujero simple con una línea de texto en la cabecera ([Preparación de bordes para soldar](topic:weld-preparation)).
- El rolado como forma: un miembro rolado se escribe recto, como se corta, con su radio como texto de encabezado, o cada tramo o los datos de su hélice. Una placa doblada se escribe plana, con sus dobleces como texto de encabezado, y como líneas de doblez (KA) si las elige.
- Una pieza con un agujero que no queda completo sobre su acero, o un recorte que no deja nada, escrito por usted o leído de un archivo IFC: no hay archivo NC, plano de taller ni archivo de corte DXF. El que hace una conexión o una escalera se escribe tal como está y aparece en {{ui:Problemas}}. Vea [Agujeros y despatines que no están sobre el acero](topic:holes-and-copes).

## Revise antes de maquinar

Los archivos NC de DetailCraft los lee de vuelta su propio conjunto de pruebas y los compara con el modelo, pero no se han ejecutado en las máquinas de su taller. **Pruebe cada tipo de archivo en la máquina real antes de confiar en él**, sobre todo los más nuevos: tubos desarrollados, agujeros de acceso, secciones especiales, líneas de doblez y biseles.

1. Abra los archivos en el visor NC de su taller o en el software de la máquina y compárelos con los planos de taller.
2. Revise una pieza de cada tipo en la máquina antes de correr un lote.
3. Revise cómo su software interpreta las coordenadas y de los patines y las caras de los canales: DetailCraft mide la y de los patines desde el borde trasero, y acuesta los canales sobre su espalda como lo dibuja la norma (vea [Campos del archivo NC](topic:nc1-fields#faces-and-coordinates)).
