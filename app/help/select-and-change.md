---
title: Select by window, move, rotate, mirror, change many
summary: Drag a window to select, drag selected parts to move them, move, rotate or mirror the selection (or a copy of it), trim, split or join members, or change the profile, material, position or rotation of many members at once.
section: tasks
order: 44
keywords: lasso, fence, freehand selection, drag, drag and drop, move by dragging, snap, window, crossing, box select, drag select, select many, move, rotate, mirror, flip, copy, change many, several members, profile, material, position, rotation, varies, grid line, trim, extend, split, cut in two, cut every 6 m, pieces of one length, stock length, remainder, break, join, merge, select filter, select by properties, group, groups, ungroup
---

Each of these is one undo step: one {{key:Mod+Z}} takes it all back.

## See what is selected

{{ui:Show selection}}, in the {{ui:View}} tab, in {{ui:Edit}} and on the right button, brings what is selected to the middle of the view. A plan or an elevation shows it only where its cut lets it be seen.

In the ribbon layouts the browser lists the views too: 3D, the plan of each level and the elevation of each grid line. A click opens one.

## Select with a window

- In {{ui:Plan}} and {{ui:Elevation}}, drag with the left button from an empty spot. In {{ui:3D}}, hold {{key:Shift}} and drag (a plain drag turns the model).
- Drag **to the right** for a window: it takes what is wholly inside, drawn with a solid edge.
- Drag **to the left** for a crossing window: it takes everything it touches, drawn dashed.
- Hold {{key:Shift}} while you start the drag to add to the selection instead of replacing it.
- A plan or elevation only offers what it shows: parts cut away above the plan, or farther from the elevation's grid line than its [depth](topic:elevation-depth) (1 m unless you set it), are not picked.
- {{key:Esc}} while dragging drops the window.

### Lasso

Choose **Lasso** under {{ui:Dragging to select}} in [DetailCraft settings](topic:settings) and the same drag draws a freehand line instead of a rectangle.

- Its first move sideways decides how it selects: **to the right**, what is wholly inside (solid line); **to the left**, what it touches (dashed).
- Press {{key:Space}} while dragging to switch between inside, touching and **fence**: an open line that takes whatever it crosses (dotted, orange).
- {{key:Shift}} to add and {{key:Esc}} to drop it work as for the window.

:::touch
On a touch screen, one finger pans the plan and elevation as before; select parts by tapping them.
:::

In {{ui:Plan}} and {{ui:Elevation}}, pan with the right or middle button while the {{ui:Select}} tool is on.

### Select by typing

The box at the top left of the view is always there. Click it, or press {{key:Mod+F}}, and type what you are looking for. The pieces light up in the view as you type; {{key:Enter}} selects them.

| Type | Finds |
|---|---|
| `W16x26`, `W16` | That profile, or every W16. `*` stands for anything: `W12*` |
| `B2` | The piece with that part or assembly mark. Capital letters count when two marks differ only in them |
| `A992` | That material |
| `beam`, `footing`, `base plate`, `generic wall` | That kind of piece or connection |
| `level 2`, `phase 2` | What is on that level or in that phase |
| `length > 6000`, `3000-6000` | Pieces of that length, in mm. `length 6m` or `> 6 m` works too |
| `Frame 1`, `group Frame 1` | The pieces of that [group](#groups) |

- Put words side by side to ask for all of them: `column W12 phase 1`. Put a comma between them for any of them: `B1, B2`.
- Under the box is what the model has that fits, with how many pieces. Choose one with {{key:Down}} and {{key:Enter}}, or click it. When a word is both a mark and a material, both are offered; `mark A36` or `material A36` says which.
- {{ui:Select}} takes the pieces found, {{ui:Add}} puts them with what was selected, {{ui:Take away}} takes them out of it, and {{ui:Show}} brings them to the middle of the view.
- The arrow lists your last searches. The star beside the count keeps what you typed as a favorite, in this browser.
- The mark of a plate or an angle that belongs to a connection finds the whole connection, so the count is of connections.
- A beam, a slab or a footing is on the level at its top; a column, a wall or a brace is on the level it starts from. Pieces of a hidden phase are left out unless you ask for that phase.

### Select by properties

Choose {{ui:Select by properties…}} in the {{ui:Edit}} › {{ui:More}} menu to select members by type, profile, material, phase, part or assembly mark, length, whether they are locked, and whether they have a connection, camber or shear studs.

- Fill in only what counts. {{ui:Members that match}} says whether a member must have {{ui:everything filled in}} or {{ui:any one of them}}. The number that match shows as you type.
- In a text box, separate several values with commas; `*` stands for anything. `W12*, HSS4x4*` finds every W12 and every HSS4x4.
- Length is the length as cut; for a rolled member, along its curve. Both limits count.
- {{ui:The members found}} can become the selection, be added to it, be taken out of it, or be the only ones kept of it.
- Members in hidden phases are left out, unless you ask for their phase.

### Groups

A group is a selection saved with a name, of steel, concrete or both. It is saved in the project. It does not join or weld anything, and it changes no mark, list or drawing.

1. Select two or more pieces and choose {{ui:Create group}} in {{ui:Properties}}, in {{ui:Edit}} › {{ui:More}} or in the menu of the right button, or press {{key:Mod+G}}.
2. Type its name in {{ui:Name of the group}}. Until you do, it is called "Group 1", "Group 2" and so on.

| To | Do |
|---|---|
| Select the whole group | Click any of its pieces |
| Select one piece of it | Click that piece again, or hold {{key:Alt}} and click it at once |
| Add the whole group to what is selected, or take it away | {{key:Shift}}+click one of its pieces. On a touch screen, press and hold |
| Put more pieces in it | Select the group and those pieces, then {{ui:Add to group}} |
| Take pieces out | Select them, then {{ui:Take out of group}} |
| End the group | {{ui:Dissolve group}} ({{key:Mod+Shift+G}}). The pieces stay |

- With the group selected, move, copy, rotate, mirror, array, hide and delete work on all of it. A copy of a whole group is another group with the next free name: a copy of "Frame 1" is "Frame 2". Cut and pasted, a whole group keeps its name. A copy of a part of a group is in no group.
- A piece is in one group at most: put in another, it leaves the one it was in, and the status bar says so.
- A window that takes one piece of a group takes all of it. Pieces that are hidden are not selected; the panel says how many, and {{ui:Show them and select all}} brings them back.
- Split a member, a wall or a concrete column of a group and all its pieces stay in the group. Join two pieces and the one that results is in the group of the first, or in that of the other when the first has none. A connection is in no group: it goes with the pieces it joins.
- {{ui:Groups}} in the {{ui:Model}} panel, and the browser of the ribbon layouts, list the groups. In the search box, type the name of a group.
- A project with groups needs this version; one without them is saved as before.

## Drag parts to move them

1. Select the parts first (click, {{key:Shift}}+click or a window).
2. Press on one of the selected parts and drag. The whole selection moves; a dashed outline shows where it goes.
3. Let go to place it. {{key:Esc}} before you let go puts everything back.

- In {{ui:3D}} and {{ui:Plan}} the parts move across the level. Hold {{key:Mod}} while you start the drag in {{ui:3D}} to move them up and down instead.
- In {{ui:Elevation}} they move within the elevation: along the grid line and up and down.
- The part you hold snaps onto a grid intersection or another [place of the steel](topic:work-planes) when its end comes within a few pixels of one (the place lights up and the status bar names it). Elsewhere the move goes in 10 mm steps.
- Pressing on a part that is not selected still turns or pans the view, so a drag never moves something by accident.
- The drag is one undo step, like {{ui:Move}}. Connections follow their members.

### Stretch a member by one end

Select one member: a blue grip shows on each of its ends. Press on a grip and drag to move only that end; the other end stays put. The end moves in the same plane and snaps onto grid intersections the same way as a whole part, and the status bar gives the new length. Holes keep their distance x from the start end and copes stay on their own end, as when you type the ends in {{ui:Properties}}: after you drag the start, check the holes. A welded-on part has no grips: it goes with its main part.

## Change a property on many members

Select two or more members. Under **Change on all of them** in the {{ui:Properties}} panel:

- {{ui:Profile}}, {{ui:Position}}: for the beams, columns and braces among them.
- {{ui:Plate thickness (mm)}} and {{ui:Plate width (mm)}}: for the plates.
- {{ui:Material}} and {{ui:Rotation (°)}}: for all of them.

A field shows **Varies** when the members do not agree. Pick or type a value and every member it applies to takes it; the status bar says how many changed and how many kept their own.

Number fields in the {{ui:Properties}} panel also take a calculation: `2*450`, `4500/3`, `(1200-2*25)/2`, `6-1/2`. A
calculation that cannot be read is refused, and the status bar says where it went wrong.

## Lengths in feet and inches

A length can be typed with its unit, and it is turned into millimeters: feet and inches (`12'-6 1/2"`, `12'6`, `3/4"`,
`6 in`, `3 ft 6 in`) or metric (`450mm`, `45 cm`, `1.2 m`). They mix with a calculation: `(24'-0")/3`, `12'-6" + 300` (a
number with no unit added to a length is millimeters). A number with no unit is read as before. The model stays in
millimeters; the drawings and lists can be in feet and inches ([DetailCraft settings](topic:settings#drawings)).

`24'-6"` is one length: put spaces around the dash to subtract, `24' - 6"` is 23'-6". Type a unit only in a box for a
length: a box for an angle or a count does not refuse it. Boxes that do not take a calculation do not take a unit either and
stay in plain millimeters, such as the spacings in {{ui:Grids}}, {{ui:Levels}} and {{ui:Custom profile}} in the {{ui:Model}}
panel and {{ui:Stock lengths (mm)}} in the cut list.

## Move, rotate or mirror

Select members, footings and concrete elements, together or a single one, then use **Move, rotate, mirror** in the {{ui:Properties}} panel. Connections are not moved on their own: they follow their members. If you move a beam but not its column, the status bar says how many connections now join a moved member to one that stayed, and [Problems](topic:troubleshooting) says if they no longer fit.

Steel and concrete move together, in one step. A concrete beam, column, slab or wall takes its openings, bars, corbels, dapped ends and the bars placed on it by hand with it. Bars read from a file only carry the name of their element: select them too if they must go, or the status bar says how many stayed. If a concrete element cannot be placed where it would go, nothing moves and the status bar says which one and why.

- **Move:** type x, y and z in millimeters and choose {{ui:Move}}. Or choose {{ui:Pick two points}} (or press {{key:M}}): click the point to move from, then the one to move to, or [type it](topic:work-planes). A dashed outline follows the pointer.
- **Rotate in plan:** type the angle (counter-clockwise, seen from above) and choose what to turn about: the selection's middle, or a grid intersection. Columns turn with the frame.
- **Rotate about a line (tip up, lay down):** to turn steel about a line that is not vertical. Type the angle and choose the line: along x or along y through the selection's middle at its lowest level, or {{ui:Through two points}} that you type in millimeters. The angle follows the right-hand rule about the line (from the first point to the second; along +x or +y). A frame drawn standing can be laid flat with 90 or -90, and a truss drawn flat can be stood up. Sections turn with their members. Concrete, footings and stairs cannot lean, so they stay where they are and the status bar says how many. Connections follow their members, but most need a vertical column or a level beam: [Problems](topic:troubleshooting) says which no longer fit.
- **Mirror:** choose a grid line, a [work plane](topic:work-planes) that has a name, a level, or {{ui:A plane through three points}} that you type. In a plane that is not upright only steel is mirrored; concrete, footings and stairs stay where they are, and the status bar says how many. The mirror image is the same profile turned the other way: an I-shape keeps its flanges, a channel faces the other way (its top and bottom swap), and holes and copes go with the part. A mirrored wall or beam keeps its start, and its bars, laps and mesh change sides with it. If the laps or bars of a slab are set by distances from one side in both directions, those distances start at the opposite side afterwards: the status bar names the slab, so check it.
- Tick **Keep the original (make a copy)** to leave the selection where it is and move, rotate or mirror a copy. Its connections come along when {{ui:Copy end plates and base plates with their members}} is on in [DetailCraft settings](topic:settings).

Rotating in plan turns about a vertical line, and a grid line's mirror is upright, so levels stay level and footings stay upright.

## Array a selection

**Array (copies at equal steps)**, under **Move, rotate, mirror** in the {{ui:Properties}} panel, makes several copies of the selection in one go. The original stays where it is.

1. Type the number of **Copies** (1 to 100).
2. Choose how they are spread:
   - **In a line:** type the step in x, y and z in millimeters. Each copy is one step on from the one before, so 4 copies at a step of 6000 in y fill the next four bays.
   - **Turning in plan:** type the angle between copies and choose what they turn about: the selection's middle or a grid intersection. All the copies together must turn less than a full circle; 3 copies at 90° make four in a ring with the original.
   - **In two directions:** type the step of the first row, {{ui:More rows}} and the step from row to row. 2 copies and 1 more row make a field of 3 by 2 with the original.
   - **Along a member:** type the spacing, or 0 to spread them evenly to its end, and tick {{ui:Turn in plan with it}} to turn each copy as the member turns. Choose {{ui:Make copies}} and click the member to follow, straight or rolled. Copies stay upright.
3. Choose {{ui:Make copies}}.

Concrete elements are repeated with everything on them, and the copies keep the name you typed. A project holds at most 50 corbels and 50 dapped ends; when the copies would go over it, none is made.

The copies are selected afterwards, and {{key:Ctrl}}+{{key:Z}} takes them all back in one step. Their connections come along when {{ui:Copy end plates and base plates with their members}} is on in [DetailCraft settings](topic:settings), and copies of the same parts get the same part marks.

## Trim, split and join members

These are in **Trim, split, join, holes** in the {{ui:Properties}} panel of one or several selected members, and in the {{ui:Edit}} › {{ui:More}} menu. What is on a member stays where it is in the model, on the piece it sits on: holes, copes, end cuts, connections, parts welded to it, shear studs, and the loads and end rules of the [frame analysis](topic:frame-analysis).

### Trim or extend

One end of each selected member moves along the member's own line to where it meets something.

1. In {{ui:To}}, choose the face or the centerline of a member, a level or a grid line. At the face, a beam stops at the first steel it runs into: a column's flange, or its web between the flanges.
2. In {{ui:Which end}}, leave {{ui:The nearest}} or choose the start or the end.
3. Type a gap to leave, if any. Tick **Cut the end along it** to cut a member that comes in at an angle parallel to what it meets, instead of square.
4. Choose {{ui:Trim or extend}}. If you chose a member to click, click it in the view; {{key:Esc}} cancels.

To add an end plate, a shear tab or another connection at that end, trim to the centerline, not to the face. The connection looks for the other member's line, and cuts the beam to the face itself.

Holes and loads on steel that is cut off go with it, and the status bar counts them. For an end with a connection on it, choose under {{ui:A connection on that end}}: {{ui:Stop and tell me}} (as it starts), {{ui:Keep it, if it still fits}}, or {{ui:Take it off}}. A connection is kept only where it can still be built after the trim; if not, nothing changes and the status bar says why. A base plate follows the foot of its column. A cope or an end cut goes with the end it is on.

With one concrete wall selected, and nothing else, {{ui:Trim or extend…}} takes the top of the wall to the underside of a beam or to a plane: see [Trim a wall to a beam or plane](topic:reinforced-concrete#trim-a-wall-to-a-beam-or-plane).

### Split

Choose where: at a distance from the start or the end, into equal pieces, every given length, where another member crosses, at a grid point you click, at a point you type, or at a level or grid line. The cut is square to the member. {{ui:Gap between pieces (mm)}} is opened evenly about each cut, and equal pieces stay equal. The pieces are separate parts: add a [splice](topic:splices) to connect them.

**Every given length.** Use it when a member is longer than the steel you buy or can carry.

1. Select one or several members. Under {{ui:Where}} choose {{ui:Every given length}}.
2. Type the {{ui:Length of each piece (mm)}}, and the gap if you want one.
3. In {{ui:The remainder goes}} choose {{ui:At the end}}, {{ui:At the start}} or {{ui:Shared equally at both ends}}. The view marks **Start** and **End** on each member, and every cut.
4. Read what each member becomes, then choose {{ui:Split}}.

A beam of 14400 mm cut every 6000 gives, from start to end:

| The remainder goes | Pieces |
|---|---|
| At the end | 2 × 6000 + 2400 |
| At the start | 2400 + 2 × 6000 |
| Shared equally at both ends | 1200 + 2 × 6000 + 1200 |

- The lengths are of the steel itself, not of the line you drew. A beam that begins behind an end plate gives real pieces of 6000 mm. The distances in the other choices are measured on the drawn line.
- If the length fits a whole number of times, there is no remainder. A gap counts: it is taken from the remainder.
- Each member is cut from its own start. Two beams drawn in opposite directions have the remainder at opposite sides of the building, so look at the marks.
- A piece shorter than the member is deep is made, but the form points it out.
- A member that is no longer than the length you type stays whole. So does one with a remainder under 10 mm, or with a cut that would meet a hole, a connection or anything else in the list below. The form names it and says why, with the distance of the cut from the start, and so does the status bar afterwards. The program does not move a cut by itself: change the length or the place of the remainder.
- One member gives up to 100 pieces, and one split up to 2000. The marks show with up to 20 members selected; with more than 200 the form does not list them.

Concrete columns are split the same way: see [Split concrete columns](topic:reinforced-concrete#split-concrete-columns). Concrete beams are not split.

With one concrete wall selected, and nothing else, {{ui:Split…}} divides it where you click: see [Divide a wall](topic:reinforced-concrete#divide-a-wall).

A split is refused where it would run through a hole, a cope, an end cut, a connection or a welded part. In the [frame analysis](topic:frame-analysis), a split without a gap holds the cut ends rigid where the settings make free ends of that kind pins, so the member carries as it did. A model with no analysis settings yet has nowhere to keep that: set those ends to rigid when you make them, or the pieces are pinned at the cut (braces are, unless you change it).

### Join into one

Select members that lie end to end in one line, at most 50 mm apart, with the same type, profile, material, phase and section orientation. {{ui:Join into one}} makes them one member and removes the splice between them. Any other connection, a cope or an end cut at the joint must be removed first. If only one of them has weld settings of its own, the joined member keeps them; if theirs differ, make them the same first.

### Camber and shear studs

- **Shear studs** stay at their places on the steel. After a split, each piece has the studs that stood on it; its layout under {{ui:Shear studs}} is written again to say so. A stud at the cut, or on steel cut off, is removed, and the status bar says how many. A length added by extending or by joining has none.
- **Camber** is for the whole beam, so the status bar always asks you to check it. A trim leaves it as you gave it. After a split, each piece keeps the curve the steel had: half the beam has a quarter of the camber, and a piece that would have less than 0.5 mm has none. Joining the pieces brings the beam's camber back.
- Two beams whose cambers are not one curve, or whose studs differ in size, rows, slab or where they are welded, are not joined: the status bar says what to make the same.

### When something cannot be done

With several members selected, those that cannot be changed are left as they are, and the status bar gives the reason. Locked members and formed plates are not trimmed, split or joined. Tapered beams and bent plates are, square to their line, and a bend that the cut would run through stops it. A plate with its own outline is cut along the line, at any angle; it can be cut back but not made longer, and two such plates join where they share one whole straight edge. A rolled member is, along its own line, when it has several runs or a helix or its ends follow the curve; one rolled only by its rise is not, until you tick {{ui:Ends, holes and connections follow the curve}} in {{ui:Curve…}}. Rolled pieces join where one goes on smoothly from the other, and two helices when they are parts of one. Each command is one undo step. For a pattern of holes on many members, see [Add holes and copes](topic:holes-and-copes#add-an-array-of-holes).

## Lock parts and assemblies

Lock the members you are done with, so that nothing changes them by mistake while you work on the rest of the model. Select them and choose {{ui:Lock}} in the {{ui:Edit}} › {{ui:More}} menu, or {{ui:Lock}} at the end of a member's {{ui:Properties}}.

- A locked member cannot be moved, stretched, reshaped, cut, drilled, renamed, moved to another phase or deleted. Neither can the parts welded to it: lock an assembly's main member to lock the whole assembly.
- No connection to it can be added, changed or deleted, because a connection's plates, holes and bolts are on its members.
- An edit that would change something locked is refused whole, and the status bar says so. Deleting a locked column together with a free beam deletes neither.
- Its {{ui:Properties}} say it is locked and show {{ui:Unlock}}. For a part welded to a locked member they show {{ui:Unlock the assembly}}. {{ui:Unlock}} in the {{ui:Edit}} › {{ui:More}} menu unlocks the members selected. Its shop drawing can still be opened: that changes nothing.
- The lock is kept in the saved file. A copy of a locked member is not locked. {{key:Ctrl}}+{{key:Z}} undoes a lock like any other edit.
- A lock does not freeze marks, quantities or drawings. For what already goes to the shop, use [Send to production](topic:send-to-production).
