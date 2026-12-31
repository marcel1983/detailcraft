---
title: Check marks and the bill of materials
summary: Read the part and assembly marks DetailCraft gives every piece, check the bill of materials, and download it as CSV.
section: tasks
order: 100
keywords: marks, numbering, part mark, assembly mark, piece mark, bom, bill of materials, material list, weights, bolt list, csv, numbering
---

DetailCraft marks the model by itself. There is nothing to run: after every change it works out which parts are the same piece of steel and gives them one mark. For other prefixes, numbers or series, [set your own mark rules](topic:set-mark-rules).

## Where marks show

- The {{ui:Part marks}} list in the {{ui:Model}} panel: each mark with its profile, length and count. Click one to select the first part with that mark.
- The {{ui:Properties}} panel of a selected member (and the **Part marks** list in the left panel): {{ui:Part mark}} and {{ui:Assembly}}. The panel heading also carries the mark, for example "Beam b1".
- The {{ui:Bill of materials}} tab, the CSV, the NC file names, the shop drawings and the IFC export (as each element's tag).

## How parts are marked

- **Part marks:** c for columns, b for beams, br for braces, st for stair stringers, p for plates (including end plates and base plates), a for clip angles, hr for guard rails, ld for ladders. Then a number: c1, c2, b1, p1 … When parts sit in more than one phase, a phase number comes first, for example 2-b1.
- **Assembly marks:** C, B, BR, ST, HR, LD or P. An assembly is a main member, the plates welded to it and what is welded to those, such as a beam with its two end plates, or a column with its base plate.
- Two parts share a mark when they have the same profile, material and cut length, and the same holes, slots, copes, end cuts, bends and weld preparation, even if one is turned end for end or upside down relative to the other.
- Numbering runs columns first, then beams, braces, stair stringers and plates; within each, by profile name, then longest first.

The full rules, including which turns count for channels and angles: [Mark rules](topic:mark-rules).

:::warning
Until a mark is kept it can change: adding a part, changing a profile or adding a hole can move b3 to b4. Marks are kept when you issue a drawing that shows them. If the BOM, NC files or shop drawings leave your office before that, choose {{ui:Keep all marks}} first.
:::

## Keep the marks of what you issued

Issuing a sheet ([Issue drawings and revisions](topic:drawings#issue-drawings-and-revisions)) keeps the marks of the assemblies, parts and footings it shows. {{ui:Keep all marks}}, at the top of the {{ui:Bill of materials}} tab, keeps every mark of the model at once. The line beside it says how many are kept.

- A kept mark stays with its piece whatever else changes. New and changed pieces take numbers nobody has had.
- When every piece with a kept mark is changed, the mark stays: it is a revision of that drawing, and an issued sheet says it changed since its last issue: an assembly drawing, and a part drawing too once you have issued it ([Issue a part drawing](topic:shop-drawings#issue-a-part-drawing)). Re-issue it and send it to the shop again.
- When only some of them are changed, those take a new mark and the others keep theirs.
- Pieces alike in steel but with bolts of another grade, diameter or length fitted at the shop get different assembly marks. Where such a mark was already issued it stays on all of them, and so it does in a project made before this version once any plan, detail or part drawing was issued, and {{ui:Problems}} says so: {{ui:Drawings}}, {{ui:See what changes…}}, {{ui:Give them marks of their own}} splits it. Bolts fitted on site never split a mark; the sheet lists them by place.
- Assemblies that differ only in a weld had one mark before DetailCraft compared welds. If such a mark is kept, it stays with most of its pieces and the others take a new one: check the welds of that drawing and issue it again.
- The number of a piece that was deleted is not used again.
- {{ui:Renumber everything}} lets the kept marks go. Use it only before anything has gone to the shop: an issued drawing may then name another piece. Undo brings them back.

Sheets issued in a version of DetailCraft without kept marks keep theirs from their next issue, or with {{ui:Keep all marks}}.

A kept mark does not close its quantity: an equal piece added later takes the same mark. To close marks and quantities together, and keep them even from {{ui:Renumber everything}}, [send the pieces to production](topic:send-to-production).

## Read the bill of materials

Open the {{ui:Bill of materials}} tab at the bottom. It has three tables.

**Parts**, with the total steel weight in the heading:

| Column | Meaning |
|---|---|
| Part mark | Click it to select the first part with this mark |
| Type | beam, column, brace, stringer or plate |
| Profile | For example W16x26 or PL20x180 |
| Material | The grade you set |
| Length (mm) | Cut length, after connections |
| Count | How many |
| Unit weight (kg) | Profile mass per meter × length |
| Total weight (kg) | Unit weight × count |

The last row gives the total count and weight.

When a beam has [camber](topic:place-members#camber-a-beam), the parts table has one more column with it.

**Assemblies:** each assembly mark, its main part, all its parts (for example "b1 + p1 + p1"), count, unit weight and total weight.

**Bolts and anchor rods:** grouped by kind, diameter, length and grade, with a count, then their nuts and washers by diameter and grade. They are counted as the model has them: one nut and one washer on every bolt of a connection or a stair and on every anchor rod, with no round washer under a plate washer. A bolt you place on its own is listed without them, because the model does not say what it holds. The last column is an estimate of the weight, for A325 and A490 bolts in inch sizes, from Table 7-18 of the AISC Steel Construction Manual, 15th edition (a bolt's has its nut in it). Other bolts and anchor rods have no weight, and a line under the table says how many. Shear studs are here too, the ones welded in the shop apart from the ones welded in the field, with the weight of their shank and head.

:::note
Weights are gross at the start: holes and copes are not taken off. A line over the table says which weight is shown. For net weights, beside the gross ones or instead of them, use {{ui:Weights on the lists and drawings}} in [DetailCraft settings](topic:settings#drawings). Bolts, nuts, washers and welds are not in the steel weight. Shear studs welded in the shop count in the weight of their assembly, not in that of the part.
:::

## Site bolts by place

{{ui:Site bolts by place…}}, in the {{ui:More}} menu of {{ui:Output}} and beside the bolt list, is for the crew that puts the steel up. It has two lists:

- **To send, by size:** how many bolts, anchor rods, nuts and washers of each size the model has, how many spares, and how many to send.
- **Site bolts, by place:** one line for each joint and size, with the level, the place on the grid, the marks of the pieces it joins, how the bolts are tightened when the model says it, and how many. Anchor rods come last.

Type the spares, a whole percentage from 0 to 20; it is 2 until you change it, and the project keeps it. It is the same figure as the spares on the assembly sheets. It is rounded up once on all the bolts of a size: 25 joints with 4 bolts each take 102, not 125.

Each bolt is in the list once. One that holds a beam at each side of a girder is under the three marks. Bolts put in at the shop are not in the list, and a line says how many they are. A bolt of a frame or one you place on its own has no nut or washer in the model: a line says how many, so that you add them before you order.

Where the project has no level within 300 mm of a joint, the list gives the height of the joint instead. Save it as PDF, Excel or CSV. To choose the columns yourself, start from {{ui:Site bolts by joint}} in [Lists in your own format](topic:own-reports).

## Download it

Choose {{ui:Download CSV}} in the tab, or {{ui:BOM}} in the {{ui:Output}} group. The file `<name> BOM.csv` holds the three tables one after another, each under its title, with a blank line between, and notes that say what the weights are. It opens in any spreadsheet program.

{{ui:Excel, every list}}, beside it, saves one workbook, `<name> lists.xlsx`, with every list on its own sheet: parts, assemblies, bolts, the weight report by phase, welds, the cut list, the plates to cut and, when your mark rules ask for it, every piece on site; then the site bolts by place and how many to send, with the numbers as numbers and notes on the last sheet. In feet and inches, lengths go in as decimal inches.

For a list with your own columns, order, totals and page, see [Lists in your own format](topic:own-reports).

## Lists, drawings and files of a part of the job

{{ui:Take out information}} makes the lists, drawings, NC files and IFC of everything, of what is selected, of a phase or of a level. It is in {{ui:More}} of {{ui:Output}}.

1. Choose of what. A column counts on the level where it starts; a beam, on the level of its top.
2. Look at what goes in, beside it. Connections with one side left out are named.
3. Choose what to make. The window stays open, so you can make several.

The marks are those of the whole job. The quantities are only of what goes in, but for the drawings: each keeps the number and the quantity it has in the whole job.

## Check before you send

1. Open the {{ui:Problems}} tab and clear every line. A connection that could not be built adds no plate, holes or bolts, so the BOM would be short.
2. Look for marks you did not expect. Two beams you think are the same but with different marks usually differ by a hole, a cope or a cut length; select each and compare.
3. Save the model, then make every export from that saved state.
