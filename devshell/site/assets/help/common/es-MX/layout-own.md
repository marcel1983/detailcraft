---
title: Organizar su propio diseño y guardar sus configuraciones
summary: Elija qué panel muestra el navegador de proyecto, Propiedades o el contenido propio del panel, dónde va la caja de herramientas y qué contienen las barras; guárdelo como su propio diseño y conserve configuraciones completas con un nombre para cambiar entre ellas.
keywords: diseño, espacio de trabajo, organizar, personalizar, mi diseño, diseño propio, paneles, editores, navegador de proyecto, propiedades, caja de herramientas, barra rápida, cuadro de información, entorno de trabajo, configuración, perfil, guardar configuración, cambiar configuración, exportar configuración, importar configuración, ccenv
from: 53e820be
---

Además de los tres diseños integrados, puede organizar uno propio y guardar toda su configuración con un nombre para volver a ella en un solo paso.

## Organizar su propio diseño

1. Abra {{ui:Configuración}} (el engrane, o {{key:Mod+,}}), elija {{ui:Global}} y luego {{ui:Diseño}}.
2. Elija {{ui:Organizar su propio diseño…}}. El cuadro parte del diseño que usa ahora.
3. Asígnele un nombre y luego elija:
   - **Sobre el dibujo:** la barra de herramientas de la aplicación, una cinta o ninguna; una barra de título; un cuadro de información y qué controles contiene.
   - **Junto al dibujo:** la caja de herramientas a la izquierda, a la derecha o ninguna, con o sin {{ui:Mis herramientas}}; qué panel contiene las paletas, cuál va arriba (el navegador de proyecto o Propiedades, por ejemplo) y cuáles son pestañas debajo de él.
   - **El área de dibujo:** pestañas de vista, una barra rápida y una barra de vista con los controles que marque, la paleta de edición, una barra de estado.
   - **Apariencia:** tamaño, contornos de botones y estilo de pestañas.
4. Elija {{ui:Usar este diseño}}. La aplicación cambia de inmediato, y todas las aplicaciones que tienen diseños también lo usan.

Solo se ofrece lo que tiene esta aplicación. Su diseño aparece en {{ui:De complementos y archivos}}; {{ui:Exportar este diseño}} lo guarda como un archivo que puede dar a un colega, y el botón de {{ui:Quitar}} lo elimina. Los paneles que ocupa siguen acoplándose, flotando y moviéndose a sus propias ventanas, como en [Organizar los paneles](common:arrange-panels).

## La línea de comandos solo debajo del dibujo

Una línea de comandos acoplada normalmente ocupa todo el ancho de la ventana. Un archivo de diseño (`.ccworkspace.json`) puede definir hasta dónde llega con `span` en el bloque de la línea de comandos:

```json
{ "block": "commandline", "place": "bottom", "span": "drawing" }
```

- `"drawing"` pone la línea acoplada (entrada e historial) en una franja solo debajo del dibujo. Los paneles laterales, como Capas y Propiedades, bajan a su lado hasta la barra de estado.
- `"window"` es el valor por defecto: la línea ocupa todo el ancho de la ventana.

El valor pertenece al diseño, así que se mantiene al reiniciar la aplicación, abrir otro archivo o actualizar, y sigue a los paneles que cambia de tamaño, oculta o agrupa. Una línea de comandos flotante u oculta no se ve afectada. En CadCraft, un ancho de línea de comandos que elija en Configuración gana sobre el ancho que da el diseño. Los otros valores de línea de comandos del archivo de diseño (`history`, `log`, `width`, `mode`) están en la guía del archivo de diseño.

## Guardar su configuración como entorno de trabajo

Un entorno de trabajo es toda su configuración para cada aplicación en este navegador: el diseño, el estilo del menú y sus teclas, el estilo de la barra de herramientas, los paneles y sus tamaños, y {{ui:Mis herramientas}}. El tema y el idioma no forman parte de él.

- **Guardar:** escriba un nombre en {{ui:Entornos de trabajo}} y elija {{ui:Guardar mi configuración}}. Si guarda con un nombre que ya existe, esa configuración se reemplaza.
- **Cambiar:** elija una configuración de la lista y elija {{ui:Cambiar a esta}}. La aplicación se recarga con esa configuración; si tiene trabajo sin guardar, la aplicación pregunta antes, como en cualquier recarga. En el laboratorio, una configuración que solo difiere de la suya en sus diseños cambia al instante, sin recargar, y una configuración conserva también el estilo propio de cada aplicación.
- **Compartir:** {{ui:Exportar}} guarda la configuración elegida como un archivo `.ccenv.json`; {{ui:Importar una configuración…}} agrega una desde un archivo. Un archivo solo establece estas opciones, nada más.
- **Quitar:** elija una configuración y elija {{ui:Quitar}}.

Puede guardar hasta doce configuraciones.

Para cambiar un diseño sin abrir el cuadro (arrastrar un bloque, hacer clic derecho en una herramienta), vea [Cambiar un diseño en la pantalla](common:layout-edit). Para probar primero las disposiciones integradas, vea [el diseño de caja de herramientas y cuadro de información](common:layout-toolbox), [el diseño de cinta y navegador de proyecto](common:layout-ribbon) y [el diseño Drafting](common:layout-drafting).
