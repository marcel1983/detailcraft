---
title: Anclar un tanque: anclajes y silletas
summary: Los anclajes de un tanque y las silletas que unen su cuerpo a ellos: medidas según el tirón del viento o del sismo, cada paso con su cláusula, un plano de anclajes para colocarlos y hacer las silletas, y un tanque de ejemplo resuelto de principio a fin.
keywords: anclaje de tanque, anclajes de tanques verticales, ancla, perno de anclaje, varilla de anclaje, silleta, silla de anclaje, tirón, levantamiento, vuelco, plano de anclajes, círculo de anclajes, proyección, empotramiento, f1554, api 650, aisi, tanque de ejemplo, ejemplo, sismo, viento
from: d8e7b598
---

Un tanque vacío con viento, o lleno en un sismo, puede volcar o levantar su borde. Entonces los **anclajes** lo sujetan a la cimentación, y una **silleta** soldada al cuerpo le pasa el tirón de cada anclaje. El [formulario del tanque](topic:tanks) hace los dos: anclajes, placas superiores, placas laterales, arandelas de placa y soldaduras, con sus marcas, pesos, formas de corte y un plano de anclajes.

Nada se agrega sin que lo pida. Cuando un tanque necesita anclajes y no tiene, el formulario lo dice y ofrece {{ui:Agregar anclajes y silletas}}.

## El tanque de ejemplo

Elija {{ui:Tanque de ejemplo}} en el grupo {{ui:Archivo}}, o el botón de la pantalla vacía. Es un tanque pequeño para agua, con anclajes, una boca de hombre y dos boquillas, resuelto aquí abajo. **Todos sus datos son inventados**, y dice EJEMPLO donde se pide un nombre o un documento: no use sus cifras para un tanque real.

| Qué | En el ejemplo |
|---|---|
| Tanque | 6000 mm por dentro, 9600 mm de alto, lleno de agua hasta el borde |
| Anillos, desde abajo | cuatro de 2400 mm: 8, 8, 6 y 6 mm, A36 |
| Fondo | a tope, de 8 mm, A36 |
| Cubierta | autoportante, de 2500 kg; no se modela |
| Aberturas | una boca de hombre de 600 mm, M1, a 60°; una salida de NPS 4, N1, a 140°, y una entrada de NPS 3 cerca del borde, N2, a 225° |
| Norma | API 650, 13.ª edición |
| Sismo | SS = 1.0 g, S1 = 0.4 g, TL = 4 s, suelo D, grupo de uso I |

## El ejemplo, de principio a fin

Para verlo en el programa, elija {{ui:Desde un formulario}} y {{ui:Abrir su formulario}}.

**1. ¿Necesita anclajes?** El sismo empuja la base del cuerpo con 451 kN y la vuelca con 1952 kN m. La medida del vuelco es J = 3.95. Un tanque sin anclajes puede tener 1.54 como máximo (E.6.2.1.1), así que este los necesita.

**2. ¿Cuántos?** La norma pide 4 como mínimo, a no más de 3 m entre sí sobre el cuerpo. Aquí son 7. Entre todos sujetan 1194 kN: 171 kN cada uno si son 7. Un diseñador rara vez se queda ahí: un número que se divide entre 4 es más fácil de trazar, y con más anclajes las silletas son más pequeñas. El programa da esto:

| Anclajes | Diámetro | Tirón en cada uno | Lo que resiste cada silleta | Altura de la silleta |
|---|---|---|---|---|
| 8 | 1-1/2 in. | 149 kN | 207 kN | 435 mm |
| **12** | **1-1/4 in.** | **99.5 kN** | **142 kN** | **365 mm** |
| 16 | 1-1/8 in. | 74.6 kN | 111 kN | 305 mm |

El ejemplo lleva **12 anclajes de 1-1/4 in.**, uno cada 30°. Con 8, el primer anillo, de solo 8 mm, pide una silleta casi una mitad más alta que la medida usual de partida, 305 mm. Con 16, las silletas son las más pequeñas, pero hay cuatro más que hacer, soldar y colocar. Si se dejan vacíos el número y el diámetro, el formulario también elige 12.

**3. El anclaje.** F1554 Gr 36, con 573.9 mm² en la raíz de la rosca. 99,515 N / 573.9 mm² = 173.4 MPa; con sismo se permiten 198.4 MPa, 0.8 de su fluencia (tabla 5.20).

**4. Lo que tiene que resistir la silleta.** El anclaje debe fluir antes de que falle la silleta: la fluencia del anclaje, 248 MPa x 573.9 mm² = 142 kN, o tres veces su tirón, 299 kN, lo que sea menor (5.12.13). Son 142 kN.

**5. La silleta**, con el método de AISI que nombra API 650:

| Parte | Medida | Esfuerzo | Permitido |
|---|---|---|---|
| Placa superior | 125 x 130 mm, de 7/8 in., agujero de 38 mm | 154.4 MPa | 172.4 MPa |
| Placas laterales | 5/8 in., a 60 mm entre sí, de 120 mm de ancho arriba y 47 mm al pie | 107.3 MPa | 172.4 MPa |
| Cuerpo sobre la silleta | primer anillo, 8 mm | 201.5 MPa | 208.3 MPa |
| Filete con el cuerpo y el fondo | 6 mm | necesita 2.8 mm | 6 mm es el mínimo |

Lo más justo es el cuerpo, al 97 %. Por eso la silleta tiene 365 mm de alto y no 305.

**6. Dónde van.** El anclaje queda a 82 mm de la cara exterior del cuerpo, en un círculo de 6180 mm. El primero va a 15°, para que todas las silletas queden lejos de las costuras: la más cercana está a 383 mm.

**7. El anclaje completo.** 100 mm sobre la placa superior para la arandela y dos tuercas, 365 mm de silleta, 8 mm de fondo, 25 mm de mortero y 600 mm en el hormigón: 1098 mm.

**8. Lo que queda.** Todas las revisiones de los anclajes y las silletas cumplen. Esto dice **sin revisar** y le toca al ingeniero: el hormigón, los 600 mm de empotramiento y la cimentación; la arandela de placa; cuánto crece el cuerpo con el líquido y el calor; la presión interior; el viento, que nadie dio; y el ángulo superior, que sale del diseño de la cubierta. El tanque está lleno hasta el borde, y el formulario dice que se recomiendan 450 mm libres para el oleaje.

**9. Las aberturas.** El ejemplo tiene una [boca de hombre y dos boquillas](topic:tanks#manholes-nozzles-and-couplings) que libran las silletas: el refuerzo de M1 queda a 177 mm de la más cercana, y el de N1, a 36 mm. El programa da esas distancias y API 650 no pide ninguna; vea si ahí se puede girar la tuerca. Solo la tapa de M1 pesa 60 kg, así que necesita bisagra o pescante, que aquí no se hacen.

## Poner anclajes en su tanque

1. Dé al tanque su [viento](topic:tanks#the-wind) o su [sismo](topic:tanks#the-earthquake), o escriba {{ui:Tirón en cada anclaje, si alguien lo da (kN; vacío: del viento y del sismo)}} y de qué es. Ocupa el lugar del tirón calculado de esa misma carga; la otra carga se sigue comprobando. Si es menor que el calculado, el formulario dice las dos cifras.
2. Pulse {{ui:Agregar anclajes y silletas}}, o abra {{ui:Anclajes y silletas}} y elija {{ui:Sí}}. El tanque necesita un fondo, o placas anulares, que salga del cuerpo.
3. Dé el acero de los anclajes y, del ingeniero, {{ui:Empotramiento en el hormigón, dado por el ingeniero (mm)}}, el mortero y el extremo en el hormigón. Dé también la rosca, si alguien la dio: el programa no la calcula, y el plano de anclajes dice cuándo falta. Diga quién los dio y en qué documento.
4. Deje vacías las medidas y el formulario las calcula. Lo que usted escribe nunca se cambia: cuando no cumple, el formulario dice qué, por cuánto y qué hacer.
5. Mire la lista de medidas y revisiones, y pulse {{ui:Crearla}}.

## Lo que calcula el formulario

- **Número y diámetro:** los menos anclajes, de cuatro en cuatro, que alcanzan con una silleta cercana a su medida usual. Empiezan en 1 in., lo mínimo de API 650 después de la corrosión.
- **Del cuerpo al anclaje:** lo mayor entre lo que necesita la tuerca, lo que pide API 650 (5.12.4) y lo que libra el fondo.
- **Altura:** desde 305 mm (12 in.) hasta tres veces el ancho de la placa superior. Crece hasta que el cuerpo resiste, y queda bajo la primera costura horizontal y bajo un anillo rigidizador.
- **Placas y soldaduras:** según el tirón, en espesores de pulgada. Los filetes nunca son menores que lo que AISC 360 pide para sus placas (tabla J2.4). Si el acero de las silletas fluye por debajo de 36 ksi, se permite menos tensión en sus chapas; si el programa no conoce su resistencia, dicen sin revisar.
- **Ángulo del primero:** lejos de las costuras verticales y de las del fondo o de las placas anulares. Si escribe uno que acerca una silleta a una costura, el formulario lo dice.

El viento y el sismo nunca se suman: cada uno se revisa con sus límites.

## El plano de anclajes

`TK-1.6` sale con los [demás planos del tanque](topic:tanks#the-sheets-of-the-tank):

- la **planta** con el ángulo de cada anclaje, el círculo, la distancia entre anclajes y el 0°, para trazar la plantilla;
- la **silleta** en corte y de frente, con sus medidas, sus soldaduras, la proyección del anclaje y el nivel superior del hormigón;
- la lista de anclajes, placas y arandelas, quién dio el tirón y el empotramiento, y lo que no se revisó.

Los anclajes se hormigonan antes de que llegue el tanque: acuerde este plano con quien hará el hormigonado. Las tuercas solo se ajustan a tope, con el tanque lleno de agua de prueba, y luego se aseguran con la segunda tuerca (5.12.12).

## Límites

:::warning
Esto es una ayuda, no una aprobación. El hormigón, el empotramiento y la cimentación **nunca se revisan aquí**. El ingeniero responsable tiene que revisar el anclaje.
:::

- Solo se calcula con API 650, 13.ª edición. Con AWWA D100-21, la 10.ª edición o sin norma, los anclajes y las silletas se hacen con medidas de partida, y dicen sin revisar.
- Si se dio un viento o un sismo pero le faltan datos, su tirón dice sin revisar, y lo que cumplen los anclajes es solo lo demás.
- Con sismo, los anclajes sujetos solo por un gancho no cumplen (E.6.2.1.2).
- No se hace: un anillo que una todas las silletas, flejes, agujeros alargados, anclajes movidos uno por uno, ni la placa o la tuerca al final del anclaje en el hormigón, que solo se escribe.
- El filete entre la placa superior y las laterales toma el mínimo para sus placas; su resistencia no se calcula.
- Al reflejarlo, el acero sale del formulario, como en cualquier tanque.
- Un proyecto con estos anclajes necesita esta versión del programa. {{ui:Guardar para 0.10}} no puede llevar un tanque.
