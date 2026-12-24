---
title: Bracing gussets
summary: One gusset for the braces that meet at a beam and a column, under a beam (chevron), on a column or on a base plate, set out from a work point, with the forces on its edges.
section: tasks
order: 34
keywords: bracing, vertical bracing, gusset, corner gusset, chevron, v brace, inverted v, base plate gusset, work point, wp, double angle, 2L, back to back angles, tee brace, wt, channel brace, claw angles, slotted tube, hss brace, uniform force method, ufm, eccentric moment, bevel, slope
---

A bracing gusset is one plate for all the braces that meet at a node. DetailCraft sets the plate out from the work point, cuts each brace back until it clears the other members, and joins the plate to the beam, the column or the base plate. The older [brace gusset](topic:brace-gussets) holds one brace on one member; both kinds stay available, and models that have the older one do not change.

## Where it works

| Layout | The gusset stands on |
|---|---|
| Corner | A beam and a column, above or below the beam |
| Chevron | A beam, with one or more braces, under or over it |
| Column | A column, with one or more braces |
| Base | A column and its base plate. Add the [base plate](topic:base-plates) first |

- The column is a wide flange or a tube, with a flange, the web or a wall square to the bracing. The beam is a wide flange, a channel or a rectangular tube with its web in the plane of the bracing.
- All the braces of one gusset lie in one plane.
- What cannot be built is refused, and the message says why. Nothing is moved.

## Add bracing gussets

1. Select the braces. One brace of a node is enough: the others at that node come with it.
2. Choose {{ui:Bracing gusset}} in the {{ui:Connect}} group's {{ui:More}} menu, or type BRACING on the command line.
3. Each free end of the selected braces at a node gets a gusset. Braces that meet at one node share it.

Select a gusset (click the plate) to change its settings. {{ui:Apply to similar (n)}} copies it to nodes like it, and [connection templates](topic:connection-templates) keep its settings for other models.

## The ends of the braces

| Brace | How it is held |
|---|---|
| Angle, channel, flat bar | One face on the gusset, bolted or welded |
| Double angle | One angle on each side of the gusset, bolted or welded, with bolted fillers between them |
| Tee | Its flange on the gusset, bolted at both sides of the stem, or welded |
| Wide flange | Four claw angles on its flanges and two plates on its web, bolted |
| Tube, square, rectangular or round | Slotted over the gusset and welded |

- A brace that is turned the wrong way is refused with the way to turn it.
- {{ui:Brace to the gusset}} chooses {{ui:Bolted}} or {{ui:Welded}} for the shapes that can be either.
- With two or more braces, open {{ui:Own settings}} under {{ui:Each brace}} to give one of them its own bolts, lap or clearance. An empty box has the gusset's own value, shown in gray.
- A weld along the edge of an angle, a tee or a flat bar larger than AISC 360-22 J2.2b allows is reported.
- A tube's lap shorter than the tube is deep is reported, with the shear lag factor U of AISC 360-22 Table D3.1.

### Double angles

To draw one, choose the angle's profile for the brace, then under it {{ui:Angles}}: {{ui:Two, back to back}} (or the long or the short legs back to back, where they differ) and {{ui:Space between them (the gusset)}}. The same two boxes are in the properties of a brace that is already placed.

A double angle is one brace in the model with a profile such as `2L4x4x3/8x1/2`: two catalog angles back to back, the last number being the gap in inches. The gap has to be the thickness of the gusset. Each angle is a part of its own in the lists, drawings, IFC and [NC files](topic:nc-export). {{ui:Fillers in each half of the double angle}} puts bolted plates between them; how many there must be is for the engineer to say.

## The gusset at the column

{{ui:Gusset to the column}} has five ways: {{ui:Welded}}, {{ui:Two angles}}, {{ui:Tab}}, {{ui:End plate}}, or {{ui:Not held: the beam takes it all}}. The braces, with their claw angles and web plates, stop clear of these parts. On a column's web, what is wider than the flat between its flanges is reported, with the room there is. Bolts cannot go through the wall of a tube column: weld the gusset, or use a tab.

The gusset is welded in the shop to the beam or to the column ({{ui:Gusset goes in the shop with}}); a weld to the other one is a field weld and is on the site detail.

The inner corner is clipped by {{ui:Clip at the gusset's inner corner}} (20) to clear the weld between the members. The outer corners are cut square to the braces, and sizes go up to whole steps of {{ui:Round sizes up to}} (5).

## The work point

{{ui:Work point}} is the point the lines of the braces should pass through: the crossing of the {{ui:Center lines}}, the {{ui:Gusset's corner}}, or an offset you type.

- The line is the middle of the brace's steel, also when the brace is drawn by its top or bottom line.
- The braces stay where they are drawn. When a line misses the work point, DetailCraft tells you by how much.
- {{ui:Move the end to the work point}} then moves the brace's end. Its other end stays.
- A line that does not pass through the crossing of the center lines makes a moment. The message gives the distance and, once you type the force, the moment.

## Forces on the edges

Type each brace's {{ui:Force, kN (tension +)}} under {{ui:Each brace}}. The panel then shows the force along and across each edge of the gusset, and its moment:

- At a corner, by the Uniform Force Method of the AISC Manual, Part 13. Special case 1 is used when the brace passes through the gusset's corner, special case 2 when you type {{ui:Force moved from the beam to the column, kN}}, and special case 3 when the gusset is not held at the column.
- At a chevron, by statics, as in AISC Design Guide 29.
- Two braces that meet off the center line of their beam or column, as at a beam drawn at its top of steel, bend that member. A message gives each brace's distance and moment; it is for the member's own design and does not stop the strength check.
- When a tab holds the gusset with its bolts outside the column's flanges, at the column's web, the distance to those bolts counts as the column's half depth (AISC Design Guide 29, special case 4 and Appendix A). The bolts take no moment.
- Two braces in one corner: the method is used for each by itself, and the forces are added.
- On a base plate, the column takes all the upright part of the force and a pair of level forces keeps the balance (Design Guide 29, 4.3). The strength check gives the shear and the moment this puts on the column's foot.

Where the method does not apply, such as a sloped beam or a brace whose line passes neither through the work point nor through the gusset's corner, the panel says so and shows no figures. The figures are an aid for the engineer. The [strength check](topic:connection-checks-aisc) has load cases of its own, which start from these forces; when the two differ, both panels say so.

A gusset made at a column's foot before the column had its base plate stands on the column alone, and a message says so. To weld it to the base plate too, delete it and use {{ui:Bracing gusset}} again.

The holes can be oversize or slotted, and the bolts snug tight, pretensioned or slip critical: see [Oversize and slotted holes in connections](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Drawings

The site detail shows the gusset with its work point (WP), the center lines, each brace's distance from the work point to its end, its slope triangle (out of 1000, or of 12 inches when the drawings are in feet and inches), the sizes, the field bolts and welds, and a section. The gusset is on the assembly drawing of the member it is welded to in the shop, and has its own shop drawing and NC file.

## Convert an older gusset

Select a brace gusset and choose {{ui:Convert to a bracing gusset}}. It is replaced, with those of the other braces of its node, by one plate with the same thickness, bolts and welds. When their settings do not fit one plate, nothing changes and the message says why. One {{ui:Undo}} brings the older ones back.
