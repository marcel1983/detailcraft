---
title: El servidor del taller: un modelo para todos, con permisos
summary: Guarde los modelos en una computadora del taller, dé a cada persona un nombre, una contraseña y solo los permisos que necesita, trabajen juntos, sigan sin conexión y vuelvan a una versión anterior. Cómo instalarlo, abrirlo a la red, respaldarlo y mudarlo.
keywords: vpn, desde fuera, remoto, desde casa, internet, proxy, servidor, modelo central, modelo compartido, multiusuario, permisos, derechos, usuarios, contraseña, administrador, red, proyecto, versiones, historial, respaldo, copias, sin conexión, unir, https, certificado
from: 661c10f3
---

## Qué aprenderá

Cómo guardar los modelos del taller en una de sus propias computadoras, para que varias personas trabajen en el mismo modelo, con un historial de quién cambió qué. Nada va a internet: el servidor es un programa en su computadora y atiende a las computadoras de su red.

Sin servidor nada cambia: los modelos son archivos, como siempre, y una sesión de TeamWork funciona como antes ([Detallar una estructura en conjunto](topic:work-live)).

## Instalarlo

Elija una computadora que esté encendida en horas de trabajo. Necesita:

1. **Node**, versión 20.19 o más nueva, de su propia página, nodejs.org.
2. **La carpeta de DetailCraft**, el código fuente completo, por ejemplo en `C:\detailcraft`.
3. **Las bibliotecas externas**, una sola vez, con conexión a internet. En esa carpeta escriba `npm run fetch-vendor`. Después ya no hace falta internet.

Las demás computadoras solo necesitan un navegador.

## Arrancar y parar

En la carpeta `server`, escriba:

`detailcraft-server start`

En Windows también puede abrir `detailcraft-server.cmd` con doble clic. En Linux y macOS escriba `./detailcraft-server start`.

La primera vez pide el nombre y la contraseña del primer administrador. Eso solo se puede hacer ahí, en esa misma computadora. Después dice la dirección que se abre en un navegador, por ejemplo `http://localhost:8210/`. Deje su ventana abierta: al cerrarla, el servidor se para.

| Escriba | Qué hace |
|---|---|
| `detailcraft-server stop` | Guarda y se para |
| `detailcraft-server state` | Dice si está en marcha, sus direcciones, el espacio libre en el disco y la última copia |
| `detailcraft-server open` | Desde el próximo arranque, otras computadoras lo pueden abrir |
| `detailcraft-server close` | Desde el próximo arranque, solo esta computadora |
| `detailcraft-server from 192.168.1.0/24` | Deja entrar solo a esa red, y a esta computadora; `from private` vuelve a todas las redes privadas |
| `detailcraft-server check` | Dice cómo está el servidor hacia fuera, y qué hacer. No cambia nada |
| `detailcraft-server port 8211` | Otro número al final de la dirección, si el 8210 está ocupado |
| `detailcraft-server copies E:\copias 14` | A dónde van las copias automáticas y cuántas se guardan |
| `detailcraft-server password ana` | Una contraseña nueva para ana, escrita ahí |
| `detailcraft-server admin ana` | Hace administradora a ana |

## Dejar entrar a las demás computadoras

Al principio solo lo puede abrir la computadora del servidor. Para dejar entrar a las demás de su red, párelo, escriba `detailcraft-server open` y arránquelo de nuevo. Escribe las direcciones que se ponen en las otras computadoras, como `http://192.168.1.20:8210/`. Si no llegan, el cortafuegos de la computadora del servidor tiene que permitir Node en su red privada.

El programa se envía comprimido a los navegadores, así que la primera vez que se abre por una línea lenta ocupa más o menos la tercera parte. No hay nada que ajustar; {{ui:Estado}} dice cuánto se ahorró.

Cada navegador guarda los archivos del programa y los pide una sola vez por versión: desde la segunda vez, un proyecto se abre sin volver a traer ninguno. Cuando se cambia el programa en el servidor, los archivos viejos no se mezclan con los nuevos: hasta que el servidor se inicie otra vez no se abre ninguna página, y una página lo dice; después hay que abrir de nuevo cada página. Después de actualizar, detenga siempre el servidor y vuelva a iniciarlo.

Si la gente usa un nombre para esa computadora que no está en la lista, dígalo: `detailcraft-server open taller.lan`. Cualquier otro nombre se rechaza, a propósito.

### Qué significan aquí http y https

- **Una dirección que empieza con http:// no va cifrada.** Quien pueda escuchar en su red puede leer las contraseñas y los modelos en el camino. Puede ser aceptable en una red de cable donde usted conoce cada computadora. No lo es en un Wi-Fi que usan las visitas.
- **Con un certificado la dirección empieza con https:// y todo va cifrado.** Quien cuida su red puede hacer uno para el nombre del servidor. Escriba `detailcraft-server https taller.crt taller.key`; `detailcraft-server https off` vuelve a como estaba. Cuando cambie los archivos más adelante, pare el servidor y arránquelo de nuevo: en marcha sigue con el certificado que tenía al arrancar.
- **Nunca abra el servidor a internet**, por ejemplo con un puerto del router. La sección siguiente dice cómo trabajar desde otra ciudad.

## Trabajar desde otra ciudad

El servidor solo responde a su propia computadora y a redes privadas: las de un taller, y las de una conexión privada (VPN). Quien llega con una dirección de internet recibe una página que lo dice, sin nada del taller en ella. El programa no abre nada por sí mismo: ni un puerto del router, ni un paso en el cortafuegos, ni una llamada a internet.

Hay tres maneras de trabajar desde fuera:

| Manera | Qué pide |
|---|---|
| Llevarse una copia y [unirla después](topic:shop-server#trabajar-en-otro-lugar-con-una-copia) | No hay que preparar nada. Es la más segura |
| Conectarse al taller por una VPN | Alguien la prepara una vez. Después trabaja en vivo, como en el taller |
| Abrir el servidor a internet | Nunca. Hay desconocidos que prueban contraseñas en todo puerto abierto, de día y de noche, y basta una contraseña débil para perder los modelos |

Para la segunda, usted o quien cuida su red hacen esto una vez:

1. Preparen una VPN: en el router si la trae, o con un programa en una computadora siempre encendida. No es parte de DetailCraft.
2. Den a cada persona y a cada aparato su propia clave o cuenta en ella. Quítenla cuando alguien se va o se pierde una computadora.
3. Que la VPN llegue solo a la dirección del servidor y al puerto 8210.
4. En el router, no dejen ningún puerto abierto hacia el servidor, y apaguen la apertura automática de puertos (UPnP).
5. En el cortafuegos de la computadora del servidor, permitan el puerto 8210 solo desde la red del taller y la de la VPN.
6. Paren el servidor, escriban `detailcraft-server open` y luego `detailcraft-server from` con las dos redes, por ejemplo `detailcraft-server from 192.168.1.0/24 10.8.0.0/24`. Arránquenlo de nuevo y escriban `detailcraft-server check`.
7. Pruébenlo con un teléfono en su propio internet, no en la Wi-Fi del taller. Con la VPN encendida, la dirección del servidor se abre. **Con la VPN apagada no se debe abrir.**

Por una VPN el camino ya va cifrado, también con una dirección http://. En la Wi-Fi del propio taller, https sigue siendo mejor.

### Lo que le dice `check`

`detailcraft-server check`, y {{ui:Desde fuera}} en {{ui:Estado}}, repasan las direcciones, el certificado y su último día, las primeras contraseñas que nadie cambió, las personas que no entran desde hace 90 días, las copias y el reloj. Cada línea está bien, pide una revisión, se tiene que corregir, o no se puede saber desde aquí. Si el router deja entrar a internet solo se puede ver en el router. Pero cuando alguien abrió el servidor por una dirección de internet, es señal de un puerto abierto, y la línea sale en rojo.

Esa señal tiene un hueco. Algunos routers ocultan de dónde viene una visita. Si uno de ellos tiene un puerto abierto, cualquiera de internet que abra el servidor por un nombre que lleva a su router llega con un navegador normal hasta la página de entrada, y también quien escribe a mano una dirección falsa. Entonces solo quedan las contraseñas, así que cierre el puerto. `check` muestra los nombres que usted dio con `open` y que internet puede conocer, como algo que no se puede saber desde aquí. Un nombre que solo conoce su red, como `taller.lan`, evita la duda.

### Si no deja entrar a alguien del taller

La página que ve esa persona dice por qué. En la computadora del servidor, `detailcraft-server check` muestra a quién se rechazó y la orden que lo deja entrar. Pare el servidor, escríbala y arránquelo de nuevo. Esta puerta es nueva: antes el servidor respondía a cualquiera que pudiera llegar a él. Si tras actualizar rechaza a una computadora que antes entraba, este es el camino de vuelta. Al arrancar, su ventana dice también cuáles de sus propias direcciones quedan cerradas.

| Por qué | Orden |
|---|---|
| Su red es privada, pero no está entre las que usted dio con `from` | `detailcraft-server from`, con todas las redes |
| La propia red del taller usa direcciones de internet, cosa rara | `detailcraft-server inside 203.0.113.0/24`; `inside none` vuelve atrás |
| Un programa entre esa persona y el servidor pasa las peticiones (un proxy) | `detailcraft-server behind 192.168.1.5`; `behind none` vuelve atrás |

Diga `behind` solo de un programa suyo que no deje entrar a nadie de internet: el servidor no puede ver quién llega por él.

### Quién ha entrado

{{ui:Mis entradas}}, arriba en la página del servidor, muestra cada navegador en el que usted ha entrado, desde qué dirección y desde cuándo. {{ui:Sacar}} termina una, {{ui:Salir en todos los demás}} todas menos esta. Los administradores ven las de todos en {{ui:Estado}}, {{ui:Quién ha entrado}}. Lo que aún no había entrado al proyecto se queda en ese navegador hasta que la persona entre otra vez.

## Personas y permisos

Un administrador agrega a cada persona en {{ui:Personas}} › {{ui:Agregar una persona}}, con una primera contraseña. Désela de palabra o en papel: al entrar por primera vez, la persona tiene que elegir otra. El servidor no guarda ninguna contraseña que se pueda leer, solo el resultado de un cálculo lento hecho con ella. Después de cinco equivocadas hace esperar a esa persona, cada vez un poco más. Las correctas nunca cuentan, por muchas personas que lleguen de una misma dirección.

Lo que puede hacer cada uno se fija en la página de cada proyecto, en {{ui:Qué puede hacer cada quien}}:

| Permiso | Deja a una persona |
|---|---|
| {{ui:ver}} | abrir el proyecto, llevarse una copia, sacar PDF y archivos |
| {{ui:detallar}} | cambiar el modelo, y las notas y cotas de sus planos, y guardar versiones |
| {{ui:emitir planos}} | emitir hojas y conservar sus marcas |
| {{ui:estado de producción}} | decir qué está cortado, pintado o enviado, y los lotes y cargas de camión |
| {{ui:desbloquear miembros}} | quitar el bloqueo de un miembro |
| {{ui:administrar el proyecto}} | poner estos permisos y cambiar el nombre del proyecto; con {{ui:detallar}} también, volver a una versión |

**Solo algunas fases.** Escriba los números en {{ui:Solo estas fases}}, como `1 3`. Esa persona cambia entonces solo lo que está por completo en esas fases: una conexión necesita las fases de todos los miembros que une, y un elemento de concreto tiene la fase que dice su formulario. Los ejes, los niveles, las varillas sueltas y los ajustes del concreto y del proyecto quedan para los demás. Quien administra solo algunas fases da permisos solo en esas.

**Solo algunas clases de trabajo.** El botón de la columna {{ui:Clases de trabajo}} abre seis casillas: {{ui:miembros}}, {{ui:conexiones}}, {{ui:concreto}}, {{ui:escaleras y acero de planta}}, {{ui:planos}} y {{ui:ejes, niveles y ajustes}}. Limitan {{ui:detallar}}, y un cambio entra solo si está marcado todo lo que escribe. Antes de usarlas, sepa esto:

- Una conexión corta, perfora y suelda los miembros en que está. Quien tiene solo {{ui:conexiones}} hace eso, pero no puede cambiar un perfil, mover una viga ni borrarla.
- Borrar un miembro que tiene conexiones pide las dos: {{ui:miembros}} y {{ui:conexiones}}.
- Las placas base y las anclas son conexiones, no concreto. Un rack se hace de miembros y necesita las dos.
- Quien puede detallar siempre puede agregar un perfil, guardar una versión y escribir en las incidencias.

**Solo algunas zonas.** Una zona es una parte del edificio con nombre. Quien administra todo el proyecto la crea en {{ui:Zonas}}: elija ejes, elija cruces en la planta o escriba las esquinas, y las alturas si es un solo piso. Después désela a una persona con el botón de la columna {{ui:Zonas}}. Esa persona cambia solo las piezas que están completas en sus zonas, tanto para detallar como para emitir, el taller y desbloquear:

| Pieza | Dónde se considera que está |
|---|---|
| Viga, columna, contraviento | a lo largo de todo su eje; si es curva, a lo largo de su curva |
| Placa, losa, muro, viga o columna de concreto | en todas sus esquinas |
| Zapata | en su centro; si llega a más de 2 m de él, o tiene más de 2 m de alto o de fondo, en sus esquinas menos esos 2 m |
| Escalera, rack, barandal, plataforma | en todas sus piezas |
| Conexión, soldadura, placa base, registro del taller | en todas las piezas que une o nombra; una placa base, también en su zapata |
| Plano de parte o de ensamble, y su marca | en todas las piezas que tienen la marca, no solo en la dibujada |
| Planta, elevación | en todas las piezas que aparecen en ella |

- El {{ui:Borde que todavía cuenta como dentro, mm}} es de 300 al principio, así que una columna en la línea del borde está en las dos zonas. Puede escribir los números como los muestra la página: 12,000 son doce metros, no 12 mm.
- Una viga que va de una zona a la siguiente es solo de quien tiene las dos, y su conexión también. Si dos personas la necesitan, traslape las zonas en el claro del borde.
- Una pieza no se puede sacar de una zona, ni traer de otra, moviéndola. Los ejes, los niveles, los planos, los perfiles y los ajustes son de toda la obra, igual que todo lo que no se puede saber dónde está.
- El servidor averigua por su cuenta de qué piezas es un plano, y con las fases vale la misma regla. Por eso el plano de una placa que también se usa en otra zona lo emite quien tiene las dos, o toda la obra. Los planos que abarcan todo el modelo, como los de anclas, los detalles de obra y las hojas de vistas, son de toda la obra.
- Mover un eje no mueve una zona. La página dice cuáles esquinas ya no están en sus ejes.
- Cuando un cambio en una zona mueve una conexión que llega a una pieza de la siguiente, se avisa a quien trabaja ahí, en el momento o la próxima vez que abra el proyecto.
- Una zona donde alguien trabaja no se puede quitar. Al cambiarla, los permisos de las personas nombradas cambian de inmediato.

Debajo de cada nombre la página dice cuántas piezas y conexiones puede cambiar esa persona. El programa rechaza de inmediato un cambio fuera de la zona, también sin conexión con el servidor, y dice qué pieza queda fuera.

Las fases, las clases y las zonas se pueden usar juntas; cuentan todos los límites. Nadie da un permiso, una fase, una clase o una zona que no tiene. Un servidor con una versión anterior del programa deja solo ver a quien tiene un límite de clases o de zonas, así nadie recibe más de lo que usted dio.

Los permisos los hace cumplir el propio servidor, mande lo que mande una ventana. Un cambio que no está permitido se deshace en la pantalla, con el motivo, y el resto de su trabajo se queda.

## Trabajar en un proyecto

Haga un proyecto con {{ui:Proyecto nuevo}}, vacío o a partir de un archivo `.detailcraft`, y elija {{ui:Abrir}}. Trabaje como siempre. No hay nada que guardar: cada cambio se escribe en el disco del servidor antes de que los demás lo vean. El botón junto al nombre del proyecto dice cómo está: {{ui:Guardado}}, o cuántos cambios van en camino. Elíjalo para ver quién está dentro, sus permisos, y qué se deshizo y por qué.

{{key:Mod+Z}} deshace su último cambio, no el de los demás. Si otra persona cambió lo mismo después, se queda como está y se lo dice.

Cuando dos personas ponen lo mismo en el mismo momento, vale lo último. A la otra se le dice quién fue, qué cambió y qué vale ahora: en la línea de abajo y en la lista que abre el botón junto al nombre del proyecto.


Los formularios de los ejes y de los niveles muestran la lista completa. Si alguien la cambia mientras usted llena uno, solo entra lo que usted cambió, lo demás queda como lo dejó la otra persona, y la línea de abajo lo nombra.

## Reserve piezas mientras trabaja en ellas

Seleccione las piezas, pulse el botón derecho y elija {{ui:Reservar…}}, o use el mismo botón en las propiedades. Diga por cuánto tiempo, de 2 horas a 14 días, y escriba una nota si quiere. Hasta entonces solo usted cambia esas piezas y las conexiones, soldaduras y placas que tienen. Los demás ven quién las tiene y hasta cuándo: en las propiedades, en el botón junto al nombre del proyecto, en la página del proyecto y en la vista 3D, como una caja con las letras de la persona. El botón con una persona y un candado sobre la vista oculta las cajas.

- Lo que está soldado a una pieza va con ella. Un bastidor de tuberías, una plataforma con sus barandales y escaleras fijas, o una estructura hecha por el asistente (una armadura, un marco rígido, una escalera de caracol, un tanque) va junta: con una de sus piezas se reserva toda, y lo que usted le agregue después también es suyo. Si algunas piezas no están libres, no se reserva nada: se le dice quién las tiene y puede tomar las otras.
- Una conexión entre su pieza y una pieza reservada por otra persona no la puede cambiar ninguno de los dos. {{ui:Dejar entrar a otros…}} permite que otra persona también cambie sus piezas. Una placa base va con su zapata además de con su columna.
- Los pernos sueltos y las varillas sueltas no dicen en qué pieza están, así que todos los pueden cambiar.
- {{ui:Pedirla…}} le avisa a la persona que usted necesita la pieza. Ya no puede alargar la reserva y, cuando quede libre, usted tiene los primeros diez minutos para reservarla. {{ui:Ya no la necesito}} retira el pedido, y quien recibe permiso de entrar ya no espera.
- Termina por sí sola, también si una computadora está apagada o el servidor estuvo detenido. Media hora antes se le avisa. {{ui:Alargar…}} cuenta desde ahora, pero nadie tiene una pieza más de 14 días desde la primera vez; devolverla y tomarla de nuevo en menos de un día no empieza otra cuenta.
- Una persona puede tener a la vez la cuarta parte de las piezas del proyecto, 50 en todo caso y nunca más de 2,000. Un bastidor de tuberías, una plataforma o una estructura hecha por el asistente cuenta como una.
- Quien administra el proyecto puede terminar una reserva en la página del proyecto, en {{ui:Piezas reservadas}}. A la persona se le dice el motivo y queda escrito en el historial. También termina cuando alguien sale del proyecto o pierde el permiso de detallar.
- Para volver a una versión anterior mientras otras personas tienen piezas reservadas, primero se le pide terminar esas reservas.
- Si trabajó sin conexión, o en una copia, en una pieza que otra persona tiene reservada, ese cambio queda fuera y se lo nombra, y desde la misma lista puede pedirlo. Si alguien reserva una pieza mientras usted mira la lista, se le muestra la lista nueva antes de que entre algo. Su copia se queda, y puede unirla cuando la pieza esté libre.

Lo que sigue igual: el estado de producción, emitir planos (se le avisa si alguien todavía trabaja en una pieza del plano), las notas en los planos, los ejes y los ajustes. Un vecino también puede mover una pieza libre cuya conexión llega a la suya, mientras no cambie nada de lo que se fabrica en la suya; se le avisa para que revise ese extremo.

### Pedir un cambio en una pieza reservada

El cambio de otra persona no entra cuando toca una pieza reservada, ni cuando modifica lo que se fabrica en ella: un agujero, una placa, un corte o una soldadura, también por medio de una conexión con una pieza vecina libre. El cambio se deshace enseguida, pero se guarda, y usted puede pedirlo.

Un ejemplo: Ana tiene reservada la columna C-4 y usted le conecta una viga.

1. La conexión se deshace. La línea de abajo dice que Ana tiene la columna y hasta cuándo. Pulse el botón que está al lado, **Pedírselo a Ana…**
2. La ventana muestra su cambio y lo que cambia en la fabricación de la columna: placas, agujeros, soldaduras y pernos, con sus medidas y su acero, antes y después. Si quiere, escriba para qué lo necesita, y pulse {{ui:Pedir}}. Puede seguir trabajando o cerrar la ventana.
3. Ana lee la solicitud en la parte de abajo de su ventana, o la próxima vez que abra el proyecto. El botón junto al nombre del proyecto cuenta lo que espera su respuesta. Ella pulsa {{ui:Contestar…}}, y {{ui:Mostrarla}} la lleva a la columna. Cuando una lista es larga, dice cuántas líneas faltan, y {{ui:Ver la lista completa}} las muestra.
4. Elige una de tres:
   - {{ui:Dejar entrar este cambio}}: entra lo que ella vio y nada más. Su reserva sigue.
   - {{ui:Soltar la pieza}}: el cambio entra y la pieza queda libre para todos.
   - {{ui:No, decir por qué…}}: no cambia nada. Tiene que escribir el motivo, y usted lo lee tal como ella lo escribió.
5. A usted se le avisa la respuesta, también si vuelve otro día.

- **El sí se revisa otra vez.** Si el modelo cambió mientras tanto y su cambio ahora haría otra cosa en la pieza de ella, no entra: se le muestra lo que es distinto y contesta de nuevo. Si el cambio ya no cabe, por ejemplo porque se borró la viga, se les avisa a los dos.
- **Varios cambios juntos.** Los cambios en el mismo lugar que se deshicieron uno tras otro se piden como uno solo. Entran todos o ninguno. Un cambio que toca piezas de dos personas necesita el sí de las dos. Lo que no se puede pedir queda en su lista, con el motivo.
- **Una segunda solicitud sobre las mismas piezas.** Se junta con la que está en espera, y no se pierde nada de la primera. Si las dos no caben juntas, vale la última, y se le avisa antes de enviarla.
- **Un extremo ocupado.** Si otra persona ya puso una conexión en ese mismo extremo de la viga, la suya no entra al lado: no se puede dejar entrar, y se le avisa.
- **Si nadie contesta.** Cuando termina la reserva, su solicitud lo dice y ofrece {{ui:Ponerlo ahora}}. Nunca entra por sí sola.
- **Quién puede contestar.** Quien tiene la reserva, las personas que dejó entrar con {{ui:Dejar entrar a otros…}} y quien administra el proyecto, en {{ui:Solicitudes sobre piezas reservadas}}, en su página. El historial dice quién pidió, quién contestó y el motivo. Nadie contesta su propia solicitud. Mientras falte la respuesta de otra persona, quien ya dijo que sí puede cambiarla por un no.
- **Sin conexión, o desde una copia.** Lo que no pudo entrar queda en la lista del botón junto al nombre del proyecto, y desde ahí puede pedirlo. Al unir una copia, marque la casilla que está debajo de lo que no puede entrar.
- **Límites.** Puede tener 20 solicitudes en espera a la vez. El mismo cambio se puede volver a pedir solo con una nota nueva, y tres veces al día como máximo. Después de diez solicitudes en un día sobre las mismas piezas que usted retiró, cambió o le negaron, tiene que esperar hasta el día siguiente. Un cambio muy grande se rechaza: pídalo por partes.
- Lo que se dejó entrar en una pieza que sigue reservada no lo deshace usted solo: pídalo también.
- El programa compara lo que se fabrica a partir del modelo. Cuando un cambio es demasiado grande para compararlo, la solicitud dice que no se pudo calcular: véanlo juntos antes de decir que sí.

| | A quién detiene | Cómo termina | Dónde se guarda |
|---|---|---|---|
| {{ui:Reservar…}} | a todos menos a usted y a quienes deje entrar; los demás le pueden pedir que deje entrar un cambio | por sí sola, o usted la devuelve | solo en el servidor, no en el archivo del modelo |
| {{ui:Bloquear}} | a todos, también a usted, hasta que se desbloquee | la desbloquea alguien con permiso | en el modelo |
| [Enviado a producción](topic:send-to-production) | a todos, también a usted, en lo que cambiaría lo que se le dio al taller | alguien con los permisos abre una revisión o lo anula | en el modelo |

## Borrados grandes

Una selección equivocada y media estructura desaparece para todos. Por eso, en un proyecto nuevo el programa pregunta antes de que un borrado llegue a los demás si se lleva más de la quinta parte de las piezas: nunca por menos de 10, siempre por más de 50. Si había cinco piezas o más y no va a quedar ninguna, pregunta también. También cuenta lo que la misma persona borró en los últimos diez minutos, y las conexiones, soldaduras y pernos sueltos se cuentan aparte.

La pregunta dice cuántas se van y de qué. Nadie más ve el borrado hasta que usted contesta. {{ui:Cancelar}} deja todo como estaba. {{ui:Borrarlas}} guarda antes el modelo como estaba, como versión del proyecto, y después le avisa a quien administra el proyecto, en ese momento o cuando lo abra. {{key:Mod+Z}} lo deshace como siempre.

En un proyecto de antes no se pregunta hasta que usted quiera: en su página, en {{ui:Borrados grandes}}, elija {{ui:Preguntar desde ahora}}. Ahí también puede dejar los borrados grandes solo a quien administra el proyecto, o quitar la pregunta. Sin la pregunta no se guarda versión.

El servidor cuenta por su lado. A una ventana que no puede preguntar, porque se abrió antes de que cambiara el programa del servidor, se le deshace el borrado grande: abra la página de nuevo.

## Cuando se pierde la conexión

Siga trabajando. El botón dice {{ui:Sin conexión}} y cuántos cambios esperan. Se guardan en su navegador, también si cierra la ventana. Cuando el servidor está de vuelta y usted abre el proyecto, entran.

Si mientras tanto alguien cambió lo mismo, queda lo de esa persona y lo suyo aparece en una lista con el motivo. Elija {{ui:Guardar mi versión como archivo}} para conservar lo suyo, y traiga ese archivo de vuelta como se dice enseguida: ahí elige qué vale, uno por uno.

## Trabajar en otro lugar con una copia

1. En la página del proyecto, o desde el botón junto a su nombre, elija {{ui:Llevarse una copia}}. Recibe un archivo `.detailcraft` normal.
2. Trabaje en él donde quiera, varios días si hace falta, y guárdelo.
3. De vuelta en el taller elija {{ui:Traer de vuelta una copia…}} y luego {{ui:Ver qué cambia}}. Todavía no cambia nada.
4. En lo que cambió en los dos lados, elija cuál vale. Si no dice otra cosa, queda lo que está en el proyecto. Después elija {{ui:Unirla}}.

Si la lista es larga, muestre solo una {{ui:Persona}}, un {{ui:Tipo}} o una {{ui:Fase}}, y responda por todo lo que está a la vista con {{ui:Todo como en el proyecto}} o {{ui:Todo como en la copia}}.

Dos personas pueden llevarse cada una su copia y agregar piezas las dos. Todo entra: cuando dos piezas nuevas distintas tienen el mismo número interno, las de la copia reciben otro, con sus conexiones, soldaduras, notas y registros, y la página dice cuántas. Si los dos hicieron algo nuevo en el mismo lugar, se le pregunta. Mientras no responda quedan los dos, y pueden estar uno dentro del otro; si son iguales en todo, queda uno solo. Dos conexiones en el mismo extremo de una pieza no pueden quedar las dos: elija una.

La misma copia se puede traer otra vez después de seguir trabajando: solo entra lo que se hizo en ella desde entonces, también lo que se quitó o se volvió a poner como estaba. Si su archivo lo guardó por último una versión anterior del programa, no dice si la copia tuvo alguna vez lo que se unió antes. Entonces se le pregunta, y mientras no responda no se quita nada del proyecto.

La versión anterior queda guardada, y una copia unida se puede deshacer, como dice la sección siguiente.

## Deshacer cambios

Esto saca lo que hizo una persona, o lo que trajo una copia, y deja lo que hicieron los demás.

1. En la página del proyecto elija {{ui:Deshacer cambios…}}. Para una copia unida, elija {{ui:Deshacer esta copia…}} en su línea, en {{ui:Versiones}}.
2. Elija la persona y las horas, y marque los cambios. {{ui:Solo copias unidas}} muestra solo esas.
3. Elija {{ui:Ver qué cambia}}. Todavía no cambia nada.
4. Lea la lista, responda las preguntas y elija {{ui:Deshacerlo}}. Si se van piezas, el botón dice cuántas.

Lo último que otro puso en el mismo dato se queda, también cuando es otra vez el mismo valor; aparece en una lista o en una pregunta. Si otros trabajaron en una pieza que era nueva, o le pusieron una conexión, se le pregunta. También se le pregunta si algo se borró y otro ya puso otra conexión u otra pieza en su lugar, y si una línea de eje o un nivel recibió otro nombre y alguien trabajó en él después: es una sola línea, así que queda entera como está o vuelve entera a como era. Si no dice otra cosa, queda como está. En {{ui:Revise esto después}} está lo que otros hicieron cuando una de estas piezas era distinta, por ejemplo una conexión en una viga que vuelve a su perfil anterior. El programa no sabe todo lo que va junto: no nombra un arriostre que alguien movió para seguir a una viga. Revise el modelo después.

El estado en taller, los planos emitidos, las versiones, las incidencias y los archivos de otros se quedan siempre. Tampoco cambia el orden de las cosas en sus listas. Si alguna de las piezas ya se hizo o ya salió en un plano, la página dice cuántas.

Usted puede deshacer sus propios cambios. Para los de otros hace falta {{ui:administrar el proyecto}} en todo el proyecto. Las fases, los tipos de trabajo, las zonas, los miembros bloqueados y los [borrados grandes](topic:shop-server#large-deletes) cuentan como siempre. Lo que no se puede deshacer aparece con el motivo.

Antes se guarda la versión anterior, y se avisa a las personas cuyos cambios se deshicieron. Esto también es un cambio y se puede deshacer igual. Llega hasta la última vez que se usó {{ui:Volver}}, y hasta donde el servidor todavía guarda cada cambio; la página dice desde cuándo. Son 2,000 cambios como máximo de una vez.

## Versiones

La página del proyecto muestra sus versiones, con quién y cuándo. {{ui:Cambios}} enseña lo que se hizo después de una, pieza por pieza hasta ahora, {{ui:Archivo}} le da el modelo como estaba, y {{ui:Volver}} deja el proyecto como era entonces. Lo que hay ahora se guarda antes como versión. Para eso hacen falta {{ui:detallar}} y {{ui:administrar el proyecto}} en todo el proyecto, y {{ui:desbloquear miembros}} si cambiaría un miembro bloqueado.

{{ui:Volver}} deja como está lo que pasó después: el estado en taller, los lotes y las cargas de camión, los planos emitidos y sus marcas, las versiones guardadas en la pestaña {{ui:Comparar}}, y los fondos y modelos de otros. Las piezas ya hechas que entonces son otras pasan a la lista {{ui:Por revisar}}. Marque {{ui:Volver atrás también eso}} para que todo quede como era entonces.

{{ui:Comparar}} abre el modelo y muestra [qué cambió desde](topic:versions-and-compare) esa versión, con lo que ya estaba hecho.

{{ui:Poner nombre a esta versión…}}, en la ventana del proyecto, guarda la actual con un nombre, por ejemplo «Enviado a aprobación».

Las versiones con nombre se guardan siempre. Un proyecto puede tener 500; {{ui:Ya no conservar}} suelta una. También se guarda la versión de la que salió una copia, para las 300 copias más nuevas. También las 30 más nuevas {{ui:Guardada antes de un cambio grande}}. De las demás quedan las 100 más nuevas, o menos en un proyecto muy grande.

## Historial: quién cambió qué

{{ui:Historial}}, en la página del proyecto, muestra lo que hizo cada persona, primero lo más nuevo y hasta donde se guarda. Nadie puede cambiar ni quitar ahí una línea.

1. Elija una persona, un tiempo, qué se hizo ({{ui:Nuevo}}, {{ui:Borrado}}, {{ui:Cambiado}}, {{ui:Producción}}…), una clase de trabajo, una fase, una zona, o una marca (en concreto, el nombre o el número). Varios juntos lo reducen más. Una pieza que pasó de la fase 1 a la 2 aparece en las dos, igual que una que pasó de una zona a otra. Una zona cuenta como está dibujada ahora. Quién creó, cambió o quitó una zona aparece junto con los permisos.
2. {{ui:Solo esta}}, junto a una pieza, muestra lo que le pasó a esa. En el programa, elija una pieza, pulse el botón junto al nombre del proyecto y escoja {{ui:Historial de esta pieza}}.
3. {{ui:Más antiguos}} sigue más atrás.
4. Marque cambios y pulse {{ui:Deshacer estos…}} para deshacerlos («Deshacer cambios»). Primero ve qué cambiaría.
5. {{ui:Guardar como tabla (CSV)}} guarda todo lo que coincide, 20,000 filas como máximo, con quién, cuándo, la pieza, el dato, y su valor antes y después.

Cuando todo el proyecto volvió a una versión anterior, el historial de una pieza tiene una línea de eso si la pieza cambió, con lo que cambió. Las marcas son las que las piezas tienen ahora. Para una pieza borrada, elija {{ui:Borrado}} y búsquela por su perfil y su lugar. Si un archivo del servidor está dañado, la lista dice entre qué horas falta algo, y sigue. Si con eso se perdió lo que un dato era antes, la lista dice que no se sabe.

Quien administra el proyecto ve también quién cambió los permisos, la pregunta antes de borrados grandes y el nombre del proyecto, quién guardó una versión o la soltó, quién se llevó una copia o el archivo de una versión (también para comparar con ella), y quién quitó o recuperó el proyecto. Los bloqueos de miembros están en los cambios del modelo. Del servidor mismo, los administradores encuentran {{ui:Lo que se hizo en el servidor}} en {{ui:Estado}}: entradas, personas, y proyectos creados, quitados y recuperados. Los dos empiezan con esta versión del servidor; lo de antes está solo en `server.log`.

Si el disco está tan lleno que esa línea no se puede escribir, tampoco se cambia un permiso ni la pregunta.

## Quitar un proyecto, y recuperarlo

Un administrador quita de la lista un proyecto terminado en la página del proyecto, con {{ui:Quitar el proyecto del servidor…}}, después de escribir su nombre. Ya nadie lo puede abrir. El programa no borra nada: el proyecto pasa entero a la carpeta `removed`, dentro de la carpeta del servidor.

Debajo de los proyectos, {{ui:Proyectos}} les muestra a los administradores lo que se quitó, cuándo y quién lo hizo. {{ui:Recuperar…}} pone uno otra vez en la lista como estaba, con sus versiones, su historial y las mismas personas con los mismos permisos. Sigue siendo el mismo proyecto: una copia tomada antes se puede unir, y entran los cambios que esperaban en el navegador de alguien. Si otro proyecto ya tiene su nombre, se le pide uno nuevo.

A quien tiene el proyecto abierto cuando se quita se le avisa en unos segundos. Lo que haga después espera en el navegador y solo entra si el proyecto vuelve.

Si ninguno de sus archivos de modelo está sano, se queda donde está y la página lo dice. Para hacer espacio, borre a mano su carpeta en `removed`; el programa nunca lo hace.

## Respaldarlo

El servidor copia todo una vez al día y guarda las 14 copias más nuevas. Al principio están en el mismo disco, lo que no ayuda si ese disco falla. **Póngalas en otro disco o en otra computadora**: `detailcraft-server copies E:\copias`. Mire {{ui:Estado}} de vez en cuando: dice cuándo se hizo la última copia y cuánto espacio queda. {{ui:Hacer una copia ahora}} hace una enseguida.

Cada copia es una carpeta de servidor completa: las personas y sus permisos, y de cada proyecto el modelo, todas sus versiones con sus nombres y el historial. Se lee de nuevo después de escribirla. Si una versión anterior ya estaba dañada en el proyecto, {{ui:Estado}} dice cuál es, y lo demás se copia. Lo que no cambió desde la copia anterior no ocupa más espacio, donde el disco lo permite; aun así cada copia se puede borrar por separado. También están los proyectos que se quitaron, y un servidor arrancado con la copia los puede recuperar. Si el disco no entrega algún archivo de uno de esos, la copia lo toma de la copia anterior, si esa lo tenía, y {{ui:Estado}} lo dice: haga revisar el disco. Solo falta el archivo `server.json`, con la dirección, el certificado y a quién deja entrar el servidor.

## Volver a una copia, o mudarse a otra computadora

1. Pare el servidor.
2. Instale DetailCraft en la computadora nueva, como arriba.
3. Copie ahí la carpeta del servidor. Es `detailcraft-server` en su carpeta de usuario, y `detailcraft-server state` dice dónde está. Para volver a una copia, tome la carpeta de esa copia, como `copy-20270115-120000`, y deje la copia original donde está.
4. Arranque con esa carpeta: `detailcraft-server start --data D:\detailcraft-server`. Todos los demás comandos necesitan el mismo `--data`, salvo que la carpeta esté en el lugar de siempre.
5. En una computadora nueva cambia la dirección: escriba ahí también `detailcraft-server open`, y `from`, `inside` o `behind` si los usaba: se guardan en `server.json`, que no va en las copias.

Nunca ponga en marcha dos servidores sobre la misma carpeta. El programa se niega.

## Cuando algo falla

| Lo que ve | Qué hacer |
|---|---|
| La página no abre | ¿Está encendida la computadora del servidor, y dice `detailcraft-server state` que está en marcha? Después mire el cortafuegos, y si se escribió `detailcraft-server open` |
| Una página dice que el servidor solo responde a redes privadas, o que usted lo abrió por una dirección de internet | Usted está fuera de la red del taller: conéctese a su VPN y use la dirección que el servidor tiene en el taller. En el taller, vea arriba «Si no deja entrar a alguien del taller» |
| Dice que otro programa usa el puerto | `detailcraft-server port 8211`, y arranque de nuevo |
| Se fue la luz | Arránquelo de nuevo. Todo cambio escrito está ahí. Si el último quedó cortado a la mitad, se aparta y {{ui:Estado}} lo dice |
| El disco está lleno | Los cambios se rechazan con ese motivo y en la pantalla todo vuelve a como estaba. {{ui:Guardar mi versión como archivo}}, en el botón junto al nombre del proyecto, le da lo que usted tenía. Se puede seguir entrando y mirando. Haga espacio; lo primero que hay que mirar es la carpeta del servidor, los proyectos de su carpeta `removed` y las copias |
| Dice que el programa del servidor cambió | Abra la página de nuevo. Una ventana vieja y una nueva no pueden trabajar en un mismo proyecto. Lo que todavía no había entrado está guardado en el navegador y entra entonces |
| Nadie sabe la contraseña del administrador | En la computadora del servidor: `detailcraft-server password` y el nombre |
| Un proyecto dice que está dañado | Los demás siguen. Pare el servidor y vuelva a la copia más nueva |
| {{ui:Estado}} dice que hay líneas que no se han podido escribir todavía | Algo se hizo, pero no se pudo escribir en la lista de lo que se hizo: el disco está lleno, o el programa no puede escribir en esa carpeta. Arréglelo; después el servidor las escribe solo, con la hora que tenían. Un reinicio no las pierde, salvo que tampoco se pudiera escribir en la carpeta del propio servidor |
| Otra cosa | El motivo está en el archivo `server.log` de la carpeta del servidor. Tiene nombres y direcciones, no contraseñas |
