---
title: Set up grids and levels
summary: Type the grid lines, their spacings and the levels that every member is placed on.
section: tasks
order: 30
keywords: grid, grids, axes, gridlines, levels, elevations, storeys, floors, spacing, setup
---

Members are placed on grid intersections at a level, or [anywhere else](topic:work-planes). Set the grids and levels first; you can change them later. A model has a first grid, square to X and Y, and as many as 20 more: turned, skewed or radial.

## How grids work here

- **Numbered lines** run one way, **lettered lines** the other. The names are only habit: a label can be any text up to 8 characters (1, 2, 3 or A1, A2, or 10, 20).
- You type the labels and the spacings between them, not coordinates. The first line of each set is at 0.
- Numbered lines are lines of constant x; lettered lines are lines of constant y. So a beam from grid 1 to grid 2 runs along x, and a beam from A to B runs along y.
- All values are millimeters.

A new model starts with numbered lines 1 2 3 at 6000 6000, lettered lines A B at 6000, and two levels.

## Set the grids

1. In the {{ui:Model}} panel on the left, open {{ui:Grids}} if it is folded.
2. In {{ui:Numbered lines}}, type the labels separated by spaces, for example `1 2 3 4 5`.
3. In the {{ui:Spacings}} field below it, type one spacing for each gap, for example `6000 6000 7500 6000`. Four gaps for five lines. Equal ones can be typed together: `4x6000`.
4. Do the same in {{ui:Lettered lines}} and its {{ui:Spacings}}, for example `A B C` and `8000 8000`.
5. Choose {{ui:Apply grids}}.

The status bar says "Grids updated." and the view zooms to the new grid. Commas work as separators too.

If something does not add up, nothing changes and the status bar says why, for example "Numbered grids: give one spacing between each pair of lines (4)." Other checks: spacings must be positive millimeters, labels must differ, and there can be at most 60 lines each way.

:::note
If a line or a level that you move has steel on it, you are asked before anything changes. See [Does the steel move too?](#does-the-steel-move-too).
:::

## Add a turned, skewed or radial grid

A wing at 30 degrees, a skewed end bay or a round canopy gets a grid of its own.

1. In {{ui:Grids}}, under {{ui:More grids}}, choose {{ui:Add a grid}}.
2. Give it a short name (W, East …) and its {{ui:Kind}}: {{ui:Straight (turned or skewed)}} or {{ui:Radial (rays and rings)}}.
3. Give its zero: x and y, or {{ui:Pick it in the view}} and click. The zero of a straight grid is where its first two lines meet, that of a radial one the center.
4. For a straight grid type how far the lettered lines are turned and the angle between the lines: 90 is square, 70 is skewed. Type labels and spacings as in the first grid; `3x6000` is three of 6000. Spacings are measured along the lines, as on a drawing.
5. For a radial grid type the angle of the first ray, the angles between the rays, and one radius for each ring.
6. Tick the levels it stands on, and choose {{ui:Add the grid}}.

Angles go counter-clockwise from the X direction.

- **Names.** A line is written with its own label. When another grid has the same label already, all the lines of the new grid are written with its name: W-1, W-A. So A/1 is always one place.
- **What follows it.** The dots in the view, {{ui:Add by grid}}, the elevations, the plans with its bubbles, spacings, angles and radii, the anchor bolt plan with its diagonals (a skewed bay has two different ones, and both are given), the places of the pieces, the order of the marks when you [number along the grid](topic:set-mark-rules), and the IFC file.
- **Columns and footings** placed on a crossing are turned with the grid, and the status bar says so. Untick {{ui:Turn with its grid}} in {{ui:Properties}} to keep them square to the building.
- **Setting out.** Each plan says under its title where the grid is set out from: how far its first crossing or its center is from the first crossing of the first grid, and its turn.
- **Steel off the lines.** In a model with more than one grid, the plans give the distance from the grid lines to each beam and column that is on none of them, along the lines of its own grid; a beam that runs along no line is set out by its two ends. The elevation of a sloping plane does the same for purlins. The heights of beams between levels are not dimensioned.
- **Base plates.** The anchor bolt plan shows x and y on each pattern, and its schedule says which grid line the x of each plate runs along.
- **A ray** has its elevation from the center, marked 0, outward.
- **From a drawing.** The lines of a DXF, DWG or PDF laid under the model can become a turned, skewed or radial grid too ([Turn its lines into grid lines or members](topic:backgrounds#turn-its-lines-into-grid-lines-or-members)).
- The first grid can also stand on some levels only: tick them under {{ui:The first grid stands on}}.
- Moving a line of a further grid asks whether its steel goes too; turning or removing a grid leaves the steel where it is.

## Set the levels

1. Open {{ui:Levels}} in the {{ui:Model}} panel.
2. Each row has a level name and its elevation in millimeters. Edit them as you like.
3. Choose {{ui:Add level}} for another row. It is named "Level 3" (and so on) and placed 4000 mm above the highest level; change both if you need to.
4. To remove a level, choose the × button at the end of its row.
5. Choose {{ui:Apply levels}}.

Nothing changes until you choose {{ui:Apply levels}}. Levels are sorted by elevation when applied. Every level needs a name, two levels cannot share a name, and you must keep at least one level.

Levels can be below zero (a basement at `-3500`) and do not need to be evenly spaced.

## How levels are used

- A column placed at a level runs up to the next level, or to the level you pick in {{ui:Up to}}.
- Beams and plates are placed between two intersections at the level you click.
- Footings are placed with their top at the level you click.
- {{ui:Plan}} looks down at one level at a time.
- The IFC export makes one building storey per level.

## Undo

Grid and level changes are edits like any other: {{key:Mod+Z}} puts the previous grid back.

## Does the steel move too?

When you apply a level, a spacing or a further grid and steel stands on what moved, a window says what would happen. Nothing has changed yet.

- {{ui:Move the steel too}}: a member goes when an end of it is on the line or level. With both ends on it, it moves whole; with one, it gets longer or shorter. Plates welded to it, tied footings, and purlins and joists that rest on it go too.
- {{ui:Only the grid}} or {{ui:Only the levels}}: the steel stays where it is.
- {{ui:Cancel}}: nothing changes.

{{ui:See in the model}} selects the pieces that would move and draws dashed lines where they would go. Steel that is near the line but not on it goes when you type how far to look. Pieces that stay are listed with the reason, for example locked or sent to production. Concrete elements and stairs do not move: the window says how many there are. One {{key:Mod+Z}} puts back the lines and the steel.

## Next

[Place columns, beams and braces](topic:place-members)
