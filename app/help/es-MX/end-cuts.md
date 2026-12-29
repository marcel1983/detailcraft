---
title: Extremos cortados a plomo o en ángulo
summary: Corte el extremo de un miembro a plomo, o en ángulo en el plano del alma, a través de los patines o ambos a la vez, y véalo en los planos, el archivo NC y el archivo IFC.
section: tasks
order: 46
keywords: boca de pescado, tubo contra tubo, plantilla de tubo, corte de boca, entalla de tubo, plantilla, corte de extremo, corte a plomo, corte en bisel, corte sesgado, corte en ángulo, corte compuesto, inglete, corte de sierra, viga inclinada, par, despatín
from: 6925667c
---

Un extremo está a escuadra salvo que usted o una conexión indiquen otra cosa.

## Cortar un extremo

1. Seleccione una viga, una columna o un contraviento.
2. En {{ui:Cortes de extremo}}, en sus propiedades, elija para cada extremo:
   - {{ui:A escuadra}}
   - {{ui:A plomo}}: una cara vertical, para un miembro inclinado contra una columna o una placa vertical. Sigue la pendiente cuando cambia el miembro.
   - {{ui:Con ángulo}}: sus propios ángulos respecto a la escuadra, hasta 75°.

## Las dos direcciones a la vez

Un extremo con ángulo tiene dos números, y los dos se pueden usar juntos para un corte compuesto:

- {{ui:En el plano del alma (°)}}: por encima de 0 la parte superior es el lado más corto; por debajo de 0, la inferior.
- {{ui:A través de los patines (°)}}: por encima de 0 la parte trasera es el lado más corto; por debajo de 0, la delantera. La parte trasera es el lado superior de la vista desde arriba.

Un corte solo quita acero. Su punto más largo se queda donde estaba el extremo a escuadra, o {{ui:Recortar más (mm)}} antes de él.

## Un tubo redondo sobre otro tubo redondo (boca de pescado)

Un tubo redondo que termina sobre otro tubo redondo se corta para asentar en su pared.

1. Dibuje el tubo hasta el eje del otro tubo y selecciónelo.
2. En {{ui:Cortes de extremo}}, elija {{ui:Boca de pescado sobre tubo redondo}} para ese extremo. El corte se ajusta al tubo redondo al que llega el extremo: su diámetro, el ángulo entre los dos, hacia dónde corre y a qué distancia pasan los dos ejes.
3. Escriba una {{ui:Holgura para la soldadura (mm)}} si la quiere. Cambie cualquier número a mano, o elija {{ui:Ajustar al tubo que encuentra}} para tomarlos otra vez del modelo después de mover un tubo.

Los números se guardan en el miembro, así que el corte se conserva si el otro tubo se mueve o se borra; en ese caso, ajústelo de nuevo. Si no hay tubo redondo en ese extremo, escriba usted el diámetro y el ángulo.

- **Vista 3D y revisión de interferencias:** el extremo como queda cortado, en las dos paredes del tubo.
- **Plano de taller:** la elevación muestra los extremos cortados, y debajo está la **plantilla** de cada uno: el corte desenrollado por el exterior del tubo, con su distancia al extremo del tubo cada 15°. 0° es la parte superior de la elevación y 90° el lado que queda hacia usted. Dibujada a 1:1 se puede recortar y enrollar en el tubo; a cualquier otra escala, marque el tubo con las cifras. Una nota dice en qué asienta el extremo y dónde queda su punto más corto.
- **Plantilla a tamaño real:** después del plano de taller del tubo viene una hoja por cada extremo cortado con la plantilla a 1:1, nombrada con la marca de la pieza y T1, T2. Un tubo cuyo perímetro es más ancho que la hoja lleva varias hojas, con una línea para pegarlas una con otra. Imprima al 100%, sin ajustar a la página: cada hoja trae una línea de 100 mm para verificar la impresión. Recorte por la curva y enrolle la banda en el tubo con su borde recto a escuadra y 0° arriba. Un corte más profundo que la hoja no lleva plantilla a tamaño real: elija un papel más grande en [Configuración de DetailCraft](topic:settings), o marque el tubo con las cifras.
- La longitud de la pieza va de punta larga a punta larga.
- Advertencias: un tubo más ancho que el tubo en el que asienta, y una pared que pasa al lado del otro tubo porque los dos están muy separados.

El corte sigue el exterior del tubo que se corta, y el archivo IFC lleva esa forma. Debajo del corte hay dos opciones más:

- {{ui:Cortar el agujero en ese tubo}} hace un agujero redondo en la pared del otro tubo, debajo de este. Es un corte del otro tubo: se queda ahí si este tubo se mueve, y se quita en la lista de ese tubo.
- {{ui:Dar el bisel alrededor del corte}} agrega al plano una nota que da, cada 45° alrededor del tubo, el ángulo entre las dos paredes y la inclinación del corte a través de la pared. El [archivo NC](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) lleva el tubo desenrollado con la curva del corte y sin bisel.

## Un tubo redondo sobre un tubo rectangular

Elija {{ui:Plano, sobre la pared de un tubo rectangular}} para el extremo. El corte se ajusta a la pared a la que llega el tubo, a escuadra o inclinado hasta 75°, y lleva su plantilla, su nota de bisel y su hoja a tamaño real como una boca de pescado. El tubo tiene que asentar en la parte plana de la pared: uno que quedaría en el aire sobre la esquina redondeada se rechaza. {{ui:Ajustar al tubo que encuentra}} lo ajusta de nuevo después de mover un tubo.

## Dónde aparece

- **Plano de taller:** el extremo tal como se corta, con la distancia de cada esquina al extremo de la pieza. Con un ángulo a través de los patines hay también una vista desde arriba. Una nota da los dos ángulos y las esquinas.
- **Plano de ensamblaje:** la misma nota.
- **Archivo NC (DSTV):** los ángulos de sierra en el encabezado, y contornos que siguen el corte, en cualquier sección. Una C o Z formada en frío lleva en su lugar un plano para el corte.
- **IFC:** sale como un recorte, y los extremos cortados de un archivo que importe vuelven como estos cortes.
- La [revisión de interferencias](topic:clash-check) ve el extremo tal como se corta, y propone un corte a plomo donde el extremo a escuadra de una viga inclinada pasa de su placa de extremo.

## Conviene saber

- La longitud de una pieza es total, desde su punto más largo. Los pesos cuentan la pieza sin cortar.
- Con un extremo a plomo, una placa de cortante o unas placas de patín mantienen la misma holgura en todo el peralte de la viga.
- Una conexión a inglete, o una placa de extremo en una viga sesgada, corta el extremo en su propio plano, y ese corte cuenta.
- Un extremo soldado a una placa extrema siempre se corta para asentar en ella: el ángulo que ponga ahí no se usa, y la lista de problemas lo dice.
- Con una conexión de pernos en ese extremo (placa de cortante, ángulos), sus agujeros se miden hasta el corte: a menos de 1.2 diámetros de agujero sale una advertencia, y sobre el corte o fuera de él, un error.
- Una placa base, o unos ángulos soldados al alma, en un extremo cortado en ángulo es un error: la soldadura no encuentra acero.
- Un corte que solo quita una esquina no se hace así: use un [despatín](topic:holes-and-copes) donde quepa.
