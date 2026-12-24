---
title: Conexiones a momento precalificadas para pórticos sísmicos
summary: Haga las conexiones de viga reducida, placa de extremo extendida, placas de patín atornilladas y patines soldados de AISC 358-22, marque la zona protegida y las soldaduras de demanda crítica, y revíselas renglón por renglón.
keywords: precalificada, sismo, sísmico, AISC 358, AISC 341, pórtico especial, SMF, IMF, sección de viga reducida, RBS, corte en radio, placa de extremo, 4E, 4ES, 8ES, BFP, WUF-W, zona protegida, demanda crítica, zona de panel, columna fuerte
from: f096ea94
---

Algunos pórticos a momento deben doblarse en un sismo sin romperse en las uniones. AISC 358-22 tiene conexiones ya ensayadas para eso, cada una con sus límites. DetailCraft hace seis de ellas, las marca en los planos y las compara con esa norma y con AISC 341-22, renglón por renglón.

:::warning
Ayuda de cálculo. El ingeniero responsable debe revisarla. Un número que falta sale en {{ui:Sin revisar}}, nunca como cumplido, y ningún plano dice que una conexión esté revisada.
:::

## Las seis conexiones

| Conexión | Se hace a partir de | AISC 358-22 |
|---|---|---|
| {{ui:Sección de viga reducida (corte en radio)}} | {{ui:Soldar patines de viga}} | Capítulo 5 |
| {{ui:Cuatro pernos, sin rigidizador (4E)}} | {{ui:Placas de extremo}} | Capítulo 6 |
| {{ui:Cuatro pernos, con rigidizador (4ES)}} | {{ui:Placas de extremo}} | Capítulo 6 |
| {{ui:Ocho pernos, con rigidizador (8ES)}} | {{ui:Placas de extremo}} | Capítulo 6 |
| {{ui:Placas de patín atornilladas}} | {{ui:Placas de patín}} | Capítulo 7 |
| {{ui:Patines y alma soldados}} | {{ui:Soldar patines de viga}} | Capítulo 8 |

La viga es un perfil I a nivel, a escuadra con el **patín** de una columna I.

## Hacer una

1. Seleccione la viga y agregue su conexión normal, según la tabla. Después seleccione esa conexión.
2. En {{ui:Propiedades}}, elíjala en {{ui:Conexión precalificada (AISC 358)}}. Las piezas quedan como están.
3. En {{ui:Revisión de resistencia, AISC 360-22}}, elija el {{ui:Pórtico a momento}} y escriba lo que le dé el ingeniero: {{ui:Luz libre entre columnas}}, {{ui:Cortante de las cargas entre rótulas}}, {{ui:Separación entre arriostramientos}}, {{ui:Fuerza axial Pr de la columna, la mayor}}, y si hay una losa con conectores.
4. Pulse {{ui:Dimensionar según las reglas}}. Calcula placas, pernos, soldaduras, agujeros de acceso, el corte en radio y las placas de la columna, los prueba con la revisión y enumera todo lo que cambió. {{ui:Deshacer}} lo quita todo en un paso.
5. Lea la tabla, {{ui:Sin revisar}} y {{ui:Suposiciones}}. Entregue el {{ui:Informe (PDF)}} al ingeniero.

Si un renglón sigue por encima de 1, el botón lo nombra: una viga de patines esbeltos o una columna demasiado ligera no se arregla con placas. Elija otro perfil u otra conexión.

La luz libre se mide en el modelo cuando los dos extremos de la viga están conectados a columnas. Si usted escribe una, se usa la suya.

## Qué mira la revisión

- **Límites:** grado, peralte, peso y espesor del patín de la viga, peralte de la columna, relación de la luz libre al peralte, esbeltez de patines y almas, separación entre arriostramientos.
- **Geometría:** el corte en radio, las placas, el lugar y el tamaño de los pernos, los agujeros de acceso, las barras de respaldo, las soldaduras que deben ser de penetración completa.
- **Resistencia:** el momento que la rótula de la propia viga lleva a la cara de la columna y, con él, pernos, placas, soldaduras, el patín y el alma de la columna, las placas de continuidad, la zona de panel con sus placas de refuerzo, y la relación entre columnas y vigas.

Cada renglón tiene su sección o ecuación. No necesitan un caso de carga, porque las fuerzas salen de la propia viga. Los casos de carga que usted escriba se siguen revisando con AISC 360-22 en la misma tabla.

## En los planos

- **Zona protegida:** el largo en el extremo de la viga donde no se puede soldar, perforar ni fijar nada. Está marcada en el detalle de obra, en el ensamble de la viga y en su plano de pieza, con una nota.
- **DC** en la cola de un símbolo de soldadura es una soldadura de demanda crítica. También lo dicen las notas y la lista de soldaduras.
- **Soldaduras:** el detalle de obra tiene un símbolo para cada soldadura de la junta. El plano de ensamble tiene un símbolo para cada soldadura de taller; las iguales comparten uno, con la marca de la placa y cuántas son. Si una no tiene lugar libre, una nota dice cuántas faltan: están en las notas.
- **Alma de la viga soldada a la columna:** su bisel, y el lado hacia el que abre, están escritos en el plano de pieza, en el de ensamble y en las notas del archivo NC. Córtelo a mano o con una máquina que haga biseles.
- {{ui:Problemas}} avisa de agujeros, conectores o piezas soldadas suyas dentro de la zona protegida.
- El corte en radio es un corte real, en 3D, los pesos, el IFC y el plano de pieza con su radio. Va en el [archivo NC](topic:nc-export) si está activada la opción de ranuras y agujeros de acceso.

## Qué no está aquí

- Tubos, columnas de cajón, en cruz o armadas; vigas con pendiente o sesgadas; una viga en el alma de la columna.
- Las demás conexiones de AISC 358, muchas patentadas o con piezas fundidas: necesitan los datos de su dueño.
- Metal de aporte, placas de extensión, precalentamiento, inspección y ensayos (AISC 341-22, AWS D1.8). El informe dice que no se miran.
- Un arriostramiento lateral junto a la rótula: la revisión lo pide, pero el modelo no dice si está.
- Lo que la losa añade a la resistencia, los empalmes de las columnas y las placas base del pórtico.
