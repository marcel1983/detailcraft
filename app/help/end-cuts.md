---
title: Ends cut plumb or at an angle
summary: Cut a member's end plumb, or at an angle in the plane of the web, across the flanges or both at once, and see it in the drawings, the NC file and the IFC file.
section: tasks
order: 46
keywords: saddle cut, fish mouth, tube to tube, pipe template, pipe cope, tube notch, template, end cut, plumb cut, bevel cut, skew cut, angle cut, compound cut, miter, mitre, saw cut, sloped beam, rafter, cope
---

An end is square unless you, or a connection, say otherwise.

## Cut an end

1. Select a beam, a column or a brace.
2. Under {{ui:End cuts}} in its properties, choose for each end:
   - {{ui:Square}}
   - {{ui:Plumb}}: a vertical face, for a sloped member against a column or a vertical plate. It follows the slope when the member changes.
   - {{ui:At an angle}}: your own angles from square, up to 75°.

## Both ways at once

An end at an angle has two numbers, and both can be used together for a compound cut:

- {{ui:In the web's plane (°)}}: over 0 the top is the shorter side, under 0 the bottom.
- {{ui:Across the flanges (°)}}: over 0 the back is the shorter side, under 0 the front. The back is the upper side of the top view.

A cut only takes steel off. Its longest point stays where the square end was, or {{ui:Cut back more (mm)}} short of it.

## A round tube on a round tube (saddle cut, fish mouth)

A round tube that ends on another round tube is cut to sit on its wall.

1. Draw the tube to the other tube's center line, and select it.
2. Under {{ui:End cuts}}, choose {{ui:Saddle on a round tube (fish mouth)}} for that end. The cut is fitted to the round tube the end is drawn to: its diameter, the angle between the two, which way it runs and how far apart the two center lines pass.
3. Type a {{ui:Gap for the weld (mm)}} if you want one. Change any number by hand, or choose {{ui:Fit to the tube it meets}} to take them from the model again after you move a tube.

The numbers are kept on the member, so the cut stays when the other tube is moved or deleted; fit it again then. With no round tube at that end, type the diameter and the angle yourself.

- **3D view and clash check:** the end as it is cut, on both walls of the tube.
- **Shop drawing:** the elevation shows the cut ends, and under it is the **template** of each one: the cut unrolled round the outside of the tube, with its distance from the end of the tube every 15°. 0° is the top of the elevation and 90° the side facing you. Drawn at 1:1 it can be cut out and wrapped round the tube; at any other scale, mark the tube from the figures. A note says what the end sits on and where its shortest point is.
- **Full-size template:** after the tube's shop drawing comes a sheet for each cut end with the template at 1:1, named with the part's mark and T1, T2. A tube whose circumference is wider than the sheet gets several sheets, with a line to tape them together on. Print at 100%, with no fit to page: each sheet has a 100 mm line to check the print by. Cut along the curve and wrap the band round the tube with its straight edge square to it and 0° on top. A cut deeper than the sheet has no full-size template: choose a larger paper in [DetailCraft settings](topic:settings), or mark the tube from the figures.
- The part's length is from long point to long point.
- Warnings: a tube wider than the one it sits on, and a wall that passes beside the other tube because the two are too far apart.

The cut follows the outside of the tube that is cut, and the IFC file has that shape. Two more choices are under the cut:

- {{ui:Cut the hole in that tube}} makes a round hole in the wall of the other tube, under this one. It is a cut of the other tube: it stays there if this tube moves, and is taken off in that tube's own list.
- {{ui:Give the bevel round the cut}} adds a note to the drawing with, every 45° round the tube, the angle between the two walls and how the cut leans through the wall. The [NC file](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections) has the tube unrolled with the curve of the cut and no bevel.

## A round tube on a rectangular tube

Choose {{ui:Flat, on the wall of a rectangular tube}} for the end. The cut is fitted to the wall the tube is drawn to, square or at any slant up to 75°, and has its template, its bevel note and its full-size sheet like a saddle. The tube has to sit on the flat of the wall: one that would hang over the rounded corner is refused. {{ui:Fit to the tube it meets}} fits it again after a tube is moved.

## Where it shows

- **Shop drawing:** the end as it is cut, with each corner's distance from the part's end. With an angle across the flanges there is also a view from above. A note gives both angles and the corners.
- **Assembly drawing:** the same note.
- **NC file (DSTV):** the saw angles in the header, and outlines that follow the cut, on every section. A cold-formed C or Z has a plane for the cut instead.
- **IFC:** goes out as a clipping, and cut ends in a file you bring in come back as these cuts.
- The [clash check](topic:clash-check) sees the end as it is cut, and proposes a plumb cut where a sloped beam's square end runs past its end plate.

## Good to know

- The length of a part is over all, from its longest point. Weights count the part uncut.
- With a plumb end, a shear tab or flange plates keep the same gap over the whole depth of the beam.
- A mitre connection, or an end plate at a skewed beam, cuts the end on its own plane, and that one counts.
- An end welded to an end plate is always cut to meet the plate: an angle you set there is not used, and the problems list says so.
- With a bolted connection at that end (a shear tab, clip angles), its holes are measured to the cut: nearer than 1.2 hole diameters is a warning, on the cut or past it is an error.
- A base plate, or clip angles welded to the web, at an end cut at an angle is an error: the weld has no steel to meet.
- A cut that takes off only one corner is not made this way: use a [cope](topic:holes-and-copes) where it fits.
