---
title: Definir sus propias reglas de marcas
summary: Dé a su proyecto sus propios prefijos, primeros números y series, decida qué hace iguales a dos piezas y vea las marcas viejas y nuevas antes de aplicar.
keywords: reglas de marcas, numeración, prefijo, número inicial, series, cifras, renumerar, posición del conjunto, galvanizado, acabado, misma marca, pieza principal
from: 830fd53d
---

DetailCraft numera el modelo con sus [reglas habituales](topic:mark-rules). Cuando una oficina o un cliente pide otra cosa, defínala una vez para el proyecto: abra {{ui:Numeración…}} en la parte superior de la pestaña {{ui:Lista de materiales}}, o en {{ui:Salida}} › Más.

El lado derecho de la ventana muestra siempre qué marcas cambiarían, la vieja y la nueva. Nada cambia hasta que elige {{ui:Aplicar}}, y un solo deshacer recupera las marcas viejas.

## Elija una forma de numerar

La ventana tiene tres pasos.

1. Elija cómo numerar. Cada opción muestra cómo se llamaría una pieza de su propio modelo.
   - {{ui:Marcas habituales}}: conjunto B1 con su viga b1 y su chapa p1. Un proyecto tiene estas hasta que usted las cambie.
   - {{ui:Sencillo}}: la viga y su conjunto son B-01, y las chapas son P-01, P-02.
   - {{ui:Por fase}}: igual, pero cada fase lleva su propia cuenta, como 2-B-01.
   - {{ui:Por lugar}}: los números suben nivel por nivel y siguen los ejes, y los planos dicen dónde va cada pieza.
   - {{ui:Cada pieza en obra}}: cinco vigas iguales son de B-05/1 a B-05/5 en obra. El taller sigue haciendo cinco B-05.
   - {{ui:A mi medida}}: parte de la que había elegido y abre todas las opciones de abajo.
2. Revise lo que cambia. {{ui:Ver}} en una fila hace sitio e ilumina sus piezas en la vista; {{ui:Volver a Numeración}} regresa.
3. Fije las marcas. Marque {{ui:Fijar todas las marcas al aplicar}} cuando ya nadie deba ver otro número. Las piezas nuevas toman números nuevos.

## Hasta qué punto es firme una marca

{{ui:Propiedades}} lo dice junto a cada marca, y la [casilla de selección](topic:select-and-change) encuentra piezas por eso: escriba `provisional`, `fija` o `emitida`.

| Dice | Significa |
|---|---|
| {{ui:Provisional}} | Todavía puede cambiar cuando cambie el modelo |
| {{ui:Fija}} | Se queda |
| {{ui:Emitida}} | Ya se emitió un plano con esta marca |
| {{ui:En taller}} | Se envió a producción |

La ventana {{ui:Planos}} dice cuántas marcas todavía pueden cambiar, con {{ui:Fijarlas ahora}}.

## Por qué dos piezas llevan marcas distintas

Seleccione las dos piezas. {{ui:Propiedades}} responde en {{ui:¿Por qué no llevan la misma marca?}}: otra longitud, otros agujeros, una chapa soldada a una de ellas, etcétera, con los datos de cada una.

## Números

- **{{ui:Entre prefijo y número}}** y **{{ui:Cifras}}**: B1, B-1, B-001. Las zapatas no llevan ninguna de las dos.
- **{{ui:Orden de los números}}**: por perfil y longitud, como siempre, o según dónde están las piezas: a lo largo de los ejes o nivel por nivel.
- **{{ui:La pieza principal lleva la marca de su conjunto}}**: el pilar C-01 se arma con C-01 y sus placas. Las placas tienen sus propias marcas.
- **{{ui:Numerar cada conjunto en su lugar}}**: cinco vigas iguales B5 son de B5/1 a B5/5 en las plantas y elevaciones, en la lista de montaje, en {{ui:Propiedades}} y en el IFC. El taller sigue haciendo cinco B5.
- **{{ui:Decir en los planos dónde va cada pieza}}**: una tabla de ejes y niveles en cada plano de conjunto, y una línea en cada plano de pieza.

Con cualquiera de las dos últimas, el libro de {{ui:Excel, todas las listas}} tiene una hoja con cada pieza en obra: su marca, lugar, niveles, fase, acabado y peso.

## Qué hace distintas a dos piezas

Dos piezas con la misma forma y los mismos agujeros comparten una marca. Otro grado de acero, otro acabado u otra contraflecha dan otra marca, salvo que lo desmarque aquí. Cuando piezas distintas comparten una marca, sus planos dicen cuántas hay de cada una, la lista de materiales nombra todos los grados y la lista de corte sigue comprando cada grado por separado.

{{ui:Agujeros a esta distancia o menos cuentan como iguales}} permite que los agujeros estén a 2, 3 o 5 mm. El plano y el archivo NC son los de la primera pieza, así que permita solo lo que sus agujeros aguantan. Las barras curvadas y los tubos cortados para asentar en otro tubo se comparan siempre al milímetro.

Escriba el {{ui:Acabado}} de un elemento, por ejemplo galvanizado, en {{ui:Propiedades}}, para uno solo o para todos los seleccionados. Aparece en los planos, en el libro y en el IFC.

## Series

En {{ui:Series por tipo de pieza}}, cada tipo tiene un prefijo y un primer número, para piezas y para conjuntos. Los tipos con el mismo prefijo y el mismo primer número comparten sus números. Deje vacío el prefijo para marcas como 1001.

Las {{ui:Series especiales}} son para piezas que necesitan numeración propia: por tipo, fase, perfil, material o {{ui:Nombre}}. Por ejemplo, perfil `HSS*` con prefijo T y primer número 100, o nombre `Cubierta*` con prefijo R. Se usa la primera fila que cumple la pieza; las flechas suben o bajan una fila. Un conjunto se juzga por su pieza principal.

Cuando una serie alcanza a la siguiente, ningún número se repite, pero la ventana le avisa que deje más espacio.

## Marcas que se quedan

Las marcas que [fijó](topic:marks-and-bom#keep-the-marks-of-what-you-issued), y las de los planos que emitió, se quedan como están digan lo que digan las reglas. Para cambiarlas también, marque **Cambiar también las (n) marcas fijas**. La ventana nombra los planos emitidos que quedarían con otra marca y pregunta una vez más. Si una marca fija está en piezas que difieren en algo que cuenta, como la calidad del acero, la ventana la nombra: las listas y los archivos dan entonces todas las calidades que tiene.

{{ui:Renumerar todo}}, en la pestaña {{ui:Lista de materiales}}, suelta las marcas fijas y numera con las reglas que definió.

## Usar las reglas otra vez

{{ui:Guardar estos ajustes como plantilla}}, en [Configuración de DetailCraft](topic:settings#project-template), guarda las reglas de marcas con lo demás. Aplicar una plantilla no cambia ninguna marca fija. Los modelos que empiece después en el mismo navegador reciben las mismas reglas.

Un modelo con reglas de marcas o acabados se guarda en una versión de archivo más nueva, que un DetailCraft anterior no abre, para no numerarlo a su manera. {{ui:Guardar para 0.10}} hace una copia sin ellos y dice antes cuántas piezas llevan otra marca en ella.

:::note
Un programa de hojas de cálculo que abre un CSV puede tomar marcas como 001 o 1-2 por números o fechas. El libro de Excel las conserva como texto.
:::

Windows toma por uno solo dos nombres de archivo que solo se distinguen por las mayúsculas. Cuando dos archivos de una exportación chocarían así, el segundo recibe un número, por ejemplo B1 (2).nc1, y un mensaje lo dice. La marca dentro del archivo no cambia.
