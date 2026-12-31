---
title: Cut list
summary: Nest the beams, columns, braces and stringers into stock lengths with saw kerf, with shop splices if you want them, and see how many bars to buy and the waste.
section: tasks
order: 46
keywords: cut list, nesting, stock length, bar, kerf, saw, drop, offcut, waste, combining, purchase, multiple, splice, shop splice
---

The {{ui:Cut list}} tab, under the view, works out how to cut the model's linear parts from stock bars: how many bars of each length to buy for each profile and material, what goes on each bar, and the waste.

For reinforcing bars, see [Cut the bars from the lengths that are sold](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold).

## Set the stock

At the top of the tab:

- **Stock lengths (mm):** the lengths you can buy, separated by spaces, for example `6000 12000`, or 20 ft and 40 ft bars as `6096 12192`. Up to eight.
- {{ui:Other lengths for some profiles}}: when your supplier sells some profiles in other lengths. Write the profiles, a colon and their lengths, with a semicolon between rules: `W*: 12000; HSS* L*: 6000 9000`. A name that ends in `*` takes all that start so; when two rules fit a profile, the longer name counts. All other profiles keep the lengths above.
- **Saw kerf (mm):** what each cut takes (3 to start).
- **End trim (mm):** cut off the end of every bar before the first piece (0 to start).
- **Keep drops from (mm):** a drop at least this long goes back to stock; shorter is scrap (500 to start).

These are kept in this browser, like the other [settings](topic:settings).

## How it nests

- Every beam, column, brace, stair stringer and clip angle, by part mark and count. Plates are not cut from bars: they are listed under {{ui:Plates to cut}} with their true area and weight (see [Plates of any shape](topic:shaped-plates)). {{ui:Plate sheets}}, below that list, lays their blanks on sheets; [Plate nesting](topic:plate-nesting) lays their true shapes on your own sheets.
- Grating (platform decks, stair treads and landings) is bought to size, not cut from plate: it is not under {{ui:Plates to cut}} and not on the {{ui:Plate sheets}}. Its marks, sizes and weights are in the {{ui:Bill of materials}}.
- Each profile and material on its own.
- Longest pieces first, each into the first bar it fits; a new bar starts as the longest stock length. Then every bar is bought as the shortest stock length that still takes its cuts.
- Each cut takes the kerf (none after a cut that ends exactly at the bar's end); each bar loses the end trim.
- A piece longer than every stock length is listed under **Longer than any stock**, not nested: splice it (see [Splices](topic:splices)), add a longer stock length, or let the cut list splice pieces.

## Splice pieces to buy fewer bars

Tick {{ui:Splice pieces to buy fewer bars}} when your shop joins pieces before fabrication. It is off to start.

- A piece longer than every stock length is cut in two, or in three when two are not enough.
- A shorter piece is spliced only when that saves a bar, at no more than two splices for each bar saved. A piece up to 6 m long gets one splice; a longer one may get two.
- No piece of a spliced part is shorter than {{ui:Shortest piece of a splice (mm)}} (1000 to start).
- A splice stays at least 150 mm from the holes, copes and welded parts of every part with that mark.
- {{ui:Never splice (marks or profiles)}} keeps parts whole: marks or profile names separated by spaces. A name that ends in `*` takes all that start so: `L*`, `HSS6x6x1/4`, `br3`. Use it for braces with a protected zone, rods, or members in view.
- {{ui:Root opening of a splice (mm)}} (0 to start) is taken off the pieces at each weld, half from each side, so the joined part comes out at its length.

On a bar, `b12 (1/2) 4200` is the first of the two pieces of b12. The list of shop splices, under the bars, gives every spliced part and the place of its splices, from the part's start.

With splices on, {{ui:NC files}} also writes a file for each piece to saw, numbered TR-01 on: pieces with the same profile, material and length share a number. These files only saw, square and without holes. Drill, cope and trim the part once it is joined and straight, from the file of its own mark; a table in the same ZIP says which parts each piece goes to.

The list says where a splice goes, not how it is made. Design the weld, and have the engineer of record accept the splices and their places. The model, its weights and its drawings do not change. The result is a good one, not proved to be the best.

## Read it

- **Summary:** per profile and material, the pieces, the bars to buy (for example "2 × 12000, 1 × 6000"), the meters bought and used, and the waste.
- **Bars and their cuts:** every bar, its stock length, its cuts as part mark and length, and the drop, kept or scrap.

{{ui:Download CSV}} saves the tables as `<name> cut list.csv`. {{ui:Excel, every list}} saves them with every other list in one workbook.

Profiles and materials are not mixed on a bar, nor thicknesses or materials on a plate sheet. Under {{ui:Plate sheets}} a shaped plate takes its whole blank, the rectangle it fits in; to lay plates out by their true shape, see [Lay plates out on sheets for cutting](topic:plate-nesting).
