---
title: Soldar dos piezas a mano
summary: Ponga una soldadura en un borde o una línea donde se tocan dos piezas, defina su tipo, tamaño, lados y paso, y véala en 3D, en los planos, en la lista de soldaduras y en el archivo IFC.
keywords: soldadura, soldadura a mano, soldar dos piezas, en ángulo, a tope, CJP, PJP, soldadura de tapón, ranura rellena, bisel abocinado, intermitente, alternada, paso, soldadura en obra, soldadura de campo, todo alrededor, símbolo de soldadura, longitud de soldadura, IfcFastener
from: e029260b
---

Las conexiones traen sus propias soldaduras. Para lo demás, como una chapa que usted ha colocado, ponga la soldadura a mano en las dos piezas. La soldadura pertenece a las piezas: cuando se mueven o cambian de tamaño, su lugar y su longitud las siguen.

## Poner una soldadura en dos piezas

1. Elija {{ui:Soldadura en dos piezas}} en el menú {{ui:Más}} del grupo {{ui:Colocar}}. Si las dos piezas ya están seleccionadas, vaya al paso 4.
2. Haga clic en la primera pieza.
3. Haga clic en la pieza a la que se suelda. Las líneas donde se tocan se ponen verdes, cada una con su número de la lista.
4. Defina la soldadura en el panel.
5. Haga clic en la línea por soldar, en la vista o en la lista. En un borde que toca por ambas caras, la cara donde hace clic es el lado cercano de la soldadura.

Para soldar solo un tramo, o a lo largo de una línea que no es un borde, marque {{ui:Dibujar la línea con dos puntos}} y haga clic donde empieza y donde termina la soldadura. Los puntos se ajustan a las esquinas de las dos piezas y a las líneas donde se tocan.

{{ui:Seguir con otra soldadura}} deja la herramienta activa después de cada una. Escape regresa un paso.

## Qué se puede definir

- {{ui:Tipo}}: en ángulo, a tope de penetración completa o parcial, tapón o ranura rellena, o ranura abocinada en bisel.
- {{ui:Lado}}: el lado donde hizo clic, el otro, ambos, o ambos alternados. Una soldadura en ángulo en ambos lados puede tener otro tamaño en el lado lejano. Una línea en el borde de un perfil laminado o de un tubo tiene un solo lado: ponga otra soldadura en la otra línea.
- {{ui:Longitud de cada cordón (0 = continua)}} y {{ui:Paso, centro a centro (mm)}} hacen intermitente la soldadura.
- {{ui:Hecha en obra}}: la soldadura se hace en el sitio. Entonces va en la hoja de conexiones de campo, no en el plano de ensamblaje.
- {{ui:Todo alrededor}} y {{ui:Texto de la cola}} van en el símbolo. Una soldadura alrededor de todo un contorno siempre se marca todo alrededor.

Haga clic en una soldadura en la vista, o en la pestaña {{ui:Soldaduras}}, para cambiarla o eliminarla. {{ui:Empieza a (mm a lo largo del borde)}} y {{ui:Termina a (mm a lo largo del borde)}} definen un tramo de su borde.

## Cuando su lugar ya no existe

Una soldadura nunca se pasa a otro borde. Cuando su borde se corta, las piezas dejan de tocarse o la soldadura pasa de un extremo de su borde, la soldadura se conserva pero no se hace: no tiene longitud ni peso, y aparece como problema en las pestañas {{ui:Problemas}} y {{ui:Soldaduras}}. Selecciónela y pulse {{ui:Elegir de nuevo su lugar}}, o elimínela. Cuando se elimina una pieza, sus soldaduras se van con ella; deshacer trae ambas de vuelta.

Una soldadura de taller entre dos ensamblajes distintos también es un problema: márquela como hecha en obra, o suelde las piezas en un solo ensamblaje. Una pieza ya soldada a mano a la pieza principal no recibe entonces otra soldadura. Si la tiene, ponga en 0 {{ui:Soldadura a la pieza principal, ambos lados (mm, 0 = ninguna)}} en sus propiedades.

## Dónde se ve

- **Planos de ensamblaje y de pieza:** su símbolo, con la flecha en la soldadura, y una línea en las notas. Una soldadura de obra tiene un detalle en la hoja de conexiones de campo.
- **Marcas:** dos ensamblajes comparten marca solo si sus soldaduras a mano son iguales y están en los mismos lugares. Un modelo sin ellas conserva sus marcas.
- **[Lista de soldaduras](topic:weld-list):** una línea cada una, con más columnas para su número, línea, lados, tamaño lejano, incremento, paso y si es de taller o de obra. La longitud cuenta ambos lados, menos los espacios de una soldadura intermitente. De ahí se calcula el metal de soldadura; el de una ranura abocinada no se calcula.
- **IFC:** un IfcFastener de tipo WELD a lo largo de la línea, unido a las dos piezas. DetailCraft vuelve a leer sus propias soldaduras; las de otros programas se cuentan en el informe de importación, no se crean.
- **Copiar, reflejar, dividir y unir:** una soldadura se copia cuando se copian sus dos piezas. No se permite un corte que pase por una soldadura.

## Límites

- Las líneas se buscan en chapas y perfiles rectos, y en los bordes de las ranuras de un tubo, cada lado de una ranura en cada pared por separado. Una pieza doblada en prensa o un perfil curvado no tiene líneas propias; elija el borde de la pieza soldada a él.
- DetailCraft no revisa la resistencia ni el tamaño mínimo de estas soldaduras.
- Los símbolos siguen la forma de AWS como la muestra el Manual de AISC (Tabla 8-2). Las soldaduras alternadas no están en esa tabla: revise su símbolo, y los que su propia norma dibuje de otra manera, antes de emitir los planos.
