---
title: Revisar una conexión según AISC 360-22
summary: Dé a una conexión sus fuerzas, o tómelas del pórtico resuelto, y vea cada estado límite de sus pernos, placas, soldaduras y apoyo según AISC 360-22, lo que queda sin revisar y por qué, y un informe para entregar al ingeniero.
keywords: revisión de conexión, AISC 360-22, LRFD, ASD, cortante de pernos, aplastamiento, desgarro, bloque de cortante, deslizamiento crítico, efecto de palanca, grupo de soldadura, Whitmore, pandeo, placa base, Design Guide 1, estado límite, razón, informe, ingeniero
from: 1a4c3d67
---

:::warning
Ayuda de cálculo. Debe revisarla un ingeniero con licencia. Trabaja con las fuerzas que usted le da y no diseña la conexión. Lo que no está programado se muestra como sin revisar, y entonces la respuesta nunca es "todos dentro de 1". Los planos nunca dicen que una conexión está revisada.
:::

Una conexión con pernos y aceros de EE. UU., o de un proyecto que diseña con AISC, se revisa según AISC 360-22 y la edición 16 del Manual. Una con clases de perno EN va por [EN 1993-1-8](topic:connection-checks).

## Revisar una conexión

1. Elija {{ui:Seleccionar}} y haga clic en una conexión.
2. En el panel {{ui:Propiedades}}, busque {{ui:Revisión de resistencia, AISC 360-22}}.
3. Elija el {{ui:Método}} (LRFD o ASD), si la rosca está en el plano de corte y lo demás que pida la obra. Lo que no toque se toma por defecto y aparece en {{ui:Suposiciones}}.
4. Presione {{ui:Agregar caso de carga}} y escriba sus fuerzas, o presione {{ui:Tomar las fuerzas del pórtico resuelto}} después de ejecutar el análisis. LRFD toma las combinaciones de resistencia y ASD las de ASD.
5. Lea la tabla. Cada estado límite muestra su fuerza, su resistencia disponible, la ecuación y la razón, para el peor de los casos. Una razón mayor que 1 también aparece en {{ui:Problemas}}.
6. Lea {{ui:Sin revisar}} y {{ui:Suposiciones}}. Son parte de la respuesta.

V baja sobre el apoyo, N mayor que 0 tira de él y M mayor que 0 tracciona la parte superior. Una placa de unión de contravientos lleva una fuerza por cada contraviento; sin caso de carga se usan las que se escribieron en ellos. Las fuerzas van en kN y kN·m, o en kip y kip-in. cuando los planos están en pies y pulgadas.

## Cuándo la respuesta es "todos dentro de 1"

Solo cuando se cumple todo esto. Si no, una línea en {{ui:Sin revisar}} dice qué falta.

- Hay una fuerza. Un caso sin fuerza no responde nada.
- {{ui:Problemas}} no muestra nada de la conexión. Lo que una nota de la Especificación solo prefiere, como 3 d entre pernos, aparece en {{ui:Suposiciones}}.
- Cada perno pasa por todas sus piezas, en agujeros enteros, y es bastante largo para el acero y su tuerca.
- Se calculó cada estado límite que corresponde.
- Las fuerzas son del pórtico tal como está ahora. Si cambian el modelo o sus cargas, las fuerzas tomadas del pórtico son viejas: ejecute el análisis y tómelas de nuevo. Las que usted escribió las mantiene usted.

Una columna con una conexión de momento por placas de patín puede pedir su fuerza axial, Pr, porque debilita la zona de panel. Dé la mayor, de cualquier combinación.

Cuando el alma o el patín de la columna pasa de 1 en una conexión a momento, {{ui:Proponer placas para la columna}} prueba rigidizadores y una placa de refuerzo hasta que la columna resiste, y enumera lo que cambió.

En una placa de extremo con momento, {{ui:Proponer dimensiones de la placa de extremo}} prueba pernos, placa, soldaduras, rigidizadores y placas de la columna hasta que todo resista, y enlista cada medida que cambió. Un solo {{ui:Deshacer}} lo devuelve todo. El ingeniero tiene que estar de acuerdo.

La soldadura de una placa de cortante debe medir al menos cinco octavos de la placa, para que la placa fluya antes de que se rompa la soldadura. Si no llega, la línea dice qué soldadura o qué placa serviría.

## Qué se revisa

| Conexión | Se revisa |
|---|---|
| Placa de cortante | pernos, aplastamiento y desgarro perno por perno, deslizamiento, cortante y bloque de cortante de la placa y del alma de la viga, la placa en configuración convencional o extendida, la soldadura, el destaje, el patín o el alma de la columna en la soldadura. En un tubo: la pared, o las dos paredes si la placa lo cruza |
| Perfil T | los pernos o la soldadura del alma, el alma con su brazo, los pernos del patín con efecto de palanca o sus soldaduras, y que el extremo de la viga pueda girar |
| Ángulos de alma y asientos | lo mismo para los ángulos, los pernos del apoyo con efecto de palanca, el lado del asiento y el alma de la viga sobre él |
| Placa de extremo | cortante, y tracción con efecto de palanca |
| Placa de extremo con momento que no es de las precalificadas, en una columna, en un empalme o en un inglete | con AISC Design Guide 39: la placa, gruesa o delgada, y los pernos con efecto de palanca; las soldaduras de los patines y del alma; los rigidizadores de la placa; el patín, el alma y la zona de panel de la columna con sus rigidizadores y placas de refuerzo; axial y cortante juntos; una cartela bajo el patín empujado |
| Inglete soldado con penetración completa | las soldaduras, y el panel del alma en la esquina con los rigidizadores que lo enmarcan |
| Placas de patín, o patines de la viga soldados a la columna | la fuerza del patín en pernos, placas, soldaduras y patín de la viga; los pernos o la soldadura del alma; el patín, el alma y la zona de panel de la columna, con lo que añaden sus rigidizadores y placas de refuerzo (J10.8, J10.9) |
| Patines de viga soldados a una columna de tubo o cajón | directo a la pared: la parte del patín que cuenta, el punzonamiento y las paredes laterales (K1, Design Guide 24). A una placa alrededor del tubo: esa placa, su soldadura y las paredes, por equilibrio |
| [Conexiones precalificadas](topic:prequalified-connections) | además de lo anterior, los límites y los pasos de diseño de AISC 358-22 y 341-22, a partir de la resistencia de la propia viga |
| Placas de momento sobre viga principal | las placas y sus pernos o soldaduras, con el mismo momento en las dos vigas |
| Empalme | placas de patín y de alma y sus pernos, el patín de la viga con agujeros; soldaduras de penetración parcial de los patines o de un tubo; patines con penetración completa y el alma entre sus agujeros de acceso; los pernos y soldaduras de placas de extremo |
| Placa de unión | pernos o la soldadura de un tubo ranurado, la sección neta del arriostramiento con rezago de cortante, bloque de cortante, ancho de Whitmore, pandeo, la soldadura al apoyo |
| Placa de unión de contravientos | el extremo de cada contraviento según se sujete (pernos, soldaduras, tubo ranurado, ángulos de garra), la placa delante de él, las fuerzas en los bordes de la placa con el método de la fuerza uniforme o por estática, también con dos contravientos en una esquina, sobre una placa base y con pernos fuera de los patines de la columna (Design Guide 29), las soldaduras y placas en esos bordes, y ahí la viga y la columna |
| Placa base | aplastamiento del concreto, flexión de la placa y tracción de las anclas con Design Guide 1, en filas, en círculo o repartidas por igual alrededor de la columna, también con levantamiento y con anclas entre los patines, la soldadura de la columna; [el concreto alrededor de las anclas y cómo baja el cortante](topic:anchors-in-concrete) cuando usted da el concreto |
| [Placa embebida](topic:embedded-plates) | la placa de cortante o la soldadura, la placa entre sus pernos, y los pernos de cabeza en el concreto cuando usted lo da |
| Placa de larguero | sus pernos y su soldadura |

## Qué no se revisa

- El concreto alrededor de las anclas y cómo llega el cortante al cimiento, hasta que usted [diga cómo es el concreto](topic:anchors-in-concrete).
- Lo que una placa de unión añade a la conexión entre la viga y la columna. El panel muestra esas fuerzas: súmelas en los casos de carga de esa conexión.
- La placa entre dos contravientos en una esquina, lo que un contraviento pide a una placa base y al pie de la columna, y un tiro en una placa que cruza un tubo.
- Una placa base redonda, y las placas de extremo de un tubo que se separan al tirar.
- Una placa de extremo con momento cuyos pernos forman un patrón que no está en Design Guide 39: cuatro pernos por fila, rigidizadores entre las filas, dos filas fuera del patín sin rigidizador, o una placa que llega a la viga en ángulo en planta. La respuesta dice cuál.
- La zona de panel cuando llegan a la columna vigas con momento por los dos lados, y el alma del apoyo cuando dos conexiones comparten sus pernos.
- Una cartela bajo el patín jalado, los rigidizadores a un solo lado del alma de la columna, los paneles de alma esbeltos en un inglete, y los largueros laminados en frío.
- Una placa o soldadura que el programa no puede ubicar con exactitud, como una placa de cortante que sigue la pendiente de la viga. Ponga {{ui:Placa de alma en viga con pendiente}} a plomo para que se revise su soldadura.
- Si el ingeniero aprobó los agujeros holgados, las ranuras largas o las ranuras en la dirección de la fuerza, como pide J3.3. Dígalo en las notas del proyecto.
- Cómo se flexiona una placa de extremo con momento, o el patín de la columna, alrededor de ranuras o agujeros holgados. Los pernos, el efecto palanca y las secciones netas se calculan con los agujeros reales, pero las placas de Design Guide 39 tenían agujeros estándar.
- Lo que quita una [muesca, una abertura u otro corte](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut) cerca de la conexión. Cuando hay uno, la respuesta nunca es «todo dentro de 1».
- Un acero o grado de perno que no conoce. Nunca lo cambia por otro.
- Un tubo con pernos que lo atraviesan, una placa de extremo en ángulo, un empalme de penetración completa en un tubo, un canal o el alma, lo que el escalón de dos patines le causa al más delgado, y las ranuras que no son las de la tabla de AISC.
- Los miembros mismos. Use {{ui:Análisis}} › {{ui:Revisiones de diseño}}.

## El informe

{{ui:Informe (PDF)}} escribe las fuerzas, cada estado límite con los valores usados, lo que queda sin revisar, las suposiciones, una huella del modelo tal como se revisó y una línea en blanco para quien lo revise. Cada página dice que debe revisarlo un ingeniero con licencia. {{ui:Informe (CSV)}} escribe lo mismo como tabla.

Si la huella de un informe nuevo es otra, la conexión, sus miembros o sus fuerzas cambiaron desde entonces.

## Revisar todas las conexiones

En la pestaña {{ui:Análisis}}, {{ui:Revisar conexiones}} usa las dos normas: cada conexión va por la suya, con la peor combinación del pórtico resuelto.
