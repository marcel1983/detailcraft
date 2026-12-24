---
title: Novedades de la versión 0.14
summary: Refuerzo colocado según una regla, malla soldada, plantillas de conexión, rigidizadores de columna, traslapes escalonados, scripting en Lua y lo más nuevo del laboratorio: la pestaña Montaje en 3D, placas de extremo en uniones sesgadas, listas de soldaduras y archivos recientes en mosaico.
section: start
order: 5
keywords: novedades, whats new, 0.14, 0.14.2, notas de versión, changelog, cambios, versión, funciones nuevas, malla soldada, plantillas de conexión, rigidizadores, traslapes, traslapes escalonados, separación de varillas, montaje, grúas, vista 3D, placas de extremo, soldaduras, lista de soldaduras, lua, scripting, archivos recientes
from: fff3b814
---

Esto es lo que cambió en DetailCraft 0.14 respecto a 0.13 y, después, lo nuevo que hay en el laboratorio desde entonces. Notas anteriores: Novedades de la versión 0.12.1 (anterior).

## En la versión de laboratorio (0.16)
- **Acomodar placas en láminas.** Las placas planas del trabajo, de un lote o de una fase van en sus láminas y retazos por su forma verdadera, las chicas dentro de los huecos de otras. Muévalas y fíjelas a mano y acomode el resto de nuevo; obtenga dibujo, DXF en orden de corte y listas de cada lámina, marque una lámina como cortada y vea qué láminas ya no están bien cuando el modelo cambia. Vea [Acomodar placas en láminas para corte](topic:plate-nesting).
- **Seguir la producción y cargar camiones.** Marque cada pieza como cortada, soldada, pintada, embarcada o montada, con etapas propias, historial y colores en 3D; se le pregunta cuando una pieza cambia después de marcarla. Lotes con sus propias listas y archivos CNC, una tabla que el taller llena, etiquetas con código QR, y cargas de camión con medidas, peso y equilibrio revisados, con su dibujo y su lista de embarque. Vea [Seguir la producción](topic:production) y [Cargar camiones](topic:truck-loads).
- **El servidor del taller: un modelo para todos, con permisos.** Un programa pequeño en una computadora de su propia red guarda los modelos. Cada persona entra con su nombre y hace solo lo que usted permite, por proyecto y por fase; cada cambio se guarda enseguida, con quién lo hizo; siga sin conexión, llévese una copia y únala después, o vuelva a una versión anterior. Vea [El servidor del taller](topic:shop-server).
- **Armaduras, marcos rígidos y escaleras de caracol desde un formulario.** Llénelo, vea el acero y obtenga miembros, conexiones y soldaduras comunes en un paso, con una hoja de trazo para cada una. Abra de nuevo el formulario para cambiarlo; pregunta antes de tocar lo que usted cambió a mano. Vea [Hacer una armadura, un marco rígido o una escalera de caracol desde un formulario](topic:forms).
- **Modelos 3D de otras disciplinas junto al acero** (IFC, STEP, OBJ, STL): colóquelos, ajústese a ellos, mida hasta ellos y vea qué cambió una revisión más nueva. Vea [Modelos de referencia](topic:reference-models).
- **Revisión de interferencias por reglas**, con modelos de referencia, espacio libre, sitio para la llave y piezas repetidas; cada interferencia conserva su estado y sale a Excel y PDF. Vea [Interferencias](topic:clash-check#revisar-por-reglas-con-otras-disciplinas).
- **Versiones del modelo, comparación y unión.** Guarde el modelo con un nombre, vea en 3D y en una lista qué cambió, qué volver a emitir y la diferencia de peso, recupere todo o algunas piezas, y una las copias de dos personas. Vea [Guardar versiones, comparar y unir](topic:versions-and-compare).
- **Incidencias con otras especialidades (BCF 2.1 y 3.0) y acero para otros programas.** Lea y conteste incidencias con sus vistas, hágalas a partir de las interferencias con lo que se decidió y envíelas de vuelta; escriba el acero como STEP, SDNF o CIS/2, y lea SDNF y CIS/2. Pruebe el archivo en el otro programa antes de confiar en él. Vea [Intercambiar incidencias con otras especialidades](topic:coordination-issues) y [Enviar acero a otros programas y leer el de ellos](topic:exchange-steel).
- **Ponga un dibujo DXF, DWG o PDF debajo del modelo**, en un nivel, un eje o un plano: ajústese a él, convierta sus líneas en rejillas y piezas, y vea qué cambió una revisión más nueva. Vea [Poner un dibujo debajo del modelo](topic:backgrounds).
- **Rejillas giradas, oblicuas y radiales, y planos de trabajo.** Hasta 20 rejillas además de la primera, con sus globos en las plantas, las elevaciones y la planta de anclas; tome extremos, puntos medios y caras del acero, y dibuje en cualquier plano. Vea [Configurar ejes y niveles](topic:grids-and-levels) y [Dibujar fuera de los ejes y en un plano de trabajo](topic:work-planes).
- **Sus propias reglas de marcas.** Prefijos, primeros números, qué hace iguales a dos piezas, el orden, un número de posición y un acabado para cada pieza, con las marcas viejas y nuevas lado a lado antes de aplicar. Vea [Definir sus propias reglas de marcas](topic:set-mark-rules).
- **Archivos NC para las piezas que no tenían, y una ventana para revisarlos.** Los tubos con ranuras, los tubos redondos con agujeros, bocas de pescado y extremos en ángulo (desarrollados), los agujeros de acceso para soldar, los extremos en ángulo en cualquier sección, y las C y Z formadas en frío ya tienen su archivo DSTV. {{ui:Revisar archivos NC…}} muestra cada archivo tal como se lee, dice qué deja fuera y guarda qué acepta cada máquina. Pruebe primero cada tipo en la máquina real. Vea [Enviar archivos NC al taller](topic:nc-export).
- **Diga de qué tipo de informe se trata, y adjunte el registro y una copia del archivo.** {{ui:Informar de un problema}} (en {{ui:Acerca de}}) tiene tres opciones encima del texto, {{ui:Un problema}}, {{ui:Una idea}} y {{ui:Una pregunta}}, y dos casillas: {{ui:Adjuntar el registro de actividad}} (con {{ui:Ver lo que se envía}}) y {{ui:Adjuntar una copia del archivo abierto}} (su archivo de modelo abierto, con su tamaño). Van en un solo zip que solo ve nuestro personal y se conserva 14 días; no se envía nada hasta que elija {{ui:Enviar}}.
- **Tamaño de la interfaz: Automático.** {{ui:Configuración}} › {{ui:General}} › {{ui:Tamaño de la interfaz}} tiene una última opción nueva, {{ui:Automático}}: las barras, los paneles, los cuadros de diálogo y la barra táctil toman su tamaño del ancho de su pantalla (90 % en una portátil de 13 pulgadas, 100 % en un monitor de 1920, 120 % desde 2400 puntos, 130 % desde 3200), una línea bajo la lista dice cuál, y el tamaño cambia cuando pasa la ventana a otra pantalla. Un tamaño que haya elegido antes nunca cambia. Todas las aplicaciones siguen esa elección.
- **DetailCraft: revise una ménsula de concreto según ACI 318-19**: fricción por cortante, acero principal de tensión, estribos cerrados y apoyo bajo la placa, con su sección dibujada a escala. Vea [Revisiones de ménsulas](topic:corbels).
- **DetailCraft: revise una zapata de muro según ACI 318-19**: marque una carga en Revisiones de cimentación como muro de concreto o de mampostería y lea flexión, cortante, acero a lo largo del muro, anclaje y capacidad de carga por metro de muro. Vea [Una zapata de muro](topic:foundation-checks#a-wall-footing).
- **Las sugerencias del asistente que no ha decidido se conservan** en este navegador y se ofrecen de nuevo cuando abre el archivo: **Recuperar** o **Descartar**. Un archivo que nunca se guardó no conserva ninguna. Vea [Dejar que solo sugiera](topic:use-with-ai-assistants).
- **DetailCraft: revise una viga pretensada según ACI 318-19**: esfuerzo en el torón, esfuerzos en la transferencia y en servicio, y resistencia a flexión. Vea [Una viga pretensada](topic:concrete-and-seismic#a-pretensioned-beam).
- **Un asistente o un script puede manejar la propia ventana: listar y presionar botones, ejecutar comandos, escribir respuestas y tomar una imagen de la ventana.** Está desactivado hasta que marque **Presione botones y tome imágenes de la ventana** en Asistentes, en Configuración. Vea [Usar DetailCraft con un asistente de IA](topic:use-with-ai-assistants).

## Nuevo en 0.14

- **Malla soldada.** Las losas y los muros admiten hojas de malla soldada colocadas en el recubrimiento, con traslapes y cortadas en bordes y huecos, con lista de hojas.
- **Varillas colocadas según una regla.** Un número fijo, una separación máxima, un número a una separación o una luz libre mínima, con el resultado a la vista.
- **Traslapes.** Escalone los traslapes en varillas largas (cada dos varillas, el traslape va más adelante) o colóquelos donde escriba, deje zonas sin traslapes y elija cómo se dibujan las varillas traslapadas.
- **Rigidizadores de columna.** Una placa de extremo puede agregar rigidizadores en la columna alineados con los patines de la viga.
- **Plantillas de conexión.** Guarde los ajustes de cualquier conexión como una plantilla con nombre y póngala en una unión o en muchas.
- **Análisis de marcos.** Escriba una fuerza total y repártala entre varios miembros, por longitud o por igual.
- **Trabajo en vivo en 3D.** Cada otra persona aparece como una pequeña cámara con su nombre en el lugar desde el que mira; haga clic en ella para seguirla.
- **Scripting.** Una opción de lenguaje pone Lua 5.4 junto a Python en el panel de scripting.
- **Paneles de complementos.** El panel de un complemento a la derecha aparece ahora en los diseños de cinta y explorador de proyectos.

## Nuevo en el laboratorio desde 0.14

- **La pestaña Montaje en 3D.** La vista 3D dibuja las grúas de la pestaña (el mástil hasta el gancho más alto, el anillo del radio de trabajo, el centro y el nombre), y Reproducir en la vista 3D ejecuta la película de montaje en la propia vista.
- **Placas de extremo en uniones sesgadas.** Una placa de extremo se coloca ahora en una unión que no está a escuadra con la columna, como las esquinas de vigas de anillo de una planta poligonal: la placa se apoya en la cara de la columna y el extremo de la viga se corta en su plano. Las placas de cortante hacen lo mismo.
- **Vigas.** Varillas principales colocadas según una regla, y traslapes arrastrados a lo largo de su varilla en la vista.
- **Soldaduras.** Clase de ejecución y tratamiento, una lista de soldaduras para exportar y soldaduras de punto leídas de un archivo CSV.
- **Pantallas de inicio.** Los archivos recientes se muestran como mosaicos con una pequeña imagen de cada archivo.
- **Pestaña Problemas.** Ahora dice "Sin problemas de construcción" y remite al panel Problemas para otras revisiones, como el montaje.
- **Agregar una grúa.** Las etiquetas del formulario se alinean con sus casillas a cualquier ancho de panel.
