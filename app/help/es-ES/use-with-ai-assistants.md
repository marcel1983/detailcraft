---
title: Usar DetailCraft con un asistente de IA
summary: Permita que su propio asistente de IA o script lea el modelo, sus piezas, problemas e interferencias, añada piezas y conexiones, guarde y exporte (también USD): permisos, conexión mediante CadCraft Studio y registro de actividad.
keywords: ia, asistente, agente, mcp, model context protocol, script, automatización, piezas, interferencias, conexiones, permisos, desconectar, actividad, deshacer, sugerir, sugerencias, sugerencias conservadas, borradores, reabrir, cerré la aplicación, volver más tarde, casilla preguntar, cuánto piensa, automático, bajo, medio, alto
from: 39f644cb
---

## Qué aprenderá

Cómo permitir que un asistente de IA (o un script que haya escrito) trabaje con DetailCraft, y cómo decidir qué puede tocar.

DetailCraft **no tiene IA propia** y no envía nada a ningún sitio. Usted aporta el asistente: cualquier programa que hable el Model Context Protocol (MCP). DetailCraft solo le ofrece herramientas, y usted elige cuáles.

## Activarlo

1. Abra {{ui:Ajustes}} (el engranaje de la barra de aplicaciones, o {{key:Mod+,}}) y vaya a la pestaña {{ui:DetailCraft}}.
2. En {{ui:Asistentes}}, marque **Permitir que los asistentes de IA y los scripts usen DetailCraft**. Está desactivado hasta que lo haga.
3. Elija lo que puede hacer: **Leer** viene marcado por defecto; marque **Editar**, **Guardar** o **Exportar** solo cuando los necesite.

Las herramientas que están fuera de los permisos que haya marcado no se ofrecen al asistente; si pide una de todos modos, DetailCraft la rechaza y lo anota en el registro de actividad. Desactivar el interruptor termina todas las conexiones a la vez.

## Conecte su asistente

Los asistentes se conectan a través de **CadCraft Studio** en su ordenador: Studio ejecuta un pequeño servidor al que solo puede acceder este ordenador, protegido por un token que genera cada vez que se inicia. En Studio, elija {{ui:Conectar un asistente}} y copie la dirección y el token en su asistente (Studio muestra los ajustes exactos que debe pegar). No comparta nunca el token.

:::note
Una pestaña del navegador no puede abrir una conexión para un asistente: en las aplicaciones de navegador el interruptor no tiene efecto hasta que use CadCraft Studio en su ordenador.
:::

## Dejar que solo sugiera (en el laboratorio)

Para revisar los cambios de un asistente antes de que se hagan, abra el panel {{ui:Sugerencias}} (busque «Sugerencias» en los comandos si su botón no está en la barra superior) y, en **En este archivo**, elija **Los asistentes solo pueden sugerir aquí**. El archivo tiene que haberse guardado antes. Sus cambios esperan entonces en el panel hasta que usted los acepte o los rechace.

Lo que no haya decidido se conserva en este navegador, no en el archivo, y se le ofrece de nuevo al abrir el archivo: **Recuperar** lo pone otra vez en la lista de espera y **Descartar** lo elimina. Se conserva 30 días, para un máximo de 20 archivos; un archivo que nunca se ha guardado no conserva ninguna.

## Usted mantiene el control

- **Cada cambio es un solo paso de deshacer**, identificado como del asistente (por ejemplo, "Asistente: añadir viga", "Asistente: añadir cartelas"). {{key:Mod+Z}} deshace el último cambio del asistente en su conjunto. El propio `undo` del asistente solo deshace sus propios pasos, nunca los suyos, salvo que lo pida explícitamente.
- **Espera a que usted termine.** Mientras coloca una pieza, mueve piezas o pega, DetailCraft rechaza los cambios del asistente y le pide que lo intente de nuevo.
- **Sabe cuándo hay uno conectado.** Un botón de la barra de aplicaciones muestra el nombre del asistente mientras está conectado; haga clic en él para ver lo que puede hacer, o para **Desconectar** el asistente.
- **Actividad.** {{ui:Ajustes}} › {{ui:DetailCraft}} › {{ui:Asistentes}} › {{ui:Actividad}} enumera cada llamada: cuándo, qué herramienta y si se realizó o se rechazó. {{ui:Guardar el registro}} guarda una copia.

## La casilla Preguntar: cuánto piensa {#the-ask-box-how-deeply-it-thinks}

Los cuatro niveles están en la versión de laboratorio (0.17). Abra la casilla Preguntar con el botón del bocadillo en la barra de aplicaciones; los botones aparecen bajo la pregunta cuando responde su propio modelo.

Cuando responde su propio modelo (su clave, o un modelo en su ordenador), hay cuatro botones junto a {{ui:Preguntar}}: **Automático**, **Bajo**, **Medio** y **Alto**. Empieza en Automático, y la casilla recuerda su elección en este navegador, por separado para cada aplicación. Si antes había elegido Rápido, ahora es Bajo; Minucioso ahora es Alto.

- **Automático** no pide nada al modelo sobre cuánto pensar: usa su propio valor. Se aplica su límite de pasos.
- **Bajo** limita una pregunta a 6 pasos de herramienta, **Medio** a 10 (o a su propio límite si es menor), y cada uno pide al proveedor su nivel de pensamiento bajo o medio cuando el modelo tiene niveles.
- **Alto** pide el nivel alto, usa su propio límite de pasos y puede tardar hasta cinco minutos. Esta aplicación no tiene herramienta de imagen, así que después de un cambio la casilla dice que el resultado no se comprobó a la vista.
- **Lo que cuesta.** Pensar gasta tokens adicionales: hasta unos 2000 por llamada en Bajo, 8000 en Medio y 24 000 en Alto. Los límites lo cuentan en el peor coste posible antes de cada llamada, y la línea bajo los botones lo dice. A un modelo que rechaza el ajuste se le vuelve a preguntar sin él, y a un modelo en su ordenador nunca se le envía.

## Qué puede pedir un asistente

Todas las longitudes están en milímetros, y los puntos `[x, y, z]` tienen z hacia arriba, como en el modelo.

| Herramienta | Permiso | Qué hace |
|---|---|---|
| `app_info`, `model_describe` | Leer | El modelo abierto: rejillas, niveles, fases, piezas por tipo y perfil, conexiones, zapatas, escaleras, piezas, peso de acero, problemas |
| `parts_list` | Leer | Marcas de pieza con perfil, material, longitud de corte, cantidad, peso, fase y marcas de conjunto; por tipo, perfil, marca o fase |
| `problems_list` | Leer | Lo que lista la pestaña {{ui:Problemas}}, cada uno con su motivo |
| `clash_check` | Leer | La [comprobación de interferencias](topic:clash-check), con su tolerancia y fases |
| `selection_get` | Leer | Lo que tiene seleccionado |
| `selection_set` | Editar | Selecciona piezas, conexiones, zapatas o escaleras (por id o marca de pieza) para mostrárselas; no cambia nada |
| `selection_filter` | Editar | Selecciona elementos por varias propiedades a la vez; no cambia nada |
| `member_add` | Editar | Una viga, pilar, riostra o chapa entre dos puntos, con la contraflecha y conectores de perno de una viga |
| `connection_add` | Editar | Placas de testa, placas de cortante, placas de base, empalmes o cartelas donde se encuentran las piezas indicadas, igual que hacen los botones de {{ui:Conectar}} |
| `connection_get` | Leer | Una conexión por id: su tipo, los elementos que une y todos sus parámetros tal como los muestra el panel de la derecha (milímetros, calidades); use estos nombres con `connection_set` |
| `connection_set` | Editar | Cambia parámetros de una o más conexiones por id, como hace el panel de la derecha; en una [cartela de arriostramiento](topic:bracing-gussets) también la fuerza y los ajustes propios de cada diagonal. Los nombres que no conoce para esa conexión se listan como ignorados, y vuelven los problemas encontrados en las conexiones cambiadas |
| `connection_delete` | Editar | Elimina conexiones por id; los elementos permanecen |
| `member_set` | Editar | Cambia un elemento: puntos de inicio y fin, perfil, material, rotación, posición (superior, media, inferior), nombre, fase, contraflecha y conectores de perno de una viga, y las fuerzas que da el ingeniero en sus extremos. Los campos omitidos se conservan |
| `connection_rules` | Leer | Las [reglas del proyecto para sus uniones](topic:connection-rules), sus plantillas y lo que dicen las reglas de cada lugar: lista, desactualizada, no se puede armar y por qué, a mano. Dice cuáles se comprobaron con fuerzas conocidas y cuáles no |
| `connection_rules_set` | Editar | Añade, cambia, ordena o elimina esas reglas. No cambia ninguna unión del modelo |
| `connection_rules_apply` | Editar | Pone las uniones que piden las reglas, en todo el modelo, en algunos elementos o en algunos lugares, después de probarlas todas. Lo que usted puso o cambió a mano se queda |
| `member_delete` | Editar | Elimina elementos por id; sus conexiones se van con ellos |
| `member_trim` | Editar | Recorta o extiende un extremo de elementos hasta otro elemento, un nivel, una línea de rejilla o un plano |
| `member_split` | Editar | Divide elementos a una distancia, en un punto, donde cruza otro elemento, en un nivel o línea de rejilla, o en piezas iguales |
| `member_join` | Editar | Une en uno los elementos que están uno a continuación del otro |
| `hole_array_add` | Editar | Añade un patrón de taladros a elementos y chapas |
| `footing_add` | Editar | Una zapata aislada de hormigón armado, como la genera la herramienta {{ui:Zapata}}: punto medio, parte superior, longitud, ancho, profundidad, rotación, hormigón, barras de parrilla y arranques |
| `footing_set` | Editar | Cambia una zapata (los campos de `footing_add`; la parrilla y los arranques se combinan con lo que ya tiene) |
| `bolt_add` | Editar | Tornillos sueltos o barras de anclaje: para cada uno, su diámetro, longitud, calidad, tipo (tornillo o barra de anclaje), punto de cabeza y eje (la dirección desde la cabeza hasta la punta) |
| `weld_places` | Leer | Las líneas donde se tocan dos piezas, de la más larga a la más corta: los lugares donde cabe una soldadura |
| `weld_add` | Editar | Una soldadura en una de esas líneas, con su tipo, tamaño, lados, paso y si es de taller o de obra, como la hace la herramienta {{ui:Soldadura en dos piezas}} (véase [Soldar dos piezas a mano](topic:hand-welds)) |
| `weld_update`, `weld_delete` | Editar | Cambia o elimina las soldaduras puestas así |
| `undo` | Editar | Deshace los últimos pasos del asistente |
| `model_save` | Guardar | El {{ui:Guardar}} propio de DetailCraft. Con un `path` (un archivo `.detailcraft` en una carpeta permitida) es Guardar como, y los guardados posteriores van allí; un modelo que aún no tiene archivo necesita un path |
| `model_export` | Exportar | IFC, archivos NC, BOM, programación de doblado, archivo KISS o lista de corte, igual que hacen los botones de {{ui:Salida}} |
| `usd_export` | Exportar | El modelo de acero como USD (.usda, .usdc o .usdz), tal como lo escribe {{ui:Salida}} › {{ui:USD}} (véase [Exportar el modelo de acero como USD](topic:usd)); en Studio puede escribir el archivo en una carpeta que usted haya permitido |

## En un servidor sin pantalla

Studio puede ejecutarse en un ordenador Linux sin pantalla: `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. No hace falta abrir Ajustes ni elegir ninguna carpeta: las aplicaciones se activan solas. Su asistente abre DetailCraft con `studio_apps_open`, lee el modelo (`model_describe`, `parts_list`), añade elementos y conexiones, y escribe OpenUSD (`usd_export`) en la carpeta de `--root`. Solo puede acceder a esa carpeta, y solo a lo que nombra `--allow`. Los pasos completos, la línea de comandos y cómo se conecta un asistente están en la ayuda de Studio: **Ejecutar Studio en un servidor sin pantalla** (en la ventana principal de Studio, pulse {{key:F1}}).

## Si algo no funciona

- **El asistente no ve herramientas de DetailCraft:** compruebe que el interruptor está activado en esta ventana y que la ventana está abierta en Studio.
- **"needs the edit permission"** (o de guardar o exportar): márquelo en {{ui:Asistentes}} y pida de nuevo la acción.
- **"The person is placing a member":** termine lo que esté haciendo (o pulse {{key:Esc}}) y después deje que el asistente lo intente de nuevo.
- **Errores "401" o "token":** el token cambió (Studio se reinició, o {{ui:Nuevo token}}). Copie el nuevo token en los ajustes del asistente.

## Preguntar desde una celda de un cuaderno de Python (en el laboratorio) {#ask-from-a-python-notebook-cell-in-the-lab}

Con el complemento de scripting de Python, la pestaña **Cuaderno** del panel de Python tiene **celdas de pregunta**. Pulse **Preguntar**, escriba una pregunta y pulse el botón de ejecutar (o Ctrl+Enter). La pregunta va adonde van las de su casilla Preguntar y aparece allí con las demás. La respuesta queda bajo la celda y se guarda con el cuaderno.

1. Prepare antes la casilla Preguntar: su aplicación de IA conectada, o su propia clave de IA o un modelo local (**Ajustes**, **Asistentes**, **casilla Preguntar**). Si no hay ninguno, la celda lo dice y no se envía nada.
2. Marque **Enviar el resumen del proyecto con la pregunta** para enviar el resumen del archivo abierto junto con su texto. **Insertar resumen del proyecto** añade las mismas líneas como celda de texto.
3. La celda muestra que está esperando. Pasados dos minutos el cuaderno sigue; una respuesta posterior aparece igualmente mientras la página esté abierta. **Detener** termina la espera, y Python vuelve a empezar sin nombres.

El asistente trabaja con los mismos permisos que en la casilla Preguntar, así que puede cambiar el archivo abierto si usted lo permite. Lo que cambia se deshace aparte de lo que cambian sus celdas de código. El complemento pide un permiso para usar su asistente, que figura en Ajustes, en **Acerca de este complemento**. El tema del cuaderno en la ayuda del propio complemento explica el resto.

**Gráficos, grafos y un modelo en su ordenador (en el laboratorio).** Una tabla de resultado del cuaderno también se puede ver como gráfico de líneas, barras, dispersión o circular (**Mostrar como: Tabla | Gráfico**, bajo la tabla), y **Mostrar como grafo**, junto al botón de ejecutar de una celda de código, dibuja los pasos de la celda y los nombres que pasan entre ellos. Con el complemento **Su propia clave de IA** en un navegador, un servidor de modelos en su propio equipo puede responder las celdas de pregunta: elija **Un servidor de modelos en este equipo** al configurarlo y después **Buscar modelos**. No se pide ninguna clave. El servidor debe permitir llamadas desde una página web. El tema del cuaderno tiene los pasos de los gráficos y los grafos.

## Empiece por lo que puede hacer, y trabajos largos

Antes de empezar, un asistente conectado mediante Studio puede pedir una visión general: qué aplicaciones están abiertas y aceptan asistentes, qué permitió en cada una, qué pueden leer, cambiar, guardar o exportar las herramientas de cada aplicación (una línea por cada una), cuáles solo comprueban, las unidades en que trabaja la aplicación, los flujos de trabajo ya preparados que la acompañan y qué herramientas van juntas (por ejemplo: probar un cambio con una vista previa primero y después ejecutar una comprobación). Se construye con lo que las aplicaciones y sus complementos permitidos ofrecen ahora mismo, así que nunca está desactualizada.

El asistente también se entera cuando cambia esa lista. Cuando abre una aplicación, activa o desactiva asistentes, cambia lo permitido, o permite o retira las herramientas de un complemento, un asistente conectado con el comando de conexión de Studio lo sabe en pocos segundos y pide la nueva lista por sí mismo. Uno que se conecta por dirección y token ve el cambio la próxima vez que pregunta.

Los trabajos largos indican cuánto avanzan y se pueden detener. Cuando un asistente deja de esperar una llamada larga, Studio deja de esperar también y le dice a la aplicación que se detenga. Un cambio que ya se está haciendo se termina, nunca se deja a medias, así que sigue siendo un paso que puede deshacer. Las notas de progreso llegan a los asistentes que ejecutan el servidor de línea de comandos; a través de Studio todavía no.

## Para programadores: la dirección, el token y los mensajes

Un programa propio puede conectarse a DetailCraft mediante **CadCraft Studio** en el mismo ordenador, con HTTP simple. No hace falta ninguna ventana de DetailCraft más allá de tenerla abierta en Studio con los asistentes activados.

- **La dirección y el token.** Abra la ventana principal de Studio y vaya a **Conectar su IA**: muestra la dirección (como `http://127.0.0.1:47615/mcp`, solo accesible desde su propio ordenador) y el token, con un botón Copiar. **Nuevo token** crea otro y desconecta todos los programas. Envíe el token en cada petición como `Authorization: Bearer <token>`; no lo ponga nunca en la dirección.
- **Preguntar: POST.** Envíe mensajes JSON-RPC (el Model Context Protocol) a la dirección con POST. Primero `initialize`: la respuesta lleva la cabecera `Mcp-Session-Id`; envíela en cada petición posterior. Después `tools/list` y `tools/call`, como haría un asistente.
- **Escuchar: GET.** Un GET a la misma dirección con `Accept: text/event-stream` y su `Mcp-Session-Id` abre un flujo que permanece abierto. Studio envía una línea de comentario cada 15 segundos para que sepa que está vivo. El flujo termina cuando envía DELETE para la sesión, cuando pulsa **Nuevo token** o cuando Studio se detiene. Abrir un segundo flujo para la misma sesión cierra el primero. Sin sesión, la respuesta es 405.
- **Los mensajes.** Cada cambio es un evento cuya línea `data:` es una notificación JSON-RPC, método `notifications/cadcraft/changed`, con estos `params`:

| Campo | Qué es |
|---|---|
| `seq` | Un número que solo sube. Guarde el último que vio. |
| `app`, `file` | La aplicación (`detailcraft`) y el archivo que muestra. |
| `kind` | `added`, `changed`, `deleted`, `drag`, `selection`, `opened`, `saved`, `closed`, `undo` o `redo`. |
| `ids` | Los id de lo que cambió, cuando la aplicación puede decirlo (hasta 50). |
| `step` | El nombre del paso de deshacer, cuando lo hay. |
| `final` | `true` en el último aviso `drag` de un arrastre. Mientras un arrastre continúa hay como máximo un aviso cada 250 ms. |
| `at` | Cuándo ocurrió (fecha y hora, UTC). |

- **Lo que hace a mano.** Hacer clic o recoger algo envía un aviso `selection` con sus id. Arrastrar algo de modo que el archivo cambie envía un aviso `drag` con `final: true` al soltar. Mover o girar la vista, o una selección por recuadro, no envía ningún `drag`.
- **Elegir lo que recibe.** Llame a la herramienta `changes_watch` con `kinds` o `apps` para oír solo esos; llámela sin nada para oírlo todo otra vez.
- **Después de una interrupción.** Llame a `changes_since` con el último `seq` que vio. Devuelve los avisos de los últimos cinco minutos posteriores a ese número, con `missed: true` cuando los anteriores ya se habían descartado: entonces vuelva a leer el archivo con las herramientas de lectura de la aplicación.

Python (no hay que instalar paquetes):

```python
import json, urllib.request
URL, TOKEN = "http://127.0.0.1:47615/mcp", "paste-the-token-here"
def call(body, sid=None, accept="application/json"):
    h = {"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json", "Accept": accept}
    if sid: h["Mcp-Session-Id"] = sid
    return urllib.request.urlopen(urllib.request.Request(URL, json.dumps(body).encode(), h))
hello = {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "my-script", "version": "1"}}
sid = call({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": hello}).headers["Mcp-Session-Id"]
call({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
req = urllib.request.Request(URL, headers={"Authorization": "Bearer " + TOKEN,
                                           "Mcp-Session-Id": sid, "Accept": "text/event-stream"})
for line in urllib.request.urlopen(req):              # sigue abierto: una línea por cada trozo del flujo
    if line.startswith(b"data:"):
        p = json.loads(line[5:])["params"]
        print(p["seq"], p["app"], p["kind"], p.get("ids"))
```

JavaScript (Node 18 o posterior):

```js
const URL = "http://127.0.0.1:47615/mcp", TOKEN = "paste-the-token-here";
const head = { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json", Accept: "application/json" };
const post = (body, sid) => fetch(URL, { method: "POST", headers: sid ? { ...head, "Mcp-Session-Id": sid } : head, body: JSON.stringify(body) });
const hello = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "my-script", version: "1" } };
const sid = (await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: hello })).headers.get("mcp-session-id");
await post({ jsonrpc: "2.0", method: "notifications/initialized" }, sid);
const stream = await fetch(URL, { headers: { Authorization: "Bearer " + TOKEN, "Mcp-Session-Id": sid, Accept: "text/event-stream" } });
const text = new TextDecoder();
for await (const piece of stream.body) {               // sigue abierto: llegan trozos a medida que cambian las cosas
  for (const line of text.decode(piece).split("\n")) {
    if (line.startsWith("data:")) { const p = JSON.parse(line.slice(5)).params; console.log(p.seq, p.app, p.kind, p.ids); }
  }
}
```

Los avisos de cambio vienen de las herramientas de DetailCraft (una edición del asistente) y de los pasos de deshacer que usted hace a mano. El flujo necesita Studio 0.14 o posterior.

## Para programadores: imágenes de la ventana y uso de los controles (en el laboratorio)

Un asistente o un script también puede manejar la propia ventana de DetailCraft, como lo haría usted con ratón y teclado. Esto tiene su propio interruptor en Ajustes, en Asistentes: **Pulse botones y tome capturas de la ventana**. Está desactivado hasta que lo marque, y es tan potente como sentarse al teclado: un botón pulsado o un comando escrito puede editar, guardar y exportar, digan lo que digan las demás casillas. Mientras está desactivado, cada una de estas llamadas se rechaza y la respuesta indica cómo activarlo. Ninguna llamada puede llegar a los propios interruptores de Asistentes.

Las llamadas van igual que las de cualquier otra herramienta (`tools/call`, o `tools.call` en el canal de control):

| Herramienta | Qué hace |
|---|---|
| `ui_list` | Los comandos de la aplicación y los controles en pantalla, cada uno con un id, su clase, su etiqueta y su estado. `filter` reduce la lista. |
| `ui_run` | Inicia un comando por su nombre: `{"command": "line"}`. |
| `ui_type` | Responde a lo que pide el comando en curso, por ejemplo `{"text": "0,0"}`. Con un `id` rellena esa casilla. Se pulsa Intro salvo que `enter` sea `false`. |
| `ui_press` | Hace clic en un control: `{"id": "..."}` con un id de `ui_list`. |
| `ui_screenshot` | Un PNG de toda la ventana (`"window"`), de la vista del dibujo o del modelo (`"view"`), o de un panel o control por su id. El navegador no pide compartir la pantalla. |

La imagen se dibuja a partir de la propia página, así que algunas cosas pueden diferir de lo que ve en pantalla: pueden faltar imágenes de otros sitios web y algunos adornos.

Cada una de estas llamadas figura en {{ui:Actividad}} con las demás. Una regla del proyecto que limite lo que pueden hacer los asistentes también quita este permiso. En el laboratorio: el interruptor llega a DetailCraft en CadCraft Studio con una versión posterior de Studio, y Studio sin pantalla no se puede iniciar con este permiso.

## Varias llamadas a la vez (en el laboratorio) {#several-calls-at-once-in-the-lab}

Un asistente puede enviar hasta 50 llamadas de herramienta independientes en una sola petición con la herramienta `batch`. Cada llamada se comprueba y se responde por separado, como si llegara sola: los mismos permisos, la misma pregunta antes de guardar o exportar, su propia línea en el registro de actividad y su propio paso de deshacer. Las llamadas se ejecutan en orden, y ninguna puede usar la respuesta de otra. Una llamada que falla no detiene las demás (salvo que el asistente pida que el lote se detenga en el primer error), y no se revierte nada. Una respuesta lleva como máximo 12 imágenes y unos 4 MB, o unos 60 KB por el conector para asistentes de fuera del navegador, que además no empieza ninguna llamada nueva pasados 45 segundos. Las llamadas cuyos resultados no caben se ejecutan igualmente, y se le dice al asistente que pida solo esas.

## Véase también

- [Recetas para asistentes de IA](common:assistants-recipes): ejemplos prácticos, cada uno con las herramientas que llama.
