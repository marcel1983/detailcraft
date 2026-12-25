---
title: Seguir la producción
summary: Marque qué está cortado, soldado, pintado, embarcado y montado, pieza por pieza, véalo en color, haga lotes para el taller y lea la tabla que el taller llena.
keywords: producción, estado, etapa, avance, cortado, armado, soldado, pintado, inspeccionado, embarcado, recibido, montado, seguimiento, historial, lote, orden de trabajo, tabla para el taller, csv, hoja de cálculo, etiqueta, código qr, escanear
from: 277efc28
---

La pestaña {{ui:Producción}} guarda lo que se le ha hecho a cada pieza. Una pieza es un ensamble en obra: una viga con sus placas, o una pieza suelta. Ábrala con {{ui:Producción…}} en el menú {{ui:Más}} del grupo {{ui:Salida}}.

Para congelar lo que va al taller, con sus marcas, cantidades, planos, listas y archivos NC, presione {{ui:Enviar a producción…}} en {{ui:Envíos}} ([Enviar a producción](topic:send-to-production)).

## Marcar lo hecho

1. En {{ui:Estado}}, señale las marcas en la tabla, o seleccione las piezas en el modelo y elija {{ui:Seleccionadas en el modelo}} en {{ui:Piezas}}.
2. Elija la {{ui:Etapa}}. Para marcar solo algunas, escriba {{ui:Cuántas de cada una}}: por ejemplo, 3 de 5 cortadas. Primero se toman las más cercanas al primer eje que todavía no tienen la etapa.
3. Revise la fecha, la persona y la nota, y presione {{ui:Marcar hecho}}.

{{ui:También las etapas anteriores}} marca también las de antes. {{ui:Quitar la marca}} quita una etapa. No se borra nada: haga clic en una marca para ver su historial, con cada fecha, persona y nota.

{{ui:Marcar como emitido lo que dicen los planos}} marca como emitidas las piezas cuyo plano de ensamble ya [emitió](topic:drawings#issue-drawings-and-revisions).

## Sus propias etapas

{{ui:Etapas}}… abre la lista: diez para empezar, de {{ui:Dibujado}} a {{ui:Montado}}. Cámbieles el nombre, el orden y el color, agregue las suyas (galvanizado, por ejemplo) o borre las que no use. Una etapa que tiene algo marcado no se puede borrar.

## Verlo

- {{ui:Colorear el modelo por etapa}} da a cada pieza el color de la última etapa que tiene, con una leyenda. Es solo para la pantalla: los planos y los archivos no cambian.
- {{ui:Totales por}} fase, lote o tipo da las piezas y el peso en cada etapa.
- {{ui:Etapa}} muestra solo las piezas que están en una etapa, o a las que les falta.

## Cuando algo cambia después de marcarlo

DetailCraft no pasa una etapa en silencio. Estos casos van a la lista {{ui:Por revisar}} y a la pestaña {{ui:Problemas}}, y no se cuentan como hechos hasta que usted decida:

| Qué pasó | Qué puede decir |
|---|---|
| La pieza cambió: otro perfil, largo, agujero o placa | {{ui:Sigue bien}}, {{ui:Quitar}} o {{ui:Pasar a otra pieza}} |
| Cambió su marca: el acero es el mismo, la marca pintada en él no | {{ui:Sigue bien}} o {{ui:Quitar}} |
| Su plano se emitió otra vez con una revisión nueva | {{ui:Sigue bien}} o {{ui:Quitar}} |
| La pieza ya no está en el modelo, o ahora está soldada a otra | {{ui:Pasar a otra pieza}} o {{ui:Quitar de la lista}} |

{{ui:Pasar a otra pieza}} pasa el acero ya hecho a una pieza igual que no tiene nada hecho. Usted ve a cuál, y puede elegir otra.

:::tip
Las marcas cambian de número cuando cambia el modelo. Emita los planos o presione {{ui:Fijar todas las marcas}} antes de que el taller empiece ([Conservar las marcas de lo emitido](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
:::

## Al comparar o volver a una versión

[Al comparar](topic:versions-and-compare#see-what-was-already-made) se dice qué piezas cambiadas ya estaban cortadas, pintadas o enviadas. Recuperar una versión no toca lo que se guarda aquí: lo que el taller hizo queda hecho, y las piezas que entonces son otras pasan a {{ui:Por revisar}}.

## Hacer lotes

Un lote es un grupo de ensambles que el taller hace juntos. En {{ui:Lotes}}, presione {{ui:Lote nuevo}}…:

- {{ui:Por fase, tipo o zona}}: fases, tipos, entre ejes, entre niveles. Una pieza está en una zona cuando su centro lo está.
- {{ui:Las seleccionadas en el modelo}}: las piezas que usted seleccionó.

Una pieza que está en otro lote se queda ahí. La pestaña dice qué piezas no tienen lote, o están en dos. Cuando cambia el modelo, un lote hecho por regla le dice qué entraría y qué saldría; solo cambia cuando usted presiona {{ui:Actualizar por su regla}}….

Cada lote tiene sus propios archivos:

- {{ui:Listas (Excel)}}: piezas, ensambles, pernos, soldaduras, barras para comprar y cortar, y placas, solo de este lote. Los pernos de obra de una unión van con la pieza que se atornilla, una sola vez.
- {{ui:Archivos CNC}}: un archivo por marca de pieza, con la cantidad del lote.
- {{ui:Planos (PDF)}}: los planos de sus marcas. La cantidad en un plano es la de toda la obra; las listas tienen la del lote.

## Una tabla que el taller puede llenar

Un taller sin DetailCraft puede llevar el estado en una hoja de cálculo.

1. En {{ui:Tabla y etiquetas}}, presione {{ui:Guardar en Excel}} o {{ui:Guardar en CSV}}. Hay una fila por marca y una columna por etapa.
2. En cada columna de etapa, el taller escribe cuántas piezas de esa marca están hechas **en total**, no cuántas más. Una celda vacía no dice nada.
3. Presione {{ui:Leer una tabla}}… y elija el archivo. Verá qué hay de nuevo y qué filas se rechazan, y por qué. Nada cambia hasta que presione {{ui:Pasar al modelo}}.

Una fila se rechaza cuando su marca no está en el modelo, cuando dice más piezas de las que hay, cuando un día no se entiende o puede ser dos (03/04/2026), o cuando la pieza cambió desde que se escribió la tabla. Si la tabla dice menos de lo que tiene el modelo, no se quita nada a menos que usted lo señale.

Las columnas pueden ir en cualquier orden, y también se lee una tabla con una fila por etapa (marca, etapa, cantidad).

## Etiquetas

{{ui:Etiquetas (PDF)}} da una etiqueta por pieza, en papel de etiquetas de 100 x 50, 100 x 70 o 70 x 40 mm, o diez por hoja. Lleva la marca, la pieza, su peso, su lote y su carga, y un código QR. Un lector de códigos que funciona como teclado encuentra la pieza cuando lee la etiqueta en {{ui:Buscar una marca}}.

## Conviene saber

- Solo se sigue el acero. El concreto, la varilla y los pernos sueltos no tienen etapas.
- Las etapas no van en los archivos IFC ni CNC, y no cambian la referencia del modelo de un plano.
- En una [sesión TeamWork](topic:work-live), todos ven lo que marca cada uno.
- Un modelo con etapas, lotes o cargas se guarda en el formato de archivo 12, que un DetailCraft anterior no puede abrir. Una copia guardada con {{ui:Guardar para 0.10}} va sin ellos.
- Las placas se pueden marcar como cortadas por lámina: [Acomodar placas en láminas para corte](topic:plate-nesting).
- Qué va en cada camión: [Cargar camiones y hacer listas de embarque](topic:truck-loads).
