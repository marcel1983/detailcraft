---
title: Check for clashes
summary: Find members, plates and footings that reach into each other, leaving out the parts a connection means to meet, and go to each clash.
section: tasks
order: 48
keywords: clearance, clash rules, wrench clearance, accepted clash, clash report, duplicates, clash, clash check, collision, interference, overlap, intersect, hard clash, coordination, check model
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

## Check by rules, with other trades

{{ui:Rules and follow-up}}, at the top of the tab, checks by rules and keeps track of each clash. It is the view for a [reference model](topic:reference-models): ducts, pipes, an architect's concrete.

1. Open {{ui:Rules}} to see what is compared with what. Each rule can be turned on or off, changed, deleted or added.
2. Press {{ui:Check now}}. A long check shows how far it is and can be stopped.
3. {{ui:Show}} goes to a clash, with its two pieces in red and blue.
4. Select some and choose {{ui:Reviewed}}, or {{ui:Accept…}} with a reason and a name.

| Rule | Finds |
|---|---|
| {{ui:Must not touch}} | Two pieces that run into each other by more than the millimeters given |
| {{ui:Clear space}} | Two pieces nearer than the distance given, for example 50 mm from steel to a duct |
| {{ui:Room for a wrench}} | A bolt with less free length than the number given behind its head or its nut |
| {{ui:There twice}} | The same piece twice in one place |

A rule can be for all the steel or only its members, plates or stairs; for bolts, anchor rods, footings, concrete and rebar; and for all reference models, one of them, or one type, layer or system of it. To start, 15 rules are on. Clear space to reference models is there and off: turn it on and give your distance. Footings are checked against each other here. In a project whose [beam bars are set beside the column bars](topic:reinforced-concrete#beams-at-the-columns) there is one more, rebar against rebar. It leaves out ties and stirrups against the bars of another element, and the bars that lap in a column or on a footing.

With [generic walls](topic:reinforced-concrete#generic-walls) in the project there are six more, for the group {{ui:Generic walls}}. Three are on: steel, bolts, and room for a wrench. Three are off: anchor rods, footings and concrete, which may well stand in a wall that is there. A project with rules of its own does not get them by itself: press {{ui:Add the generic wall rules}}. {{ui:Causes and proposals}} does not look at generic walls.

With [walls of block or brick](topic:block-walls) there are three more, for the group {{ui:Block and brick walls}}. Two are on: steel, and reference models. Concrete is off, for such a wall stands on it and beside it. A project with rules of its own gets them with {{ui:Add the block wall rules}}. A pipe that runs in a tie-column of a confined wall is said so, in the list, the workbook and the PDF: NTC-Mampostería 2023 does not let one in.

With [sheets, gutters](topic:sheeting) or [steel deck](topic:deck) in the project there are eleven more. Seven are on: sheets against steel, concrete and footings, gutters and downspouts against the same three, and all of them, with the trims, against reference models. Four are off: sheets against bolts and generic walls, and trims against steel and bolts. Where a slab has [pour stops](topic:deck#pour-stops) there are four more: against steel, concrete and footings, on, and against bolts, off.

- A sheet is a clash only when something goes **through** it. Its line says {{ui:goes through the sheet}} in place of a depth.
- The steel that holds the sheets, what only lies against them and the slab over a deck are not told. Nor are steel columns that go up through a deck: the deck is cut round them on site. A concrete column is told. Pour stops go by the same rules: their slab, their deck, their beams and steel columns are not told, and the plates of an edge of bent plate are not told against the slab and the deck that they close. Two of those plates at a corner are told until you cut them to fit.
- Where a duct, a pipe or the bracket of a canopy goes through, cut an opening in the sheets ([Change them](topic:sheeting#change-them)); then it is no clash any more.
- The 5 mm of these rules is our proposal; type your own. The base plate of a door jamb may stand up to 25 mm over the foot of a wall sheet, where the sheet is cut on site; this too is our proposal. A thing thinner than 10 mm that lies in the plane of a sheet is not seen.
- A project with rules of its own does not get them by itself: press {{ui:Add the sheet rules}}. The same button adds those of the pour stops. {{ui:Causes and proposals}} does not look at sheets.

Distances are measured between the solids, not between boxes around them. A pipe that passes between the flanges of a beam is not a clash.

### The state of a clash

A clash is {{ui:New}}, {{ui:Reviewed}}, {{ui:Accepted}} or {{ui:Solved}}. States are saved in the model. An accepted clash does not come back as new unless one of its pieces was changed or moved; then it is new again, says so, and keeps the reason it was accepted for. A clash that is no longer found becomes solved. One whose rule is off, or whose reference model is hidden or was not given, keeps its state and is counted apart: it was not checked.

### Give it to others

- **Excel**: a row for each clash, with its state, distance, grid place, coordinates and the ids of its two pieces in their IFC files; and a sheet with what was checked.
- **PDF**: the rules, what was not checked, and each clash with a picture (the first 200).
- {{ui:Picture}}: one clash as a JPEG.

They hold the clashes you selected, or else all that are shown.

### What was not checked

The end of the list says what each rule compared and what no rule in use compares. Read it before you say that a job has no clashes. Always left out: anchor rods and rebar against the concrete they are in, welds, shear studs, and room for a wrench at bolts put in one by one.

## Bolts

A bolt is a clash when it goes through steel that has no hole for it, when its hole is smaller than the bolt, or when its head or nut is in the steel: an end plate's nuts against a plate between the column's flanges, for example. Bolts put in one by one, or read from an IFC file, are checked the same way: their nut is taken to sit where the steel around their holes ends. A bolt that stands out less than half its diameter past that steel is taken as threaded in, with no nut. Anchor rods are not checked in this view. Room for the wrench is under [Constructability](topic:constructability).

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

When the clashes were found [by rules](topic:clash-check#check-by-rules-with-other-trades), the button takes the ones you marked, or those in the list, and the issue carries what was decided: {{ui:New}} is {{ui:Open}}, {{ui:Reviewed}} is {{ui:In progress}}, {{ui:Accepted}} is {{ui:Closed}} and {{ui:Solved}} is {{ui:Resolved}}, with the note, the name and the date as an answer. Two clashes of the same two pieces are one issue, with the state of the less settled one. Each line of the list then has a link to its issue. Press the button again after another check: the issues already made are brought up to date, those of solved clashes too.

If somebody sends you a BCF file with clashes reviewed or accepted in another copy of the model, {{ui:Take their states}} appears above the list. It only takes the state of a clash whose two pieces are as they were when it was decided.

## Good to know

- {{ui:Causes and proposals}} does not check footings against each other; the [rules](topic:clash-check#check-by-rules-with-other-trades) do. Two in the same place are also listed in {{ui:Problems}} ([Place footings](topic:footings-and-rebar#change-a-placed-footing)).
- Overlap measures depth into material, so a member run into a column's thin web or flange shows only a few millimeters even when it runs far in.
- Parts are checked as they are cut: copes, ends cut at an angle and the cut-back of a beam at its end plates are taken into account. Round holes are not. A curved member is checked by its real shape, within 0.5 mm of its true curve. When it is rolled only by its rise, its connections are square to the line between its ends, so those plates and bolts are checked against that line, and the notes say so. A bent plate is checked as it is bent, and its bolts in the holes of each leg. Notches, openings and slots are open space. Against [reference models](topic:reference-models) they are checked as they are.
