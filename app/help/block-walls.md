---
title: Walls of block and brick
summary: Draw a wall with two clicks and it is laid by pieces: courses, whole, half and cut pieces, doors and windows, the lengths that need no cut, a drawing with its elevation and a list to buy by; with tie-columns and bond beams if you choose them. No strength.
section: tasks
order: 43
keywords: block wall, brick wall, masonry, CMU, concrete block, brick, course, courses, running bond, stack bond, mortar, joint, half block, cut, waste, modular length, lintel, door, window, confined masonry, tie-column, bond beam, castillo, dala, NTC, TIECOLUMN, BLOCKWALL, BRICKWALL, BLOCKLIST, MURODEBLOCK
---

{{ui:Block or brick wall}} is in {{ui:Place}} › {{ui:More}}. In the {{ui:Drafting classic}} menus you can type `BLOCKWALL` or `BRICKWALL`, and `BLOCKLIST` for the lists.

:::warning
This is **detailing and placing only**. A wall of pieces alone has no bars and no grout. Strength, stability, lintels, foundation and seismic design are not checked. They are for an engineer.
:::

## Draw the walls

1. Choose the {{ui:Piece}} and the height. The first time the program takes the first piece of its list.
2. Click where the wall starts and where it ends. Each next click adds a wall from the end of the last one.
3. Press Enter to stop, or click the first point again to close the chain. Backspace takes the last wall back.

Each wall is one undo step. Under {{ui:More}} are the name, the side of the clicked line, the foot, the joints, the bond, where course 1 begins, and the waste.

Corners of walls of pieces alone are not worked out. Each wall is counted by itself, so where two walls meet the pieces of the corner are counted in both. {{ui:Problems}}, the list and the drawing say so.

## From a generic wall

Select a straight [generic wall](topic:reinforced-concrete#generic-walls) of type {{ui:Masonry}} with a level top, choose the piece and press {{ui:Detail this wall}}. Its ends, side, openings, name, group and phase stay. Its thickness becomes that of the piece, and you are told. One undo brings the generic wall back.

## The pieces

The sizes in the list are those of the piece itself, without the joint. Apart from the US blocks they are a **proposal**: sizes change from maker to maker, so verify them on site. {{ui:Other size…}} lets you type length, height, thickness and where you have the size from.

With feet and inches the US blocks stand first, with joints of 3/8 in.

## Lengths with no cut pieces

The panel says how many courses the wall has and how many pieces are whole, half and cut. If its length is what makes the cuts, it offers the nearest lengths that need none, and sometimes an upright joint a little wider or narrower. One click takes it. Nothing is changed by itself.

Cut pieces can also come from an opening or from the top. An opening has buttons that move its side to a joint and its sill or head to a course.

## Doors, windows and holes

{{ui:Opening, door or window}} works on these walls as on the others: click the wall. Drag the grips of an opening, or open it in the panel and type its place and size. What is left over or under an opening, and is too low for a cut piece, is to be made up with mortar; {{ui:Problems}} and the drawing say where. Lintels are not made.

## Tie-columns and bond beams

Mark {{ui:With tie-columns and bond beams}} in the form or in the panel, and the wall becomes a confined wall. First you choose the class of building and the size and bars of the tie-columns and bond beams. {{ui:Ties, cover, laps and foot}} has the rest. What you leave empty there is worked out. Clear the mark and the wall is of pieces alone again; each is one undo step.

The program puts a tie-column at each end, at crossings, at the sides of openings that need them, and between where the distance asks for it. Bond beams go at the foot, at the top, and where an opening or the height asks for one.

- **By a click.** {{ui:Tie-column or bond beam}} is in {{ui:Place}} › {{ui:More}}, or type `TIECOLUMN`, or `BONDBEAM` to begin with bond beams. Click a wall to add one and click one to take it out. A tie-column that was taken out comes back with a click at its place. Bond beams need an elevation or the 3D view.
- **By number.** The list of places in the panel says where each one is and why. Type a number to add or move one, or press {{ui:Take out}}.

A tie-column at an end, a crossing or an opening is not moved: it goes with it. Where two confined walls cross there is one tie-column for both, and taking it out changes both. The panel of either wall puts it back.

The wall is compared with the detailing minimums of **NTC-Mampostería 2023** (Mexico City). {{ui:Problems}} gives the clause of what does not meet them and what to do. Values marked as a proposal or as from one source are to be confirmed. The text that was read is not the official copy, and no comparison says that the wall is strong enough. The responsible engineer gives the class of building and how the bars go into the foundation.

The sheets add the sections of each type, the crossings, the foot and a table of types. The lists add concrete and forms, and the bars go in the bending list.

## The drawing

Each wall has a sheet in {{ui:Drawings}}, MW-01, MW-02 and so on:

- its elevation by courses, with the cut pieces hatched and lettered;
- the plans of courses 1 and 2, with an arrow that shows from where the elevation is seen;
- the count of its pieces, its notes and the dimensions of the openings.

A long or high wall goes on over more sheets. On a small paper the count has a sheet of its own.

## The lists

The tab {{ui:Block walls}} has the walls, the cut pieces with their sizes, and the pieces to buy, for all walls, by wall or by phase, also as CSV. They are in the workbook with every list too.

- A cut piece is counted as one whole piece, and so is a half piece. What is left of them is not used again.
- Waste and mortar are counted only if you type them, and the list says when the mortar has waste in it. Mortar is in litres for each square metre, from the maker of the piece.
- The pieces are not in any weight.

## With the rest of the program

- The walls are in 3D with a line at each course, and can be moved, copied, grouped, put in phases and hidden.
- They go out in the [IFC file](topic:ifc-export#what-is-in-the-file) and come back from it as they were.
- [Check by rules](topic:clash-check#check-by-rules-with-other-trades) finds the steel that runs into them.
- A project with these walls [needs this version of DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

Curved walls, walls with a sloped top and walls divided in two are not made by pieces. See [What is not built yet](topic:not-built-yet).
