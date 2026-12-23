---
title: Check for clashes
summary: Find members, plates and footings that reach into each other, leaving out the parts a connection means to meet, and go to each clash.
section: tasks
order: 48
keywords: clash, clash check, collision, interference, overlap, intersect, hard clash, coordination, check model
---

Open the {{ui:Clashes}} tab under the view and choose {{ui:Check now}}. DetailCraft looks at every pair of parts in the phases shown: steel into steel, steel into a footing, and bolts. What it finds is put together **assembly by assembly** and by cause, the gravest first. Like places are one line, with how many there are. Each line has:

- the two assemblies, by mark, and the parts of them that meet;
- **Overlap (mm)**: how far a point of one part is inside the other, up to the nearest face;
- **Near**: the grid intersection and level it is at, or its coordinates;
- {{ui:Show}}: selects both parts and brings the place to the middle of the view.

The tab's title shows how many clashes the last check found. The check does not run by itself: after you change the model the list says so, and {{ui:Check now}} runs it again.

## Causes and proposals

| Cause | Proposal |
|---|---|
| {{ui:End with no connection}} | Add the shear tab or gusset that is missing, or cut the member back until it is clear |
| {{ui:Braces that cross}} | Move one of them past the other |
| {{ui:Member into member}} | Add the missing connection, where that clears it |
| {{ui:Square end of a sloped beam}} | Cut the end [plumb](topic:end-cuts) |
| {{ui:Bolts}}, {{ui:Plates}}, {{ui:Parts of one connection}}, {{ui:Steel in a footing}} | None: the tab says what to do by hand |

- A proposal is only shown after it was **tried on a copy**: the two assemblies are clear of each other there, and what was cut or moved meets nothing it did not meet before.
- {{ui:Apply}} makes it at every like place; {{ui:Apply these proposals}} makes all of a cause. The check then runs again and tells how many clashes there were and are. It is one undo step.
- A cut back of more than 300 mm is not proposed.
- Nothing is changed until you apply it, and a member with a connection, a plate or a hole at that end, or one welded to another member, is never cut back or moved. For a member that a pipe rack or platform made, DetailCraft first asks whether to detach it ([Plant steel](topic:plant-steel)).
- A proposal clears the steel, no more. **Strength is not looked at.** An end that was cut back still needs its connection, and a new connection starts with sizes that are not a design. Have the engineer approve them.

## Bolts

A bolt is a clash when it goes through steel that has no hole for it, when its hole is smaller than the bolt, or when its head or nut is in the steel: an end plate's nuts against a plate between the column's flanges, for example. Bolts put in one by one, or read from an IFC file, are checked the same way: their nut is taken to sit where the steel around their holes ends. A bolt that stands out less than half its diameter past that steel is taken as threaded in, with no nut. Anchor rods are not checked. Room for the wrench is under [Constructability](topic:constructability).

## What is not a clash

- Parts that only touch: a plate against a flange, a base plate on its footing, two members end to end. **Tolerance (mm)** sets how far two parts may run into each other before it counts (1 mm to start; up to 50).
- The members a connection joins, with each other: the beam and the column of an end plate, the two pieces of a splice. The connection means them to meet. At a [bracing gusset](topic:bracing-gussets) they are checked all the same, because the beam's end is another connection's.
- A gusset in a tube whose slot is only a note on the drawing.
- A base plate's shear lug in the footing under it (it sits in a grout pocket).
- A bolt in its own holes, anchor rods and rebar.
- The parts of one stair, ladder, guard rail or platform with each other.
- Parts in hidden phases. See [Phases](topic:phases).

A brace or beam that runs into a column with no connection between them **is** a clash: that joint still needs a connection. The sample frame's brace shows this: it has no gusset. Select it and choose {{ui:Gusset}} ([Brace gussets](topic:brace-gussets)) and its clashes go.

## Parts of one connection

A connection's plates and angles may touch its members and each other, no more. Where they run into them, as an end plate in the curve between a column's web and flange, or two angles wider than the room between its flanges, the list says {{ui:Parts of one connection}}. Change the connection's sizes until its parts only touch.

## Send clashes to other trades

{{ui:Make issues (BCF)}} beside {{ui:Check now}} makes one issue for each pair of pieces, with its view, to send as a BCF file: [Exchange issues with other trades](topic:coordination-issues).

## Good to know

- Overlap measures depth into material, so a member run into a column's thin web or flange shows only a few millimeters even when it runs far in.
- Parts are checked as they are cut: copes, ends cut at an angle and the cut-back of a beam at its end plates are taken into account. Holes are not. A rolled member is checked as if it were straight, on the line between its ends, and a bent plate as if it were flat: check those by eye.
