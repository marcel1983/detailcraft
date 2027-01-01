---
title: Brace gussets
summary: Connect a brace end to a column or beam with a gusset plate: angles and flat bars bolted, tubes slotted and welded or bolted through a plate in their end.
section: tasks
order: 34
keywords: gusset, gusset plate, brace, bracing, vertical bracing, angle brace, flat bar, strap, hss brace, knife plate, slotted tube, connect
---

A brace gusset is a plate shop-welded to the column (or beam) the brace lands on, in the plane of the brace. DetailCraft cuts the brace back clear of everything at the joint, places and sizes the gusset, and joins the brace to it: an **angle** or a **flat bar** with one line of bolts, a **tube** (square, rectangular or round HSS) slotted over the gusset and welded, or with a plate in its end that is bolted to the gusset.

## Where it works

- The brace's end lies on the line of a column or a beam (within 1 mm), and the brace is not nearly parallel to that line. A column is the support where there is one; otherwise the beam.
- The gusset lies in the plane of the brace and the support's line. An **angle** must have one leg in that plane, and a **flat bar** its face: turn the brace (its {{ui:Rotation (°)}}) until it does. With the angle's legs at 45° to the plane, DetailCraft says so and builds nothing.
- A **round bar** can have a [clevis on its gusset, and a turnbuckle](topic:tie-rods).
- I-shapes, channels, tees and double angles as braces take a [bracing gusset](topic:bracing-gussets).
- On a **tee** support the gusset stands on the outside of the flange or on the side of the stem; on a cold-formed C, on its back only; on a cold-formed Z it is not built. The message says so.

## Add gussets

1. Select one or more braces.
2. Choose {{ui:Gusset}} in the {{ui:Connect}} group's {{ui:More}} menu.
3. Every end of the selected braces that lands on a column or beam and has no gusset gets one.

Select a gusset (click the plate) to change its settings. {{ui:Apply to similar (n)}} copies it to every free brace end with the same brace and support profiles.

## What DetailCraft works out

- **Cut back.** The brace is shortened at that end until its corners clear, by {{ui:Brace clearance}} (25), every member at the joint (beside it, or past its end when the member ends there) and a base plate under the column.
- **Bolts (angles, flats).** {{ui:Bolts}} (3) in one line along the brace, the first {{ui:Bolt end distance}} (40) from the cut end, at {{ui:Bolt pitch}} (75). On an angle they go through the leg in the gusset's plane, {{ui:Bolt gauge}} from the heel (0 = the middle of the leg); on a flat bar on its center line (or off it by the gauge). Bolt grip = the leg or flat + the gusset.
- **The gusset.** A rectangle: from the support's face out past the last bolt by the end distance, and along the support as far as the bolts need. It sits against the back of the angle's leg (or the flat's face). For a tube it runs through the tube's middle, under {{ui:Tube lap on the gusset}} (200) of the tube, with room for the welds. At a web it goes in between the flanges to the web.
- **Joints.** At a column base the gusset is carried down onto the base plate. Where a beam crosses the joint (a brace up into a beam-column corner), the gusset stays under or over the beam. If that leaves the bolts or the lap without their end distance, DetailCraft warns.
- **Welds.** The gusset to its support, both sides. A tube to the gusset, four lines along the lap. A lap shorter than the tube is deep, or past the tube's middle, is reported.

## A tube bolted to its gusset

Set {{ui:Tube's end}} to {{ui:A plate in the tube, bolted to the gusset}}. Then no weld is left for the site:

- A plate is slotted into the tube's end in the shop, as deep as {{ui:Tube lap on the gusset}}, and welded there. It goes through both walls: at {{ui:Plate in the tube: width}} 0 it is as wide as its bolts need, and at least the tube and its welds. Its weld starts at 0, not decided: the drawings show it as PENDING until you enter the engineer's size.
- It stands out of the tube by its bolts: {{ui:Bolts}} rows along the brace, {{ui:Bolts across the brace}} in each, and {{ui:Last bolts to the tube's end}} behind them.
- The gusset lies beside the plate, on either {{ui:Side of the gusset}}, and its corner is cut square to the brace so that it stops short of the tube, by as much as {{ui:Last bolts to the tube's end}} (50) is more than {{ui:Bolt end distance}} (40). With the two equal, it touches the tube.
- The plate belongs to the brace's assembly. The brace's drawing says how to slot the tube.

An imported gusset, or one that two braces share, can stay the plate it is: [Connections from imported joints](topic:imported-joints) bolts the brace to it and leaves its shape alone. DetailCraft then tells you when a bolt is too near the plate's edge or the plate runs into the tube.

## Slots in the tube

A new gusset on a tube cuts the slots in both walls, for the gusset or for the plate in the tube's end. They are real cuts: you see them in the 3D view and on the drawings, with their place, width and depth, and they are in IFC, net weights, part marks and the clash check.

- {{ui:Slots in the tube}}: {{ui:Cut}} or {{ui:Note only}}.
- {{ui:Slot wider than the plate by}} (3): the slot is this much wider than the plate, and ends this far past it.
- {{ui:End of the slot}}: {{ui:Square}} or {{ui:Half circle}}. The half circle starts past the plate, so the plate still fits.

In a model from an older version the tube stays whole and its drawing only has a note. To cut the slots there, select the braces (or nothing, for all of them) and choose {{ui:Cut tube slots}} in the {{ui:Connect}} group's {{ui:More}} menu.

A rectangular tube needs a wall square to the gusset: turned otherwise, it is not cut and DetailCraft says so. It also tells you when a slot runs into the tube's rounded corners. The slots are in the tube's [NC file](topic:nc-export), unless they reach those corners.

## Good to know

- The holes can be oversize or slotted, and the bolts snug tight, pretensioned or slip critical: see [Oversize and slotted holes in connections](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- The gusset belongs to the support's assembly (shop-welded). The brace ships with its holes drilled, and goes to its own NC file.
- The [clash check](topic:clash-check) leaves a brace and its own gusset alone.
- This gusset is not welded to a beam it touches. For one plate on both beam and column, for the braces of a chevron, or for a layout from a work point, use a [bracing gusset](topic:bracing-gussets); a button in the panel converts this one.
- DetailCraft does not design the gusset or the bolts; the warnings are spacing and fit. Their strength is checked when you ask for it, to [AISC 360-22](topic:connection-checks-aisc) or [EN 1993-1-8](topic:connection-checks).
