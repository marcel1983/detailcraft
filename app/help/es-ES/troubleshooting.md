---
title: Solución de problemas
summary: Qué significan los mensajes de DetailCraft y qué hacer, desde una vista 3D que no aparece hasta conexiones que no se construyen.
keywords: problema, error, no funciona, ayuda, solución, mensaje, rechazado, webgl, en blanco, aviso, no se puede, incidencia
from: 127a96b2
---

La mayoría de los rechazos se explican en la barra de estado de la parte inferior de la pantalla, o en la pestaña {{ui:Problemas}}. Lea primero esos mensajes. Los mensajes siguientes se citan tal como los muestra DetailCraft.

## Falta la vista 3D

**"Este navegador no pudo iniciar los gráficos 3D (WebGL). El modelo, los informes y las exportaciones siguen funcionando."**

El navegador no pudo iniciar WebGL, que es la tecnología de gráficos 3D con la que dibuja DetailCraft.

1. Actualice el navegador a su versión más reciente.
2. Active la aceleración por hardware y vuelva a abrir el navegador (véase más abajo).
3. Actualice el controlador de gráficos o pruebe con otro navegador. Los escritorios remotos y las máquinas virtuales suelen no tener WebGL.
4. Mientras tanto puede seguir trabajando: coloque piezas con el formulario {{ui:Añadir por rejilla}}, lea los informes y exporte. Solo hacer clic en la vista necesita WebGL.

:::chromium
Para activar la aceleración por hardware, abra **Configuración, Sistema** y active **Usar la aceleración de gráficos cuando esté disponible**, y después vuelva a abrir el navegador.
:::

:::firefox
Para activar la aceleración por hardware, abra **Ajustes, General, Rendimiento**, desmarque **Usar la configuración de rendimiento recomendada** y marque **Usar la aceleración por hardware cuando esté disponible**. Reinicie Firefox.
:::

:::safari
Safari tiene WebGL activado de forma predeterminada. Actualice macOS si la vista sigue sin iniciarse y compruebe que ninguna extensión lo bloquea.
:::

Más información en [Navegadores y ordenadores](common:browsers).

## Al hacer clic en la vista no pasa nada

- **No hay nada que capturar cerca del clic.** Las herramientas de colocación toman cruces de rejilla, sitios del acero y las líneas de un [fondo](topic:backgrounds), no el espacio vacío. Acérquese hasta que un punto se ilumine y un pequeño letrero diga qué es, o marque {{ui:Cualquier punto del plano}} en {{ui:Puntos}} ([Dibujar fuera de la rejilla](topic:work-planes)).
- **La herramienta es {{ui:Seleccionar}} y hizo clic en un espacio vacío.** Eso borra la selección.
- **Arrastró.** Si pulsa y suelta a más de unos píxeles de distancia, es un arrastre: gira o desplaza la vista, dibuja una ventana de selección o mueve la pieza sobre la que pulsó.
- **La pieza está cortada.** En {{ui:Planta}} y {{ui:Alzado}}, el acero fuera del corte se oculta y no puede seleccionarse. Cambie a {{ui:3D}}.
- **La intersección está a otro nivel.** En {{ui:3D}}, las intersecciones de varios niveles pueden superponerse en pantalla; el clic toma la más cercana. Use {{ui:Planta}} o {{ui:Alzado}}.

## Mensajes al colocar

| Mensaje | Qué hacer |
|---|---|
| No hay ningún nivel por encima del Nivel 2 al que llegue el pilar. Añada primero un nivel. | Añada un nivel en {{ui:Niveles}}, o haga clic en un nivel inferior |
| Elija otra intersección para el otro extremo. | Hizo clic dos veces en el mismo punto |
| Los dos extremos son el mismo punto. | En {{ui:Añadir por rejilla}}, los puntos "Desde" y "Hasta" son iguales |
| Añada líneas de rejilla en la parte izquierda para colocar piezas. | El modelo no tiene líneas de rejilla en una dirección |
| Perfil desconocido "…" | El perfil no está en el catálogo ni en los perfiles propios del modelo. Elija uno de la lista |
| Ancho de la placa debe estar entre 1 y 5000 mm. / Espesor de la placa debe estar entre 1 y 500 mm. | Ninguna placa puede tener la medida escrita, así que no se colocó ni cambió nada. Escriba una medida dentro de ese intervalo |
| Escriba un número. | Un campo numérico quedó vacío o tiene texto |

## Las conexiones no se construyen

### "Esta viga no termina en una línea de pilar."

Las placas de testa necesitan que el extremo de la viga esté exactamente sobre la línea de un pilar vertical, entre su base y su parte superior (con una tolerancia de 1 mm). Compruebe los {{ui:Extremos (x, y, z mm)}} de la viga y la posición del pilar.

### "Las chapas de testa se hacen para vigas con 30° de pendiente como máximo." / "Una chapa de testa admite una viga con pendiente o una que llega en ángulo en planta, no las dos cosas a la vez."

Use una [cartela de cortante](topic:shear-tabs) en estas uniones: admite una pendiente de hasta 60°, y una pendiente junto con un ángulo en planta.

### "Las placas de testa necesitan la viga vertical (giro 0)."

Vuelva a poner el {{ui:Giro (°)}} de la viga en 0.

### "Las placas de testa necesitan una viga de perfil en I." / "Las placas de testa necesitan un pilar de perfil en I."

Solo los perfiles en I (W, IPE, HEA, HEB o un perfil en I personalizado) admiten chapas de testa. Una [cartela de cortante](topic:shear-tabs) también admite una viga de perfil en U.

### "El extremo de la viga ya no está en la línea del pilar."

Movió la viga o el pilar después de añadir la conexión. Devuélvalo a su posición, o borre la conexión.

### "Las conexiones reducen esta pieza a nada."

Las conexiones de ambos extremos recortan la pieza más de lo que mide, por ejemplo una viga muy corta entre dos pilares de gran canto. Compruebe los extremos de la pieza y el espesor de la placa.

### "Este elemento es demasiado corto para sus conexiones: …"

Es un aviso. Las conexiones dejan algo de la pieza, pero menos de lo que necesitan a lo largo de ella. DetailCraft construye la pieza tal como está y no cambia nada. A lo largo de la pieza, un extremo necesita:

- la soldadura en ángulo a una chapa de testa, una placa de base o una placa de inglete, o el bisel de una soldadura a tope allí;
- el agujero de tornillo más alejado de la pieza, con su distancia al borde;
- lo que va soldado a lo largo de la pieza: el ala de un casquillo de alma, una cartela o una chapa en la ranura de un tubo, un acartelamiento, los rigidizadores de una placa de base o de un inglete;
- entre dos chapas de testa (o placa de base y placa de inglete), sitio para meter un tornillo desde el lado de la pieza, tal como está dibujado: la longitud del tornillo y su cabeza. Metido desde el otro lado, puede necesitar menos.

Lo que necesitan los dos extremos en la misma cara de la pieza se suma. El mensaje habla del "lado más corto" cuando un extremo está cortado en ángulo, porque la soldadura lo rodea por completo.

La comprobación según EN 1993-1-8 no da por buenas las uniones que no tienen sitio: dicen "no comprobado" ([Qué no se comprueba](topic:connection-checks#what-is-not-checked)).

Compruebe primero los {{ui:Extremos (x, y, z mm)}} de la pieza: un número equivocado ahí es la causa habitual. Si no, use una placa, una soldadura o un grupo de tornillos más pequeño, u otra conexión.

No se mira: las placas de los dos extremos que chocan entre sí (las encuentra [Comprobar interferencias](topic:clash-check)), el sitio para una llave o una antorcha ([Comprobaciones de constructibilidad](topic:constructability)), las barras de anclaje, un inglete sin placas, la chapa que sujeta una correa, lo que las conexiones de otras piezas necesitan de esta ni la resistencia. Que una pieza no tenga este mensaje no quiere decir que se haya comprobado nada de esto.

### "No hay otras uniones como esta … sin conexión."

{{ui:Similares}} copia solo a las uniones con el mismo perfil de viga y el mismo perfil de pilar, donde la viga llega al pilar de la misma manera (al ala, al alma o en ángulo), que todavía no tienen conexión.

### "Ambos extremos ya tienen conexiones." / "Este pilar ya tiene una placa de base."

Seleccione la conexión existente para cambiarla, o bórrela primero.

### "Gramil: escriba un número de 0 a 10000." / "Espesor de la placa debe estar entre 1 y 500 mm."

Un ajuste de una conexión se escribió fuera de su intervalo. El mensaje empieza con el nombre de la casilla y la conexión no cambia: escriba un número dentro del intervalo. {{ui:Grupo de tornillos elevado}} puede ser menor que 0, para bajar los tornillos, en una cartela de cortante y en la chapa del alma de una unión a momento, no en casquillos de alma.

## Avisos en la pestaña Problemas

Los avisos no impiden construir una conexión ni una zapata; le piden que la compruebe. Los avisos de distancia al borde y de separación usan los mínimos de AISC 360-22 o EN 1993-1-8: la norma de cálculo del proyecto o, si no hay ninguna elegida, la que corresponde a la calidad del tornillo. Consulte [Separación de tornillos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances). Estos avisos no son una comprobación de resistencia; para eso consulte [Comprobar una unión según EN 1993-1-8](topic:connection-checks).

Sea cual sea la norma de cálculo, DetailCraft también avisa de lo que ningún taller puede hacer: un diámetro de tornillo o de barra menor que 1 mm (pulgadas escritas como milímetros), un agujero más pequeño que su tornillo o su barra, tornillos o barras de anclaje más juntos que el diámetro de uno de ellos o de su agujero (un paso o un gramil de 0, o en pulgadas), y una soldadura en ángulo menor que 1 mm. La unión se construye igualmente con los números escritos, y sus planos y listas los muestran: corríjalos antes de emitir nada. Un archivo guardado con un número así se abre sin cambios y lo muestra en la lista. Un diámetro de tornillo, de barra o de agujero de 0 no se acepta al escribirlo: un mensaje dice que debe ser mayor que 0; solo aparece en la lista cuando viene en un archivo. Un tamaño de soldadura de 0 quiere decir que nadie lo ha dado todavía: aparece como no definido y los planos dicen PENDIENTE. La [comprobación EN de uniones](topic:connection-checks) no da por buena una unión así. No se avisa de un agujero mucho más grande que su tornillo.

"un agujero está fuera del extremo de la pieza" significa que la x de un agujero es menor que 0 o mayor que la longitud de corte. Recuerde que x se mide desde el inicio del corte, después de que las conexiones recorten la pieza.

## Los cambios en zapatas se rechazan

| Mensaje | Qué hacer |
|---|---|
| El recubrimiento no deja espacio para barras en esta zapata. | Haga la zapata más grande o el recubrimiento más pequeño |
| La zapata es demasiado poco profunda para dos capas de barras dentro del recubrimiento. | Hágala más profunda o reduzca el recubrimiento |
| Las barras de arranque no caben dentro de la zapata con 75 mm de recubrimiento. | Menos arranques, separación menor o una zapata más grande |
| La separación de las barras debe estar entre 50–1000 mm. | Escriba una separación dentro de ese rango |
| La longitud debe estar entre 300–50000 mm. | Las zapatas tienen límites de tamaño: longitud y anchura de 300 a 50000, profundidad de 150 a 10000 |
| Giro (°): escriba un número de -360 a 360. | El mensaje empieza con el nombre de la casilla y da su intervalo. {{ui:Centro x}} y {{ui:Centro y}} admiten de -10000000 a 10000000 mm; {{ui:Cota superior z}}, de -1000000 a 1000000 mm |

## Se rechaza una escalera, un perfil personalizado o un recubrimiento

No se cambia ni se añade nada. El mensaje indica la casilla en la que escribió.

| Mensaje | Qué hacer |
|---|---|
| Contrahuella máxima permitida: escriba un número de 100 a 300. | Cada número de una escalera tiene su intervalo: el mensaje empieza con el nombre de la casilla y lo indica. El generador de escaleras de acero tiene sus propios intervalos |
| "Canto d (mm)" debe ser un número positivo de milímetros. / Canto d (mm): escriba un número mayor que 0, hasta 5000. | Una dimensión de un perfil personalizado está vacía, es 0 o pasa de 5000 mm. Solo el radio de acuerdo puede ser 0 |
| Recubrimiento, inferior (mm): escriba un número de 5 a 150. | Las losas y los muros de hormigón admiten un recubrimiento de 5 a 150 mm; las vigas y los pilares, de 10 a 150 mm |

## Las rejillas y los niveles se rechazan

| Mensaje | Qué hacer |
|---|---|
| Rejillas numeradas: indique una separación entre cada par de líneas (4). | Cuente sus huecos: cinco líneas necesitan cuatro separaciones |
| Rejillas con letras: las separaciones deben ser milímetros positivos. | Ni ceros, ni negativos, ni texto |
| Rejillas numeradas: las etiquetas de rejilla deben ser distintas. | Dos líneas tienen la misma etiqueta |
| Como máximo 60 líneas de rejilla en cada dirección. | Divida el modelo |
| Mantenga al menos un nivel. | Ha borrado todas las filas de nivel |
| Cada nivel necesita un nombre. / Dos niveles se llaman "…". | Dé a cada nivel un nombre distinto |

## Abrir un archivo falla

| Mensaje | Causa |
|---|---|
| DetailCraft abre sus propios modelos (.detailcraft o un .detailcraft.json anterior), archivos IFC (.ifc), dibujos DXF, DWG y PDF como fondo, y STEP, OBJ y STL como modelo de referencia. | El archivo es de otro tipo, por ejemplo el modelo de otro programa |
| Este no es un modelo de DetailCraft (no es JSON). | El archivo está dañado o es otro JSON |
| Este no es un modelo de DetailCraft. | Un archivo JSON de otro programa |
| Este modelo lo guardó un DetailCraft más reciente (formato 2). | Ábralo con el DetailCraft más reciente que lo guardó |
| Ese archivo es demasiado grande para ser un modelo de DetailCraft. | Más de 400 MB |
| Este archivo es más grande de lo que abre la aplicación | Contiene más elementos, uniones u otras cosas de las que caben; el mensaje dice cuántos quedarían fuera. Cancele y divídalo en dos donde se hizo |
| La comprobación se detuvo por un error: sin comprobar | Una de las listas de {{ui:Problemas}} no se pudo calcular. Está vacía por eso, no porque todo esté bien. Guarde, abra el modelo de nuevo y, si se repite, comuníquelo |

Cuando un archivo se abre con avisos como "2 piezas no eran válidas y se han dejado fuera.", el resto del modelo está bien. No sobrescriba el original hasta haber comprobado qué se dejó fuera.

## Un modelo grande

Con miles de elementos, la ventana sigue respondiendo mientras trabaja:

- Al abrir o cambiar un modelo, primero aparece la imagen. Las listas de {{ui:Problemas}} vienen después; mientras tanto, una línea dice que se está comprobando el modelo. Un informe, PDF o CSV de los problemas espera a que la comprobación termine. Si cambia el modelo entretanto, la comprobación empieza de nuevo y conserva lo que ya tenía de las uniones que usted no tocó.
- Los {{ui:Problemas}} se agrupan por lo que está mal. Pulse un grupo para ver sus líneas; aparecen más al desplazarse. Los números sobre la vista juntan los problemas que están cerca unos de otros; acérquese para separarlos.
- Las piezas, los tornillos y los taladros demasiado pequeños para verse de lejos no se dibujan hasta que usted se acerca. Aun así se pueden seleccionar.

Si sigue lento, oculte las fases en las que no trabaja o los tornillos, cierre otras pestañas y compruebe que el navegador use la aceleración por hardware (vea [Falta la vista 3D](topic:troubleshooting#the-3d-view-is-missing)). Con más de unos 5000 elementos es más cómodo un archivo por fase o por zona.

## Exportaciones

| Mensaje | Causa |
|---|---|
| Todavía no hay nada que exportar. | {{ui:IFC}} con un modelo vacío |
| Ninguna de las piezas puede ir a un archivo NC. | Todas las piezas son de un tipo que se queda sin archivo; consulte [Qué no se escribe](topic:nc-export#what-is-not-written) |
| Sin archivo (piezas que un archivo NC aún no puede llevar, o que se compran a medida): … | Esas marcas se quedan sin archivo NC; el resto sí se escribió. {{ui:Revisar archivos NC…}} en {{ui:Salida}} › {{ui:Más}} dice el motivo de cada una; consulte [Qué no se escribe](topic:nc-export#what-is-not-written) |
| No hay zapatas, así que no hay barras que programar. | {{ui:Doblado}} sin zapatas |
| … carácter(es) fuera de la fuente del PDF se imprimen como "?". | El nombre del modelo o una calidad tiene caracteres que la fuente del PDF no tiene |

{{ui:Plano de taller}} aparece desactivado: el modelo todavía no tiene piezas.

## Las descargas no aparecen

Cada guardado y cada exportación es una descarga del navegador. Compruebe la lista de descargas de su navegador. Si el navegador pregunta antes de descargar varios archivos, o bloquea las descargas desde este sitio, permítalas. En Safari, compruebe el botón de descargas de la barra de herramientas.

## Las teclas no hacen nada

- El cursor está en un campo de texto o numérico: las teclas de herramientas y {{key:Delete}} se ignoran allí para que pueda escribir. Pulse {{key:Tab}} o haga clic en la vista.
- Hay un cuadro de diálogo abierto: ciérrelo primero.
- El navegador tiene el teclado (por ejemplo, la barra de direcciones): haga clic dentro de DetailCraft.
- {{key:Ctrl+Shift+F}} usa la tecla Ctrl incluso en un Mac.

## Problemas sin conexión

El botón {{ui:Guardar para uso sin conexión}} de la barra de aplicaciones muestra en qué estado está la copia sin conexión. Cómo funciona el guardado: [Trabajar sin conexión](common:offline).

| El botón muestra | Qué significa | Qué hacer |
|---|---|---|
| {{ui:Guardar para uso sin conexión}} | Todavía no hay copia sin conexión en este navegador | Elíjalo con conexión |
| Guardando 5 de 20 | El guardado está en curso | Espere a {{ui:Listo sin conexión}}; mantenga la pestaña abierta |
| {{ui:Listo sin conexión}} | DetailCraft, su vista 3D, todas las exportaciones y esta ayuda funcionan sin conexión | Nada. Haga clic para {{ui:Guardar de nuevo (obtener la versión más reciente)}} o {{ui:Quitar la copia sin conexión}} |
| {{ui:No se pudo guardar}} | Algunos archivos no se descargaron | Compruebe su conexión y haga clic para volver a intentarlo |
| {{ui:Sin conexión no disponible}} | Esta ventana no puede guardar una copia sin conexión: las ventanas privadas y algunos equipos administrados lo impiden | Use una ventana normal o trabaje en línea |

Si no tiene conexión y el botón no muestra {{ui:Listo sin conexión}}, no recargue ni cierre la pestaña: lo que ya se ha cargado sigue funcionando. Guarde su modelo con {{key:Mod+S}} y espere a tener conexión de nuevo.

## Trabajo sin guardar

Si el navegador pregunta si quiere salir de la página, DetailCraft tiene cambios sin guardar. Elija quedarse y después pulse {{key:Mod+S}}. Mientras el modelo tenga cambios sin guardar, DetailCraft guarda una copia en este navegador. Si la pestaña o el navegador se cierran antes de guardar, la próxima vez que abra DetailCraft le preguntará **¿Recuperar su trabajo?**: recupere la copia o descártela. Consulte [Recuperar su trabajo](common:recover).

## Sigue sin funcionar

Anote lo que hizo y el mensaje exacto, y comuníquelo a través de la [página de soporte](https://getcadcraft.com/support).
