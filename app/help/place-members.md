---
title: Place columns, beams and braces
summary: Pick a profile, material and position, then click grid intersections or type them in to place steel members.
section: tasks
order: 40
keywords: column, beam, brace, member, place, profile, material, rotation, position, offset, insert, add by grid
---

Members are placed by clicking: a column on one point, a beam or a brace between two. The points are grid intersections, or ends, middles and other places of the steel, or typed ones: see [Draw off the grid and in a work plane](topic:work-planes). Set up [grids and levels](topic:grids-and-levels) first. Concrete walls and slabs are drawn by clicking too: see [Draw walls, slabs and openings in the view](topic:reinforced-concrete#draw-walls-slabs-and-openings-in-the-view). A wall can then be [trimmed to the beam over it](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

## Choose a tool and its options

1. Choose {{ui:Column}} ({{key:C}}), {{ui:Beam}} ({{key:B}}) or {{ui:Brace}} ({{key:R}}) in the {{ui:Place}} group.
2. The {{ui:Properties}} panel on the right becomes "Place a column" (or beam, or brace) and shows the options for the next member:
   - {{ui:Profile}}: pick from the list. Sizes are grouped by catalog (W shapes, Channels, Angles, tees, HSS, cold-formed C and Z, IPE, HEA, HEB, UB, UC, PFC, EA, UEA, SHS, RHS, CHS, and your Custom profiles). See [Profile catalog](topic:profile-catalog).
   - {{ui:Material}}: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275 or S355.
   - {{ui:Position}}: where the section sits on the line between the two points: {{ui:Top of steel on the line}}, {{ui:Centered on the line}} or {{ui:Bottom on the line}}.
   - {{ui:Rotation (°)}}: turns the section about the member's own axis.
   - {{ui:Up to}} (columns only): {{ui:The next level up}}, or a level name.
3. Below the options, a {{ui:Profile}} box lists the chosen section's dimensions, area, mass per meter and the catalog it comes from.

The defaults are W12x50 in A992 for columns (centered), W16x26 in A992 for beams (top of steel on the line) and HSS6x6x1/4 in A500 Gr C for braces (centered). The options stay set until you change them.

## Place by clicking

### A column

1. Choose {{ui:Plan}} and pick the level the column starts at.
2. Choose {{ui:Column}}.
3. Move the pointer near an intersection. The nearest dot lights up and the status bar names it.
4. Click. The column runs from that level to the next level up (or to the {{ui:Up to}} level). The status bar says, for example, "Column W12x50 at A/1, Level 1 to Level 2."
5. Keep clicking to place more. Press {{key:Esc}} when you are done.

If there is no level above the one you clicked, the status bar says "There is no level above Level 2 for the column to reach. Add a level first."

### A beam

1. Choose {{ui:Plan}} and pick the level of the beam.
2. Choose {{ui:Beam}}.
3. Click the first intersection. The status bar says "From A/1 at Level 2. Now click the other end (Esc cancels)." A dashed line follows the pointer.
4. Click the second intersection. The beam appears.
5. Click again to start the next beam, or press {{key:Esc}}.

{{key:Esc}} after the first click cancels just that point; a second {{key:Esc}} puts the tool away.

### A brace

A brace runs between two intersections at different levels, so it is easiest in {{ui:Elevation}}.

1. Choose {{ui:Elevation}} and pick the grid line the brace is on, lettered or numbered.
2. Choose {{ui:Brace}}.
3. Click the bottom end, then the top end.

For a sloping frame, take a [work plane](topic:work-planes) and choose {{ui:Look at it}}.

:::touch
On a touch screen, tap close to the intersection: a tap picks the nearest dot within a short distance and does nothing if no dot is near. There is no highlight before you tap, so check the status bar message after each tap. One-finger drags turn or pan the view instead of placing.
:::

## Place by grid, without clicking

Every placing tool has an {{ui:Add by grid}} form at the bottom of the {{ui:Properties}} panel. It works with the keyboard alone and does not need the 3D view.

1. Choose the tool, for example {{ui:Beam}}.
2. In {{ui:Add by grid}}, pick {{ui:From grid (letter)}}, {{ui:From grid (number)}} and {{ui:From level}}.
3. Pick {{ui:To grid (letter)}}, {{ui:To grid (number)}} and {{ui:To level}}.
4. Choose {{ui:Add}}.

For a column or a footing the form has one point only: {{ui:Grid (letter)}}, {{ui:Grid (number)}} and {{ui:Level}}.

## Change a member after placing it

1. Press {{key:Esc}} (or choose {{ui:Select}}, {{key:V}}) and click the member.
2. In the {{ui:Properties}} panel, change {{ui:Name}}, {{ui:Profile}}, {{ui:Material}}, {{ui:Position}} or {{ui:Rotation (°)}}.
3. To move it, edit the x, y and z of {{ui:Start}} or {{ui:End}} under {{ui:Ends (x, y, z mm)}}. The grid name of each end shows underneath, or its coordinates when it is off the grid.

Each change is one undo step. Below the fields you see the member's {{ui:Part mark}}, {{ui:Assembly}}, {{ui:Cut length}}, {{ui:Weight}} (gross: holes and copes are not taken off) and which catalog the profile comes from.

To move a selected member you can also drag it, or press {{key:M}} and pick two points. To make more members like it, array it ([Select by window, move, rotate, mirror, change many](topic:select-and-change)), copy and paste it, or duplicate it ({{key:Mod+D}}): see [Copy, paste and duplicate](topic:copy-paste).

## Curve a member (rolled)

1. Select the beam, column or brace.
2. In the {{ui:Properties}} panel, type {{ui:Curve: rise (0 = straight)}}: how far the middle of the member stands off the straight line between its ends, in mm. A positive rise curves it toward the top of its section, a negative one toward the bottom.
3. Choose {{ui:Rolled about}}: {{ui:Strong axis (in the plane of the web)}} or {{ui:Weak axis (in the plane of the flanges)}}.

You can give the curve in two other ways: {{ui:Curve: radius (0 = straight)}}, or {{ui:Curve through a third point (x, y, z)}} and {{ui:Curve through this point}}, which makes the arc through the member's two ends and that point (a member turns about its own line when the point needs it). An arc of more than a half circle is refused.

The member is drawn on its arc in 3D, in plans and in elevations. Its shop drawing shows it straight, at its developed length (measured along its center line), with its holes and copes measured the same way, and then [as rolled](topic:drawings#rolled-members-on-the-drawings), with the radius, the chord, the rise and distances from a string to check it by. The cut list, the weight, the paint area and the NC file use the developed length; the NC file is the straight bar the saw cuts, with the roll in its notes. The radius and the developed length show under the field. The rise must be less than half the member's length.

The clash and constructability checks and the IFC, USD and STEP files take the member on its arc, and so does the [analysis](topic:rolled-member-check). In a member made with this box, holes and copes are measured along that line and the connections at its ends are square to it, so the steel bends a little away from them: check those by hand. The next section offers another way.

## Roll a member in several runs, to a helix, or with ends that follow the curve

Press {{ui:Curve…}} under the member, or with several members selected. A picture and the figures to order it by change as you type, and nothing is changed until {{ui:Apply}}. Choose the {{ui:Shape}}:

- {{ui:One arc}}: type any two of radius, chord, rise, angle and length along the arc. The others are worked out and shown in italics.
- {{ui:Several runs}}: straight runs and bends, one after the other, each going on in the direction the one before ends in. A bend takes its radius and an angle or a length, the axis it is rolled about, and the side that is outside. {{ui:Arc with straight ends}} and {{ui:S curve}} fill in the list for you. {{ui:Its two ends}} says whether the end goes where the runs take it, or both ends stay and one straight run takes what is left.
- {{ui:Helix}}: a stringer or a handrail round a plumb axis. Type the radius in plan to the middle of the section, and two of turn, height, climb and height in a full turn. {{ui:How the section stands}} says which way the web and the toes face. The section is square to the piece everywhere, and its side toward the axis stays level.

Distances are to the middle of the section. When the member was drawn by its top or another line, that line moves to the middle and the steel stays where it was.

With {{ui:Several runs}}, a {{ui:Helix}}, or an arc with {{ui:Ends, holes and connections follow the curve}} ticked:

- Holes, copes, end cuts are measured **along the piece** from its start, as the shop measures them on the bar.
- An end with no connection is cut square to the piece, or to the line between the ends, as you choose in {{ui:Ends cut square to}}. A connection that needs a sloped end, such as a shear tab on an arch, and a plumb or skewed cut of your own, cut it that way. Wherever the cut is not square to the piece, the bar is longer and is trimmed after rolling: its drawings give the angle and what comes off at each corner.
- Connections, splices, base plates and [purlin cleats](topic:purlin-cleats) fit the direction the piece really has where they are. Plates and angles are flat, so when the piece curves more than 2 mm away from them within the connection, the problems list says so and by how much: give it a straight run there, or have the shop fit it.
- It can be trimmed, extended, split and joined along its own line ([Trim, split and join members](topic:select-and-change#trim-split-and-join-members)).
- The clash check, the IFC, USD and STEP files, trucks, lifts and scans take it where it really is, and so does the [analysis](topic:rolled-member-check).

Double angles, plates and beams with camber or shear studs are not rolled this way. A curve that would run into itself, or with an inner side of no length, is refused, and the message says what to change.

**What the shop gets.** The bar as cut, straight, with every place measured along it; each run by where it begins and ends on the bar, with its radius, angle, axis and outside; for a helix, the radius to bend the bar to, the twist over its length and its hand. Left and right hand pieces get different marks. The part and assembly drawings also show it [as rolled](topic:drawings#rolled-members-on-the-drawings), with what to measure to check the curve. The list, the weight and the NC file use the length along the piece.

**Ask your bender.** A bend is marked as tight when the strain at its outer fiber is more than 12 times the strain at yield (AISC Design Guide 33, section 3.2). That is a reason to ask, not a limit: only the bender can say what the machine does with that section, how much extra length it needs at the ends, and whether a helix can be made. The app does not check it.

A model with such a member opens in this version and later ones, and has no copy for 0.10.

## Camber a beam

1. Select the beam, or several.
2. In the {{ui:Properties}} panel, type {{ui:Camber at mid-length (mm, 0 = none)}}: how far the shop bends the beam up at mid-length, before it is loaded. Feet and inches work too, for example 3/4".

Camber is a note for the shop. The beam stays straight in 3D, in the drawings' views, in the cut length and in the NC file. Its part and assembly drawings say it in words, with a small sketch when the sheet has room, and ask for the natural mill camber up (not on cold-formed sections, which have none); the plan writes c = 20 beside the mark. Two beams that differ only in camber get different marks. A beam rolled to a curve cannot have camber as well.

## Put shear studs on a beam

For a composite beam, on an I-shape, a channel or a rectangular tube:

1. Select the beam. In the {{ui:Properties}} panel, under {{ui:Shear studs}}, choose {{ui:Add studs}}.
2. Set the diameter (10, 13, 16, 19, 22 or 25 mm), the height after welding, the rows across the flange and the distance between them.
3. Under {{ui:Set out by}} choose {{ui:A spacing}}, {{ui:A total number}} or {{ui:Zones}}. Zones are written as number x length, one after the other: 12 x 2500; 6 x 3000; 12. The number counts the studs of all rows, and the last zone can go without a length.
4. Set how far the first and the last stud stand from the ends of the steel, and whether they are {{ui:Welded}} {{ui:in the shop}} or {{ui:in the field}}.

To give other beams the same studs, select them all together and choose {{ui:Put the studs of B1 on all the beams}}.

Shop studs belong to the assembly: they are in its views, part list, weight and mark. Field studs are only counted, on the plan and in the bill of materials.

The {{ui:Problems}} tab warns when:

- a stud meets a plate, a bolt, a hole, a cope or another member on the flange. Turn on {{ui:Leave out studs that meet something}} to skip those places, then check that enough studs are left;
- the diameter, the height or a spacing is outside AISC 360-22 sections I8.1 and I8.2, or a stud is closer to the edge of the flange than AWS D1.1:2020 clause 9.4.5 allows, or the flange is thinner than clause 9.2.7 asks for, over the web too. Choose {{ui:Slab over the beam}} so the right limits are used.

DetailCraft does not work out how many studs the beam needs: that number comes from the engineer.

A version of DetailCraft from before camber and shear studs does not open a model that has them, and says it was saved by a newer one. A model without them opens there as before.

## The same member twice

A member placed exactly where the same one already is (the same section between the same ends, also when you clicked the ends the other way round) is not refused: you may want to move it next. But both are counted in the weights, the lists and the exports. After the Column, Beam, Brace and Plate tools, and after pasting, the status bar says "1 member now sits exactly on members already there". {{ui:Problems}} lists the one that comes last in the model until one of the two is moved or deleted, however it was placed.

Only the same section in the same place is found this way. A member of another size, or one that covers only part of the other, is found by the [clash check](topic:clash-check) when you run it. Stairs put twice in one place are not found. Concrete elements are not listed in {{ui:Problems}} for it, but the status bar says so when you copy or paste one onto another.

## Delete a member

Select it and press {{key:Delete}} or {{key:Backspace}}, or choose {{ui:Delete}}. Connections on it go too. {{key:Mod+Z}} brings everything back.

## Things to know

- **Which way a column faces.** At {{ui:Rotation (°)}} 0, a column's flanges face along x, toward the neighboring numbered grid lines. A beam from grid 1 to grid 2 frames into a flange; a beam from A to B frames into the web. [End plates](topic:end-plates) are built on both. If you want those beams on a flange, give the columns a rotation of 90.
- **Beams at a level hang below it** with the default {{ui:Top of steel on the line}}. Choose {{ui:Centered on the line}} if your levels are member centerlines.
- **Columns run level to level.** For a column through two storeys, set {{ui:Up to}} to the higher level.
- **Sloped beams** are allowed (pick ends at different levels). End plates take a slope of up to 30°, [shear tabs](topic:shear-tabs) up to 60°.

Next: [Connect beams to columns with end plates](topic:end-plates).
