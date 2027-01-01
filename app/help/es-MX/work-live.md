---
title: Detallar una estructura en conjunto con TeamWork
summary: Qué cambia en DetailCraft mientras está en una sesión de TeamWork desde CadCraft Studio: los miembros, las conexiones y las cimentaciones de todos en un mismo modelo, su propio deshacer, y unirse desde un navegador en la misma red.
keywords: en vivo, live teamwork, studio en vivo, juntos, colaborar, sesión, compartir en vivo, unirse, miembros, conexiones, cursor, puntero, verse unos a otros, nombres, color, selección, deshacer, anfitrión
from: 727c5e0c
---

## Qué aprenderá

Qué le sucede a un modelo cuando varias personas lo detallan al mismo tiempo. CadCraft Studio inicia y une la sesión de TeamWork (Compartir, Unirse); esta página trata sobre el modelo en sí. En una sesión así, el modelo está en la computadora de una persona, y termina cuando la cierra. Para tener un modelo donde todos lo puedan abrir cualquier día, cada uno con sus permisos, vea [El servidor del taller](topic:shop-server).

## Todos trabajan a la vez

Agregue y edite miembros, conexiones, cimentaciones, escaleras y pernos como de costumbre. Sus propias ediciones se muestran de inmediato; las de los demás aparecen un momento después de que las hacen.

- **Dos personas cambian un mismo miembro:** configuraciones distintas (una el perfil, la otra el punto final) se conservan ambas; si es la misma configuración, queda el cambio más reciente.
- **Una conexión en un miembro que alguien acaba de borrar** se retira, y la barra de estado indica por qué.
- **Los elementos de concreto, las varillas sueltas, las líneas de eje y los niveles** se envían uno por uno, como los miembros: dos personas los pueden agregar o cambiar al mismo tiempo y todo se queda. La lista de fases va entera, con quien la cambió por última vez.
- Todos en una sesión necesitan la misma versión de DetailCraft. A una ventana con otra no se le deja entrar, y lo dice; abra su página de nuevo.
- La geometría construida, las marcas de pieza y el programa se calculan en cada ventana a partir del mismo modelo, así que coinciden.

## Vea a los demás

Cada persona de la sesión tiene un color propio. Usted ve el puntero de cada persona como una flecha de su color con su nombre al lado, sobre el miembro o la placa que está señalando, y un recuadro punteado de su color alrededor de los miembros, conexiones, cimentaciones y escaleras que haya seleccionado.

En una vista 3D, cada una de las demás personas aparece también como una pequeña cámara de su color con su nombre, en el lugar desde el que mira, con su lente y una línea corta que apunta a lo que ve. Haga clic en una cámara para seguir a esa persona: su vista va a la de ella y se mueve con ella hasta que usted la mueva. Una cámara solo se muestra mientras el lugar desde el que mira esa persona queda dentro de su imagen, así que aleje la vista para encontrar a quienes están más lejos. {{ui:Mostrar cámaras}}, en la lista de personas ({{ui:Personas (n)}}, arriba a la izquierda de la vista), apaga y enciende las cámaras en este navegador; los punteros y las selecciones se quedan.

Los punteros, las cámaras, los nombres y las selecciones existen solo durante la sesión: nunca se guardan en el archivo ni entran en el deshacer de nadie. Se desplazan suavemente hasta donde está cada persona, así que siguen fluidos incluso con una conexión lenta.

## Deshacer deshace su propio trabajo

{{key:Mod+Z}} deshace su última edición y deja en paz las de los demás. Cuando alguien cambió lo mismo después, no se deshace nada y la barra de estado indica quién lo hizo.

Guardar el archivo no cuenta como un cambio de ese tipo. Aunque varios hayan guardado, cada quien puede deshacer su propio acero, y **Último guardado**, **Último guardado por** y **Guardados** en **Propiedades del dibujo** se quedan como están.

## Unirse desde un navegador

Un compañero de equipo sin Studio puede escanear la imagen bajo el código del anfitrión con un teléfono, una tableta o una computadora en la misma red. DetailCraft se abre en el navegador y se llena con el modelo del anfitrión cuando el anfitrión le permite entrar. Un enlace de invitación permite que alguien se una desde otra red: el anfitrión necesita un asiento del Plan Team Cloud para la aplicación, los demás se unen gratis, y el enlace solo funciona mientras la sesión del anfitrión esté abierta.

## En un aula

El anfitrión de una sesión puede iniciar un aula antes de que alguien se una. Entonces cada quien conserva su propio archivo: lo que dibuja un alumno va cifrado solo al profesor, y nada sale antes de que el alumno se una al aula.

- **{{ui:Mirar}}** le muestra al profesor una copia que sigue el trabajo del alumno. **{{ui:Ayudar}}** permite que los dos editen el archivo del alumno. Si editan al mismo tiempo, se quedan los dos cambios; si es la misma configuración, queda el más reciente.
- **Deshacer** funciona en su propio archivo como cuando trabaja solo. Mientras el profesor ayuda, cada uno deshace solo lo que hizo desde que empezó la ayuda. Después el alumno también puede deshacer pasos anteriores, pero ninguno de antes de un cambio del profesor.
- **Un alumno que solo puede ver** en la sesión trabaja en su propio archivo, pero el profesor no lo recibe hasta que el anfitrión le permita editar.
- Los demás de la sesión pueden ver que alguien editó y cuándo, pero no qué. También ven los punteros, las cámaras y los recuadros de lo que está seleccionado.

Un proyecto en [el servidor del taller](topic:shop-server) no tiene aula.

## Cuando termina la sesión

Solo el anfitrión guarda el modelo. Los demás conservan una copia sin guardar: guárdela si quiere conservarla.

Abrir o empezar otro modelo termina antes su parte en la sesión: DetailCraft pregunta y, si acepta, el anfitrión la termina para todos y cualquier otra persona sale de ella. Mientras mira el archivo de un estudiante en una clase, vuelva a la clase antes de abrir otro modelo.
