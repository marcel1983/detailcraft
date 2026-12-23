---
title: Welded beam flanges, column stiffeners and doublers
summary: Weld a beam's own flanges to the column on site, with access holes and backing bars, and add stiffeners and doubler plates to the column.
section: tasks
order: 32
keywords: moment connection, welded flange, CJP, access hole, weld access hole, rat hole, backing bar, web tab, continuity plate, column stiffener, doubler plate, web doubler, panel zone
---

Here the beam's own flanges are groove welded to the column's flange on site, and a plate on the web, welded to the column in the shop, takes the bolts. The web is cut out at each flange so that the weld and its backing bar can pass.

:::warning
The sizes are a place to begin, not a design. DetailCraft does not check the strength of the joint, and it never says that a joint is prequalified for earthquakes (AISC 358). Have the engineer design it.
:::

## Where it works

- An I beam, upright, and square in plan to the **flange** of a vertical I column. It can be level or slope up to 30°.
- At a column's web, at a tube or at a skewed beam it is refused, with the reason. Use [flange plates](topic:flange-plates) or [shear tabs](topic:shear-tabs) there.

## Add it

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Weld beam flanges}}.
3. Every free end that meets a column's flange that way gets it.

On flange plates already placed, set {{ui:Beam flanges}} to {{ui:Welded to the column}}.

## The groove and the backing bar

- With a bevel angle, the end of the whole beam stops at the root opening from the column, and the flanges are beveled. With the angle at 0 the preparation is left to the shop's WPS.
- {{ui:Bottom flange welded}}: from above, as is usual on site, or from below. It decides on which side of the flange its backing bar lies.
- Backing bars are parts of the model, sent with the beam, and are in the material list. {{ui:Backing bar: past the flange, each side}} gives room to start and stop the weld. {{ui:Backing bar: fillet to the column}} is for a bar that stays in place.
- The beam's part drawing says how the flanges are beveled. In 3D the beam's end is shown square.

## Access holes

At 0, DetailCraft works the height and the length out from AISC 360-22 J1.6 and the backing bar. You can type {{ui:Access hole: height}}, {{ui:Access hole: straight length}}, {{ui:Access hole: radius}} and {{ui:Access hole: slope to the flange (°)}}. In a project to AISC, a warning says when a hole is lower, shorter or sharper than J1.6 asks. Two holes that leave no web between them are refused.

The holes are real cuts: they are in 3D, the drawings, the weights, IFC and the clash check. They are in the beam's [NC file](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) too, in the outline of the web. The bevels of the flanges are in it when you [choose them](topic:nc-export#check-each-file-and-choose-what-a-machine-takes).

## Stiffeners and doublers in the column

Welded flanges, flange plates and [end plates](topic:end-plates) share these settings, at a column's flange:

- {{ui:Column stiffeners}}: on one side of the web or both, in line with the beam's flanges or with the flange plates.
- {{ui:Column stiffeners: where}}: at both flanges, or at the top or the bottom one only.
- {{ui:Column stiffeners: length}}: 0 goes the whole way across. A shorter one starts at the flange the beam is on.
- {{ui:Doubler plate: thickness}}: a plate flat on the column's web, on one side, on the other or on both. With {{ui:Doubler plate: past the beam, up and down}} at 0 it fits between the stiffeners; with a number it runs past the beam and the stiffeners stand on it.
- {{ui:Doubler plate: weld along the column}}: groove welds to the column, or fillets all round.

In a project to AISC, warnings compare a stiffener's width, thickness and length with AISC 360-22 J10.8. Whether stiffeners or a doubler are needed is for the engineer.

Two joints at one height of a column: turn the stiffeners and the doubler on at one of them only. DetailCraft says so when both have them, and when the plates of a beam on the column's web stand where a doubler is: put the doubler on the other side.

## On the drawings

The site detail shows both groove welds with the flag of a site weld, the bevel, the root opening and CJP. The column's assembly has the web plate, the stiffeners and the doublers; the beam's has the backing bars.
