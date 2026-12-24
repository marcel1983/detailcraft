---
title: Uniones a momento precalificadas para pórticos sísmicos
summary: Haga las uniones de viga reducida, chapa de testa extendida, chapas de ala atornilladas y alas soldadas de AISC 358-22, marque la zona protegida y las soldaduras de demanda crítica, y compruébelas línea a línea.
keywords: precalificada, sismo, sísmico, AISC 358, AISC 341, pórtico especial, SMF, IMF, sección de viga reducida, RBS, corte en radio, chapa de testa, 4E, 4ES, 8ES, BFP, WUF-W, zona protegida, demanda crítica, zona de panel, pilar fuerte
from: f096ea94
---

Algunos pórticos a momento deben doblarse en un sismo sin romperse en los nudos. AISC 358-22 tiene uniones ya ensayadas para eso, cada una con sus límites. DetailCraft hace seis de ellas, las marca en los planos y las compara con esa norma y con AISC 341-22, línea a línea.

:::warning
Ayuda de cálculo. El ingeniero responsable debe revisarla. Un número que falta sale en {{ui:Sin comprobar}}, nunca como cumplido, y ningún plano dice que una unión esté comprobada.
:::

## Las seis uniones

| Unión | Se hace a partir de | AISC 358-22 |
|---|---|---|
| {{ui:Sección de viga reducida (corte en radio)}} | {{ui:Soldar alas de viga}} | Capítulo 5 |
| {{ui:Cuatro tornillos, sin rigidizador (4E)}} | {{ui:Chapas de testa}} | Capítulo 6 |
| {{ui:Cuatro tornillos, con rigidizador (4ES)}} | {{ui:Chapas de testa}} | Capítulo 6 |
| {{ui:Ocho tornillos, con rigidizador (8ES)}} | {{ui:Chapas de testa}} | Capítulo 6 |
| {{ui:Chapas de ala atornilladas}} | {{ui:Chapas de ala}} | Capítulo 7 |
| {{ui:Alas y alma soldadas}} | {{ui:Soldar alas de viga}} | Capítulo 8 |

La viga es un perfil I a nivel, a escuadra con el **ala** de un pilar I.

## Hacer una

1. Seleccione la viga y añada su unión normal, según la tabla. Después seleccione esa unión.
2. En {{ui:Propiedades}}, elíjala en {{ui:Unión precalificada (AISC 358)}}. Las piezas quedan como están.
3. En {{ui:Comprobación de resistencia, AISC 360-22}}, elija el {{ui:Pórtico a momento}} y escriba lo que le dé el ingeniero: {{ui:Luz libre entre pilares}}, {{ui:Cortante de las cargas entre rótulas}}, {{ui:Separación entre arriostramientos}}, {{ui:Fuerza axial Pr del pilar, la mayor}}, y si hay una losa con conectores.
4. Pulse {{ui:Dimensionar según las reglas}}. Calcula placas, tornillos, soldaduras, agujeros de acceso, el corte en radio y las placas del pilar, los prueba con la comprobación y enumera todo lo que cambió. {{ui:Deshacer}} lo quita todo en un paso.
5. Lea la tabla, {{ui:Sin comprobar}} y {{ui:Suposiciones}}. Entregue el {{ui:Informe (PDF)}} al ingeniero.

Si una fila sigue por encima de 1, el botón lo nombra: una viga de alas esbeltas o un pilar demasiado ligero no se arregla con placas. Elija otro perfil u otra unión.

La luz libre se mide en el modelo cuando los dos extremos de la viga están unidos a pilares. Si usted escribe una, se usa la suya.

## Qué mira la comprobación

- **Límites:** grado, canto, peso y espesor del ala de la viga, canto del pilar, relación de la luz libre al canto, esbeltez de alas y almas, separación entre arriostramientos.
- **Geometría:** el corte en radio, las placas, el lugar y el tamaño de los tornillos, los agujeros de acceso, las pletinas de respaldo, las soldaduras que deben ser de penetración completa.
- **Resistencia:** el momento que la rótula de la propia viga lleva a la cara del pilar y, con él, tornillos, placas, soldaduras, el ala y el alma del pilar, las chapas de continuidad, la zona de panel con sus placas de refuerzo, y la relación entre pilares y vigas.

Cada fila tiene su sección o ecuación. No necesitan un caso de carga, porque las fuerzas salen de la propia viga. Los casos de carga que usted escriba se siguen comprobando con AISC 360-22 en la misma tabla.

## En los planos

- **Zona protegida:** el largo en el extremo de la viga donde no se puede soldar, perforar ni fijar nada. Está marcada en el detalle de obra, en el conjunto de la viga y en su plano de pieza, con una nota.
- **DC** en la cola de un símbolo de soldadura es una soldadura de demanda crítica. También lo dicen las notas y la lista de soldaduras.
- **Soldaduras:** el detalle de obra tiene un símbolo para cada soldadura de la unión. El plano de conjunto tiene un símbolo para cada soldadura de taller; las iguales comparten uno, con la marca de la chapa y cuántas son. Si una no tiene sitio libre, una nota dice cuántas faltan: están en las notas.
- **Alma de la viga soldada al pilar:** su bisel, y el lado hacia el que abre, están escritos en el plano de pieza, en el de conjunto y en las notas del archivo NC. Córtelo a mano o con una máquina que haga biseles.
- {{ui:Problemas}} avisa de agujeros, conectores o piezas soldadas suyas dentro de la zona protegida.
- El corte en radio es un corte real, en 3D, los pesos, el IFC y el plano de pieza con su radio. Va en el [archivo NC](topic:nc-export) si está activada la opción de ranuras y agujeros de acceso.

## Qué no está aquí

- Tubos, pilares de cajón, en cruz o armados; vigas con pendiente o sesgadas; una viga en el alma del pilar.
- Las demás uniones de AISC 358, muchas patentadas o con piezas fundidas: necesitan los datos de su dueño.
- Metal de aporte, placas de extensión, precalentamiento, inspección y ensayos (AISC 341-22, AWS D1.8). El informe dice que no se miran.
- Un arriostramiento lateral junto a la rótula: la comprobación lo pide, pero el modelo no dice si está.
- Lo que la losa añade a la resistencia, los empalmes de los pilares y las placas base del pórtico.
