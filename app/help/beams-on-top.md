---
title: Beam over a column and joist seat
summary: Carry a beam over the top of a column on a cap plate, with stiffeners in the beam, and give an open web steel joist its seat on a beam, bolted or welded on site.
section: tasks
order: 32
keywords: cap plate, beam over column, continuous beam, top of column, stiffeners, joist, open web steel joist, joist seat, bearing seat, SJI, roof, connect
---

Two connections for steel that rests on top of other steel: a beam that goes on over a **column**, and a **joist** on a beam. Both start with sizes that fit the two pieces. They are a starting point, not a design.

## A beam over a column

A plate closes the top of the column, welded to it in the shop, and the beam's bottom flange is bolted to it on site. Plates between the beam's flanges stand where the column pushes.

1. Draw the column up to the beam, or into it: DetailCraft cuts it under the plate.
2. Select the columns, the beams or both. Ctrl+A selects the whole model.
3. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Beam over a column}}.

- The **column** is plumb: an I-shape, a channel, or a square, rectangular or round tube.
- The **beam** is an I-shape with its web upright, level or sloped. On a slope the plate lies along the beam and the column's end is cut to it.
- The beam has to go on past the column on both sides. Where it ends over the column, select both of them.

| Setting | Meaning |
|---|---|
| {{ui:Bolt rows on each side of the column}} | Two bolts in each row, one on each side of the beam's web |
| {{ui:Between the first rows, over the column}} | From the row on one side of the column to the row on the other. It has to leave room for the washers and the weld: if not, the message gives the figure that does |
| {{ui:Stiffeners in the beam}} | None, one pair over the middle of the column, or two pairs, in line with its flanges or walls |

**What the engineer has to look at.** The strength of the joint is not checked. Neither is what keeps the beam from tipping sideways over the column: its bottom flange is in compression there and needs bracing. The [frame analysis](topic:frame-analysis) takes the beam as one piece over the column, and the column's top as free to turn under it. If your engineer counts on that joint to be rigid, set that end of the column in the analysis.

## A joist seat

Two short angles, back to back with the joist's top chord between them. In the shop they are welded to the chord; on site they are bolted or welded to the beam.

1. Draw the joist's top chord over the beam, or ending on it, with the gap of the seat under it. The chord is a double angle with its flat legs on top, a tee, or a rectangular tube.
2. Select the chords or the beams. Ctrl+A selects the whole model.
3. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Joist seat}}.

The beam is an I-shape, a channel or a rectangular tube. A tube takes a welded seat only. The joist may slope, up to 1 in 2.5: the angles stay level on the beam and the chord crosses them at its slope.

The bolts of a seat are under the joist's chord, so they are tightened from the nut, below the beam's flange.

A double angle is drawn with its flat legs at the bottom. For a top chord, set its {{ui:Rotation (°)}} to 180. The message says so when they are the wrong way up.

| Setting | Meaning |
|---|---|
| {{ui:Seat to the beam}} | Bolted, or welded on site |
| {{ui:Seat angles}} | A new seat takes the smallest angle that reaches from the beam to the chord |
| {{ui:Seat length}} | Along the joist, with its middle over the beam's. Where the joist ends on the beam, the seat ends with it, or {{ui:Seat back from the joist's end}} from it |

DetailCraft compares the seat with the least that SJI 100-2015 asks by the depth of the seat: how far it bears on the beam (Table 5.4-1), and its bolts or its site weld (Table 5.7-1). It says what is short. It does not work out the seat's strength, and it does not design the joist: the joist's maker does.

## On the drawings

Each has a detail on the sheet of site connections: the cap plate from the side and from over it, with its bolts dimensioned, and the seat along the joist and in section. The plate goes with the column's assembly, the stiffeners with the beam's, and the seat with the joist's.
