---
title: Enviar acero a otros programas y leer el de ellos
summary: Escriba el modelo como sólidos (STEP), como archivo neutro de detallado (SDNF) o como archivo de estructura (CIS/2), y lea acero SDNF y CIS/2 en el modelo abierto, con cada nombre de perfil a la vista y revisado.
keywords: sdnf, sdn, cis/2, cis2, lpm6, step, stp, ap214, sólidos, exportar, importar, intercambio, interoperabilidad, nombres de perfiles, correspondencia, archivo neutro
from: 2d384a13
---

Además de [IFC](topic:ifc-export), DetailCraft escribe acero en tres formatos que leen otros programas, y lee dos de ellos.

| Formato | Para | Escribir | Leer |
|---|---|---|---|
| STEP (AP214) | Programas mecánicos, de planta y de máquinas que piden sólidos | Sí | No |
| SDNF 3.0 | Programas de análisis, de planta y de detallado que intercambian vigas, columnas, contravientos y placas | Sí | Sí, versiones 2 y 3 |
| CIS/2 (LPM/6) | Programas de acero que intercambian ensambles, piezas, agujeros, pernos y soldaduras | Sí | Sí |

:::warning
Estos archivos están hechos según las descripciones publicadas de los formatos y revisados aquí contra sí mismos. Nadie los ha probado en su otro programa: hágalo con un modelo pequeño antes de confiar en ellos.
:::

## Escribir un archivo

1. Para enviar solo algunas piezas, selecciónelas primero.
2. Elija {{ui:Acero para otros programas…}} en el menú {{ui:Más}} del grupo {{ui:Salida}}.
3. Escoja el formato, y todo el modelo, una fase o la selección. La ventana dice qué va y qué queda fuera.
4. En SDNF y CIS/2, revise los nombres de los perfiles. Junto a cada uno que sea distinto escriba el nombre que conoce el otro programa. DetailCraft lo recuerda en este navegador, también para leer.
5. Elija {{ui:Escribir archivo}}. Un informe dice cuántas piezas se escribieron y qué quedó fuera.

### Qué va en cada uno

- **STEP**: cada pieza como sólido cerrado con sus cortes, despatines, ranuras y agujeros. Las caras planas, los agujeros redondos, los tubos y los dobleces son planos y cilindros verdaderos, no facetas. El árbol va por modelo, marca de ensamble y marca de pieza; en milímetros; con un color por tipo de pieza. Pernos con tuercas y arandelas si los marca. Sin soldaduras, concreto, refuerzo ni pernos de cortante, y sin contraflecha.
- **SDNF**: marcas, perfiles, grados de acero, el giro de cada pieza y las placas con sus agujeros. El formato no tiene lugar para pernos ni soldaduras, y agujeros solo en placas. No van los despatines ni los cortes en ángulo. Los bordes curvos de una placa van como tramos rectos cortos.
- **CIS/2**: ensambles con sus piezas, agujeros redondos y ranurados, pernos, y las soldaduras de filete cuyo lado conoce el modelo. No van despatines, cortes en ángulo, arandelas, anclas ni soldaduras de ranura.

Las piezas roladas (curvas) y las placas dobladas solo van en STEP, con su forma verdadera: arcos, varios tramos y hélices, con agujeros, despatines y cortes de extremo. SDNF y CIS/2 solo tienen piezas rectas; la exportación dice cuáles dejó fuera.

## Leer un archivo

1. Suelte el archivo (`.sdn`, `.sdnf`, `.sdf`, o `.stp`, `.step`, `.p21` para CIS/2) sobre la vista, o use {{ui:Abrir}}. El acero entra en el modelo que está abierto; nada entra antes de que usted lo diga.
2. Revise la tabla **Perfiles**. Tiene cada nombre de perfil del archivo y qué es aquí:
   - *Mismo nombre*: nada que hacer.
   - *Mismas medidas escritas de otra forma*, como TS4X4X0.25 por HSS4x4x1/4: confirme, o las piezas quedan fuera.
   - *No está en el catálogo*: elija un perfil, o haga uno con las medidas del archivo cuando las trae. Mientras tanto las piezas quedan fuera.

   Un perfil nunca se cambia solo por otro, y las medidas del archivo que no son las del catálogo se muestran.
3. Vea el dibujo de lo que se colocará: en 3D, en planta y desde dos lados, con el modelo en gris.
4. Mueva el acero en X, Y y Z si su origen es otro, y escoja la fase.
5. Lea lo que no se entendió y elija **Colocar … piezas**. Es un solo paso de deshacer, y las piezas quedan seleccionadas.

{{ui:Dejar fuera lo que ya está en el modelo en el mismo lugar}} está activo al inicio, así un archivo más nuevo del mismo trabajo agrega solo lo nuevo. No quita ni cambia lo que el archivo nuevo ya no tiene.

### Revisar después de leer

- La cantidad, el peso y algunas medidas contra el otro programa.
- Canales, ángulos y otros perfiles con lado izquierdo y derecho: ningún texto publicado dice desde qué extremo los mira un archivo. Si apuntan al revés, deshaga, lea de nuevo y marque {{ui:El archivo mira los perfiles desde el inicio de la pieza (actívelo si canales y ángulos salen al revés)}}.
- Las conexiones. Los pernos y soldaduras del archivo se cuentan, no se leen: ponga las conexiones aquí.

## Límites

- Archivos de hasta 200 MB; un modelo admite 20,000 piezas.
- No se leen: cargas, ejes, piezas curvas, cortes que no sean agujeros, ni sólidos STEP.
- Los modelos de análisis en CIS/2 se leen de nudo a nudo: las piezas no están cortadas a su longitud.
