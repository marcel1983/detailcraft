---
title: Revisar una conexión según AISC 360-22
summary: Dé a una conexión sus fuerzas, o tómelas del pórtico resuelto, y vea cada estado límite de sus pernos, placas, soldaduras y apoyo según AISC 360-22, lo que queda sin revisar y por qué, y un informe para entregar al ingeniero.
keywords: revisión de conexión, AISC 360-22, LRFD, ASD, cortante de pernos, aplastamiento, desgarro, bloque de cortante, deslizamiento crítico, efecto de palanca, grupo de soldadura, Whitmore, pandeo, placa base, Design Guide 1, estado límite, razón, informe, ingeniero
from: a898a195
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

V baja sobre el apoyo, N mayor que 0 tira de él y M mayor que 0 tracciona la parte superior. Las fuerzas van en kN y kN·m, o en kip y kip-in. cuando los planos están en pies y pulgadas.

## Qué se revisa

| Conexión | Se revisa |
|---|---|
| Placa de cortante | pernos, aplastamiento y desgarro perno por perno, deslizamiento, cortante y bloque de cortante de la placa y del alma de la viga, la placa en configuración convencional o extendida, la soldadura, el destaje, el patín o el alma de la columna en la soldadura |
| Ángulos de alma y asientos | lo mismo para los ángulos, los pernos del apoyo con efecto de palanca, el lado del asiento y el alma de la viga sobre él |
| Placa de extremo | cortante, y tracción con efecto de palanca |
| Placas de patín | la fuerza del patín en pernos, placas, soldaduras y patín de la viga; el patín, el alma y la zona de panel de la columna |
| Empalme | placas de patín y de alma y sus pernos, el patín de la viga con agujeros |
| Placa de unión | pernos o la soldadura de un tubo ranurado, la sección neta del arriostramiento con rezago de cortante, bloque de cortante, ancho de Whitmore, pandeo, la soldadura al apoyo |
| Placa base | aplastamiento del concreto, flexión de la placa y tracción de las anclas con Design Guide 1, la soldadura de la columna |
| Placa de larguero | sus pernos y su soldadura |

## Qué no se revisa

- El concreto alrededor de las anclas (ACI 318), ni cómo llega el cortante al cimiento.
- Una placa de extremo que resiste momento, las cartelas de viga, los atiesadores, las placas de refuerzo del alma, las juntas a inglete y los largueros laminados en frío.
- Una placa o soldadura que el programa no puede ubicar con exactitud, como una placa de cortante que sigue la pendiente de la viga. Ponga {{ui:Placa de alma en viga con pendiente}} a plomo para que se revise su soldadura.
- Un acero o grado de perno que no conoce. Nunca lo cambia por otro.
- Los miembros mismos. Use {{ui:Análisis}} › {{ui:Revisiones de diseño}}.

## El informe

{{ui:Informe (PDF)}} escribe las fuerzas, cada estado límite con los valores usados, lo que queda sin revisar, las suposiciones, una huella del modelo tal como se revisó y una línea en blanco para quien lo revise. Cada página dice que debe revisarlo un ingeniero con licencia. {{ui:Informe (CSV)}} escribe lo mismo como tabla.

Si la huella de un informe nuevo es otra, la conexión, sus miembros o sus fuerzas cambiaron desde entonces.

## Revisar todas las conexiones

En la pestaña {{ui:Análisis}}, {{ui:Revisar conexiones}} usa las dos normas: cada conexión va por la suya, con la peor combinación del pórtico resuelto.
