---
title: Conexiones propias
summary: Modele un nudo una vez, guárdelo como una conexión propia con los números que quiera cambiar, póngala en muchos nudos de otras medidas y cámbiela en todos a la vez. Sin programar.
keywords: mis conexiones, conexión propia, conexión personalizada, conexión del usuario, guardar nudo, paramétrica, fórmula, condición, números, biblioteca, exportar, importar, desarmar, nudos similares, MYCONN, SAVECONN, TAKEAPART
from: f38d6d33
---

Cuando el programa no tiene una conexión como la que necesita, modélela una vez con placas, pernos y soldaduras sueltas, y guárdela como **conexión propia**. Después se pone en otros nudos y se ajusta a las piezas de cada uno. Cuando la cambia, cambian todos los nudos hechos con ella.

:::warning
No se revisa la resistencia de una conexión propia. Sus planos y listas no dicen que se haya revisado.
:::

## Hacer una

1. Modele el nudo a mano: las placas, sus agujeros, los pernos y las soldaduras.
2. Marque las placas y demás piezas sueltas, y elija {{ui:Conectar}} › {{ui:Guardar como conexión propia…}}. Las piezas que unen se encuentran solas. El mismo comando está en el menú del botón derecho en la vista, en la cinta y en la caja de herramientas. En los menús {{ui:Dibujo clásico}} puede escribir su nombre: `SAVECONN` aquí, y `MYCONN` y `TAKEAPART` para los dos de abajo.
3. Siga los cinco pasos. El dibujo se vuelve a hacer después de cada cambio, con el mismo código que el modelo.
   - {{ui:Piezas}}: nombres, acero, espesor, pernos y soldaduras. Agregue, copie o quite una placa, y diga cuándo una pieza se hace solo en algunos nudos.
   - {{ui:El nudo}}: dónde termina la viga, sus recortes y la mayor pendiente de viga que admite.
   - {{ui:Qué sigue cada pieza}}: qué cara sigue cada lado, y a qué distancia. Las preguntas de arriba dicen lo que no quedó claro en el modelo.
   - {{ui:Números}}: las medidas, con sus nombres. Marque las que se pueden cambiar en cada nudo y póngales un mínimo y un máximo.
   - {{ui:Probar y guardar}}: otros perfiles, los demás lugares del proyecto, y si da el mismo acero que lo que modeló. Si no, se lista cada diferencia.
4. Presione {{ui:Guardar}}. Con la marca {{ui:Ponerla en lugar de lo que se modeló}}, la conexión reemplaza a las piezas sueltas.

También puede empezar con una conexión del programa: seleccione el nudo y presione {{ui:Hacer la mía a partir de esta…}} en {{ui:Propiedades}}.

## Fórmulas

Una casilla acepta un número, o una fórmula que empieza con `=`:

| Escribe | Significa |
|---|---|
| `75` | 75 mm |
| `=beam_d/2` | la mitad del peralte de la viga |
| `=(rows1-1)*step1+70` | tan alta como sus pernos, con 35 mm en cada extremo |

{{ui:Nombres para fórmulas}} lista los nombres que puede usar, con su valor en este nudo. Las fórmulas llevan `+ - * / ( )` y `round` (redondear), `ceil` (hacia arriba), `floor` (hacia abajo) y `abs` (sin signo). Lo que no se puede leer no se acepta: el mensaje dice qué cambiar.

{{ui:Hacerla solo en algunos nudos}} compara dos números. Un asiento con `=beam_d` {{ui:es mayor que}} `400` se hace solo en vigas de más de 400 mm de peralte.

## Ponerla en nudos

1. Marque las piezas, o ninguna para todo el proyecto, y elija {{ui:Conectar}} › {{ui:Mis conexiones…}}.
2. Presione {{ui:Poner en nudos…}}. Los lugares salen agrupados por perfil. Donde no se puede poner, se dice por qué. Donde se puede poner con un aviso, el aviso está ahí antes de ponerla, y un lugar donde dos cosas quedarían en el mismo espacio sale sin marcar.
3. Quite la marca de los que no quiera, elija el lado y presione el botón. Es un solo paso de deshacer.

## Cambiarla

- **En un nudo:** selecciónelo y escriba en {{ui:Números de este nudo}}. Una casilla vacía sigue a la conexión.
- **En varios nudos:** selecciónelos todos; las mismas casillas los cambian juntos.
- **En todos:** presione {{ui:Cambiar la conexión…}}. Antes de guardar, el paso 5 dice cuántos nudos cambian, cuáles conservan un valor propio y cuáles ya no se podrían hacer.

{{ui:Desarmar…}} convierte un nudo otra vez en placas, pernos y soldaduras sueltas. Ya no sigue a la conexión.

La versión 0.10 no tiene conexiones propias. {{ui:Guardar para 0.10}} escribe sus nudos como placas, pernos y soldaduras sueltas. Si un nudo no se puede escribir así, no se guarda la copia y el mensaje dice cuál es.

## Usarla en otros proyectos

En {{ui:Mis conexiones…}}, {{ui:Guardar en esta computadora}} la guarda en este navegador. {{ui:Guardar en un archivo}} hace un archivo que puede enviar, y {{ui:Abrir un archivo…}} trae uno. El archivo de un proyecto siempre lleva las conexiones que usa.

De un archivo de otra persona solo se leen números y nombres. Nada de lo que trae se ejecuta.

## Límites

- Lo que no se puede hacer se rechaza y se dice por qué: un agujero abierto por un borde o un recorte, un perno que choca con acero, una fórmula que da vueltas en círculo. Lo que se puede hacer pero es dudoso sale como aviso.
- Una soldadura va donde se tocan sus dos piezas, a lo largo de una línea o todo alrededor, o por una línea propia si se modeló así.
- Para el extremo de una viga en una columna o en el alma de otra viga, dos piezas extremo con extremo, y el pie o la parte de arriba de una columna. Todavía no para contravientos, vigas sesgadas ni más de dos piezas.
- Todavía no se guardan placas dobladas, bordes biselados ni ranuras en tubos. El mensaje nombra la pieza.
- No se mira la distancia a otro acero cerca del nudo: use la [revisión de choques](topic:clash-check).

Sigue: [Agujeros y recortes](topic:holes-and-copes), [Plantillas de conexión](topic:connection-templates).
