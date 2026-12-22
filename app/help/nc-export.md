---
title: Send NC files to the shop
summary: Export DSTV NC files for every part mark (I-shapes, channels, angles, tees, HSS, plates), zipped, and check them before they reach a machine.
section: tasks
order: 120
keywords: nc, nc1, dstv, cnc, machine, beam line, drill line, plate cutting, export, fabrication, zip
---

DetailCraft writes one DSTV NC file (`.nc1`) per part mark, for I-shapes, channels, angles, tees, rectangular and round HSS, and plates, and zips them together. Beam lines and plate machines read these files to saw, drill and cut.

## Export

1. Clear the {{ui:Problems}} tab first: a connection that could not be built adds no holes.
2. Save the model ({{key:Mod+S}}), so the NC files match a saved model.
3. Choose {{ui:NC files}} in the {{ui:Output}} group.
4. The browser downloads `<name> NC.zip`. The status bar says how many files it holds, and lists any marks it did not write ([What is not written](topic:nc-export#what-is-not-written)).

Inside the zip each file is named by its part mark: `b1.nc1`, `c1.nc1`, `p1.nc1` … The zip is uncompressed and opens with any zip tool.

When the cut list splices pieces, the zip also has a file for each piece to saw, `TR-01.nc1` on, and a table of where each goes ([Splice pieces to buy fewer bars](topic:cut-list#splice-pieces-to-buy-fewer-bars)).

If the model has no parts, the status bar says so.

## What each file contains

- **Header (ST):** the model name as the order, the part mark as drawing and piece, the part's phase, the material grade, the quantity, the profile and its dimensions, mass per meter and paint surface per meter. Saw cuts are square, except at the ends of an I-shape cut at an angle: there the header has the angles of the cut.
- **Outer contours (AK):** the web outline with any copes notched out, and each flange outline shortened where a cope removes it. A plate with an outline of its own has its true contour, and its cutouts as inner contours (IK).
- **Holes (BO):** every hole with its face, position and diameter, including the holes made by connections. A slotted hole has the run and the direction of its slot.
- **Part mark (SI):** the part mark, 10 mm high, on the front face (the web of an I-shape, the face of a plate), where it is on the steel and clear of holes and marked outlines, flagged to turn with the piece. A piece with no such place gets none, and the status bar lists it.
- **Marked outlines (KO):** on an I-shape, where each plate welded to it sits: on the web, front or back, or on the outside of a flange. It is the footprint of a plate that stands on it, such as a stiffener, and the true outline of one that lies flat on it, cut off at the edges of the face. One closed contour each, for the machine to mark. When pieces with the same part mark do not all have their plates at the same places, the one file they share has none of these outlines, and the status bar lists the mark: set those plates from the assembly drawings.

Field by field, with the face and coordinate rules: [NC file fields](topic:nc1-fields).

## What is not written

- Some parts get **no NC file at all**; the status bar lists their marks. They are a tube with slots cut in its walls, a round tube with holes, an angle or a round tube with a cope, a cold-formed C or Z (the file has no place for its lips and bend radius), a part with a hole where its section has no steel (a bottom-flange hole left on a beam that became a tee), and any part other than an I-shape with an end cut at an angle or cut to sit on another tube. Grating has none either: it is bought to size.
- Marked outlines on anything but an I-shape.
- Edge preparations and countersinks go in part as text. A plate's weld edge preparation is written as the standard's angle and distance and as header text; a countersunk hole is a plain hole with a header text line ([Weld edge preparation](topic:weld-preparation)).
- Bends and rolling as shapes: a bent plate is written flat and a rolled member straight, with the bends or the radius as header text.

## Check before machining

DetailCraft's NC files are read back by its own test suite, but they have not been run on your shop's machines.

1. Open the files in your shop's NC viewer or the machine software and compare them with the shop drawings.
2. Check one part of each kind on the machine before running a batch.
3. Check how your software reads the flange y-coordinates and the faces of channels: DetailCraft measures flange y from the behind edge, and lays channels on their back as the standard draws them (see [NC file fields](topic:nc1-fields#faces-and-coordinates)).
