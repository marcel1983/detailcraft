---
title: Comprobar una unión según AISC 360-22
summary: Dé a una unión sus fuerzas, o tómelas del pórtico resuelto, y vea cada estado límite de sus tornillos, placas, soldaduras y apoyo según AISC 360-22, lo que queda sin comprobar y por qué, y un informe para entregar al ingeniero.
keywords: comprobación de unión, AISC 360-22, LRFD, ASD, cortante de tornillos, aplastamiento, desgarro, bloque de cortante, deslizamiento crítico, efecto de palanca, grupo de soldadura, Whitmore, pandeo, placa base, Design Guide 1, estado límite, relación, informe, ingeniero
from: a898a195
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

V baja sobre el apoyo, N mayor que 0 tira de él y M mayor que 0 tracciona la parte superior. Las fuerzas van en kN y kN·m, o en kip y kip-in. cuando los planos están en pies y pulgadas.

## Qué se comprueba

| Unión | Se comprueba |
|---|---|
| Cartela de cortante | tornillos, aplastamiento y desgarro tornillo por tornillo, deslizamiento, cortante y bloque de cortante de la placa y del alma de la viga, la placa en configuración convencional o extendida, la soldadura, la entalladura, el ala o el alma del pilar en la soldadura |
| Ángulos de alma y asientos | lo mismo para los ángulos, los tornillos del apoyo con efecto de palanca, el lado del asiento y el alma de la viga sobre él |
| Chapa de testa | cortante, y tracción con efecto de palanca |
| Chapas de ala | la fuerza del ala en tornillos, chapas, soldaduras y ala de la viga; el ala, el alma y la zona de panel del pilar |
| Empalme | chapas de ala y de alma y sus tornillos, el ala de la viga con agujeros |
| Cartela | tornillos o la soldadura de un tubo ranurado, la sección neta de la diagonal con rezago de cortante, bloque de cortante, ancho de Whitmore, pandeo, la soldadura al apoyo |
| Placa base | aplastamiento del hormigón, flexión de la placa y tracción de las barras de anclaje con Design Guide 1, la soldadura del pilar |
| Chapa de correa | sus tornillos y su soldadura |

## Qué no se comprueba

- El hormigón alrededor de las barras de anclaje (ACI 318), ni cómo llega el cortante a la cimentación.
- Una chapa de testa que resiste momento, los acartelamientos, los rigidizadores, las placas de refuerzo del alma, las juntas a inglete y las correas conformadas en frío.
- Una placa o soldadura que el programa no puede ubicar con exactitud, como una cartela de cortante que sigue la pendiente de la viga. Ponga {{ui:Chapa de alma en viga con pendiente}} a plomo para que se compruebe su soldadura.
- Un acero o grado de tornillo que no conoce. Nunca lo cambia por otro.
- Las propias barras. Use {{ui:Análisis}} › {{ui:Comprobaciones de cálculo}}.

## El informe

{{ui:Informe (PDF)}} escribe las fuerzas, cada estado límite con los valores usados, lo que queda sin comprobar, las suposiciones, una huella del modelo tal como se comprobó y una línea en blanco para quien lo revise. Cada página dice que debe revisarlo un ingeniero con licencia. {{ui:Informe (CSV)}} escribe lo mismo como tabla.

Si la huella de un informe nuevo es otra, la unión, sus barras o sus fuerzas cambiaron desde entonces.

## Comprobar todas las uniones

En la pestaña {{ui:Análisis}}, {{ui:Comprobar uniones}} usa las dos normas: cada unión va por la suya, con la peor combinación del pórtico resuelto.
