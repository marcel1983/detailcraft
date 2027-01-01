---
title: Cover a roof or a wall with sheets
summary: Click a roof slope or a wall of a building and the ribbed steel sheets are laid on its purlins or girts, cut at doors and edges, lapped over the supports and counted. They follow the building when it changes.
section: tasks
order: 40
keywords: skylight, skylight sheet, translucent, rooflight, daylight, window, gutter, gutters, downspout, downspouts, GUTTER, DOWNSPOUT, valley, rain, valley trim, trims, TRIMS, flashing, ridge cap, rake trim, eave drip, corner trim, jamb trim, flat width, sheeting, sheet profile, SHEETPROFILE, supplier, gauge, coil width, DXF outline, cladding, roof sheets, wall sheets, metal roofing, siding, ribbed, corrugated, r-101, r-72, pbr, sheet list, layout drawing, side lap, end lap, steel deck, steeldeck, standing seam, clips, purlin spacing, overhang, eave, screws, stitch, ripped, cut length, purlin, girt, SHEETING, LAMINAS
---

{{ui:Roof and wall sheets}} is in {{ui:Assistants}} › {{ui:More}}. In the classic order it is at the end of {{ui:Place}} › {{ui:More}}. In the {{ui:Drafting classic}} menus you can type `SHEETING`.

:::warning
Sheets and screws are only counted. The program does not check that they resist the wind, nor that the purlins carry them.
:::

## Cover a face

1. Start the command and move the pointer over the building. The roof slopes, side walls and end walls that have purlins or girts light up.
2. Click one or more faces. The sheets are shown before they are made, and the panel says how many there are, the longest one and the weight. A second click lets a face go.
3. Set the shape, the thickness, the side where the first sheet goes and the longest sheet you accept. {{ui:Lap and fixing}} has the end lap, the overhang at the eave and the screws.
4. Press {{ui:Make the sheets}} or Enter. All the faces are made in one undo step.

The slopes and walls come from [a portal frame or purlins made with a form](topic:forms), with one span or several, canopies, valleys, end walls, doors and windows. Purlins and beams that you placed by hand work too, when two or more lie side by side in one plane.

A value you leave empty is **not given**. Without the thickness, or a gauge whose weight is given, there is no weight, and without the screws of each support they are not counted. The program does not fill them in for you.

A building made by a form can also get its sheets and trims in that form: see [Sheets with the building](topic:forms#sheets-with-the-building).

## Draw one by points

Choose {{ui:By points}} when there is no steel to click. The first three points fix the plane, and the next ones follow the edge. Backspace takes the last point back. A surface like this follows nothing: it stays where you drew it.

## How the sheets are laid

- The ribs go up the slope, and up the wall. The first sheet starts at the side you choose, and the last one is ripped to width. You can have it lapped more instead.
- When the slope is longer than the longest sheet, end laps are put on the lines of screws of the purlins. A sheet that no purlin can shorten is told as a problem.
- All sheets are laid with the same side up. The side lap is between sheets side by side, and the end lap is along the slope.
- Doors of the building are left open. A sheet beside a door has a notch, and says that it is cut on site.
- Lengths are rounded up to whole millimeters. {{ui:Lengths rounded to}} takes another step.

## Change them

Click a sheet to select its surface. {{ui:Properties}} shows the length and the width of that sheet, and the settings of the whole surface.

- Drag the square at the edge to move the line where the sheets start. Drag a square on an end lap to take it to another purlin; {{ui:End laps as worked out}} puts them back.
- {{ui:Add an opening}} asks for two corners. {{ui:Divide}} makes two surfaces with the same sheets, so that each can have its own settings.
- {{ui:Free from the building}} leaves the sheets where they are. From then on they do not follow the steel.
- Another shape does not keep the weight per meter that you typed for the one before, nor its proposed lap and screws.
- Select several surfaces to change them together.

When you change the form of the building, the sheets are laid again. If you delete the building, the program asks whether its sheets go too.

## Skylight sheets

A skylight sheet lets light through. It has the ribs of the sheets beside it and takes the place of a piece of steel sheet, from one purlin to another. It is not a hole.

Select a roof or a wall and open {{ui:Skylight sheets}} in its panel.

1. Say on how many sheets there is one, on which sheet the first one goes, and in which spans. A span is the gap between two purlins, counted from below.
2. Press {{ui:Put them in}}. They go only on sheets of full width, and not where there is an opening. Where the roof or an opening ends just past the purlin, with no room for a lap, the skylight sheet goes on to that edge.
3. Type their material, thickness, weight per meter and color. The program does not know the weight: until you type it, the lists say that it is not in the total.

The numbers it begins with are only a start. **How much light is needed is for you to decide, and no strength is checked.**

- {{ui:Draw one}} asks for two corners and puts a skylight sheet on the sheets and supports between them. Each one is in the list below, with its place and size. {{ui:Take all out}} puts steel sheets back.
- They have their own mark, SK1, SK2…, and their own rows in the lists. On the drawing they are hatched, and in 3D you can see through them.
- Standing seam sheets have no end laps, so they take no skylight sheets.
- **Do not step on skylight sheets.** The panel, the lists and the drawings say so. Ask the supplier which screws they need.

A project with skylight sheets needs this version.

## Sheet shapes

The list has R-101, R-72, PBR and the 7/8 in corrugated sheet. The makers do not agree on the cover width of that last one, so you type it. {{ui:New sheet profile…}}, at the end of the list, makes any other one: see [Make a sheet profile of your own](#make-a-sheet-profile-of-your-own).

The ribs of some shapes are drawn only to give an idea, because their paper does not give all the sizes. The panel says when it is so. The cover width and the lengths do not depend on it.

### Standing seam

Standing seam sheets are joined by an upright seam, closed at 90 or 180 degrees or snapped shut, and held by clips, fixed or sliding. No screw goes through a sheet with clips. The lists and the drawing count the clips and the screws in them. When the clips of a shape were not given, they are not counted, and a note says so.

Some have no clips. Then no clip and no screw is counted, and the lists and the drawing say that the fixing is the supplier's and is not counted.

Each sheet is one piece from eave to ridge. When it would be longer than the longest sheet, {{ui:Problems}} says so: divide the surface, or ask for longer sheets. The detail of the seam, with its clip if it has one, is a scheme.

### Supports too far apart

When a shape says the greatest support spacing that its supplier recommends, for the shape or for each gauge, {{ui:Problems}} warns about a surface whose purlins or girts are farther apart. Only that figure is compared. No strength is checked.

## Make a sheet profile of your own

{{ui:New sheet profile}} is one screen. It is in the list of shapes, and also in {{ui:Assistants}} › {{ui:More}}; in the classic order it is at the end of {{ui:Place}} › {{ui:More}}, and in the drafting menus you can type `SHEETPROFILE`. The drawing beside the boxes is made again after each change, and it is never stretched. A size that you have not typed yet is drawn with broken lines, as an example.

:::warning
No strength is checked, and no span is given. Take them from the supplier's load tables.
:::

Fill in what is always in view. Leave the rest folded when the supplier says nothing about it.

1. Choose the kind: ribbed, wavy, standing seam or deck.
2. Type the name, the {{ui:Cover width}} and how many ribs or waves it holds. Count them in the supplier's drawing: it is always a whole number. The program works out their spacing.
3. Type the height, and choose the {{ui:Side lap}}: one or two ribs or waves, or {{ui:By total width}}. With the total width, the side lap is the total width less the cover width. A standing seam asks how it is closed instead: 90°, 180° or {{ui:Snapped}}.
4. Type the gauge with its real thickness, or with the weight of one metre of sheet, and the source. One of the two is enough. With the weight alone, the program says that the thickness is not given. {{ui:Another gauge}} adds more. The source is required, the gauge is not.
5. When it says {{ui:Ready to save.}}, press {{ui:Save the profile}}.

A folded part shows in one line what it has. It opens by itself when something in it has to be corrected.

- {{ui:Start from a copy or a file}}: a shape of the program, of the project or of your list, or a file of profiles.
- {{ui:Exact rib sizes}}: the printed pitch, the rib widths at the top and at the base, the flat sheet and the weights. Type what the supplier prints as well, and you are told when the drawn shape does not match it. {{ui:Type it leg by leg}} makes a free shape, each leg with a length and an angle. {{ui:Read a DXF outline…}} takes the shape from a drawing: say its units if the file does not, and choose the line that is the sheet. A sheet drawn with its thickness gives its middle line. A shape that crosses itself, or that runs back too far, is refused and the reason is said.
- {{ui:End lap and slope}}: one end lap, or several by slope, and the least slope. The least slope stays empty until you type it.
- {{ui:Screws}}: how many at each support, and how far apart on the side lap. A standing seam has {{ui:Clips}} instead, where you choose {{ui:With clips}} or {{ui:No clips}}.
- {{ui:Limits of the supplier}}: the greatest support spacing and the longest sheet.
- {{ui:Use, and where to keep it}}: roof, wall or slab, and the project or your list.

In a project in feet and inches, a number without a unit is in inches.

### A printed pitch that does not add up

Some suppliers print a pitch that does not add up to their cover width. Seven ribs at 140 mm make 980 mm, for example, and the cover width is printed as 1000 mm. Type it in {{ui:Printed pitch}}, inside {{ui:Exact rib sizes}}. When they differ by more than 1 mm, you see both widths and the difference, and you choose {{ui:Which one governs}}.

The cover width governs until you choose the pitch. The sheets, their number, the weight and the drawing use the one that governs. The other one is kept with the shape. When they differ by more than 5 %, it may be a mistake in the catalog: ask the supplier. You can still save it.

What the shape says is what a surface starts with. A value that you type on the surface wins. When the shape has gauges, the surface has a list to choose one from, and the thickness, or the weight, comes with it.

Keep the profile in the project, in your list on this computer, or in both. {{ui:Save as a file…}} makes a file to send to somebody else, who opens it with {{ui:Open a file of profiles…}}.

### An old profile that ends at half a wave

Sheets are never turned over, so the cover width has to hold a whole number of waves. A profile saved before with 10.5 waves, for example, still opens and is not changed by itself. {{ui:Problems}} names the surfaces that use it, and the assistant does not save it until it is corrected. It offers 10 or 11 waves: press the one whose cover width or spacing is the one of your sheet.

### Change, copy or delete one

{{ui:My profiles…}} has the profiles of the project and those of this computer. A project with a gauge table, laps by slope, a free shape, a standing seam, a printed pitch, a gauge with its weight only or a greatest support spacing needs this version of the program.

- Before a profile in use is changed, a table shows each surface that changes: how many sheets, the longest one and the weight, before and after. New problems are listed too, also when no sheet changes. Drawings that were already issued are named. You can cancel, change it, or save it as a new profile. It is one undo step.
- A profile in use is not deleted until you choose the shape its surfaces are to be made of.

## Trims at the edges

A trim is a bent piece of sheet that closes an edge: the ridge, the eave, the sides of the roof, a joint of roof and wall, the corners, the foot and the top of a wall, and the head, sides and sill of doors and windows.

1. Put the sheets first, then click a roof or a wall. In {{ui:Properties}}, open **Edges and trims**.
2. Press {{ui:Propose trims for the whole building}}. Every edge that has none gets one, in one undo step. What you already chose stays.
3. Click an edge in the list to see its section. Change the lengths of its legs to those of your supplier, choose another trim, or {{ui:None}}.

On a building made by a form, the sheets end short of its corners, so some trims do not reach them. The program says how many. Press {{ui:Extend the sheets to the trims}} and the sheets get the overhang they need, in one undo step. Their lengths change.

That is all a usual building needs. The rest is folded in {{ui:More: hems, pieces, screws}}: hems, another thickness or color, the length of a piece, the lap, the screws and the foam closure.

- **The sizes are a proposal.** So are the lap of 50 mm and the pieces of 3.05 m. Suppliers do not agree on them: use theirs.
- The angles are those of the building, and change with it. You only type lengths. A leg is measured along the middle of the thickness, from corner to corner. The flat width is the sum of the legs and the hems, with nothing taken off for the bends.
- An edge that two surfaces share, such as the ridge, has one trim. It is counted once, on one of them, and the other one says which.
- The ridge cap can be plain or have the ribs of the sheet. One with ribs is counted as one piece for each sheet, and its sizes and weight are for the supplier to say.
- {{ui:New trim...}} or {{ui:Make my own from this}} makes a trim of your own, leg by leg. It is kept in the project. A leg folded flat is not a leg: give it as a hem, under {{ui:More: hems, pieces, screws}}, when the trim is on its edge. Check {{ui:The painted side is the other one}} when the paint is on the lower side, as in a J strip.
- One kind of edge has one trim on a surface: all the doors of a wall have the same jambs. For two different eaves, divide the surface.
- {{ui:Problems}} says when a trim does not reach the sheets, when its edge is no longer there, or when two surfaces have the trim of one edge.

Ask your supplier how close to the ridge the last purlin has to be, and how far apart the screws of each trim go. Only the sides of the roof start with a spacing, 305 mm. Until you type one for the others, their screws are not counted. Corners where two trims meet are cut on site and are not drawn. No strength is checked.

A level valley gets no trim of its own: it needs a gutter, see below. A valley that falls can have a {{ui:Valley trim}} under the sheets of both slopes.

A project with trims needs this version of the program.

## Gutters and downspouts

A gutter hangs at an eave, in a valley, or at the high side of a roof with one slope. Its downspouts belong to it.

1. Put the sheets on the roof first.
2. Start {{ui:Gutters and downspouts}} in {{ui:Assistants}} › {{ui:More}}, or type `GUTTER` in the {{ui:Drafting classic}} menus. Move the pointer to an eave. It lights up.
3. Click it. The eave gets a box gutter with its downspouts, in one undo step, and the gutter opens in {{ui:Properties}}.

With a roof selected, the same command opens **Gutters and downspouts** in its panel. {{ui:Propose gutters for the building}} gives one to every eave and every level valley that has none. The [form of a building](topic:forms#sheets-with-the-building) can make them too.

- **The gutter.** Choose {{ui:Box}}, {{ui:Half round}} or {{ui:K form}}, and type the sizes of your supplier. All sizes are proposals until you do. {{ui:Sheet, pieces, hangers and fall}} has the thickness, finish, color, length of a piece, lap, hangers, expansion joints and fall. The panel gives the flat width, the pieces and the weight. {{ui:No gutter}} is a decision too: that edge is not proposed again.
- **The downspouts** stand at the columns, and not in front of a door or a window. They can be rectangular or round. Each has its clips and a shoe, and elbows where it has to come back to a wall or a column. It ends 150 mm above the foot of the wall. Type another height to end it at a level. If the building changes, they are placed again.
- **Move a downspout.** Click it, then press arrow left or right: each press moves it 100 mm. You can also drag its handle, or type its distance from the left end of the gutter. From then on all the downspouts of that edge stay where you put them. {{ui:Place them again}} gives them back to the program.
- **A valley** has only a box gutter. Press {{ui:End the sheets over the gutter}} and the sheets of both slopes end 50 mm past its sides. Take the gutter off and they go past the valley again.
- **Where it hangs.** Its back lies at the wall. When the overhang of the sheets is long, it hangs farther out, so that they end over its middle, and its downspouts come back to the wall with elbows. When the overhang is too short, the sheets end before the gutter: {{ui:Problems}} says which overhang is enough.
- **The trims stay.** The eave drip ends inside the gutter. Wall trims are not changed: cut them on site where the gutter passes. {{ui:Problems}} says when the water misses the gutter, when a gutter or a downspout runs into steel, when a downspout is deeper than the bottom of its gutter, and when one goes through a lower roof. Where a lower roof stands before the wall, move the downspout or give it a height that ends above those sheets.
- **Expansion joints and fall.** The gutter has closed ends on both sides of an expansion joint, so each part has its own downspouts. A gutter that falls one way needs one at its low end.

### Is it big enough?

:::warning
Aid for sizing. An engineer has to review it. It has no safety margin.
:::

Open {{ui:Is it big enough?}} in the panel of a gutter. Type the rain of your place for a storm of 5 minutes and where you have the value from. The program does not know it and proposes none. Each step is shown with its formula, in metric and in US units:

1. The roof that the busiest downspout serves, seen from above, times a factor for the slope. Water that comes down a sloping valley is added. Where the gutters of two eaves meet under that valley, all of it is counted in each.
2. The water: rain times area. All of it is taken as running off.
3. The opening that the downspout needs: 1 in² for each 1200 ft² at 1 in of rain an hour, and never less than 7 in². The inlet counts ¼ in smaller on each side.
4. The width that the gutter needs, by the formulas that the US National Bureau of Standards published in 1934, for a level gutter. A K form is counted as a box with the same area and depth, so the width that this step gives for it is less than the one you typed.

Water from another roof or from a wall above that runs onto this roof is not found by the program. Type that area in {{ui:More area, m²}}.

The letters beside a step are its sources: NBS, the paper of the Bureau of Standards (public domain); BER, GS, EXC, SMC, TOH and FHB, public guides to gutters. If it is too small, {{ui:Place more downspouts}} looks for enough of them at the columns. You can also add some between the columns by hand. There is no result for a valley gutter, because water that overflows there gets into the building; for a gutter that the sheets do not end over, or with a part that no downspout drains; for a roof steeper than 12 in 12; or from a rain value of one hour, which is too low for these formulas.

{{ui:Show this result on the drawing}} puts the result on the layout drawing, always with the sentence above.

### What to know about gutters

- What holds the hangers is not checked. In many of these buildings there is no steel at the edge to fix them to.
- Each edge name of a surface has one gutter. For two different eaves, divide the surface.
- When two people change the same gutter in a live project, the last change counts for all of that gutter.
- The flat width of a K form is indicative.
- A project with gutters needs this version of the program. {{ui:Problems}} and the copy for older versions say what they leave out.

## Marks and lists

Equal sheets have one mark: RS1, RS2… on roofs, WS1, WS2… on walls and SK1, SK2… for skylight sheets. A click on a sheet shows its mark. A mark that is on an issued drawing stays.

The tab {{ui:Sheets}}, at the bottom, lists the sheets to order with their mark, length, width, pieces, area, weight and cuts, and below them the screws with their spares. {{ui:By surface}} and {{ui:By phase}} divide the list. It can be saved as CSV. {{ui:Excel, every list}} has the same tables, and [your own reports](topic:own-reports) can list the sheets too.

When there are trims, the tab has two more tables. {{ui:Trims to order}} has the mark, TR1, TR2…, what the trim is and on which edges, its flat width, thickness, meters, pieces and weight. {{ui:Meters by flat width}} adds up the strip of each width, for who cuts it from a coil. Each edge is counted by itself: what is left of a piece is not used on another. Trims have their own total, apart from the sheets and the steel. Your own reports do not list them yet.

What was not given is not counted, and a note under the list says which surface it is. Sheets that could not be laid well are in {{ui:Problems}}, and so are two surfaces in the same place, whose sheets would be ordered twice.

## The layout drawing

{{ui:Drawings}} has a drawing for each surface, numbered SH-01, SH-02… It shows the surface square on, so that lengths on a slope are true: the supports, the side where the first sheet goes, the marks, the laps, the openings and their dimensions. Equal sheets side by side are written once, such as `12 x RS1`.

The same drawing has the table of its sheets, the rule of the screws and the details that this surface has: side lap, end lap, eave, ridge, edges, and head and side of an opening. Details with no room go on to a second one, SH-01.2. When the makers do not print the sizes of the rib, the detail says that its shape is indicative.

A heavy line with a mark, such as TR1, is an edge with a trim. Each mark has its section, with the length of its legs, the angles between them, the flat width, the painted side as a broken line, and the edges and pieces on that surface. The details of the ridge, eave, edges and openings show the trim that is there. A trim that another surface counts is drawn too, with the number of the other drawing.

If you move the start of the sheets on a surface whose drawing was issued, the program asks first, because the sheets are numbered again.

## Good to know

- The sheets have their own weight. It is not added to the weight of the steel, and they are not in the files for machines or for other programs.
- The [IFC file](topic:ifc-export#sheets-and-steel-deck) has the sheets, trims, gutters and downspouts, but not the screws. A file that comes back has its surfaces by points. Steel deck has its own page: [Steel deck under a slab or on a roof](topic:deck).
- Near, the sheets show their ribs. Far away they are drawn flat, so that a large roof still turns smoothly.
