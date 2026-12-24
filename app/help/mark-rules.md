---
title: Mark rules
summary: Exactly when two parts or two assemblies share a mark, how marks are numbered, and how footing and bar marks work.
section: reference
order: 30
keywords: marks, numbering, part mark, assembly mark, piece mark, prefix, tolerance, identical parts, bar marks, footing marks
---

DetailCraft recalculates every mark after every change, so the marks always describe the model as it is now. Only the marks you keep are stored. See [Check marks and the bill of materials](topic:marks-and-bom) for how to use them.

These are the usual rules. A project can have its own prefixes, first numbers, series and idea of what makes two pieces equal: see [Set your own mark rules](topic:set-mark-rules).

## Part marks

Two parts share a part mark when all of these match:

1. The part type (beam, column, brace or plate).
2. The profile name (not case-sensitive).
3. The material (not case-sensitive).
4. The cut length, within 1 mm.
5. Every hole: face, position along and across, within 1 mm, and diameter within 0.1 mm; a slot's length and direction; a countersink's diameter, angle and side; and whether it goes through one wall of a tube or both.
6. Every cope: end, side, length, depth (at both ends of a cope cut at an angle) and corner radius, within 1 mm; and every slot in a tube's walls: place, length, width, which walls and the shape of its end.
7. Every angled end and saddle cut, and which way they are turned from each other round the part.
8. For a rolled part: the radius, the axis and the side it is rolled to; with several runs, each run and its length; for a helix, its radius, turn, height and hand. Left and right hand get different marks. Its length, holes and copes are compared along the bar as it is before rolling.
9. For a plate: its outline and cutouts, its bends (place, angle, radius) and the weld preparation of its edges.
10. The groove-weld bevels a connection makes at the ends of a member's flanges.
11. For a beam with camber: how much, and which side of the section is up. Camber within 0.1 mm is the same.
12. The {{ui:Finish}} typed for a member, such as galvanized (not case-sensitive).

The member's {{ui:Name}} does not count. Neither do its position in the model, its rotation, nor which way it was drawn, as long as the part itself is the same.

### Turned-over parts

A part is compared in every way it could be turned over that maps its section onto itself. If any of those makes it match another part, they share a mark.

| Shape | Turns that count |
|---|---|
| I-shapes, rectangular HSS, plates | End for end (about the vertical axis), end for end (about the horizontal axis), and upside down about its own length |
| Channels | End for end about the horizontal axis only, so the web stays on the same side |
| Cold-formed Cs | As a channel |
| Tees | End for end about the vertical axis only, so the flange stays on top |
| Zs | Upside down about its own length only |
| Round HSS that are rolled or have a saddle cut | Any turn about their own length, and end for end |
| Angles, other round HSS | None: compared as placed |

So a beam with a hole near its left end matches a beam with the same hole near its right end, and a column with holes in one flange matches a column with the same holes in the other flange.

### Numbering

| Type | Part prefix | Assembly prefix |
|---|---|---|
| Column | c | C |
| Beam | b | B |
| Brace | br | BR |
| Plate (placed, end plate or base plate) | p | P |
| Clip angle of a connection | a | |
| Stair stringer | st | ST |
| Guard rail | hr | HR |
| Ladder | ld | LD |

Marks are numbered from 1 within each prefix. The order is: columns, then beams, braces, stair stringers, plates, guard rails, ladders and clip angles; within a type, by profile name in natural order (W8x10 before W12x26); then longer parts first.

Because numbering follows that order, adding or changing one part can shift the numbers of others. Your own rules can also number by grid line or level. Marks that are kept, because a drawing with them was issued, do not move: the others are numbered round them ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).

## Assembly marks

- Every part that is not welded to another part is the main part of its own assembly.
- End plates are welded to their beam, and base plates to their column, so they belong to that member's assembly.
- Two assemblies share a mark when their main parts share a part mark and their attached parts have the same marks at the same places (within 1 mm) and lie the same way, allowing the same turns as the main part, and the welds between them are the same: kind, size, one or both sides, all round, and the groove. A weld's length and inspection class do not count. Shear studs welded in the shop must match in size and place too; studs welded in the field do not count.
- The assembly prefix follows the main part: a beam with two end plates is a B assembly.

Plates you place with the {{ui:Plate}} tool are not welded to anything, so each is its own P assembly.

## Footing marks

Footings with the same length, width, depth, concrete text, bottom mat and starter bars share a mark: F1, F2 … in the order they were placed. Position and rotation do not count.

## Bar marks

Bars with the same size, shape and dimensions A, B and C (rounded to the millimeter) share a mark across all footings. The mark is the bar number, F, and a counter per bar size: 5F1, 5F2, 6F1. A long-way bar and a short-way bar of a square footing are the same bar and share a mark; the schedule's {{ui:Used for}} column lists both uses.
