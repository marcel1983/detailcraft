---
title: Extremos cortados a plomo o en ángulo
summary: Corte el extremo de un miembro a plomo, o en ángulo en el plano del alma, a través de los patines o ambos a la vez, y véalo en los planos, el archivo NC y el archivo IFC.
section: tasks
order: 46
keywords: corte de extremo, corte a plomo, corte en bisel, corte sesgado, corte en ángulo, corte compuesto, inglete, corte de sierra, viga inclinada, par, despatín
from: 3946c3d3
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

## Dónde aparece

- **Plano de taller:** el extremo tal como se corta, con la distancia de cada esquina al extremo de la pieza. Con un ángulo a través de los patines hay también una vista desde arriba. Una nota da los dos ángulos y las esquinas.
- **Plano de ensamblaje:** la misma nota.
- **Archivo NC (DSTV):** los ángulos de sierra, en perfiles en I. Otras secciones con un extremo cortado se rechazan con el motivo; envíe el plano en su lugar.
- **IFC:** sale como un recorte, y los extremos cortados de un archivo que importe vuelven como estos cortes.
- La [revisión de interferencias](topic:clash-check) ve el extremo tal como se corta, y propone un corte a plomo donde el extremo a escuadra de una viga inclinada pasa de su placa de extremo.

## Conviene saber

- La longitud de una pieza es total, desde su punto más largo. Los pesos cuentan la pieza sin cortar.
- Con un extremo a plomo, una placa de cortante o unas placas de patín mantienen la misma holgura en todo el peralte de la viga.
- Una conexión a inglete, o una placa de extremo en una viga sesgada, corta el extremo en su propio plano, y ese corte cuenta.
- Un corte que solo quita una esquina no se hace así: use un [despatín](topic:holes-and-copes) donde quepa.
