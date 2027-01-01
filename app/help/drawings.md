---
title: General-arrangement and assembly drawings
summary: Make plans, elevations and one assembly drawing per assembly mark from the model, on A4 to A0, ANSI B to E or custom sheets, issue them with revision letters, and download them as PDF, DWG or DXF.
section: tasks
order: 62
keywords: layouts, model space, paper space, viewports, xref, background for other offices, layers, layer names, ncs, ctb, stb, plot styles, hidden lines, hidden line removal, dashed, revision cloud, clouds, revision triangle, anchor bolt plan, anchor rods, rod schedule, base plate schedule, setting out, issue, revision, rev, revision table, re-issue, issue log, as issued, old revision, reprint, copy of a sheet, transmittal, dwg, dxf, cad file, export drawings, drawings, general arrangement, ga, plan, elevation, assembly drawing, sheet size, paper size, a4, a3, a2, a1, ansi b, ansi c, ansi d, tabloid, 11 x 17, 22 x 34, pdf, print, scale, title block, model ref, section, cut, detail, enlarged detail, custom view, section mark, note, notes, leader, arrow, annotation, weld symbol, cloud, rectangle, unattached, standard notes, concrete on plans, concrete outline, dc-concrete, no paint, faying surface, masking, set-back, center to center, a0, ansi e, upright, portrait, custom size, dimension object, side title block, office name, address, drawn by
---

Choose {{ui:Drawings}} in the {{ui:Output}} group. DetailCraft makes the whole set from the model as it is now. Nothing is stored but the [copies of issued sheets](topic:drawings#see-and-print-a-sheet-as-it-was-issued): change the model, open {{ui:Drawings}} again, and the set is made again.

## What is in the set

- **Plans**, one per level that has something on it, looking down. Marks here and on elevations keep clear of each other and of the steel around them; where there is no room beside a member, its mark stands a little off with a leader line to it. On a very crowded sheet, choose a larger size. A beam with shear studs or camber says so after its mark: [24] c = 20 is 24 studs and 20 mm of camber.
- **Elevations**, one per straight grid line with the members within its depth of it: 1 m each side unless you [set another depth](topic:elevation-depth). The sheet says the depth under its title. A [named plane](topic:work-planes) has one when its {{ui:Drawing}} box is ticked. With [several grids](topic:grids-and-levels#add-a-turned-skewed-or-radial-grid) each elevation has the lines and levels of its own grid, and leaves out steel past the ends of its line that stands in another grid.
- **The anchor bolt plan**, when the model has base plates: every base plate seen from above with its column and anchor rods, the grids with their dimensions, a typical detail of each rod pattern (BP1, BP2 …) with the rod spacing and edge distances, and two schedules: the anchor rods by mark (R1, R2 …: quantity, diameter, length, projection above the plate, embedment, grade) and the base plates by grid (column, pattern, plate, rods, top of plate and, where there is grout, its thickness and the top of the concrete). A column off the grid is located by its coordinates. With two grids or more each way, every bay shows its two diagonals and their length, where the sheet has room for them, and a note gives the diagonal from corner to corner: measure both ways on site, and equal figures mean the layout is square.
- **Assembly drawings**, one per assembly mark: front, top and end views, chained dimensions to holes and plate edges, the part list, loose bolts and rods, and weld and hole notes. Each welded plate has a fillet weld symbol in the front view (AWS A2.4): the arrow points at the joint, the triangle below the reference line means the arrow side, a second one above it the other side too, the figure to its left is the weld size in mm, and a circle where the arrow meets the line means all around. A groove weld has a bevel in place of the triangle, with a break in its arrow toward the edge that is beveled and CJP, or PJP's S(E), as [End plates](topic:end-plates) and [Flange plates](topic:flange-plates) explain.
- **The sheets of a tank** made with a form: general, shell unrolled, bottom, anchors and openings. See [The sheets of the tank](topic:tanks#the-sheets-of-the-tank).

**Field connections.** When the model has beam, splice, mitre or gusset connections, the set has one or more sheets with a detail of each kind (D1, D2 …): the joint seen from the side, and a section or a view from above where one view does not say it all. Beside its number each detail has how many joints it stands for and the marks they join; under it, the site bolts with diameter, length and grade, the site weld if there is one, and the plates. A flag on a weld symbol means it is made on site; shop welds are on the assembly drawings, and here too for flange plates. Like joints share a detail when their parts, bolts and plates are the same. Base plates are on the anchor bolt plan. Each plan writes the detail's number (D1, D2 …) beside the joints at its level.

Bolts placed one by one, or read from an IFC file, get a detail too ({{ui:Bolted joint}}) when they hold two assemblies together; bolts that stay within one assembly are put in at the shop and get none. Such bolts are seldom in the same place to the millimeter, so joints that differ by up to 6 mm and 2°, and a joint and its opposite hand, share one detail: read each part's own drawing for its exact holes.

**Hidden lines.** Plans and elevations leave out the lines of a part where a part wholly in front of it covers it (a beam seen end-on behind a column). Assembly drawings draw a plate dashed where the main part covers it: behind the web in the front view (seen from the part's −u side), under the top flange in the top view. Parts that sit at the same depth, or overlap in depth, are both drawn in full.

**Loose bolts.** Bolts fitted on site do not split an assembly mark, so pieces with one mark can need different ones: another grade, or a longer bolt at a thicker flange. The sheet then says so and lists the bolts of each group of pieces, with the grids and the elevation where they stand.

**Shear studs.** An assembly drawing shows the [studs welded in the shop](topic:place-members#put-shear-studs-on-a-beam) in its views, with a row of dimensions named Studs, their height and the distance between rows, and lists them with their weight. Studs welded in the field are only a note. In feet and inches, equal spaces in this row are always one figure; ± after the space says it is rounded, and the total is the one to go by. An assembly with shop studs keeps the usual views when the stacked ones are chosen.

**One label for a pair.** On an assembly drawing, plates that stand at the same place, such as a stiffener on each side of the web, share one label and one weld symbol; the notes count the places.

Each sheet has a title block with the drawing number, the scale, the model name, the date, the sheet number with the sheet size, and the model ref: a code made from the saved model, so a print can be matched to the model it came from. The date is the day the drawings are made, by your computer's clock and time zone; the revision table keeps the day of each issue. Shop drawings, concrete drawings, PDF reports and the headers of DWG, IFC and KISS files go by the same clock.

## How the dimensions are written

Assembly and part drawings give the length in rows under the view:

- Three or more equal spaces are one figure: 3 @ 75 = 225. A space that is not a whole number keeps one decimal: 3 @ 63.5 = 190.5. In feet and inches they are one figure only when the space as written times their number is the total as written; otherwise each space is written, some 1/16 in. longer than others, and together they give the total.
- A figure with no room between its ticks is left out of the row, not printed over the next one. The running positions under the row, measured from the left end, give it.
- On an assembly with many parts, the edges of its plates and the holes of the main part have a row each, named {{ui:Plates}} and {{ui:Holes}}. The holes of a welded plate are on that plate's own drawing, and so are their heights when the view has no room for them.
- On a part drawing, the holes of the web are dimensioned under the elevation and those of the flanges under the flange plan. If the bottom flange has its holes elsewhere, it gets its own row.

The figures of a row add up to the overall length below it.

If your shop drills every part from its own drawing, choose {{ui:Where the plates go}} under {{ui:Dimensions on assembly drawings}} in [DetailCraft settings](topic:settings#drawings). Assembly drawings then dimension the place of each welded part and the overall sizes; the holes stay drawn, and a note sends the reader to the part drawings. The choice changes every assembly sheet, so sheets already issued show as changed.

Choose {{ui:Where the plates go, one hole of each}} when the fitter also checks each plate by a hole. Every welded plate then gets one hole on the views along the member, or its first and last when the holes are not centred on the plate. A sloping plate gets two positions: where it meets the member and its farthest point. The main part keeps all its holes, and the end views keep the full pattern.

Turn on {{ui:Cut a section at each group of plates}} for lettered sections instead of the views of the two ends. A–A is nearest the far end; the arrows on the front view point the way each section looks, to the start. Groups with the same parts in the same places, lying the same way, with the same holes and welds share a letter and are drawn once. When the sections do not all fit on the sheet at 1:20 or larger, the drawing keeps its end views: choose a larger sheet. The weld symbols move to the sections.

Turn on {{ui:Add the view from below}} for a third view under the top view. It shows the other flange from outside, with its far side up. A sheet without room for it, such as A3, leaves it out: choose a larger one.

Under {{ui:Assembly drawing}}, choose {{ui:Three stacked views, each with its dimensions}} to give the fitter the flange, the web and the other flange one under the other. Each view has its own rows: both faces of every plate, so the thickness and the clear distance are there to read, one hole of each drilled plate, and the overall length on top. The chain is on the line and the running positions stand at the ends of the extension lines, from the member's cut start; a base plate is negative. Beside each group of plates are the widths and the hole gauges. (N/S), (F/S) and (B/S) mean near side, far side and both sides of the web. It is for beams, columns and braces with square ends; the rest, and members too long for the sheet, keep the usual drawing.

When the cut list splices members to buy fewer bars, the assembly drawings say so: the pieces (TR-01 on, the same as their NC files), where the joint is, the lengths to saw and the root opening. The part list has them under their member, by their cut lengths and with no weight, as it is already in the member's; when only some of the members with the mark are spliced it says how many. It cannot say which: members with one mark are interchangeable. The stacked views also mark the joint, give its place in the overall row and draw it with its welds. With a root opening of 6, 10, 12 or 13 mm the joint is a single V over a backing bar; with any other the drawing leaves the preparation to your welding procedure. DetailCraft does not design the splice: the engineer of record approves its place and its joint.

To send sizes and places for approval before the marks matter, turn on {{ui:Add approval sheets}} in the same settings. The set then has every plan and elevation once more, numbered AP-01 on, with the section of each member instead of its mark. The other sheets keep their numbers.

Turn on {{ui:List where each assembly goes}} to get a table on every assembly drawing with the grid lines, the quantity and the levels of the assemblies with that mark. A/1–2 is on grid A from grid 1 to grid 2; B+1500 is 1500 mm past grid B. When the sheet has no room for all of them, the last line says how many are left out. The first level is that of the end named first, whichever way the beam was drawn; where both ends have the same name, the lower level comes first.

## Choose how dimensions are made

Under {{ui:How shop and assembly drawings are dimensioned}} in [DetailCraft settings](topic:settings#drawings) you choose, for every assembly and part drawing of the set:

- {{ui:Dimensions}}: {{ui:As before}} (along the member a chain with the positions from its first station under it; across it, the positions only where a figure has no room), {{ui:Chained}} (the positions only where a figure has no room), {{ui:From one end (ordinates)}} (the positions from the first station, no chain) or {{ui:Chained and from one end}}.
- {{ui:Units on the drawings and lists}}: {{ui:Millimeters}} (the start) or {{ui:Feet and inches (to 1/16 in.)}}. See [Feet and inches](topic:drawings#feet-and-inches).
- {{ui:Figure height}}: 2.2 (the start), 2.5, 3 or 3.5 mm. Larger figures put the dimension lines farther apart.
- {{ui:Positions count from}}: {{ui:The start of the member}} (the start), {{ui:The far end}} or {{ui:The middle, to both sides}}, which gets a 0 of its own where no hole or edge stands there. From the far end only along the member. The three stacked views keep counting from the cut end, and a note on the assembly drawing says where the positions count from.
- {{ui:Least space between figures}}: more room where the positions stand close together, or where a figure of the chain only just fits.
- {{ui:Equal spaces as one figure (3 @ 75 = 225)}}: turned off, every space has its own figure.
- Which groups are dimensioned: holes; the edges of the welded parts and a plate's corners; heights across the member; the overall length and height. Holes left out are still drawn, and a sheet that leaves a group out says so in a note, so a missing figure is never taken for a forgotten one.

The figures always come from the model: these settings only choose which are shown and how. Plans and elevations keep their own dimensions, in the figure height chosen here. A change redraws every sheet; when sheets you have issued would show as changed, it [asks first](topic:drawings#rules-by-kind-of-part-and-sheet). These settings are kept in this browser, unless the project keeps its own ([Rules by kind of part and sheet](topic:drawings#rules-by-kind-of-part-and-sheet)).

## Rules by kind of part and sheet

Under a sheet, in the {{ui:Drawings}} and the shop drawing window, {{ui:Dimensions}} says what sets its dimensions, and {{ui:Dimension rules…}} changes it. In {{ui:Applies to}} choose:

- **This sheet**: its settings hold for this one sheet. **Use for all beams** (or columns, plates …), in the bar, then makes them the rule for its kind and takes them off the sheet.
- **A kind of part**: beams, columns, braces, plates, angles, tubes or stairs. The rule holds for the part drawings and the assembly drawings whose main part is of that kind.
- **A kind of sheet**: plans, elevations, anchor plans or field connections. These have fewer settings: plans and elevations take the figure height, the units and whether [rolled members](topic:drawings#rolled-members-on-the-drawings) are dimensioned.
- **The whole project**.

On a sheet with several small parts, each follows the rule of its own kind, and what you set in {{ui:This sheet}} holds for all of them. The sheets of sections and details (D-01 on) follow the project, with the figure height and the units.

A sheet follows its own settings first, then the rule for its kind, then the project, then this browser. Each list offers the value that would hold without the rule, and says where it comes from; choose it to leave that setting open. An HSS brace follows the rule for braces, and the one for tubes in what the first leaves open; an angle brace likewise with angles. {{ui:Take this rule out}} removes all of it. Rules are saved in the model file and in [project templates](topic:settings#project-template), and can be undone.

**Issued sheets.** When a change of these rules, of the sheet size or of another drawing setting would make sheets you have issued show as changed, DetailCraft lists them first. {{ui:Only sheets not issued}} leaves them as they are: each keeps, as its own, the settings it had. The title block, the table of places, the shop splices and the rolling tolerance belong to the whole set and cannot be kept for one sheet; the question says how many sheets change even so. For the next revision, open the rules on such a sheet: {{ui:Take this rule out}} and {{ui:Follow the set again}} let go of what it kept.

**Moved dimensions.** When a dimension you moved, hid or added has nothing left to apply to (you moved a row of holes, and the rule leaves holes out), it is listed too. It stays in the file and applies again if the dimension comes back.

### Keep the drawing setup in the project

The sheet size, title block, layout, cut list splices and dimensions start as settings of this browser, so a colleague with other settings gets other sheets from the same file. {{ui:Keep drawing setup in this project}}, in the same window, saves them in the model: everyone who opens the file gets the same sheets. From then on {{ui:Settings}} changes them for the project. {{ui:Use each browser’s settings again}} lets them go. An office title block template made from a DXF file stays in the browser: give its file to your colleagues, or they see the generic title block. The words on the sheets follow each person's language.

## Move or hide a dimension

The bar under the sheet, in the {{ui:Drawings}} window and the shop drawing window, has its buttons in groups: {{ui:Dimensions}}, {{ui:Marks and views}}, {{ui:Notes and welds}}, {{ui:Sections and details}} and {{ui:Sheet}}. Choose a group to see its buttons, or click something on the sheet: its group opens.

Click a dimension: a box shows what you picked, and the bar names it. Then:

- **Move it**: drag it across its line, or press the arrow keys (1 mm; with {{key:Shift}}, 5 mm). A chain or a row moves as one, its name with it; the extension lines still start at the steel.
- **Hide it**: {{ui:Hide dimension}}, or {{key:Delete}}. {{ui:Show the hidden dimensions}} brings back every one hidden on the sheet.
- **Put it back**: {{ui:Dimension back to its place}}.
- **Add one**: {{ui:Add a dimension}}, then click two points of the steel in one view: the blue dots are the hole centres and the corners of the parts. It runs the way the two points are farther apart, horizontal or vertical, and goes outside the view on the nearer side; move it like any other, and {{ui:Remove}} takes it away. {{key:Esc}} stops adding.
- **Go to its connection**: a dimension of a connection's holes or plates has a button for each connection it measures, under the sheet. It closes the window, selects that connection and marks in its properties the parameters whose value is one of the dimension's figures (the 75 of a row of holes: the pitch). Change it there and open the window again: the sheet is made from the model as it is now. When no parameter has that figure, the dimension comes from where the parts are, and the message says so.

Each change can be undone, and it is saved in the model file, so it comes back every time the set is made, in the PDF, DWG and DXF. A dimension is known by what it measures, and an added one by its two points. When the model changes that (a hole added to a row, a length changed, a point no longer there), the dimension is drawn as made (an added one is not drawn) and {{ui:Unattached}} in the bar lists the adjustment, to remove it; an adjustment is never put on another dimension. The figure is always the model's: you cannot type another.

## Rolled members on the drawings

The part and the assembly drawing show a [rolled member](topic:place-members#curve-a-member-rolled) twice: straight, as the saw cuts it, and **as rolled**, at one true scale. When the sheet has no room, the view as rolled goes on a sheet of its own behind it: b7 R after b7, A-B7 R after A-B7. It is issued, moved, hidden and sent to PDF, DWG and DXF like the others.

- **The view** has the start and the end, which way it is seen, where the outside of the bend is, the points of tangency (T, with their distance along the piece), each radius and angle, the chord and the rise. A piece bent in two planes, or a helix, gets an elevation and a plan.
- **The run table** gives each run by its length, where it begins and ends along the piece, its radius to the center, the inside and the outside, its angle, chord and rise. For a helix: the radii in plan, turn, hand, rise in a full turn, slope, developed length, bend radius on the bar and twist. The bender has to confirm a helix.
- **An end that is not square to the piece** is trimmed after rolling, because the saw cuts the bar square. A table and the notes give its angles and how far each corner is short of the bar's square end, measured along the bar, and the elevation of the bar has the cut as a dash-dot line. Mark the cuts before the bar is rolled. Chord, rise and string are those of the trimmed piece; the string to expect before the trim is said beside it. The figures and points of a helix are those of the whole bar, before the trim.
- **To check it on the floor**, stretch a string between the two corners of the inside face, and measure from the string to that face at the numbered points; the table has each distance. A piece of several runs has a point at the top of each bend too. Where a string does not serve, the title of the table says what to measure from: the center line for two planes, the axis in plan for a helix.
- **The assembly** shows what is welded to the piece where it really is, with its place along the piece, along the line and off it. Each kind of joint has its weld symbol once.
- **Plans and elevations** dimension the chord, the rise and the radius where the arc is seen true. Where it is not, or it is too small on the sheet, the radius, the rise and the developed length follow the mark.

In {{ui:Dimension rules…}}, {{ui:Points to check a rolled member}} sets how many points; by its length they are about 750 mm apart. {{ui:Radius, chord and rise of rolled members}} turned off leaves those figures of a plan or an elevation in words after the mark. For {{ui:The whole project}}, {{ui:Rolling tolerance}} takes your own words, printed on every view as rolled; the app gives no tolerance of its own and checks none. A model that keeps one of these three opens in this version and later ones only.

**Sheets you issued before.** The part, assembly, plan and elevation sheets with a member rolled to an arc show as changed, because they now have these figures and views. Sheets without one do not change.

## Cut a section, enlarge a detail or add a view

{{ui:Sections and details}}, under the sheet in the {{ui:Drawings}} window and in the shop drawing window, has three buttons for the views you want beyond those the set makes on its own.

**{{ui:Section}}**

1. Click where the cut begins and where it ends, on any view of the sheet, or drag from one to the other. A line nearly level or upright is made so; hold {{key:Alt}} for any other angle.
2. Click the side to look to, or press {{ui:Turn round}}.
3. Type the {{ui:Depth}}: how far behind the cut the section shows. Empty shows all there is.
4. Choose the {{ui:Scale}} and the sheet, and press {{ui:Add}}.

What the cut goes through is drawn heavy and hatched. The section shows what its line crosses, no wider than the line. A short cut on a plan or elevation, about one member, shows only the part of the building that is on that sheet; a longer one shows all it crosses.

**{{ui:Detail}}**: click the middle, then how far it reaches, and choose a circle or a box and a scale. {{ui:Automatic}} picks one, never smaller than the view's, and the detail keeps it: when the sheet gets too full for it, it is not made smaller but left out and listed, to be put on another sheet. If the middle is just off the steel, the detail holds on to the nearest piece. The circle or box stays on the view with its number. A detail of an assembly or a part has its hidden edges and its holes dashed.

**{{ui:View}}**: the model, or on an assembly or part sheet that piece alone, as the 3D view is now, as a plan at a level, an elevation at a grid line or from one side. Turn on {{ui:Cut}} to take away what stands before a plane, and give a depth from there.

A new view goes where the sheet has room. When it has none, it goes to a sheet of its own: D-01, D-02 and so on, at the end of the set. You choose the sheet under {{ui:On sheet}}. The cut or circle says the sheet its view is on when it is another, and the view says where it is from. The views cut on part drawings that go to a D sheet are in the {{ui:Drawings}} window.

Click a view to drag it to its place, or use the arrow keys (1 mm; with {{key:Shift}}, 5 mm). Click a cut or a circle to drag it, whole or by an end or edge. {{ui:Edit view}} changes the name, depth, scale and sheet; {{key:Delete}} takes the view away. You can add dimensions in these views, and cut a section or a detail of one of them.

- **They follow the model.** A cut holds on to the member it crosses, and a long one across several pieces of a plan or elevation to the nearest grid line. It moves with it, and a deeper beam gets a longer cut. The name stays when plates or other sections come and go; the lettered sections of an assembly drawing skip the letters you use.
- **When its piece, level or grid line is gone**, a view is not drawn. {{ui:Unattached}} in the bar lists it with the reason, and offers {{ui:Attach again}} or {{ui:Delete view}}. One whose sheet is gone, or has no room for it, has {{ui:Put on another sheet}}; until then its mark is not drawn where it was cut either.
- They are saved in the model file, go in the PDF, DWG and DXF, can be undone, and count as part of the sheet when it is issued: a changed one gets a revision cloud.
- A view marks only the pieces that have room for it, and the line under it says how many have none. One of more than 300 parts is drawn as the plans and elevations are.
- Welds have no symbols in these views, and no dimension is put in them for you.
## Move or hide marks, weld symbols and views
In the same two windows you can move a mark, a label or a weld symbol where it is in the way, and whole views.
- **A mark or a weld symbol**: click it and drag it, or press the arrow keys (1 mm; with {{key:Shift}}, 5 mm). While you drag, it is shown in blue. A label more than 6 mm from its part gets a line to it; a weld symbol keeps its arrow on the weld, and when you take it to the other side of the arrow its line runs the other way, with the weld drawn as the standard asks. {{key:Esc}} lets go.
- **A view**: press {{ui:Move views}}, click a view and drag it, or use the arrow keys. Its title, dimensions, marks, cut marks and notes go with it. The front, top and bottom views move sideways together while {{ui:Keep views in line}} is on; turn it off to move one alone, and on again to put them back in line. {{key:Esc}} ends.
- **Hide it**: {{ui:Hide mark}}, {{ui:Hide weld symbol}} or {{ui:Hide view}}, or {{key:Delete}}. {{ui:Show the hidden mark or view}} brings it back. The main view and the lettered sections (A-A) can be moved but not hidden, because the rest of the sheet names them.
- **Put it back**: {{ui:Back to its own place}} for the one picked, {{ui:All marks and views back}} for the whole sheet.
Nothing can leave the sheet's frame. When something you moved runs over words or lines, red rings show where and {{ui:Check 1 overlap}} goes from one to the next; it is a warning, and it never stops you. What you did not move is not checked.
Moves can be undone and are saved in the model file, so they come back every time the set is made, in the PDF, DWG and DXF. A label keeps its distance from the part it names, so it follows the part when the model changes. An issued sheet where you moved something shows as changed. When the part or the view is no longer on the sheet, {{ui:Unattached}} in the bar lists what you moved, to remove it. Labels of a locked part can be moved too: the part does not change.
## Put notes, weld symbols and shapes on a sheet
In the {{ui:Drawings}} window and the shop drawing window, {{ui:Add to the sheet…}} under the sheet puts on it what the model does not say.
- **A note with an arrow, or a weld symbol**: click what the arrow points at, then the place of the text. The arrow goes to a hole, a corner or an edge of the steel when you click near one. {{ui:Add an arrow}} gives the same note a second one.
- **A note, a cloud, a rectangle, a circle or a line**: click the place of a note; press and drag a shape. {{key:Esc}} cancels.
- **Move it**: drag it, or use the arrow keys (1 mm; with {{key:Shift}}, 5 mm). Drag the point of an arrow to other steel, or the far corner of a shape to make it bigger. {{key:Enter}} or a double click edits it, {{key:Delete}} takes it away. {{key:Ctrl+Z}} and {{key:Ctrl+Y}} in the window undo and redo what you did in it since it opened, dimensions and issues too; the model's earlier edits are not touched.
- **What holds it**: a note is held by the steel under its point, else by a crossing of grid lines, its place in the view, or the paper; {{ui:Held by…}} changes that and leaves it where it is. Held by a piece, it goes with the piece when it is moved, made longer or renumbered. A point nearer the far end of a member stays at that end. You can put notes on locked members.
Notes are in the PDF, DWG and DXF. A new or changed one counts as a change of the sheet and has its revision cloud; one that was deleted has none, and the app says so when you issue.
{{ui:My standard notes}} keeps texts you use often, in this browser: {{ui:Keep this text}} while you write a note, or save them to a file and read it on another computer.
### Weld symbols by hand
The symbol is drawn as you fill it in. The arrow side is under the line and the other side above it. There are fillets, square, V, bevel, U, J and flare grooves, plug and slot, spot, seam, back or backing welds, a backing bar and surfacing, with size, length and pitch, depth and throat, root opening, angle, contour and finish, all around, field weld, staggered and the tail. Type lengths in millimeters or as feet and inches (1/4"). What looks incomplete is pointed out, not refused. A weld symbol put by hand is only drawn: it is not in the model or in the weld list, and not checked.
### Change a weld symbol of the model
Double-click it, or choose {{ui:Change a weld symbol…}} and click it.
- {{ui:Change the weld}} opens the connection it comes from, at its weld sizes: every sheet and the weld list follow. A weld that comes from no connection is changed in the properties of the piece.
- {{ui:Only on this sheet}} changes what this sheet says and leaves the model's weld. The notes of the sheet then send to its symbol for that weld and do not give the model's size; the drawings of its parts still do. A taller symbol that would lie on the steel or a text is put farther from it. When the model's weld changes later, the sheet draws the model's again and says that yours is out of date. {{ui:Hide it here}} and {{ui:Add an arrow}} are for this sheet too, and {{ui:Back as in the model}} undoes them all.
### Notes with nothing to hold on to
What you put on a sheet (notes, sections, details, moved dimensions and marks, its paper and scale) is about a piece. If you delete or change that piece, or give it another phase, and others are still as it was, all of it stays with them, on their sheet, at the same places also when they lie the other way round; the changed piece gets a mark and a sheet of its own, without it. If you change all the equal pieces, it goes with them. When the last one is deleted and another piece gets the mark, its sheet starts clean: nothing passes to a piece with another profile, length, holes or welded parts.

When the piece, the view or the grid line a note points at is gone, or the piece no longer reaches the point, the note is not put on something else: it is left out of the PDF, DWG, DXF and issues, shows in red where it was, and {{ui:Unattached}} under the sheet lists it. Attach it again, fix it to the paper or delete it. The list also has the dimensions, moved marks and views, and sections that have lost their hold, what is on a sheet that is not in the set any more, and the weld symbols changed on this sheet. Issuing asks first when there are any, and says how many of each.

## Choose the sheet size

Pick the size in the list at the top of the {{ui:Drawings}} window: {{ui:A4}}, {{ui:A3}}, {{ui:A2}}, {{ui:A1}}, {{ui:A0}}, {{ui:ANSI B}} (11 × 17 in), {{ui:ANSI C}} (17 × 22 in), {{ui:ANSI D}} (22 × 34 in) or {{ui:ANSI E}} (34 × 44 in). From A3 and ANSI C up, each is in the list upright too, and a size of your own can be typed in [DetailCraft settings](topic:settings#drawings). The set is made again on the new size at once, and the same size is used for shop drawings. It is also in [DetailCraft settings](topic:settings#drawings), and this browser remembers it.

- A bigger sheet draws at a larger scale. Scales are always standard ones (1:10, 1:20, 1:25, 1:50, 1:100 and so on).
- Text stays the same size on every sheet, so it stays readable when printed.
- On a small sheet a long, thin assembly can get a larger scale across its depth than along its length. The view title then says both scales, and the dimensions govern.

### Give one sheet its own paper or scale

Every sheet, in the {{ui:Drawings}} window and among the [shop drawings](topic:shop-drawings), can differ from the rest of the set. Show it and use the lists in the bar under it:

- **Paper**: another size for this sheet only. {{ui:Paper: as the project}} gives it back the size of the set. One PDF can have pages of several sizes.
- **Scale**: from 1:1 to 1:500, or {{ui:Other…}} to type one, as 1:12 or as 1 1/2" = 1'. Some sheets have more than one scale; the list before it chooses which: {{ui:Views}}, {{ui:Depth}}, {{ui:Width}}, {{ui:Sections}}, {{ui:End views}} or {{ui:Details}}.

A scale at which the drawing does not fit is not used: the bar says so and which one is used instead. Paper and scale are saved with the model, and changing them on an issued sheet means issuing it again.

When marks on a plan or an elevation are printed over each other, the {{ui:Drawings}} window names the sheets that are too full for their paper. Give them a larger one: the sheet itself is never changed on its own.

## The 3D view

An assembly with welded parts also gets a 3D view of it lying as in the front view, seen from its start, front and top. It goes in the largest room left on the sheet and is left out when that room is too small. It is a help to read the sheet, not to measure: the other views have the dimensions.

## Weight and paint area

The part list of an assembly drawing gives the weight and the surface to paint of each part, and their totals for one assembly. Both are gross, as in the phase report, unless {{ui:Weights on the lists and drawings}} in the [settings](topic:settings#drawings) asks for net weights; the headings then say "net". Gross means that holes, copes and the faces that touch in a joint are not taken off, and a tube counts its outside only.

## Put your office on the title block

Type your office's name, up to three address lines and who draws under {{ui:Your office}} in [DetailCraft settings](topic:settings#your-office). General-arrangement, assembly and shop drawings then carry them. With the title block in the corner, the name and address take a box at its right end, and who drew goes beside the date (on a shop drawing with that box, at its foot). With the block down the side, the name and address head the strip and who drew goes in its {{ui:Drawn}} box. The block stays the same size, so long text is wrapped, written smaller or, at the very longest, cut short. With the boxes empty the sheets are as before. Filling them in does not make an issued sheet show as changed. A title block of your own or one with a logo, chosen in {{ui:Title blocks…}}, prints the company and data typed in that window instead. The reinforcement drawings of concrete elements and the framing panel sheets do not carry them yet.

Your logo goes with them: choose a PNG or JPEG picture beside {{ui:Logo}} in the same settings. It stands above the name and address, in the box at the block's right end or at the head of the strip down the side. Without a name and address it has that box to itself.

- It keeps its own proportions and never covers a word or a line. A wide logo prints larger than a tall one, because in the corner it shares a box 48 mm wide with the words: they are written smaller when both do not fit.
- It is in the previews and the PDF files. Beside a DWG it is saved as a picture file, which the drawing links to. A DXF file has no picture: the name and address are there, and the logo's place is empty.
- Like the words, it does not make an issued sheet show as changed, so issue the sheet again yourself if it matters.

## Add a job number, a client or a field of your own

Open {{ui:Title block fields}} in the {{ui:Model}} panel, under the model's {{ui:Name}}. Each row is a label and its value. The first three labels are {{ui:Job no.}}, {{ui:Client}} and {{ui:Location}}: type a value beside the ones you want, type over a label to change it, or use the empty row for one more, such as "Contract" or "Your ref.". A model has room for six fields.

Every general-arrangement, assembly and shop drawing of the model then prints them, for example "Job no.: 2417-A   Client: Sample Steel". A label without a value is not printed, and a value without a label is printed alone. With the title block in the corner they go under the sheet's title (on a shop drawing, at the foot of the block). With the block down the side they go under the model's name. The PDF, DWG and DXF files carry them all.

- The values are saved in the model, so each job keeps its own. Changing one is one undo step.
- The labels are kept in this browser and offered, empty, in your other models. Clear a label to drop it.
- The block stays the same size, so many or long fields are written smaller, on two lines or, at the very longest, cut short. Look at a sheet before you send the set.
- They do not make an issued sheet show as changed, so issue it again yourself if the new words matter. Like any change to the model, they give it a new model reference.
- A title block of your own ([Use your office's title block](topic:drawings#use-your-offices-title-block)) prints them small under the sheet's frame. One that its project, client or drawn by box says already is not printed twice.
- The reinforcement drawings of concrete elements and the framing panel sheets do not carry them yet. The KISS and NC files take their job number from the model's name.

## Put the title block down the side

Under {{ui:Title block}} in [DetailCraft settings](topic:settings#drawings), choose {{ui:Down the right side}} for the layout of the U.S. National CAD Standard. The strip has, from the top: the project, the sheet's title, its status, its revisions, boxes to sign for who drew, checked and approved it, and the drawing number. The boxes for who checked and approved are always left blank for people to sign.

The status is the description of the sheet's last issue, for example "For approval" or "Issued for fabrication". A sheet never issued says so, and so does one that has changed since. A part drawing's strip carries its own revision ([issue a part drawing](topic:shop-drawings#issue-a-part-drawing)) but no status. Sheets less than 400 mm wide (A4, and A3 upright) have no room for the strip and keep the block in the corner, and so do the drawings of concrete elements. The drawing has less width, so a long assembly may get a smaller scale, and sheets already issued show as changed.

## Use your office's title block

{{ui:Title blocks…}} in the Drawings window, or beside {{ui:Title block}} in [DetailCraft settings](topic:settings#drawings), opens the title block templates. A template is a drawing (lines, texts and the place of the logo) whose fields are filled in on every sheet: the drawing number, title, scale, sheet, date, revision and status by the program; the company, project, client, location and signatures by you, once per project.

- Two templates come with the program: {{ui:Generic, with logo (corner)}} and {{ui:Generic, with logo (right side)}}.
- {{ui:New from this one}} copies the template shown and opens it to change its texts, lines, fields and size.
- {{ui:Import…}} reads a DXF of your title block. Texts beside a label such as "Client" or "Scale", and attributes with such a tag, are taken as fields; a text beside any other label that ends in a colon ("Contract:") becomes a field of its own; the list shows what each text said, and you can choose another field, a new one or fixed text. In a DXF of a whole sheet, drag over the title block and choose {{ui:Keep only the marked area}}. Hatches and curves are not read. Save a DWG as DXF first.
- {{ui:Load logo…}} takes a PNG, JPEG, SVG or WebP picture. PDF drawings carry it inside. A DWG links to it, so the logo is saved beside the drawings; a DXF shows the company's name in its place.

The logo and the project data stay in this browser and are not put in a project template or in an exported title block. The model file has them only as printed on the sheets you issue, in the [copies kept of them](topic:drawings#see-and-print-a-sheet-as-it-was-issued): whoever gets the file can see those sheets. {{ui:Save logo and data…}} makes a private copy to use on another computer. The data belongs to the model's name, so a renamed model starts with empty fields. An exported title block does carry its fixed texts.

A block wider or taller than the free corner of a sheet is drawn smaller, the same size on the whole set. What your block leaves out (drawing number, sheet, scale, date or model ref) is printed small under the frame.

## Update how the sheets of an older project are written

Sheets you have issued must not change by themselves, so a project made before this version keeps its sheets as they were written. A line at the foot of {{ui:Drawings}} and {{ui:Shop drawing}} says so. Choose {{ui:See what changes…}}: the window says what is different, how many bolts the present sheets leave out or list twice, and which issued sheets would then show as changed. {{ui:Update the sheets}} does it in one step that can be undone. New projects start this way, and {{ui:How the sheets are written}} in the bar's group {{ui:Sheet}} has the way back.

The lists of bars have a step of their own. A project whose sheets are already written the newer way does not take it by itself: the window offers {{ui:Update the lists of bars}}, and says first how many marks would change, because bars already bent have their mark on a tag. With it, bars of the same form and another fy have marks of their own, a list can be [recorded as sent](topic:reinforced-concrete#marks-after-a-list-was-sent) so that its marks stay, and new columns start with crossties if the project has no concrete yet. {{ui:Write the lists of bars the older way}} goes back. The same line and button are at the foot of the window {{ui:Reinforcement drawings}}, so a project with only concrete has them too.

- **Bolts.** Every bolt is on the sheet of one piece, and of only one: the piece that is carried to the joint, or for a bolt fitted at the shop, the piece it is fitted in. The assembly sheets and the stairs' own sheets together add up to the bolt list. Where pieces with one mark take different site bolts, for example on a girder with a beam on one side and on both, the sheet lists them by the place each piece goes to. When the list has no room on the drawing, it follows on a sheet of its own, A-B1 T for assembly B1, and the drawing says so. When one piece has shop bolts of more than one kind, the list says where each goes, measured from the left end of the front view.
- **Levels.** In the table of places each level of a sloping piece has the name of its grid beside it.
- **Notes.** Notes without room above the title block, as on A4, go on a sheet of their own, A-B1 N, and the drawing says so.
- **Which way up.** A piece can be drawn the other way up than it goes in the building: a truss with tee chords, or a channel turned half round. The view stays as it is; the notes say so and the side that goes up is marked TOP, also beside the sketch of its camber. When only some of the pieces go that way, the note says how many and where.
- **End plates that lean.** Seen along the beam, a leaning plate looks shorter than it is. The end views and sections then give neither its height nor its hole spacings; a view square to the plate has them, and so has its part drawing. Its holes are drawn as they are seen.
- **Hole sizes.** A hole typed as 20.6375 reads Ø20.6, and plate names are rounded the same way. The model and the files for machines keep the exact number.

### Choose what else the sheets say

With the newer way on, {{ui:How the sheets are written}} has a tick for each further thing the sheets of this project can say. A new project starts with all of them ticked; an older one starts with none and keeps its sheets as they are. When you change a tick, the window lists the issued sheets that would then need a revision; {{ui:Update the sheets}} does it in one step that can be undone. What is new on an issued sheet gets a revision cloud.

**North, and which way an elevation looks.** Each plan and the anchor plan has a north sign. PN, project north, is the top of the plan. Elevations say it in words under their title: "Looking north (by project north)."

- True north is the direction on the survey or the architect's site plan. Give it beside the tick, in degrees clockwise from the top of the plan: 30 when it points up and to the right. Then the arrow N shows it, PN stands beside it, and the cube in the 3D view turns with it. Check the small arrow in the window before you update.
- Leave it empty if you do not know it. The plans then say that true north is not said in this project.
- An elevation seen leaning by more than 45° has no direction, and sends you to the plans.
- The sign goes to a free corner of the plan. Where there is none it goes in the band of the title.

**The marked end.** The sheet of each piece says which of its ends the shop has to mark: the left end on the sheet, with a triangle and the words MARKED END. Of a column it is the foot. The notes say where that end goes on site: to the north, to the south, at the bottom. When the pieces of one mark do not all go the same way, each place has its own line. On plans and elevations a small triangle inside each piece points to its marked end.

- The directions are by project north, also when true north is given.
- A piece without a triangle goes either way round, or its end cannot be told. A mark kept as issued on a piece that has changed since then is the second case, and its sheet says so: check that piece against the plan.
- Loose plates, bent plates, spirals and handrails have no marked end. Sheets for approval do not show it.
- Tell the shop where to paint or stamp the mark. The sheet says which end, not which side; of a column, the next tick says that.

**The faces of the columns.** The sheet of each column has a letter at the title of its views: FACE A at the view from above, and the next one at the view under or over it. A, B, C and D go counterclockwise seen from above, when the column stands. The notes say which end of the sheet is at the bottom, and which way face A looks on site: "On site, by project north, face A looks to the east." When the columns of one mark do not all look the same way, each place has its own line.

- Paint or stamp the letter A on that side at the marked end, and tell the erector.
- "either way" means that it is the same piece turned round: any of the ways it says will do.
- "not told" is a mark kept as issued on a column that has changed since then. Check it against the plan.
- A plain round column has no letters, for all its sides are alike. A curved one has none either, and says so.
- The directions are by project north. In a leaning column they are where the face looks seen from above.

**Distance to the grid.** On plans and elevations, a beam, column or brace that is on no grid line gets its distance to the lines at both sides of it. Pieces beside each other share one row. One that runs along no line, or is curved, is given by its two ends. A distance never goes over a mark: where there is no room, a note names the piece with its place on the grid, such as "B3 A–B/2+1500", or says how many more there are.

- The distance is to the middle line of the piece, not to its edge.
- A column that leans or is curved is measured on a plan where it passes the level of that plan. A note names those columns with their place at that level. The section itself is drawn at the middle of the height the plan shows, so on a column that leans it can stand a little to one side of the tick: trust the figure. On an elevation such a column has the distances of its two ends.
- A brace that rises along a grid line has the distances of its two ends on that elevation, not on the plan. The ends are those of its line in the model, not of the cut steel. One that is on no grid line has no distance drawn: a note on the plan names it with its place.
- The project needs grid lines in both directions.

**The side of the plate.** On a plan, a sign beside a beam's end says on which side of its web the plate that holds it is, so the erector knows from which side the beam comes in: a short line for a plate, an L for an angle or a bent plate, and a T for a tee. It is read from the steel of the model, also in joints you made by hand.

- No sign means that it is held from both sides, or by another kind of joint, such as an end plate. A plate that only hangs a brace or another beam on the web has no sign either.
- On a crowded plan the mark and its level stay, and the sign is left out. A note says how many beam ends have none, and their marks.
- A mirrored copy of a joint can keep its plate on the side its settings say. The sign shows where the plate is: look at it after you mirror.
- Sheets for approval do not have it.

**Length between supports.** At the length line of each beam, on its sheet, three figures in brackets: at each end the set-back, with a minus sign, and between them how far the supports are apart, center to center. The set-back goes from the center of the support to the end of the steel, with its end plate or its angles counted in. So (-154.9), 5690 and (-154.9) add up to (c-c of supports 6000). They are for checking: nothing is cut by them.

- Where there is no room at the line, or the pieces of one mark do not all have the same supports, the figures are in the notes, each place on its own line. With three stacked views they are always in the notes.
- "support not known" is an end that no beam connection of the program holds: a free end, a splice, a joint made by hand or one of a truss or a frame maker. A joint that the program could not make holds nothing: look at its warning. Two supports at one end are not known either.
- A set-back under 0 or over 600 mm gets no figure. The note asks you to check the model.
- Sloping beams have them along the slope, when both supports are known. Columns, braces, trusses and curved beams have none.

**Alike welds once.** On an assembly sheet, welds that are the same get one symbol, with the mark of the piece and how many they are in its tail: "p7 TYP. (4)". The numbers of one sheet, with its sheet of weld symbols, add up to all the shop welds of the assembly.

- Two welds are the same only when their pieces have the same marks and they have the same kind, size, length, sides, preparation, tail, class, treatment and filler metal, both made in the shop or both on site, on the same edge of the piece. One that differs in anything has its own symbol, and a note says where it is.
- A symbol with both its sides counts the places: "TYP. (2)" with a triangle above and one below the line is two places, each welded on both sides.
- A symbol goes where it is clear of the views, the words and the other symbols. The ones that find no such place go on a sheet of their own, numbered like A-B1 W, with the places of each. A note on the assembly sheet sends to it, also when its other notes are on a sheet of their own.
- On the sheet of symbols you can change, move or hide a symbol as on any other. The symbols there have no arrow, so the window says at which place the weld is that you change. The change stays on that sheet.
- Two symbols point at one place only when the marks in their tails tell them apart. Where the model cannot say that, one of them goes on the sheet of symbols.
- When equal pieces share a sheet and some of them have welds of another class or treatment, a note says how many. See them in the weld list.
- What you change on the sheet for one of them, such as its tail, gives that one its own symbol, and the others are counted again. When you move the symbol, it still stands for all of them. When you hide it, the symbol of all of them is hidden.
- Drawings of single parts, the sheets of railings, stairs and tank shells, and the views you add keep their symbols as they were.

**Areas without paint.** The sheet of each piece says where the shop leaves the steel bare: the contact faces of slip-critical bolts, 50 mm (2 in.) at both sides of each weld made on site, and the flange that gets its shear studs on site. Both pieces of a joint have the note, the column or the girder too. Each place has its part, its side and its distance from the left end of the sheet: "web, far side, at 52". A plate that is welded on is told on the sheet of the piece it is welded to.

- For slip-critical bolts the bare area is all of the bolt group and, from the edge of every hole, a bolt's diameter but not less than 1 in. (RCSC 2020, 3.2.2). A paint that is qualified for slip-critical joints may stay on: ask the engineer. For site welds it is AISC 360-22, M3.5.
- When the pieces of one mark are not alike, each place has its own line. A piece that goes in either way round is left bare for both ways, and the note says so, also when only the side of its shop bolt heads would differ.
- A finish with "galv" in its name is read as galvanized, but not one that says it is not, such as "not galvanized": the note says not to wire brush the contact faces, and to ask how the zinc comes off beside site welds. Without a finish the note begins with "If it is painted". The finish that counts is that of the part with the bare face. A plate without one has that of the piece it is welded to.
- Only bolts whose connection says {{ui:Slip critical}}, or whose check was asked for slip, are told. **Bolts put in by hand, and those of frame makers, do not say how they are tightened: the note says nothing of them.** Look at those yourself.
- The areas are in words, not hatched on the views. On the sheets of railings, stairs and tanks the note names the pieces, without distances. On a part's own sheet the note stands where there is room. When there is none, one line says which sheet has it.

**Filler metal of the welds.** The notes of each assembly drawing say which electrode or wire its shop welds take: "Filler metal: E7018 unless said otherwise", and the welds that take another one are named below it. It is what you gave in the [weld list](topic:weld-list#filler-metal). A weld with none reads "not set". Welds made on site are not in these notes, and the symbols on the views do not show the filler metal.

**Heights from one flange.** On the sheet of a beam, each group of holes has its own row of heights beside it, and all of them count from the top flange. A small open circle marks where a row starts. No figure goes to the other flange: a rolled beam is seldom exactly as deep as the tables say. The depth is on the view once, in brackets.

- Choose {{ui:the bottom flange}} beside the tick to count from there. The notes of each sheet say which one it is.
- The holes of the flanges are measured across from the center line of the web, or from the back of a channel or an angle. In the view from above, the ones that are only in the bottom flange are dashed and have a row of their own, and a note says where holes are in both flanges.
- A group with no clear place for its row is given in the notes, with its distance from the left end.
- Plates welded on are given in the same way, by their holes or by their edge. With many holes, the plate has only the ones that place it, and its own drawing has the rest. A plate at an angle to the beam has its heights in the view of the web and in the view square to it. On one that also leans up or down, they run along the plate, and a note says so.
- The rows take room, and so do the names of the next tick. When the lettered sections no longer fit, the sheet has the views from the ends instead, and a note says so. A larger paper has more room.
- **Dimensions you moved, hid or added by hand can lose their hold** when you change this tick, since the rows are other ones. The window says how many and on which sheets before you update. They stay in the project and come back if you take the tick away.
- As before: columns, braces, trusses, round tubes, curved pieces and girders made of plates. Drawings of single parts still give their holes from the lower edge. The two walls of a tube are not told apart.

**What comes to the holes.** On the sheet of a girder or a column, over each group of holes or plates, is the piece fixed there on site: "B12 W14x22 (-75)" is beam B12 with its top 75 below the top of this one. A column, and a piece that slopes, have the marks without levels.

- Every piece with the mark is looked at. When they do not all carry the same, the name reads "B12 W14x22 or B13 W14x22: see the plan", and with more than three, "various: see the plan".
- It is read from the joints, and from the bolts of the model where there is no joint. What is welded on site without a joint is not named. Holes with no bolt in the model are listed in a note.
- A name without a clear place is in the notes, and on sheets with three stacked views they all are.
- When the mark, the profile or the level of the other piece changes, this sheet changes too and shows as changed since its issue.

**Top of steel on plans and elevations.** On a plan, one note gives the level that most beams have. Beside the mark of each beam that differs is how far its top is above or below it: "B4 W14x22 (-75)" is 75 lower. A sloping beam has two figures, first the end at the left of the view, or at the bottom for one that runs up the sheet. On an elevation the figures count from the nearest level, whose name is added where it could be another one. A beam seen on end that slopes says which figure is near and which is far. Levels are rounded to a millimeter or 1/16 in. before they are compared, so the note and the figure beside the mark add up.

- The top is the highest point of the section over the end of the beam's line, before end cuts and copes. Of a double angle it is the higher of the two angles. Pieces of one section welded end to end count as one beam. A camber is not added.
- "(top of steel not given)" is printed where one figure would not be true: a beam steeper than 45°, one rolled out of level, one of pieces welded end to end that change slope, or one made of plates without flanges along its whole length. Work out those by hand.
- A beam welded in the shop to another piece has no mark on the plan, so no figure either. When its top is at another level, the note says so: look at the sheet of the piece it is welded to.
- Columns, braces, plates, sag rods, tank nozzles and stair rails have no level. An elevation on a grid that leans out of plumb has none at all, and says so.
- Views you make yourself do not have these levels yet, nor north, marked ends, distances to the grid, sides of plates, lengths between supports or areas without paint.
- In the table of places the levels are those of the piece's line. Where the line is not at the top, the title of the table says "levels of its line".
- If two people change ticks at the same moment in a shared model, the last one stays.
- On a small sheet with many beams the words can overlap. Choose a larger sheet and look at the plan before you issue it.

### Concrete on the general plans

Plans can show the concrete beams, columns, walls and slabs with the steel, each with its name and size. New projects do. In an older one the plans stay as they were until you choose: open {{ui:How the sheets are written}} and press {{ui:Draw the concrete on the plans}}. It is one step that can be undone, and {{ui:Take the concrete off the plans}} goes back. It does not need the newer way of writing the sheets.

- Before you press it the window names the issued sheets whose drawing would change, and those that would get another number. Numbers move when a level that has only concrete gets a plan: a print on site then has a number that is now another sheet's. Their revision stays the same: save them as PDF again, send them to everyone who has the old ones and say which number each has now.
- Columns and walls have a thick line and a hatch, both where they stand on the level and where they hold it from below. An opening in a wall shows as a gap when it reaches as high as the plan looks up, 1 m over the level or less.
- Slabs have a line at their edge and a cross in each opening. Beams are dashed where a slab lies over them.
- Concrete is hidden behind steel that stands higher. Steel is never hidden by concrete.
- A name never covers another word. Names that find no room are written in a note at the top of the sheet: choose a larger sheet for them. The same note names an element that is not seen at all because others hide it, such as a beam wholly inside a wall.
- When one element changes, the next issue has a cloud round that element. The first issue with the concrete has one cloud, on the note that says so.
- In DWG and DXF all of it, names too, is on one layer: DC-CONCRETE, or S-CONC with the names of the National CAD Standard.
- Bars are not drawn on the plans, and elevations and the views you cut yourself do not have the concrete.

### Generic walls on the general drawings

General plans and elevations show the [generic walls](topic:reinforced-concrete#generic-walls) with a faint line, without a name, a dimension or a hatch. A plan cuts them 1.2 m over its level: a door is a gap, and a window a gap with two lines. Steel, words and the circles of the grids stay in front of them. A wall that goes on past the edge of the view ends there in a break line. They never change the scale, a number or a mark, and no issued sheet needs a revision for them. The other sheets do not have them. [Walls of block and brick](topic:block-walls) are shown in the same way, and the same button takes them off.

To draw without them, open {{ui:How the sheets are written}} and press {{ui:Take them off the drawings}}; {{ui:Show them on the drawings}} brings them back. The choice is saved in the project. In DWG and DXF they are on a layer of their own: DC-GENERIC, or A-WALL with the names of the National CAD Standard.

## Feet and inches

{{ui:Units on the drawings and lists}} in [DetailCraft settings](topic:settings#drawings) is {{ui:Millimeters}} to start. Choose {{ui:Feet and inches (to 1/16 in.)}} and every length on the part, assembly, plan, elevation, stair, anchor and field sheets is written to the nearest 1/16 in.: under a foot in inches (5 5/8"), from a foot in feet and inches (14'-9 3/16"). Weld sizes, hole diameters and plate sizes (PL3/8"x5 9/16") follow, and weights are in pounds. The material list, the weight report by phase, the weld list, the cut list and the plate list, on screen and as CSV, follow the same choice.

The model stays in millimeters, and a DWG or DXF dimension keeps the measured value and carries the figure as its text. The {{ui:Erection}} tab, beam slopes (mm per m) and the NC, IFC and KISS files stay metric.

## Issue drawings and revisions

The line above the preview says where the sheet shown stands: **Not issued yet**, **Rev B, issued … ; unchanged since**, or, in red, **Changed since rev B: needs re-issue**. The sheet list marks issued sheets with their revision and the ones that need re-issue.

- Type what the issue is for (it starts as "Issued for fabrication") and choose {{ui:Issue this sheet}}, or {{ui:Issue changed sheets}} for every sheet that is new or has changed since its last issue.
- The first issue of a sheet is revision A, then B, C and so on (I and O are skipped).
- The title block shows the drawing number with its revision ("A-B1  rev B"), and a revision table beside it lists the latest issues: revision, date and description. On a small sheet it shows as many as fit.
- A sheet "changes" when what is drawn on it changes: a moved member, a new hole, a renumbered mark. The date, the sheet count and the revision table itself do not count. Changing the sheet size changes every sheet.
- Issuing a sheet also keeps the marks it shows: they no longer change when the model does ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- The issue log is saved in the model file, and issuing is one undo step. The [KISS file](topic:kiss-export) carries each drawing's latest revision.

When only a part of the project goes to the shop, use [Send to production](topic:send-to-production): it issues the sheets of those pieces and also closes their quantities, lists and NC files.

### See and print a sheet as it was issued

Issuing keeps a copy of each sheet as it was printed, with its title block, revision table and clouds. Choose {{ui:As issued}} beside the issue buttons, in the {{ui:Drawings}} window or the shop drawing window, then the sheet and its issue. The model, your title block or your logo may have changed since, or the sheet may no longer be in the set: the copy stays the same.

- {{ui:This sheet}} downloads the copy shown, and {{ui:Last issue of every sheet}} the latest copy of every sheet in one file. Choose PDF to print, or DWG or DXF; the list is the one of the drawings window.
- An issue without a copy says so. That is the case of issues made before DetailCraft kept copies, and of files saved since by an older version, which leaves the copies out. The sheet as drawn today is not the one that was issued.
- The copies are in the model file and take little room: some 2 to 5 KB a sheet. The 596 A3 sheets of a model with 15,000 parts add 2 MB to a file of 4 MB. The window says how much they take.
- {{ui:Remove older copies}} keeps only the copy of each sheet's last issue; the issue log stays, and it can be undone. A file holds up to 20 MB of copies; past that, sheets are issued without one, and a message says so.
- In a live session the copies go to everyone. When you issue many sheets at once, they go in several steps, and undo takes back one step at a time.

### Revision clouds

From the second issue of a sheet on, every part or footing that changed is drawn inside a revision cloud with a revision triangle carrying the letter.

- While a sheet has changed since its last issue, the clouds show what changed since then, with the coming revision in the triangle (rev B issued and changed: the triangles say C).
- Once you issue it, the clouds stay on that revision's sheet, as on a printed set, until the sheet changes again.
- Each sheet clouds only changes it shows. Plans and elevations draw no holes or copes, so they cloud a member that moved, was turned or resized, or whose mark changed. Assembly drawings and the anchor bolt plan also cloud new or moved holes and copes. Assembly drawings cloud a plate whose weld changed (kind, size, sides or groove), and site details one whose site weld changed; a sheet issued before DetailCraft compared welds does so from its next issue.
- A renumbered mark counts: when a change makes a beam a new assembly, the beams whose mark moved up (B1 to B2) are clouded on plans and elevations.
- A part that was deleted leaves nothing to cloud on a plan or an elevation. On its assembly drawing the part list has the cloud, and in the anchor bolt plan the table of base plates.
- What no part shows has a cloud of its own: a row of the anchor bolt plan's tables, or an assembly's part list, notes, loose bolts or total length when nothing else on the sheet shows the change.
- Sheets issued before revision clouds came in (DetailCraft 0.4) start clouding from their next issue.
- Clouds are in the PDF, DXF and DWG downloads, and never count as a change themselves.

## Download

Choose the format in the list beside the buttons, then {{ui:This sheet}} for the sheet shown or {{ui:All sheets}} for the whole set.

- **PDF**: to print or send. {{ui:All sheets}} makes one PDF, one page per sheet, each page the chosen size.
- **DWG**, in the 2018, 2013, 2010, 2007, 2004 or 2000 format: to open the sheets in a CAD program. Pick an older format for an older program.
- **DXF (R12)**: the version almost every CAD program opens.

A DWG or DXF sheet is drawn at full size: one drawing unit is one millimeter on the paper, so it prints at 1:1 and every view keeps the scale its title says. Each pen is its own layer: DC-OUTLINE, DC-THICK, DC-THIN, DC-HIDDEN, DC-CENTER, DC-GRID and so on, with its line weight (DWG) and its dashes. The concrete of a plan is on one layer, DC-CONCRETE, whatever its pen. The list beside the format names them after the U.S. National CAD Standard instead, if your office uses it: S-METL, S-DETL-MCUT, S-ANNO-DIMS, S-DETL-HIDD, S-ANNO-CNTR, S-GRID, S-ANNO-TEXT and so on, one for one. The choice is kept in this browser. Words are text in the DetailCraft text style (Arial). Each dimension is a dimension object (DIMENSION): it looks as it does on the PDF, and where you moved it. Its dimension style is named after its view's scale (DC-20 for 1:20) and measures the model length, so stretching it in CAD gives the right figure. A figure like 3 @ 75 = 225 is kept as written; the running positions of a row and the diagonals on the anchor bolt plan are lines and words. In feet and inches every figure is kept as written, so it does not follow when you stretch it. {{ui:All sheets}} puts the DWG or DXF files in one zip, one file per sheet.

:::note
DXF R12 has no line weights and no fills: the layers keep their names, so set the pens by layer when you plot, and filled shapes are left out (the status bar says how many).
:::

Print at 100% (no "fit to page") on paper of the same size if you want the stated scales to hold.

### DWG or DXF for an office {#download-for-an-office}

{{ui:DWG or DXF for an office…}}, beside those buttons and in the window of the part drawings, writes the file an engineering or drafting office works with. It opens a window with these choices:

- {{ui:Sheets as layouts, the model at true size}}: each view is once in model space at its real size, with its dimensions, marks and welds, and each sheet is a layout that shows it through a viewport at the scale in its title. The title block, lists and notes are on the layout. All the sheets go in one file, or each in its own.
- {{ui:Plans and elevations, as a background}}: one drawing with each plan at its level and each elevation upright in its plane, at the coordinates of the model, so another office can put it under its own. It has no dimensions, notes, title blocks or marks of sections and details. Each view has a layer of its own, such as DC-VIEW-GA-01: freeze it to take that view away; turning it off is not enough. {{ui:Left out; plans flat at height 0}} writes only the plans, for programs that work flat.
- **DWG** 2018 to 2004, or **DXF** 2000. Model space is in millimeters or inches at true size; the layouts are in the same unit and plot at 1:1.
- **Layers**: {{ui:Layers: names, colors, lines}} has one for each kind of thing (cut steel, steel seen, hidden lines, holes and bolts, grids, dimensions, marks, weld symbols, marks of sections and details, title block and so on). Give each your office's name, color, line type and weight, and say if it plots. {{ui:Save layers to a file}} takes them to a colleague. The first names have the form of the U.S. National CAD Standard; they were not compared with its text, so check them against your office's standard.
- **Plot styles** by color (CTB) or by name (STB). The file only names the CTB or STB: it must be on the computer that plots.

Dimensions are dimension objects that measure the real length, those of a turned or skewed grid too. The angles and radii of a radial grid and the radius of a curve are lines and words on the layer of the dimensions. Each view has its dimension style (DC-DIM-20 for 1:20), whose scale makes the figure print at the height it has on the PDF: put your own dimensions in that view with that style. Holes have their real diameter. The title block, marks, bolts and holes, weld symbols and grid bubbles are blocks; the words of the title block, marks and bubbles are attributes, so you can edit or extract them. The drawing number (NUMBER), the revision (REV), the project, the client and who drew it each have their own. Sheets with the same title block share one block.

Some things stay on the paper, as they are on the sheet, and are not in the model: 3D views, tables of a bent piece, and views drawn at one scale along the piece and another across it. The window names the sheets with such views. {{ui:Draw those sheets again at one scale, for this file only}} puts them in the model too; those sheets then look different from the PDF, and are not the issued copy. The three stacked views in {{ui:Settings}} also use one scale, but only for beams, columns and braces with square ends that fit the sheet, and not for part drawings: the other sheets still need this option. With it, if the model changed while the window was open, for example because a colleague works in it, all the sheets of the file are made again from the model as it is now, and the window says so.

A logo is a picture in its own file beside the drawing. The copies in {{ui:As issued}} have only the paper formats above.

Letters that DXF 2000 does not have, such as Cyrillic or Chinese ones, are written as codes such as `\U+0416`, which common programs show as the letter and others as the code. DWG 2007 and newer have the letters themselves.

:::note
What was checked: DWG in its five versions was opened in Open CAD Studio 2026.49, and the DXF in the ezdxf 1.4.5 library, without errors, and every line, circle and word was compared with the sheet. It has not been opened in AutoCAD, BricsCAD or other programs: try one file with the other office before you depend on it. LibreOffice Draw shows only the model, with letters of the wrong size: do not use it for these files.
:::
