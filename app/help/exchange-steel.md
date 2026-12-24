---
title: Send steel to other programs, and read theirs
summary: Write the model as solids (STEP), as a neutral detailing file (SDNF) or as a structural frame file (CIS/2), and read SDNF and CIS/2 steel into the open model, with every section name shown and checked.
section: tasks
order: 136
keywords: sdnf, sdn, cis/2, cis2, lpm6, step, stp, ap214, solids, export, import, exchange, interoperability, section names, mapping, neutral file
---

Besides [IFC](topic:ifc-export), DetailCraft writes steel in three formats that other programs read, and reads two of them.

| Format | For | Write | Read |
|---|---|---|---|
| STEP (AP214) | Mechanical, plant and machine programs that want solids | Yes | No |
| SDNF 3.0 | Analysis, plant and detailing programs that exchange beams, columns, braces and plates | Yes | Yes, versions 2 and 3 |
| CIS/2 (LPM/6) | Steel programs that exchange assemblies, pieces, holes, bolts and welds | Yes | Yes |

:::warning
These files are made from the published descriptions of the formats and checked here against themselves. Nobody has tried them in your other program: do it with a small model before you count on them.
:::

## Write a file

1. To send some pieces only, select them first.
2. Choose {{ui:Steel for other programs…}} in the {{ui:More}} menu of the {{ui:Output}} group.
3. Pick the format, and the whole model, a phase or the selection. The window says what goes and what stays out.
4. For SDNF and CIS/2, look at the section names. Write the name the other program knows beside each one that differs. DetailCraft remembers it in this browser, also for reading.
5. Choose {{ui:Write file}}. A report says how many pieces were written and what was left out.

### What goes in each

- **STEP**: every piece as a closed solid with its cuts, copes, slots and holes. Flat faces, round holes, tubes and bends are true planes and cylinders, not facets. The tree goes model, assembly mark, piece mark; millimeters; a color for each kind of piece. Bolts with nuts and washers if you tick them. No welds, concrete, reinforcement or shear studs, and no camber.
- **SDNF**: marks, sections, grades, how each piece is turned, plates with their holes. The format has no place for bolts and welds, and holes only in plates. Copes and skewed ends do not go. Curved edges of a plate go as short straight ones.
- **CIS/2**: assemblies with their pieces, holes round and slotted, bolts, and the fillet welds whose side the model knows. Copes, skewed ends, washers, anchor rods and groove welds do not go.

Rolled (curved) members and bent plates go in STEP only, in their true shape: arcs, several runs and helices, with holes, copes and end cuts. SDNF and CIS/2 have straight pieces only; the export says which ones it left out.

## Read a file

1. Drop the file (`.sdn`, `.sdnf`, `.sdf`, or `.stp`, `.step`, `.p21` for CIS/2) on the view, or use {{ui:Open}}. The steel goes into the model that is open; nothing goes in before you say so.
2. Look at the **Sections** table. It has every section name of the file and what it is here:
   - *Same name*: nothing to do.
   - *Same sizes written another way*, such as TS4X4X0.25 for HSS4x4x1/4: say yes, or the pieces stay out.
   - *Not in the catalog*: choose a section, or make one with the sizes in the file when it states them. Until then the pieces stay out.

   A section is never exchanged for another one by itself, and sizes in the file that are not those of the catalog are shown.
3. Look at the drawing of what will be placed: in 3D, in plan and from two sides, with the model in gray.
4. Move the steel by X, Y and Z if its origin is another one, and pick the phase.
5. Read what was not understood, and choose **Place … pieces**. It is one step of undo, and the pieces are selected.

{{ui:Leave out what is already in the model at the same place}} is on to start, so a newer file of the same job adds only what is new. It does not take away or change what the new file no longer has.

### Check after reading

- Count, weight and a few dimensions against the other program.
- Channels, angles and other sections with a left and a right side: no published text says from which end a file looks at them. If their toes point the wrong way, undo, read again and tick {{ui:The file sees sections from the start of the piece (turn on if channels and angles come out reversed)}}.
- Connections. The file's bolts and welds are counted, not read: add the connections here.

## Limits

- Files up to 200 MB; a model holds 20,000 members.
- Not read: loads, grids, curved members, cuts other than holes, and STEP solids.
- Analysis models in CIS/2 are read from node to node: the members are not cut to length.
