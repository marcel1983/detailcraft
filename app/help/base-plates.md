---
title: Add base plates and anchor rods
summary: Put a welded base plate with four anchor rods under a column, set its sizes, and copy it to every similar column.
section: tasks
order: 70
keywords: base plate, baseplate, anchor rods, anchor bolts, holding down bolts, column base, foundation bolts, similar
---

A base plate connection puts a plate under the column, cuts the column short by the plate thickness, welds the two together, and adds four anchor rods through holes in the plate.

:::warning
The sizes are starting values, not a design. Bearing, the plate and the rods are [checked when you ask for it](topic:connection-checks-aisc), and so is [the concrete round the rods](topic:anchors-in-concrete).
:::

## Add a base plate

1. Choose {{ui:Select}} ({{key:V}}) and click a column. It must be vertical.
2. Choose {{ui:Base plate}} in the {{ui:Connect}} group, or {{ui:Add base plate}} in the {{ui:Properties}} panel.
3. The status bar says "Base plate added with four anchor rods." The new connection is selected.

A column can have one base plate. If it already has one, the status bar says "This column already has a base plate."

## Change it

Select the base plate (click the plate or a rod). Under {{ui:Plate, bolts and weld (mm)}}:

| Setting | Default | What it does |
|---|---|---|
| Plate thickness | 25 | The column is shortened by this much |
| Plate length | 450 | Along the column depth |
| Plate width | 400 | Across the column |
| Rod diameter | 20 | Anchor rod size |
| Hole diameter | 33 | Hole in the plate |
| Bolt grade | F1554 Gr 36 | The rod grade, as text |
| Rod spacing (along depth) | 350 | Between rod centers, along the plate length |
| Rod spacing (across) | 300 | Between rod centers, across |
| Rod projection above plate | 100 | From the plate top to the rod top |
| Rod embedment below plate | 450 | From the plate underside down into the concrete |
| Fillet weld size | 8 | All around the column base |
| Plate material | A36 | Text |
| Grout gap | 0 | Space between the top of concrete and the plate underside |
| Stiffeners | None | Pick None, 2 (in line with the web) or 4 (also square to it); see below |
| Stiffener thickness, height | 12, 150 | |
| Shear lug depth | 0 | How far the lug reaches below the plate; 0 = no lug |
| Shear lug thickness, width | 25, 150 | |
| Plate washers | None | On every rod, or none |
| Washer size, thickness | 0, 0 | 0 = the minimum from AISC Design Guide 1 for the rod |

Rod length = embedment + grout gap + plate thickness + projection. With the defaults that is 575 mm.

## Groove welds at the column flanges

By default the column is welded to the plate with fillets all round. On an I-shaped column, {{ui:Flanges: weld}} can instead weld its two flanges with a groove weld, {{ui:Complete penetration (CJP)}} or {{ui:Partial penetration (PJP)}}, with the same settings as an [end plate's](topic:end-plates). The web keeps fillets on both sides, the bevel is cut on the column's flanges, and the column's shop drawing notes it. A column of another shape keeps its fillets all round, with a warning.

## Base details: grout, stiffeners, shear lug, washers

All four are off on a new base plate, and on base plates from models made before DetailCraft 0.4.

- **Grout gap.** The plate sits this far above the top of concrete, and the rods get longer by it. AISC Design Guide 1 (2.10) suggests 1 in. on a finished floor and 1½ to 2 in. on a footing or pier; more for large plates and plates with a shear lug.
- **Stiffeners.** Vertical plates welded to the column and the plate, from the column face out to the plate edge. {{ui:Stiffener height at the plate edge (mm)}} slopes them down toward the edge, and {{ui:Stiffener corner clip (mm)}} clears the weld in the corner. **2** stand in line with the web, beyond each flange; **4** add two square to the web, between the flanges, out to the plate sides. On a tube column they stand at the middle of each face, or two on each with {{ui:Two stiffeners on each wall, apart (mm)}}; round a pipe, {{ui:Stiffeners round the pipe}} spaces any number evenly. Each is welded to the column and the plate on both sides. An angle, tee or cold-formed column has none.
- **Shear lug.** A plate welded all round under the base plate, along the column depth or across it, centered. DetailCraft warns if it is no deeper than the grout gap. {{ui:Pocket clearance round the lug (mm)}} makes the pocket in the footing the base plate is tied to. The [clash check](topic:clash-check) leaves the lug and the footing out.
- **Plate washers.** A square plate washer on each rod, sitting on the base plate, listed in the column's assembly as loose (shipped with the column: Design Guide 1, 2.6). {{ui:Plate washer weld (mm)}} welds them on site. With size and thickness 0, DetailCraft takes the minimum washer from AISC Design Guide 1, 2nd ed., Table 2.3 for the rod; a metric rod takes the next inch size up (an M20 rod gets the 7/8 in. row: 2½ in. × 5/16 in.). The properties panel shows the size used. The washer's hole is the rod diameter + 1/16 in.: that is DetailCraft's choice, the table does not give one. DetailCraft warns when the rods may not stick out far enough for the washer and a nut (projection less than washer thickness + rod diameter).

Design Guide 1, Table 2.3, also recommends the rod hole in the plate: 1-5/16 in. for a ¾ in. rod, 1-9/16 in. for ⅞ in., 1-13/16 in. for 1 in. DetailCraft does not change your hole size.

Warnings also appear when the rod holes are closer than 1.2 × the hole diameter to the plate edge, when the rods fall inside the column outline, or when the plate is smaller than the column. A rod diameter under 1 mm, a hole smaller than its rod, rods closer together than the diameter of a rod or its hole, a fillet weld under 1 mm and a weld whose size is not set are listed too.

## Other rod patterns and round plates

{{ui:Anchor rod pattern}} says where the rods stand:

| Pattern | What to give |
|---|---|
| {{ui:Four rods}} | The two spacings above |
| {{ui:Rows, all filled}} | How many along and across the column, and the two spacings, now from one rod to the next |
| {{ui:Rows, round the outside only}} | The same, without the rods inside |
| {{ui:On a circle}} | How many, the circle's diameter, and the angle of the first one |
| {{ui:Typed one by one}} | Each rod's place under {{ui:Rods and holes by place}}, from the middle of the column |

{{ui:Plate outline}} makes the plate round, with the plate length as its diameter. Grout holes are typed by place too: x, y and diameter. Places are counted seen from above: x along the column's depth and y to the left of x, and angles counter-clockwise from x. It is the same whichever end the column was drawn from. The rod patterns on the drawings show both letters.

A plate over 600 mm wide or with a shear lug without them gets a warning (Design Guide 1).

A rod that runs off the plate, into the column, a stiffener, the shear lug or another rod, or inside a tube, is reported with its place. So are plate washers that overlap. Nothing is moved.

The anchor bolt plan sets the rods out from where they really are. When a base plate has more than the usual four rods, a second sheet, **Anchor rod patterns**, draws each pattern once. It dimensions the rods and the grout holes, and says the leveling, the site weld of the plate washers, and the size and depth of the shear lug's pocket.

## Leveling

{{ui:Leveling}} adds a leveling nut and washer under the plate on each rod, or a thin loose setting plate. Both need room in the grout, and a warning says when there is not enough. The setting plate is set and grouted before the column comes: it is a piece of its own, with its own mark and drawing, and is not on the column's assembly drawing.

The plate's holes for the rods can be slots: type their length in {{ui:Slots for the rods, overall length (0: round)}}, and turn the plate washers on. See [Oversize and slotted holes in connections](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).

## Copy it to similar columns

1. Select the base plate.
2. Choose {{ui:Apply to similar (n)}}, or {{ui:Similar}} in the {{ui:Connect}} group's {{ui:More}} menu.
3. Every vertical column with the same profile that has no base plate and does not stand on another column gets a copy.

## Base plates and footings

A base plate does not need a footing, and DetailCraft never makes one for it. Place footings with {{ui:Footing}}, or [under many columns at once](topic:footings-and-rebar#footings-under-many-columns).

To check one against the other, tie them: choose the footing under {{ui:Stands on}} in the base plate's panel, or use {{ui:Tie base plates to footings}} in the {{ui:Connect}} group's {{ui:More}} menu for all those with exactly one footing under their column. DetailCraft then says when:

- the footing's top is not at the underside of the grout; {{ui:Set the footing under this column}} moves it there when you ask;
- the plate or the pocket runs off the footing, or the rods come out of the bottom or into its cover;
- rods, pocket or plate meet the footing's bars;
- on a [pedestal](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns): its top is not at the grout, the plate runs off it, rods are near its side or outside its ties, or it has too few ties near its top;
- the column or the footing has moved without the other since you tied them. Set the footing under the column, or choose {{ui:Keep the footing where it is}}.

How the concrete holds the rods is checked [when you ask for it](topic:anchors-in-concrete). Bars that cross the pocket are reported, not cut. Plans and elevations show the pocket in its footing; the plan gives its size, its depth and the level of its bottom. Footings with different pockets have different marks, and the footing's concrete volume leaves the pocket out.
