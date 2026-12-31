---
title: Add holes and copes
summary: Type holes into webs, flanges and plates, and cope the flanges at a beam end, measured from the part's cut end.
section: tasks
order: 80
keywords: hole, holes, bolt hole, cope, notch, cut, coping, drill, punch, web hole, flange hole
---

Holes and copes are typed in by position. They belong to the member and move with it.

Holes made by connections (end plates, base plates) are added for you; you do not type those. They are listed as "… holes from connections (edit the connection)".

## Where positions are measured from

- **x** runs along the part from its **cut start**: the start end after any connection has cut it back. So x = 0 is the real end of the steel, not the grid point.
- **y** is measured across the face from the section's center:
   - on the **web**: up (positive) or down from mid-depth;
   - on a **flange** or a **plate**: across the width, from the center line.
- The member's start is the first point you clicked when you placed it. The {{ui:Ends (x, y, z mm)}} rows show which end is which.

## Add a hole

1. Select the member.
2. In the {{ui:Holes}} box of the {{ui:Properties}} panel, pick the {{ui:Face}}: {{ui:Web}}, {{ui:Top flange}} or {{ui:Bottom flange}} (for an I-shape, channel, Z or tube), {{ui:Stem}} or {{ui:Flange}} (for a tee), {{ui:Leg of the elevation (along v)}} or {{ui:Other leg (along u)}} (for an angle), or {{ui:Plate face}} (for a plate). On a round tube, {{ui:Web}} goes through both walls across it and a flange face through the top or bottom wall, as on a rectangular tube.
3. Type {{ui:x along (mm)}}, {{ui:y across (mm)}} and {{ui:Diameter (mm)}}. The form starts at x 100, y 0, diameter 22.
4. For a slotted hole, type its overall length in {{ui:Slot length (mm, 0 = round)}} and choose which way {{ui:The slot runs}}: {{ui:Along the part}} or {{ui:Across it}}. The diameter is then its width, and x and y are its middle. A length not over the diameter leaves the hole round.
5. Choose {{ui:Add hole}}.

The status bar says "Hole added. x is from the cut start; y from the section center (web: up, flange/plate: across)." The hole appears in the list, and in the view as an opening through the face (a dark plug from far away).

A round tube with holes goes to NC [unrolled](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections), each hole where it is round the tube. A hole that passes the side of the tube has no NC file: move it toward the middle.

A slot is written as width x overall length, for example Ø22x55. It is drawn and listed on the assembly and part drawings, counts in the part mark, and goes to the NC, DXF, IFC and KISS files.

To remove a hole, choose the × beside it in the list.

:::note
In the 3D view, holes and slots in the parts near the eye are real openings once the view stands still, and the bolts show in them. Farther away, while the view turns, and on formed plates, they are dark plugs, so a large model stays quick. {{ui:Holes and slots as real openings in 3D}} in [the settings](topic:settings) turns them all into plugs. They are real holes in the NC files, the shop drawings and the IFC export either way.
:::

## Holes and copes that are not on the steel

A hole must lie wholly on the face it is drilled in: inside the ends, inside the depth of the web or the width of the flange or plate, and clear of any cope or cutout. A cope must leave steel behind: it is shallower than the part is deep and shorter than the part is long, counting a cope across from it or at the other end.

- {{ui:Add hole}} adds a hole that runs off and says so; remove it with its ×, or change the section. A diameter over 200 mm adds nothing.
- {{ui:Add cope}} adds nothing for a cope that is too deep or too long, and says the limit.
- The {{ui:Problems}} tab names the part: "a hole is off the end of the part" when the middle of the hole is past an end, "a hole is not wholly on the steel" or "a cope does not fit" otherwise. This also covers a section changed under a hole or a cope.
- Until such a hole or cope of the member itself is put right, one you typed or one read from an IFC file, the part gets no shop drawing, NC file or DXF cutting file. Assembly drawings leave the hole or the cope out and say so in a note.
- A hole or cope made by a connection or a stair is listed too, but the part is still drawn and its files are still written, with the hole where the connection puts it. It happens on a sloped beam: its end is cut square to the slope, and a shear tab's bolts can come over the cut. Put it right before the drawing goes to the shop: for a [shear tab](topic:shear-tabs), make {{ui:Bolt line from the face of the support}} and {{ui:Plate width}} larger by the same amount.

## Add an array of holes

Puts one rectangular pattern of holes on every selected member and plate at once.

1. Select the members and plates (one works too).
2. Under **Array of holes** in the {{ui:Properties}} panel, pick the face. {{ui:Web, or the main face}} takes the web of an I-shape or channel and the face of a plate, so beams and plates can share a pattern.
3. Choose what it is {{ui:Measured from}}: the start, the end or the middle of each part, and type the distance to the first hole.
4. Type how many holes along and their spacing, how many rows across and theirs, and where the middle of the rows is across the face (0 = the center). A Z's flanges run to one side of its web, where 0 is: the form starts at the middle of the flange picked. For slots, type their overall length.
5. Choose {{ui:Add the holes}}.

The holes are ordinary ones: each is in its member's list and can be removed there. A member without that face, or where a hole would fall off the steel, in a cope or an end cut, or into another hole, is left as it is and the status bar says why. Holes already at those places are not added twice.

## Add a cope

Copes are for I-shapes, channels, tees and rectangular tubes: they cut away the top or bottom flange (and that depth of web) at one end, so the member clears another one. On a tube the cut takes its top or bottom wall and that depth of both side walls. Angles, round tubes and cold-formed Cs and Zs are cut with [a notch](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut) instead.

1. Select an I-shape, a channel or a rectangular tube.
2. In the {{ui:Copes}} box, pick {{ui:End}} ({{ui:Start}} or {{ui:End}}) and {{ui:Side}} ({{ui:Top}} or {{ui:Bottom}}).
3. Type {{ui:Length (mm)}} (along the beam from that end) and {{ui:Depth (mm)}} (down from the top, or up from the bottom). The form starts at 100 x 40.
4. For a cut at an angle, type {{ui:Deeper at the inside corner by (mm; 0 = a level cut)}}: how much deeper the cope is at its inside corner than at the end (less than 0: shallower). A sloped beam coped to clear a level girder needs this. The form starts at 0, a level cut.
5. Type {{ui:Inside corner radius (mm)}}: the radius the shop cuts at the cope's inside corner, so it has no sharp notch. The form starts at 13 (½ in.); 0 leaves the corner square. It can be up to 50 mm, and no more than the cope's length or depth.
6. Choose {{ui:Add cope}}.

The view shows the cope cut out of the steel. The list reads, for example, "Top at the start: 100 x 40, R13". Remove it with its ×.

A connection at another beam's web can cope the beam for you: see [Shear tabs](topic:shear-tabs#at-a-girder). Those copes belong to the connection and are not in this list.

The radius is drawn on the shop and assembly drawings, written in the cope's note ("cope 100 x 40, inside corner R13") and in the NC file as an arc of the web's outline, and it counts in the part mark. The 3D view, the clash check and the IFC file show the cope square. Copes made by a connection are square.

A cope cut at an angle is drawn and cut on its slope everywhere: the shop and assembly drawings, the NC file's web outline, the 3D view, the clash check and the IFC file. Its note gives both depths ("cope 300 x 40 at the end, 150 at the corner"), and the angle counts in the part mark.

## Oversize and slotted holes in connections

End plates, splices, the gussets of one brace and of a node, flange plates, moment plates over a girder, the web tabs of moment joints and base plates have their holes as a setting, under {{ui:Plate, bolts and weld (mm)}}:

1. Select the connection and choose {{ui:Bolt tightening}}: {{ui:Snug tight}}, {{ui:Pretensioned}} or {{ui:Slip critical}}.
2. Choose {{ui:Holes}}: {{ui:Standard}}, {{ui:Oversize}}, {{ui:Short slots}} or {{ui:Long slots}}. The sizes are those of AISC 360-22 Table J3.3. Where a connection has bolts at the flanges and at the web, each has its own setting.
3. Choose which piece has them in {{ui:Those holes are in}}. The other piece keeps standard holes.
4. For slots, choose {{ui:Slots run}}: {{ui:Along}}, {{ui:Across}} or {{ui:At an angle}}.

- Oversize holes, and slots that run the way the force goes, need slip critical bolts (J3.3): DetailCraft warns when you have not chosen them, and never changes your choice. At a web plate the way of the force comes from its loads, so there the strength check says it.
- **Washers:** where the code asks for one over the hole, it is added. A long slot in an outside piece gets a loose plate washer for each bolt, with its own mark, and the bolts are made longer.
- **Base plates:** {{ui:Slots for the rods, overall length (0: round)}} needs the plate washers turned on, wide enough to cover the slots.
- The [strength check](topic:connection-checks-aisc) takes the holes into account in bearing, tearout, slip, the net section and block shear. What it does not work out reads not checked.
- The kind of hole, the tightening and the washers are on the assembly drawing or the site detail and in the lists; each slot is on the plate's own drawing and in the NC, DXF, IFC, STEP and KISS files.
- With slip critical bolts, the sheets of both pieces say which faces get no paint, when the project [has that tick](topic:drawings#choose-what-else-the-sheets-say).
- A model that uses these settings is saved in a newer file version, and is refused by {{ui:Save for 0.10}} with the reason.

## How holes and copes affect marks

Two parts get the same part mark only if their holes and copes match within 1 mm, allowing for the part being turned over. Adding a hole to one beam of a group gives it a new mark. See [Mark rules](topic:mark-rules).

## Add a notch, an opening or another cut

For any straight section but a plate: I-shapes, channels, tees, angles, rectangular and round tubes, cold-formed Cs and Zs. Select the member; under {{ui:Notches, openings and other cuts}} in the {{ui:Properties}} panel, choose the kind of cut:

- {{ui:Notch or cope at an end}}: a rectangle off one edge, square or with a radius at its corner. With two depths, its bottom slopes.
- {{ui:Cope at an angle in plan}}: a flange or a leg cut on a slant, with a length at each edge.
- {{ui:Corner cut off}}, {{ui:Opening}} (with corners rounded if you like) and {{ui:Outline by points}}: any closed shape of up to 40 points, seen from the side or from above.
- {{ui:Second flat cut at an end}}: a plane at two angles, besides the end's own cut.

Say how it is seen, and whether it goes through the whole section or takes only one side of it, to a depth you type. The small picture shows the piece as it will be before you add the cut. The list above it takes a cut off again.

A cut is real everywhere: in the 3D view, the clash check, the weights, the shop drawing with a note for each, the IFC, STEP and USD files and the part marks. The [NC file](topic:nc-export#what-is-not-written) has it where the format can say it, and else the piece gets no file, with the reason. A cut that takes nothing, or leaves the piece in two, is listed in [Problems](topic:troubleshooting). The strength checks do not know these cuts: check the section that is left yourself. The check of a connection says "not checked" when one of them is close to it.
