---
title: Reinforce a rectangular concrete column
summary: A worked example of detailing a rectangular concrete column in DetailCraft: place it, give it longitudinal bars and ties, read the checks, the lap above it and the bar marks, and draw its shop sheet.
section: tasks
order: 92
keywords: concrete column, rectangular column, column reinforcement, longitudinal bars, vertical bars, ties, hoops, crossties, cross-ties, lap splice, splice, starter bars, column steel ratio, 1 percent, 8 percent, tie spacing, ACI 318-19 25.7.2, EN 1992-1-1 9.5, shop drawing, bar marks, 8C1, 3C2
---

This topic takes one square column from nothing to a checked, drawn and scheduled detail. The general rules for beams, slabs and walls are in [Detail reinforced concrete](topic:reinforced-concrete); this is the column's side of it, with numbers you can reproduce.

:::warning
DetailCraft details the bars you give it. It does not design them. The bars below are starting values for the example, not a recommendation: the engineer of record chooses the size, the number and the spacing.
:::

## What a column is here

A rectangular column has a width (along its local x) and a depth across (along its local y), a clear cover to the ties, longitudinal bars on each face and closed ties. Rotating it turns the whole thing; the faces stay "width face" and "depth face".

- The longitudinal bars are given as the number on a width face and the number on a depth face. The corner bars count on both, so 3 and 3 make 8 bars; 4 and 4 make 12.
- The ties are closed rectangles with two hooks at one corner, 135° or 90°, bent round the corner bar. The first tie is a set distance above the floor (and below the next), the end zones have a closer spacing, the middle has a wider one.
- What the bars do at the top: run on and lap with the bars above, turn in with 90° hooks into the floor, or stop under the top.

## The worked column

A 400 × 400 mm column, 3600 mm between the floor above and the floor below, #8 longitudinal bars, #3 ties, 40 mm clear cover, f'c 28 MPa, fy 420 MPa, ACI 318-19, interior.

1. Open the {{ui:Concrete}} tab and set up the grid lines and levels the column stands on (left panel).
2. In {{ui:Add by grid}}, choose {{ui:Concrete column}}, pick the grid intersection and the two levels, set {{ui:Width (mm)}} and {{ui:Depth across (mm)}} to 400 and choose {{ui:Add}}.
3. In the {{ui:Properties}} panel set:
   - {{ui:Clear cover (mm)}} 40;
   - {{ui:Longitudinal bars}} #8, {{ui:Bars on a width face}} 3, {{ui:Bars on a depth face}} 3;
   - {{ui:Ties}} #3, {{ui:Hooks}} 135°, {{ui:Spacing between (mm)}} 300, {{ui:End zone length (mm)}} 600, {{ui:Spacing in the end zones (mm)}} 150, {{ui:First one from the face (mm)}} 50;
   - {{ui:Bars at the top}} {{ui:Run on and lap with the bars above}}.

Each change is one undo step.

### What you get

| Part | Result |
|---|---|
| Longitudinal bars | 8 bars #8 (a 3 × 3 ring), each 4375 mm long: the 3600 mm column plus a 775 mm lap above it |
| Lap | 757 mm needed for a compression lap (ACI 318-19 25.5.5.1, fy 420), 775 mm provided: the need rounded up to the next 25 mm |
| Ties | 17 ties #3, each with a cut length of about 1426 mm, spaced 150 mm in the two 600 mm end zones and 300 mm between |
| Steel ratio | 2.5 % of the gross section (limits 1 % to 8 %, ACI 318-19 10.6.1.1) |
| Clear spacing of the bars | 112 mm (needs at least 40 mm, ACI 318-19 25.2.3) |
| Tie spacing | 300 mm (allowed 400 mm: the least of 16 bar diameters, 48 tie diameters and the smaller side, ACI 318-19 25.7.2.1) |
| Tie size | #3 (allowed down to 9.5 mm, ACI 318-19 25.7.2.2) |

All of these are in the element's {{ui:Checks}} list; the lap is also in {{ui:Laps and anchorage}}.

## Crossties

With one perimeter tie, only the corner bars are held. With 3 bars on a face, as above, that is enough. With 4 or more bars on a face it is not by ACI 318-19, and DetailCraft names the bars that no tie holds ({{ui:Checks}} and Problems).

{{ui:Ties between the corners}} in the {{ui:Properties}} panel has the choices:

- {{ui:crossties, by the rule}}: a crosstie on every other bar, or on each one where the bars stand more than 150 mm clear; with EN 1992-1-1, where that code needs them (the rules are below);
- {{ui:crossties, every bar}};
- {{ui:crossties, I choose the bars}}: click the bars in the small section, or tick their numbers under it;
- {{ui:further closed ties, I choose the bars}}: see [Further closed ties](topic:concrete-column-reinforcement#further-closed-ties).

A crosstie has a hook of 135° at one end and of 90° at the other, and goes round the tie and the bars of both faces. It is turned end for end at the next tie. {{ui:135° hook at both ends}} makes both alike; the list then calls the shape X135 instead of X. Crossties are at every tie, just under it, or over it at the foot of the column where there is no room below. Where bars stand so near that the hooks of two neighbors would meet, they lie in two layers.

Where the top of the bars is hooked, the crossties of the last ties go under the bends, because the bars leave the face of the tie there. When the ties are so close together that there is no room left under the bends, the topmost ties have no crossties: the line under the choice and a problem say how many.

The line under the choice says how many bars are held. A crosstie that does not fit in the cover, or that would stand in a bar or in another crosstie, is drawn and listed, but its bars are not counted as held and a problem says why. Crossties are in the 3D view, the section of the shop sheet with their mark, the bending schedule, the weights and the IFC file.

Columns that were in a project already have no crossties until you choose them. In a new project, columns placed with {{ui:Add by grid}} start with those of the rule; {{ui:Ties between the corners of new columns}} in the settings of the {{ui:Concrete}} tab changes that.

The rules, which {{ui:Checks}} and Problems warn about when they are not met:

- **ACI 318-19 25.7.2.3**: every corner bar and every other bar is held, and no bar is more than 150 mm clear of a held one. So 4 or more bars on a face need crossties, and 3 need one only when the middle bar is more than 150 mm clear of the corner bars. Past 150 mm clear between neighbors, every bar is held.
- **EN 1992-1-1 9.5.3 (6)**: no bar is more than 150 mm from a held bar. The clause speaks of bars in the compression zone; DetailCraft takes every face of a column as one. It measures the distance between bar centers, the stricter reading. {{ui:crossties, by the rule}} puts the fewest that answer it, spread evenly.

The crossties of the rule are worked out again when the size or the bars change. Those you choose stay on the bars you chose, counted from the corner at the start of the face; the choice starts from what was there. A crosstie at a bar of a width face crosses the depth of the column to the same bar on the other face; one at a bar of a depth face crosses the width. Each is of the bar size of the ties, with the hooks of ACI 318-19 25.3.5 for both codes. In the bending schedule A is the length out to out, B the tail of the 135° hook and C the tail of the 90° hook.

On the worked column, set {{ui:Bars on a width face}} to 5 and widen the column to 600 mm: with {{ui:crossties, by the rule}}, the middle bar of each width face gets a crosstie at all 17 ties.

The cross-ties of a project saved by version 0.17 are read as these: where the code needed them, by the rule; chosen by hand, on the same bars.

For EN 1992-1-1, DetailCraft also checks the bar size (at least 8 mm), the number of bars (at least 4), the steel area (0.2 % to 4 % of the section), the clear spacing and the link spacing (9.5.2 and 9.5.3).

## Further closed ties

A long column, 300 × 800 mm for instance, is often tied with two or three closed ties at each level: the outer one and others inside it. Choose {{ui:further closed ties, I choose the bars}} and click the bars their corners have to hold.

The bars chosen on a side are taken two by two, from a corner on. A closed tie goes round each two and whatever stands between them, on both faces. With an odd number the middle one gets a crosstie. So 1, 2, 3 and 4 give a tie round 1 and 2 and another round 3 and 4; 1, 2 and 3 give one tie round 1 and 3, and a crosstie on 2. The small section draws them as you click.

Example: 300 × 800 mm, 40 mm of cover, #3 ties, six #6 bars on each long side, bars 1 to 4 chosen. At each level there are two ties of 220 × 194 mm outside, 973 mm of bar each, and every bar is held.

They have the hooks of the outer tie and stand right under it, then the crossties under them; at the foot of the column, where there is no room below, all of them stand over it, and the sheet says so. So one level is higher than with crossties only. Problems says when two levels no longer fit over each other, and when a tie does not fit round its bars; those bars do not count as held. Pedestals have the same choice.

Ties in the form of a diamond are not made: use crossties. A project with further closed ties cannot be opened in a version that does not know them, which says so.

## The lap, the footing and the column below

- Where **a footing of the model stands under the column**, the column laps with the footing's starter bars, and their lap is checked too.
- Where **another column of the model stands under it**, it laps with that column's bars.
- Give your own {{ui:Lap length (mm, 0 = as needed)}} to override; one shorter than needed is a problem and is marked * in the table.
- Compression laps are used by default ({{ui:Compression lap}} in the settings); choose {{ui:Tension lap}} when the column can be in tension.

## Columns of moment frames

The engineer says whether the columns are part of an ordinary, an intermediate or a special moment frame. The program cannot know it and never chooses. Say it for the project in {{ui:Moment frame the columns and beams are part of (ACI 318, chapter 18)}}, in the {{ui:Concrete}} tab, or for one column in {{ui:Moment frame}}, where a column can also be {{ui:no part of the frame that resists earthquakes}}. Saying it changes no bar. The checks of the column then look at more, all of it measured on the bars as drawn:

| | Intermediate (18.4.3) | Special (18.7) |
| --- | --- | --- |
| End zones, from the face of each beam | the most of a sixth of the clear height, the larger side and 450 mm | the same |
| Ties there | the least of 8 bar diameters, 200 mm and half the smaller side (Grade 550: 6 and 150 mm) | the least of a quarter of the smaller side, 6 bar diameters (Grade 550: 5) and 100 to 150 mm by the distance between held bars |
| First tie | half that spacing | half that spacing |
| Ties in the middle | by the shear they carry | 6 bar diameters (5) and 150 mm |
| Held bars and quantity of ties | | no more than 350 mm between held bars; the area of the legs both ways |
| Laps | anywhere | only in the middle half of the clear height, as laps in tension, with close ties |
| Size, concrete, steel ratio, thickness of the bars | | 300 mm and 0.4, 21 MPa, 6%, 1.25 development lengths in half the height |

Some limits depend on a force. Until you give {{ui:Largest axial compression with earthquake, Pu (kN)}} or {{ui:Shear carried by the ties, Vs (kN)}}, the check says "not checked" and from what force on it matters.

Nothing is corrected by itself. Two buttons do it, and both first say what would change, which checks would fail or pass, and what would still not be so:

- {{ui:Put these zones…}} changes only the ties of the column: their hooks, the end zones, the spacings and the first tie. It never adds crossties and never takes a thicker tie: those are the engineer's to choose. {{ui:Put the zones in all the columns…}} does it for every column of an intermediate or special frame. The zones begin at the beams only where {{ui:Ties of columns inside the joints with beams}} is {{ui:in every joint}}; in a project where the ties run up the column without regard to the beams, the checks say so when a zone fails there, and once the zones are typed right the button offers to change that setting.
- {{ui:Put the lap at mid-height…}} is for special frames. The bars of the column begin higher ({{ui:Its bars begin, mm over the foot}}), and the ones below, of a column or a footing, come up to meet them. It says no where the lap does not fit. A lap at the floor never passes in a special frame.

For example, a 600 × 600 mm column with 12 #8 bars, cover 40 mm, f'c 28 MPa and 3000 mm clear in a special frame needs end zones of 600 mm. Four legs of #3 every 100 mm are 284 mm², less than the 345 mm² needed; four legs of #4 do.

Every sheet of a concrete element, of a footing and of the bar list, the list on the screen and its CSV files then say which frame was chosen and that the design is the engineer's.

Joints left without ties do not go with an intermediate or special frame: that choice states that the frame is no part of what resists earthquakes. The check of each such column then fails and says what to choose.

:::warning
Not checked, and always said: the shear that the strengths of the ends bring, that the columns are stronger than the beams, the joints, columns under walls that stop above, and that the steel is ASTM A706. In seismic category D, E or F, also not checked for a column of a special frame on a footing: that its ties go on into the footing where it is near its edge (18.13.2.4), and that the hooks of its bars turn toward the center of the column (18.13.2.3); the starters are drawn turned outward. The beams of these frames have [their own part](topic:reinforced-concrete#beams-of-moment-frames). With Eurocode 2 nothing of this is checked: these rules are of ACI 318. Where no beam is in the model, the whole height is taken as clear, and the check says so.
:::

## Marks, schedule and the shop sheet

Identical bars share one mark: the longitudinal bars of the column above are 8C1, its ties 17C2 (the number first, then the kind letter C for column and the running number). They appear in the {{ui:Bending schedule}} tab, with the cut length and the weight, and in the CSV from {{ui:Output}} › {{ui:More}} › {{ui:Bending}}.

Choose {{ui:Shop drawing}} beside the column for a sheet with the column in elevation (every bar, its mark, the tie zones and the lap dimensioned) and a section at the middle with the ties and crossties of one level, followed by the bar-bending sheet. Save {{ui:This sheet as PDF}}.

## What this does not do

- Round columns and spirals, and columns that are not rectangular: not built.
- Diamond ties: not built. Of ACI 318 chapter 18 only what the part "Columns of moment frames" of this topic says is checked; seismic hooks at both ends of the crossties are yours to choose.
- A staggered lap at the floor: there every bar laps at one section. Bars longer than the stock length can lap at equal steps, staggered or at positions you choose: see [Where the laps go](topic:reinforced-concrete#where-the-laps-go).
- Lap places bar by bar: all the bars of a column follow one pattern (equal steps, staggered, or the positions you type under {{ui:Laps of the bar groups}}). Places per bar are for beams only.
- Whether the bars are enough for the load: that is the engineer's design.
