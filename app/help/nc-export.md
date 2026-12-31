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

## Check each file, and choose what a machine takes

In {{ui:Output}} › {{ui:More}} choose {{ui:Check NC files…}}. It opens on the selected part. The list on the left has every part mark: a green dot has its file, a yellow square has something to look at, an empty ring has no file, and the reason is said. A short piece whose slanted ends meet has none either: its outline would cross itself.

- **The picture** is drawn from the text of the file alone, not from the model: the outline of each face, holes, openings, marks, bevels and bend lines. {{ui:Start}} and {{ui:End}} enlarge the ends of a long piece.
- **The list under it** says what the file has, checks its holes and its length against the part, and says what is left to the shop drawing.
- {{ui:Save its DXF}} saves a plate at full size, and {{ui:Save the unrolled tube as DXF}} a round tube, to cut flat or to wrap round it.
- {{ui:Look at another NC file…}} shows a file from another program the same way. Nothing in it enters the model.

{{ui:What this machine takes}} has the choices for one machine. Give it a name and choose {{ui:Keep these choices}}: from then on {{ui:NC files}} writes for that machine too. They are kept on this computer, not in the model.

| Choice | What it does |
|---|---|
| {{ui:Where welded pieces go}} | Not marked, plates on beams and columns (as usual), or every welded piece on every flat face: a column on its base plate, a gusset on a tube |
| {{ui:Marked with}} | Punch or scribe (KO), or powder (PU) |
| {{ui:Part mark on the piece (SI)}} | Turn it off for a machine that cannot mark |
| {{ui:Slots, weld access holes, unrolled round tubes and slanted ends}} | Turned off, those pieces get no file and are listed |
| {{ui:Cold-formed channels and Zs, as a special section (SO)}} | Turned off, they get no file |
| {{ui:Bend lines of bent plates (KA)}} | Off as usual: the bends are words in the header |
| {{ui:Bevels for welds at the ends of beams and tubes}} | Off as usual: they are only on the drawings |
| {{ui:Plain round tubes unrolled too}} | Off as usual: a round tube with nothing cut in it is a rectangle, length by diameter |
| {{ui:One file for}} | Each part mark with its quantity, or each piece with a quantity of 1. With one for each piece, every piece has its own welded pieces marked |
| {{ui:File names}} | A pattern with words in braces, such as `{order}-{mark}`. Two files never get the same name, also when they differ only in capitals; a name that had to be changed is said. When [mark rules](topic:set-mark-rules) give each piece a position number and its part has the mark of its assembly, the file of piece B5/2 is `B5-2.nc1` |

{{ui:As usual}} brings back the files DetailCraft always wrote; {{ui:Everything the format can say}} turns on all that the standard has a place for. Machines do not all read all of it.

## What each file contains

- **Header (ST):** the model name as the order, the part mark as drawing and piece, the part's phase, the material grade, the quantity, the profile and its dimensions, mass per meter and paint surface per meter. Saw cuts are square, except at the ends of an I-shape cut at an angle: there the header has the angles of the cut.
- **Outer contours (AK):** the web outline with any copes notched out, and each flange outline shortened where a cope removes it. A plate with an outline of its own has its true contour, and its cutouts as inner contours (IK). Slots in a rectangular tube are notches and openings of the walls they cut, a weld access hole is part of the web's outline, a radius cut is an arc in the outlines of both flanges (with the choice for slots and access holes on), and an end cut at an angle is in the outlines of every section.
- **Round tubes with holes, slots or shaped ends:** the outside of the tube unrolled, as wide as it is round, with the curve of each end and opening. A header line says where round the tube it is cut open.
- **Cold-formed Cs and Zs:** a special section (code SO) with its shape drawn in the file (PR), its holes, and a plane for each end cut at an angle (SC).
- **Holes (BO):** every hole with its face, position and diameter, including the holes made by connections. A slotted hole has the run and the direction of its slot.
- **Part mark (SI):** the part mark, 10 mm high, on the front face (the web of an I-shape, the face of a plate), where it is on the steel and clear of holes and marked outlines, flagged to turn with the piece. A piece with no such place gets none, and the status bar lists it.
- **Marked outlines (KO):** on an I-shape, where each plate welded to it sits: on the web, front or back, or on the outside of a flange. It is the footprint of a plate that stands on it, such as a stiffener, and the true outline of one that lies flat on it, cut off at the edges of the face. One closed contour each, for the machine to mark. When pieces with the same part mark do not all have their plates at the same places, the one file they share has none of these outlines, and the status bar lists the mark: set those plates from the assembly drawings.

Field by field, with the face and coordinate rules: [NC file fields](topic:nc1-fields).

## What is not written

- Some parts get **no NC file at all**; the status bar lists their marks, and {{ui:Check NC files…}} gives the reason for each. They are a part with a hole where it has no steel (a bottom-flange hole left on a beam that became a tee, or one past the side of a round tube); a tube with a slot that runs into its rounded corners; a cut that stops inside the thickness of a wall, leaves one wall in two parts, or goes through a wall at an angle inside the piece; a plate with an outline of its own and an end cut besides; a cold-formed C or Z with notches or openings; and a rolled tube with cuts or with an end cut to sit on another tube, where the places on the straight bar are not worked out. What is bought has none either: the grating of decks, treads and landings, which comes to size, and parts such as clevises and joists. Their marks are listed in the status bar, here and with the DXF cutting files. Notches on angles, channels, tees and tubes, and cuts that run into each other, are in the outline of each wall.
- A saddle or a slanted end has no bevel through the wall of the tube: the outline is that of the outside.
- Marked outlines on anything but an I-shape, unless you choose {{ui:Every welded piece, on every flat face}}. Nothing is marked on round tubes, on cold-formed sections or on the round corners of a tube.
- Edge preparations and countersinks go in part as text. A plate's weld edge preparation is written as the standard's angle and distance and as header text; a countersunk hole is a plain hole with a header text line ([Weld edge preparation](topic:weld-preparation)).
- Rolling as a shape: a rolled member is written straight, as cut, with its radius as header text, or each run or the figures of its helix. A bent plate is written flat, its bends as header text, and as bend lines (KA) when you choose them.
- A part with a hole that is not wholly on its steel, or a cope that leaves none, typed or read from an IFC file: no NC file, shop drawing or DXF cutting file. One made by a connection or a stair is written as it is and listed in {{ui:Problems}}. See [Holes and copes that are not on the steel](topic:holes-and-copes).

## Check before machining

DetailCraft's NC files are read back by its own test suite and compared with the model, but they have not been run on your shop's machines. **Try each kind of file on the real machine before you rely on it**, above all the newer ones: unrolled tubes, access holes, special sections, bend lines and bevels.

1. Open the files in your shop's NC viewer or the machine software and compare them with the shop drawings.
2. Check one part of each kind on the machine before running a batch.
3. Check how your software reads the flange y-coordinates and the faces of channels: DetailCraft measures flange y from the behind edge, and lays channels on their back as the standard draws them (see [NC file fields](topic:nc1-fields#faces-and-coordinates)).
