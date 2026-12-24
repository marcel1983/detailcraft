---
title: Prequalified moment connections for seismic frames
summary: Make the reduced beam section, extended end plate, bolted flange plate and welded flange connections of AISC 358-22, mark the protected zone and the demand critical welds, and check them line by line.
section: tasks
order: 33
keywords: prequalified, seismic, earthquake, AISC 358, AISC 341, special moment frame, SMF, IMF, intermediate moment frame, reduced beam section, RBS, dogbone, radius cut, extended end plate, 4E, 4ES, 8ES, BFP, WUF-W, protected zone, demand critical, panel zone, strong column
---

Some moment frames must bend in an earthquake without breaking at the joints. AISC 358-22 has connections already tested for that, each with its limits. DetailCraft makes six of them, marks them on the drawings, and checks them against that standard and AISC 341-22, line by line.

:::warning
Calculation aid. The engineer of record has to review it. A number that is missing is listed under {{ui:Not checked}}, never as a pass, and no drawing says that a connection is checked.
:::

## The six connections

| Connection | Made from | AISC 358-22 |
|---|---|---|
| {{ui:Reduced beam section (radius cut)}} | {{ui:Weld beam flanges}} | Chapter 5 |
| {{ui:Four bolts, no stiffener (4E)}} | {{ui:End plates}} | Chapter 6 |
| {{ui:Four bolts, stiffened (4ES)}} | {{ui:End plates}} | Chapter 6 |
| {{ui:Eight bolts, stiffened (8ES)}} | {{ui:End plates}} | Chapter 6 |
| {{ui:Bolted flange plates}} | {{ui:Flange plates}} | Chapter 7 |
| {{ui:Welded flanges and welded web}} | {{ui:Weld beam flanges}} | Chapter 8 |

The beam is a level I-shape, square to the **flange** of an I-shape column.

## Make one

1. Select the beam and add its ordinary connection, from the table above. Then select that connection.
2. In {{ui:Properties}}, choose it in {{ui:Prequalified connection (AISC 358)}}. The pieces stay as they are.
3. In {{ui:Strength check, AISC 360-22}}, choose the {{ui:Moment frame}} and type what the engineer gives you: {{ui:Clear span between columns}}, {{ui:Shear of the loads between hinges}}, {{ui:Space between lateral braces}}, {{ui:Column's axial force Pr, the greatest}}, and whether there is a slab with studs.
4. Press {{ui:Set the sizes by the rules}}. It works out plates, bolts, welds, access holes, the radius cut and the column's plates, tries them with the check, and lists everything it changed. {{ui:Undo}} takes it all back in one step.
5. Read the table, {{ui:Not checked}} and {{ui:Assumptions}}. Give the {{ui:Report (PDF)}} to the engineer.

If a row is still over 1, the button names it: a beam with slender flanges or a column that is too light is not mended with plates. Choose another section, or another connection.

The clear span is measured in the model when both ends of the beam are connected to columns. What you type is used instead.

## What the check looks at

- **Limits:** grade, depth, weight and flange thickness of the beam, depth of the column, clear span over depth, slenderness of flanges and webs, space between braces.
- **Geometry:** the radius cut, the plates, the place and size of the bolts, the access holes, the backing bars, the welds that must be complete penetration.
- **Strength:** the moment that the beam's own hinge brings to the column's face, and with it bolts, plates, welds, the column's flange and web, the continuity plates, the panel zone with its doublers, and the ratio of columns to beams.

Each row has its section or equation. These rows need no load case, because the forces come from the beam itself. Load cases you type go on being checked to AISC 360-22 in the same table.

## On the drawings

- **Protected zone:** the length at the beam's end where nothing may be welded, drilled or attached. It is marked on the site detail, the beam's assembly and its part drawing, with a note.
- **DC** in the tail of a weld symbol is a demand critical weld. The notes and the weld list say it too.
- **Welds:** the site detail shows a symbol for each weld of the joint. The assembly drawing shows a symbol for each shop weld; those that are alike share one, with the mark of the plate and how many there are. If one has no clear place, a note says how many are left out: they are in the notes.
- **A beam's web welded to the column:** its bevel, and the side it opens to, are written on the part drawing, the assembly drawing and the notes of the NC file. Cut it by hand or with a machine that bevels.
- {{ui:Problems}} warns of holes, studs or welded pieces of yours inside the protected zone.
- The radius cut is a real cut, in 3D, the weights, IFC and the part drawing with its radius. It goes in the [NC file](topic:nc-export) with the choice for slots and access holes on.

## What is not here

- Tubes, box, cross-shaped and built-up columns; sloped or skewed beams; a beam at the column's web.
- The other connections of AISC 358, many of them proprietary or with castings: they need their owner's data.
- Filler metal, weld tabs, preheat, inspection and tests (AISC 341-22, AWS D1.8). The report says they are not looked at.
- A lateral brace beside the hinge: the check asks for it, but the model does not say whether it is there.
- The slab's own part in the strength, column splices and the frame's base plates.
