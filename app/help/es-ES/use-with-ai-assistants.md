---
title: Usar DetailCraft con un asistente de IA
summary: Permita que su propio asistente de IA o script lea el modelo, sus piezas, problemas e interferencias, añada piezas y conexiones, guarde y exporte (también USD): permisos, conexión mediante CadCraft Studio y registro de actividad.
keywords: ia, asistente, agente, mcp, model context protocol, script, automatización, piezas, interferencias, conexiones, permisos, desconectar, actividad, deshacer
from: 6d916978
---

## Qué aprenderá

Cómo permitir que un asistente de IA (o un script que haya escrito) trabaje con DetailCraft, y cómo decidir qué puede tocar.

DetailCraft **no tiene IA propia** y no envía nada a ningún sitio. Usted aporta el asistente: cualquier programa que hable el Model Context Protocol (MCP). DetailCraft solo le ofrece herramientas, y usted elige cuáles.

## Activarlo

1. Abra {{ui:Settings}} (el engranaje de la barra de aplicaciones, o {{key:Mod+,}}) y vaya a la pestaña {{ui:DetailCraft}}.
2. En {{ui:Assistants}}, marque **Permitir que los asistentes de IA y los scripts usen DetailCraft**. Está desactivado hasta que lo haga.
3. Elija lo que puede hacer: **Leer** viene marcado por defecto; marque **Editar**, **Guardar** o **Exportar** solo cuando los necesite.

Las herramientas que están fuera de los permisos que haya marcado no se ofrecen al asistente; si pide una de todos modos, DetailCraft la rechaza y lo anota en el registro de actividad. Desactivar el interruptor termina todas las conexiones a la vez.

## Conecte su asistente

Los asistentes se conectan a través de **CadCraft Studio** en su ordenador: Studio ejecuta un pequeño servidor al que solo puede acceder este ordenador, protegido por un token que genera cada vez que se inicia. En Studio, elija {{ui:Connect an assistant}} y copie la dirección y el token en su asistente (Studio muestra los ajustes exactos que debe pegar). No comparta nunca el token.

:::note
Una pestaña del navegador no puede abrir una conexión para un asistente: en las aplicaciones de navegador el interruptor no tiene efecto hasta que use CadCraft Studio en su ordenador.
:::

## Usted mantiene el control

- **Cada cambio es un solo paso de deshacer**, identificado como del asistente (por ejemplo, "Asistente: añadir viga", "Asistente: añadir cartelas"). {{key:Mod+Z}} deshace el último cambio del asistente en su conjunto. El propio `undo` del asistente solo deshace sus propios pasos, nunca los suyos, salvo que lo pida explícitamente.
- **Espera a que usted termine.** Mientras coloca una pieza, mueve piezas o pega, DetailCraft rechaza los cambios del asistente y le pide que lo intente de nuevo.
- **Sabe cuándo hay uno conectado.** Un botón de la barra de aplicaciones muestra el nombre del asistente mientras está conectado; haga clic en él para ver lo que puede hacer, o para **Desconectar** el asistente.
- **Actividad.** {{ui:Settings}} › {{ui:DetailCraft}} › {{ui:Assistants}} › {{ui:Activity}} enumera cada llamada: cuándo, qué herramienta y si se realizó o se rechazó. {{ui:Save the log}} guarda una copia.

## Qué puede pedir un asistente

Todas las longitudes están en milímetros, y los puntos `[x, y, z]` tienen z hacia arriba, como en el modelo.

| Herramienta | Permiso | Qué hace |
|---|---|---|
| `app_info`, `model_describe` | Leer | El modelo abierto: rejillas, niveles, fases, piezas por tipo y perfil, conexiones, zapatas, escaleras, piezas, peso de acero, problemas |
| `parts_list` | Leer | Marcas de pieza con perfil, material, longitud de corte, cantidad, peso, fase y marcas de conjunto; por tipo, perfil, marca o fase |
| `problems_list` | Leer | Lo que lista la pestaña {{ui:Problems}}, cada uno con su motivo |
| `clash_check` | Leer | La [comprobación de interferencias](topic:clash-check), con su tolerancia y fases |
| `selection_get` | Leer | Lo que tiene seleccionado |
| `selection_set` | Editar | Selecciona piezas, conexiones, zapatas o escaleras (por id o marca de pieza) para mostrárselas; no cambia nada |
| `member_add` | Editar | Una viga, pilar, riostra o chapa entre dos puntos |
| `connection_add` | Editar | Placas de testa, placas de cortante, placas de base, empalmes o cartelas donde se encuentran las piezas indicadas, igual que hacen los botones de {{ui:Connect}} |
| `connection_get` | Leer | Una conexión por id: su tipo, los elementos que une y todos sus parámetros tal como los muestra el panel de la derecha (milímetros, calidades); use estos nombres con `connection_set` |
| `connection_set` | Editar | Cambia parámetros de una o más conexiones por id, como hace el panel de la derecha. Los nombres que no conoce para esa conexión se listan como ignorados, y vuelven los problemas encontrados en las conexiones cambiadas |
| `connection_delete` | Editar | Elimina conexiones por id; los elementos permanecen |
| `member_set` | Editar | Cambia un elemento: puntos de inicio y fin, perfil, material, rotación, posición (superior, media, inferior), nombre o fase. Los campos omitidos se conservan |
| `member_delete` | Editar | Elimina elementos por id; sus conexiones se van con ellos |
| `footing_add` | Editar | Una zapata aislada de hormigón armado, como la genera la herramienta {{ui:Zapata}}: punto medio, parte superior, longitud, ancho, profundidad, rotación, hormigón, barras de parrilla y arranques |
| `footing_set` | Editar | Cambia una zapata (los campos de `footing_add`; la parrilla y los arranques se combinan con lo que ya tiene) |
| `bolt_add` | Editar | Tornillos sueltos o barras de anclaje: para cada uno, su diámetro, longitud, calidad, tipo (tornillo o barra de anclaje), punto de cabeza y eje (la dirección desde la cabeza hasta la punta) |
| `undo` | Editar | Deshace los últimos pasos del asistente |
| `model_save` | Guardar | El {{ui:Guardar}} propio de DetailCraft. Con un `path` (un archivo `.detailcraft` en una carpeta permitida) es Guardar como, y los guardados posteriores van allí; un modelo que aún no tiene archivo necesita un path |
| `model_export` | Exportar | IFC, archivos NC, BOM, programación de doblado, archivo KISS o lista de corte, igual que hacen los botones de {{ui:Output}} |
| `usd_export` | Exportar | El modelo de acero como USD (.usda, .usdc o .usdz), tal como lo escribe {{ui:Output}} › {{ui:USD}} (véase [Exportar el modelo de acero como USD](topic:usd)); en Studio puede escribir el archivo en una carpeta que usted haya permitido |

## En un servidor sin pantalla

Studio puede ejecutarse en un ordenador Linux sin pantalla: `cadcraft-studio --headless --root ~/jobs --allow read,edit,save,export`. No hace falta abrir Ajustes ni elegir ninguna carpeta: las aplicaciones se activan solas. Su asistente abre DetailCraft con `studio_apps_open`, lee el modelo (`model_describe`, `parts_list`), añade elementos y conexiones, y escribe OpenUSD (`usd_export`) en la carpeta de `--root`. Solo puede acceder a esa carpeta, y solo a lo que nombra `--allow`. Los pasos completos, la línea de comandos y cómo se conecta un asistente están en la ayuda de Studio: **Ejecutar Studio en un servidor sin pantalla** (en la ventana principal de Studio, pulse {{key:F1}}).

## Si algo no funciona

- **El asistente no ve herramientas de DetailCraft:** compruebe que el interruptor está activado en esta ventana y que la ventana está abierta en Studio.
- **"needs the edit permission"** (o de guardar o exportar): márquelo en {{ui:Assistants}} y pida de nuevo la acción.
- **"The person is placing a member":** termine lo que esté haciendo (o pulse {{key:Esc}}) y después deje que el asistente lo intente de nuevo.
- **Errores "401" o "token":** el token cambió (Studio se reinició, o {{ui:New token}}). Copie el nuevo token en los ajustes del asistente.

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

## Véase también

- [Recetas para asistentes de IA](common:assistants-recipes): ejemplos prácticos, cada uno con las herramientas que llama.
