---
title: Lay plates out on sheets for cutting
summary: Put the flat plates of the job on your stock sheets by their true shape, move them by hand, keep the remnants, and get a drawing, a DXF and a cutting list of each sheet.
section: tasks
order: 46
keywords: plate nesting, nesting, sheet, plate, cutting, plasma, oxyfuel, laser, waterjet, dxf, kerf, lead-in, remnant, offcut, scrap, stock, gusset, stiffener, engrave, part mark, cutting list, rolling direction, grain
---

The {{ui:Plate nesting}} tab takes the flat plates of the model (plates, gussets, stiffeners, end plates and bent plates laid flat), sorts them by thickness and steel, and lays them on the sheets you have or can buy. Open it with {{ui:Plate nesting…}} in the {{ui:Output}} group's {{ui:More}} menu.

## Set your sheets

Choose {{ui:Plate stock}}, then {{ui:Add a sheet…}}. Give the thickness, the steel, the length and width, how many are {{ui:On hand}}, and whether it {{ui:Can be bought}}. The price is optional. The rolling direction runs along the length.

- For a piece left from earlier work tick {{ui:It is a remnant (used before whole sheets)}}. When it is not a rectangle, type its outline corner by corner, for example `0,0 1500,0 1500,600 700,600 700,1200 0,1200`.
- The stock is your shop's, for all jobs. It is kept in this browser. {{ui:Save to a file}} and {{ui:Open from a file…}} take it to another computer.
- Sheets that another nesting of this job uses, and that are not cut yet, are shown as {{ui:Reserved}}. Other jobs do not know of them until they are cut.

## Lay out

1. Choose {{ui:New nesting…}}.
2. In {{ui:What to lay out}} take the whole job, a phase, a lot, or what you picked in the model. Under {{ui:Choose the plates}} you can leave marks out, or ask that a mark's length runs along the rolling direction.
3. Set the {{ui:Kerf (mm)}}, the steel left {{ui:Between parts (mm)}} and the {{ui:Edge margin (mm)}}. The space between two finished edges is the steel between parts plus one kerf on each side. The space to the edge of the sheet is the margin plus one kerf.
4. Choose the {{ui:Turning}}: none, half turns, quarter turns or any angle. Plates are never turned over.
5. Press {{ui:Lay out}}. You can go on looking at the model, or cancel.

- Small parts go inside the openings of others when that box is ticked.
- A bent plate is turned so that its bend lines cross the rolling direction, unless you take the tick off.
- [Rolled, conical and twisted plates](topic:rolled-and-twisted-plates) are laid out by their flat pattern, with the lines to form them on. The app does not splice them: when one is too long for the sheet, divide it in its form. A pattern that is approximate is named on the sheet: leave stock and trim after forming.
- Remnants are used first, then sheets on hand, then sheets to buy.
- The same plates with the same settings give the same layout. Only when the {{ui:Time limit (s)}} ends the work early can it be different, and then the tab says so.
- A plain layout by boxes is always among those compared, so the result does not buy more than that. It is a good layout, not proved to be the best.
- When the work ends, a second and slower check measures every plate against its neighbors and the edge. If it finds a fault, the layout is not kept.

## Plates that fit nowhere

They are listed under {{ui:Plates without a place}} with the reason: longer than every sheet, no sheet of that thickness and steel, or the sheets are used up. For a plate that is only too long the list says where it could be spliced. Tick {{ui:Lay out a part longer than the sheets in spliced pieces}} to lay the pieces out, marked `p7 (1/2)`, `p7 (2/2)`. The joint and its weld are not in the model: the engineer decides on them.

## Change it by hand

Click a plate on the sheet to pick it; {{key:Shift}} adds more. Drag it, move it with the arrow keys, type its place, turn it with {{ui:Turn 90°}} or by an angle, or send it to another sheet.

- **Red:** it runs into another plate or off the sheet. **Orange:** nearer than you asked.
- {{ui:Fix}} keeps a plate where it is. A plate you move is fixed for you.
- {{ui:Lay out again…}} leaves the fixed plates and the cut sheets alone and places the rest.
- {{ui:Undo}} takes back each step.

## Give it to the shop

- {{ui:Drawings (PDF)}}: a first page with the lists, then one page for each sheet, with the plates numbered in the order of cutting, their marks, a table and the remnants. Each remnant has its size and its corners, measured from the sheet's lower left corner.
- {{ui:DXF of this sheet}} and {{ui:DXF of all sheets}}: full size, in millimeters. Layers:

| Layer | What is on it |
|---|---|
| SHEET | The edge of the sheet. Not to be cut |
| DRILL | Holes that are only marked, up to the size you give |
| HOLES | Round and slotted holes |
| INSIDE | Other openings |
| OUTSIDE | The outlines |
| LEADS | Lead-ins, when you give them a length |
| MARK | The part marks as text to engrave |
| BEND | Bend lines. Not to be cut |
| FORMING | The lines to roll or twist a plate on. Not to be cut |
| REMNANT | The line that cuts off a remnant |
| NOTES | What a person must read, such as edge preparation |

- The contours are written in the order of cutting: a plate's holes and openings before its outline, and the plates inside an opening before that opening. Some cutting programs sort them again.
- The edges are the true ones. Set the kerf in your cutting program.
- {{ui:Lists (Excel)}} and {{ui:Lists (CSV)}}: the sheets, the sheets to buy, every plate with its place, and the weight against the [bill of materials](topic:marks-and-bom).

A sheet with plates that run into each other gets no DXF, and its drawing says that it must not be cut.

## When a sheet is cut

{{ui:Mark as cut…}} keeps the date and the person, takes the sheet from the plate stock and puts its remnants in. It also tells which assemblies now have all their steel cut, and gives those the stage in [Production](topic:production). An assembly with other steel, such as a beam with its end plates, is only listed, unless you say that the other steel is cut too. {{ui:Not cut after all}} takes it back. If you undo it instead, the plate stock is not changed until you press {{ui:Bring the stock up to date}}.

## When the model changes

The tab and the {{ui:Problems}} list name the sheets that are no longer right and say why: a plate is gone, has another shape, thickness, steel or mark. Plates that are new are listed as being on no sheet. Nothing is moved by itself: use {{ui:Lay out again…}}. A cut sheet stays as it was cut.

## What is not made here

- **Machine code** (G-code, ESSI and the like) and cutting speeds. The DXF goes into the program of your table.
- Cuts shared by two plates, bridges between plates, beveled cutting, and plates turned over.
- One plate stock used from several computers at the same time.
- A model with plate nestings is saved in file format 13, which an earlier DetailCraft cannot open. A copy saved with {{ui:Save for 0.10}} goes without them.

Check the DXF in your cutting program before you cut.
