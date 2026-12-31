---
title: Curvar conos, tubos y placas torcidas
summary: Haga cilindros, conos, piezas de rectángulo a redondo y placas helicoidales o torcidas desde un formulario, con sus plantillas, costuras, boquillas, planos y archivos de corte.
keywords: cono, cónico, cilindro, envolvente, reducción, concéntrica, excéntrica, cuadrado a redondo, rectángulo a redondo, transición, tolva, tubo cónico, columna cónica, anillo, tanque, chimenea, placa curvada, chapa curvada, curvado, placa torcida, placa alabeada, helicoidal, zanca, rampa, plantilla, desarrollo, trazo, triangulación, fibra neutra, costura, boquilla, dxf
from: ec9306fc
---

Algunas placas se cortan planas y después se curvan, se pliegan o se tuercen. DetailCraft modela la **forma final**, para el ajuste, las soldaduras, el peso y las colisiones, y le da al taller la **plantilla plana** para cortar, con las líneas para formarla.

**Aquí no se comprueba la resistencia**, ni tampoco lo que hace la máquina: la fuerza para curvar o torcer, cuánto se recupera la placa y el tramo plano que dejan los rodillos en los extremos son asunto del taller. Los planos lo dicen.

## Crear una

1. Elija {{ui:Desde un formulario}} en el grupo {{ui:Asistentes}} ({{ui:Colocar}} en el orden clásico) y después {{ui:Nueva placa curvada, cónica o torcida}}.
2. Elija la {{ui:Forma}}:

| Forma | Qué es |
|---|---|
| {{ui:Cilindro}}, {{ui:Cono}} | Un tubo, una reducción concéntrica, un tubo cónico para pilar, un tramo de chimenea |
| {{ui:Cono excéntrico}} | La parte de arriba fuera de centro en X, en Y o en ambos |
| {{ui:Rectángulo a redondo}} | Un rectángulo de esquinas redondeadas abajo y un círculo arriba: transiciones y tolvas |
| {{ui:Placa torcida}} | Una pletina girada sobre su propia línea central |
| {{ui:Placa helicoidal vertical (zanca)}}, {{ui:Franja helicoidal acostada}} | Una franja que sube alrededor de un eje |
| {{ui:Entre dos bordes que no están en un plano}} | Una placa alabeada |

3. Dé sus medidas y diga a dónde se toman: {{ui:El interior}}, {{ui:El exterior}} o {{ui:El centro de la placa}}.
4. En las formas redondas, incline el corte de abajo o el de arriba si un plano la corta en ángulo.
5. Vea la imagen y las líneas de abajo. Una línea en rojo dice qué no se puede hacer y cómo resolverlo.
6. Elija {{ui:Crearla}}. Para cambiarla después, selecciónela y elija {{ui:Abrir su formulario}}.

## Dividirla según la chapa que compra

Dé el largo y el ancho de la chapa de almacén. Cada plantilla cabe en ella con 10 mm libres en todo el borde. Con 0 anillos y 0 placas, la aplicación toma el menor número de piezas; escriba un número para fijarlas usted. Usted elige dónde va la primera costura, si se alternan las costuras de un anillo al siguiente, la abertura, el bisel y el talón, y qué arma el taller: todo, cada anillo o placas sueltas.

Una pieza con lados planos lleva las costuras a la mitad de un lado; por eso se hace de 1, 2 o 4 placas.

## Boquillas

Escriba ángulo, altura, perfil y saliente, una tras otra con punto y coma. `90 700 HSS8.625x0.322 150` es un tubo a 90°, con su eje a 700 sobre la base, que sobresale 150. El tubo se corta a la forma de la envolvente y su abertura queda en la plantilla, con espacio para que el tubo pase por todo el espesor. Una abertura demasiado cerca de una costura o de un borde se rechaza. No se calcula refuerzo alrededor de las aberturas.

## Qué tan exacta es la plantilla

- Los cilindros, los conos, los conos excéntricos, las piezas de rectángulo a redondo y las placas helicoidales verticales **sí se pueden extender exactamente**. El plano da la diferencia entre los bordes de la plantilla y los de la placa formada, calculada por un segundo camino: por lo común, centésimas de milímetro.
- Las placas torcidas y alabeadas y las franjas helicoidales acostadas **no se pueden**. Su plantilla es aproximada, y el formulario y el plano dicen cuánto se tiene que estirar el acero. Si pasa del límite del formulario (1 % al empezar, 5 % como máximo), la placa se rechaza: hágala más estrecha o más larga, o gírela menos. En estas deje material para recortar.
- La plantilla conserva el largo del centro del espesor. Si su taller usa otra fibra, cambie {{ui:Fibra que conserva su largo (0.5: la del centro)}}.

## Lo que recibe el taller

- **Plano de pieza**: la plantilla vista por fuera, sus líneas de curvado con número, una tabla con los dos extremos de cada línea para trazarla a mano, los radios y el ángulo para trazar con compás cuando es parte de un cono recto, los biseles y la forma final vista por dos lados. Un cilindro o cono de una sola chapa lleva también la soldadura de su propia costura, con su símbolo.
- **Plano de conjunto**: vistas de frente, de lado y desde arriba, costuras, boquillas por ángulo y altura, y símbolos de soldadura.
- **Archivo de corte (DXF)**: el contorno y las aberturas para cortar; las líneas de curvado van en su propia capa, FORMING, que no se debe cortar.
- **[Anidado de chapas](topic:plate-nesting)**: las plantillas planas van en sus chapas con las demás piezas, con sus líneas de curvado.
- **Archivo NC**: una placa plana, con una nota de que se curva después de cortar. Una placa con plantilla aproximada no lo recibe, y el mensaje dice por qué.
- **Listas**: por la medida de la plantilla. La mano izquierda y la derecha de una pieza reciben marcas distintas.
- **IFC, STEP y USD**: el sólido ya formado. En STEP, las formas redondas rectas son cilindros y conos verdaderos; en lo demás, las curvas son caras planas con no más de 0,25 mm de diferencia.

## La zanca curvada de una escalera de caracol

En el formulario de una [escalera de caracol](topic:forms#spiral-stairs) con zanca exterior, marque {{ui:Curvada en rodillos, en las menos chapas que quepan en 6000 mm}}. La zanca se hace entonces de placas curvadas con plantilla exacta, unidas entre peldaños, en vez de tableros planos con un pliegue en cada peldaño. Va con peldaños de placa. Las escaleras que ya tiene no cambian.

## Conviene saber

- Una placa formada no lleva taladros, cortes ni bordes puestos a mano: sus aberturas y biseles están en su formulario. Recortar, dividir y plegar no funcionan en ella.
- Copiar, mover y girar funcionan como en cualquier barra, y su reflejo es la otra mano.
- Un modelo lleva hasta 500 placas formadas.
- Un modelo con una se guarda en una versión nueva de archivo. Las versiones anteriores dicen que no la pueden leer, y {{ui:Guardar para 0.10}} se rechaza con el motivo.
- No se hacen: postes de muchos lados planos, anillos planos de brida (dibuje una [placa por su contorno](topic:shaped-plates)), ni tapas abombadas y esferas, que se tienen que prensar.
- Al leer de nuevo un archivo IFC no vuelven como placas formadas.
