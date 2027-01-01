---
title: Place footings with rebar
summary: Place rectangular footings with their mats, pedestals and starter bars, check them, and take out their reinforcement drawings and bending schedule.
section: tasks
order: 90
keywords: footing, pad footing, combined footing, strip footing, pedestal, pier, top mat, lap, stock length, crosstie, reinforcement drawing, footing schedule, foundation, rebar, reinforcement, bars, mat, starters, dowels, bending schedule, bar list, concrete, hooks, cover
---

This topic is about rectangular footings under one column or several. Beams, columns, slabs and walls are in [Detail reinforced concrete](topic:reinforced-concrete). Each footing gets a bottom mat both ways and, if you want them, starter bars standing up out of it. A placed footing can also have pedestals, a top mat, lapped bars and starters for more columns. Bars are US sizes #3 to #11 or metric BS 4449 sizes H8 to H40.

## Place a footing

1. Choose {{ui:Plan}} and pick the level of the footing top.
2. Choose {{ui:Footing}} in the {{ui:Place}} group, or press {{key:F}}.
3. Set the footing in the {{ui:Properties}} panel (see below), or keep the defaults.
4. Click a grid intersection, or [any other point](topic:work-planes). The footing is centered on it with its top at the level. The status bar says, for example, "Footing 2000 x 2000 x 600 under A/1."

You can also use the {{ui:Add by grid}} form at the bottom of the panel.

The footing is drawn see-through so you can see its bars, which are drawn as solid tubes.

## Footings under many columns

Choose {{ui:From a form}} in the {{ui:Assistants}} group ({{ui:Place}} in the classic order), then {{ui:Footings under columns…}}. With nothing selected it takes every vertical column with a base plate; select columns first to do only those.

- Columns of one section on plates of one size are a group, with its own footing and pedestal. Leave a group out by its box. The plan shows them with the group's letter.
- Each footing lies along the column's web, its middle under the column. The top of its pedestal is at the underside of the grout, and the base plate is tied to it.
- Before they are made the window says when footings run into each other, a plate runs off its pedestal, or anchor rods are too near its side or outside its ties.
- Columns that have a footing keep it. Tick the box to give those the new sizes too, for example after the frames changed. A footing that several columns share is never touched.
- **The sizes are yours or the engineer's.** The window does not choose a footing for a load. See [Check footings](topic:foundation-checks).

## Footing settings

| Field | Default | Notes |
|---|---|---|
| Length L (mm) | 2000 | Along x; 300 to 50000 |
| Width B (mm) | 2000 | Along y; 300 to 50000 |
| Depth H (mm) | 600 | 150 to 10000 |
| Concrete | 4000 psi | Text, printed in the IFC export. The checks read the strength in it: 4000 psi, 28 MPa, 28,5 MPa, 210 kg/cm2 or C30/37. For the laps of the bars write 4500 psi and not 4,500 psi, and 20.6 MPa and not 210 kg/cm2: the checks read both, the laps only the first, and the footing says so |

**Bottom mat**

| Field | Default | Notes |
|---|---|---|
| Long bars | #5 | Bars running along L, the lower layer |
| Spacing (mm) | 250 | The largest spacing allowed; bars are spread evenly at this or closer |
| Short bars | #5 | Bars running along B, laid on the long bars |
| Spacing (mm) | 250 | As above |
| Cover (mm) | 75 | Clear cover on every face |
| End hooks | On | Turns both ends of each mat bar up in a standard 90° hook (shape U); off gives straight bars (shape S) |

**Starter bars**

| Field | Default | Notes |
|---|---|---|
| Starter bars | On | Turn them off for a footing without starters |
| Bar | #6 | |
| Bars along L / Bars along B | 2 / 2 | A grid of bars, centered on the footing |
| Spacing along L / Spacing along B | 250 / 250 | Between bar centers |
| Projection above top | 600 | How far the bars stand above the footing top |
| Hook at the bottom | On | A 90° hook pointing outward, sitting on the mat (shape L) |

Under the fields, DetailCraft shows the hook leg for the long bars, for example "Hook leg for #5: 254 mm out to out."

## Change a placed footing

Select the footing (click its concrete away from any column, or one of its bars). You get the same fields plus {{ui:Center x}}, {{ui:Center y}}, {{ui:Top z}} and {{ui:Rotation (°)}}. Below them a table lists the bars of this footing with their marks, counts and lengths, and the concrete volume in cubic meters.

Each change is checked before it is kept. A change that cannot be built is refused and the status bar says why, for example "The cover leaves no room for bars in this footing.", "The footing is too shallow for two layers of bars inside the cover." or "The starter bars do not fit inside the footing with 75 mm cover."

Changes that can be built but need a look are listed under the footing and in the {{ui:Problems}} tab:

- "#11 bars at 59.6 mm leave less than 35.8 mm clear (ACI 318-19 25.2.1)." The clear gap between bars must be at least the bar diameter and at least 25.4 mm.
- "#5 hooks need 254 mm of depth; only 150 mm fits inside the cover." The short bars lie on the long bars, so they have one bar diameter less. The hook legs are then cut short to fit, so they are no longer standard hooks.
- "This footing stands in the same place as another one." Two footings, of any size, have the same center and share some of their depth, for example after two clicks on one intersection. The status bar says so when you place or paste the second one. Concrete and bars are counted for both until you move one or delete it. Footings with different centers that run into each other are not listed here: the [rules of the clash check](topic:clash-check#check-by-rules-with-other-trades) find them.
- "The starter hooks reach into the cover.", or by how much they reach past the side of the footing. Each hook is checked against the side it points at.
- "Starter bars are closer than the minimum clear spacing."

## Pedestals, a top mat, laps and further columns

These are in the panel of a placed footing, each under its own heading.

**{{ui:Pedestals}}** — {{ui:Add a pedestal}} puts one under the first column on the footing that has none, a little wider than its base plate. Set its place on the footing, its sides, height and cover, its bars and its ties.

- The bars go {{ui:in one piece from the mat to the top}}, or as {{ui:starters and lapped bars}} of the same number and size. A lap of 0 is worked out: the longer of the laps in tension and compression, as DetailCraft does not know the load.
- Ties start 50 mm above the footing. {{ui:Ties at the top, for anchor rods}} stand within 125 mm of the top (ACI 318-19 10.7.6.1.5: two #4 or three #3 at least). {{ui:Ties inside the footing}} go on down as far as there is room: the lowest one stands above the place where the bars bend into their hooks. In a pedestal made before this was so, the lowest tie stays where it was drawn; where it stands in the bends, Problems says it, and {{ui:Put the lowest tie above the bends}} in the pedestal's properties moves it.
- {{ui:Crossties}} hold the bars between the corners where ACI 318-19 25.7.2.3 needs them, with their 90° hooks changing ends. You can also have one on every bar, choose the bars in a small section, ask for 135° hooks at both ends, or have further closed ties inside; see [Crossties](topic:concrete-column-reinforcement#crossties). The line under the choice says which bars are not held, and Problems says it too, with what does not fit.
- A base plate then [stands on the pedestal](topic:base-plates#base-plates-and-footings), not on the footing. Use {{ui:Set the footing under this column}} in the base plate's panel to bring the pedestal's top to the grout.

**{{ui:Short bars closer under the column}}** — for a rectangular footing under one column. The bars across the long side are not spread evenly: the share 2 / (β + 1) of them, β the long side over the short one, goes in a band as wide as the short side, centered on the pedestal, the starters or, with neither, the middle of the footing (ACI 318-19 13.3.3.3). DetailCraft shares out as many bars as your spacing gives and rounds up, with no more than 3 H or 450 mm between bars outside the band. It warns when the bars outside are less than the minimum steel for that part, or when the column stands beside the middle of the band. Off, the bars are even and the drawing says what the code asks. Under several columns the bars stay even.

**{{ui:Top mat}}** — a second mat under the top face, with the cover and hooks of the bottom one. Its chairs are not listed.

**{{ui:Laps by the stock length}}** — for long footings. Bars of the mats longer than the stock are cut and lapped, with the laps of neighboring bars at different places. Every lap stays inside the footing and clear of the hooks. In a footing too short for that, all bars are lapped at one place, and DetailCraft says so. When the stock is too short for the lap, the bars stay in one piece and it says that too. A lap of 0 is worked out: class B of ACI 318-19 25.5.2.1, longer for a top mat with more than 300 mm of concrete under it, or EN 1992-1-1 8.7.3 for H bars. DetailCraft needs the concrete's strength for it, written like 28 MPa, 4000 psi or C30/37. Without it no lap is made and it says so.

**{{ui:Starters of further columns}}** — for a footing under several columns: each group has its own place, bars and projection. The {{ui:Starter bars}} above stay in the middle of the footing; turn them off when no column stands there.

DetailCraft warns about too little or too much steel in a pedestal, ties too thin, too far apart or standing in each other, bars no tie holds, little cover, short laps, bars that do not go deep enough into the footing, and bars longer than the stock: any of them when laps are off, and with laps on those that get none, such as ties and starters. With H bars it says which of these are not checked. The strength of a pedestal is never checked.

A model with any of this is saved for this version on; {{ui:Save for 0.10}} says so and saves no copy.

## The reinforcement drawing

{{ui:Reinforcement drawing}} in the panel shows the sheet of that footing: a plan, two sections, each pedestal from above, the bars with mark, size, shape, number, spacing and cut length, cover, levels, concrete volume, weight, and the base plate and anchor rods tied to it. With a top mat, the plan shows the bottom mat in its lower half and the top mat in its upper half.

{{ui:Reinforcement drawings}} in the {{ui:Concrete}} tab has them all: a table of footings (mark, number, places, sizes, levels, bars, volume and weight), a sheet for each mark, and the bar-bending sheets. Footings with one mark but other rods or plates get a sheet each. Save one sheet or all, as PDF or DXF. The sheets are made from the model each time and are for an engineer to check.

## Bar marks and the bending schedule

Identical bars (same size, shape and dimensions to the millimeter) share a bar mark across all footings. Marks are written `<bar number>F<n>`: 5F1, 5F2 for #5 bars, 6F1 for the first #6 bar, and so on. Footings with the same size, concrete, bars and pedestals share a footing mark: F1, F2 …

1. Open the {{ui:Bending schedule}} tab at the bottom. Each row is one bar mark: size, shape, dimensions A, B and C, count, cut length, total length, steel volume, mass per meter, weight each, total weight, and what the bar is used for. Below the bars are a total line for each bar size and the grand total. See [Bending schedule columns](topic:rebar-reference#bending-schedule-columns).
2. Choose {{ui:Download CSV}} in the tab, or {{ui:Bending}} in the {{ui:Output}} group's {{ui:More}} menu, for `<name> bending schedule.csv`.

The further columns, a table by element and the [cutting plan](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold) are the same for all concrete of the project.

Shapes are DetailCraft's own codes, not a standard's: S straight, L one bend, U two bends, T a closed tie, X a crosstie. Dimensions are out to out; the cut length is the exact centerline length through the bends. See [Rebar reference](topic:rebar-reference).

## What DetailCraft does not check

- The development of the mats, and whether the starter bars are long enough for a steel column or a column that is not in the model.
- The strength of a pedestal and of the footing; see [Check foundations](topic:foundation-checks) for the footing.
- Pedestals turned on their footing, round, or of another concrete; stepped or sloped footings; bars on the sides of a deep footing. They are not made.
- The aggregate-size part of the clear spacing rule (it does not know the mix).
- A base plate that is not [tied to its footing](topic:base-plates#base-plates-and-footings).

See also [What is not built yet](topic:not-built-yet).
