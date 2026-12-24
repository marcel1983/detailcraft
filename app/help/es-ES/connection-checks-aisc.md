---
title: Comprobar una unión según AISC 360-22
summary: Dé a una unión sus fuerzas, o tómelas del pórtico resuelto, y vea cada estado límite de sus tornillos, placas, soldaduras y apoyo según AISC 360-22, lo que queda sin comprobar y por qué, y un informe para entregar al ingeniero.
keywords: comprobación de unión, AISC 360-22, LRFD, ASD, cortante de tornillos, aplastamiento, desgarro, bloque de cortante, deslizamiento crítico, efecto de palanca, grupo de soldadura, Whitmore, pandeo, placa base, Design Guide 1, estado límite, relación, informe, ingeniero
from: 1a4c3d67
---

:::warning
Ayuda de cálculo. Debe revisarla un ingeniero con licencia. Trabaja con las fuerzas que usted le da y no diseña la unión. Lo que no está programado se muestra como sin comprobar, y entonces la respuesta nunca es "todos dentro de 1". Los planos nunca dicen que una unión está comprobada.
:::

Una unión con tornillos y aceros de EE. UU., o de un proyecto que diseña con AISC, se comprueba según AISC 360-22 y la edición 16 del Manual. Una con clases de tornillo EN va por [EN 1993-1-8](topic:connection-checks).

## Comprobar una unión

1. Elija {{ui:Seleccionar}} y haga clic en una unión.
2. En el panel {{ui:Propiedades}}, busque {{ui:Comprobación de resistencia, AISC 360-22}}.
3. Elija el {{ui:Método}} (LRFD o ASD), si la rosca está en el plano de corte y lo demás que pida la obra. Lo que no toque se toma por defecto y aparece en {{ui:Suposiciones}}.
4. Pulse {{ui:Añadir caso de carga}} y escriba sus fuerzas, o pulse {{ui:Tomar las fuerzas del pórtico resuelto}} después de ejecutar el análisis. LRFD toma las combinaciones de resistencia y ASD las de ASD.
5. Lea la tabla. Cada estado límite muestra su fuerza, su resistencia disponible, la ecuación y la relación, para el peor de los casos. Una relación mayor que 1 también aparece en {{ui:Problemas}}.
6. Lea {{ui:Sin comprobar}} y {{ui:Suposiciones}}. Son parte de la respuesta.

V baja sobre el apoyo, N mayor que 0 tira de él y M mayor que 0 tracciona la parte superior. Una cartela de arriostramiento lleva una fuerza por cada diagonal; sin caso de carga se usan las que se escribieron en ellas. Las fuerzas van en kN y kN·m, o en kip y kip-in. cuando los planos están en pies y pulgadas.

## Cuándo la respuesta es "todos dentro de 1"

Solo cuando se cumple todo esto. Si no, una línea en {{ui:Sin comprobar}} dice qué falta.

- Hay una fuerza. Un caso sin fuerza no responde nada.
- {{ui:Problemas}} no muestra nada de la unión. Lo que una nota de la Especificación solo prefiere, como 3 d entre tornillos, aparece en {{ui:Suposiciones}}.
- Cada tornillo pasa por todas sus piezas, en agujeros enteros, y es bastante largo para el acero y su tuerca.
- Se calculó cada estado límite que corresponde.
- Las fuerzas son del pórtico tal como está ahora. Si cambian el modelo o sus cargas, las fuerzas tomadas del pórtico son viejas: ejecute el análisis y tómelas de nuevo. Las que usted escribió las mantiene usted.

Un pilar con una unión de momento por chapas de ala puede pedir su fuerza axial, Pr, porque debilita la zona de panel. Dé la mayor, de cualquier combinación.

Cuando el alma o el ala del pilar pasa de 1 en una unión a momento, {{ui:Proponer chapas paral pilar}} prueba rigidizadores y una placa de refuerzo hasta que el pilar resiste, y enumera lo que cambió.

En una chapa de testa con momento, {{ui:Proponer dimensiones de la chapa de testa}} prueba tornillos, chapa, soldaduras, rigidizadores y chapas del pilar hasta que todo resista, y enumera cada medida que cambió. Un solo {{ui:Deshacer}} lo devuelve todo. El ingeniero tiene que estar de acuerdo.

La soldadura de una cartela de cortante debe medir al menos cinco octavos de la placa, para que la placa plastifique antes de que se rompa la soldadura. Si no llega, la línea dice qué soldadura o qué placa serviría.

## Qué se comprueba

| Unión | Se comprueba |
|---|---|
| Cartela de cortante | tornillos, aplastamiento y desgarro tornillo por tornillo, deslizamiento, cortante y bloque de cortante de la placa y del alma de la viga, la placa en configuración convencional o extendida, la soldadura, la entalladura, el ala o el alma del pilar en la soldadura. En un tubo: la pared, o las dos paredes si la placa lo atraviesa |
| Perfil T | los tornillos o la soldadura del alma, el alma con su brazo, los tornillos del ala con efecto de palanca o sus soldaduras, y que el extremo de la viga pueda girar |
| Ángulos de alma y asientos | lo mismo para los ángulos, los tornillos del apoyo con efecto de palanca, el lado del asiento y el alma de la viga sobre él |
| Chapa de testa | cortante, y tracción con efecto de palanca |
| Chapa de testa con momento que no es de las precalificadas, en un pilar, en un empalme o en un inglete | con AISC Design Guide 39: la chapa, gruesa o fina, y los tornillos con efecto de palanca; las soldaduras de las alas y del alma; los rigidizadores de la chapa; el ala, el alma y la zona de panel del pilar con sus rigidizadores y chapas de refuerzo; axil y cortante juntos; una cartela bajo el ala empujada |
| Inglete soldado con penetración completa | las soldaduras, y el panel del alma en la esquina con los rigidizadores que lo enmarcan |
| Chapas de ala, o alas de la viga soldadas al pilar | la fuerza del ala en tornillos, chapas, soldaduras y ala de la viga; los tornillos o la soldadura del alma; el ala, el alma y la zona de panel del pilar, con lo que añaden sus rigidizadores y placas de refuerzo (J10.8, J10.9) |
| Alas de viga soldadas a un pilar de tubo o cajón | directas a la pared: la parte del ala que cuenta, el punzonamiento y las paredes laterales (K1, Design Guide 24). A una placa alrededor del tubo: esa placa, su soldadura y las paredes, por equilibrio |
| [Uniones precalificadas](topic:prequalified-connections) | además de lo anterior, los límites y los pasos de cálculo de AISC 358-22 y 341-22, a partir de la resistencia de la propia viga |
| Placas de momento sobre jácena | las placas y sus tornillos o soldaduras, con el mismo momento en las dos vigas |
| Empalme | chapas de ala y de alma y sus tornillos, el ala de la viga con agujeros; soldaduras de penetración parcial de las alas o de un tubo; alas con penetración completa y el alma entre sus agujeros de acceso; los tornillos y soldaduras de chapas de testa |
| Cartela | tornillos o la soldadura de un tubo ranurado, la sección neta de la diagonal con rezago de cortante, bloque de cortante, ancho de Whitmore, pandeo, la soldadura al apoyo |
| Cartela de arriostramiento | el extremo de cada diagonal según se sujete (tornillos, soldaduras, tubo ranurado, angulares de garra), la cartela delante de él, las fuerzas en los bordes de la cartela con el método de la fuerza uniforme o por estática, también con dos diagonales en una esquina, sobre una placa base y con tornillos fuera de las alas del pilar (Design Guide 29), las soldaduras y chapas en esos bordes, y ahí la viga y el pilar |
| Placa base | aplastamiento del hormigón, flexión de la placa y tracción de las barras de anclaje con Design Guide 1, en filas, en círculo o repartidas por igual alrededor del pilar, también con levantamiento y con barras entre las alas, la soldadura del pilar; [el hormigón alrededor de los anclajes y cómo baja el cortante](topic:anchors-in-concrete) cuando se da el hormigón |
| [Placa embebida](topic:embedded-plates) | la chapa de cortante o la soldadura, la placa entre sus pernos, y los pernos conectadores en el hormigón cuando se da |
| Chapa de correa | sus tornillos y su soldadura |

## Qué no se comprueba

- El hormigón alrededor de las barras de anclaje y cómo llega el cortante a la cimentación, hasta que se [diga cómo es el hormigón](topic:anchors-in-concrete).
- Lo que una cartela añade a la unión entre la viga y el pilar. El panel muestra esas fuerzas: súmelas en los casos de carga de esa unión.
- La cartela entre dos diagonales en una esquina, lo que una diagonal pide a una placa base y al pie del pilar, y un tiro en una placa que cruza un tubo.
- Una placa base redonda, y las chapas de testa de un tubo que se separan al tirar.
- Una chapa de testa con momento cuyos tornillos forman un patrón que no está en Design Guide 39: cuatro tornillos por fila, rigidizadores entre las filas, dos filas fuera del ala sin rigidizador, o una chapa que llega a la viga en ángulo en planta. La respuesta dice cuál.
- La zona de panel cuando llegan al pilar vigas con momento por los dos lados, y el alma del apoyo cuando dos uniones comparten sus tornillos.
- Una cartela bajo el ala traccionada, los rigidizadores a un solo lado del alma del pilar, los paneles de alma esbeltos en un inglete, y las correas conformadas en frío.
- Una placa o soldadura que el programa no puede ubicar con exactitud, como una cartela de cortante que sigue la pendiente de la viga. Ponga {{ui:Chapa de alma en viga con pendiente}} a plomo para que se compruebe su soldadura.
- Si el ingeniero aprobó los taladros holgados, los rasgados largos o los rasgados en la dirección de la fuerza, como pide J3.3. Dígalo en las notas del proyecto.
- Cómo flecta una chapa de testa con momento, o el ala del pilar, alrededor de rasgados o taladros holgados. Los tornillos, el efecto palanca y las secciones netas se calculan con los taladros reales, pero las chapas de Design Guide 39 tenían taladros estándar.
- Lo que quita una [muesca, una abertura u otro corte](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut) cerca de la unión. Cuando hay uno, la respuesta nunca es «todo dentro de 1».
- Un acero o grado de tornillo que no conoce. Nunca lo cambia por otro.
- Un tubo con tornillos que lo atraviesan, una chapa de testa en ángulo, un empalme de penetración completa en un tubo, un perfil en U o el alma, lo que el escalón de dos alas causa en la más delgada, y los rasgados que no son los de la tabla de AISC.
- Las propias barras. Use {{ui:Análisis}} › {{ui:Comprobaciones de cálculo}}.

## El informe

{{ui:Informe (PDF)}} escribe las fuerzas, cada estado límite con los valores usados, lo que queda sin comprobar, las suposiciones, una huella del modelo tal como se comprobó y una línea en blanco para quien lo revise. Cada página dice que debe revisarlo un ingeniero con licencia. {{ui:Informe (CSV)}} escribe lo mismo como tabla.

Si la huella de un informe nuevo es otra, la unión, sus barras o sus fuerzas cambiaron desde entonces.

## Comprobar todas las uniones

En la pestaña {{ui:Análisis}}, {{ui:Comprobar uniones}} usa las dos normas: cada unión va por la suya, con la peor combinación del pórtico resuelto.
