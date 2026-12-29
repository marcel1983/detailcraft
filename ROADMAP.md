# Hoja de ruta de este fork

Qué se está desarrollando en este fork de DetailCraft, en qué orden y qué falta. No es la hoja de ruta del [proyecto original](https://github.com/getcadcraft/detailcraft) ni promete fechas. El punto de partida fue una comparación con los programas comerciales de detallado de acero, y el orden es por importancia para el taller.

Actualizado: 25 de diciembre de 2026.

| Grupo | Contenido | Estado |
|---|---|---|
| 1 | Mejoras cortas | Integrado |
| 2 | Planos | Integrado |
| 3 | Conexiones y revisión AISC 360 | Integrado |
| 4 | Conexiones paramétricas propias | Integrado |
| 5 | Trabajos grandes y especializados | Integrado |
| 6, parte 1 | Perfiles curvos | Integrado |
| 6, parte 2 | Asistente de escaleras | Integrado |
| 6, parte 3 | Conexiones y modelado que faltaban | Integrado |
| 6, lo demás | Faltantes de la ayuda del programa: refuerzo, análisis, archivos y otros | Pendiente |
| Después | Asistente para tanques metálicos | Empezado: cálculo del cuerpo, el fondo, el viento, el sismo y los anclajes, formulario que hace el cuerpo por anillos con sus anclajes, silletas, registros y boquillas, y un tanque de ejemplo |

«Integrado» quiere decir que está en la rama `main` de este fork.

## Integrado

**Grupo 1. Mejoras cortas** ([PR 94](https://github.com/marcel1983/detailcraft/pull/94))
- Perfiles MC, M, HP, WT, MT y ST, y C y Z formados en frío.
- Recortar, extender, dividir y unir piezas; arreglos de agujeros; selección por propiedades.
- Pesos netos, tuercas y arandelas, y todas las listas en Excel.
- Límites de pernos según AISC 360, contraflecha y conectores de cortante.

**Grupo 2. Planos** ([PR 95](https://github.com/marcel1983/detailcraft/pull/95), [97](https://github.com/marcel1983/detailcraft/pull/97) y [98](https://github.com/marcel1983/detailcraft/pull/98))
- Cajetines propios con campos y logo.
- Notas con flecha, y marcas, vistas y cotas que se mueven a mano.
- Cortes y detalles propios, varias piezas por hoja y símbolos de soldadura editables.
- Tramos de las piezas empalmadas en la lista de partes.

**Grupo 3. Conexiones y revisión AISC 360** ([PR 99](https://github.com/marcel1983/detailcraft/pull/99), [100](https://github.com/marcel1983/detailcraft/pull/100) y [101](https://github.com/marcel1983/detailcraft/pull/101))
- Cartelas de arriostramiento, conexiones de cortante, a tubos, de momento, empalmes y placas base.
- Ranuras reales en tubos y soldaduras puestas a mano.
- Revisión según AISC 360-22 (LRFD o ASD) con reporte en PDF.

**Grupo 4. Conexiones paramétricas propias** ([PR 102](https://github.com/marcel1983/detailcraft/pull/102))
- Guardar una unión modelada a mano con los números que pueden cambiar, y ponerla en otras uniones.

**Grupo 5, parte 1** ([PR 103](https://github.com/marcel1983/detailcraft/pull/103))
- Planos de trabajo y más ejes: girados, inclinados o radiales.
- Reglas de numeración de marcas.
- DXF, DWG y PDF como fondo del modelo.
- Archivos NC para la mayoría de las piezas que no los tenían.

**Grupo 5, parte 2**
- Generadores de armaduras, marcos con largueros y escaleras de caracol.
- Modelos de otras disciplinas (IFC, STEP, OBJ, STL) y revisión de choques con holgura.
- Intercambio en BCF, SDNF y CIS/2, y sólidos en STEP.

**Grupo 5, parte 3**
- Estado de producción pieza por pieza, lotes, tabla para el taller, etiquetas, cargas de camión y listas de envío.
- Versiones del modelo, comparación con lo que ya estaba hecho en el taller, y unión de las copias de dos personas.
- Modelo central en una computadora del taller, con usuarios, permisos por proyecto y por fase, historial y copias para trabajar sin conexión.
- Varias personas a la vez sin perder el trabajo de nadie: el concreto, los ejes y los niveles se envían uno por uno; dos copias con piezas nuevas entran completas aunque tengan los mismos números internos; las diferencias se responden todas juntas, por persona, tipo o fase; y la copia diaria lleva las versiones y el historial ([ayuda](app/help/shop-server.md)).
- Servidor del taller: los borrados grandes preguntan antes, guardan el modelo como estaba y le avisan a quien administra el proyecto; permisos por clase de trabajo (miembros, conexiones, concreto, escaleras, planos, ajustes) además de por fase; y volver a una versión pide también el permiso de detallar. Un proyecto de antes sigue igual hasta que se acepte en su página ([ayuda](app/help/shop-server.md)).
- Servidor del taller: deshacer lo que hizo una persona, o lo que trajo una copia unida, y dejar lo que hicieron los demás. Antes muestra qué cambia, pregunta por lo que otros hicieron encima y dice qué no se puede deshacer y por qué; la versión anterior queda guardada, y deshacer también se puede deshacer. No cambia el orden de las listas, ni lo dicho del taller, los planos emitidos, las versiones o las incidencias ([ayuda](app/help/shop-server.md)).
- Servidor del taller: un proyecto que se quitó se puede recuperar desde la página Proyectos, con sus versiones, sus personas y sus permisos; sigue siendo el mismo, así que las copias tomadas antes se pueden unir. El programa nunca borra uno. Las copias diarias también los guardan. Además, los archivos del programa van comprimidos a los navegadores que lo piden, cerca de la tercera parte de lo que eran ([ayuda](app/help/shop-server.md)).
- Servidor del taller: historial del proyecto con filtros (persona, tiempo, qué, clase de trabajo, fase, pieza), hasta donde se guarda, con deshacer desde ahí y una tabla para hoja de cálculo; quién cambió permisos, avisos, nombres y versiones, y quién quitó o recuperó un proyecto, con nombre y hora. Nadie puede cambiar ni quitar una línea. El navegador guarda los archivos del programa: desde la segunda visita no vuelve a pedir ninguno, y después de actualizar nunca se mezclan los viejos con los nuevos ([ayuda](app/help/shop-server.md)).
- Enviar a producción: congela lo que ya va al taller (planos de partes y ensambles, marcas, cantidades, listas y archivos NC) mientras el resto del proyecto cambia. Las piezas iguales que se hacen después reciben otra marca, lo enviado solo cambia con una revisión y sus archivos se obtienen de nuevo como fueron; vale también con varias personas a la vez y al unir copias ([ayuda](app/help/send-to-production.md)). Falta: congelar también plantas, elevaciones, detalles de obra, IFC, KISS y acomodo de placas; pasar las notas de una hoja a la marca nueva; y el concreto, que sigue con su propio registro de listas de varillas.
- Servidor del taller: permisos por zona. Quien administra dibuja partes del edificio con nombre (por ejes, por cruces en la planta o escribiendo las esquinas, con alturas si hace falta) y da a cada persona las suyas; esa persona cambia solo las piezas que están completas ahí, y el programa dice de inmediato qué pieza queda fuera, también sin conexión. La página muestra la planta con las zonas, las piezas que cruzan un borde y cuántas piezas puede cambiar cada quien; se avisa al vecino cuando una conexión del borde cambia, y el historial se filtra por zona. Unir una copia con cientos de cambios fuera de la zona ya no hace esperar a los demás. Falta ver las zonas en la vista 3D ([ayuda](app/help/shop-server.md)).
- Servidor del taller: piezas reservadas. Quien trabaja en unas piezas las reserva por un tiempo; los demás ven quién las tiene y hasta cuándo, en la vista 3D y en las propiedades, y el servidor no deja que las cambien. Termina sola, se puede pedir a quien la tiene, y quien administra puede terminarla con un motivo que queda en el historial. Quien tiene solo unas zonas o fases ya puede emitir los planos de taller de sus propias piezas ([ayuda](app/help/shop-server.md)).
- Servidor del taller: pedir un cambio en una pieza reservada. Un cambio de otra persona que toca la pieza, o que modifica lo que se fabrica en ella por medio de una conexión, no entra: se guarda y se le pide a quien la tiene. Esa persona ve qué cambia y lo deja entrar, suelta la pieza o dice que no con un motivo. El sí se revisa otra vez con el modelo de ese momento, y solo entra lo que vio. También desde el trabajo sin conexión y desde una copia que se une ([ayuda](app/help/shop-server.md)). Falta ver el cambio en 3D antes de contestar.
- Servidor del taller: desde fuera, con seguridad. El servidor solo responde a su computadora y a redes privadas (la del taller y la de una VPN); a los demás les dice por qué no y qué hacer. `detailcraft-server check` y «Desde fuera» en Estado dicen qué está bien, qué hay que corregir y qué no se puede saber desde ahí. Cada persona ve dónde tiene su entrada abierta y la puede cerrar, y quien administra ve las de todos. El programa no abre nada en el router ni llama a internet. Unir una copia muy grande tarda cerca de la tercera parte ([ayuda](app/help/shop-server.md)).

**Grupo 5, parte 4**
- Conexiones de momento soldadas directamente y precalificadas (AISC 358), con placas de continuidad, placas de refuerzo del alma y revisión sísmica ([ayuda](app/help/prequalified-connections.md)).
- DWG y DXF para otra oficina: el modelo a tamaño real con las hojas como presentaciones, o plantas y elevaciones como fondo en su lugar, con capas, colores y grosores a elección ([ayuda](app/help/drawings.md)).
- Acomodo de placas en láminas para corte, con existencias, retazos, dibujo, DXF y listas de cada lámina ([ayuda](app/help/plate-nesting.md)).
- Nubes de puntos LAS, LAZ, PLY, E57 y texto: medir, revisar choques y comparar lo montado con el modelo ([ayuda](app/help/point-clouds.md)).
- Placas cilíndricas, cónicas, helicoidales y torcidas, con su plantilla plana ([ayuda](app/help/rolled-and-twisted-plates.md)).
- Falta probar con equipo real: los DXF en un programa de corte, los NC en una máquina y nubes grandes en una tarjeta gráfica.

**Grupo 6, parte 4: reportes y listas**
- Reportes con formato propio: columnas, palabras, unidades, filtros, grupos, totales, columna calculada, hoja, logotipo y firmas, con vista previa; quince formatos listos para copiar; en PDF, Excel con fórmulas y CSV; guardados en el navegador, en el modelo o en un archivo ([ayuda](app/help/own-reports.md)).
- Falta: imágenes, códigos y gráficas dentro de una lista, varias listas en un solo reporte y fórmulas con condiciones.

**Grupo 6, parte 1. Perfiles curvos**
- Una sola pieza con varios tramos, rectos y arcos de distinto radio, en el eje fuerte o el débil, para curvas en S o con puntas rectas ([ayuda](app/help/place-members.md)).
- Perfiles helicoidales (tubo, canal, viga y otros) por radio, altura y giro, con los datos para rolarlos y el aviso de que el taller de rolado debe confirmar si puede hacerlos.
- La pieza ya rolada en los planos de taller y de ensamble, con radio, cuerda, flecha y medidas desde un hilo para comprobar la curva; radio, cuerda y flecha acotados en plantas y elevaciones ([ayuda](app/help/drawings.md)).
- Conexiones, placas base, empalmes y placas de larguero que siguen la curva.
- Forma curva real en la revisión de choques, en los archivos IFC (de ida y de vuelta) y USD, y en el análisis.
- Revisión de resistencia de perfiles I y tubos rolados según AISC 360-22 y la Guía de Diseño 33 ([ayuda](app/help/rolled-member-check.md)). Falta que la valide un ingeniero.

**Grupo 6, parte 2. Asistente de escaleras**
- Tramos rectos, en L y en U, de varios niveles, con descansos sobre postes, colgados, en ménsulas o sobre el acero del edificio ([ayuda](app/help/steel-stair.md)).
- Barandales por tipo: balaustres, tubos intermedios, placa, malla, vidrio o cables, con pasamanos y zócalo, también sin escalera ([ayuda](app/help/railings.md)).
- Uniones del arranque, la llegada, los descansos y los postes, con sus anclas, y planos de taller, de anclas y de montaje.
- Revisión estructural según AISC 360-22 y la Guía de Diseño 34, con reporte. Falta que la valide un ingeniero.

**Grupo 6, parte 3. Conexiones y modelado**
- Agujeros holgados y ranurados según AISC 360-22 en placas de extremo, empalmes, cartelas, placas de momento y placas base, con el apriete de los pernos, sus rondanas y su revisión ([ayuda](app/help/holes-and-copes.md)).
- Planos de acero que no mandan lo equivocado: niveles en el orden de los ejes, cada perno en un solo plano, marcas distintas cuando cambian los pernos de taller, aviso de piezas dibujadas al revés, medidas reales de placas de extremo inclinadas y diámetros de agujero redondeados ([ayuda](app/help/drawings.md)). Los proyectos anteriores conservan sus planos hasta que se elija actualizarlos.
- Nivel superior del acero en plantas y elevaciones: una nota con el nivel de la mayoría y, junto a la marca de cada viga que difiere, cuánto queda arriba o abajo; lo que no se puede dar con una cifra lo dice. Cada proyecto lo elige con una casilla ([ayuda](app/help/drawings.md)).
- Norte en cada planta y en el plano de anclas, con el norte verdadero si se da, y en cada elevación hacia dónde se mira; extremo marcado de cada pieza en su plano, en plantas y en elevaciones, y a dónde va en obra. Lo que no se puede saber lo dice. Cada cosa con su casilla ([ayuda](app/help/drawings.md)).
- Caras de las columnas por letra, A a D, en su plano, y hacia dónde mira la cara A en obra; en plantas y elevaciones, la distancia a los ejes de lo que no está sobre ninguno; en plantas, de qué lado del alma está la única placa, ángulo o te de cada extremo de viga. Lo que no cabe se nombra en una nota. Cada cosa con su casilla ([ayuda](app/help/drawings.md)).
- Zonas sin pintura en el plano de cada pieza: caras de contacto de los pernos de deslizamiento crítico, junto a las soldaduras de obra y donde se sueldan conectores en obra; y en cada viga, la distancia entre apoyos y el descuento en cada extremo. Lo que no se puede saber lo dice. Cada cosa con su casilla ([ayuda](app/help/drawings.md)). Falta: marcar las zonas en las vistas, y que los pernos puestos a mano digan cómo se aprietan.
- Soldaduras iguales de un plano de ensamble dichas una sola vez, con cuántas son y TÍP. en la cola; la que difiere en algo lleva su propio símbolo y una nota dice dónde está. Los símbolos no se enciman con vistas ni textos, y los que no caben van en una hoja aparte. Se elige con una casilla ([ayuda](app/help/drawings.md)). Falta: lo mismo en planos de barandales, escaleras y tanques y en las vistas que se agregan, y cotejar el símbolo con el texto de AWS A2.4.
- Alturas de los agujeros de cada viga desde un solo patín (el superior, o el inferior si se elige), cada grupo con su propia fila y nada medido desde el otro patín; y sobre cada grupo de agujeros o placas de una trabe o columna, la marca, el perfil y la diferencia de nivel de lo que se fija ahí. Lo que no cabe va en las notas. Antes de marcar la casilla se avisa de las cotas movidas a mano que se quedarían sin apoyo. Cada cosa con su casilla ([ayuda](app/help/drawings.md)). Falta: lo mismo en planos de piezas sueltas, que todavía miden desde el borde inferior, en tubos redondos, armaduras y trabes de placas, y nombrar en las tres vistas apiladas sobre el dibujo y no en las notas.
- Pernos en obra por lugar: cuántos pernos, anclas, tuercas y rondanas de cada medida enviar, con el repuesto del proyecto redondeado una sola vez por medida, y a dónde va cada uno (nivel, ejes, marcas y apriete), en PDF, Excel y CSV, en el libro con todas las listas y como formato propio ([ayuda](app/help/marks-and-bom.md)). Falta: las tuercas y rondanas de los pernos sueltos y de los marcos, que el modelo no tiene; la lista lo dice.
- Espacio para la llave revisado también en los pernos de marcos y escaleras y en los puestos a mano, con las uniones iguales en un solo renglón ([ayuda](app/help/constructability.md)). Falta: las tuercas de las anclas, y que en las conexiones se mire a lo largo de todo el dado y no solo en cuatro lugares.
- Si una viga se puede meter entre sus apoyos: longitud con lo que el taller le fija contra la distancia libre, juego, y la diagonal al girarla entre vigas o bajarla inclinada entre almas de columnas, como notas con cifras ([ayuda](app/help/constructability.md)). Falta: vigas inclinadas, esviadas o curvas, y otro acero que estorbe.
- Electrodo o metal de aporte de cada soldadura (proyecto, conexión, ensamble o soldadura puesta a mano; taller y obra, filete y ranura por separado), con avisos según AISC 360-22 J2 y AWS D1.1:2020, y reporte de soldadura en PDF y Excel: metros por tipo, tamaño y metal de aporte, por ensamble y por fase, metal depositado y por comprar con el rendimiento de cada proyecto, 65 % mientras no se dé otro ([ayuda](app/help/weld-list.md)).
- Placas de extremo en vigas inclinadas y esviadas a la vez, y con pernos que atraviesan un tubo cuadrado o rectangular ([ayuda](app/help/end-plates.md)); empalmes de dos tamaños, y de almas, tubos y canales con penetración completa ([ayuda](app/help/splices.md)).
- Revisión de placas de extremo con momento según la Guía de Diseño 39, con propuesta de tamaños; ingletes con placas o soldados; patines soldados a columnas de tubo; cartabones en vigas inclinadas y esviadas; cartelas con dos arriostres en una esquina ([ayuda](app/help/connection-checks-aisc.md)).
- Revisión de anclas en concreto según ACI 318-19 y 318-25, capítulo 17, en placas base, escaleras y barandales, y placas embebidas con pernos de cabeza para el extremo de una viga ([ayuda](app/help/anchors-in-concrete.md)).
- Agujeros, ranuras y cortes como aberturas reales en la vista 3D; muescas, aberturas y otros cortes en todos los perfiles rectos ([ayuda](app/help/holes-and-copes.md)); tubo redondo sobre tubo rectangular.
- Placas dobladas en la revisión de choques; recortar, dividir y unir vigas de peralte variable y placas; copias en dos direcciones y a lo largo de una pieza, y simetría en cualquier plano ([ayuda](app/help/select-and-change.md)).
- Falta que un ingeniero valide estas revisiones, y probar los archivos NC con muescas en una máquina.

**Zapatas listas para entregar con el acero**
- Plano de armado de cada zapata (planta, dos cortes, varillas, niveles, volumen, peso, placa base y anclas) y tabla de zapatas, en PDF y DXF ([ayuda](app/help/footings-and-rebar.md)).
- Pedestales con sus varillas, estribos y los estribos de arriba para las anclas; la placa base se apoya en ellos. Parrilla superior, varillas cortas más juntas bajo la columna (ACI 318-19 13.3.3.3), traslapes según el largo comercial y arranques para varias columnas.
- Falta: pedestales girados, redondos o de otro concreto, zapatas escalonadas, varillas laterales y silletas, la resistencia del pedestal, y que un ingeniero revise los planos.

**Modelos grandes: la ventana**
- Al abrir y después de cada cambio aparece primero la imagen; las revisiones de Problemas siguen poco a poco, sin congelar la ventana, y un informe espera a que terminen ([ayuda](app/help/troubleshooting.md#a-large-model)).
- Al girar se dibuja solo lo que está a la vista, con las piezas iguales juntas y los pernos por zonas; seleccionar miles de piezas y la lista de Problemas, agrupada por lo que está mal, ya no detienen el trabajo.
- Hasta 40,000 conexiones (antes 20,000), y un archivo más grande dice qué quedaría fuera antes de abrirse ([ayuda](app/help/files.md)).
- Falta: abrir por partes un modelo de más de 20,000 miembros, y medir en Chrome, en Edge y en una laptop lenta.

**Velocidad del cálculo en modelos grandes**
- Con unos 5,000 miembros, medido con otros programas trabajando a la vez: el cálculo de un cambio tarda unas 3 veces menos, las plantas unas 10 veces menos, el análisis unas 15 veces menos, y el archivo IFC y la unión de dos copias cerca de la mitad ([ayuda](app/help/whats-new.md)).
- Las mismas piezas, marcas, planos y archivos que antes, comparados con la versión anterior en los ejemplos y en modelos inventados de unos 1,000 y 5,000 miembros. Una prueba fija cuenta el trabajo hecho, no los segundos, para que no vuelva a empeorar sin que se note.
- Falta que los trabajos largos (interferencias, juego completo de planos, IFC) se hagan aparte, con avance y con la opción de cancelar.

**Análisis que no engaña**
- El panel del análisis en cinco pasos (marco, cargas, combinaciones, resultados, informe), cada uno con su estado; apoyos en cualquier lugar de cualquier miembro, que van con él cuando se mueve, gira, refleja o copia; y miembros que se dejan fuera del cálculo, nombrados siempre como no revisados con las cargas que se fueron con ellos ([ayuda](app/help/frame-analysis.md#supports-and-members-left-out)). Falta: dibujar, señalar y editar las cargas en la vista 3D.
- Un miembro cuya fuerza principal no se revisó no muestra porcentaje, y el que se revisó en parte lo dice con lo que falta, en tablas, colores, conteos e informe. Cuando la estructura puede moverse se listan primero los extremos que no tocan nada; los pisos rígidos se proponen y usted los marca; el segundo orden da el desplazamiento lateral verdadero. Las combinaciones recuerdan de qué casos salieron y las revisiones se detienen si cambiaron ([ayuda](app/help/design-checks.md)).
- El programa lista lo que supuso (extremos, apoyos, K, longitudes, orden del análisis, pisos), con botones para mostrar los miembros y para ir al ajuste, y dice qué sujeta cada longitud. Una columna comprimida con K = 1 en un marco que puede desplazarse queda como revisada en parte hasta que alguien diga que el marco está arriostrado o dé su K ([ayuda](app/help/design-checks.md)).
- Informe del análisis para que un ingeniero lo revise, corto o completo, en A4 o carta: cada nudo, miembro, carga, apoyo y combinación con su valor, las cargas contra las reacciones caso por caso, y lo que no se revisó y por qué. Los informes de antes no cambian.
- Las zapatas guardan de qué corrida y combinación del análisis vinieron sus cargas, y avisan en la pestaña, en los problemas y en su hoja si el análisis cambió después. Ningún número cambia solo.

**Corrección en el acero de refuerzo**
- Los estribos y amarres cerrados con ganchos de 135° se listaban demasiado cortos (67 mm en #3, 90 mm en #4 y 112 mm en #5 en cada uno). Ya son correctos la longitud, el peso, los planos, la vista 3D y el archivo IFC, y la tabla de doblado avisa que hay que revisar lo cortado con listas anteriores ([ayuda](app/help/reinforced-concrete.md)).
- El reporte de peso por fase contaba solo las varillas de las zapatas. Ya cuenta también las de vigas, columnas, losas y muros de concreto, y pone aparte las leídas de un archivo; suma lo mismo que la tabla de doblado ([ayuda](app/help/weight-report.md)).

## Pendiente

**Al terminar el grupo 5**
- Proponer los grupos 1 a 5 al proyecto original, en PR separados.
- Otra auditoría del código completo.

**Grupo 6. Asistente de escaleras y faltantes de la ayuda del programa**

Además del asistente de escaleras, sale de la página [What is not built yet](app/help/not-built-yet.md): lo que sigue ahí y no está en los grupos anteriores.

- **Perfiles curvos: lo que queda.**
  - Que un ingeniero valide la revisión de resistencia de miembros rolados, y que un taller de rolado confirme los datos y las medidas de los planos con piezas reales.
  - Revisar el pandeo de hélices, los arcos de varios tramos y los canales, ángulos y tes rolados; hoy salen como «no revisado».
  - Pernos de cortante en vigas roladas, ángulos dobles rolados y miembros rolados que cambian de tamaño a lo largo.
  - Leer una hélice del archivo IFC de otro programa, y abrir los IFC con miembros rolados en otros programas.
- **Asistente de escaleras: lo que queda.**
  - Que un ingeniero valide la revisión de resistencia, y que un taller y un montador confirmen las medidas, las uniones y los planos con una escalera real.
  - Revisar lo que hoy sale como «no revisado»: la torsión que un poste da a la zanca, el bloque de cortante de las placas, la flexión de tapas, ángulos y placas de pie, las charolas delgadas, los soportes del pasamanos, el tiro de los cables y lo que evita que un descanso colgado se balancee.
  - Barandales que terminen en los postes de un descanso o rodeen sus tensores; barandales de barra plana, en escaleras curvas y en las de una sola zanca central.
  - Ángulos de conexión, asientos y placas embebidas; zapatas bajo los postes; la unión de un descanso con el acero del edificio.
  - Dividir para el transporte los descansos, los tubos y los tramos con contrahuella cerrada.
- **Conexiones: lo que queda.**
  - Pernos ciegos; placas de extremo en tubos redondos, o en tubos con vigas inclinadas o esviadas; placas de momento que atraviesan un tubo, y una placa alrededor del tubo para dos vigas.
  - Placas dobladas a más de 45° o en vigas inclinadas; placas de relleno de espesor variable; tubos y canales de dos tamaños con penetración completa; cartabones en ingletes y empalmes; placas de respaldo en ingletes soldados.
  - Ranuras más largas que las de la tabla de AISC o en las dos piezas, y las medidas de agujeros de EN 1090.
  - Placas embebidas con barras corrugadas, con dos vigas, o para vigas inclinadas o esviadas.
  - Revisar lo que hoy sale como «no revisado»: pernos que atraviesan un tubo, placas de extremo en ángulo, la flexión de la placa alrededor de ranuras, el alma, los tubos y canales empalmados con penetración completa, la cartela entre dos arriostres, la placa base bajo una cartela, los anclajes adhesivos, la placa base con momento en las dos direcciones y las muescas cerca de una conexión.
- **Largo de los pernos: lo que queda.**
  - Tablas propias para pernos 8.8, 10.9 y demás de ISO 4014, ISO 4017 y EN 14399, y para F3148; hoy llevan agarre más holgura y el programa lo dice.
  - Que un proveedor confirme los largos que vende: más allá de 6 pulg puede haber solo cada 1/2 pulg, y los métricos y A307 están calculados con las medidas de la norma, no leídos de una tabla.
  - Que un ingeniero valide el aviso de rosca en el plano de corte.
  - Largo por norma en los pernos puestos uno por uno, cuando el modelo sepa qué aprietan.
- **Modelado: lo que queda.** Muescas en miembros rolados y ángulos dobles; dobleces en una placa con contorno propio o en dos direcciones; archivos NC de un tubo rolado con cortes y de perfiles C y Z con muescas; alargar una placa con contorno propio; pasar una conexión a otra pieza al recortar.
- **Armado de concreto, segundo bloque: en curso.** Ya están los estribos suplementarios de columnas y pedestales (por regla, en todas las varillas o en las que uno elija), dibujados, listados y revisados por lo que de verdad sujetan; y las marcas que se quedan con sus varillas cuando una lista se registra como enviada, con la tabla de lo que cambió desde entonces. Los proyectos viejos no cambian hasta que su dueño lo pide.
  - Otros estribos cerrados dentro de columnas y pedestales, alrededor de las varillas que uno elige: dibujados, listados y revisados por lo que de verdad sujetan ([ayuda](app/help/concrete-column-reinforcement.md)).
  - Los dos factores de los ganchos de las vigas (ψr y ψo) se miden en el dibujo o los fija el ingeniero, y la revisión dice qué se midió. Los proyectos anteriores conservan los valores mayores; antes de cambiarlos se ve qué ganchos cambian ([ayuda](app/help/reinforced-concrete.md)).
  - Una zapata cuyo texto no dice la resistencia del concreto ya no se revisa con 28 MPa en silencio: dice "no verificado" hasta que se escribe o se acepta una ([ayuda](app/help/foundation-checks.md)).
  - Vigas en las columnas: los estribos paran en cada columna por la que pasa la viga, con las zonas de extremo de cada claro y un plano que acota cada claro; y donde dos vigas se cruzan en una columna, las varillas de una van por debajo de las de la otra, con el peralte que pierde dicho en las revisiones. Los proyectos nuevos lo traen; en los anteriores se elige después de ver qué cambia ([ayuda](app/help/reinforced-concrete.md)).
  - El plano de una columna lleva sus nombres y medidas fuera de las varillas y las dos vistas juntas; los proyectos anteriores conservan el suyo hasta que se elija.
  - Varillas de vigas junto a las de las columnas: la que toparía con una de la columna se corre a un lado lo menos posible, sin pasar de lo que pide la norma ni mover las de esquina; donde no hay lugar no se mueve nada, y las revisiones de los dos elementos dicen qué varillas ocupan el mismo lugar y qué hay que decidir (también los ganchos de la columna, las laterales y dos vigas en una línea que terminan en la misma columna). La revisión de interferencias las pone en lista una por una con su marca. Los proyectos nuevos lo traen; en los anteriores se elige después de ver qué cambia ([ayuda](app/help/reinforced-concrete.md)).
  - Plano de cada viga con nombres, traslapes, medidas y notas que no se enciman, como ya lo tenía el de las columnas.
  - Varillas de una columna bajo otra más angosta: se doblan hacia el traslape, nunca con más de 1 en 6, con estribos de la medida de su altura y la forma nueva Z (con su medida D) en las listas y los planos. Con caras desalineadas 75 mm o más, u otro número de varillas, no se doblan, y las revisiones dicen las cifras y qué debe decidir el ingeniero ([ayuda](app/help/reinforced-concrete.md)).
  - Estribos de la columna dentro de sus nudos con vigas: a no más de 200 mm, dos al menos, a alturas libres de las varillas de las vigas, con cada altura libre y cada nudo acotados en el plano. Se pueden omitir solo donde vigas confinan los cuatro lados y uno declara lo que el programa no puede saber del sismo. Los proyectos anteriores conservan sus varillas hasta que se elija, después de ver qué cambia.
  - Falta en los nudos: varillas de espera aparte donde la norma no permite doblar, la fuerza en los estribos junto a los dobleces, bajar los ganchos de la columna para que pasen bajo las varillas de la viga, los traslapes de las columnas con las esperas, estribos contra varillas de otro elemento, vigas que se cruzan sin columna o inclinadas, y la resistencia del nudo. Que un ingeniero revise estas reglas.
  - Columnas de marcos a momento intermedios y especiales (ACI 318, capítulo 18): el ingeniero dice de qué clase es el marco, el programa nunca lo elige, y cada hoja y lista lo dice. Se revisan, medidos en las varillas como se dibujan, las zonas extremas, las separaciones, las ramas y los ganchos de los estribos, y los traslapes; lo que depende de una fuerza que nadie dio se pide y no se da por bueno. Dos botones ponen las zonas o llevan el traslape a media altura, después de decir qué cambiaría ([ayuda](app/help/concrete-column-reinforcement.md)).
  - Vigas de marcos a momento intermedios y especiales: zonas de dos veces el peralte en los dos extremos de cada claro, desde las caras de las columnas, muros o vigas que las sostienen en el modelo, también en vigas continuas y con voladizo; primer estribo, separaciones, ganchos, varillas sujetas, ancho, claro libre, cuantías, traslapes y resistencias en las caras, medidos en las varillas como se dibujan. Un botón pone las zonas y otro saca los traslapes de los nudos y las zonas, después de decir qué cambiaría ([ayuda](app/help/reinforced-concrete.md)).
  - Falta de los marcos a momento: los nudos, los muros, el cortante por las resistencias de los extremos, columna fuerte y viga débil, y las columnas bajo muros que se interrumpen, y más de dos ramas de estribo en las vigas. Que un ingeniero revise estas reglas.
  - Falta: estribos en rombo, contar los estribos dentro del nudo para los ganchos, y el ajuste en pantalla para el nombre del acero.
  - Ya están también la lista para comprar y doblar (elemento y acero de cada varilla, croquis con las letras A, B y C, tablas por elemento y de acero por comprar) y el plan de corte de varillas (largos que se venden, pérdida por corte, sobrantes, y lo que no cabe en ningún largo).
  - En los pedestales nuevos el estribo más bajo queda arriba de los dobleces; los hechos antes conservan sus planos y llevan una nota donde el estribo toca los dobleces.
  - Volumen de concreto por pedir, por resistencia, por fase y por elemento: cada lugar se cuenta una sola vez y al lado se dice lo que no se cuenta. Está en la pestaña Por fase, su CSV y su PDF, el libro de Excel y el plano de cada elemento ([ayuda](app/help/reinforced-concrete.md)).
  - Vigas, columnas, muros y losas de concreto en las plantas generales, con nombre y tamaño y en una capa propia en DWG y DXF. Los proyectos nuevos lo traen; en los anteriores se elige, y antes la ventana nombra los planos emitidos que cambiarían de dibujo o de número ([ayuda](app/help/drawings.md)).
  - Falta: códigos propios del taller para cada forma (los tipos de ACI 315 no se ponen de memoria), acero distinto para estribos y varillas largas, y el estiramiento en los dobleces. Del concreto falta: verlo en elevaciones y en las vistas que uno corta, dibujar sus varillas en las plantas, un porcentaje por desperdicio y el volumen en las listas con formato propio.
  - Falta que un ingeniero valide los estribos suplementarios, los otros estribos cerrados y los factores de los ganchos, y la regla de Eurocódigo 2 para las varillas sin sujetar, que hoy no se revisa y el programa lo dice.
- **Planos de acero: lo que queda.** Caras de las columnas y norte en las vistas propias, distancias a los ejes y lado de las placas en las plantas, niveles del acero en las vistas propias y alturas desde un solo patín en los planos de piezas sueltas.
- **Soldadura: lo que queda.** El electrodo en la cola del símbolo de soldadura y en los reportes con formato propio; las soldaduras de obra en la nota de los planos; el refuerzo del cordón en el metal; y los electrodos inoxidables contra su norma (AWS A5.4), que hoy quedan sin verificar.
- **Planos y archivos:** acero en 3D y objetos anotativos en el DWG; las copias emitidas como presentaciones; los archivos NC que todavía se rechazan.
- **Análisis:** torsión, almas y alas esbeltas en compresión, calcular el efecto del desplazamiento lateral (hoy se avisa y el K lo pone el usuario), la sección neta en los agujeros; revisión de ángulos, canales, tes, perfiles formados en frío y secciones soldadas; pandeo; cargas de piso y de nieve a partir de áreas; excentricidades y arriostres solo a tensión.
- **Acero de refuerzo:** columnas redondas y espirales; vigas inclinadas o curvas; losas y muros de otras formas; detallado sísmico (ACI 318, capítulo 18); refuerzo por punzonamiento y en esquinas de aberturas; más formas de doblado y barras métricas.
- **Otras escaleras:** peldaños en abanico y descansos de la escalera de caracol unidos al piso.
- **Trabajo en equipo: lo que queda.** Apartar piezas mientras alguien las trabaja y ver qué está editando cada persona; una primera carga más ligera para líneas lentas; y guardado en la nube.

**Después: asistente para tanques metálicos**
- Modelar tanques para agua u otros líquidos desde un formulario, con las normas API y AWWA como referencia.
- Hecho, primer paso: el motor de cálculo (`app/tank/`). Calcula el espesor de cada anillo por el líquido, la prueba con agua, la corrosión y el espesor mínimo, con API 650 (13.ª edición, de 2020, y sus anexos A y J) o AWWA D100-21, en unidades métricas o de EE. UU.; también el fondo, las placas anulares y el ángulo superior. Parte de diez tamaños usuales, propone la siguiente placa que se puede comprar y escribe el informe con cada fórmula, cláusula y página.
- Hecho, segundo paso: el cuerpo desde Colocar > Desde un formulario. Cada anillo tiene su altura, su espesor y su acero; las placas se dividen según la hoja que se compra, las costuras quedan alternadas y se obtienen soldaduras, pesos y capacidad. Un espesor vacío toma la placa que propone el cálculo, y el formulario lo dice. Usa la versión 22 del archivo solo si hay un tanque.
- Hecho, tercer paso: el fondo, que se elige traslapado o a tope con penetración completa (con tira de respaldo o sin ella), o de una sola placa redonda, las placas anulares, la soldadura del cuerpo al fondo, el ángulo superior y los anillos rigidizadores de un mismo ángulo. Cada placa tiene su forma de corte, marca, peso y soldadura. Los espesores, los anchos y los filetes vacíos salen del cálculo, y el formulario dice cuáles tomó y qué queda por debajo de la norma. Usa la versión 24 del archivo solo si el tanque lleva alguna de estas partes. El fondo tiene su plano, TK-n.3, con las placas, las juntas y sus símbolos de soldadura. No hace todavía un fondo traslapado sin placas anulares (las puntas asentadas de la figura 3-3B de API 650), fondos con pendiente, el ángulo superior a tope ni anillos de otros perfiles.
- Hecho, cuarto paso: los planos TK-n.1 (general: elevación, planta con grados, datos, pesos, capacidad y lo no revisado) y TK-n.2 (cuerpo desarrollado visto desde afuera, con marcas, costuras medidas por la cara exterior y juntas en corte con sus símbolos), también para tanques ya hechos; la memoria de cálculo en pantalla, PDF y CSV desde el formulario y desde los planos, con quién dio cada carga y lo que no cumple; y en el formulario, la vista desarrollada y la junta en V simple o a escuadra. No cambia la versión del archivo.
- Hecho, quinto paso: el viento, como carga que alguien da, con su clase, su unidad, quién la dio y el documento. Con API 650 (13.ª edición, y la 10.ª para los tanques que siguen con ella) o AWWA D100-21 dice el módulo de sección que pide el anillo superior de un tanque abierto y el ángulo más ligero de la lista que lo tiene; si hacen falta anillos más abajo, cuántos y a qué altura, con un botón que los pone; el volteo, vacío y con líquido; el deslizamiento; y cuántos anclajes pide el viento y el tirón de cada uno. Una velocidad escrita para una norma nunca se usa con otra. Sale en el formulario, en la memoria y en el plano TK-n.1. Usa la versión 34 del archivo solo si un tanque tiene viento. No incluye la presión interior junto con el viento, anillos armados ni presiones de un código nacional, y con AWWA D100 el deslizamiento queda sin revisar.
- Hecho, sexto paso: el sismo, como carga que alguien da: las aceleraciones del terreno, la clase del suelo, el uso del tanque, quién las dio y el documento. El programa nunca las propone ni las deduce del país, y las escritas para una norma nunca se usan con otra. Con API 650 (13.ª edición, anexo E) o AWWA D100-21 (sección 13) dice el empuje y el momento en la base; si el tanque se sostiene solo o necesita anclajes, cuántos y el tirón de cada uno; la compresión y la tensión anular de cada anillo, con un botón que pone los más gruesos que alcanzan; el deslizamiento; y la altura para el oleaje. Cotejado con los ejemplos publicados de API 650 (EC.9) y, para AWWA, con cuentas hechas aparte. Sale en el formulario, en la memoria y en el plano TK-n.1. Usa la versión 40 del archivo solo si un tanque tiene sismo. No incluye un espectro del sitio o de un código nacional, factores de un reglamento distintos de los de la norma, el suelo F, la interacción con el suelo, la cimentación, las tuberías, la estructura del techo, la presión interior junto con el sismo ni la 10.ª edición de API 650.
- Hecho, séptimo paso: los anclajes y sus silletas. Cuando el viento o el sismo los piden, un botón del formulario los agrega; nada entra sin pedirlo. Con API 650 (13.ª edición, 5.12) y el método de AISI que esta nombra (Steel Plate Engineering Data, vol. 2, parte VII) calcula, paso a paso y con su cláusula, el anclaje, la placa superior, las placas laterales, el cuerpo sobre la silleta y sus soldaduras, con el tirón calculado o el que alguien da. Los reparte lejos de las costuras y los hace como piezas con marca, peso, corte, soldaduras y dos tuercas. El plano TK-n.6 da la planta con grados, el círculo, la proyección y la silleta acotada en corte y de frente. Usa la versión 43 del archivo solo si un tanque lleva anclajes. Un segundo ejemplo, «Tanque de ejemplo», abre un tanque inventado con 12 anclajes, resuelto en la ayuda de principio a fin. No revisa el concreto, el empotramiento, la cimentación, la arandela de placa, la presión interior ni cuánto crece el cuerpo; con AWWA D100, la 10.ª edición o sin norma solo da medidas de partida, sin revisar.
- Hecho, octavo paso: las aberturas del cuerpo (registros, boquillas y coples). Se agregan desde una lista del formulario, con las usuales listas para poner donde hay lugar, y cada una con su nombre, tamaño, altura, ángulo y saliente. Con API 650 (13.ª edición, 5.7) las medidas y las distancias salen de sus tablas métricas y la tapa del registro se calcula con el líquido; con otra norma o sin ella el programa pide cada medida y no presta ninguna. Hace el agujero en la placa, el refuerzo redondo rolado al cuerpo con su agujero testigo, el cuello, la brida, la tapa, los pernos y las soldaduras, todo con marca, peso, plano, DXF y NC. Rechaza, diciendo dónde sí hay lugar, la que cae sobre una costura, una silleta, un anillo u otra abertura. Salen en los planos TK-n.1 y TK-n.2, con su tabla, y en la memoria. Usa la versión 48 del archivo solo si un tanque las lleva. El tanque de ejemplo tiene un registro y dos boquillas.
- Hecho, noveno paso: el refuerzo y el plano de las aberturas. Con API 650 (13.ª edición, 5.7.2) calcula el área de refuerzo de cada una, para el líquido, la prueba con agua y el sismo: lo que pide el agujero, lo que sobra del cuerpo, la placa de refuerzo, el cuello y las soldaduras que llevan la carga, con sus límites, la corrosión y los aceros más débiles. Dice cuánto falta y qué placa bastaría, sin cambiar nada, y el agujero más grande sin placa. Si dos refuerzos se juntan, nada se cuenta dos veces. Los pasos salen en la memoria. El plano TK-n.7 da cada abertura en corte y de frente, con soldaduras, cotas y cuadro, y las iguales una sola vez. El formulario da las medidas por familia y un renglón por abertura.
- Hecho, décimo paso: el techo cónico sobre vigas radiales. Un botón lo pone con valores usuales, y cada uno se puede cambiar. Los gajos salen de la hoja que se compra, los menos que quepan y todos iguales, con su tapa central, traslapes, soldaduras, desarrollo, marca, peso, DXF y NC, y descansan en el ángulo superior. Las vigas radiales son canales con sus placas de unión y pernos; la columna es un tubo con placa superior, atiesadores y un pie que solo se apoya en una placa de desgaste, entre guías que no van soldadas al fondo. Con API 650 (13.ª edición, 5.10) compara pendiente, espesores, traslapes, número y separación de vigas radiales, esbeltez de la columna y su pie; con otra norma no presta ninguna cifra. Los pesos escritos para el viento y el sismo no se cambian solos: se avisa si difieren. El plano es el TK-n.5. Usa la versión 50 del archivo solo si un tanque lleva techo.
- Falta del techo: la resistencia de vigas radiales, uniones y columna y su carga sobre el cuerpo y el fondo, que quedan como «sin revisar»; anillos de columnas (vigas radiales de más de 12.2 m), techos autosoportados, la unión frágil, y sus aberturas, venteos, escaleras y barandas.
- Falta de las aberturas: las soldaduras del refuerzo en un sismo y las cargas de la tubería, que quedan como «sin revisar»; boquillas bajas, puertas de limpieza, aberturas sobre una costura, un refuerzo común para dos, la brida de 5 agujeros de los tanques atornillados, manijas, empaques, bisagra o pescante de la tapa y caras realzadas.
- Falta de los anclajes: el cálculo con AWWA D100-21 y con la 10.ª edición de API 650, un anillo continuo sobre las silletas, flejes, agujeros alargados, mover un anclaje solo, y la placa o la tuerca del extremo embebido como pieza.
- Falta: fondo traslapado sin placas anulares y fondos con pendiente y accesos en el modelo; la presión en el cálculo; la ventana completa, con los tamaños usuales; juntas del cuerpo en doble V, en U y con bisel en una sola placa; y los planos de los accesos. El formulario y el informe ponen lo no calculado como «sin revisar».
- Hecho: API 650, 13.ª edición (marzo de 2020, con la errata 1). Es la que usan los tanques nuevos: cuerpo, fondo, placas anulares, soldadura al pie y ángulo superior, con sus anexos A y J, cotejado a mano en tanques de 3, 9, 12 y 20 m. Un tanque ya calculado con la 10.ª edición (1998, con adendas a 2003) sigue con ella y da las mismas cifras; un botón de su formulario muestra qué cambia con la de 2020 antes de aceptarla. Usa la versión 28 del archivo solo si hay un tanque de la 13.ª. Corregido en las dos ediciones: el sobreespesor de un tanque según el anexo J, dado sin decir dónde, es solo para el cuerpo.
- Falta de esta edición: la ranura al pie del cuerpo con placas anulares de más de 13 mm (el cálculo da su tamaño, el modelo no la hace), la soldadura de sello de las puntas de los traslapes como pieza del modelo (hoy es una nota del plano), el ángulo superior a tope, los anillos al ras por dentro, el fondo con pendiente y la tenacidad del acero según la temperatura.
- Primer paso listo: las líneas de soldadura de placas roladas se buscan mucho más rápido, con las mismas soldaduras que antes. Hacer el cuerpo de un tanque de 10 m con 18 placas pasó de 9 a 2 segundos de cálculo, y uno de 30 m con 80 placas, de 82 a 3, medido en un solo núcleo.

## Por confirmar antes de confiar en ello

- Las revisiones AISC 360 son una ayuda: debe validarlas un ingeniero.
- La revisión de anclas en concreto (ACI 318, capítulo 17) es una ayuda: debe validarla un ingeniero.
- El cálculo de tanques (API 650 y AWWA D100) es una ayuda: debe validarlo un ingeniero.
- Los archivos NC nuevos no se han probado en una máquina real. Corte primero una pieza de prueba de cada tipo.
- El DWG y DXF para otra oficina se abrió en Open CAD Studio y en la biblioteca ezdxf; falta abrirlo en AutoCAD o BricsCAD. Los demás planos en DWG no se han abierto todavía en un programa CAD, ni los archivos BCF, SDNF, CIS/2 y STEP en otro programa.
- La edición en vivo y el servidor del taller no se han probado con dos computadoras reales; el servidor tampoco en Windows ni macOS.

Lo que el programa no hace todavía, y qué usar mientras tanto, está en [What is not built yet](app/help/not-built-yet.md).
