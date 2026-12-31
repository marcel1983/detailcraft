---
title: Reglas que eligen sus conexiones
summary: Escriba una vez qué conexión va en cada lugar, vea qué harían las reglas en todo el modelo, acéptelo en un paso y aplíquelas otra vez después de cambiar un perfil. Con las fuerzas del ingeniero pueden pedir la revisión de resistencia.
keywords: reglas de conexiones, regla, reglas propias, estándar, estándar de oficina, conexiones automáticas, conectar todo, plantilla, nudo, desactualizada, a mano, fuerzas en los extremos, reacción, revisión de resistencia, AISC, EN 1993
from: 809e882d
---

Una regla dice qué conexión va en qué lugares: por ejemplo, esta placa de cortante donde una viga de W12 a W18 llega a una columna. {{ui:Conectar todo}} busca entonces esos lugares, arma cada conexión como prueba y las pone cuando usted acepta.

:::warning
Una regla pone lo que usted o su ingeniero eligió. No diseña una conexión. Si no se conocen las fuerzas, su resistencia **no se revisa**, y el programa lo dice. Un ingeniero debe revisar los resultados.
:::

## Escribir una regla

Lo más fácil es empezar con una conexión que ya está como a usted le gusta.

1. Selecciónela y elija {{ui:Hacer regla de esta conexión}} en {{ui:Propiedades}}. El formulario se abre ya lleno con su lugar y sus datos.
2. En {{ui:¿Para qué nudos?}}, deje solo lo que importa: perfil (`W12*, W14*` toma varios), peralte, a qué llega, ángulo, material, fase, nivel o grupo. Una casilla vacía quiere decir cualquiera.
3. En {{ui:¿Qué conexión?}}, elija la clase y una o más plantillas. Se prueban en orden: se usa la primera que se puede armar ahí sin avisos.
4. El renglón de abajo cuenta los nudos de este modelo que toma la regla, y cuántos se pueden armar. {{ui:Verlos en el modelo}} los muestra antes de guardar.
5. Presione {{ui:Guardar la regla}}. Todavía no cambia ninguna conexión del modelo.

También puede presionar {{ui:Nueva regla…}} en la vista {{ui:Reglas}} de {{ui:Conectar todo}}. Una regla puede poner además una [conexión propia](topic:my-connections), usar los valores de inicio del programa, o dejar un lugar sin conexión, con una nota.

Las reglas se leen de la primera a la última, y **decide la primera que toma el nudo**. Ponga las especiales antes que las generales. Se marca la regla a la que las demás no le dejan nada.

## Ver, revisar, aceptar

La vista {{ui:Nudos}} lista cada lugar con su estado, y el modelo muestra una marca en cada uno. Presione una marca para leer qué dijo de ella cada regla.

| Estado | Qué quiere decir |
|---|---|
| {{ui:Lista}} | La conexión se puede poner |
| {{ui:Como pide su regla}} | Ya está, y nada cambió |
| {{ui:Desactualizada}} | Cambió la regla o el perfil, y ahora pide otra cosa |
| {{ui:No se puede armar}} | Una regla lo toma y ninguna de sus plantillas cabe ahí: se da el motivo |
| {{ui:Ninguna regla}} | Ninguna regla lo toma |
| {{ui:A mano}} | Usted la puso o la cambió: las reglas no la tocan |
| {{ui:Bloqueada o enviada}} | Cambiaría, pero la pieza está bloqueada o ya se envió a taller |

1. Presione {{ui:Revisar y aceptar}}. La ventana dice qué es nuevo, qué se rehace y qué se queda.
2. Se arma una vez el modelo completo como prueba. Si aparece algo mal que no estaba, se dice en qué lugar, y puede dejarlo fuera.
3. Presione {{ui:Aceptar}}. Es un solo paso para deshacer.

La prueba no busca piezas que se encimen: haga después la [revisión de interferencias](topic:clash-check).

## Después de un cambio

- **Usted cambia una conexión a mano:** queda como suya. {{ui:Volver a la regla}}, en {{ui:Propiedades}}, la hace de nuevo como pide la regla.
- **Usted cambia un perfil:** el programa mira las conexiones de esa pieza y pregunta si aplica las reglas o las deja. La respuesta entra en el mismo paso para deshacer. {{ui:Cuando cambia un perfil}}, debajo de la lista de reglas, permite aplicarlas siempre o solo avisar.
- **Usted cambia una regla o una plantilla:** sus conexiones aparecen como desactualizadas hasta que acepte el cambio.

{{ui:Sin conexión}} lista los nudos que quedan sin una, con el motivo. Guarde la lista, o marque un nudo como revisado con una nota.

## Fuerzas y resistencia

Las reglas conocen la fuerza en el extremo de una pieza de dos maneras:

1. **La del ingeniero.** Seleccione la pieza y abra {{ui:Fuerzas en los extremos}} en {{ui:Propiedades}}. Escriba cortante, fuerza axial y momento, en kN o kip según las unidades del proyecto, y diga si son factorizadas (LRFD, EN) o de servicio (ASD). Se quedan con la pieza aunque cambie su conexión.
2. **La del análisis del marco.** Después de [correrlo](topic:frame-analysis), se usa la fuerza mayor de las combinaciones de resistencia en cada extremo. Cuando cambia el modelo, córralo otra vez: mientras tanto, las conexiones hechas con sus fuerzas se quedan como estaban.

Lo que usted escribió va antes que el análisis.

Con fuerzas, una regla puede hacer dos cosas más:

- **Pedir un rango.** En {{ui:Fuerzas}}, elija {{ui:con fuerzas dadas}} y escriba de cuánto a cuánto. No se mira el signo.
- **Pedir la revisión de resistencia.** Con la marca {{ui:Donde se conozcan las fuerzas, usar solo una plantilla que pase la revisión de resistencia}}, la plantilla que no pasa no se usa, y se prueba la siguiente. Es la revisión del propio programa según [AISC 360](topic:connection-checks-aisc) o [EN 1993-1-8](topic:connection-checks).

Lo que no hace:

- Donde no se conoce ninguna fuerza, la conexión se pone y dice **sin revisar**.
- Si una parte de la revisión no se pudo calcular, la plantilla no cuenta como buena. Una placa base suele esperar por esto: sus anclas y su concreto necesitan datos que una plantilla no tiene.
- Una regla no revisa las conexiones propias ni los valores de inicio del programa.

## Usar las reglas en otros proyectos

{{ui:Juegos de reglas…}} guarda las reglas de un proyecto en una lista en esta computadora, o las guarda como estándar de oficina: un archivo con nombre y revisión, con todas las plantillas y conexiones que usan. Al traer un juego, una ventana muestra qué es igual, qué es nuevo y qué tiene distinto el proyecto, y pregunta. No se encima nada.

Un proyecto con reglas o con fuerzas en los extremos necesita esta versión de DetailCraft. La copia para una versión anterior se guarda sin ellas, y lo dice.

Siguiente: [Plantillas de conexión](topic:connection-templates), [Conexiones propias](topic:my-connections).
