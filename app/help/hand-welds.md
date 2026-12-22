---
title: Weld two parts by hand
summary: Put a weld on an edge or a line where two parts touch, set its type, size, sides and spacing, and see it in 3D, on the drawings, in the weld list and in the IFC file.
section: tasks
order: 43
keywords: weld, hand weld, weld two parts, fillet, groove, CJP, PJP, plug weld, slot weld, flare bevel, intermittent, staggered, pitch, site weld, field weld, all around, weld symbol, weld length, IfcFastener
---

Connections bring their own welds. For everything else, such as a plate you placed yourself, put the weld on the two parts by hand. The weld belongs to the parts: when they move or change size, its place and length follow.

## Put a weld on two parts

1. Choose {{ui:Weld on two parts}} in the {{ui:Place}} group's {{ui:More}} menu. If the two parts are already selected, go to step 4.
2. Click the first part.
3. Click the part it is welded to. The lines where the two touch turn green, each with its number in the list.
4. Set the weld in the panel.
5. Click the line to weld, in the view or in the list. On an edge that touches on both faces, the face you click is the near side of the weld.

To weld only a stretch, or along a line that is not an edge, tick {{ui:Draw the line by two points}} and click where the weld starts and ends. The points snap to the corners of the two parts and to the lines where they touch.

{{ui:Go on with another weld}} keeps the tool on after each one. Escape goes back one step.

## What you can set

- {{ui:Type}}: fillet, full or partial penetration groove, plug or slot, or flare-bevel groove.
- {{ui:Side}}: the side you clicked, the other one, both, or both staggered. A fillet on both sides can have another size on the far side. A line on the edge of a rolled section or a tube has one side only: put another weld on the other line.
- {{ui:Length of each weld (0 = continuous)}} and {{ui:Pitch, center to center (mm)}} make the weld intermittent.
- {{ui:Made on site}}: the weld is made at the site. It then goes on the field connections sheet, not on the assembly drawing.
- {{ui:All around}} and {{ui:Words in the tail}} go on the symbol. A weld around a whole outline is always marked all around.

Click a weld in the view, or in the {{ui:Welds}} tab, to change or delete it. {{ui:Starts at (mm along the edge)}} and {{ui:Ends at (mm along the edge)}} set a stretch of its edge.

## When its place is gone

A weld is never moved to another edge. When its edge is cut away, the parts no longer touch, or the weld runs past an end of its edge, the weld is kept but not made: it has no length and no weight, and it is listed as a problem in the {{ui:Problems}} and {{ui:Welds}} tabs. Select it and press {{ui:Choose its place again}}, or delete it. When a part is deleted, its welds go with it; undo brings both back.

A shop weld between two different assemblies is a problem too: mark it as made on site, or weld the parts into one assembly. A part already welded by hand to the main part gets no other weld then. If it has one, set {{ui:Weld to the main part, both sides (mm, 0 = none)}} to 0 in its properties.

## Where it shows

- **Assembly drawings and part drawings:** its symbol, with the arrow at the weld, and a line in the notes. A site weld has a detail on the field connections sheet.
- **Marks:** two assemblies share a mark only if their hand-made welds are the same and in the same places. A model without such welds keeps its marks.
- **[Weld list](topic:weld-list):** one line each, with more columns for the weld's number, line, sides, far size, increment, pitch, and shop or site. The length counts both sides, less the gaps of an intermittent weld. The weld metal is worked out from it; that of a flare-bevel groove is not.
- **IFC:** an IfcFastener of type WELD along the line, tied to the two parts. DetailCraft reads its own welds back; those of other programs are counted in the import report, not made.
- **Copy, mirror, split and join:** a weld is copied when both its parts are. A cut through a weld is refused.

## Limits

- Lines are found on plates and straight members, and on the edges of the slots in a tube, each side of a slot in each wall by itself. A part bent on a press brake or a rolled member has no lines of its own; pick the edge of the part welded to it.
- DetailCraft does not check the strength or the least size of these welds.
- The symbols follow the AWS form as the AISC Manual shows it (Table 8-2). Staggered welds are not in that table: check their symbol, and any your own standard draws another way, before you issue the drawings.
