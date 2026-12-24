---
title: Barandales
summary: Barandales y pasamanos en una escalera, o solos a lo largo del borde de una losa, una línea o vigas: qué va entre los postes, esquinas y dobleces, cómo se fijan los postes, la revisión frente a las reglas y los planos de taller con las plantillas de los tubos.
keywords: barandal, baranda, pasamanos, balaustre, poste, rodapié, malla, vidrio, cable, codo, tubo doblado, boca de pescado, plantilla, inglete, ménsula, placa base, ancla, placa lateral, camisa, empalme, agujeros para galvanizar, esfera, prolongación, retorno
from: ea4714bf
---

DetailCraft hace el barandal de una escalera con giros, descansos y niveles, y también barandales solos. Cada tubo queda cortado como se hace en el taller: con boca de pescado en el poste, a inglete o doblado. El programa mide el acero terminado frente al conjunto de reglas que usted elige.

## En una escalera

1. Abra la ventana de la escalera (vea [Generador de escaleras de acero](topic:steel-stair)) y presione {{ui:Agregar barandal}}.
2. Elija qué llevan el **lado izquierdo y el derecho** al subir: un barandal con postes, un pasamanos en un muro o nada. Si dio el hueco en el piso, también puede llevar un barandal alrededor.
3. Elija qué va **entre los postes**: balaustres verticales, tubos intermedios, placa, malla, vidrio, cables o nada.
4. En {{ui:Barandal por tramos}} cambie un tramo o un lado de un descanso sin cambiar lo demás, o quite el barandal por donde la gente sale al piso.
5. Lea {{ui:Barandal frente a las reglas}} a la derecha y presione el botón de la ventana.

Para quitarlo, presione {{ui:Quitar el barandal}}.

## Solo

Elija {{ui:Escalera}} y luego {{ui:Barandal solo}}.

- **Sobre concreto**: escriba los puntos del borde, medidos desde el primero. La línea puede volver a su inicio, para rodear un hueco. Dos puntos a distinta altura hacen un tramo inclinado.
- **Sobre vigas**: seleccione las vigas, una tras otra, y presione {{ui:Barandal sobre estas vigas…}} en las propiedades. La línea sigue el centro de su cara superior y cada poste se suelda a la viga que tiene debajo. Si las vigas se mueven, la lista de problemas dice qué postes ya no se apoyan en ellas.
- Diga de qué lado se puede caer la gente. La flecha de la planta lo muestra.

## Esquinas y cambios de pendiente

- **Un poste** en la esquina, y los tubos llegan a él. Si los dos llegan a distinta altura, la ventana dice cuánto; más espacio a nivel antes del tramo los iguala.
- **Doblado**, a **inglete** o con un **codo comprado**: el tubo da la vuelta en una sola línea, con un poste a cada lado. Donde no cabe el doblez, va un poste o un inglete en su lugar, y se avisa.
- El radio es al centro del tubo. Pregunte a su doblador cuál es el menor para su tubo.
- Los codos se listan por su ángulo. Uno que no se vende se corta de un codo mayor.

## El pasamanos

Las reglas pueden pedir un pasamanos a una altura que el barandal no tiene. Entonces va delante del barandal en ménsulas, o en el muro. Sigue más allá de las últimas contrahuellas como lo piden las reglas, y sus extremos vuelven al muro o bajan al piso, o llevan tapa.

## Cómo se fijan los postes

- **Sobre el acero de la escalera**: soldados encima, soldados a la cara exterior, o con placa lateral y pernos. Los dos últimos necesitan una cara plana hacia afuera: ponga los canales con los patines hacia adentro. En una esquina exterior esos postes no tienen cómo sostenerse, así que el tubo da la vuelta entre dos postes.
- **Atiesadores bajo los postes**: un poste soldado encima de un canal con alma de 1/4 in o menos lleva una placa debajo, dentro del canal. Puede cambiar su espesor o quitarla. Donde una conexión ocupa su lugar, Problemas cuenta esos postes para el ingeniero.
- **Libres de las conexiones**: un poste que quedaría sobre una placa o un perno de la escalera se corre. Problemas dice en qué lugar no se puede.
- **Sobre concreto**: placa base con cuatro anclas, o ahogados en el concreto, con o sin camisa.
- **Empalmes**: dé la pieza de taller más larga y la más ancha. Una barra dentro del tubo une dos piezas; se suelda a una de ellas en el taller.
- **Galvanizado**: los tubos cerrados necesitan agujeros. El plano lo puede decir, o el programa los puede perforar. Su tamaño y lugar no se leyeron en una norma: pregunte a su galvanizador.

## Qué se revisa

La ventana muestra lo que tiene el acero, lo que piden las reglas y de dónde sale el número:

- la altura del barandal y del pasamanos, a plomo sobre las narices y el piso;
- la bola más grande que pasa: entre balaustres, tubos y paneles, junto a los postes y en el triángulo de contrahuella, huella y tubo más bajo;
- la medida del pasamanos para asirlo, el espacio para la mano y cuánto entra en el ancho de la escalera.

Lo que las reglas no limitan dice **Sin revisar**, nunca que cumple. La resistencia de postes, tubos, balaustres, soldaduras y pernos en una escalera se revisa aparte, cuando usted lo pide: vea [Revisar la resistencia de una escalera](topic:stair-strength). La resistencia de un barandal solo **no se revisa**: le toca a un ingeniero.

## Planos y listas

- Cada pieza de taller es un ensamble con su marca (HR1, HR2…). Las piezas iguales la comparten; una izquierda y una derecha no.
- Su plano la muestra desarrollada, con los postes, la separación de los balaustres en cada claro, alturas, pendiente y dobleces, y las **plantillas** de las bocas de pescado para enrollar en el tubo. También trae las soldaduras que se hacen en obra, con su tamaño.
- Una pieza que da vuelta en una esquina tiene una segunda hoja (A-HR2 P) que la muestra **desde arriba**, con las coordenadas de cada esquina y doblez y hacia dónde gira.
- Las plantas R1, R2… muestran **dónde va el barandal**, una por entrepiso: cada poste con sus distancias, las ménsulas de pared y las soldaduras de obra. Los detalles de sus fijaciones están en las hojas de conexiones.
- Los planos de pieza traen cada tubo con sus cortes, plantillas a tamaño real y la tabla de sus dobleces. Los archivos NC, la lista de materiales y los pesos los incluyen. En IFC cada pieza es un barandal (IfcRailing).
- El vidrio, la malla, los cables y los codos son **comprados**: están en las listas, sin plano de pieza ni archivo NC. El número de sujetadores de los paneles se dice, no se dibuja.
- Los cables tiran de los postes extremos y de esquina antes de que alguien se apoye. El programa da esa fuerza y no revisa los postes.

## Lo que no hace

- Tubos de barra plana o secciones abiertas, tubos redondos sobre postes cuadrados, y paneles o cables alrededor de una esquina doblada.
- Placas laterales en el borde de una losa, ni pernos a las vigas que usted selecciona: ahí los postes van soldados encima.
- Tubos que terminen en los postes de un descanso o que rodeen sus tensores. Cuando atraviesan uno, Problemas dice dónde y qué hacer.
- Barandal en los tramos de una escalera con una sola zanca central, en escaleras de caracol o curvas, ni pasamanos delante de un barandal que da la vuelta completa.
- Un modelo con un barandal así no se puede guardar para 0.10.
