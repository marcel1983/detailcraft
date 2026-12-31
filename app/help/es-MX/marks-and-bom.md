---
title: Revisar marcas y la lista de materiales
summary: Lea las marcas de pieza y de ensamble que DetailCraft asigna a cada pieza, revise la lista de materiales y descárguela como CSV.
keywords: marcas, numeración, marca de pieza, marca de ensamble, marca de pieza, lista de materiales, bom, lista de materiales, pesos, lista de pernos, csv, numeración
from: f47b5e02
---

DetailCraft marca el modelo por sí mismo. No hay nada que ejecutar: después de cada cambio determina qué piezas son el mismo elemento de acero y les asigna una sola marca. Para otros prefijos, números o series, [defina sus propias reglas de marcas](topic:set-mark-rules).

## Dónde se muestran las marcas

- La lista {{ui:Marcas de pieza}} del panel {{ui:Modelo}}: cada marca con su perfil, longitud y cantidad. Haga clic en una para seleccionar la primera pieza con esa marca.
- El panel {{ui:Propiedades}} de un miembro seleccionado (y la lista **Marcas de pieza** en el panel izquierdo): {{ui:Marca de pieza}} y {{ui:Ensamble}}. El encabezado del panel también muestra la marca, por ejemplo «Viga b1».
- La pestaña {{ui:Lista de materiales}}, el CSV, los nombres de los archivos NC, los planos de taller y la exportación IFC (como etiqueta de cada elemento).

## Cómo se marcan las piezas

- **Marcas de pieza:** c para columnas, b para vigas, br para contraventeos, st para zancas de escalera, p para placas (incluidas las placas de extremo y las placas base), a para ángulos de alma, hr para barandales, ld para escaleras marinas. Después, un número: c1, c2, b1, p1 … Cuando las piezas están en más de una fase, primero va el número de fase, por ejemplo 2-b1.
- **Marcas de ensamble:** C, B, BR, ST, HR, LD o P. Un ensamble es un miembro principal, las placas soldadas a él y lo que va soldado a esas placas, como una viga con sus dos placas de extremo, o una columna con su placa base.
- Dos piezas comparten marca cuando tienen el mismo perfil, material y longitud de corte, y los mismos agujeros, ranuras, recortes, cortes de extremo, dobleces y preparación para soldar, aunque una esté girada de extremo a extremo o boca abajo respecto a la otra.
- La numeración sigue este orden: primero columnas, después vigas, contraventeos, zancas de escalera y placas; dentro de cada grupo, por nombre de perfil y luego de mayor a menor longitud.

Las reglas completas, incluido qué giros cuentan para canales y ángulos, están en [Reglas de marcado](topic:mark-rules).

:::warning
Hasta que una marca se fija, puede cambiar: agregar una pieza, cambiar un perfil o agregar un agujero puede cambiar b3 a b4. Las marcas se fijan cuando emite un plano que las muestra. Si la lista de materiales, los archivos NC o los planos de taller salen de su oficina antes de eso, elija {{ui:Fijar todas las marcas}} primero.
:::

## Conservar las marcas de lo que emitió

Emitir una hoja ([Emitir planos y revisiones](topic:drawings#issue-drawings-and-revisions)) conserva las marcas de los ensamblajes, piezas y zapatas que muestra. {{ui:Fijar todas las marcas}}, en la parte superior de la pestaña {{ui:Lista de materiales}}, conserva todas las marcas del modelo a la vez. La línea junto a él dice cuántas están fijadas.

- Una marca fijada permanece con su pieza pase lo que pase. Las piezas nuevas y cambiadas toman números que nadie ha tenido.
- Cuando se cambian todas las piezas con una marca fijada, la marca permanece: es una revisión de ese plano, y una hoja emitida dice que cambió desde su última emisión: un plano de ensamblaje, y también un plano de pieza una vez emitido ([Emitir un plano de pieza](topic:shop-drawings#issue-a-part-drawing)). Reemítalo y envíelo de nuevo al taller.
- Cuando solo se cambian algunas, esas toman una marca nueva y las demás conservan la suya.
- Las piezas iguales en acero pero con pernos de otro grado, diámetro o largo puestos en taller reciben marcas de ensamble distintas. Si esa marca ya estaba emitida, se queda en todas (también en un proyecto hecho antes de esta versión, en cuanto se emitió una planta, un detalle o un plano de pieza) y {{ui:Problemas}} lo dice: {{ui:Planos}}, {{ui:Ver qué cambia…}}, {{ui:Darles su propia marca}} la divide. Los pernos que se ponen en obra nunca dividen una marca; el plano los lista por lugar.
- Los ensambles que solo difieren en una soldadura tenían una misma marca antes de que DetailCraft comparara las soldaduras. Si esa marca está conservada, se queda con la mayoría de sus piezas y las demás toman una nueva: revise las soldaduras de ese plano y emítalo de nuevo.
- El número de una pieza eliminada no se vuelve a usar.
- {{ui:Renumerar todo}} deja ir las marcas fijadas. Úselo solo antes de que algo haya ido al taller: un plano emitido puede entonces nombrar otra pieza. Deshacer las devuelve.

Las hojas emitidas en una versión de DetailCraft sin marcas fijadas conservan las suyas desde su próxima emisión, o con {{ui:Fijar todas las marcas}}.

Una marca fijada no cierra su cantidad: una pieza igual agregada después toma la misma marca. Para cerrar juntas las marcas y las cantidades, y que ni {{ui:Renumerar todo}} las cambie, [envíe las piezas a producción](topic:send-to-production).

## Lea la lista de materiales

Abra la pestaña {{ui:Lista de materiales}} en la parte inferior. Tiene tres tablas.

**Piezas**, con el peso total de acero en el encabezado:

| Columna | Significado |
|---|---|
| Marca de pieza | Haga clic para seleccionar la primera pieza con esta marca |
| Tipo | viga, columna, contraviento, zanca o placa |
| Perfil | Por ejemplo W16x26 o PL20x180 |
| Material | El grado que definió |
| Longitud (mm) | Longitud de corte, después de las conexiones |
| Cantidad | Cuántas hay |
| Peso unitario (kg) | Masa del perfil por metro × longitud |
| Peso total (kg) | Peso unitario × cantidad |

La última fila muestra la cantidad y el peso totales.

Cuando una viga lleva [contraflecha](topic:place-members#camber-a-beam), la tabla de piezas tiene una columna más con ella.

**Ensambles:** cada marca de ensamble, su pieza principal, todas sus piezas (por ejemplo «b1 + p1 + p1»), cantidad, peso unitario y peso total.

**Pernos y varillas de anclaje:** agrupados por tipo, diámetro, longitud y grado, con su cantidad, y después sus tuercas y rondanas por diámetro y grado. Se cuentan como están en el modelo: una tuerca y una rondana en todo perno de una conexión o de una escalera y en toda ancla, sin rondana redonda bajo una rondana de placa. Un perno que usted coloque suelto aparece sin ellas, porque el modelo no dice qué sujeta. La última columna es un peso estimado, para pernos A325 y A490 en pulgadas, según la tabla 7-18 del Manual de construcción en acero de AISC, 15.ª edición (el del perno incluye su tuerca). Los demás pernos y las anclas no tienen peso, y una línea bajo la tabla dice cuántos son. Los pernos de cortante también están aquí, los de taller aparte de los de obra, con el peso de su vástago y su cabeza.

:::note
Al inicio los pesos son brutos: no se descuentan los agujeros ni los recortes. Una línea sobre la tabla dice qué peso se muestra. Para pesos netos, junto a los brutos o en su lugar, use {{ui:Pesos en las listas y los planos}} en la [configuración de DetailCraft](topic:settings#drawings). Los pernos, tuercas, rondanas y soldaduras no están incluidos en el peso del acero. Los pernos de cortante soldados en taller cuentan en el peso de su ensamble, no en el de la pieza.
:::

## Pernos en obra por lugar

{{ui:Pernos en obra por lugar…}}, en el menú {{ui:Más}} de {{ui:Salida}} y junto a la lista de pernos, es para la cuadrilla que monta el acero. Tiene dos listas:

- **Por enviar, por medida:** cuántos pernos, anclas, tuercas y rondanas de cada medida tiene el modelo, cuántos de repuesto y cuántos enviar.
- **Pernos en obra, por lugar:** un renglón por cada unión y medida, con el nivel, el lugar en los ejes, las marcas de las piezas que une, cómo se aprietan cuando el modelo lo dice, y cuántos son. Las anclas van al final.

Escriba el repuesto, un porcentaje entero de 0 a 20; es 2 mientras no lo cambie, y el proyecto lo guarda. Es la misma cifra que el repuesto de los planos de ensamble. Se redondea hacia arriba una sola vez sobre todos los pernos de una medida: 25 uniones con 4 pernos cada una llevan 102, no 125.

Cada perno está en la lista una sola vez. El que sujeta una viga a cada lado de una trabe va con las tres marcas. Los pernos que se colocan en taller no están en la lista, y una línea dice cuántos son. Un perno de un marco o uno que usted coloca suelto no tiene tuerca ni rondana en el modelo: una línea dice cuántos son, para que las agregue antes de pedir.

Donde el proyecto no tiene ningún nivel a 300 mm o menos de una unión, la lista da la altura de la unión. Guárdela en PDF, Excel o CSV. Para elegir usted las columnas, parta de {{ui:Pernos en obra por unión}} en [Listas con su propio formato](topic:own-reports).

## Descárguela

Elija {{ui:Descargar CSV}} en la pestaña, o {{ui:Materiales}} en el grupo {{ui:Salida}}. El archivo `<name> BOM.csv` contiene las tres tablas una tras otra, cada una bajo su título, con una línea en blanco entre ellas, y notas que dicen qué pesos son. Se abre en cualquier programa de hojas de cálculo.

{{ui:Excel, todas las listas}}, al lado, guarda un libro, `<name> listas.xlsx`, con cada lista en su hoja: piezas, ensambles, pernos, el reporte de peso por fase, soldaduras, la lista de corte, las placas por cortar y, cuando sus reglas de marcas lo piden, cada pieza en obra; después los pernos en obra por lugar y cuántos enviar, con los números como números y las notas en la última hoja. En pies y pulgadas, las longitudes van en pulgadas decimales.

Para una lista con sus propias columnas, orden, totales y hoja, vea [Listas con su propio formato](topic:own-reports).

## Listas, planos y archivos de una parte de la obra {#lists-drawings-and-files-of-a-part-of-the-job}

{{ui:Sacar información}} hace las listas, planos, archivos NC e IFC de todo, de lo seleccionado, de una fase o de un nivel. Está en {{ui:Más}} de {{ui:Salida}}.

1. Elija de qué. Una columna cuenta en el nivel donde empieza; una viga, en el nivel de su cara superior.
2. Mire al lado qué entra. Se nombran las conexiones que tienen un lado fuera.
3. Elija qué hacer. La ventana sigue abierta, así que puede hacer varios.

Las marcas son las de toda la obra. Las cantidades son solo de lo que entra, menos en los planos: cada uno conserva el número y la cantidad que tiene en toda la obra.

## Revise antes de enviar

1. Abra la pestaña {{ui:Problemas}} y resuelva cada línea. Una conexión que no pudo construirse no agrega placas, agujeros ni pernos, así que la lista de materiales quedaría incompleta.
2. Busque marcas que no esperaba. Dos vigas que cree iguales pero con marcas distintas suelen diferir en un agujero, un recorte o una longitud de corte; seleccione cada una y compárelas.
3. Guarde el modelo y haga todas las exportaciones a partir de ese estado guardado.
