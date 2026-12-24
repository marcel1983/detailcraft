---
title: Welded beam flanges, column stiffeners and doublers
summary: Weld a beam's own flanges to the column on site, with access holes and backing bars, and add stiffeners and doubler plates to the column.
section: tasks
order: 32
keywords: moment connection, welded flange, CJP, access hole, weld access hole, rat hole, backing bar, web tab, continuity plate, column stiffener, doubler plate, web doubler, panel zone
---

Here the beam's own flanges are groove welded to the column on site, and a plate on the web, welded to the column in the shop, takes the bolts. The web is cut out at each flange so that the weld and its backing bar can pass.

:::warning
The sizes are a place to begin, not a design. In a project to AISC you can [check them](topic:connection-checks-aisc) with the engineer's forces. For earthquakes, see [Prequalified moment connections](topic:prequalified-connections). The engineer has to review both.
:::

## Where it works

- An I beam, upright, and square in plan to a vertical I column. It can be level or slope up to 30°.
- At the column's **flange**, the beam's flanges are welded straight to it.
- At the column's **web**, two plates go between the column's flanges, in the shop, and come out past their tips; the beam's flanges are butt welded to the ends of those plates. Set {{ui:Plates between the column flanges: thickness}} and {{ui:Plates between the column flanges: past the flange tips}}; a thickness of 0 is worked out from the beam's flange.
- At a **rectangular tube or box**, the flanges go to its wall or to a plate round it: see [At a tube column](topic:welded-beam-flanges#at-a-tube-column).
- At a round tube or at a skewed beam it is refused, with the reason. Use [shear tabs](topic:shear-tabs) there.

## Add it

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Weld beam flanges}}.
3. Every free end that meets a column that way gets it.

On flange plates already placed, set {{ui:Beam flanges}} to {{ui:Welded to the column}}.

## The groove and the backing bar

- With a bevel angle, the end of the whole beam stops at the root opening from the column, and the flanges are beveled. With the angle at 0 the preparation is left to the shop's WPS.
- {{ui:Bottom flange welded}}: from above, as is usual on site, or from below. It decides on which side of the flange its backing bar lies.
- Backing bars are parts of the model, sent with the beam, and are in the material list. {{ui:Backing bar: past the flange, each side}} gives room to start and stop the weld. {{ui:Backing bar: fillet weld}} is for a bar that stays in place.
- {{ui:Bottom backing bar}}: it stays, or it is taken off after welding and the root gets the {{ui:Bottom flange: reinforcing fillet}}. The bar stays in the model, because the shop still cuts it and sends it; the drawings say to take it off.
- The beam's part drawing says how the flanges are beveled. In 3D the beam's end is shown square.

## At a tube column

{{ui:At a tube column}} says how the flanges of a level beam are welded:

- {{ui:Straight to the tube's wall}}: the flange must fit on the flat of the wall, inside its rounded corners. The wall bends, so this holds only a small part of the beam's moment.
- {{ui:To a plate round the tube}}: at each flange a plate with an opening is slipped over the column in the shop and welded, above and below, to the two walls beside the beam. The opening is 2 mm larger than the tube all round. The beam's flange is welded to the plate's end on site. Its thickness (0 = from the beam's flange), how far it stands out beside the tube, how far it reaches toward the beam and its weld are settings.

The web is bolted to its plate on the tube. Two beams at one height each make their own plates, which then run into each other: DetailCraft says so. Plates that pass through the tube, and round tubes, are not made.

## The web

{{ui:Beam web}} has three ways: {{ui:Bolted to the plate}}; {{ui:Plate filleted to the web}}, with the bolts only to hold the beam while it is welded; or {{ui:Welded to the column (CJP)}}, where the plate is the backing of the web's weld.

## Access holes

At 0, DetailCraft works the height and the length out from AISC 360-22 J1.6 and the backing bar. You can type {{ui:Access hole: height}}, {{ui:Access hole: straight length}}, {{ui:Access hole: radius}} and {{ui:Access hole: slope to the flange (°)}}. In a project to AISC, a warning says when a hole is lower, shorter or sharper than J1.6 asks. Two holes that leave no web between them are refused. {{ui:Access hole: shape}} has the usual hole and the seismic one of AWS D1.8.

The holes are real cuts: they are in 3D, the drawings, the weights, IFC and the clash check. They are in the beam's [NC file](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) too, in the outline of the web. The bevels of the flanges are in it when you [choose them](topic:nc-export#check-each-file-and-choose-what-a-machine-takes).

## A radius cut in the flanges

{{ui:Radius cut: depth}} over 0 cuts both flanges in an arc near the column, so that the beam bends there first. Its distance from the column and its length are the two settings beside it. It is made in level beams, at a column's flange. How deep and how long it must be: [Prequalified moment connections](topic:prequalified-connections).

## Stiffeners and doublers in the column

Welded flanges, flange plates and [end plates](topic:end-plates) share these settings, at a column's flange:

- {{ui:Column stiffeners}}: on one side of the web or both, in line with the beam's flanges or with the flange plates.
- {{ui:Column stiffeners: where}}: at both flanges, or at the top or the bottom one only. An end plate with a haunch has two more choices, with the haunch's flange.
- {{ui:Column stiffeners: length}}: 0 goes the whole way across. A shorter one starts at the flange the beam is on.
- {{ui:Doubler plate: thickness}}: a plate flat on the column's web, on one side, on the other or on both. With {{ui:Doubler plate: past the beam, up and down}} at 0 it fits between the stiffeners; with a number it runs past the beam and the stiffeners stand on it.
- {{ui:Doubler plate: weld along the column}}: groove welds to the column, or fillets all round.

In a project to AISC, warnings compare a stiffener's width, thickness and length with AISC 360-22 J10.8.

- {{ui:Column stiffeners: to the column's flanges}}: fillets, or complete penetration. {{ui:Column stiffeners: fillet at the flanges}} is a size of its own for that edge.
- {{ui:Column stiffeners: clip along the flange}}: the corner cut along the flange, when it is not the one along the web.

Are they needed? [Check the connection](topic:connection-checks-aisc) with its forces. When the column does not hold, {{ui:Propose column plates}} in that check tries stiffeners and a doubler until it does, and says what it changed. One {{ui:Undo}} takes it back. The engineer has to agree.

Two joints at one height of a column: turn the stiffeners and the doubler on at one of them only. DetailCraft says so when both have them, and when the plates of a beam on the column's web stand where a doubler is: put the doubler on the other side.

## On the drawings

The site detail shows both groove welds with the flag of a site weld, the bevel, the root opening and CJP. The column's assembly has the web plate, the stiffeners and the doublers; the beam's has the backing bars.
