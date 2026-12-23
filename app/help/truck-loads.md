---
title: Load trucks and make shipping lists
summary: Put assemblies on trucks or in containers with your own limits, check size, weight and balance, and make the load drawing and the shipping list.
section: tasks
order: 48
keywords: truck, trailer, container, load, loading plan, shipping, shipping list, packing list, delivery, dispatch, bundle, crate, center of gravity, center of weight, balance, partial shipment, bolts loose, seal number
---

In the {{ui:Production}} tab, {{ui:Truck loads}} is where you say what goes on each truck. {{ui:Truck loads…}} in the {{ui:Output}} group's {{ui:More}} menu opens it.

:::warning
DetailCraft checks size, weight and balance only. Lashing, axle loads, what the timber can carry and road permits are for you and the carrier to see to.
:::

## Make the loads

- {{ui:New load}}… makes an empty one. Put pieces on it by mark and quantity, or pick them in the model and press {{ui:Put the picked ones}}.
- {{ui:Propose loads}}… fills as many trucks as it takes. The longest and heaviest go first, each at the lowest free place where it is held on both sides of its center of weight. It is a first idea: look at it and move what you want. When the load is too far to the front or the back, things that lie one behind the other change places.

Type the length, width and height of the truck and **the weight it may carry**, from its papers. There is no weight to start with, so that you do not trust a number that is not yours. The two container sizes fill in usual inside measures: check them against yours.

A piece that is too long, too wide, too high or too heavy for the truck is named, with its size and the limit.

## Move things on the truck

The picture shows the load from above, from the left side and from the back. Each thing is drawn with its real outside size, plates included, and lies as a box on what was loaded before it. The front of the truck is at the left of the picture, so from above its left side is at the bottom.

- Drag a piece in the view from above, or click it and use the arrow keys (with {{key:Shift}}, larger steps).
- Below the picture, type its place, turn it end for end or lay it on its side, or change the order of loading.
- {{ui:Move the whole load}} moves everything together by the millimeters you type.

What is wrong is in red, in words: over the end, the side or the height, too heavy, not held on both sides of its center of weight, or the load's center of weight too far from the middle. You set how far is too far under {{ui:The truck and its limits}}.

## Bundles

Pick small pieces in the model and press {{ui:Bundle the picked ones}}…. They travel as one thing, with the outside size and the weight of the crate that you type.

## The papers

- {{ui:Load drawing and list (PDF)}}: the load from three sides with the marks, where each piece goes, each layer by itself when there are several, and the shipping list with a place to sign, in your title block.
- {{ui:List (Excel)}} and **CSV**: the same list for a spreadsheet.

Under {{ui:What the shipping list says}}, type the address, carrier, driver, truck number, seal number and notes. {{ui:Site bolts to send loose}} are those that join the pieces of this load, all those of the job, or none, with the spare you ask for.

## Send and receive

1. {{ui:Send}}… keeps the shipping list as it is and marks the pieces as shipped. If something in the load is not right, it asks you to say that you have looked at it. It asks too when the shop marks a stage, such as cut or welded, and pieces of this load do not have it yet. A load does not leave with a piece that is gone from the model or that has left already. When two people send the same piece on two trucks, only one of the two goes out.
2. {{ui:Received}}… marks the pieces as received. Tick those that did not come: they are left to ship again and can go on another load.

After sending, a change of the model does not change the list. {{ui:Take the sending back}} opens the load again.

{{ui:See them}}, beside what is still to ship, gives a table by mark: in all, shipped, received, planned and left. It downloads as CSV or Excel.

## Good to know

- Pieces are boxes here: a truss or a frame takes the whole space around it, and nothing is put inside another.
- The center of weight along the piece takes in its plates. Across a channel or an angle it is taken in the middle of the section, a few centimeters from the real one.
- A thing rests on the highest thing under it, on timber. One a little lower counts as held too, with thicker timber.
- The stages, lots, labels and the table for the shop are in [Follow production](topic:production).
