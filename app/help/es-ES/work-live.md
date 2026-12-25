---
title: Detallar una estructura en equipo con TeamWork
summary: Qué cambia en DetailCraft mientras está en una sesión TeamWork desde CadCraft Studio: los elementos, uniones y zapatas de todos en un único modelo, su propio deshacer y la unión desde un navegador de la misma red.
keywords: live, live teamwork, studio live, juntos, colaborar, sesión, compartir en vivo, unirse, elementos, uniones, cursor, puntero, verse unos a otros, nombres, color, selección, deshacer, anfitrión
from: 6ff7d1a1
---

## Qué aprenderá

Qué le ocurre a un modelo mientras varias personas lo detallan al mismo tiempo. CadCraft Studio inicia y se une a la sesión TeamWork (Compartir, Unirse); esta página trata sobre el modelo en sí. En una sesión así, el modelo está en el ordenador de una persona, y termina cuando la cierra. Para tener un modelo donde todos lo puedan abrir cualquier día, cada uno con sus permisos, consulte [El servidor del taller](topic:shop-server).

## Todos trabajan a la vez

Añada y edite elementos, uniones, zapatas, escaleras y tornillos como de costumbre. Sus propias ediciones se ven al instante; las de los demás aparecen un momento después de hacerlas.

- **Dos personas cambian un mismo elemento:** los ajustes distintos (uno el perfil, otro el punto final) se conservan ambos; el mismo ajuste se queda con el cambio posterior.
- **Una unión sobre un elemento que alguien acaba de borrar** se retira, y la barra de estado indica el motivo.
- **Los elementos de hormigón, las barras sueltas, las líneas de eje y los niveles** se envían uno por uno, como los elementos de acero: dos personas los pueden añadir o cambiar a la vez y todo se queda. La lista de fases va entera, con quien la haya cambiado por último.
- Todos en una sesión necesitan la misma versión de DetailCraft. A una ventana con otra no se le deja entrar, y lo dice; abra su página de nuevo.
- La geometría construida, las marcas de pieza y el listado se calculan en cada ventana a partir del mismo modelo, así que coinciden.

## Verse unos a otros

Cada participante de la sesión tiene su propio color. Ve el puntero de cada persona como una flecha de su color con su nombre al lado, sobre el elemento o la placa que señala, y un recuadro discontinuo de su color alrededor de los elementos, uniones, zapatas y escaleras que ha seleccionado.

En una vista 3D, cada una de las demás personas aparece también como una pequeña cámara de su color con su nombre, en el lugar desde el que mira, con su objetivo y una línea corta que apunta a lo que ve. Haga clic en una cámara para seguir a esa persona: su vista va a la de ella y se mueve con ella hasta que usted la mueva. Una cámara solo se muestra mientras el lugar desde el que mira esa persona queda dentro de su imagen, así que aleje la vista para encontrar a quienes están más lejos. {{ui:Mostrar cámaras}}, en la lista de personas ({{ui:Personas (n)}}, arriba a la izquierda de la vista), apaga y enciende las cámaras en este navegador; los punteros y las selecciones se quedan.

Los punteros, las cámaras, los nombres y las selecciones son solo para la sesión: nunca se guardan en el archivo ni entran en el deshacer de nadie. Se deslizan hasta donde está cada persona, así que se mantienen fluidos también con una conexión lenta.

## Deshacer deshace su propio trabajo

{{key:Mod+Z}} deshace su última edición y no toca las de los demás. Si alguien cambió después la misma cosa, no se deshace nada y la barra de estado indica quién fue.

## Unirse desde un navegador

Un compañero de equipo sin Studio puede escanear la imagen que aparece bajo el código del anfitrión con un teléfono, una tableta o un ordenador de la misma red. DetailCraft se abre en el navegador y se llena con el modelo del anfitrión en cuanto el anfitrión le deja entrar. Un enlace de invitación permite entrar desde otra red: el anfitrión necesita una licencia de Team Cloud Plan para la app, los demás entran gratis, y el enlace solo funciona mientras la sesión del anfitrión esté abierta.

## Cuando termina la sesión

Solo el anfitrión guarda el modelo. Los demás conservan una copia sin guardar: guárdela si quiere conservarla.

Abrir o empezar otro modelo termina antes su parte en la sesión: DetailCraft pregunta y, si acepta, el anfitrión la termina para todos y cualquier otra persona sale de ella. Mientras mira el archivo de un estudiante en un aula, vuelva al aula antes de abrir otro modelo.
