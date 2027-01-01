---
title: Connect beams to columns with end plates
summary: Add bolted end plates where a beam meets a column flange or web, set the plate, bolts and weld, and copy the connection to every similar joint.
section: tasks
order: 60
keywords: end plate, endplate, moment connection, bolted connection, joint, bolts, weld, extended end plate, flush, similar, copy connection, component
---

An end plate connection welds a plate to the beam end and bolts it to the column flange or web. DetailCraft places the plate, cuts the beam back, drills matching holes in the plate and the column flange, adds the bolts and the weld, and checks edge distances and spacing.

:::warning
DetailCraft does not design connections. The settings are starting values for you to change; their strength is worked out in the [strength check](topic:connection-checks-aisc), once it has the forces. The edge and spacing warnings use the minimums of the project's code, AISC 360-22 or EN 1993-1-8 ([Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)).
:::

## What it can connect

- An upright I-shape beam (rotation 0), level or sloping up to 30°. The plate stands plumb on the column, its bolts are level, and a sloped beam is cut plumb on it.
- Into the **flange** or the **web** of a **vertical** I-shape column. A beam at an angle in plan also works: the plate lies flat on the flange or the web, whichever the beam is nearer to square to, with its bolts centered where the beam lands, and the beam's end is cut to it.
- The beam end must sit on the column's line, between the column's bottom and top.

A beam may slope and also meet the column at an angle in plan. The plate stands plumb and flat on the column, the beam's end is cut to it both ways, and the flanges are welded with fillets, not groove welds. A square or rectangular tube column takes [a plate on the beam's web](topic:end-plates#to-a-tube-column). Beams that are not I-shapes are refused with a reason: use [shear tabs](topic:shear-tabs) for those; for a simple bolted joint to a square beam, see [Clip angles](topic:clip-angles). On a web the plate and the beam flanges must fit between the column flanges; DetailCraft warns when they do not.

:::tip
At rotation 0 a column's flanges face along the numbered grid direction (x). A beam running from A to B meets the web, and gets an end plate on the web.
:::

## Add end plates to a beam

1. Choose {{ui:Select}} ({{key:V}}) and click the beam.
2. Choose {{ui:End plates}} in the {{ui:Connect}} group, or {{ui:Add end plates}} in the {{ui:Properties}} panel.
3. Every free end of the beam that meets a column gets a plate. The status bar says "2 end plates added. Select one to change its plate, bolts and weld; Similar copies it to joints like it."
4. The first new end plate is selected and its settings are in the {{ui:Properties}} panel.

If nothing happens, read the status bar:

- "This beam does not end on a column line or square on another beam's web. End plates go there."
- "Both ends already have connections."

## Connect one node at a time

Each end of a beam has its own connection, so the two ends can differ. Select the beam alone to see its two ends, or the beam and one column to see only the node where they meet. {{ui:Properties}} then starts with {{ui:Connections at each node}}: at each node, a list with only the connections that fit those two shapes and the way they meet.

1. Choose one in the list and press {{ui:Connect}}. It is added at that node and nowhere else.
2. A node that has a connection shows its name, with {{ui:Edit}} for its settings, and a list to change it for another one.

A column by itself offers what goes on the column alone: a base plate at its foot, or a cap plate where a beam runs over its head. Two beams or two columns in line offer a splice. The buttons that do not go with what is selected are off.

In the view, a box is drawn around each connection. **Double-click in the box** to open that connection's settings. {{ui:Connection boxes}}, beside {{ui:Fit}}, hides the boxes and shows them again.

## Change the plate, bolts and weld

Click the end plate (or one of its bolts) to select the connection. Under {{ui:Plate, bolts and weld (mm)}}:

| Setting | Default | What it does |
|---|---|---|
| Plate thickness | 20 | The plate's thickness; also how far the beam is cut back past the flange |
| Plate width | 180 | Across the joint |
| Extension above beam | 0 | Above the top flange; above 0 makes an extended end plate |
| Extension below beam | 0 | Below the bottom flange |
| Bolt diameter | 20 | Nominal bolt size |
| Hole diameter | 22 | Your clearance hole in the plate and the column flange |
| Bolt grade | A325 | Text; printed in the bill of materials |
| Bolt rows | 4 | Rows of two bolts, centered on the plate height |
| Row pitch | 75 | Vertical spacing between rows |
| Gauge | 100 | Horizontal spacing between the two bolts of a row |
| Space between the two halves of the rows | 0 | 0 spaces the rows evenly. Typed, an even number of rows goes in two halves, for example round the two flanges of a moment end plate |
| Bolt length | 0 | A length to use as typed, for example 89; 0 works it out |
| Bolt length | By the bolt's standard | From the table of its standard, or grip and allowance as older connections have it ([Bolt lengths](topic:bolt-lengths)) |
| Bolt length allowance | 30 | Added to the grip for the nut, washer and thread, where grip and allowance is chosen or the bolt has no table |
| Fillet weld size | 8 | All around the beam end |
| Plate material | A36 | Text |

Type a new value and press {{key:Enter}} or {{key:Tab}}. The plate, holes, bolts and the beam's cut length update at once. Each change is one undo step.

Below the settings you see what the connection makes:

- {{ui:Bolts}}: for example "8 × 20 × 70 A325 (grip 36.2)".
- {{ui:Weld}}: size, where, and its length.
- {{ui:Plate}}: its size and its part mark.

### How the numbers are worked out

- The beam is cut back by half the column depth (on a web: half the web thickness) plus the plate thickness, so the plate sits on the face.
- The plate height is the beam depth plus the two extensions.
- Bolt length = grip (plate thickness + column flange or web thickness) + the washers + what the nut and the thread need, up to the next length sold ([Bolt lengths](topic:bolt-lengths)), unless you type {{ui:Bolt length}}.
- {{ui:Space between the two halves of the rows}}: typed, an even number of rows is set in two halves, for example round the two flanges; 0 spaces them all evenly. The EN check does not cover rows in two groups.
- The weld length shown is the perimeter of the beam section.

### Warnings

The connection still builds, but these appear under it and in the {{ui:Problems}} tab:

- Bolt rows or bolts closer to the plate edge than 1.2 × the hole diameter.
- Row pitch under 2.2 × the hole diameter, or gauge under 2.4 × the hole diameter.
- Holes that run into the column web or its fillet, or off the column flange.
- A plate wider than the column flange, or (on a web) wider than the space between the flanges; beam flanges that do not fit between them.
- A bolt row too close to a beam flange, inside or outside the beam, or to a haunch's flange, or a gauge too tight for the beam web and its weld.
- Holes closer to the end of the column than 1.2 × the hole diameter.
- A bolt diameter under 1 mm, a hole smaller than its bolt, bolts closer together than the diameter of a bolt or its hole, a fillet weld under 1 mm, or a weld whose size is not set (see [Troubleshooting](topic:troubleshooting)).

## An end plate on the web alone

Set {{ui:The end plate goes}} to {{ui:On the web alone}} for a joint that carries shear only: a shorter plate, welded to both sides of the beam's web, not to its flanges. The beam's end can turn, so the [frame analysis](topic:frame-analysis) takes it as pinned.

- It works at a column's flange or web, and at **another beam's web** (a girder). There it is the only way, and {{ui:End plates}} starts with it, with a thin plate and as many rows as fit.
- At a girder, a flange that would run into the girder's is coped.
- The beam may slope up to 30° and meet its support up to 30° off square, or both. No cope is made on a sloped beam: when its flange would run into a girder's, choose the longer plate. The plate must fit between the beam's fillets, or it is refused with the length there is.
- The EN connection check does not cover it, and the AISC check leaves a joint at an angle not checked.
- Two beams on the two sides of one web share their bolts, as [clip angles](topic:clip-angles#good-to-know) do.

### To a tube column

At a square or rectangular tube, {{ui:End plates}} makes a plate on the beam's web with bolts **right through the tube**, for a level beam square to its wall.

- The holes are in both walls, and each bolt is as long as the tube and both walls need. The nut and its washer are on the far side.
- Tighten these bolts snug only: the walls cannot take the bolts' pretension. DetailCraft warns when another tightening is chosen.
- Bolts of a beam on the next side of the tube cannot cross these: a warning names the bolts that meet. Move one of the two up or down.
- Blind bolts are not made here. The strength check says not checked for a tube.

## Groove welds at the beam flanges

By default the beam is welded to the plate with fillets all round. {{ui:Flanges: weld}} can instead weld its two flanges with a groove weld:

- {{ui:Complete penetration (CJP)}} or {{ui:Partial penetration (PJP)}}, with the same settings as [flange plates](topic:flange-plates): {{ui:CJP/PJP: bevel angle (°)}}, {{ui:CJP/PJP: root opening}}, {{ui:CJP: back of the weld}}, {{ui:PJP: bevel depth S}}, {{ui:PJP: effective throat E}} and {{ui:CJP/PJP: faces beveled}}.
- The web keeps fillets on both sides, of the {{ui:Fillet weld size}}.
- The bevel is cut on the beam's flanges, not on the plate. The root opening is a note for the weld: the beam is not cut shorter by it. S must be less than the flange's thickness (half of it with both faces beveled).
- The beam's shop drawing notes its beveled flanges at that end, for example "Flanges at x = 0: 45° bevel, S = 8 mm", and the beam gets its own part mark: it is not the piece a square-cut beam is.
- The beam's assembly drawing has a symbol at each flange and one for the web.

## A haunch under the beam

{{ui:Haunch depth at the plate}} above 0 adds a haunch under the beam's end, as in a portal frame's knee:

- A sloped **flange** ({{ui:Haunch flange thickness}}, {{ui:Haunch flange width}}: 0 = the beam's) from the plate's foot, {{ui:Haunch depth at the plate}} under the bottom flange, to the bottom flange {{ui:Haunch length}} out (0 = twice the depth). It is cut square to its slope, as short as it must be not to run into the plate or the flange; the welds fill the rest.
- A triangular **web** ({{ui:Haunch web thickness}}) in the beam's web plane, between the beam's bottom flange, the plate and the haunch's flange.
- The plate reaches down to the haunch's foot (or further, with {{ui:Extension below beam}}). The bolt rows are spread over the whole plate as before: give them the rows and pitch the haunched joint needs.
- The haunch is in the beam's assembly, welded with fillets of the joint's {{ui:Fillet weld size}}: the web to the beam, the flange and the plate, both sides; the flange to the plate and to the beam's flange.
- It is made on a level beam that meets the column square. On a beam that slopes, or meets the column at an angle in plan, set {{ui:Haunch on a sloped or skewed beam}} to {{ui:Make it}}: its flange is then cut at the plate's angle. Otherwise a warning says it was left out. A haunch deeper than it is long is warned of.
- The [strength check](topic:connection-checks-aisc) covers a haunch under the pushed flange. Under the pulled flange it reads "not checked".
- A haunch pushes on the column where its flange meets the plate. To put column stiffeners there, set {{ui:Column stiffeners: where}} to {{ui:At the top flange and the haunch's flange}} or {{ui:At both beam flanges and the haunch's flange}}.
- A plate that leans both ways, or leans and has slots or a haunch, is drawn once more square to itself with its true sizes. A plate that only slopes, or only stands at an angle in plan, has its true sizes on its part drawing. A project whose sheets are [written the newer way](topic:drawings#update-how-the-sheets-of-an-older-project-are-written) has that view for every plate that leans.

## Stiffeners in the column, in line with the beam flanges

An end plate on a column flange can add stiffeners inside the column, between its flanges, at the levels of the beam's top and bottom flanges. In the Details panel set **Column stiffeners** to one side or both sides of the web.

| Setting | Starting value | What it does |
|---|---|---|
| Column stiffeners | None | None, one side of the web, or both sides |
| Column stiffener thickness | 12 | Plate thickness, centered on the beam flange |
| Column stiffener width | 0 (full) | How far each plate reaches from the web, in mm. 0 = out to the flange tip |
| Column stiffener corner clip | 20 | Corners cut off where the plate meets the web and the flange fillet |
| Column stiffener weld | 6 | Fillet size, both sides of the plate |

A stiffener is as long as the clear distance between the column flanges. It belongs to the column's assembly, so it shows in the parts list, the welds, the drawings, the shop drawing of the column, the IFC and NC files, and the clash check. A number that does not fit is changed to the nearest that does and listed in the Problems tab: a width past the flange tip is cut back to it, a clip smaller than the column's fillet is raised to the fillet, a clip larger than half the width or a quarter of the length is cut back.

Stiffeners are for a beam into a column flange. At a joint to a column web none are added, and the Problems tab says so. If two beams frame into the column at one level, turn the stiffeners on at one of the two joints only.

Stiffeners at one flange only, shorter ones, and doubler plates on the column's web are in [Stiffeners and doublers in the column](topic:welded-beam-flanges#stiffeners-and-doublers-in-the-column).

## Stiffeners on the plate, over the beam

{{ui:Plate stiffeners: thickness}} over 0 puts a triangular plate over and under the beam, in line with its web, on a plate that reaches past both flanges. Its length, its weld and its thickness are settings. It is made on level beams, square to the column and without a haunch. The end plates with four and eight bolts at each flange that are tested for earthquakes are in [Prequalified moment connections](topic:prequalified-connections); the column behind them is checked there too.

## Keep a connection's settings as a template

Select a connection and use the **Templates** block in the Details panel. The full steps are in [Connection templates](topic:connection-templates).

1. Type a name, choose where to keep it, and select {{ui:Save as template}}. **This project** saves it with the file and it can be undone. **My list on this computer** stays in this browser, for every project. The program asks before it replaces a template of the same kind and name that has other settings.
2. To use one, pick it under **Use a template** and select {{ui:Use on this joint}}. To put it on several joints, select them all (they must be the same kind of connection) and use the Templates block that shows for the selection.
3. {{ui:Save templates to file}} writes the project's list and your own list to one file; {{ui:Load templates from file}} adds the file's templates to the project.

A template keeps every number and choice of its kind of connection. At each joint the numbers are fitted to the members there. A number that does not fit (a plate wider than the flange, a bolt gauge that puts the holes off the flange) is changed to the nearest that fits and listed under the block. If no value fits, that joint is skipped and named. For end plates the fit covers the plate width, the bolt gauge and the stiffeners; other kinds of connection take the numbers as they are.

## Copy it to every similar joint

1. Select the connection you have set up.
2. Choose {{ui:Apply to similar (n)}} in the {{ui:Properties}} panel, or {{ui:Similar}} in the {{ui:Connect}} group's {{ui:More}} menu. The number in brackets is how many joints will get it.
3. Every joint with the same beam profile and column profile, beam into the same kind of face, that has no connection yet gets a copy with the same settings. The status bar says how many.

Copies are independent: changing one later does not change the others. Joints that already have a connection are left alone; delete those first if you want them replaced.

## Moving and deleting

Connections are remade from their settings every time the model changes, so moving or resizing a beam or column carries its end plates along. If a change means the joint no longer fits, the connection stays in the model and the {{ui:Problems}} tab says why, for example "The beam end is not on the column line any more."

To delete a connection, select it and press {{key:Delete}}. Deleting the beam or the column deletes its connections too.

Next: [Add base plates and anchor rods](topic:base-plates).
