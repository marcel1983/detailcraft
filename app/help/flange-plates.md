---
title: Flange plates (moment connection)
summary: Make a beam end rigid with a plate on each flange and one on the web, welded to the column in the shop and bolted to the beam on site.
section: tasks
order: 31
keywords: moment connection, moment, rigid, flange plate, flange plates, bolted flange plate, weak axis, column web, shear tab, cover plate, connect
---

Flange plates carry the beam's bending into the column: one plate lies on the top flange and one under the bottom flange, and a shear tab holds the web. All three are welded to the column in the shop and bolted to the beam on site.

## Where it works

- An I-shape beam that is **level, upright and square** to a vertical I-shape column.
- At the column's **flange**: the plates are straight, as wide as you set them.
- At the column's **web**: the plates are as wide as the column is clear between its flanges, with the corners at the web clipped for its fillets. From the tips of the column's flanges they narrow out to the width at the bolts. The beam stops clear of the column, so it can be swung in.

## Add flange plates

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Flange plates}}.
3. Every free end that meets a column that way gets them. Each beam end takes one connection.

{{ui:Apply to similar}} copies them to free joints like it; {{ui:Same settings for all like it}} changes the ones already there.

## Settings

The numbers it starts with are a place to begin, not a design.

- **Welds:** they start at 0, not decided. Until you enter the engineer's sizes, the drawings show them as PENDING and the Problems panel says so.
- **Flange plates:** thickness, width at the bolts, fillet weld, and the corner clip at a column's web (0 clears the fillet).
- **Flange bolts:** diameter, hole, grade, rows, row pitch, gauge and length. The plates end at the set distance past the last bolts.
- **The plate on the web** has the settings of a [shear tab](topic:shear-tabs). At a column's web it can be taller between the column's flanges than at the bolts.
- **At the column's flanges:** the beam stops clear of them, or goes in between.

## On the drawings

The site detail of a moment connection shows its shop welds too, with their symbols on both sides of the plates; TYP. stands for the two flange plates alike. A weld with no size has PENDING in the tail of its symbol, and the notes say its type and size are still to be decided. The symbols are fillets: a full penetration weld has to be noted by hand.

## Good to know

- The plates are in the column's assembly. The beam only has holes, in both flanges and the web.
- The plates lie right on the flanges: there is no gap for shims. If the fabricator wants one, agree on it and note it on the drawing.
- In the [frame analysis](topic:frame-analysis) the beam end is rigid.
- DetailCraft does not check strength: not the plates, the bolts, the welds, nor the column. At a column's flange, stiffeners in line with the plates are often needed and are not added. Have the engineer design the joint.
- Warnings use EN 1993-1-8 Table 3.3 minimums for edge distances and pitch, and say when a nut does not clear the beam's web or the web plate runs into the flange plates. Run [Constructability](topic:constructability) for the wrench.
- Sloped and skewed beams are refused.
