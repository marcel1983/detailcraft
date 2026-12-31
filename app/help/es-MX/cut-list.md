---
title: Lista de corte
summary: Acomode las vigas, columnas, contravientos y zancas en longitudes comerciales de barra con el espesor del corte de sierra, con empalmes de taller si los quiere, y vea cuántas barras comprar y el desperdicio.
keywords: lista de corte, anidado, longitud comercial, barra, espesor de corte, sierra, sobrante, recorte, desperdicio, combinar, compra, varios, empalme, empalme de taller
from: 8826259c
---

La pestaña {{ui:Lista de corte}}, debajo de la vista, calcula cómo cortar las piezas lineales del modelo a partir de barras comerciales: cuántas barras de cada longitud comprar para cada perfil y material, qué va en cada barra y el desperdicio.

Para las varillas de refuerzo, vea [Cortar las varillas de los largos que se venden](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold).

## Definir las existencias

En la parte superior de la pestaña:

- **Longitudes comerciales (mm):** las longitudes que puede comprar, separadas por espacios, por ejemplo `6000 12000`, o barras de 20 ft y 40 ft como `6096 12192`. Hasta ocho.
- {{ui:Otras longitudes para algunos perfiles}}: cuando su proveedor vende algunos perfiles en otras longitudes. Escriba los perfiles, dos puntos y sus longitudes, con punto y coma entre reglas: `W*: 12000; HSS* L*: 6000 9000`. Un nombre que termina en `*` toma todos los que empiezan así; cuando dos reglas encajan con un perfil, cuenta el nombre más largo. Los demás perfiles conservan las longitudes de arriba.
- **Espesor del corte de sierra (mm):** lo que ocupa cada corte (3 al inicio).
- **Recorte de extremo (mm):** se corta el extremo de cada barra antes de la primera pieza (0 al inicio).
- **Conservar sobrantes desde (mm):** un sobrante de al menos esta longitud regresa a existencias; si es más corto, es desperdicio (500 al inicio).

Estos valores se guardan en este navegador, como las demás [configuraciones](topic:settings).

## Cómo acomoda

- Cada viga, columna, contraviento, zanca de escalera y ángulo de alma, por marca de pieza y cantidad. Las placas no se cortan de barras: se listan en {{ui:Placas por cortar}} con su área y peso reales (vea [Placas de cualquier forma](topic:shaped-plates)). {{ui:Hojas de placa}}, debajo de esa lista, acomoda en hojas sus bloques en bruto; el [anidado de placas](topic:plate-nesting) acomoda su forma verdadera en sus propias láminas.
- Las rejillas (cubiertas de plataformas, peldaños y descansos) se compran a la medida, no se cortan de placa: no aparecen en {{ui:Placas por cortar}} ni en {{ui:Hojas de placa}}. Sus marcas, medidas y pesos están en la {{ui:Lista de materiales}}.
- Cada perfil y material por separado.
- Primero las piezas más largas, cada una en la primera barra donde quepa; una barra nueva empieza con la longitud comercial más larga. Después, cada barra se compra con la longitud comercial más corta que aún alcance para sus cortes.
- Cada corte ocupa el espesor de sierra (ninguno después de un corte que termina exactamente en el extremo de la barra); cada barra pierde el recorte de extremo.
- Una pieza más larga que todas las longitudes comerciales aparece en **Más larga que cualquier existencia**, sin acomodar: haga un empalme (vea [Empalmes](topic:splices)), agregue una longitud comercial mayor, o deje que la lista de corte empalme piezas.

## Empalmar piezas para comprar menos barras

Marque {{ui:Empalmar piezas para comprar menos barras}} cuando su taller une piezas antes de fabricarlas. Empieza desactivada.

- Una pieza más larga que todas las longitudes comerciales se corta en dos, o en tres cuando dos no bastan.
- Una pieza más corta solo se empalma cuando eso ahorra una barra, con como máximo dos empalmes por cada barra ahorrada. Una pieza de hasta 6 m recibe un empalme; una más larga puede recibir dos.
- Ninguna pieza de una parte empalmada es más corta que {{ui:Tramo mínimo de un empalme (mm)}} (1000 para empezar).
- Un empalme queda al menos a 150 mm de los agujeros, despatines y partes soldadas de cada pieza con esa marca.
- {{ui:No empalmar nunca (marcas o perfiles)}} mantiene las piezas enteras: marcas o nombres de perfil separados por espacios. Un nombre que termina en `*` toma todos los que empiezan así: `L*`, `HSS6x6x1/4`, `br3`. Úselo para contravientos con una zona protegida, varillas o miembros a la vista.
- {{ui:Abertura de raíz de un empalme (mm)}} (0 para empezar) se descuenta de los tramos en cada soldadura, la mitad a cada lado, para que la pieza unida salga con su longitud.

En una barra, `b12 (1/2) 4200` es la primera de las dos piezas de b12. La lista de empalmes de taller, bajo las barras, da cada pieza empalmada y el lugar de sus empalmes, desde el inicio de la pieza.

Con los empalmes activos, {{ui:Archivos NC}} también escribe un archivo por cada tramo a cortar, numerado desde TR-01: los tramos de igual perfil, material y longitud comparten número. Esos archivos solo cortan, a escuadra y sin agujeros. Perfore, despatine y corte los extremos cuando la pieza ya esté unida y recta, con el archivo de su propia marca; una tabla en el mismo ZIP dice en qué piezas va cada tramo.

La lista dice dónde va un empalme, no cómo se hace. Diseñe la soldadura y haga que el ingeniero responsable acepte los empalmes y sus lugares. El modelo, sus pesos y sus planos no cambian. El resultado es bueno, no está demostrado que sea el mejor.

## Leer los resultados

- **Resumen:** por perfil y material, las piezas, las barras a comprar (por ejemplo "2 × 12000, 1 × 6000"), los metros comprados y usados, y el desperdicio.
- **Barras y sus cortes:** cada barra, su longitud comercial, sus cortes como marca de pieza y longitud, y el sobrante, conservado o desperdicio.

{{ui:Descargar CSV}} guarda las tablas como `<name> cut list.csv`. {{ui:Excel, todas las listas}} las guarda con todas las demás listas en un libro.

En una barra no se mezclan perfiles ni materiales, ni en una hoja de placa espesores ni materiales. En {{ui:Hojas de placa}}, una placa con forma ocupa todo su bloque en bruto, el rectángulo en el que cabe; para acomodar las placas por su forma verdadera, vea [Acomodar placas en láminas para corte](topic:plate-nesting).
