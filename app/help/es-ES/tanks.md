---
title: Hacer un tanque desde un formulario
summary: Dé el diámetro, los anillos y la chapa que compra, y obtenga el cuerpo de un tanque de acero soldado en placas curvadas, con costuras alternadas, soldaduras, pesos y capacidad; también su fondo, placas anulares, ángulo superior y anillos rigidizadores. Con una norma elegida, se calculan los espesores que deje vacíos.
keywords: tanque, tanque de almacenamiento, tanque de agua, cuerpo, envolvente, anillo, virola, placa del cuerpo, api 650, awwa d100, espesor, costura vertical, costura horizontal, capacidad, volumen, corrosión, sobreespesor, prueba con agua, prueba hidrostática, fondo del tanque, placa anular, ángulo superior, ángulo de coronamiento, anillo rigidizador, fondo traslapado, traslape, junta a tope, cjp, tira de respaldo, soldadura de filete, placa curvada
from: e5f9e250
---

{{ui:Desde un formulario}}, en el grupo {{ui:Colocar}}, hace el **cuerpo** de un tanque soldado de eje vertical: anillos de placa curvada, uno sobre otro, cada uno con su altura, su espesor y su acero. Lo que hace es acero común, que se numera, se dibuja y se lista como cualquier otra [placa curvada](topic:rolled-and-twisted-plates).

También hace el **fondo**, las **placas anulares** bajo el cuerpo, el **ángulo superior** y los **anillos rigidizadores**. Dibuja el plano del fondo. La cubierta, las aberturas, las escaleras y los demás planos del tanque todavía no están.

## Hacer uno

1. Elija {{ui:Desde un formulario}} y {{ui:Nuevo tanque}}.
2. Elija la {{ui:Norma}}, o ninguna. Con una norma, dé la densidad relativa del líquido y el sobreespesor por corrosión (0 si no hay).
3. Dé el diámetro y diga dónde se mide.
4. Dé los anillos, **desde abajo**: alturas como `4x1800` y espesores como `8 6 6 6`, o en pulgadas `5/16" 1/4"`. Separe los valores con espacios y ponga punto en los decimales: `6,35` se rechaza, porque se puede leer de dos maneras. Un solo valor vale para todos los anillos. Deje los espesores vacíos, o escriba `-` en un anillo, y el formulario toma la placa que calcula.
5. Dé la chapa que compra y lo que se recorta en sus extremos y lados.
6. Mire la imagen, la tabla y las líneas de abajo, y elija {{ui:Crearla}}.

La altura de un anillo va del centro de una costura horizontal al centro de la siguiente. La abertura entre placas se descuenta de las placas.

## Placas y costuras

- Todos los anillos tienen el mismo número de placas: las menos que caben en la chapa después del recorte, o las que usted escriba. Las placas de un anillo llevan todas la misma marca.
- Las costuras se corren en un anillo sí y otro no, media placa o la distancia que escriba. Si quedan más cerca de lo que pide API 650 (3.1.5.2), 5 veces la placa más gruesa, el formulario lo dice. AWWA D100 permite que queden en línea.
- Los anillos de distinto espesor comparten la línea del centro. Si dos difieren más de 3 mm, el formulario lo dice: el achaflanado del borde más grueso no se dibuja.
- La altura del anillo va a lo ancho de la chapa. Si un anillo es más alto que ese ancho después del recorte, el formulario dice cuánto falta. Puede que sus placas quepan de pie a lo largo de la chapa, pero entonces todos los anillos llevan ese número de placas: si son más, el formulario da el número y crea el tanque solo si usted lo escribe.
- Las costuras verticales y las horizontales tienen su propia abertura, bisel y talón. {{ui:Se arma en el taller}} dice qué soldaduras se hacen en obra.

## El espesor

Con API 650 (10.ª edición, 1998, con adendas hasta 2003) o ANSI/AWWA D100-21, el formulario calcula lo que cada anillo necesita por el líquido, la prueba con agua cuando la norma la tiene, la corrosión y el espesor mínimo. La tabla lo muestra junto a su placa, con lo que rige.

- Un anillo que dejó vacío toma la siguiente placa de {{ui:Espesores que se consiguen (mm; vacío: 3/16 a 1/2 in.)}}. La tabla lo marca como calculado y una línea dice qué placas se tomaron.
- Una placa que usted escribió nunca se cambia. Si es muy delgada, el formulario dice cuánto le falta y hace el tanque como lo escribió.
- Para un acero que el programa no conoce, escriba su nombre, fluencia y resistencia a tracción. Si un nombre no está en ninguna lista del programa, el formulario lo dice: nadie lo revisó.
- Sin norma no se calcula nada, y el formulario dice que nadie revisó los espesores.

:::warning
Es una ayuda, no una aprobación. El viento, el sismo, la presión o el vacío, las aberturas, la cimentación y más quedan **sin revisar**: el formulario los lista cada vez. La edición de API 650 es antigua. El ingeniero responsable decide si se puede usar, y tiene que revisar el tanque.
:::

## Fondo, placas anulares, ángulo superior y anillos

Cada uno se hace solo si usted lo pide.

- **Fondo.** Una sola placa redonda, si sale de la chapa, o hileras de placas, traslapadas o a tope: vea [Elegir el fondo](topic:tanks#choose-the-bottom). El formulario acomoda las hileras para que los puntos donde se juntan tres placas queden a 300 mm o más entre sí y del cuerpo, y avisa cuando no se puede.
- **Placas anulares.** Van bajo el cuerpo, las menos que permite la chapa, con sus juntas lo más lejos posible de las costuras verticales. El fondo se apoya sobre ellas y se suelda en todo su borde. Si una junta del fondo termina en una de las suyas, el formulario da una dirección de las hileras que lo evita.
- **Soldadura del cuerpo al fondo.** Un filete en cada lado. Vacío, toma el tamaño mínimo de la norma: API 650 (3.1.5.7) o AWWA D100 (8.7).
- **Ángulo superior.** Por fuera o por dentro del cuerpo, soldado sobre el borde del cuerpo y a lo largo de su punta.
- **Anillos rigidizadores.** Todos de un mismo ángulo, por fuera del cuerpo, a las alturas que usted dé. Se rechaza un anillo que tape una costura horizontal o que choque con otra pieza.

Con una norma, los espesores y anchos vacíos salen del cálculo, y una línea dice qué se tomó. Lo que usted escribe se respeta; si es menos de lo que pide la norma, el formulario lo dice. Sin norma, tiene que escribirlos.

La resistencia de estas soldaduras, y la del ángulo superior y los anillos al viento, quedan **sin revisar**. Los traslapes del fondo llevan un filete tan grande como el espesor de la placa, como piden las normas de tanques, y el plano lo dice; el panel de problemas no les aplica el máximo de AISC 360, que es menor.

**Todavía no se hacen:** un fondo traslapado sin placas anulares, bordes en U, un fondo con pendiente o con sumidero, un ángulo superior soldado a tope sobre el borde del cuerpo, ni anillos de otros perfiles.

## Elegir el fondo

{{ui:Fondo}} ofrece las juntas usuales de API 650 y AWWA D100, y explica cada una debajo de los campos.

| Opción | Qué es | Cláusulas |
|---|---|---|
| {{ui:Placas traslapadas, filete por arriba}} | Cada placa se monta sobre la siguiente. Un filete continuo, tan grande como el espesor de la placa, sigue todos los bordes, solo por arriba. El traslape mínimo es de 5 veces la placa, y no hace falta dar más de 25 mm. Aquí necesita placas anulares | API 650 3.1.3.5, 3.1.5.4; AWWA D100 8.6.1, 8.13 |
| {{ui:Juntas a tope (CJP) con tira de respaldo}} | Placas a un mismo nivel, soldadas desde arriba con penetración completa sobre una tira punteada bajo la junta. V sencilla, o bordes a escuadra con abertura de 6 mm o más | API 650 3.1.5.5; AWWA D100 8.6.2 |
| {{ui:Juntas a tope (CJP) sin respaldo}} | Lo mismo sin tira: V sencilla, doble V o bordes a escuadra. Suele soldarse por los dos lados | API 650 3.1.5.5, figura 3-1 |
| {{ui:Una sola placa redonda}} | Sin juntas, para tanques pequeños | |

- Las juntas entre placas anulares siempre van a tope, con tira o sin ella (API 650, 3.1.5.6).
- Si deja vacía la abertura de raíz, el formulario toma la usual: 6 mm con tira o con bordes a escuadra, 2 mm sin tira. Lo dice. Manda su procedimiento de soldadura.
- El formulario avisa, según AWS D1.1 (2020, figura 5.1), de una V sobre tira tan cerrada que la soldadura quizá no llegue a la tira, de una abertura ancha sin tira y de bordes a escuadra con menos abertura que el espesor de la placa; también cuando queda poca tira bajo cada placa.
- Los biseles quedan en cada placa, en su plano y en sus datos. Las tiras son piezas con su marca, su peso y sus puntos de soldadura.
- **En el modelo las placas traslapadas son planas** y quedan uno, dos o tres espesores por encima de lo que tienen debajo, para que ninguna choque con otra. En obra se asientan antes de soldar. Su tamaño de corte, sus traslapes y su peso son los correctos.
- No se hace un fondo traslapado **sin** placas anulares. Bajo el cuerpo, las puntas de sus traslapes tienen que asentarse a un solo nivel (API 650, figura 3-3B), y el programa no puede dar esa forma. El formulario lo rechaza. También rechaza cualquier traslape en el fondo de un tanque según el apéndice J (J.3.1.1): ahí elija juntas a tope, sin placas anulares.

**El plano del fondo**, `TK-1.3` para el tanque 1, sale con los demás planos. Muestra el fondo desde arriba con sus hileras a nivel, cada placa con su marca y a trazos lo que queda bajo otra; los diámetros del cuerpo, del fondo y de las placas anulares, y el ángulo de sus juntas; cada junta cortada, con su abertura de raíz y el símbolo de su soldadura; y notas sobre el orden de las placas.

## Peso y capacidad

El formulario da el peso de cada anillo y la capacidad dentro del cuerpo hasta su borde superior, con el espesor de cada anillo. Diga que el líquido llega a un rebosadero o a un nivel que da el ingeniero, y obtiene la capacidad hasta ese nivel y la altura libre que queda arriba.

## Conviene saber

- Hasta 20 anillos, 24 placas en cada uno y 30 m de diámetro. Un modelo admite 500 placas curvadas como máximo.
- Se cambia después como cualquier otro formulario: seleccione una placa y elija {{ui:Abrir su formulario}}. Véase [Cambiarla después](topic:forms#change-it-later). Con simetría, el acero deja el formulario.
- Una versión anterior del programa no puede abrir un proyecto con un tanque.
