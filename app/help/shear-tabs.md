---
title: Shear tabs
summary: Bolt a beam's web to a plate shop-welded to a column or to another beam's web, also where the beam comes at an angle in plan or slopes.
section: tasks
order: 31
keywords: beam to beam, girder, secondary beam, infill, extended tab, stiffener, cope, shear tab, single plate, fin plate, simple connection, web connection, skewed, skew, sloped, raked, angled beam, bolted, connect
---

A shear tab (single plate, fin plate) is a plate welded to the column in the shop; on site the beam's web is bolted to it with one vertical row of bolts. DetailCraft places the tab, cuts the beam back clear of the column, drills the holes in the tab and the beam web, adds the bolts and the weld, and warns about edge distances and fit.

## Where it works

- A beam (I-shape or channel) whose end lies on the line of a **vertical** I-shape column, meeting its **flange** or its **web**.
- A beam whose end lies on the line of **another beam** (the girder), between its ends: a level I-shape, web upright, near enough in height for the beam to meet its web. Where a beam end meets both, the column takes it.
- **Square, skewed in plan, or sloped**: the tab follows the beam's web and the beam is cut back so its nearest corner keeps the gap to the column. A beam rising or falling at more than 60° is refused. A tab that would miss the column's flange is not built.

## Add shear tabs

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Shear tabs}} (or choose {{ui:Add shear tabs}} in the {{ui:Properties}} panel).
3. Every free end of the beam that meets a column or a girder gets a tab. Each beam end takes one connection: a shear tab or an end plate.

Select a tab (click it, or a bolt) to see and change its settings. {{ui:Apply to similar}} copies it, as a shear tab, to every joint like it that has no connection yet.

## Settings (mm)

| Setting | Starts at | Meaning |
|---|---|---|
| Plate thickness | 10 | The tab's thickness |
| Plate width | 115 | How far the tab reaches out from the column face, along the beam |
| Bolt diameter, Hole diameter, Bolt grade | 20, 22, A325 | As for end plates |
| Bolt rows, Row pitch | 3, 75 | The bolts in the vertical row |
| Edge distance (top and bottom bolts) | 38 | From the top and bottom bolts to the tab's ends; the tab is (rows − 1) × pitch + 2 × this deep |
| Bolt group raised by | 0 | 0 centers the bolts on the beam depth |
| Gap to the column | 13 | Clear gap between the column and the beam's nearest corner |
| Bolt line from the column face | 65 | Along the beam, from the column face to the bolts |
| Slotted holes in the plate, length | 0 | Overall length of the tab's holes, so the beam can be moved on site; the hole diameter is their width. 0 = round. The beam's holes stay round |
| Slots run | Along the beam | The way those slots run: along the beam, or up and down. Choose a pitch longer than the slot when they run up and down |
| Plate on the beam web | One side | Or the other side |
| Plate raised over its bolts by | 0 | When the bolts are not in the middle of the plate; under 0 lowers it |
| Bolt length | 0 | A length to use as typed, for example 38; 0 works it out |
| Bolt length allowance | 30 | Added to the grip (tab + beam web), only where {{ui:Bolt length}} is {{ui:Grip and allowance}} or the bolt has no table ([Bolt lengths](topic:bolt-lengths)) |
| Fillet weld size | 6 | Both sides of the tab to the column |

## At a girder

When the beam's flange would run into the girder's, choose what gives way in {{ui:At the girder's flange}}:

- {{ui:Longer plate, beam not coped}} (it starts so): the beam stops clear of the girder's flange by the gap, and the plate grows to reach it. The plate width and the bolt line you type are then measured from the flange's edge. The bolts sit farther from the girder's web, which loads the plate and the girder more: have the engineer check it.
- {{ui:Beam coped}}: the plate is as wide as typed, and the beam's flange is cut back at the top, at the bottom, or both, down past the girder's flange and fillet. Level beams only. The bolts are centered on the web that is left.

A beam small enough to pass between the flanges is neither coped nor kept back. The copes follow the girder when it changes size, show on the drawings and go to the NC file. A cope you typed at that corner stays as you typed it.

{{ui:Plate in the girder}} can be {{ui:As deep as its bolts need}} or {{ui:Full depth, as a stiffener}}: the plate then fills the girder between its flanges, with clipped corners at the web's fillets, and narrows to the bolts. The clips and the radius of its inside corners can be typed. Square, level beams only.

## At a column's web

The beam goes in between the column's flanges, up to the gap from the web. With {{ui:The beam stops clear of them}} under {{ui:At the column's flanges}}, it stops outside their tips and the plate grows to reach it, as at a girder. The plate can then be taller inside the column than at the bolts.

## At a tube column

A beam also goes to a vertical tube column, square, rectangular or round. Choose how in {{ui:At the tube column}}:

- {{ui:On the wall}}: the plate is welded to the outside of the wall. On a rectangular tube it must land on the flat of the wall, clear of the rounded corners. A slender wall is warned of (AISC 360-22 Table B4.1a).
- {{ui:Through the tube}}: slots are cut in both walls and the plate goes through, welded at each. {{ui:Plate past the far wall}} says how far it comes out at the back, and {{ui:Slot over the plate, all told}} how much bigger the slot is than the plate. The beam must be level and square to the tube. The slots are real cuts: they are in the drawings of the column.

For two level beams in line on the two sides of one tube, select both (or the column) and choose {{ui:Through-plates}} in the {{ui:Connect}} group's {{ui:More}} menu: they get **one** plate, bolted to both webs. Change that plate at the first of the two joints. Where the two webs are not equally thick, a warning gives the shim to add. Where the beams are not equally deep and the plate would run into a flange, one bolt group is moved so that the plate fits both webs, and the message under the view says from where to where; if no height fits, it says that too. Beams that cross the column the other way cannot have a plate through the same place: the first pair keeps its plate, and the message names the joints left as they were.

The column's assembly drawing gives how far the plate stands out of each wall. A plate that is not square to its column, or stands round a round tube, has its angle there.

On a round tube the plate's end is square, so it stands a little off the wall at one side. A warning says how much when it is over 1.6 mm.

## Two columns of bolts, and an extended tab

- {{ui:Bolt columns in the web}} 2 puts a second column of bolts in the plate and the beam's web. {{ui:Second column of bolts}} can be {{ui:Staggered}}: its bolts then stand between the rows of the first, one fewer. The plate grows to hold them.
- {{ui:Tab extended by}} moves the beam's end and its bolts farther from the support, on a longer plate. An extended tab bends: have it calculated.

## On a doubler

Where a plate is welded to the column's web or flange, give its thickness in {{ui:Plate on the column's face: thickness}}. The tab, and [flange plates](topic:flange-plates) likewise, then start on the plate's face. The beam and the bolts stay where they were. The doubler is a part of its own: add it as a plate.

## Good to know

- The tab is part of the column's assembly (welded in the shop); the beam's assembly has its holes only.
- A skewed or sloped beam is cut further back than a square one so its nearest corner keeps the gap. DetailCraft cuts beams square: the fabricator cuts the end to suit. The tab's edge at the column is drawn square too.
- The strength is checked only when you ask for it, to [AISC 360-22](topic:connection-checks-aisc) or [EN 1993-1-8](topic:connection-checks); the EN check does not run at a girder, at a tube, for two columns of bolts or for an extended tab. Warnings use the project code's minimums for edge distances and pitch, AISC 360-22 or EN 1993-1-8 ([Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)), and say when the tab is deeper than the beam web between its fillets or runs past its flat part, or the bolts sit too close to the beam's cut end.
- With slotted holes the edge distances are checked against the slot's larger minimum: 1.5 hole diameters to EN 1993-1-8 (Table 3.3, e3 and e4), Table J3.5 to AISC 360-22, a slot over 2.5 bolt diameters is pointed out, and the EN connection check does not run. Plate washers over slots are not added: ask for them in your notes when the connection needs them.
- The [clash check](topic:clash-check) leaves a tab and the members it joins out: they are meant to meet.
