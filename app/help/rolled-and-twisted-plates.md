---
title: Roll cones, tubes and twisted plates
summary: Make cylinders, cones, rectangle to round pieces, helical and twisted plates from a form, with their flat patterns, seams, nozzles, drawings and cutting files.
section: tasks
order: 40
keywords: cone, conical, cylinder, shell, reducer, concentric, eccentric, square to round, rectangle to round, transition, hopper, tapered tube, tapered column, ring, tank, stack, rolled plate, rolling, twisted plate, warped plate, helical, stringer, ramp, flat pattern, development, unfold, layout, triangulation, bend allowance, seam, nozzle, dxf
---

Some plates are cut flat and then rolled, folded or twisted into shape. DetailCraft models the **formed shape**, for fit, welds, weight and clashes, and gives the shop the **flat pattern** to cut, with the lines to form it on.

**No strength is checked here**, and neither is what the machine does: the force to roll or twist, how much the plate springs back and the flat stretch the rolls leave at the ends are the shop's. The sheets say so.

## Make one

1. Press {{ui:From a form}} in the {{ui:Assistants}} group ({{ui:Place}} in the classic order) and then {{ui:New rolled, conical or twisted plate}}.
2. Pick the {{ui:Shape}}:

| Shape | What it is |
|---|---|
| {{ui:Cylinder}}, {{ui:Cone}} | A tube, a concentric reducer, a tapered tube for a column, a piece of a stack |
| {{ui:Eccentric cone}} | The top off center along X, along Y or both |
| {{ui:Rectangle to round}} | A rectangle with rounded corners at the bottom, a circle at the top: transitions and hoppers |
| {{ui:Twisted plate}} | A strip turned about its own middle line |
| {{ui:Helical plate, upright (stringer)}}, {{ui:Helical strip, lying}} | A band that climbs round an axis |
| {{ui:Between two edges that are not in one plane}} | A warped plate |

3. Give its sizes, and say what they are measured to: {{ui:The inside}}, {{ui:The outside}} or {{ui:The middle of the plate}}.
4. For round shapes, tilt the bottom or the top cut if a plane cuts it at an angle.
5. Look at the picture and the lines under it. A line in red says what cannot be made and what to do about it.
6. Press {{ui:Make it}}. To change it later, select it and press {{ui:Open its form}}.

## Divide it by the sheet you buy

Give the length and width of the stock sheet. Each flat pattern goes in it with 10 mm left all round. With 0 courses and 0 plates the app takes the fewest pieces; type a number to set them yourself. You choose where the first seam goes, whether the seams of one course and the next are staggered, the gap, the bevel and the land, and what the shop puts together: all of it, each course, or loose plates.

A piece with flat sides has its seams in the middle of a side, so it is made of 1, 2 or 4 plates.

## Nozzles

Type angle, height, section and projection, one after the other with a semicolon. `90 700 HSS8.625x0.322 150` is a pipe at 90°, its axis 700 above the bottom, standing out 150. The pipe is cut to the shell, and its opening is in the flat pattern, large enough for the pipe through the whole thickness. An opening too near a seam or an edge is refused. Reinforcement round openings is not worked out.

## How exact the pattern is

- Cylinders, cones, eccentric cones, rectangle to round pieces and upright helical plates **can be laid flat exactly**. The sheet gives the difference between the pattern's edges and those of the formed plate, worked out a second way: hundredths of a millimeter as a rule.
- Twisted and warped plates and lying helical strips **cannot**. Their pattern is approximate, and the form and the sheet say by how much the steel has to stretch. Over the limit in the form (1 % to begin with, 5 % at most) the plate is refused: make it narrower or longer, or turn it less. Leave stock to trim on these.
- The pattern keeps the length of the middle of the plate. If your shop uses another fiber, change {{ui:Fiber that keeps its length (0.5: the middle)}}.

## What the shop gets

- **Part drawing**: the flat pattern seen from outside, its rolling lines with numbers, a table with the two ends of each line to lay it out by hand, the radii and angle for a compass when it is part of a right cone, the bevels, and the formed shape from two sides. A cylinder or cone from one plate also has the weld of its own seam, with its symbol.
- **Assembly drawing**: front, side and top views, seams, nozzles by angle and height, and weld symbols.
- **Cutting file (DXF)**: the outline and openings to cut; the rolling lines are on a layer of their own, FORMING, which must not be cut.
- **[Plate nesting](topic:plate-nesting)**: the flat patterns go on your sheets with the other plates, with their rolling lines.
- **NC file**: a flat plate, with a note that it is rolled after cutting. A plate whose pattern is approximate gets none, and the message says why.
- **Lists**: by the size of the flat pattern. The left and right hand of a piece get different marks.
- **IFC, STEP and USD**: the formed solid. Right round shapes are true cylinders and cones in STEP; elsewhere the curves are flat facets, no more than 0.25 mm off.

## The rolled stringer of a spiral stair

In the form of a [spiral stair](topic:forms#spiral-stairs) with an outside stringer, tick {{ui:Rolled to the curve, in as few plates as go in a 6000 mm sheet}}. The stringer is then rolled plates with an exact pattern, joined between treads, instead of flat panels with a bend at each tread. It goes with plate treads. Stairs you already have do not change.

## Good to know

- A formed plate has no holes, cuts or edges added by hand: its openings and bevels are in its form. Trim, split and bend do not work on it.
- Copy, move and turn work as on any member, and a mirror image is the other hand.
- A model holds up to 500 formed plates.
- A model with one is saved in a new file version. Earlier versions say they cannot read it, and {{ui:Save for 0.10}} is refused with the reason.
- Not made: poles with many flat sides, flat flange rings (draw a [plate by its outline](topic:shaped-plates)), and dished heads and spheres, which must be pressed.
- An IFC file read back does not bring them as formed plates.
