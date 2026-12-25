---
title: Solución de problemas
summary: Qué significan los mensajes de DetailCraft y qué hacer, desde una vista 3D que no aparece hasta conexiones que no se construyen.
keywords: problema, error, no funciona, ayuda, solución, mensaje, rechazado, webgl, en blanco, advertencia, no puede, incidencia
from: ad514729
---

La mayoría de los rechazos se explican en la barra de estado de la parte inferior de la pantalla, o en la pestaña {{ui:Problemas}}. Lea primero esos mensajes. Los mensajes siguientes se citan tal como los muestra DetailCraft.

## Falta la vista 3D

**"Este navegador no pudo iniciar los gráficos 3D (WebGL). El modelo, los reportes y las exportaciones siguen funcionando."**

El navegador no pudo iniciar WebGL, los gráficos 3D con los que dibuja DetailCraft.

1. Actualice el navegador a su versión más reciente.
2. Active la aceleración por hardware y reinicie el navegador (vea abajo).
3. Actualice el controlador de gráficos o pruebe otro navegador. Los escritorios remotos y las máquinas virtuales suelen no tener WebGL.
4. Mientras tanto puede seguir trabajando: coloque miembros con el formulario {{ui:Agregar por ejes}}, lea los reportes y exporte. Solo hacer clic en la vista necesita WebGL.

:::chromium
Para activar la aceleración por hardware, abra **Configuración, Sistema** y active **Usar aceleración de gráficos cuando esté disponible**; luego reinicie.
:::

:::firefox
Para activar la aceleración por hardware, abra **Configuración, General, Rendimiento**, desmarque **Usar la configuración de rendimiento recomendada** y marque **Usar aceleración por hardware cuando esté disponible**. Reinicie Firefox.
:::

:::safari
Safari tiene WebGL activado de forma predeterminada. Actualice macOS si la vista sigue sin iniciarse, y revise que ninguna extensión lo bloquee.
:::

Más en [Navegadores y equipos](common:browsers).

## Hacer clic en la vista no hace nada

- **No hay nada que tomar cerca del clic.** Las herramientas de colocación toman cruces de ejes, lugares del acero y las líneas de un [fondo](topic:backgrounds), no el espacio vacío. Acérquese hasta que un punto se ilumine y un pequeño letrero diga qué es, o marque {{ui:Cualquier punto del plano}} en {{ui:Puntos}} ([Dibujar fuera de los ejes](topic:work-planes)).
- **La herramienta es {{ui:Seleccionar}} y hizo clic en un espacio vacío.** Eso borra la selección.
- **Arrastró.** Si el botón se presiona y se suelta a más de unos pocos píxeles de distancia, es un arrastre: gira o desplaza la vista, dibuja una ventana de selección o mueve la pieza sobre la que presionó.
- **La pieza está cortada.** En {{ui:Planta}} y {{ui:Elevación}}, el acero fuera del corte se oculta y no se puede hacer clic en él. Cambie a {{ui:3D}}.
- **La intersección está en otro nivel.** En {{ui:3D}}, las intersecciones de varios niveles pueden encimarse en pantalla; el clic toma la más cercana. Use {{ui:Planta}} o {{ui:Elevación}}.

## Mensajes al colocar

| Mensaje | Qué hacer |
|---|---|
| No hay nivel por encima de Nivel 2 al que llegue la columna. Agregue primero un nivel. | Agregue un nivel en {{ui:Niveles}}, o haga clic en un nivel inferior |
| Elija otra intersección para el otro extremo. | Hizo clic dos veces en el mismo punto |
| Los dos extremos son el mismo punto. | En {{ui:Agregar por ejes}}, los puntos "Desde" y "Hasta" son iguales |
| Agregue líneas de eje a la izquierda para colocar miembros. | El modelo no tiene líneas de eje en una dirección |
| Perfil desconocido "…" | El perfil no está en el catálogo ni en los perfiles personalizados del modelo. Elija uno de la lista |
| Escriba un número. | Un campo numérico quedó vacío o tiene texto |

## Las conexiones no se construyen

### "Esta viga no termina en una línea de columna."

Las placas de extremo necesitan que el extremo de la viga esté exactamente sobre la línea de una columna vertical, entre su base y su parte superior (dentro de 1 mm). Revise los {{ui:Extremos (x, y, z mm)}} de la viga y la posición de la columna.

### "Las placas de extremo se construyen para vigas con 30° de pendiente como máximo." / "Una placa de extremo acepta una viga con pendiente o una que llega en ángulo en planta, no las dos cosas a la vez."

Use una [placa de cortante](topic:shear-tabs) en estas uniones: admite una pendiente de hasta 60°, y una pendiente junto con un ángulo en planta.

### "Las placas de extremo necesitan la viga vertical (rotación 0)."

Regrese la {{ui:Rotación (°)}} de la viga a 0.

### "Las placas de extremo necesitan una viga de perfil en I." / "Las placas de extremo necesitan una columna de perfil en I."

Solo los perfiles en I (W, IPE, HEA, HEB o un perfil I personalizado) admiten placas de extremo. Una [placa de cortante](topic:shear-tabs) también admite una viga de canal.

### "El extremo de la viga ya no está en la línea de la columna."

Movió la viga o la columna después de agregar la conexión. Regrésela o borre la conexión.

### "Las conexiones redujeron este miembro a nada."

Las conexiones de ambos extremos recortan el miembro más de lo que mide, por ejemplo una viga muy corta entre dos columnas profundas. Revise los extremos del miembro y el espesor de la placa.

### "No hay otras uniones como esta … sin conexión."

{{ui:Similares}} solo copia a uniones con el mismo perfil de viga y el mismo perfil de columna, donde la viga llega a la columna de la misma manera (al patín, al alma o en ángulo), que aún no tengan conexión.

### "Ambos extremos ya tienen conexiones." / "Esta columna ya tiene una placa base."

Seleccione la conexión existente para cambiarla, o bórrela primero.

## Advertencias en la pestaña Problemas

Las advertencias no impiden construir una conexión o una zapata; piden que la revise. Las de borde y espaciamiento usan los mínimos de AISC 360-22 o EN 1993-1-8: la norma de diseño del proyecto o, si no hay ninguna elegida, la que corresponde al grado del perno. Vea [Separación de pernos y distancias al borde](topic:constructability#bolt-spacing-and-edge-distances). Estas advertencias no son una revisión de resistencia; para eso vea [Revisar una conexión según EN 1993-1-8](topic:connection-checks).

"un agujero está fuera del extremo de la pieza" significa que la x de un agujero es menor que 0 o mayor que la longitud de corte. Recuerde que x se mide desde el inicio del corte, después de que las conexiones recortan la pieza.

## Se rechazan los cambios en zapatas

| Mensaje | Qué hacer |
|---|---|
| El recubrimiento no deja espacio para varillas en esta zapata. | Haga la zapata más grande o el recubrimiento más pequeño |
| La zapata es demasiado poco profunda para dos capas de varillas dentro del recubrimiento. | Hágala más profunda o reduzca el recubrimiento |
| Las varillas de arranque no caben dentro de la zapata con 75 mm de recubrimiento. | Menos arranques, separación más cerrada o una zapata más grande |
| La separación de varillas debe estar entre 50–1000 mm. | Escriba una separación dentro de ese rango |
| La longitud debe estar entre 300 y 50000 mm. | Las zapatas tienen límites de tamaño: longitud y ancho de 300 a 50000, profundidad de 150 a 10000 |

## Se rechazan ejes y niveles

| Mensaje | Qué hacer |
|---|---|
| Ejes numerados: indique una separación entre cada par de líneas (4). | Cuente sus espacios: cinco líneas necesitan cuatro separaciones |
| Ejes con letras: las separaciones deben ser milímetros positivos. | Sin ceros, negativos ni texto |
| Ejes numerados: las etiquetas de eje deben ser distintas. | Dos líneas tienen la misma etiqueta |
| Máximo 60 líneas de eje en cada dirección. | Divida el modelo |
| Conserve al menos un nivel. | Quitó todas las filas de nivel |
| Cada nivel necesita un nombre. / Dos niveles se llaman "…". | Dé a cada nivel un nombre distinto |

## Falla la apertura de un archivo

| Mensaje | Causa |
|---|---|
| DetailCraft abre sus propios modelos (.detailcraft o un .detailcraft.json anterior), archivos IFC (.ifc), dibujos DXF, DWG y PDF como fondo, y STEP, OBJ y STL como modelo de referencia. | El archivo es de otro tipo, por ejemplo el modelo de otro programa |
| Este no es un modelo de DetailCraft (no es JSON). | El archivo está dañado o es otro JSON |
| Este no es un modelo de DetailCraft. | Un archivo JSON de otro programa |
| Este modelo fue guardado por una versión más nueva de DetailCraft (formato 2). | Ábralo en la versión más nueva de DetailCraft que lo guardó |
| Ese archivo es demasiado grande para ser un modelo de DetailCraft. | Más de 400 MB |
| Este archivo es más grande de lo que abre la aplicación | Trae más miembros, conexiones u otras cosas de las que caben; el mensaje dice cuántos quedarían fuera. Cancele y divídalo en dos donde se hizo |
| La revisión se detuvo por un error: sin revisar | Una de las listas de {{ui:Problemas}} no se pudo calcular. Está vacía por eso, no porque todo esté bien. Guarde, abra el modelo de nuevo y, si se repite, repórtelo |

Cuando un archivo se abre con advertencias como "2 miembros no eran válidos y se omitieron.", el resto del modelo está bien. No guarde sobre el original hasta haber revisado lo que se omitió.

## Un modelo grande

Con miles de miembros, la ventana sigue respondiendo mientras trabaja:

- Al abrir o cambiar un modelo, primero aparece la imagen. Las listas de {{ui:Problemas}} vienen después; mientras tanto, una línea dice que se está revisando el modelo. Un informe, PDF o CSV de los problemas espera a que la revisión termine. Si cambia el modelo entretanto, la revisión empieza de nuevo y conserva lo que ya tenía de las conexiones que usted no tocó.
- Los {{ui:Problemas}} se agrupan por lo que está mal. Pulse un grupo para ver sus líneas; aparecen más al desplazarse. Los números sobre la vista juntan los problemas que están cerca unos de otros; acérquese para separarlos.
- Las piezas, los pernos y los agujeros demasiado pequeños para verse de lejos no se dibujan hasta que usted se acerca. Aun así se pueden seleccionar.

Si sigue lento, oculte las fases en las que no trabaja o los pernos, cierre otras pestañas y revise que el navegador use la aceleración por hardware (vea [Falta la vista 3D](topic:troubleshooting#the-3d-view-is-missing)). Con más de unos 5000 miembros es más cómodo un archivo por fase o por zona.

## Exportaciones

| Mensaje | Causa |
|---|---|
| No hay nada que exportar todavía. | {{ui:IFC}} con un modelo vacío |
| Ninguna de las piezas puede ir a un archivo NC. | Todas las piezas son de un tipo que se queda sin archivo; vea [Qué no se escribe](topic:nc-export#what-is-not-written) |
| Sin archivo (piezas que un archivo NC aún no puede llevar, o que se compran a medida): … | Esas marcas se quedan sin archivo NC; el resto sí se escribió. {{ui:Revisar archivos NC…}} en {{ui:Salida}} › {{ui:Más}} dice el motivo de cada una; vea [Qué no se escribe](topic:nc-export#what-is-not-written) |
| No hay zapatas, así que no hay varillas que programar. | {{ui:Doblado}} sin zapatas |
| … carácter(es) fuera de la fuente del PDF se imprimieron como "?". | El nombre del modelo o un grado tiene caracteres que la fuente del PDF no tiene |

{{ui:Plano de taller}} desactivado: el modelo todavía no tiene piezas.

## No aparecen las descargas

Cada guardado y exportación es una descarga del navegador. Revise la lista de descargas de su navegador. Si el navegador pregunta antes de descargar varios archivos, o bloquea las descargas de este sitio, permítalas. En Safari, revise el botón de descargas de la barra de herramientas.

## Las teclas no hacen nada

- El cursor está en un campo de texto o numérico: las teclas de herramientas y {{key:Delete}} se ignoran ahí para que pueda escribir. Pulse {{key:Tab}} o haga clic en la vista.
- Hay un cuadro de diálogo abierto: ciérrelo primero.
- El navegador tiene el teclado (por ejemplo, la barra de direcciones): haga clic dentro de DetailCraft.
- {{key:Ctrl+Shift+F}} usa Control incluso en una Mac.

## Problemas sin conexión

El botón {{ui:Guardar para usar sin conexión}} de la barra de aplicaciones muestra en qué estado está la copia sin conexión. Cómo funciona el guardado: [Trabajar sin conexión](common:offline).

| El botón dice | Qué significa | Qué hacer |
|---|---|---|
| {{ui:Guardar para usar sin conexión}} | Todavía no hay copia sin conexión en este navegador | Elíjalo con conexión |
| Guardando 5 de 20 | El guardado está en curso | Espere a {{ui:Lista sin conexión}}; mantenga la pestaña abierta |
| {{ui:Lista sin conexión}} | DetailCraft, su vista 3D, todas las exportaciones y esta ayuda funcionan sin conexión | Nada. Haga clic para {{ui:Guardar de nuevo (obtener la versión más reciente)}} o {{ui:Quitar la copia sin conexión}} |
| {{ui:No se pudo guardar}} | Algunos archivos no se descargaron | Revise su conexión y haga clic para intentar de nuevo |
| {{ui:Sin conexión no disponible}} | Esta ventana no puede guardar una copia sin conexión: las ventanas privadas y algunas computadoras administradas lo bloquean | Use una ventana normal o trabaje en línea |

Si está sin conexión y el botón no dice {{ui:Lista sin conexión}}, no recargue ni cierre la pestaña: lo que ya se cargó sigue funcionando. Guarde su modelo con {{key:Mod+S}} y espere hasta volver a tener conexión.

## Trabajo sin guardar

Si el navegador pregunta si desea salir de la página, DetailCraft tiene cambios sin guardar. Elija quedarse en la página y luego pulse {{key:Mod+S}}. Si la pestaña o el navegador se detuvieron antes de que guardara, abra DetailCraft otra vez en el mismo navegador: pregunta **¿Recuperar su trabajo?** y le devuelve la copia que conservó. Vea [Recuperar su trabajo](common:recover).

## Sigue sin funcionar

Anote lo que hizo y el mensaje exacto, y escríbanos a través de la [página de soporte](https://getcadcraft.com/support).
