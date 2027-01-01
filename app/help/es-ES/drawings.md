---
title: Planos de disposición general y de conjunto
summary: Genere plantas, alzados y un plano de conjunto por cada marca de conjunto a partir del modelo, en hojas A4 a A0, ANSI B a E o de tamaño personalizado, emítalos con letras de revisión y descárguelos en PDF, DWG o DXF.
keywords: presentaciones, espacio modelo, espacio papel, ventanas gráficas, xref, fondo para otras oficinas, capas, nombres de capas, ncs, ctb, stb, estilos de impresión, líneas ocultas, eliminación de líneas ocultas, discontinua, nube de revisión, nubes, triángulo de revisión, planta de pernos de anclaje, pernos de anclaje, tabla de pernos, tabla de placas base, replanteo, emisión, revisión, rev, tabla de revisiones, reemisión, registro de emisiones, como se emitió, revisión anterior, reimprimir, copia de una hoja, transmisión, dwg, dxf, archivo cad, exportar planos, planos, disposición general, planta, alzado, plano de conjunto, tamaño de hoja, formato de papel, a4, a3, a2, a1, ansi b, ansi c, ansi d, tabloide, 11 x 17, 22 x 34, pdf, imprimir, escala, cajetín, referencia del modelo, sección, corte, detalle ampliado, vista propia, marca de corte, nota, notas, flecha, anotación, símbolo de soldadura, nube, rectángulo, sin sujetar, notas estándar, hormigón en las plantas, vigas de hormigón en planta, dc-concrete, sin pintura, superficie de contacto, enmascarar, descuento, centro a centro, cajetín lateral, nombre de la oficina, dirección, dibujado por
from: 9cf2bcee
---

Elija {{ui:Planos}} en el grupo {{ui:Salida}}. DetailCraft genera el conjunto completo a partir del modelo tal como está ahora. No se guarda nada salvo las [copias de las hojas emitidas](topic:drawings#see-and-print-a-sheet-as-it-was-issued): cambie el modelo, abra {{ui:Planos}} de nuevo y el conjunto se vuelve a generar.

## Qué contiene el conjunto

- **Plantas**, una por cada nivel que tenga algo, vistas desde arriba. Las marcas aquí y en los alzados quedan libres entre sí y del acero que las rodea; donde no hay sitio junto a un elemento, su marca se sitúa un poco aparte con una línea de referencia hacia él. En una hoja muy llena, elija un tamaño mayor. Una viga con conectores de perno o contraflecha lo dice después de su marca: [24] c = 20 son 24 conectores y 20 mm de contraflecha.
- **Alzados**, uno por cada línea de rejilla recta con los elementos dentro de su profundidad: 1 m a cada lado, salvo que [fije otra profundidad](topic:elevation-depth). La hoja indica la profundidad bajo su título. Un [plano con nombre](topic:work-planes) tiene el suyo cuando se marca su casilla {{ui:Dibujo}}. Con [varias rejillas](topic:grids-and-levels#add-a-turned-skewed-or-radial-grid) cada alzado lleva las líneas y niveles de su propia rejilla, y deja fuera el acero que está más allá de los extremos de su línea y pertenece a otra rejilla.
- **La planta de pernos de anclaje**, cuando el modelo tiene placas base: cada placa base vista desde arriba con su pilar y sus pernos de anclaje, las rejillas con sus cotas, un detalle tipo de cada patrón de pernos (BP1, BP2 …) con la separación de pernos y las distancias al borde, y dos tablas: los pernos de anclaje por marca (R1, R2 …: cantidad, diámetro, longitud, resalte sobre la placa, empotramiento, calidad) y las placas base por rejilla (pilar, patrón, placa, pernos, cota superior de la placa y, donde hay mortero, su espesor y la cota del hormigón). Un pilar fuera de la rejilla se sitúa por sus coordenadas. Cuando hay dos o más rejillas en cada sentido, cada crujía muestra sus dos diagonales y su longitud donde la hoja tenga sitio para ellas, y una nota da la diagonal de esquina a esquina: mida en obra en ambos sentidos; cifras iguales indican que el replanteo está en escuadra.
- **Planos de conjunto**, uno por cada marca de conjunto: vistas de alzado, planta y extremo, cotas encadenadas a agujeros y bordes de placa, la lista de piezas, tornillos y pernos sueltos, y notas de soldadura y agujeros. Cada placa soldada lleva un símbolo de soldadura de filete en la vista de alzado (AWS A2.4): la flecha apunta a la unión, el triángulo bajo la línea de referencia indica el lado de la flecha, otro sobre ella también el otro lado, la cifra a su izquierda es el tamaño de soldadura en mm, y un círculo donde la flecha toca la línea indica soldadura en todo el perímetro. Una soldadura a tope lleva un bisel en lugar del triángulo, con un quiebro en su flecha hacia el borde biselado y CJP, o S(E) en una PJP, como explican [Chapas de testa](topic:end-plates) y [Chapas de ala](topic:flange-plates).
- **Los planos de un tanque** hecho con un formulario: general, cuerpo desarrollado, fondo, anclajes y aberturas. Vea [Los planos del tanque](topic:tanks#the-sheets-of-the-tank).

**Conexiones de obra.** Cuando el modelo tiene conexiones de viga, empalme, inglete o cartela, el conjunto tiene una o varias hojas con un detalle de cada tipo (D1, D2 …): la unión vista de lado y una sección o una vista desde arriba donde una vista no lo dice todo. Junto a su número cada detalle indica cuántas uniones representa y las marcas que unen; bajo él, los tornillos de obra con diámetro, longitud y calidad, la soldadura de obra si la hay, y las chapas. Una bandera en un símbolo de soldadura indica que se hace en obra; las soldaduras de taller están en los planos de conjunto, y también aquí en las chapas de ala. Las uniones parecidas comparten un detalle cuando sus piezas, tornillos y chapas son iguales. Las placas base están en la planta de pernos de anclaje. Cada planta escribe el número del detalle (D1, D2 …) junto a las uniones de su nivel.

Los tornillos colocados uno a uno, o leídos de un archivo IFC, también tienen un detalle ({{ui:Unión atornillada}}) cuando unen dos conjuntos entre sí; los tornillos que quedan dentro de un conjunto se colocan en el taller y no tienen ninguno. Esos tornillos rara vez están en el mismo sitio al milímetro, así que las uniones que difieren hasta 6 mm y 2°, y una unión y su imagen especular, comparten un detalle: lea el plano propio de cada pieza para conocer sus agujeros exactos.

**Conectores de perno.** El plano de conjunto muestra en sus vistas los [conectores que se sueldan en taller](topic:place-members#put-shear-studs-on-a-beam), con una fila de cotas llamada Pernos, su altura y la distancia entre filas, y los pone en la lista con su peso. Los que se sueldan en obra son solo una nota. En pies y pulgadas, los espacios iguales de esta fila son siempre una sola cifra; ± después del espacio indica que está redondeado, y el total es el que manda. Un conjunto con conectores de taller conserva las vistas normales aunque se elijan las apiladas.

**Tornillos sueltos.** Los tornillos que se ponen en obra no dividen una marca de conjunto, así que piezas con una misma marca pueden llevar tornillos distintos: de otra calidad, o más largos en un ala más gruesa. La hoja lo dice y lista los tornillos de cada grupo de piezas, con los ejes y la cota donde están.

**Una etiqueta para un par.** En un plano de conjunto, las chapas que están en el mismo sitio, como un rigidizador a cada lado del alma, comparten una etiqueta y un símbolo de soldadura; las notas cuentan los sitios.

**Líneas ocultas.** Las plantas y alzados omiten las líneas de una pieza cuando otra pieza situada totalmente delante la tapa (una viga vista de frente detrás de un pilar). Los planos de conjunto dibujan una placa en discontinuo donde la tapa la pieza principal: detrás del alma en la vista de alzado (vista desde el lado −u de la pieza), bajo el ala superior en la vista de planta. Las piezas que están a la misma profundidad, o que se solapan en profundidad, se dibujan ambas completas.

Cada hoja tiene un cajetín con el número de plano, la escala, el nombre del modelo, la fecha, el número de hoja con el tamaño de hoja, y la referencia del modelo: un código generado a partir del modelo guardado, de modo que una copia impresa pueda relacionarse con el modelo del que procede. La fecha es la del día en que se generan los planos, según el reloj y la zona horaria de su ordenador; la tabla de revisiones conserva el día de cada emisión. Los planos de taller, los planos de hormigón, los informes en PDF y las cabeceras de los archivos DWG, IFC y KISS usan el mismo reloj.

## Elija el tamaño de hoja

Elija el tamaño en la lista de la parte superior de la ventana {{ui:Planos}}: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:A0}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in), {{ui:ANSI D}} (22 × 34 in) o {{ui:ANSI E}} (34 × 44 in). Desde A3 y ANSI C hacia arriba, cada una está también en la lista en vertical, y un tamaño propio se escribe en los [ajustes de DetailCraft](topic:settings#drawings). El conjunto se vuelve a generar de inmediato en el nuevo tamaño, y el mismo tamaño se usa para los planos de taller. También está en los [ajustes de DetailCraft](topic:settings#drawings), y este navegador lo recuerda.

- Una hoja mayor dibuja a una escala mayor. Las escalas son siempre estándar (1:10, 1:20, 1:25, 1:50, 1:100 y así sucesivamente).
- El texto mantiene el mismo tamaño en todas las hojas, para que se lea bien al imprimir.
- En una hoja pequeña, un conjunto largo y delgado puede tener una escala mayor en su canto que a lo largo de su longitud. El título de la vista indica entonces ambas escalas, y prevalecen las cotas.

### Dar a una hoja su propio papel o escala

Cada hoja, en la ventana {{ui:Planos}} y entre los [planos de taller](topic:shop-drawings), puede ser distinta del resto del juego. Muéstrela y use las listas de la barra que está debajo:

- **Papel**: otro tamaño solo para esta hoja. {{ui:Papel: el del proyecto}} le devuelve el tamaño del juego. Un mismo PDF puede tener páginas de varios tamaños.
- **Escala**: de 1:1 a 1:500, u {{ui:Otra…}} para escribirla, como 1:12 o como 1 1/2" = 1'. Algunas hojas tienen más de una escala; la lista anterior elige cuál: {{ui:Vistas}}, {{ui:Canto}}, {{ui:Ancho}}, {{ui:Secciones}}, {{ui:Vistas de extremo}} o {{ui:Detalles}}.

Una escala a la que el dibujo no cabe no se usa: la barra lo dice, y dice cuál se usa en su lugar. El papel y la escala se guardan con el modelo, y cambiarlos en una hoja emitida obliga a emitirla de nuevo.

Cuando las marcas de una planta o un alzado se imprimen unas sobre otras, la ventana {{ui:Planos}} dice qué hojas están demasiado llenas para su papel. Póngales uno mayor: la hoja nunca cambia sola.

## Cómo se escriben las cotas

Los planos de conjunto y de pieza dan la longitud en filas bajo la vista:

- Tres o más espacios iguales son una sola cifra: 3 @ 75 = 225. Un espacio que no es un número entero conserva un decimal: 3 @ 63.5 = 190.5. En pies y pulgadas son una sola cifra únicamente cuando el espacio escrito por su número da el total escrito; si no, se escribe cada espacio, algunos 1/16 pulg. mayores que otros, y juntos dan el total.
- Una cifra que no cabe entre sus marcas se omite en la fila, no se imprime encima de la siguiente. Las posiciones corridas bajo la fila, medidas desde el extremo izquierdo, la dan.
- En un conjunto con muchas piezas, los bordes de sus chapas y los agujeros de la pieza principal tienen una fila cada uno, llamadas {{ui:Chapas}} y {{ui:Taladros}}. Los agujeros de una chapa soldada están en el plano de esa chapa, y también sus alturas cuando la vista no tiene sitio para ellas.
- En un plano de pieza, los agujeros del alma se acotan bajo el alzado y los de las alas bajo la planta de ala. Si el ala inferior tiene sus agujeros en otro sitio, recibe su propia fila.

Las cifras de una fila suman la longitud total indicada debajo.

Si su taller taladra cada pieza con su propio plano, elija {{ui:Dónde van las chapas}} en {{ui:Cotas en los planos de conjunto}} en los [ajustes de DetailCraft](topic:settings#drawings). Los planos de conjunto acotan entonces la posición de cada pieza soldada y las medidas totales; los agujeros siguen dibujados y una nota remite al lector a los planos de pieza. La elección cambia todas las hojas de conjunto, así que las hojas ya emitidas aparecen como cambiadas.

Elija {{ui:Dónde van las placas, un taladro de cada una}} si quien arma también comprueba cada chapa por un agujero. Cada chapa soldada recibe entonces un agujero en las vistas a lo largo de la pieza, o el primero y el último cuando los agujeros no están centrados en la chapa. Una chapa inclinada recibe dos posiciones: donde toca la pieza y su punto más lejano. La pieza principal conserva todos sus agujeros, y las vistas de extremo conservan la disposición completa.

Active {{ui:Cortar una sección en cada grupo de placas}} para tener secciones con letra en lugar de las vistas de los dos extremos. A–A es la más cercana al extremo final; las flechas de la vista de alzado indican hacia dónde mira cada sección, hacia el inicio. Los grupos con las mismas piezas en los mismos lugares, puestas en el mismo sentido y con los mismos taladros y soldaduras comparten letra y se dibujan una vez. Si no caben todas las secciones en la hoja a 1:20 o mayor, el plano conserva sus vistas de extremo: elija una hoja más grande. Los símbolos de soldadura pasan a las secciones.

Active {{ui:Añadir la vista inferior}} para tener una tercera vista debajo de la planta. Muestra la otra ala desde fuera, con su lado lejano arriba. Una hoja sin sitio para ella, como la A3, la omite: elija una más grande.

En {{ui:Plano de conjunto}}, elija {{ui:Tres vistas apiladas, cada una con sus cotas}} para dar a quien arma el ala, el alma y la otra ala, una vista debajo de otra. Cada vista tiene sus propias filas: las dos caras de cada chapa, de modo que se leen el espesor y la distancia libre, un taladro de cada chapa taladrada y la longitud total arriba. La cadena va sobre la línea y las posiciones acumuladas, al final de las líneas de referencia, desde el corte inicial de la pieza; una placa base es negativa. Junto a cada grupo de chapas están los anchos y los gramiles. (N/S), (F/S) y (B/S) significan lado cercano, lado lejano y ambos lados del alma. Es para vigas, pilares y diagonales de extremos rectos; los demás, y las piezas demasiado largas para la hoja, conservan el plano normal.

Para enviar tamaños y posiciones a aprobación antes de que importen las marcas, active {{ui:Añadir láminas de aprobación}} en los mismos ajustes. El juego trae entonces cada planta y alzado otra vez, numerados desde AP-01, con la sección de cada elemento en lugar de su marca. Las demás hojas conservan su número.

Active {{ui:Listar dónde va cada conjunto}} para que cada plano de conjunto lleve una tabla con los ejes, la cantidad y los niveles de los conjuntos de esa marca. A/1–2 es sobre el eje A, del eje 1 al 2; B+1500 es 1500 mm después del eje B. Si no caben todos en la hoja, la última línea dice cuántos faltan. El primer nivel es el del extremo que se nombra primero, sin importar hacia qué lado se dibujó la viga; si los dos extremos tienen el mismo nombre, va primero el nivel más bajo.

## Elija cómo se acota

En {{ui:Cómo se acotan los planos de pieza y de conjunto}}, en los [ajustes de DetailCraft](topic:settings#drawings), se elige para todos los planos de conjunto y de pieza del conjunto:

- {{ui:Cotas}}: {{ui:Como hasta ahora}} (a lo largo, una cadena con las posiciones desde su primera estación debajo; a lo ancho, las posiciones solo donde una cifra no cabe), {{ui:En cadena}} (las posiciones solo donde una cifra no cabe), {{ui:Desde un extremo (ordenadas)}} (las posiciones desde la primera estación, sin cadena) o {{ui:En cadena y desde un extremo}}.
- {{ui:Unidades de los planos y listas}}: {{ui:Milímetros}} (la inicial) o {{ui:Pies y pulgadas (a 1/16 pulg.)}}. Consulte [Pies y pulgadas](topic:drawings#feet-and-inches).
- {{ui:Altura de las cifras}}: 2.2 (la inicial), 2.5, 3 o 3.5 mm. Con cifras más grandes, las líneas de cota quedan más separadas.
- {{ui:Las posiciones se cuentan desde}}: {{ui:El inicio del elemento}} (la inicial), {{ui:El extremo final}} o {{ui:El centro, hacia ambos lados}}, que lleva un 0 propio donde no hay taladro ni borde. Desde el extremo final, solo a lo largo del elemento. Las tres vistas apiladas se siguen contando desde el extremo cortado, y una nota en el plano de conjunto dice desde dónde se cuentan las posiciones.
- {{ui:Espacio mínimo entre cifras}}: más sitio donde las posiciones están muy juntas o donde una cifra de la cadena apenas cabe.
- {{ui:Espacios iguales en una sola cifra (3 @ 75 = 225)}}: desactivado, cada espacio lleva su propia cifra.
- Qué grupos se acotan: taladros; bordes de las piezas soldadas y esquinas de las chapas; alturas a lo ancho de la pieza; largo y alto totales. Los taladros que no se acotan siguen dibujados, y una hoja que deja fuera un grupo lo dice en una nota, para que una cifra que falta nunca se tome por un olvido.

Las cifras siempre salen del modelo: estos ajustes solo eligen cuáles se muestran y cómo. Las plantas y elevaciones conservan sus propias cotas, con la altura de cifra elegida aquí. Un cambio vuelve a dibujar todas las hojas; si hojas ya emitidas aparecerían como cambiadas, [pregunta antes](topic:drawings#rules-by-kind-of-part-and-sheet). Se guardan en este navegador, salvo que el proyecto tenga los suyos ([Reglas por tipo de pieza y de hoja](topic:drawings#rules-by-kind-of-part-and-sheet)).

## Reglas por tipo de pieza y de hoja

Bajo cada hoja, en la ventana {{ui:Planos}} y en la de planos de taller, {{ui:Cotas}} dice de dónde vienen sus cotas, y {{ui:Reglas de cotas…}} las cambia. En {{ui:Se aplica a}} elija:

- **Esta hoja**: los ajustes valen solo para ella. **Usar en las vigas** (o los pilares, las chapas…), en la barra, los convierte después en la regla de su tipo y los quita de la hoja.
- **Un tipo de pieza**: vigas, pilares, diagonales, chapas, angulares, tubos o escaleras. La regla vale para los planos de pieza y para los de conjunto cuya pieza principal es de ese tipo.
- **Un tipo de hoja**: plantas, alzados, plantas de pernos de anclaje o uniones de obra. Tienen menos ajustes: las plantas y los alzados, la altura de las cifras, las unidades y si se acotan los [elementos curvados](topic:drawings#rolled-members-on-the-drawings).
- **Todo el proyecto**.

En una hoja con varias piezas pequeñas, cada una sigue la regla de su tipo, y lo que fije en {{ui:Esta hoja}} vale para todas. Las hojas de secciones y detalles (D-01 en adelante) siguen los ajustes del proyecto, con la altura de las cifras y las unidades.

Una hoja sigue primero sus propios ajustes, luego la regla de su tipo, luego el proyecto y por último este navegador. Cada lista ofrece el valor que valdría sin la regla y dice de dónde viene; elíjalo para dejar ese ajuste abierto. Una diagonal de tubo sigue la regla de las diagonales y, en lo que esta no dice, la de los tubos; una de angular, igual con la de los angulares. {{ui:Quitar esta regla}} la elimina entera. Las reglas se guardan en el archivo del modelo y en las [plantillas de proyecto](topic:settings#project-template), y se pueden deshacer.

**Hojas emitidas.** Cuando un cambio de estas reglas, del tamaño de hoja o de otro ajuste de los planos haría aparecer como cambiadas hojas que ya emitió, DetailCraft primero las enumera. {{ui:Solo las hojas no emitidas}} las deja como están: cada una conserva, como propios, los ajustes que tenía. El cajetín, la tabla de ubicaciones, los empalmes de taller y la tolerancia de curvado son de todo el juego y no se pueden conservar en una sola hoja; la pregunta dice cuántas hojas cambian de todos modos. Para la siguiente revisión, abra las reglas en una de esas hojas: {{ui:Quitar esta regla}} y {{ui:Seguir de nuevo al juego}} sueltan lo que conservó.

**Cotas movidas.** Cuando una cota que movió, ocultó o añadió se queda sin nada a que aplicarse (movió una fila de taladros y la regla deja fuera los taladros), también se enumera. Queda en el archivo y se aplica de nuevo si la cota vuelve.

### Guardar la configuración de los planos en el proyecto

El tamaño de hoja, el cajetín, la disposición, los empalmes de la lista de corte y las cotas empiezan como ajustes de este navegador, así que un colega con otros ajustes obtiene otras hojas del mismo archivo. {{ui:Guardar la configuración de los planos en este proyecto}}, en la misma ventana, los guarda en el modelo: todos los que abran el archivo obtienen las mismas hojas. Desde entonces, los ajustes de DetailCraft los cambian para el proyecto. {{ui:Volver a usar los ajustes de cada navegador}} los suelta. Una plantilla de cajetín de su oficina hecha de un archivo DXF se queda en el navegador: entregue el archivo a sus colegas, o verán el cajetín genérico. Los textos de las hojas siguen el idioma de cada persona.

## Mover u ocultar una cota

La barra bajo la hoja, en la ventana {{ui:Planos}} y en la de plano de taller, tiene sus botones en grupos: {{ui:Cotas}}, {{ui:Marcas y vistas}}, {{ui:Notas y soldaduras}}, {{ui:Secciones y detalles}} y {{ui:Hoja}}. Elija un grupo para ver sus botones, o haga clic en algo de la hoja: se abre su grupo.

Haga clic en una cota: un recuadro muestra lo elegido y la barra lo nombra. Luego:

- **Moverla**: arrástrela a través de su línea, o use las flechas (1 mm; con {{key:Shift}}, 5 mm). Una cadena o una fila se mueve entera, con su nombre; las líneas de referencia siguen saliendo del acero.
- **Ocultarla**: {{ui:Ocultar cota}}, o {{key:Delete}}. {{ui:Mostrar las cotas ocultas}} devuelve todas las ocultas de la hoja.
- **Devolverla**: {{ui:Cota a su sitio}}.
- **Agregar una**: {{ui:Agregar cota}}, luego haga clic en dos puntos del acero en una misma vista: los puntos azules son los centros de taladros y las esquinas de las piezas. Corre en la dirección en que los puntos están más separados, horizontal o vertical, y queda fuera de la vista por el lado más cercano; se mueve como cualquier otra, y {{ui:Quitar}} la elimina. {{key:Esc}} deja de agregar.
- **Ir a su conexión**: una cota de los taladros o las chapas de una conexión tiene, bajo la hoja, un botón por cada conexión que mide. Cierra la ventana, selecciona esa conexión y marca en sus propiedades los parámetros cuyo valor es una de las cifras de la cota (el 75 de una fila de taladros: el paso). Cámbielo ahí y abra la ventana otra vez: la hoja se genera del modelo tal como está. Cuando ningún parámetro tiene esa cifra, la cota sale de dónde están las piezas, y el mensaje lo dice.

Cada cambio se puede deshacer y se guarda en el archivo del modelo, así que vuelve cada vez que se genera el conjunto, en PDF, DWG y DXF. Una cota se reconoce por lo que mide, y una agregada por sus dos puntos. Si el modelo cambia eso (un punto que ya no está, un taladro más en una fila, otro largo), la cota se dibuja como sale (una agregada no se dibuja) y {{ui:Sin sujetar}}, en la barra, muestra el ajuste para quitarlo; un ajuste nunca pasa a otra cota. La cifra siempre es la del modelo: no se puede escribir otra.

## Elementos curvados en los planos

El plano de pieza y el de conjunto muestran un [elemento curvado](topic:place-members#curve-a-member-rolled) dos veces: recto, como lo corta la sierra, y **como queda curvado**, a una sola escala verdadera. Si no cabe en la hoja, la vista de la pieza curvada va en una hoja propia detrás de ella: b7 R después de b7, A-B7 R después de A-B7. Se emite, se mueve, se oculta y sale en PDF, DWG y DXF como las demás.

- **La vista** tiene el inicio y el fin, desde dónde se ve, dónde queda el lado exterior de la curva, los puntos de tangencia (T, con su distancia a lo largo de la pieza), cada radio y ángulo, la cuerda y la flecha. Una pieza curvada en dos planos, o una hélice, lleva un alzado y una planta.
- **La tabla de tramos** da cada tramo por su longitud, dónde empieza y termina a lo largo de la pieza, su radio al centro, al interior y al exterior, su ángulo, cuerda y flecha. En una hélice: los radios en planta, giro, mano, altura por vuelta completa, pendiente, longitud desarrollada, radio de curvado en la barra y torsión. Quien la curva tiene que confirmar una hélice.
- **Un extremo que no va a escuadra con la pieza** se recorta después de curvar, porque la sierra corta la barra a escuadra. Una tabla y las notas dan sus ángulos y cuánto le falta a cada esquina hasta el extremo a escuadra de la barra, medido a lo largo de ella, y el alzado de la barra lleva el corte en línea de trazo y punto. Marque los cortes antes de curvar la barra. La cuerda, la flecha y el hilo son los de la pieza ya recortada; al lado se dice qué hilo esperar antes del recorte. Las cifras y los puntos de una hélice son los de la barra completa, antes del recorte.
- **Para comprobarla en el taller**, tienda un hilo entre las dos esquinas de la cara interior y mida del hilo a esa cara en los puntos numerados; la tabla tiene cada distancia. Una pieza de varios tramos lleva además un punto en lo más alto de cada curva. Donde un hilo no sirve, el título de la tabla dice desde dónde medir: el eje de la pieza si va en dos planos, el centro en planta si es una hélice.
- **El conjunto** muestra lo que la pieza lleva soldado donde está de verdad, con su lugar a lo largo de la pieza, en la línea y fuera de ella. Cada tipo de unión lleva su símbolo de soldadura una vez.
- **Las plantas y los alzados** acotan la cuerda, la flecha y el radio donde el arco se ve en su forma verdadera. Donde no, o si queda demasiado pequeño en la hoja, el radio, la flecha y la longitud desarrollada van después de la marca.

En {{ui:Reglas de cotas…}}, {{ui:Puntos para comprobar un elemento curvado}} fija cuántos puntos; según su longitud quedan a unos 750 mm. Con {{ui:Radio, cuerda y flecha de elementos curvados}} en no, esas cifras de una planta o un alzado quedan escritas después de la marca. En {{ui:Todo el proyecto}}, {{ui:Tolerancia de curvado}} lleva sus propias palabras, impresas en cada vista de una pieza curvada; la aplicación no da ninguna tolerancia ni la comprueba. Un modelo que guarda uno de estos tres ajustes solo se abre en esta versión y las siguientes.

**Hojas que ya emitió.** Las hojas de pieza, de conjunto, de planta y de alzado con un elemento curvado en arco aparecen como modificadas, porque ahora llevan estas cifras y vistas. Las que no tienen ninguno no cambian.

## Cortar una sección, ampliar un detalle o añadir una vista

{{ui:Secciones y detalles}}, bajo la hoja en la ventana {{ui:Planos}} y en la de plano de taller, tiene tres botones para las vistas que quiera además de las que el juego de planos hace por su cuenta.

**{{ui:Sección}}**

1. Haga clic donde empieza el corte y donde termina, en cualquier vista de la hoja, o arrastre de un punto al otro. Una línea casi horizontal o vertical queda así; mantenga {{key:Alt}} para otro ángulo.
2. Haga clic en el lado hacia el que se mira, o pulse {{ui:Invertir}}.
3. Escriba la {{ui:Profundidad}}: hasta dónde muestra la sección detrás del corte. Vacía muestra todo lo que hay.
4. Elija la {{ui:Escala}} y la hoja, y pulse {{ui:Añadir}}.

Lo que el corte atraviesa se dibuja con línea gruesa y rayado. La sección muestra lo que cruza su línea, sin pasar del ancho de la línea. Un corte corto en una planta o un alzado, en torno a un elemento, muestra solo la parte del edificio que está en esa hoja; uno más largo muestra todo lo que cruza.

**{{ui:Detalle}}**: haga clic en el centro y luego hasta donde llega, y elija círculo o rectángulo y una escala. {{ui:Automática}} elige una, nunca menor que la de la vista, y el detalle la conserva: cuando la hoja se llena y ya no cabe, no se hace más pequeño, sino que queda fuera y en la lista, para ponerlo en otra hoja. Si el centro queda justo fuera del acero, el detalle se sujeta a la pieza más cercana. El círculo o el rectángulo queda en la vista con su número. Un detalle de un conjunto o de una pieza lleva a trazos sus aristas ocultas y sus agujeros.

**{{ui:Vista}}**: el modelo, o en la hoja de un conjunto o de una pieza solo ella, como está ahora la vista 3D, como planta en un nivel, alzado en una rejilla o desde un lado. Active {{ui:Cortar}} para quitar lo que está delante de un plano, y dé una profundidad desde ahí.

Una vista nueva va donde la hoja tiene sitio. Si no lo tiene, va a una hoja propia: D-01, D-02, etcétera, al final del juego de planos. La hoja se elige en {{ui:En la hoja}}. El corte o el círculo dice en qué hoja está su vista cuando es otra, y la vista dice de dónde viene. Las vistas cortadas en planos de piezas que van a una hoja D están en la ventana {{ui:Planos}}.

Haga clic en una vista para arrastrarla a su sitio, o use las flechas (1 mm; con {{key:Shift}}, 5 mm). Haga clic en un corte o un círculo para arrastrarlo, entero o por un extremo o borde. {{ui:Editar vista}} cambia el nombre, la profundidad, la escala y la hoja; {{key:Delete}} quita la vista. En estas vistas puede añadir cotas, y cortar una sección o un detalle de una de ellas.

- **Siguen al modelo.** Un corte se fija al elemento que cruza, y uno largo que cruza varias piezas de una planta o un alzado, a la línea de rejilla más cercana. Se mueve con él o con ella, y una viga de más canto tiene un corte más largo. El nombre no cambia cuando se añaden o quitan placas u otras secciones; las secciones con letra de un plano de conjunto saltan las letras que usted usa.
- **Cuando su pieza, nivel o rejilla ya no existe**, la vista no se dibuja. {{ui:Sin sujetar}}, en la barra, la muestra con su motivo y ofrece {{ui:Volver a fijar}} o {{ui:Eliminar vista}}. La que se quedó sin hoja, o no cabe en la suya, tiene {{ui:Poner en otra hoja}}; hasta entonces tampoco se dibuja su marca donde se cortó.
- Se guardan en el archivo del modelo, van en el PDF, DWG y DXF, se pueden deshacer y cuentan como parte de la hoja cuando se emite: la que cambia lleva una nube de revisión.
- Una vista solo lleva las marcas que caben, y la línea bajo ella dice cuántas no caben. Una de más de 300 piezas se dibuja como las plantas y los alzados.
- Las soldaduras no llevan símbolo en estas vistas, y no se les pone ninguna cota por usted.
## Mover u ocultar marcas, símbolos de soldadura y vistas
En las mismas dos ventanas puede mover una marca, una etiqueta o un símbolo de soldadura que estorbe, y también vistas completas.
- **Una marca o un símbolo de soldadura**: haga clic y arrástrelo, o use las flechas (1 mm; con {{key:Shift}}, 5 mm). Mientras lo arrastra se ve en azul. Una etiqueta a más de 6 mm de su pieza lleva una línea hasta ella; un símbolo de soldadura conserva su flecha en la soldadura y, si lo lleva al otro lado de la flecha, su línea corre hacia ese lado, con la soldadura dibujada como pide la norma. {{key:Esc}} lo suelta.
- **Una vista**: pulse {{ui:Mover vistas}}, haga clic en una vista y arrástrela, o use las flechas. Su título, sus cotas, sus marcas, las marcas de corte y sus notas van con ella. Las vistas frontal, superior e inferior se mueven juntas hacia los lados mientras {{ui:Mantener vistas alineadas}} está activado; desactívelo para mover una sola, y vuelva a activarlo para alinearlas otra vez. {{key:Esc}} termina.
- **Ocultar**: {{ui:Ocultar marca}}, {{ui:Ocultar símbolo de soldadura}} u {{ui:Ocultar vista}}, o {{key:Delete}}. {{ui:Mostrar la marca o vista oculta}} lo trae de vuelta. La vista principal y las secciones con letra (A-A) se pueden mover pero no ocultar, porque el resto de la hoja las nombra.
- **Regresar a su sitio**: {{ui:Volver a su sitio}} para lo que está seleccionado, {{ui:Todas las marcas y vistas a su sitio}} para toda la hoja.
Nada puede salir del marco de la hoja. Cuando algo que movió queda encima de textos o líneas, unos círculos rojos muestran dónde y {{ui:Revisar 1 solape}} pasa de uno al siguiente; es un aviso y nunca le impide seguir. Lo que no movió no se revisa.
Los movimientos se pueden deshacer y se guardan en el archivo del modelo, así que vuelven cada vez que se genera el conjunto, en el PDF, DWG y DXF. Una etiqueta conserva su distancia a la pieza que nombra, así que la sigue cuando el modelo cambia. Una hoja emitida en la que movió algo aparece como modificada. Cuando la pieza o la vista ya no está en la hoja, {{ui:Sin sujetar}}, en la barra, muestra lo que movió para quitarlo. También se pueden mover las etiquetas de una pieza bloqueada: la pieza no cambia.
## Poner notas, símbolos de soldadura y figuras en una hoja
En la ventana {{ui:Planos}} y en la de plano de taller, {{ui:Añadir a la hoja…}}, bajo la hoja, pone en ella lo que el modelo no dice.
- **Una nota con flecha o un símbolo de soldadura**: haga clic en lo que señala la flecha y luego en el lugar del texto. La flecha va a un taladro, una esquina o un borde del acero cuando hace clic cerca. {{ui:Añadir una flecha}} le da otra a la misma nota.
- **Una nota, una nube, un rectángulo, un círculo o una línea**: haga clic en el lugar de la nota; las figuras se trazan arrastrando. {{key:Esc}} cancela.
- **Moverla**: arrástrela, o use las flechas del teclado (1 mm; con {{key:Shift}}, 5 mm). Arrastre la punta de una flecha a otro acero, o la esquina de una figura para agrandarla. {{key:Enter}} o un doble clic la edita, {{key:Delete}} la quita. {{key:Ctrl+Z}} y {{key:Ctrl+Y}} en la ventana deshacen y rehacen lo hecho en ella desde que se abrió, también las cotas y las emisiones; lo anterior del modelo no se toca.
- **Lo que la sujeta**: una nota se sujeta al acero que hay bajo su punta, si no a un cruce de ejes, a su lugar en la vista o al papel; {{ui:Sujeta a…}} lo cambia y la deja donde está. Sujeta a una pieza, va con ella cuando se mueve, se alarga o cambia de marca. Un punto más cercano al extremo final de un elemento se queda en ese extremo. Se pueden poner notas en elementos bloqueados.
Las notas están en el PDF, el DWG y el DXF. Una nueva o cambiada cuenta como cambio de la hoja y lleva su nube de revisión; una eliminada no lleva ninguna, y la aplicación lo dice al emitir.
{{ui:Mis notas estándar}} guarda en este navegador los textos que usa a menudo: {{ui:Guardar este texto}} mientras escribe una nota, o guárdelos en un archivo y léalo en otro ordenador.
### Símbolos de soldadura a mano
El símbolo se dibuja mientras lo rellena. El lado de la flecha está debajo de la línea y el otro lado encima. Hay soldaduras en ángulo, a tope con bordes rectos, en V, en bisel, en U y en J, abocinadas, de tapón, por puntos, de costura, de respaldo, con pletina de respaldo y de recubrimiento, con tamaño, longitud y paso, profundidad y garganta, abertura de raíz, ángulo, contorno y acabado, todo alrededor, de campo, alternada y la cola. Escriba las longitudes en milímetros o en pies y pulgadas (1/4"). Lo que parece incompleto se señala, no se rechaza. Un símbolo puesto a mano solo se dibuja: no está en el modelo ni en la lista de soldaduras, y no se verifica.
### Cambiar un símbolo de soldadura del modelo
Haga doble clic en él, o elija {{ui:Cambiar un símbolo de soldadura…}} y haga clic en él.
- {{ui:Cambiar la soldadura}} abre la conexión de la que viene, en sus tamaños de soldadura: todas las hojas y la lista de soldaduras la siguen. Una soldadura que no viene de una conexión se cambia en las propiedades de la pieza.
- {{ui:Solo en esta hoja}} cambia lo que dice esta hoja y deja la soldadura del modelo. Las notas de la hoja remiten entonces a su símbolo para esa soldadura y no dan el tamaño del modelo; los planos de sus piezas sí lo dan. Un símbolo más alto que quedaría sobre el acero o un texto se pone más lejos. Si después cambia la del modelo, la hoja vuelve a dibujar la del modelo y dice que la suya está desactualizada. {{ui:Ocultarlo aquí}} y {{ui:Añadir una flecha}} también son para esta hoja, y {{ui:Como en el modelo}} lo deshace todo.
### Notas sin nada que las sujete
Lo que pone en una hoja (notas, secciones, detalles, cotas y marcas movidas, su papel y su escala) es de una pieza. Si elimina o cambia esa pieza, o le da otra fase, y otras siguen como era, todo se queda con ellas, en su hoja, en los mismos lugares aunque estén puestas al revés; la pieza cambiada recibe su propia marca y su propia hoja, sin nada de eso. Si cambia todas las piezas iguales, va con ellas. Cuando se elimina la última y otra pieza recibe la marca, su hoja empieza limpia: nada pasa a una pieza de otro perfil, otra longitud, otros taladros u otras piezas soldadas.

Cuando la pieza, la vista o el eje que señala una nota ya no está, o la pieza ya no llega a ese punto, la nota no pasa a otra cosa: queda fuera del PDF, el DWG, el DXF y las emisiones, se ve en rojo donde estaba, y {{ui:Sin sujetar}}, bajo la hoja, la muestra en una lista. Sujétela de nuevo, fíjela al papel o elimínela. La lista también tiene las cotas, las marcas y vistas movidas y las secciones que ya no tienen de qué sujetarse, lo que está en una hoja que ya no es del juego y los símbolos de soldadura cambiados en esta hoja. Al emitir se pregunta antes cuando hay algo, y se dice cuánto de cada cosa.

## La vista 3D

Un conjunto con piezas soldadas recibe también una vista 3D de él acostado como en la vista de alzado, visto desde su inicio, de frente y desde arriba. Ocupa el mayor hueco libre que queda en la hoja y se omite cuando ese hueco es demasiado pequeño. Es una ayuda para leer la hoja, no para medir: las demás vistas llevan las cotas.

## Peso y superficie de pintura

La lista de piezas de un plano de conjunto da el peso y la superficie a pintar de cada pieza, y sus totales para un conjunto. Ambas son brutas, como en el informe de fase, salvo que {{ui:Pesos en las listas y los planos}}, en los [ajustes](topic:settings#drawings), pida pesos netos; los encabezados dicen entonces «neto». Bruto quiere decir que no se descuentan agujeros, recortes ni las caras que se tocan en una unión, y un tubo solo cuenta su cara exterior.

## Poner su oficina en el cajetín {#put-your-office-on-the-title-block}

Escriba el nombre de su oficina, hasta tres líneas de dirección y quién dibuja en {{ui:Su oficina}}, en [Ajustes de DetailCraft](topic:settings#your-office). Los planos de disposición general, de conjunto y de taller los llevan entonces. Con el cajetín en la esquina, el nombre y la dirección ocupan una casilla en su extremo derecho, y quién dibujó va junto a la fecha (en un plano de taller con esa casilla, al pie). Con el cajetín en el lateral, el nombre y la dirección encabezan la franja y quién dibujó va en su casilla {{ui:Dibujado}}. El cajetín conserva su tamaño, así que un texto largo se parte en líneas, se escribe más pequeño o, si es larguísimo, se recorta. Con las casillas vacías las hojas quedan como antes. Rellenarlas no hace que una hoja emitida aparezca como cambiada. Un cajetín propio o uno con logotipo, elegido en {{ui:Cajetines…}}, imprime en su lugar la empresa y los datos escritos en esa ventana. Los planos de armado de los elementos de hormigón y las hojas de paneles de entramado todavía no los llevan.

Su logotipo va con ellos: elija una imagen PNG o JPEG junto a {{ui:Logotipo}} en los mismos ajustes. Queda encima del nombre y la dirección, en el recuadro del extremo derecho del cajetín o al principio de la franja del lateral. Sin nombre ni dirección, tiene ese recuadro para él solo.

- Conserva sus proporciones y nunca tapa una palabra ni una línea. Un logotipo ancho se imprime más grande que uno alto, porque en la esquina comparte con las palabras un recuadro de 48 mm de ancho: si no caben los dos, se escriben más pequeñas.
- Está en las vistas previas y en los archivos PDF. Junto a un DWG se guarda como archivo de imagen, y el plano lo enlaza. Un DXF no lleva imagen: están el nombre y la dirección, y el lugar del logotipo queda vacío.
- Igual que las palabras, no hace que un plano emitido aparezca como cambiado, así que vuelva a emitirlo usted si importa.

## Añadir un número de obra, un cliente o un campo propio {#add-a-job-number-a-client-or-a-field-of-your-own}

Abra {{ui:Campos del cajetín}} en el panel {{ui:Modelo}}, debajo del {{ui:Nombre}} del modelo. Cada fila es una etiqueta y su valor. Las tres primeras etiquetas son {{ui:N.º de obra}}, {{ui:Cliente}} y {{ui:Ubicación}}: escriba un valor junto a las que quiera, escriba sobre una etiqueta para cambiarla, o use la fila vacía para una más, como "Contrato" o "Su ref.". Un modelo admite seis campos.

Todos los planos de disposición general, de conjunto y de taller del modelo los imprimen entonces, por ejemplo "N.º de obra: 2417-A   Cliente: Sample Steel". Una etiqueta sin valor no se imprime, y un valor sin etiqueta se imprime solo. Con el cajetín en la esquina van debajo del título de la hoja (en un plano de taller, al pie del cajetín). Con el cajetín en el lateral van debajo del nombre del modelo. Los archivos PDF, DWG y DXF los llevan todos.

- Los valores se guardan en el modelo, así que cada obra conserva los suyos. Cambiar uno es un paso de deshacer.
- Las etiquetas se guardan en este navegador y se ofrecen, vacías, en sus otros modelos. Borre una etiqueta para quitarla.
- El cajetín conserva su tamaño, así que si los campos son muchos o largos se escriben más pequeños, en dos líneas o, si son larguísimos, recortados. Mire una hoja antes de enviar el juego.
- No hacen que una hoja emitida aparezca como cambiada, así que emítala usted otra vez si las palabras nuevas importan. Como cualquier cambio del modelo, le dan una nueva referencia de modelo.
- Un cajetín propio ([Usar el cajetín de su oficina](topic:drawings#use-your-offices-title-block)) los imprime en pequeño debajo del marco de la hoja. No se repite el que ya dice su casilla de proyecto, de cliente o de quién dibujó.
- Los planos de armado de los elementos de hormigón y las hojas de paneles de entramado todavía no los llevan. Los archivos KISS y NC toman su número de obra del nombre del modelo.

## Colocar el cajetín en el lateral

En {{ui:Cajetín}} de los [ajustes de DetailCraft](topic:settings#drawings), elija {{ui:A lo largo del lado derecho}} para la disposición del U.S. National CAD Standard. La franja tiene, de arriba abajo: el proyecto, el título de la hoja, su estado, sus revisiones, casillas para firmar quién la dibujó, la revisó y la aprobó, y el número de plano. Las casillas de quién revisó y aprobó siempre se dejan en blanco para que firmen las personas.

El estado es la descripción de la última emisión de la hoja, por ejemplo "Para aprobación" o "Emitido para fabricación". Una hoja que nunca se emitió lo dice, y también una que ha cambiado desde entonces. La franja de un plano de pieza lleva su propia revisión ([emitir un plano de pieza](topic:shop-drawings#issue-a-part-drawing)), pero no el estado. Las hojas de menos de 400 mm de ancho (A4 y A3 vertical) no tienen sitio para la franja y conservan el cajetín en la esquina, igual que los planos de elementos de hormigón. El dibujo dispone de menos ancho, así que un conjunto largo puede recibir una escala menor, y las hojas ya emitidas aparecen como cambiadas.

## Usar el cajetín de su oficina

{{ui:Cajetines…}}, en la ventana Planos o junto a {{ui:Cajetín}} en los [ajustes de DetailCraft](topic:settings#drawings), abre las plantillas de cajetín. Una plantilla es un dibujo (líneas, textos y el lugar del logo) cuyos campos se llenan en cada hoja: el número de plano, el título, la escala, la hoja, la fecha, la revisión y el estado los pone el programa; la empresa, el proyecto, el cliente, la ubicación y las firmas los escribe usted, una vez por proyecto.

- El programa trae dos plantillas: {{ui:Genérico, con logo (esquina)}} y {{ui:Genérico, con logo (lado derecho)}}.
- {{ui:Nuevo a partir de este}} copia la plantilla mostrada y la abre para cambiar sus textos, líneas, campos y tamaño.
- {{ui:Importar…}} lee un DXF de su cajetín. Los textos junto a un rótulo como "Cliente" o "Escala", y los atributos con una etiqueta así, se toman como campos; un texto junto a cualquier otro rótulo terminado en dos puntos ("Contrato:") pasa a ser un campo propio; la lista muestra qué decía cada texto, y usted puede elegir otro campo, uno nuevo o texto fijo. En un DXF de una hoja completa, arrastre sobre el cajetín y elija {{ui:Dejar solo el área marcada}}. No se leen achurados ni curvas. Un DWG debe guardarse antes como DXF.
- {{ui:Cargar logo…}} acepta una imagen PNG, JPEG, SVG o WebP. Los planos PDF la llevan dentro. Un DWG la enlaza, así que el logo se guarda junto a los planos; un DXF muestra el nombre de la empresa en su lugar.

El logo y los datos del proyecto se quedan en este navegador y no se guardan en una plantilla de proyecto ni en un cajetín exportado. El archivo del modelo solo los tiene como salieron impresos en las hojas que usted emita, en las [copias que se guardan de ellas](topic:drawings#see-and-print-a-sheet-as-it-was-issued): quien reciba el archivo puede ver esas hojas. {{ui:Guardar logo y datos…}} hace una copia privada para usarla en otro ordenador. Los datos van con el nombre del modelo, así que un modelo renombrado empieza con los campos vacíos. Un cajetín exportado sí lleva sus textos fijos.

Un cajetín más ancho o más alto que la esquina libre de la hoja se dibuja más pequeño, del mismo tamaño en todo el juego. Lo que su cajetín no incluya (número de plano, hoja, escala, fecha o ref. del modelo) se imprime en pequeño bajo el marco.

## Actualizar cómo se escriben los planos de un proyecto anterior

Los planos ya emitidos no deben cambiar solos; por eso un proyecto hecho antes de esta versión conserva sus planos como estaban escritos. Una línea al pie de {{ui:Planos}} y de {{ui:Plano de taller}} lo dice. Elija {{ui:Ver qué cambia…}}: la ventana dice qué es distinto, cuántos tornillos dejan fuera o repiten los planos de ahora y qué planos emitidos quedarían como cambiados. {{ui:Actualizar los planos}} lo hace en un solo paso, que se puede deshacer. Los proyectos nuevos empiezan así, y {{ui:Cómo se escriben los planos}}, en el grupo {{ui:Hoja}} de la barra, permite volver atrás.

Las listas de barras tienen un paso propio. Un proyecto con los planos ya escritos a la manera nueva no lo da solo: la ventana ofrece {{ui:Actualizar las listas de barras}} y dice antes cuántas marcas cambiarían, porque las barras ya dobladas llevan su marca en la etiqueta. Con ella, las barras de la misma forma y otro fy tienen marcas propias, una lista se puede [registrar como enviada](topic:reinforced-concrete#marks-after-a-list-was-sent) para que sus marcas se queden, y los pilares nuevos empiezan con cercos suplementarios si el proyecto aún no tiene hormigón. {{ui:Escribir las listas de barras a la manera anterior}} vuelve atrás. La misma línea y su botón están al pie de la ventana {{ui:Planos de armado}}; así también los tiene un proyecto que solo es de hormigón.

- **Tornillos.** Cada tornillo está en el plano de una pieza, y de una sola: la que se lleva a la unión o, si se pone en taller, la pieza que lo lleva puesto. Los planos de conjunto y los planos propios de las escaleras suman la lista de tornillos. Cuando piezas de una misma marca llevan distintos tornillos de obra, por ejemplo en una jácena con viga por un lado y otra con vigas por los dos, el plano los lista por el lugar al que va cada pieza. Si la lista no cabe en el plano, sigue en una hoja propia, A-B1 T para el conjunto B1, y el plano lo dice. Cuando una pieza lleva tornillos de taller de más de una clase, la lista dice dónde va cada uno, medido desde el extremo izquierdo de la vista de frente.
- **Niveles.** En la tabla de ubicación, cada nivel de una pieza inclinada lleva al lado el nombre de su eje.
- **Notas.** Las notas que no caben encima del cajetín, como pasa en A4, van en una hoja propia, A-B1 N, y el plano lo dice.
- **Qué lado va arriba.** Una pieza puede estar dibujada al revés de como va en la obra: una celosía con cordones de perfil T, o una U girada media vuelta. La vista no cambia; las notas lo dicen y el lado que va arriba lleva la palabra ARRIBA, también junto al croquis de su contraflecha. Si solo algunas piezas van así, la nota dice cuántas y dónde.
- **Chapas de testa inclinadas.** Vista a lo largo de la viga, una chapa inclinada parece más corta de lo que es. Las vistas de extremo y las secciones no dan entonces ni su altura ni la separación de sus agujeros; las da una vista de frente a la chapa, y también su plano de pieza. Los agujeros se dibujan como se ven.
- **Diámetros de agujero.** Un agujero escrito como 20.6375 se lee Ø20.6, y los nombres de las chapas se redondean igual. El modelo y los archivos para las máquinas conservan el número exacto.

### Elegir qué más dicen los planos

Con la forma nueva activa, {{ui:Cómo se escriben los planos}} tiene una casilla por cada cosa más que pueden decir los planos de este proyecto. Un proyecto nuevo empieza con todas marcadas; uno anterior empieza sin ninguna y conserva sus planos como están. Al cambiar una casilla, la ventana muestra los planos emitidos que necesitarían una revisión; {{ui:Actualizar los planos}} lo hace en un solo paso, que se puede deshacer. Lo nuevo en un plano ya emitido lleva una nube de revisión.

**Norte, y hacia dónde mira un alzado.** Cada planta y el plano de anclajes llevan un signo de norte. NP, el norte del proyecto, es la parte de arriba de la planta. Los alzados lo dicen con palabras bajo su título.

- El norte verdadero es el del levantamiento topográfico o el del plano de emplazamiento del arquitecto. Escríbalo junto a la casilla, en grados en el sentido de las agujas del reloj desde la parte de arriba de la planta: 30 si apunta hacia arriba y a la derecha. Entonces la flecha N lo muestra, NP queda a su lado y el cubo de la vista 3D gira con él. Compruebe la flecha pequeña de la ventana antes de actualizar.
- Déjelo vacío si no lo sabe. Las plantas dirán que el norte verdadero no está indicado en este proyecto.
- Un alzado visto con más de 45° de inclinación no lleva dirección y remite a las plantas.
- El signo va en una esquina libre de la planta. Si no hay ninguna, va en la franja del título.

**El extremo marcado.** El plano de cada pieza dice cuál de sus extremos tiene que marcar el taller: el de la izquierda en la hoja, con un triángulo y las palabras EXTREMO MARCADO. En un pilar es el pie. Las notas dicen adónde va ese extremo en obra: hacia el norte, hacia el sur, abajo. Cuando no todas las piezas de una marca van igual, cada sitio tiene su línea. En plantas y alzados, un triángulo pequeño dentro de cada pieza apunta a su extremo marcado.

- Las direcciones son por el norte del proyecto, también cuando se da el norte verdadero.
- Una pieza sin triángulo puede ir en cualquiera de los dos sentidos, o su extremo no se puede saber. Lo segundo pasa con una marca que se conservó como fue emitida en una pieza que cambió después, y su plano lo dice: compruebe esa pieza con la planta.
- Las chapas sueltas, las chapas plegadas, las hélices y los pasamanos no tienen extremo marcado. Los planos para aprobación no lo muestran.
- Diga al taller dónde pintar o estampar la marca. El plano dice en qué extremo, no de qué lado; en un pilar, eso lo dice la casilla siguiente.

**Las caras de los pilares.** El plano de cada pilar lleva una letra en el título de sus vistas: CARA A en la vista desde arriba, y la siguiente en la vista de debajo o de encima. A, B, C y D van en sentido antihorario vistas desde arriba, con el pilar en pie. Las notas dicen qué extremo del plano queda abajo y hacia dónde mira la cara A en obra: "En obra, según el norte del proyecto, la cara A mira hacia el este." Cuando no todos los pilares de una marca miran igual, cada sitio tiene su línea.

- Pinte o estampe la letra A de ese lado, en el extremo marcado, y dígaselo al montador.
- "da igual" quiere decir que girado es la misma pieza: sirve cualquiera de las direcciones que se dan.
- "no se indica" es una marca que se conservó como fue emitida en un pilar que cambió después. Compruébelo con la planta.
- Un pilar redondo sin nada soldado no lleva letras, porque todos sus lados son iguales. Uno curvo tampoco, y lo dice.
- Las direcciones son por el norte del proyecto. En un pilar inclinado son hacia donde mira la cara vista desde arriba.

**Distancia a los ejes.** En plantas y alzados, una viga, un pilar o un arriostramiento que no está sobre ningún eje lleva su distancia a los ejes de ambos lados. Las piezas vecinas comparten una fila. La que no va a lo largo de ningún eje, o es curva, se da por sus dos extremos. Una distancia nunca se solapa con una marca: donde no hay sitio, una nota nombra la pieza con su lugar en los ejes, como "B3 A–B/2+1500", o dice cuántas más hay.

- La distancia es a la línea central de la pieza, no a su borde.
- Un pilar inclinado o curvo se mide en cada planta donde pasa por el nivel de esa planta. Una nota nombra esos pilares con su lugar en ese nivel. La sección se dibuja a media altura de lo que muestra la planta, así que en un pilar inclinado puede quedar un poco a un lado de la marca de la cota: vale la cifra. En un alzado, ese pilar lleva las distancias de sus dos extremos.
- Un arriostramiento que sube a lo largo de un eje lleva las distancias de sus dos extremos en ese alzado, no en la planta. Los extremos son los de su línea en el modelo, no los del acero cortado. El que no está en ningún eje no lleva distancia dibujada: una nota en la planta lo nombra con su lugar.
- El proyecto necesita ejes en las dos direcciones.

**El lado de la chapa.** En una planta, una señal junto al extremo de una viga dice de qué lado de su alma está la chapa que la sujeta, para que el montador sepa por qué lado entra la viga: una raya corta si es chapa, una L si es angular o chapa plegada, y una T si es te. Se lee del acero del modelo, también en las uniones hechas a mano.

- Sin señal quiere decir que está sujeta por ambos lados, o por otro tipo de unión, como una chapa de testa. Una chapa que solo cuelga un arriostramiento u otra viga del alma tampoco lleva señal.
- En una planta muy llena la marca y su nivel se quedan, y la señal se omite. Una nota dice cuántos extremos de viga no la llevan, y sus marcas.
- La copia simétrica de una unión puede conservar su chapa del lado que dicen sus datos. La señal muestra dónde está la chapa: mírela después de hacer la copia.
- Los planos para aprobación no la llevan.

**Longitud entre apoyos.** En la línea de longitud de cada viga, en su plano, van tres cifras entre paréntesis: en cada extremo el descuento, con signo menos, y entre ellos la distancia entre los apoyos, de centro a centro. El descuento va del centro del apoyo al final del acero, contando la chapa de testa o los angulares. Así, (-154.9), 5690 y (-154.9) suman (c-c de apoyos 6000). Sirven para comprobar: nada se corta con ellas.

- Donde no hay sitio en la línea, o las piezas de una marca no tienen todas los mismos apoyos, las cifras van en las notas, cada sitio en su línea. Con las tres vistas apiladas van siempre en las notas.
- "apoyo no conocido" es un extremo que no sujeta ninguna unión de viga del programa: un extremo libre, un empalme, una unión hecha a mano o la de un generador de cerchas o pórticos. Una unión que el programa no pudo hacer no sujeta nada: vea su aviso. Con dos apoyos en un mismo extremo tampoco se conoce.
- Un descuento menor que 0 o mayor que 600 mm no lleva cifra. La nota pide revisar el modelo.
- Las vigas inclinadas las llevan medidas por la pendiente, cuando se conocen los dos apoyos. Los pilares, los arriostramientos, las cerchas y las vigas curvas no las llevan.

**Soldaduras iguales, una vez.** En un plano de conjunto, las soldaduras que son iguales llevan un solo símbolo, con la marca de la pieza y cuántas son en su cola: "p7 TÍP. (4)". Los números de un plano, junto con su hoja de símbolos de soldadura, suman todas las soldaduras de taller del conjunto.

- Dos soldaduras son iguales solo cuando sus piezas tienen las mismas marcas y coinciden en tipo, tamaño, longitud, lados, preparación, cola, clase, tratamiento y metal de aportación, las dos de taller o las dos de obra, en el mismo borde de la pieza. La que difiere en algo lleva su propio símbolo, y una nota dice dónde está.
- Un símbolo con sus dos lados cuenta los sitios: "TÍP. (2)" con un triángulo arriba y otro abajo de la línea son dos sitios, cada uno soldado por los dos lados.
- El símbolo va donde no estorba a las vistas, a los textos ni a otros símbolos. Los que no encuentran un sitio así van en una hoja aparte, con número como A-B1 W, con los sitios de cada uno. Una nota del plano de conjunto envía a ella, también cuando sus demás notas están en una hoja aparte.
- En la hoja de símbolos puede cambiar, mover u ocultar un símbolo como en cualquier otra. Allí los símbolos no tienen flecha, así que la ventana dice en qué sitio está la soldadura que cambia. El cambio se queda en esa hoja.
- Dos símbolos señalan un mismo sitio solo cuando las marcas de sus colas los distinguen. Donde el modelo no permite decirlo, uno de ellos va en la hoja de símbolos.
- Cuando varias piezas iguales comparten un plano y algunas tienen soldaduras de otra clase o tratamiento, una nota dice cuántas. Véalas en la lista de soldaduras.
- Lo que usted cambia en el plano para una de ellas, como su cola, le da a esa su propio símbolo, y las demás se cuentan de nuevo. Si mueve el símbolo, sigue valiendo para todas. Si lo oculta, se oculta el de todas.
- Los planos de piezas sueltas, los de barandillas, escaleras y envolventes de tanques, y las vistas que usted añade conservan sus símbolos como estaban.

**Zonas sin pintura.** El plano de cada pieza dice dónde deja el taller el acero sin pintar: las caras de contacto de los tornillos de deslizamiento crítico, 50 mm (2 pulg.) a ambos lados de cada soldadura de obra, y el ala que recibe sus conectores de cortante en obra. Las dos piezas de una unión llevan la nota, también el pilar o la jácena. Cada sitio tiene su pieza, su lado y su distancia desde el extremo izquierdo de la hoja: "alma, lado lejano, a 52". Una chapa que va soldada se indica en el plano de la pieza a la que va soldada.

- En tornillos de deslizamiento crítico, la zona sin pintura es todo el grupo de tornillos y, desde el borde de cada taladro, un diámetro del tornillo, pero no menos de 1 pulg. (RCSC 2020, 3.2.2). Una pintura calificada para uniones de deslizamiento crítico puede quedarse: pregunte al ingeniero. En soldaduras de obra es AISC 360-22, M3.5.
- Cuando las piezas de una marca no son iguales en esto, cada sitio tiene su línea. La pieza que se puede montar en los dos sentidos se deja sin pintura para ambos, y la nota lo dice, también cuando solo cambiaría el lado de las cabezas de sus tornillos de taller.
- Un acabado con "galv" en su nombre se entiende como galvanizado, salvo el que dice que no lo es, como "Sin galvanizar": la nota dice que no se cepillen con alambre las caras de contacto y que se pregunte cómo se quita el zinc junto a las soldaduras de obra. Sin acabado, la nota empieza con "Si se pinta". Cuenta el acabado de la parte que tiene la cara sin pintar. Una chapa sin acabado toma el de la pieza a la que va soldada.
- Solo se indican los tornillos cuya unión dice {{ui:Deslizamiento crítico}}, o cuya comprobación se pidió por deslizamiento. **Los tornillos puestos a mano y los de los generadores no dicen cómo se aprietan: la nota no dice nada de ellos.** Revíselos usted.
- Las zonas van en palabras, sin rayado en las vistas. En los planos de barandillas, escaleras y depósitos la nota nombra las piezas, sin distancias. En el plano propio de una parte la nota va donde hay espacio. Si no lo hay, una línea dice en qué plano está.

**Metal de aporte de las soldaduras.** Las notas de cada plano de conjunto dicen qué electrodo o alambre llevan sus soldaduras de taller: "Metal de aporte: E7018 salvo que se indique otro", y debajo se nombran las que llevan otro. Es el que dio en la [lista de soldaduras](topic:weld-list#filler-metal). Una soldadura sin él dice "sin definir". Las soldaduras de obra no van en estas notas, y los símbolos de las vistas no muestran el metal de aporte.

**Alturas desde un solo ala.** En el plano de una viga, cada grupo de taladros tiene a su lado su propia fila de alturas, y todas se cuentan desde el ala superior. Un pequeño círculo abierto marca dónde empieza la fila. Ninguna cifra va a la otra ala: una viga laminada casi nunca tiene exactamente el canto de las tablas. El canto está una vez en la vista, entre paréntesis.

- Elija {{ui:el ala inferior}} junto a la casilla para contar desde ahí. Las notas de cada plano dicen cuál es.
- Los taladros de las alas se miden a lo ancho desde el eje del alma, o desde la espalda de un perfil en U o un angular. En la vista en planta, los que están solo en el ala inferior van con línea discontinua y tienen su propia fila, y una nota dice dónde hay taladros en las dos alas.
- El grupo cuya fila no tiene un sitio libre va en las notas, con su distancia desde el extremo izquierdo.
- Las chapas soldadas se dan igual, por sus taladros o por su borde. Si tienen muchos taladros, llevan solo los que sitúan la chapa, y su propio plano tiene los demás. Una chapa en ángulo con la viga tiene sus alturas en la vista del alma y en la vista de frente a ella. Si además se inclina hacia arriba o hacia abajo, van a lo largo de la chapa, y una nota lo dice.
- Las filas ocupan sitio, y también los nombres de la casilla siguiente. Cuando las secciones con letra ya no caben, el plano tiene en su lugar las vistas de los extremos, y una nota lo dice. Un papel más grande tiene más sitio.
- **Las cotas que usted movió, ocultó o añadió a mano pueden quedarse sin apoyo** al cambiar esta casilla, porque las filas son otras. La ventana dice cuántas y en qué planos antes de actualizar. Se quedan en el proyecto y vuelven si quita la casilla.
- Como antes: pilares, arriostramientos, celosías, tubos redondos, piezas curvas y jácenas hechas de chapas. Los planos de piezas sueltas todavía dan sus taladros desde el borde inferior. Las dos paredes de un tubo no se distinguen.

**Qué llega a los taladros.** En el plano de una jácena o pilar, sobre cada grupo de taladros o chapas está la pieza que se fija ahí en obra: "B12 W14x22 (-75)" es la viga B12, con su cara superior 75 por debajo de la de esta. En un pilar, y en una pieza inclinada, van las marcas sin niveles.

- Se revisan todas las piezas de la marca. Cuando no todas reciben lo mismo, el nombre dice "B12 W14x22 o B13 W14x22: ver la planta", y si son más de tres, "varias: ver la planta".
- Se lee de las uniones, y de los tornillos del modelo donde no hay unión. Lo que se suelda en obra sin una unión no se nombra. Los taladros sin tornillo en el modelo se listan en una nota.
- El nombre sin un sitio libre va en las notas, y en los planos con tres vistas apiladas van todos ahí.
- Cuando cambia la marca, el perfil o el nivel de la otra pieza, este plano también cambia y aparece como cambiado desde su emisión.

**Cara superior del acero en plantas y alzados.** En una planta, una nota da el nivel que tiene la mayoría de las vigas. Junto a la marca de cada viga que difiere está cuánto queda por encima o por debajo: "B4 W14x22 (-75)" está 75 más abajo. Una viga inclinada lleva dos cifras: primero el extremo de la izquierda de la vista, o el de abajo si la viga sube por la hoja. En un alzado las cifras se cuentan desde el nivel más cercano, y se añade su nombre donde podría ser otro. Una viga inclinada vista de punta dice qué cifra es la de cerca y cuál la de lejos. Los niveles se redondean a un milímetro o a 1/16 de pulgada antes de compararlos, así que la nota y la cifra junto a la marca suman bien.

- La cara superior es el punto más alto de la sección sobre el extremo de la línea de la viga, antes de cortes y entalladuras. En un angular doble es el más alto de los dos angulares. Las piezas de una misma sección soldadas punta con punta cuentan como una sola viga. No se suma la contraflecha.
- "(cara superior no indicada)" aparece donde una sola cifra no sería cierta: una viga con más de 45° de inclinación, una curvada fuera del plano horizontal, una de piezas soldadas punta con punta que cambia de pendiente, o una hecha de chapas sin alas en toda su longitud. Calcule esas a mano.
- Una viga soldada en taller a otra pieza no lleva marca en la planta, así que tampoco lleva cifra. Cuando su cara superior está en otro nivel, la nota lo dice: mire el plano de la pieza a la que va soldada.
- Los pilares, los arriostramientos, las chapas, las tirantillas, las boquillas de depósitos y las barandillas de escalera no llevan nivel. Un alzado sobre un eje que no está a plomo no lleva ninguno, y lo dice.
- Las vistas que usted crea todavía no llevan estos niveles, ni el norte, los extremos marcados, las distancias a los ejes, el lado de las chapas, la longitud entre apoyos o las zonas sin pintura.
- En la tabla de ubicación los niveles son los de la línea de la pieza. Donde la línea no va por la cara superior, el título de la tabla dice "niveles de su línea".
- Si dos personas cambian casillas al mismo tiempo en un modelo compartido, queda el último cambio.
- En una hoja pequeña con muchas vigas las palabras pueden solaparse. Elija una hoja más grande y mire la planta antes de emitirla.

### El hormigón en los planos generales

Las plantas pueden mostrar las vigas, pilares, muros y losas de hormigón junto con el acero, cada uno con su nombre y su tamaño. En los proyectos nuevos es así. En uno anterior las plantas quedan como estaban hasta que usted decida: abra {{ui:Cómo se escriben los planos}} y pulse {{ui:Dibujar el hormigón en las plantas}}. Es un solo paso que se puede deshacer, y {{ui:Quitar el hormigón de las plantas}} lo devuelve. No necesita la forma nueva de escribir los planos.

- Antes de pulsarlo, la ventana nombra los planos emitidos cuyo dibujo cambiaría y los que recibirían otro número. Los números se corren cuando un nivel que solo tiene hormigón recibe su planta: una copia en la obra tiene entonces un número que ahora es de otro plano. Su revisión no cambia: guárdelos otra vez en PDF, envíelos a quien tenga los anteriores y dígale qué número tiene ahora cada uno.
- Los pilares y los muros llevan línea gruesa y rayado, tanto si se apoyan en el nivel como si lo sostienen desde abajo. El hueco de un muro se ve como un vacío cuando llega hasta la altura a la que mira la planta, 1 m sobre el nivel o menos.
- Las losas llevan una línea en el borde y una cruz en cada hueco. Las vigas van con línea de trazos donde quedan bajo una losa.
- El hormigón queda oculto detrás del acero que está más alto. El hormigón nunca oculta el acero.
- Un nombre nunca tapa otro texto. Los nombres que no caben se escriben en una nota arriba en la hoja: para ellos elija una hoja más grande. La misma nota nombra el elemento que no se ve en absoluto porque otros lo tapan, como una viga que está completa dentro de un muro.
- Cuando cambia un elemento, la siguiente emisión lleva una nube alrededor de ese elemento. La primera emisión con el hormigón lleva una sola nube, en la nota que lo dice.
- En DWG y DXF todo, también los nombres, va en una capa: DC-CONCRETE, o S-CONC con los nombres del National CAD Standard.
- Las barras no se dibujan en las plantas, y los alzados y las vistas que usted corta no llevan el hormigón.

### Los muros genéricos en los planos generales {#generic-walls-on-the-general-drawings}

Las plantas y alzados generales muestran los [muros genéricos](topic:reinforced-concrete#generic-walls) con una línea tenue, sin nombre, cota ni rayado. La planta los corta a 1,2 m sobre su nivel: una puerta es un vacío, y una ventana un vacío con dos líneas. El acero, los textos y los círculos de la rejilla quedan delante de ellos. Un muro que sigue más allá del borde de la vista termina ahí con una línea de rotura. Nunca cambian la escala, un número ni una marca, y ningún plano emitido necesita una revisión por ellos. Los demás planos no los llevan. [Los muros de bloque y ladrillo](topic:block-walls) se muestran igual, y el mismo botón los quita.

Para dibujar sin ellos, abra {{ui:Cómo se escriben los planos}} y pulse {{ui:Quitarlos de los planos}}; {{ui:Mostrarlos en los planos}} los devuelve. La elección se guarda en el proyecto. En DWG y DXF van en su propia capa: DC-GENERIC, o A-WALL con los nombres del National CAD Standard.

## Pies y pulgadas {#feet-and-inches}

{{ui:Unidades de los planos y listas}}, en [Ajustes de DetailCraft](topic:settings#drawings), empieza en {{ui:Milímetros}}. Elija {{ui:Pies y pulgadas (a 1/16 pulg.)}} y todas las longitudes de las hojas de pieza, de conjunto, planta, alzado, escalera, anclajes y obra se escriben al 1/16 de pulgada más próximo: por debajo de un pie, en pulgadas (5 5/8"); a partir de un pie, en pies y pulgadas (14'-9 3/16"). Los tamaños de soldadura, los diámetros de agujero y los tamaños de chapa (PL3/8"x5 9/16") también, y los pesos van en libras. La lista de materiales, el informe de pesos por fase, la lista de soldaduras, la lista de corte y la lista de chapas, en pantalla y en CSV, siguen la misma elección.

El modelo sigue en milímetros, y una cota de DWG o DXF conserva el valor medido y lleva la cifra como su texto. La pestaña {{ui:Montaje}}, las pendientes de las vigas (mm por m) y los archivos NC, IFC y KISS siguen siendo métricos.

## Emitir planos y revisiones

La línea sobre la vista previa indica la situación de la hoja mostrada: **Sin emitir todavía**, **Rev B, emitida … ; sin cambios desde entonces**, o, en rojo, **Cambiada desde la rev B: requiere reemisión**. La lista de hojas marca las hojas emitidas con su revisión y las que requieren reemisión.

- Escriba para qué es la emisión (empieza como "Emitido para fabricación") y elija {{ui:Emitir esta hoja}}, o {{ui:Emitir las hojas modificadas}} para cada hoja nueva o cambiada desde su última emisión.
- La primera emisión de una hoja es la revisión A, después B, C y así sucesivamente (se omiten I y O).
- El cajetín muestra el número de plano con su revisión ("A-B1  rev B"), y junto a él una tabla de revisiones enumera las últimas emisiones: revisión, fecha y descripción. En una hoja pequeña muestra las que quepan.
- Una hoja "cambia" cuando cambia lo que se dibuja en ella: una pieza movida, un agujero nuevo, una marca renumerada. La fecha, el número de hojas y la propia tabla de revisiones no cuentan. Cambiar el tamaño de hoja cambia todas las hojas.
- Emitir una hoja también conserva las marcas que muestra: dejan de cambiar cuando cambia el modelo ([Conservar las marcas de lo que emitió](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- El registro de emisiones se guarda en el archivo del modelo, y emitir es un solo paso de deshacer. El [archivo KISS](topic:kiss-export) lleva la última revisión de cada plano.

Cuando solo una parte del proyecto va al taller, use [Enviar a producción](topic:send-to-production): emite las hojas de esas piezas y además cierra sus cantidades, listas y archivos NC.

### Ver e imprimir una hoja como se emitió

Al emitir se guarda una copia de cada hoja tal como se imprimió, con su cajetín, su tabla de revisiones y sus nubes. Elija {{ui:Como se emitió}} junto a los botones de emisión, en la ventana {{ui:Planos}} o en la del plano de taller, y luego la hoja y su emisión. El modelo, el cajetín o el logo pueden haber cambiado desde entonces, o la hoja puede ya no estar en el conjunto: la copia sigue igual.

- {{ui:Esta hoja}} descarga la copia mostrada, y {{ui:Última emisión de cada hoja}} la copia más reciente de cada hoja en un solo archivo. Elija PDF para imprimir, o DWG o DXF; la lista es la de la ventana de planos.
- Una emisión sin copia lo dice. Es el caso de las emisiones hechas antes de que DetailCraft guardara copias, y de los archivos guardados después con una versión anterior, que deja fuera las copias. La hoja como se dibuja hoy no es la que se emitió.
- Las copias van en el archivo del modelo y ocupan poco: unos 2 a 5 KB por hoja. Las 596 hojas A3 de un modelo de 15 000 piezas añaden 2 MB a un archivo de 4 MB. La ventana dice cuánto ocupan.
- {{ui:Quitar copias anteriores}} conserva solo la copia de la última emisión de cada hoja; el registro de emisiones se queda, y se puede deshacer. Un archivo guarda hasta 20 MB de copias; pasado ese límite, las hojas se emiten sin copia y un mensaje lo dice.
- En una sesión en vivo las copias llegan a todos. Si emite muchas hojas a la vez, van en varios pasos, y deshacer quita un paso cada vez.

### Nubes de revisión

A partir de la segunda emisión de una hoja, cada pieza o zapata que haya cambiado se dibuja dentro de una nube de revisión con un triángulo de revisión que lleva la letra.

- Mientras una hoja haya cambiado desde su última emisión, las nubes muestran lo que ha cambiado desde entonces, con la próxima revisión en el triángulo (rev B emitida y cambiada: los triángulos dicen C).
- Una vez emitida, las nubes permanecen en la hoja de esa revisión, como en un juego impreso, hasta que la hoja cambie de nuevo.
- Cada hoja solo marca con nubes los cambios que muestra. Las plantas y alzados no dibujan agujeros ni recortes, así que marcan una pieza que se movió, giró o cambió de tamaño, o cuya marca cambió. Los planos de conjunto y la planta de pernos de anclaje también marcan con nubes los agujeros y recortes nuevos o movidos. Los planos de conjunto marcan una placa cuya soldadura cambió (clase, tamaño, lados o preparación), y los detalles de obra una cuya soldadura de obra cambió; una hoja emitida antes de que DetailCraft comparara las soldaduras lo hace desde su siguiente emisión.
- Cuenta un cambio de numeración: cuando un cambio convierte una viga en un conjunto nuevo, las vigas cuya marca subió (B1 a B2) se marcan con nube en plantas y alzados.
- Una pieza borrada no deja nada que marcar en una planta o un alzado. En su plano de conjunto la nube va en la lista de piezas, y en la planta de pernos de anclaje, en la tabla de placas base.
- Lo que ninguna pieza muestra lleva su propia nube: las tablas de la planta de pernos de anclaje, o la lista de piezas, las notas, los tornillos sueltos o la longitud total de un conjunto cuando nada más en la hoja muestra el cambio.
- Las hojas emitidas antes de que llegaran las nubes de revisión (DetailCraft 0.4) empiezan a marcarlas en su siguiente emisión.
- Las nubes aparecen en las descargas PDF, DXF y DWG, y nunca cuentan como un cambio por sí mismas.

## Descargar

Elija el formato en la lista junto a los botones, y luego {{ui:Esta hoja}} para la hoja mostrada o {{ui:Todas las hojas}} para el conjunto completo.

- **PDF**: para imprimir o enviar. {{ui:Todas las hojas}} genera un PDF, una página por hoja, cada página con el tamaño elegido.
- **DWG**, en el formato 2018, 2013, 2010, 2007, 2004 o 2000: para abrir las hojas en un programa CAD. Elija un formato anterior para un programa anterior.
- **DXF (R12)**: la versión que casi todos los programas CAD abren.

Una hoja DWG o DXF se dibuja a tamaño real: una unidad de dibujo es un milímetro en el papel, de modo que se imprime a 1:1 y cada vista conserva la escala que indica su título. Cada plumilla es su propia capa: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID y así sucesivamente, con su grosor de línea (DWG) y sus trazos. El hormigón de una planta va en una sola capa, DC-CONCRETE, sea cual sea su plumilla. La lista junto al formato las nombra según el U.S. National CAD Standard en su lugar, si su oficina lo usa: S-METL, S-DETL-MCUT, S-ANNO-DIMS, S-DETL-HIDD, S-ANNO-CNTR, S-GRID, S-ANNO-TEXT y así sucesivamente, una por una. La elección se conserva en este navegador. Las palabras son texto en el estilo de texto de DetailCraft (Arial). Cada cota es un objeto de cota (DIMENSION): se ve como en el PDF, y donde usted la movió. Su estilo de cota lleva el nombre de la escala de su vista (DC-20 para 1:20) y mide la longitud del modelo, así que al estirarla en CAD da la cifra correcta. Una cifra como 3 @ 75 = 225 se conserva tal cual; las cotas acumuladas de una fila y las diagonales de la planta de pernos de anclaje son líneas y textos. En pies y pulgadas cada cifra se conserva tal cual, así que no cambia al estirar la cota. {{ui:Todas las hojas}} pone los archivos DWG o DXF en un único zip, un archivo por hoja.

:::note
DXF R12 no tiene grosores de línea ni rellenos: las capas conservan sus nombres, así que defina las plumillas por capa al trazar, y las formas rellenas se omiten (la barra de estado indica cuántas).
:::

Imprima al 100 % (sin "ajustar a la página") en papel del mismo tamaño si quiere que las escalas indicadas se mantengan.

### DWG o DXF para otra oficina {#download-for-an-office}

{{ui:DWG o DXF para otra oficina…}}, junto a esos botones y en la ventana de los planos de pieza, escribe el archivo con el que trabaja una oficina de ingeniería o de dibujo. Abre una ventana con estas opciones:

- {{ui:Hojas como presentaciones, el modelo a tamaño real}}: cada vista está una vez en el espacio modelo a su tamaño real, con sus cotas, marcas y soldaduras, y cada hoja es una presentación que la muestra por una ventana gráfica a la escala de su título. El cajetín, las listas y las notas están en la presentación. Todas las hojas van en un archivo, o cada una en el suyo.
- {{ui:Plantas y alzados, como fondo}}: un dibujo con cada planta en su nivel y cada alzado de pie en su plano, en las coordenadas del modelo, para que otra oficina lo ponga debajo del suyo. No lleva cotas, notas, cajetines ni marcas de secciones y detalles. Cada vista tiene su propia capa, como DC-VIEW-GA-01: congélela para quitar esa vista; apagarla no basta. {{ui:Sin alzados; plantas planas a la altura 0}} escribe solo las plantas, para programas que trabajan en plano.
- **DWG** 2018 a 2004, o **DXF** 2000. El espacio modelo está en milímetros o pulgadas a tamaño real; las presentaciones van en la misma unidad y se trazan a 1:1.
- **Capas**: {{ui:Capas: nombres, colores, líneas}} tiene una para cada clase de cosa (acero cortado, acero visto, líneas ocultas, agujeros y tornillos, ejes, cotas, marcas, símbolos de soldadura, marcas de secciones y detalles, cajetín y demás). Dé a cada una el nombre, color, tipo de línea y grosor de su oficina, y diga si se traza. {{ui:Guardar capas en un archivo}} las lleva a un colega. Los primeros nombres tienen la forma del U.S. National CAD Standard; no se compararon con su texto, así que revíselos contra la norma de su oficina.
- **Estilos de trazado** por color (CTB) o por nombre (STB). El archivo solo nombra el CTB o STB: debe estar en la ordenador que traza.

Las cotas son objetos de cota que miden la longitud real, también las de una rejilla girada u oblicua. Los ángulos y radios de una rejilla radial y el radio de una curva son líneas y textos en la capa de las cotas. Cada vista tiene su estilo de cota (DC-DIM-20 para 1:20), cuya escala hace que la cifra se imprima con la altura que tiene en el PDF: ponga con ese estilo sus propias cotas en esa vista. Los agujeros tienen su diámetro real. El cajetín, las marcas, los tornillos y agujeros, los símbolos de soldadura y los globos de ejes son bloques; los textos del cajetín, las marcas y los globos son atributos, así que puede editarlos o extraerlos. El número de plano (NUMBER), la revisión (REV), el proyecto, el cliente y quién dibujó tienen cada uno el suyo. Las hojas con el mismo cajetín comparten un bloque.

Algunas cosas quedan sobre el papel, como en la hoja, y no están en el modelo: las vistas 3D, las tablas de una pieza curvada y las vistas dibujadas a una escala a lo largo de la pieza y a otra a lo ancho. La ventana nombra las hojas que las tienen. {{ui:Dibujar de nuevo esas hojas a una sola escala, solo para este archivo}} las pone también en el modelo; esas hojas se ven entonces distintas del PDF y no son la copia emitida. Las tres vistas apiladas de {{ui:Ajustes}} también usan una sola escala, pero solo en vigas, pilares y arriostramientos con extremos rectos que caben en la hoja, y no en los planos de pieza: las demás hojas siguen necesitando esta opción. Con ella, si el modelo ha cambiado mientras la ventana estaba abierta, por ejemplo porque un colega trabaja en él, todas las hojas del archivo se hacen de nuevo con el modelo como está ahora, y la ventana lo dice.

Un logo es una imagen en su propio archivo junto al dibujo. Las copias de {{ui:Como se emitió}} solo tienen los formatos de papel de arriba.

Las letras que DXF 2000 no tiene, como las cirílicas o chinas, se escriben como códigos, por ejemplo `\U+0416`, que los programas comunes muestran como la letra y otros como el código. El DWG 2007 y los más nuevos llevan las letras mismas.

:::note
Lo que se comprobó: el DWG en sus cinco versiones se abrió en Open CAD Studio 2026.49, y el DXF en la biblioteca ezdxf 1.4.5, sin errores, y cada línea, círculo y texto se comparó con la hoja. No se ha abierto en AutoCAD, BricsCAD ni otros programas: pruebe un archivo con la otra oficina antes de depender de él. LibreOffice Draw muestra solo el modelo, con letras de tamaño equivocado: no lo use para estos archivos.
:::
