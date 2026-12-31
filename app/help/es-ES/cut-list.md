---
title: Lista de corte
summary: Agrupe las vigas, pilares, riostras y zancas en longitudes comerciales con ancho de corte, con empalmes de taller si los quiere, y vea cuántas barras comprar y el desperdicio.
keywords: lista de corte, optimización de corte, anidado, longitud comercial, barra, ancho de corte, sierra, recorte, retal, desperdicio, combinar, compra, varias, empalme, empalme de taller
from: 8826259c
---

La pestaña {{ui:Lista de corte}}, bajo la vista, calcula cómo cortar las piezas lineales del modelo a partir de barras comerciales: cuántas barras de cada longitud comprar para cada perfil y material, qué va en cada barra y el desperdicio.

Para las barras de armado, véase [Cortar las barras de las longitudes que se venden](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold).

## Definir las barras comerciales

En la parte superior de la pestaña:

- **Longitudes comerciales (mm):** las longitudes que puede comprar, separadas por espacios, por ejemplo `6000 12000`, o barras de 20 ft y 40 ft como `6096 12192`. Hasta ocho.
- {{ui:Otras longitudes para algunos perfiles}}: cuando su proveedor vende algunos perfiles en otras longitudes. Escriba los perfiles, dos puntos y sus longitudes, con punto y coma entre reglas: `W*: 12000; HSS* L*: 6000 9000`. Un nombre que termina en `*` toma todos los que empiezan así; cuando dos reglas encajan con un perfil, cuenta el nombre más largo. Los demás perfiles conservan las longitudes de arriba.
- **Ancho de corte (mm):** lo que ocupa cada corte (3 para empezar).
- **Recorte de extremo (mm):** se corta el extremo de cada barra antes de la primera pieza (0 para empezar).
- **Conservar recortes desde (mm):** un recorte de al menos esta longitud vuelve al almacén; si es más corto, es desecho (500 para empezar).

Estos valores se guardan en este navegador, como los demás [ajustes](topic:settings).

## Cómo optimiza

- Cada viga, pilar, riostra, zanca de escalera y ángulo de alma, por marca de pieza y número. Las placas no se cortan de barras: se listan en {{ui:Chapas por cortar}} con su área y peso reales (véase [Chapas de cualquier forma](topic:shaped-plates)). {{ui:Chapas de placas}}, debajo de esa lista, coloca en chapas sus piezas en bruto; el [anidado de chapas](topic:plate-nesting) coloca su forma real en sus propias chapas.
- Las rejillas (tableros de plataformas, peldaños y descansillos) se compran a medida, no se cortan de placa: no aparecen en {{ui:Chapas por cortar}} ni en {{ui:Chapas de placas}}. Sus marcas, medidas y pesos están en la {{ui:Lista de materiales}}.
- Cada perfil y material por separado.
- Las piezas más largas primero, cada una en la primera barra donde quepa; una barra nueva empieza con la longitud comercial más larga. Después, cada barra se compra con la longitud comercial más corta que aún admite sus cortes.
- Cada corte consume el ancho de corte (ninguno después de un corte que termina exactamente en el extremo de la barra); cada barra pierde el recorte de extremo.
- Una pieza más larga que todas las longitudes comerciales aparece en **Más largo que cualquier longitud comercial**, sin optimizar: empálmela (véase [Empalmes](topic:splices)), añada una longitud comercial mayor, o deje que la lista de corte empalme piezas.

## Empalmar piezas para comprar menos barras

Marque {{ui:Empalmar piezas para comprar menos barras}} cuando su taller une piezas antes de fabricarlas. Empieza desactivada.

- Una pieza más larga que todas las longitudes comerciales se corta en dos, o en tres cuando dos no bastan.
- Una pieza más corta solo se empalma cuando eso ahorra una barra, con como máximo dos empalmes por cada barra ahorrada. Una pieza de hasta 6 m recibe un empalme; una más larga puede recibir dos.
- Ninguna pieza de una parte empalmada es más corta que {{ui:Tramo mínimo de un empalme (mm)}} (1000 para empezar).
- Un empalme queda al menos a 150 mm de los agujeros, cortes y partes soldadas de cada pieza con esa marca.
- {{ui:No empalmar nunca (marcas o perfiles)}} mantiene las piezas enteras: marcas o nombres de perfil separados por espacios. Un nombre que termina en `*` toma todos los que empiezan así: `L*`, `HSS6x6x1/4`, `br3`. Úselo para diagonales con una zona protegida, barras o elementos a la vista.
- {{ui:Abertura de raíz de un empalme (mm)}} (0 para empezar) se descuenta de los tramos en cada soldadura, la mitad a cada lado, para que la pieza unida salga con su longitud.

En una barra, `b12 (1/2) 4200` es la primera de las dos piezas de b12. La lista de empalmes de taller, bajo las barras, da cada pieza empalmada y el lugar de sus empalmes, desde el inicio de la pieza.

Con los empalmes activos, {{ui:Archivos NC}} también escribe un archivo por cada tramo que cortar, numerado desde TR-01: los tramos de igual perfil, material y longitud comparten número. Esos archivos solo cortan, a escuadra y sin agujeros. Taladre, recorte las alas y corte los extremos cuando la pieza ya esté unida y recta, con el archivo de su propia marca; una tabla en el mismo ZIP dice en qué piezas va cada tramo.

La lista dice dónde va un empalme, no cómo se hace. Calcule la soldadura y haga que el ingeniero responsable acepte los empalmes y sus lugares. El modelo, sus pesos y sus planos no cambian. El resultado es bueno, no está demostrado que sea el mejor.

## Leer la lista

- **Resumen:** por perfil y material, las piezas, las barras que comprar (por ejemplo "2 × 12000, 1 × 6000"), los metros comprados y usados, y el desperdicio.
- **Barras y sus cortes:** cada barra, su longitud comercial, sus cortes como marca de pieza y longitud, y el recorte, conservado o desecho.

{{ui:Descargar CSV}} guarda las tablas como `<nombre> lista de corte.csv`. {{ui:Excel, todas las listas}} las guarda con todas las demás listas en un libro.

En una misma barra no se mezclan perfiles ni materiales, ni en una misma chapa espesores ni materiales. En {{ui:Chapas de placas}}, una placa con forma ocupa toda su pieza en bruto, el rectángulo en el que cabe; para colocar las placas por su forma real, consulte [Colocar piezas en chapas para corte](topic:plate-nesting).
