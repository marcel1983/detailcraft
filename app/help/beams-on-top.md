---
title: Column cap plate, beam over a column and joist seat
summary: Close the top of a column with a plate, carry a beam over the top of a column on a cap plate, with stiffeners in the beam, and give an open web steel joist its seat on a beam, bolted or welded on site.
section: tasks
order: 32
keywords: cap plate, column cap plate, close the top, post cap, sloped cap, overhang, vent hole, drain hole, beam over column, continuous beam, top of column, stiffeners, joist, open web steel joist, joist seat, bearing seat, SJI, roof, connect
---

Three connections for the top of the steel: a plate on a **column** with nothing over it, a beam that goes on over a **column**, and a **joist** on a beam. Each starts with sizes that fit the pieces. They are a starting point, not a design.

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

## A column with nothing over it

A plate closes the top of a column that carries nothing there: a canopy post, a column to be built on later, a tube that must keep water out. It is welded to the column in the shop.

1. Select one or several columns. Ctrl+A selects the whole model.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Column cap plate}}.

- **Sections:** I-shapes, channels, tees, single and double angles, rectangular and round tubes, and cold-formed Cs and Zs. The column may lean. The plate goes on its upper end, whichever end was drawn first.
- **Where it goes:** where no beam passes over the column, no plate lies on it, and no other connection or column uses that end. The status bar says why a column is left out. A post drawn as a beam or a brace does not count: change its type to column.
- **Size:** you never type it. It is the outline of the column where the plate cuts it, plus {{ui:Overhang each side}}, and it changes with the profile. On an angle, a channel, a tee or a double angle the plate is centered on that outline, not on the column's line.

A new plate is 10 mm thick, with 10 mm of overhang and a 6 mm fillet all round. With 0 of overhang the fillet outside the column has no room, and a warning says so.

| Setting | Meaning |
|---|---|
| {{ui:The drawn end is}} | {{ui:The plate's top face}}: the column is cut under the plate. {{ui:The end of the steel}}: the column ends where you drew it and the plate goes above. On a slope this is measured at the column's line: one side is higher and the other lower. With {{ui:As the column's end cut}} the plate's top, or the steel, is in the plane of the cut, and its highest side is at the drawn end |
| {{ui:Slope of the plate}} | {{ui:Square to the column}}, {{ui:As the column's end cut}} or {{ui:Given here}} |
| {{ui:Vent or drain hole}} | Tubes only: its diameter, and its place from the middle of the tube, along the section's depth and across it. A hole that is not inside the tube is not made |
| {{ui:Bolt holes along the depth}} | Holes for something you will bolt on later, with their spacing and diameter. No bolts are made. A warning says when a hole is near the plate's edge, or over the column or its weld |

### A sloping plate

- **As the column's end cut:** the plate lies in the plane of the [end cut](topic:end-cuts) that the column has at its top, and moves with it when you change the cut.
- **Given here:** type {{ui:Slope from level}}, in degrees or percent, and choose the side it {{ui:Falls toward}}. 0 is a level plate, also on a column that leans. The plate cuts the column. The direction belongs to the model: it turns only when you turn or mirror the column. {{ui:Below the drawn end}} moves the plate down the column.
- **From a beam or a plane:** under {{ui:Take the slope from}}, choose a level or a named plane and {{ui:Use this plane}}, or choose {{ui:A beam I click}} and click it. The top of the plate then lies in that plane or against the underside of that beam. It is taken once: if the beam or the plane moves, take the slope again.

The overhang stays the same on every side, so a plate with a slope is longer, and one that slopes both ways is not a rectangle. More than 60° from square to the column is refused. Over 30° a warning says that an ordinary fillet does not fit the sharp side.

If a beam is later put over the column, the plate stays and a warning says so. At that end, {{ui:Beam over a column}} can then take its place.

**What the engineer has to look at.** No strength is worked out for this plate or its weld.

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

The beam over a column and the joist seat each have a detail on the sheet of site connections: the cap plate from the side and from over it, with its bolts dimensioned, and the seat along the joist and in section. The plate goes with the column's assembly, the stiffeners with the beam's, and the seat with the joist's.

The plate on a column with nothing over it is shop work: it is on the column's assembly sheet, with its weld, and has its own mark, weight and part drawing. On a slope the column's length and end cut are the true ones. Some sections cut at an angle get no NC file, and {{ui:Check NC files…}} says which ([NC files](topic:nc-export)).
