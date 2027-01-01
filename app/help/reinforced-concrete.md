---
title: Detail reinforced concrete beams, columns, slabs and walls
summary: Draw concrete walls and slabs by clicking, or add beams, columns, slabs and walls by grid, put doors and windows in them, slope the top of a wall, divide it or trim it to a beam, show what is not detailed here with generic walls, give them bars, stirrups and ties, check laps and anchorage against ACI 318-19 or EN 1992-1-1, and make shop drawings and bar-bending sheets.
section: tasks
order: 91
keywords: draw a wall, draw a slab, generic wall, existing wall, drywall, masonry wall, facade, curved wall, curved concrete wall, radius, arc, bent bars, U-bars, closed ties, edge bars, door, window, divide a wall, split a wall, split a column, column in pieces, sloped wall, gable wall, trim a wall, slab by points, L-shaped slab, slab outline, sill, welded mesh, mesh sheets, wire mesh, fabric, reinforced concrete, rebar, reinforcement, beam, column, slab, wall, stirrups, ties, links, hooks, laps, lap splice, anchorage, development length, ld, ldh, lbd, cover, spacing, trimmers, openings, mats, bar marks, bending schedule, bar bending schedule, bbs, shop drawing, ACI 318, EN 1992, Eurocode 2, IfcReinforcingBar, IFC import, volume of concrete, concrete to order, cubic meters, m3, cubic yards
---

The {{ui:Concrete}} tab below the view details the bars of concrete beams, columns, slabs and walls. You give the sizes and the bars; DetailCraft places every bar, numbers it, checks the laps, the anchorage, the cover and the spacing against the clause they come from, and draws it.

:::warning
DetailCraft details the bars you give it. It does not design them. Every result is for checking by an engineer.
:::

## Open the Concrete tab

Choose the {{ui:Concrete}} tab below the view. In a ribbon layout, {{ui:Concrete column}} and {{ui:Concrete beam}} in the {{ui:Modeling}} tab open it ready to add that element, and {{ui:Bars of an element}} in the {{ui:Detailing}} tab opens it for the bars. With the drafting style's command line, type {{cmd:CONCRETE}}.

## Draw walls, slabs and openings in the view

{{ui:Wall}}, {{ui:Slab}} and {{ui:Opening, door or window}} are in {{ui:Place}} › {{ui:More}}, and in the {{ui:Modeling}} tab of a ribbon layout. With the drafting style's command line, type {{cmd:WALL}}, {{cmd:SLAB}} or {{cmd:OPENING}}.

### Walls

1. Choose {{ui:Wall}}. On the right give its {{ui:Thickness (mm)}}, its {{ui:Base}} ({{ui:Level clicked}} or a level by name) and {{ui:Up to}} what it goes: {{ui:The next level up}}, a level, or {{ui:A height}} you type.
2. Click where the center line of the wall starts, then where it ends. An outline shows the wall before you click.
3. Go on clicking: each click adds one more wall that starts where the last one ended, on the same base. Click the first point again to close the ring.
4. Press {{key:Enter}} or choose {{ui:End the chain}} to stop. {{key:Esc}} ends the chain too, and pressed again it puts the tool away.

Each wall is one undo step. The points are caught or typed as for steel: grid crossings, ends and corners, `6000, 0` or `@4000, 0` ([Draw off the grid and in a work plane](topic:work-planes)). While you draw walls and slabs, the center lines and corners of concrete walls and the top corners of slabs are caught too. In an elevation the wall stands on the level at or just under your click, and its two ends must be at different places in plan.

### A curved concrete wall

1. Choose {{ui:Wall}}, and {{ui:Curved}} under {{ui:Shape}}.
2. Click the start, the end, and a point on the arc. The outline of the wall shows before the third click. {{key:Backspace}} takes the second click back.
3. Go on clicking for the next wall, or press {{key:Enter}}.

With a radius typed in, the third click only says the side. With {{ui:Angle (degrees), or empty to click its end}} filled in too, click which way the wall goes, then the side it bulges to. After another wall one click is enough: click the side its end goes to, and it goes on without a corner. These clicks can be anywhere, not only at a grid point. Curved walls are not drawn in an elevation.

To make a wall that is there curved or straight, select it and change its {{ui:Shape}}. Under {{ui:Curve}}, in {{ui:Properties}}:

- **Radius.** {{ui:Measured at}} says where: at the center line, the outer face or the inner face. The center line is what is kept, so choosing another place changes only what you read and type, not the wall. The choice is kept in this browser.
- **{{ui:Bulges to the}}.** Left or right: the side the middle of the arc is on, going from the start of the wall to its end. A wall that turns to the left as you walk along it bulges to the right.
- **{{ui:How the horizontal bars are curved}}.** {{ui:By the table}} says for each bar if it is bent in the shop, or comes straight and is sprung into the curve on site. The table is a starting proposal that goes by the size of the bar, its radius and its length: ask who bends your bars. {{ui:Bent in the shop}} and {{ui:Straight, sprung on site}} say it for the whole wall. Under an inner radius of 300 mm a check asks you to look at the bars: that is a starting value of DetailCraft, not a rule of a code.
- **{{ui:Width of openings measured at}}.** The center line, or a face. The width you type is measured there, also with {{ui:Opening, door or window}}; where the opening starts goes along the center line. A door is wider at the outer face than at the inner one; the drawing gives both.

Drag the middle of the arc to change the radius, in steps of 10 mm, or an end: the radius stays. Doors, laps, dividing, copying, turning and mirroring work as with a straight wall. Distances along the wall go along its center line.

The bending list has a shape for the curved bars: A is the radius at the outside of the bar, B the chord and C the rise. On the bar-bending sheet a star after the code marks a bar that comes straight: it is not to be bent. The drawing of the wall shows it unrolled, as if it were straight, with a plan, a section and a table to set it out from the chord. On small paper the table or the plan can be left out; a note says so.

The U-bars at the two ends of a curved wall have straight legs, so there is less room for them than in a straight wall. Those that cannot be bent in that room are not drawn, and a check says how many. Another says how far the legs are from the curved bars, and if they run into vertical bars.

A curved wall is less than half a circle: draw a longer one as two walls. Its top is level: it cannot be sloped or trimmed to a beam. It has bars, not mesh, and a wall whose bars came from a file stays straight. Dowels, corner bars and ring tension are not made or worked out, so this is not a design of a tank. A project with a curved concrete wall needs this version.

### Slabs

Choose {{ui:Slab}}, give the thickness and choose its {{ui:Shape}}:

- {{ui:Rectangle}}: click two opposite corners.
- {{ui:By points}}: click each corner, for an L, a U or any other outline with straight sides.

Draw in plan or in 3D. The height of your first click is the top of the slab. A slab cannot be drawn in an elevation.

Walls and slabs drawn this way get the same starting bars as those added by grid.

### A slab by points

1. Click the corners one after another, or type them: `6000, 0`, or `@4000, 0` from the last one. All corners take the height of the first.
2. To take the last corner off, press {{key:Backspace}} or choose {{ui:Remove the last corner}}. {{key:Esc}} drops the whole drawing.
3. To finish, click the first corner again, press {{key:Enter}} or choose {{ui:Finish the slab}}. The slab is one undo step.

A slab takes from 3 to 100 corners. Each side is at least 50 mm long, and the sides cannot cross. A corner in line with the two beside it is taken out, and four square corners give a plain rectangular slab. With {{ui:Turn with its grid}} ticked, the bars run with a turned grid when a corner is on one of its crossings.

**Change the corners.** Select the slab. The table **Corners** in {{ui:Properties}} gives each corner in the coordinates of the model: type another place, or choose {{ui:Remove}}. The plus sign beside a corner adds one after it. The new one starts halfway along the side and goes into the slab once you type a place off that line. The other corners and the openings stay where they are. A change that makes sides cross or cuts into an opening is refused. The length and the width of such a slab are only shown.

A slab by points can have [welded mesh](topic:reinforced-concrete#mesh-in-a-slab-by-points) in either layer. DetailCraft puts no U-bars at its edges, and it adds no diagonal bars at the inner corners. If the engineer asks for them, place them by hand.

### Slope the top of a wall

A wall starts level. Its top can have one slope, or two with a higher point between its ends.

- **Drag it.** Select the wall, and only that one. In 3D and in an elevation it has a grip at each top corner: drag it up or down, in steps of 10 mm. It catches the levels and the height of the other end. {{key:Esc}} while you drag puts it back.
- **Type it.** In {{ui:Properties}}, give {{ui:Height at the start (mm)}} and {{ui:Height at the end (mm)}}, measured from the base. The start is the end you drew first. Two equal heights make the wall level again.
- **Two slopes.** Choose {{ui:Add a higher point}}. It starts in the middle, 500 mm above the line between the ends. Drag its grip, along the wall too, or type {{ui:Higher point, from the start (mm)}} and {{ui:Its height (mm)}}. {{ui:Remove the higher point}} takes it away.

Each end is at least 300 mm high, the higher point is at least 50 mm from each end, and no slope is steeper than 60°. These are limits of the program, not of a code. A slope that would cut an opening or its cover is refused, with the number of the opening. An opening you place or drag too high under a slope is set lower if there is room.

A wall with a slope cannot have mesh sheets, bars that came from a file, or vertical bars lapped with a wall above. For the last one, choose {{ui:Stop under the top}} in {{ui:Vertical bars at the top}} first.

:::warning
Every bar is cut to the slope less the cover, so each length has a mark of its own. A 6 m wall that rises from 3 to 4 m, with bars at 300 mm, has 28 marks; level it has 3. A straight bar runs along the slope on each face. It has the size of the trimmer bars, which is DetailCraft's starting value and not a code clause. At a higher point the bars of the two slopes stop and are not joined. U-bars at the ends that would come out of the slope are left out, and the checks say how many. The engineer has to review these bars, how the cut bars are anchored, and how a beam rests on the slope.
:::

### Trim a wall to a beam or plane

1. Select one concrete wall and choose {{ui:Trim to a beam or plane}} in {{ui:Properties}}, or {{ui:Trim or extend…}} in {{ui:Edit}} › {{ui:More}}.
2. Give the {{ui:Gap (mm)}} to leave, measured square to the beam, and the {{ui:Slopes}}: {{ui:One}}, or {{ui:Two, with a peak}}.
3. Point at the beam over the wall. The new top shows. Click to trim. With two slopes, click one beam for each side, in either order.

The top goes up or down to the underside of the beam. Across the thickness of the wall the lower side counts, so the wall does not go into the beam. The beam can be of steel or concrete. It has to be straight, pass over the wall and run along it, within 45° in plan. The status bar gives the new heights. If the beam does not cover the whole wall, it says which part it covers: the slope goes on past it.

Instead of a beam you can choose a {{ui:Plane}}: a level, a named plane, or the work plane in use. Then choose {{ui:Use this plane}}.

In a plan, the beam over a wall is normally in the plan of the level above.

:::warning
The wall does not follow the beam. If the beam moves, trim the wall again. This way bars that were already sent never change by themselves.
:::

### Doors, windows and openings

1. Choose {{ui:Opening, door or window}} and its {{ui:Kind}}. {{ui:Door}} starts at 900 × 2100 mm on the base, {{ui:Window}} at 1200 × 1200 mm with its {{ui:Sill (mm)}} at 900, {{ui:Plain opening}} at 600 × 600 mm, centered on the pointer; in plan it takes the sill you type. Change the sizes to yours.
2. Move the pointer over a concrete wall or a [generic wall](topic:reinforced-concrete#generic-walls), in 3D, in plan or in an elevation. The outline shows where the opening goes.
3. Click. The tool stays on for the next one.

A slab takes plain openings only, centered where you click. Places are rounded to 10 mm. An opening too close to an edge is moved in, so that the cover is kept, and the status bar says so. One that would run into another opening is refused.

**Move it or change its size.** Select the wall or the slab, and only that one. Each opening has a grip in its middle, to move it, and one at each corner, to change its size. In plan a wall has grips to move the opening along it and to move each of its sides. {{key:Esc}} while you drag puts it back. For exact numbers use the table of openings in {{ui:Properties}} (see [Openings, trimmers and edge bars](topic:reinforced-concrete#openings-trimmers-and-edge-bars)).

### Divide a wall

1. Select one concrete wall and choose {{ui:Divide where I click}} in {{ui:Properties}}, or {{ui:Split…}} in {{ui:Edit}} › {{ui:More}}.
2. Move the pointer along the wall. The line of the cut catches the middle of the wall and the grid lines that cross it, and the higher point of a sloped top; elsewhere it goes in steps of 10 mm.
3. Click. The wall becomes two, in one undo step. The first part keeps the name; openings stay where they were.

A cut is refused through an opening or its cover, where a part would be shorter than 300 mm, beside the higher point of a sloped top (less than 50 mm from it, but not at it), and in a wall whose bars came from a file. Both parts of a sloped wall keep the top they had.

:::warning
The bars of the wall are made again for each part and do not join them. If the two parts must work together, the engineer has to give dowels: DetailCraft does not add them. Look over the bars of both walls afterwards:

- The horizontal bars are shorter and get new marks. In a wall with a sloped top they may be at different heights in the two parts; the status bar says so.
- Each part gets U-bars of its own at the cut. Where a part is too short for their legs, or an opening is near the cut, closed ties take their place, or nothing fits: the {{ui:Checks}} of that wall say so. See [Openings, trimmers and edge bars](topic:reinforced-concrete#openings-trimmers-and-edge-bars).
- With a **fixed number** of vertical bars, each part gets as many as keep them no farther apart than before. With a **number at a spacing**, the first part keeps the bars that fit in it and the second gets the rest; a part left with fewer than 2 has bars at that spacing over its whole length instead, and the status bar says so.
- Bars placed by hand stay as they are, and a set stays whole with the wall it starts in. The status bar says how many bars placed by hand cross the cut and how many sets have bars in both walls.
- The status bar also says when the places of the laps need checking and when mesh sheets went back to their usual places.
:::

### What to know about drawn walls

- Where two walls meet, the corner is not joined: each wall ends at its own center line point, the outer square of the corner is missing, and the bars of the two run into each other. To fill the square, draw one of the walls longer by half the thickness of the other, typing its end point. Detail the corner bars yourself.
- Drag a whole wall or slab to move it, or [move, turn, mirror or repeat it](topic:select-and-change#move-rotate-or-mirror) with its form. The ends of a straight wall and the corners of a slab cannot be dragged: undo and draw it again, or delete it. The corners of a slab by points can be typed.
- Bars placed by hand do not follow when you change the top of a wall, the corners of a slab or the length and width of a rectangular slab. The status bar says how many there are, or how many are now outside the concrete. While some come out, the {{ui:Checks}} of that wall or slab say how many. A level wall or a rectangular slab says it only for a change made since the file was opened. Move them or change them yourself; bars that come out on purpose, such as starter bars, can stay. Their cover is not checked, nor whether one runs through an opening.
- Doors and windows are only starting sizes for a hole: there is no list of them. The sheets of walls with a sloped top and of slabs by points dimension each opening; those of level walls and rectangular slabs show the openings without dimensions to them.
- Concrete walls are upright, straight or [curved](#a-curved-concrete-wall). The top of a straight one is level or has one or two slopes; that of a curved one is level. Slabs are level, with straight sides. Openings are rectangles.

:::touch
On a touch screen, a tap places the point and the outline shows after the first one. Use {{ui:End the chain}} to stop. When you trim a wall, the first tap on a beam shows the new top and a second tap on it trims.
:::

### Generic walls

A generic wall only shows something that is not detailed here: a wall that is already there, drywall, masonry, a facade. It has no bars, marks, weight or volume of concrete, and it is in no list. Use it to see what the steel has to stay clear of.

1. Choose {{ui:Generic wall}}, the last one in {{ui:Place}} › {{ui:More}}, and also in the {{ui:Modeling}} tab of a ribbon layout. With the drafting style's command line, type {{cmd:GENERICWALL}}.
2. On the right give its {{ui:Type}} ({{ui:Existing}}, {{ui:Drywall}}, {{ui:Masonry}}, {{ui:Facade}} or {{ui:Other}}), its {{ui:Thickness (mm)}}, its {{ui:Base}} and {{ui:Up to}} what it goes. {{ui:Wall, from the clicked line}} says on which side of your clicks the thickness goes.
3. Click where it starts, then where it ends. Go on clicking: each wall starts where the last one ended. Click the first point again to close the ring.
4. Press {{key:Enter}} or choose {{ui:Finish}} to stop. {{key:Backspace}} or {{ui:One step back}} takes back the last click, or the last wall.

**A curved wall.** Under {{ui:Shape}} choose {{ui:Curved}}. Click the start, the end and a point on the arc. If you type the radius, the third click only says to which side it curves. An arc is less than a half circle: draw a longer one as two walls. Curved walls are drawn in 3D or in plan; straight ones in an elevation too.

**Doors, windows and openings.** Use {{ui:Opening, door or window}} as on a concrete wall, also on a curved one. An opening stays 50 mm from the ends and the top of the wall and from the next opening.

**Change it.** Select the wall. {{ui:Properties}} has its type, a name if you want one, its measurements, its openings and its phase, with {{ui:Slope the top}}, {{ui:Add a higher point}} and {{ui:Divide where I click}}. Drag the grips at its ends, at its top, in the middle of a curve and on its openings. It moves, turns, mirrors, repeats, copies and joins groups like the rest of the model. On a curved wall with a sloped top the height changes evenly along the wall: it is not the cut of a flat roof.

**In the view.** Generic walls are see-through, with a color for each type, and a click takes the steel or concrete behind one first. To select a wall that has pieces behind it, click it where nothing is behind, or type `generic wall`, its type or its name in the search box. To put them all out of sight, see [Show only what you need](topic:navigate-3d#show-only-what-you-need).

What happens with them elsewhere:

- General plans and elevations show them with a faint line, which you can take off: [Generic walls on the general drawings](topic:drawings#generic-walls-on-the-general-drawings).
- {{ui:Rules and follow-up}} finds the steel and the bolts that run into them: [Check by rules](topic:clash-check#check-by-rules-with-other-trades).
- They go out in the [IFC file](topic:ifc-export#what-is-in-the-file).
- A project with generic walls [needs this version of DetailCraft](topic:files#lost-work-recent-files-the-desktop-app).

## Add an element by grid

Here concrete elements are placed on the model's grid lines and levels, so set those up first (left panel).

1. In {{ui:Add by grid}}, choose the {{ui:Element}}: {{ui:Concrete beam}}, {{ui:Concrete column}}, {{ui:Slab}} or {{ui:Wall}}.
2. Pick the grid lines and levels:
   - a beam runs from one grid intersection to another, its top at the level;
   - a column stands at an intersection, from one level to another;
   - a slab fills the rectangle between two numbered and two lettered grid lines, its top at the level;
   - a wall runs along its center line from one intersection to another, from one level to another.
3. Give the size and choose {{ui:Add}}. The element is selected and its fields open in the {{ui:Properties}} panel.

Each element starts with bars that are starting values, not design: change them to the engineer's.

## Change the bars

Select the element (in the view, or its name in the {{ui:Concrete}} tab). The {{ui:Properties}} panel shows:

| Element | What you set |
|---|---|
| Beam | Width, depth, clear cover; top and bottom bars (size, number, straight or 90° hook at the ends); side bars; stirrups (size, 135° or 90° hooks, the first one's distance from the support face, the end zone length and spacing, the spacing between); support lengths; lap lengths |
| Column | Width, depth across, rotation, cover; longitudinal bars on each face; ties as for stirrups; ties between the corners (none, crossties by the rule, on every bar or on those you choose, or further closed ties); what the bars do at the top (lap with the column above, hook into the floor, or stop) |
| Slab | Thickness, size (or its corners, in a slab by points), top, covers; bottom mat and top mat each way (size and spacing) or welded mesh sheets in either layer; U-bars round the edges; trimmer bars; openings |
| Wall | Heights at the start and at the end, higher point, thickness, cover, one or two layers, horizontal and vertical bars (or welded mesh sheets on the near or far face), U-bars at the ends, vertical bars lapped above or not, trimmer bars, openings |

Each change is one undo step. A change that cannot be built is refused and the status bar says why, for example "The opening does not fit inside the element with its cover." For the rotation of a column, the top of a slab, the cover of a slab or a wall and the place and size of an opening, a number outside the range is refused with the name of its box and the range, for example "Width (mm): enter a number from 50 to 100000."

Stirrups and ties are closed, with both hooks at one corner; the closer spacing covers at least the end zone length you type. A beam's bars run into a concrete column at its ends to the column's far face less cover; where no column is there, give the {{ui:Support length at the start (mm)}} and at the end.

### Set out by a rule

Beside each spacing field, **Set out by** says how the bars are placed over the width (or, for stirrups and ties, over an end zone or the middle):

- **Largest spacing**: the fewest bars with the spacing no more than the number you type. This is how bars were always placed, so files saved before this open unchanged.
- **Fixed number**: that many bars, evenly from the first to the last. A mat needs at least two; a zone may have one.
- **Number at a spacing**: that many bars at the typed spacing from the start. If they do not fit, the form says how many do and the typed spacing is used meanwhile.
- **Smallest clear gap**: the most bars that fit with at least that gap between them (the bar's diameter is taken into account). If not even two bars fit, the typed spacing is used and a message says so.

The line **Result** shows the count and the true spacing, for example "7 bars at 183 mm". When the slab or beam changes size, the count follows the rule. The clear-spacing and maximum-spacing checks run on the true spacing, and the schedule shows the weight of each mark. The rule is saved in the file only when it is not the usual largest spacing.

**Beam main bars.** A beam's top and bottom bars have {{ui:Set out by}} beside the number: **Number typed** (as before), **Largest spacing**, **Number at a spacing** or **Smallest clear gap**. With the gap, the count is the most bars that fit across the width inside the cover and stirrups, the bar diameter counted, and **Result** shows for example "5 bars at 61 mm". Make the beam wider and the count rises; the clear-spacing check, the lap length and the schedule weight all use that count and the true spacing. If not even two bars fit, the typed number is used and a message says so. The rule is saved only when you choose it; older files open as they were. A fixed number is not listed here: that is **Number typed**.

With **Largest spacing**, type the spacing between bar centers; the bars are the fewest that keep that spacing or less across the width inside the cover and stirrups, spread from side to side, and **Result** shows for example "4 bars at 103 mm". With **Number at a spacing**, type the number and the spacing: the bars stand that far apart, center to center, with the group centered in the width. If they do not fit (or only one is asked for), the typed number of bars is kept, spread across the width, and the checks list says why. Both work for top and bottom bars; the clear-spacing check, the lap length, the section drawing and the schedule weight use the bars as placed.

## Laps and anchorage

Bars longer than the {{ui:Stock bar length (mm)}} (12000 to start with) are cut into pieces, lapped. {{ui:Laps of the bar groups}} below the element's properties sets where the laps go (see "Where the laps go"). The table {{ui:Laps and anchorage}} lists every lap and every anchorage: what is needed, with the clause and its terms, and what the detail has.

- A lap length of 0 means "as needed": the length the code gives, rounded up to 25 mm.
- A wall's horizontal bars are lapped as top-cast bars (ACI 318-19 ψt = 1.3, EN 1992-1-1 poor bond), for they have more than 300 mm of fresh concrete under them.
- In a beam, a lapped piece lies against the other toward the middle of the depth, so it does not run into the next bar or the stirrup.
- Type your own lap length to use it instead. If it is shorter than needed, it is a problem (see below), and it is marked * in the table.
- Anchorage is measured from the support face to the bar's end inside the support. A beam with no known support says so instead of checking it.
- A column standing on a footing laps with the footing's starter bars, and on another column with that column's bars: their lap is checked too.

### Where the laps go

{{ui:Laps on a group of bars}} offers three patterns. They apply to a beam's top and bottom bars, a column's bars, and the bars of a slab or wall.

- {{ui:At equal steps}}: every bar of the group laps at the same sections, spread evenly along the run (how it was before).
- {{ui:Staggered}}: every other bar laps further along, 1.3 lap lengths from its neighbor, so no more than half the bars lap at one section. The lap length is worked out for that share. In EN 1992-1-1 that is ρ1 and α6 of 8.7.3 (half the bars: α6 = 1.41 instead of 1.5). In ACI 318-19 the share does not change the length: the class set in Settings stays, and Class A is yours to choose only when at most half the bars lap and the steel provided is at least twice what is needed (DetailCraft does not know the steel needed). The schedule then lists the two cut lengths with a mark each, and the weight counts every lap.
- {{ui:At positions}}: type the places of the lap centers, in millimeters along the member from its start (a beam from its start, a column from its base, a slab or wall along the bar from the edge). Every bar laps there. You can also drag a lap: see below. A place outside the bars or closer than one lap to another is not used and is listed under the checks; if the pieces are still longer than the stock length, that is listed too.

**Drag a lap in the view.** Select a beam; each lap shows a grip (an orange ball on the bar). Press it and drag along the bar: the lap keeps its length and moves with the pointer, in 5 mm steps. It stops, and the status line says why, at a zone with no laps (for that layer), at the end of the bar, or one lap length from the next lap. There is one grip for each lapped bar, on the bar's own line; zoom in to tell neighboring bars apart. A drag moves the lap of that bar only, in one undo step. Hold {{key:Shift}} to move every bar of that layer to the place you drag to; the other layer stays. Beams only: columns, slabs and walls keep one list of places for the element, changed by typing them. The grip needs a view that is not looking straight along the bar.

### A lap for one bar

A beam keeps its lap places for each layer (top, bottom) and for each bar. A bar with places of its own uses them; else it uses the places of its layer; else the pattern chosen above decides. So a bar you have dragged stays where you put it when you change the pattern, and the other bars of a staggered group stay where they were.

Under {{ui:Places per layer and per bar}} (shown with {{ui:At positions}}, or once a bar or layer has places of its own) type a list for the top or the bottom bars, or leave it empty to use the list above. Below it each bar with places of its own is listed with {{ui:Remove}}, which puts it back with its layer; {{ui:Same for every bar}} clears them all for that layer. Bars are counted across the width of the beam, from 1.

In a layer where bars have places of their own, or with {{ui:At positions}}, each lap's length follows the share of the layer's bars lapped within one lap length of it, and {{ui:Laps and anchorage}} shows the share when it is under 100 %. In EN 1992-1-1 (8.7.3) a smaller share gives a shorter lap: one bar of four lapped on its own counts as 25 %. In ACI 318-19 the share does not change the length: the class set in Settings stays. A lap length you type is used as typed.

If you lower the number of bars, the places of bars that no longer exist are dropped, and {{ui:Problems}} says which. The note goes when you next change the places of that layer.

{{ui:Mark a zone with no laps}} adds a zone (from, to, and the bars it covers: all, top or bottom), for the middle of a beam's bottom bars or the ends of a column. Laps keep out of it: a lap that touches a zone moves to the nearest place, in 25 mm steps, where every piece is still within the stock length. A lap that cannot is listed under the checks with its place, and stays where it was. A zone can bring the laps of two neighbors closer than the stagger distance.

{{ui:Lapped bars are drawn}} chooses {{ui:Side by side}} (the lapped piece sits one bar diameter beside the other), {{ui:One line, a tick at each end of the lap}} or {{ui:One line, a lap mark}}. This also sets where the bars sit in the 3-D view and the IFC file, and the marks are drawn in the view and on the shop drawing; cut lengths and weights do not change.

Not covered: bars of beams, slabs and walls cranked into a lap (those of columns are: see [Column bars under a narrower column](topic:reinforced-concrete#column-bars-under-a-narrower-column)), couplers in the bars of concrete elements, welded splices. The curved bars of a [curved wall](#a-curved-concrete-wall) have laps as straight ones do. A bar placed by hand takes [hooks, end fittings and cranks](topic:reinforced-concrete#ends-cranks-flip-and-split), and has its own laps, straight, bent or curved: see [Laps on placed bars](topic:reinforced-concrete#laps-on-placed-bars).

**ACI 318-19** (SI): straight bars in tension 25.4.2.3 (the table, with ψt, ψe, ψg, λ), standard hooks 25.4.3.1 ([their two factors](topic:reinforced-concrete#the-two-factors-of-a-hook) by Table 25.4.3.2), bars in compression 25.4.9.2, tension laps 25.5.2.1 (Class B, or Class A in the settings), compression laps 25.5.5.1 (over fy 550 MPa, not less than the tension lap).

**EN 1992-1-1**: anchorage 8.4.4 with fbd from 8.4.2 (good or poor bond), laps 8.7.3 with α6 for every bar lapped at one section. γc, γs and αct start at the recommended values; set your national annex's.

### The two factors of a hook

How long a hooked bar has to be inside its support goes by two factors. {{ui:Hook factor ψr}} and {{ui:Hook factor ψo}}, in the settings of the {{ui:Concrete}} tab, say how each is found:

- {{ui:found from the drawing}}: ψr is 1.0 when the hooked bars stand six bar diameters or more apart, center to center; otherwise 1.6. ψo is 1.0 when the hook ends inside the ties of a concrete column of the model with 60 mm or more of cover at its side, or with six bar diameters of cover at its side wherever the ties are; otherwise 1.25. Inside the ties means on every side: a hook that stands in the cover of the far face is outside them. New projects start with this.
- {{ui:1.0, given by hand}}: the engineer's decision. The check says that it was not measured.
- {{ui:the larger value, 1.6}} (1.25 for ψo): what projects from before have, until you change it.

Before it changes the lengths of beams already in the project, DetailCraft lists them with the length asked for before and after. The bars are not moved. {{ui:Laps and anchorage}}, beside each beam, says what was measured. Example: a beam 300 mm wide with two #6 bars at the top, 28 MPa, in a column of 400 × 400: the bars are 182 mm apart and have 99.5 mm at their side, so the hook needs 249 mm, not 497, and has 350.

Bars larger than #11 (H32) always keep the larger values. Ties round the hooks inside the joint, another way to ψr 1.0, are not counted, even where the joint has them. ACI 318-25 has another formula for hooks, which is not used here.

## Beams at the columns

{{ui:Beams at the columns}}, under {{ui:Design code and materials}} in the {{ui:Concrete}} tab, says what the bars do where a beam passes a column or crosses another beam. New projects have it on. A project that exists keeps its bars until you choose: a window then says which beams change, by how much, how many stirrups there are after, which checks turn and how many marks change. Nothing changes until you accept, and you can undo it.

**Stirrups.** They stop at both faces of each column the beam passes, and each clear span has its own end zones, with the first stirrup at your distance from the face. A piece too short for two gets one stirrup, and one without room for any is named in the checks. The sheet of the beam dimensions each span. A column is passed when:

- it goes from under the beam up to the beam's top, and the beam goes on past both faces;
- at least two thirds of the beam's width is over it, and the beam's middle line goes through its body, not only a corner;
- something stands under it: the column or the footing below.

In any other case the stirrups go on, and the checks of the beam say why. A beam that starts or stops inside a column is handled as before. A wall is not taken as a column.

**Beams that cross.** Bars of two beams cannot be in one place inside a column. At the top, the bars of one beam go under those of the other. If one beam is deeper, or its top is higher, its bars stay on top. Between equal beams, those that run along X stay on top, or those along Y if you choose it. At the bottom it is the other way about: the bars of one beam go over those of the other. A bar is straight, so it changes its level over its whole length, and the stirrups get shorter. To decide it for one beam, select it and use {{ui:Where it crosses another beam}}.

**Where the levels do not match.** Only top bars against top bars, and bottom bars against bottom bars, are moved. The bottom bars of one beam can still be in one place with the top bars of another at a lower level, and side bars with any bars of the other beam. Nothing is moved for those: the checks of both beams warn, with the names, which bars they are and by how many mm. Change the level, the depth or the cover of one of the beams, or how many side bars it has, or ask the engineer which bars may stop or bend there.

**Beam bars beside the column bars.** With {{ui:Beam bars beside the column bars}} on, a bar of a beam that would run into an upright bar of a column is moved sideways, the least there is, until {{ui:Free room to the column bars, mm}} is left. It starts at 5 mm. That figure is yours, for the ribs and the tolerances: the code gives none. New projects have it on; in an older one, choose it, and the window says first which bars move and how far. Three things never change: the corner bars, which hold the bends of the stirrups; the clear distance the code asks for between bars of a layer (ACI 318-19 25.2.1, the larger of 25 mm and the bar); and, to ACI 318-19, the greatest spacing of table 24.3.2. Example: a beam of 300 mm with three #7 at the bottom, on columns of 400 with three #8 on each face. The middle bar moves 28.8 mm, and 38.3 mm are left to the next one. If the free room you ask for does not fit but less does, the bar passes with the most there is, and the checks say how much. The checks say it, and the sheet of the beam gives the place of each bar from the left side of the section. As the bars are then closer together at one side, a lap or a hook can need more length: the window says so before you accept.

**What still shares a place.** Where no place is good, nothing is moved, and the checks of both elements say which bars, with which element, by how many mm, and what to decide:

- a corner bar against a column bar: change the width or the cover of the beam, or the bars of the column;
- a bar between them with no room: make the beam wider, or use fewer bars. If what stops it is the greatest spacing of table 24.3.2, the check says so: use more bars, not fewer;
- side bars, and the hooks at the top of the column bars against the top bars of the beam: ask the engineer;
- side bars that run through the 90° hooks of their own beam, at its ends: ask the engineer whether they may end before the hook or pass inside it. The program does not draw them so yet;
- two beams in one line that end in the same column: their bars go to the far side of it in the same corners. If the bars are meant to run through, make it one beam: delete one and take the end of the other to the last column.

The [clash check](topic:clash-check) then has a rule more, rebar against rebar, that lists them bar by bar, each with its mark, and goes to each one. In an older project with rules of its own, add that rule yourself.

**What this does to the checks.** A beam whose bars moved has less effective depth. A beam of 600 mm with 40 mm of cover, #3 stirrups and #6 top bars has 541 mm at the top; under other #6 bars it has 522 mm. The checks say both figures, and the spacing of the stirrups goes by the lesser depth. Tell your engineer: the strength of the beam is not checked in this tab.

Where a lap comes inside a column there are no stirrups round it, so to ACI 318-19 the laps of that face can be longer. The checks say so. It is better to move the lap: see [Where the laps go](topic:reinforced-concrete#where-the-laps-go).

**Ties of the column inside the joint.** {{ui:Ties of columns inside the joints with beams}} says what the ties of a column do where beams meet it. With {{ui:in every joint}}, which new projects have, each clear height has its own end zones, and the joint has its own ties: no more than 200 mm apart, two at least within the depth of the shallowest beam (ACI 318-19 15.3.1.3 and 15.3.1.4), and at heights where they pass clear of the bars of the beams. If there is no such height, they are drawn at even distances and the checks warn you. Example: a beam 600 mm deep gets three ties inside the joint, 175 mm apart. The sheet of the column dimensions each clear height and each joint, and says how many ties the joint has; where they are not evenly apart it gives their greatest distance with ≤ and the height of each in the notes.

Where the column ends at the joint, as under a roof, no tie stands in the cover of its top, nor higher than where the bars begin to bend into their hooks: a tie up there would hold nothing. The same cover is kept where a narrower column stands on this one and leaves its edge open. If no two ties fit in the shallowest beam under that height, the checks say so and the joint does not pass; if more than the distance between ties is left over the last one, they say how much.

The code lets a joint go without ties only when three things are true: beams hold it on its four sides, the frame is no part of what resists earthquakes, and the building is not in seismic category D, E or F (15.3.1.1). DetailCraft can only see the first. By choosing {{ui:not where beams hold the joint on its four sides}} you state the other two; if you are not sure of both, ask the engineer. A beam holds a side when it covers three quarters of it, goes on past the column by its own depth, runs through without stopping in the column, and has the least bars and stirrups (15.2.8). Where one does not, the joint keeps its ties and the checks say why. Without ties in the joint, the last tie under it stands no more than 75 mm below the lowest bars of the shallowest beam (10.7.6.2.2).

Not checked: the strength of the joint, ties and stirrups against the bars of another element (they are tied where they fit), the laps of a column against the starters or the column below, the size of the aggregate, which 25.2.1 asks for too, beams that are not level, and beams that cross where there is no column. Beams that cross at another angle than 90° are left as they are, with a warning.

## Beams of moment frames

The kind of frame is said by the engineer, in {{ui:Moment frame the columns and beams are part of (ACI 318, chapter 18)}} of the {{ui:Concrete}} tab, or for one beam in {{ui:Moment frame}}. The program never chooses it, and saying it changes no bar. The checks of the beam then look at more, all of it measured on the bars as drawn:

| What | Intermediate frame | Special frame |
| --- | --- | --- |
| Bars all along, top and bottom | 2 each (18.4.2.1) | 2 each, and the least steel at both faces (18.6.3.1) |
| End zones | 2 h from each face (18.4.2.4) | 2 h from each face (18.6.4.1) |
| Stirrups in the zones | d/4, 8 db of the smallest bar, 24 db of the stirrup, 300 mm | d/4, 150 mm, 6 db for Grade 420 or 5 db for Grade 550 (18.6.4.4) |
| First stirrup | 50 mm from the face | 50 mm from the face |
| Between the zones | d/2 (18.4.2.5) | d/2 (18.6.4.6) |
| Hooks of the stirrups | 135° | 135° |
| Laps | not limited here | outside the joints and 2 h beside them, stirrups at d/4 or 100 mm (18.6.3.3) |
| Size | not limited here | clear span 4 d, width, and how far it goes past the column (18.6.2.1) |
| Most steel, bars held | not limited here | 2.5% or 2% (18.6.3.1), and corners or crossties (18.6.4.2) |
| Strengths at the faces | bottom 1/3 of top, 1/5 anywhere (18.4.2.2) | bottom 1/2 of top, 1/4 anywhere (18.6.3.2) |

For example, a 300 × 600 mm beam with 3 #7 below, 2 #6 above, cover 40 mm and #3 stirrups needs zones of 1200 mm. In a special frame its stirrups there stand no more than 114.3 mm apart, 6 times the #6, so 125 mm fails; in an intermediate frame the limit is 134.8 mm, a quarter of the depth, and 125 mm is enough.

The zones begin at the faces of what holds the beam in the model: columns, walls, pedestals of footings, and other beams it ends in or lies on. A column that stands on the beam does not hold it, at its end either, and one that is only partly under it, under less than two thirds of its width, is not taken as a support: the check names both. Where it rests on another beam the check says so, because the beams of a special frame go into columns. An end that nothing holds is taken as the free end of a cantilever, with no zone there, and that is said too. Where nothing at all holds the beam, or two beams cross with no column, the check says what is not known.

Two buttons change the beam, each as one step that can be undone, after saying what would change and what would then fail:

- {{ui:Put these zones…}} changes the hooks, the zones and the spacings of the stirrups, and the length of support where a wall, a pedestal or a beam holds an end. Where laps lie between the zones of a special frame, it brings the stirrups there to 100 mm or less all along, and in the end zones too if a lap comes into them. {{ui:Put the zones in all the beams…}} does it for every beam of an intermediate or special frame. Over columns inside the length of the beam the zones begin at the faces only where {{ui:Beams at the columns}} makes the stirrups stop there; that choice is yours and the button only tells you. Before you accept, it also names the other beams and columns that still fail checks of the frame.
- {{ui:Keep the laps out of joints and zones…}} is for special frames. It marks the places without laps and, where equal steps do not fit between them, types the places of the laps. It says no where a lap does not fit.

The strengths at the faces are worked out from the bars of the beam alone. With a slab in the model on the beam or against its side, or bars at the top or at the bottom that are not known to be anchored, they read as not checked. The axial force is asked for in {{ui:Largest axial compression with earthquake, Pu (kN)}}: without it, that check stays open.

:::warning
Not checked, and always said: the shear that the strengths of the ends bring, the joints and how the bars go into them, places away from the ends where the beam could yield, and that the steel is ASTM A706. More legs than the two of the stirrup are not drawn in beams, so a special frame beam with four or more bars in one face fails the check of the held bars. Two limits of ACI 318-25 are stricter, the width and how far the beam goes past the column: a note says so where only one edition is met. With Eurocode 2 nothing of this is checked. An engineer signs the design.
:::

## Column bars under a narrower column

Where a column stands on a wider one, the bars of the lower column have to come in to lap with those above. {{ui:Column bars under a narrower column}}, under {{ui:Design code and materials}}, says how. With {{ui:bent into the lap with the bars above}}, which new projects have, each bar is bent twice: it slopes in and goes on straight, against its bar of the column above and on the inner side of it. A project that exists keeps its straight bars until you choose. A window first names the columns that would change, those whose bars cannot be bent, and the marks that would be other bars.

- **Slope.** Never steeper than 1 in 6 (ACI 318-19 10.7.4.1). A corner bar moves in both ways, so it moves further than one in the middle of a face; all bars of the column take the length of the one that moves most, so the bends are at two heights. Example: 400 mm under 300 mm, #8 bars, #3 ties, 40 mm of cover. The bar in the middle of a face moves 75.4 mm and a corner bar 96.1 mm, so all of them slope over 577 mm of height.
- **Where the bends are.** The upper bend stands {{ui:Upper bend, mm under the top of the column}}: 50 mm to begin with. The code does not say where, so the figure is yours. The deeper it is, the more bars of the beams it can meet: read the checks of the beams afterwards.
- **Ties.** Between the bends each tie has the size of its height, so it holds the corner bars there, and each has a mark of its own; the sheet gives its height beside the mark. If the bars go out toward a face and leave the ties less concrete than the column's cover, the checks say how much. One stands no more than 150 mm from each bend (10.7.6.4.2). They have to resist one and a half times the sideways part of the force in the bars; DetailCraft does not know that force, so it is not checked: ask the engineer.
- **In the lists.** The shape is Z: A, B and C are its three parts, measured along the axis of the bar from bend to bend, and D how far one end stands from the line of the other. D has a column in the bending schedule, its CSV and the bar-bending sheet, only when there is a bar of this shape.

**When the bars are not bent.** They go straight up, and the checks of both columns say it with the figures:

- a face is 75 mm or more out of line: the code allows no bent bars (10.7.4.2). Separate dowels are needed, and the engineer has to give them; DetailCraft does not draw them;
- the two columns have another number of bars, or one is turned, or the upper one goes out over a face of the lower one, or two columns stand on one;
- the bend does not fit between the lap at the foot of the column and its top, or less than the least free room would be left between the bars in the lap (25.5.1.2).

A column as wide as the one above keeps straight bars, drawn in the same place as those they lap with, and its checks say so. To bend them in by one diameter, or to leave one column as it is, select it and use {{ui:Bent into the lap above}}.

With Eurocode 2 the figures are still those of ACI 318, and the checks say so: what Eurocode 2 asks for here is not checked.

## Split concrete columns

A tall column can be made into several that stand one on another, all of the height you give.

1. Select one or several concrete columns. The form {{ui:Split concrete columns}} is in {{ui:Properties}}; {{ui:Split…}} in {{ui:Edit}} › {{ui:More}} takes you to it.
2. Type the {{ui:Length of each piece (mm)}}. It is measured up from the foot.
3. In {{ui:The remainder goes}} choose {{ui:At the top}}, {{ui:At the foot}} or {{ui:Shared equally, at the foot and at the top}}.
4. Read what each column becomes and the lap over each joint, then choose {{ui:Split}}. It is one undo step.

With steel members selected too, the form is the one of the steel: choose {{ui:Every given length}} there and leave the gap at 0 ([Split](topic:select-and-change#split)).

- **Bars.** Those of each piece go on into the piece above and are lapped there, with the lap the program works out for any column that stands on another. A column of 12000 mm cut every 3000 gives four of 3000 and three joints. There is more steel than in the whole column, and the bars get other lengths and marks. If you typed a lap that is shorter than the one needed, the form says so before you split.
- **What stays.** The first piece keeps the name; the others have none until you give them one. The last piece keeps what the bars did at the top. A corbel goes with the piece it stands on.

A column stays whole, and the form says why, when:

- a cut would be inside a beam or a slab, or at its underside, also where the slab takes only part of the column. At its top it is allowed: give a length that brings the joint there;
- a cut would run through a corbel;
- a piece would be lower than 300 mm, or too low for the lap that comes up from below;
- its bars came from a file, or bars were placed on it by hand;
- it has laps at positions you typed, or zones with no laps. In {{ui:Laps of the bar groups}} choose another pattern, such as {{ui:At equal steps}}, and remove the zones.

:::warning
Look at the {{ui:Checks}} of the pieces afterwards. The lap stands at the foot of each piece, and in a column of a special moment frame a lap at the floor never passes: see [Columns of moment frames](topic:concrete-column-reinforcement#columns-of-moment-frames). The engineer decides where a column may have a joint.
:::

Concrete beams are not split: the program has no joint with bars crossing from one beam to the next. For its bars alone a long beam does not need it, because bars longer than the stock length are already lapped inside it.

## Bars placed by hand, and sets along a path

Choose {{ui:Place bar}} in the {{ui:Concrete}} tab. In the panel on the right pick the bar size and the shape, type its legs (the drawing names them as the bar schedule's columns do; see [Rebar reference](topic:rebar-reference#shapes)) and the clear cover.

1. **Place.** Click a face of a concrete element: the bar lies in that face's plane, moved inside by the cover plus half the bar. A click away from the concrete uses the level or grid plane chosen under {{ui:Draw on}}. Nodes, concrete corners and edges and bar ends snap.
2. **Turn.** Move the pointer to turn the bar in steps of 15°, or type the angle. Click, press {{key:Enter}} or choose {{ui:Set bar}}.

A bar of {{ui:Any other bends}} is drawn point by point on a face or plane; {{key:Enter}} makes it, {{key:Backspace}} takes the last point off. A node snapped above or below the first face keeps its place in space, so the bar may leave one plane.

### Curved bars and bars out of one plane

With {{ui:Any other bends}} chosen you can also type the bar, one point on each line as `x, y, z, radius` in the model's axes, and choose {{ui:Make bar}}. The points are where the straight legs would meet. `z` and the radius may be left out, and `@` counts from the point before. The radius is measured to the bar's centre line; without one the corner takes the least bend of the bar size. A large radius makes a long curve: a bar with 3000 mm straight, a 4000 mm radius turning 60° and 3000 mm straight is typed as `0, 0, 0`, then `5309.4, 0, 0, 4000`, then `7964.1, 4598.1, 0`. A bar that turns through a half circle or more at one point is refused: give the bend two corners instead.

In {{ui:Properties}} the same points are listed in the bar's own axes, with the third coordinate and the radius where the bar has them. Drag the orange grip on a point to move that point; it moves in the plane that faces you most, so turn the view to move it another way. The first point's grip moves the whole bar. A radius under the least bend of the size is accepted and noted in Properties.

### A set along a path

Select a placed bar and choose {{ui:Along a path}}. Click the path's points, or type them as `x, y, z` (`@dx, dy, dz` counts from the point before), and choose the rule: largest spacing, fixed number, number at a spacing or smallest clear gap. Every bar and the count show before you choose {{ui:Make set}} or press {{key:Enter}}.

Each bar stands square to the path and turns with it. At a corner no bar is closer to it than half a spacing, unless the rule puts one on the corner itself (it then takes the bisecting plane). With a largest spacing, a bar is added when needed so that no two neighbours are farther apart than you typed. {{ui:Left free at the start}} and {{ui:Left free at the end}} shorten the run; {{ui:Side of the path}} turns the bars to the other side.

### Changing them

Select a bar or a set. {{ui:Properties}} holds the mark, size, shape, legs, turn, place or path points and rule, and reads out the number of bars, cut length, total length and weight. Drag the orange grips to move a path point, or a single bar's place and turn. {{ui:Move}}, rotate, mirror, copy and {{ui:Delete}} work as for other parts, and each change is one undo step.

Placed bars are listed in the bar schedule, its CSV, the bending sheets and the IFC export, where a set is one group; DetailCraft reads its own export back as placed bars. A model that holds them cannot be opened by an older DetailCraft, which says so; a model with a curved bar or a bar out of one plane needs a newer DetailCraft still. They are not checked for cover or spacing, and laps are put into them only when you ask.

### Ends, cranks, Flip and Split

Select a placed bar or set: these are in {{ui:Properties}}, under {{ui:Ends}}, {{ui:Cranks}} and {{ui:Split a set}}, with the {{ui:Flip}} and {{ui:Flip side}} buttons between. A closed tie already has its hooks and takes none of the ends or cranks.

**Ends.** {{ui:Start}} and {{ui:End}} each take {{ui:Plain}}, {{ui:Hook}}, {{ui:Threaded}}, {{ui:Coupler}} or {{ui:Headed}}. A hook is 90, 135 or 180 degrees. Its bend starts where the bar ended, at the bend radius of the bar size, so the legs you typed stay as they are and the bend and tail are added to the cut length; the panel says how much. It turns toward the next leg of a bent bar, and to one side on a straight bar ({{ui:Flip side}} changes that). The tail comes from the size table where it has one: ACI 318-19 main bars at 90 and 180 degrees. For 135 degrees, and for EN 1992-1-1, the table has none: type the tail. Until you do, the bend is drawn without a tail and the cut length does not include one.

**Fittings.** A threaded end (a marked length), a coupler (a sleeve) and a headed end (a square plate) take the sizes you type. No maker's sizes are built in: a size left blank is drawn from the bar diameter and shown as "?" in the schedule. A fitting does not change the cut length unless you type a {{ui:Cut length allowance (mm)}} (with a minus to take off). The schedule, its CSV and the bending sheets count fittings in rows of their own, one for each kind, bar size and set of sizes.

**Cranks.** {{ui:Add a crank}} puts two opposite bends, at the bend radius of the bar, that shift the bar sideways by the {{ui:Offset (mm)}} over the {{ui:Length (mm)}}; the rest of the bar runs parallel. {{ui:At, from the start (mm)}} places it, and so does the grip on the bar. A crank must lie on a straight, clear of the other bends and of the ends. Its slope may not be steeper than 1 in 6 (a common detailing rule that DetailCraft applies) unless you tick {{ui:Allow steeper than 1 in 6}}. Cranks may shift in the bar's plane or square to it. A new crank starts with an offset of twice the bar diameter over ten times that length (a slope of 1 in 10), 1000 mm from the start where there is room; change its numbers to what you need. A bar takes at most 8 cranks.

A crank's bends count as bends for laps: a lap stays clear of them by the same distance as of any bend. To crank one bar of a lap so that it lies beside the other, set the offset to about a bar diameter, put the crank just before the lap and tick {{ui:At a lap: only the piece before it joggles}}. The other piece then stays on the line, and the side by side drawing offset is not added to the pieces at that lap.

**Flip and Flip side.** {{ui:Flip}} changes the start and the end round: hooks and fittings move to the other end, while the bar, its cranks and its laps stay where they are. {{ui:Flip side}} turns a bent bar to the other side of its line. Both work on a bar or a whole set and are one undo step.

**Split a set.** Type the number of the bar in {{ui:Second set starts at bar}}, or a distance in {{ui:or at a place along the path (mm)}}, and choose {{ui:Split a set}}. The one set becomes two. No bar and no lap moves, and each set is then edited on its own. Where a half cannot be described by the rule it had, its rule reads {{ui:Places kept from the split}} until you choose another. Undo joins them again.

**Drawings and IFC.** Hooks and cranks are part of the bar's line in every view, on the drawings and in the IFC file. A bar with ends or cranks has rows of its own in the schedule, with its shape sketched. In the IFC file each fitting is an element of its own, tied to its bar, with the typed sizes as properties; DetailCraft reads them back with the bar. A model that uses any of this needs a newer DetailCraft.

### Laps on placed bars

A placed bar or set longer than the {{ui:Stock bar length (mm)}} can be cut and lapped, whatever its shape. Select it and set {{ui:Laps}} to {{ui:Worked out}} or {{ui:By hand}}; {{ui:None}} leaves it in one piece, as a new bar is.

**Where a lap may lie.** A lap lies on a straight, or on a curve whose radius is at least the number of bar diameters in {{ui:Laps on curves from radius (bar diameters)}} (20 to start with), partly or wholly. It stays clear of every tighter bend by the number of bar diameters in {{ui:No lap within (bar diameters) of a bend}} (5 to start with). No design code's rule for laps in curved bars is used: the lap length is that of a straight bar. These two settings and the stock length are in the {{ui:Concrete}} tab and apply to the whole model: changing either one moves the laps and changes the pieces of every lapped bar.

**Worked out.** DetailCraft uses the fewest laps that keep every piece within the stock length, spread as evenly as the bends allow. If a straight is too short to hold a lap and the bar cannot be cut without it, the laps are refused: the message names the straight by its number and gives its length, and the bar stays in one piece.

**Lap length.** From the design code, rounded up to 25 mm, using the cover, the clear spacing and {{ui:Top bar}}. The cover is the one typed when the bar was placed on a face, else that of a beam's bottom bar (50 mm). The clear spacing is that of the set. You can type either one. The note under the choices names what was used. In EN 1992-1-1 the length also depends on the share of bars lapped at one section; in ACI 318-19 it does not.

**By hand.** Drag a lap's grip along the bar in the view. It stops at a bend's clear distance, at the end of the bar and at the next lap. A drag moves the lap of that bar only; hold {{key:Shift}} to move it on every bar of a set. Each drag is one undo step. You can also type the lap centers, measured along the bar from its first end: every bar of a set then takes them. A typed place too close to a bend moves to the nearest allowed place. A piece longer than the stock length is listed under the laps.

**Sets.** {{ui:Lapped at one section}} set to {{ui:Half the bars}} puts the laps of neighboring bars 1.3 lap lengths apart, so they alternate between two sections.

**The three drawings.** {{ui:Draw as}} chooses {{ui:Side by side}} (the second bar of each lap lies one bar diameter beside the first, in the bar's plane or square to it), {{ui:Ticks}} or {{ui:Lap mark}}. It applies in 3D, in the views, in the IFC file and on the drawing: {{ui:Reinforcement drawings}} has one sheet for each lapped bar or set.

**Schedule and IFC.** Each piece is a line with its own shape and cut length, lettered after the bar's mark (a, b, c). Together the pieces are as long as the bar plus its laps. In the IFC file each piece is its own reinforcing bar.

**Curved bars and bars out of one plane.** Each piece has the radius of the curve it lies on; the second bar of a lap on a curve is drawn on a radius one diameter larger or smaller, and on a bar out of one plane it is moved in the plane of the legs at the lap. Ticks and lap marks stand across the bar where it runs. The schedule gives the radius and says {{ui:not in one plane}} in the {{ui:Used for}} column, and keeps apart pieces that differ only in a radius or in the turn out of the plane. The bending sheets draw such a piece's true shape with its radii, with two views when it is not in one plane; a lapped bar out of one plane has its drawing sheet in two views too: the plane of its first legs and a view square to it.

**A bar read from a file.** Select one or several bars that came in from an IFC file and choose {{ui:Make it a placed bar}}. Each becomes a bar with any bends, keeping its points, bend radii and mark, and can then be edited and lapped. A bar whose size is not in the bar table stays as it was read.

**Limits.** A placed bar is straight legs joined by circular bends; splines and spirals cannot be placed. Cut lengths are along the centre line. Where a lap cannot be laid, {{ui:Properties}} says why; it is not listed under {{ui:Problems}}. A set shows lap grips for its first 200 laps only. The second bar of a side by side lap is not checked against the faces of the concrete.

## Dapped ends and corbels on members

A beam end can carry a [dapped end](topic:dapped-ends) and a column face a [corbel](topic:corbels), placed from their own tabs. The member is then drawn with the notch or the bracket, their bars join the bar schedule, the member's drawing sheet and the IFC export, and a beam whose nib lies on a corbel's pad is tied to it (the seat). Copy and paste takes a concrete member together with what is placed on it.

## The checks

Every check that fails is in the shell's Problems panel (source {{ui:Reinforcement checks}}), and in the element's {{ui:Checks}} list:

| Check | ACI 318-19 | EN 1992-1-1 |
|---|---|---|
| Cover | Table 20.5.1.3.1, by exposure | Bond minimum, Table 4.2 (durability cover is yours to give) |
| Clear spacing of bars | 25.2.1 (beams, slabs, walls), 25.2.3 (columns) | 8.2 (2) |
| Stirrup spacing | 9.7.6.2.2 | 9.2.2 (6) |
| Beam minimum steel | 9.6.1.2 | 9.2.1.1 (1) |
| Beam side bars over 900 mm deep | 9.7.2.3 | not checked |
| Column steel ratio, number of bars | 10.6.1.1, 10.7.3.1 | 9.5.2 |
| Ties: spacing, size, crossties | 25.7.2.1, 25.7.2.2, 25.7.2.3 | 9.5.3 (1), (3), (4), (6) |
| Slab spacing, minimum steel | 7.7.2.3, 24.4.3.2 | 9.3.1.1 |
| Wall spacing, minimum steel, two layers | 11.7.2.1, 11.7.3.1, 11.6.1, 11.7.2.3 | 9.6.2, 9.6.3 |
| Laps, anchorage | as above | as above |

The aggregate size is not known, so the clear spacing is checked without it.

## Openings, trimmers and edge bars

Click it in the view ([Doors, windows and openings](topic:reinforced-concrete#doors-windows-and-openings)), or choose {{ui:Add an opening}} under a selected slab or wall and set where it is and its size. An element takes at most 50. Bars it crosses stop at cover from its edge. Trimmer bars are added each side, in the same layer, carrying half the area of the bars cut, one anchorage length past the opening. That is DetailCraft's starting rule, not a code clause: change the {{ui:Trimmer bars}} to the engineer's. Corner bars are not added. When the edge of the slab or wall leaves no room for a trimmer, or cuts its length past the opening, the checks say so. A trimmer also stops at the cover before another opening in its way and does not go on past it; where that leaves less than the anchorage length, or no room for the trimmer, the checks say so for an engineer to decide.

U-bars round a slab's free edges and at a wall's ends have legs one lap length long. At a wall's ends they stand at the spacing of the horizontal bars they close. A slab by points has none at its edges.

Near an opening, or in a short wall or a narrow slab, those legs may not fit. What closes the edge then depends on the room between two covers: the one at the edge, and the one at the opening or at the opposite edge.

| Room | What closes the edge |
|---|---|
| Enough for the leg | The U-bar as always |
| A little less, but at least the lap | The U-bar, with its legs ending at the cover |
| Less than the lap | A closed tie with two 135° hooks, at the same level, round the concrete between the edge and the opening. With no opening, one tie goes from edge to edge in place of the two U-bars |
| Not even enough to bend that tie | No bar |

- In the last two cases the {{ui:Checks}} of the wall or slab give a warning with how many there are. An engineer has to confirm the ties, or decide how to close an edge left without a bar.
- The hooks of a tie need thickness: with 25 mm of cover, about 182 mm for #4 and about 162 mm for #3. A wall of 150 mm gets the warning and no bar. A thinner bar, more thickness, or the opening further from the edge gives room.
- The straight horizontal bars beside the ties stay as they are.

:::warning
Earlier versions let those legs run through the opening or out of the concrete. A project with such a place shows other bars, weights and lists when you open it now. Compare them with the lists you already sent to the shop.
:::

## Mesh sheets

A slab's bottom or top layer, and a wall's near or far face, can hold welded mesh sheets instead of bars. Under the selected element, choose {{ui:Mesh}} in {{ui:Reinforcement}} for the layer. The layer's bars are not made while the mesh is there; choose {{ui:Bars}} again and they come back.

Type the sheet: the diameter and pitch of the wires along its length and across it, its length and width, how far each set of wires sticks out past the last wire of the other set, and which wires lie nearest the face. The values start as plain examples (8 mm wires at 200 mm both ways, a sheet 4800 by 2400 mm, laps of 250 mm). Set them to the sheet and the laps your engineer chose: DetailCraft has no table of standard sheets and applies no code rule for the lap, so what you type is what is laid. {{ui:Save as}} keeps a sheet type with the structure for the next layer; {{ui:Delete}} takes it away.

The sheets are laid from the {{ui:Start corner}} in rows, each lapped over the last by the lap along the length and across. They are cut at the concrete's edge less the cover. An opening inside a sheet is cut out of it and the sheet stays in one piece; one right across a sheet leaves two pieces, and a piece narrower than one wire pitch is left out (the tab says how many). {{ui:Every second row starts with a half sheet}} staggers the joints; {{ui:Shift of all sheets}} moves every sheet, and the edges are cut again. The outer wire's centre lies the cover plus half its diameter from the face, and the inner wire sits against it.

The plan under the form shows each sheet's outline, a diagonal and its mark: M1 for a full sheet, M1a, M1b for the cut sizes. Click a sheet to {{ui:Move}} it by a typed distance or {{ui:Take out}}; {{ui:Put back}} brings a sheet taken out back. Each change is one undo step. The 3D view draws every wire as a thin line, or only each sheet's outline above 500 sheets.

{{ui:Mesh sheets to order}} lists the full sheets and the cut pieces by size with the number, the area laid, the area bought (each piece comes from one whole sheet; offcuts are not reused) and the weight of the wires laid at 7,850 kg/m³. {{ui:Mesh list as CSV}} or {{ui:Output}} › {{ui:More}} › {{ui:Mesh list (CSV)}} saves it as a spreadsheet file. The slab's or wall's shop drawing shows the sheets with their marks, the laps dimensioned once along and once across, and the cover. The bending schedule does not list mesh.

The cover check reads the mesh at its face and at the edges and names the layer. The spacing and lap checks of the design code are not applied to mesh: the laps are as typed. Not covered: walls with a sloped top, sloped slabs, bent mesh and cages, mesh in beams, columns and footings, mesh in the IFC export (the sheets are left out of it).

### Mesh in a slab by points

The form and the list are the same. Each sheet is cut along the sides of the slab, sloped or not, and around its openings, less the cover. Every shape of cut piece has a mark of its own, and the drawing shows each piece with its diagonal and mark. The top layer is dashed. With mesh in both layers, its marks and laps also say "top".

- **No wires or bars are added along a cut**, nor around an opening in the mesh. The checks say so. Add them if your engineer asks for them.
- A piece narrower than one wire spacing is left out, and the checks give its area.
- If one sheet falls into several pieces, it is bought once.
- Sheets that you took out or moved stay the same ones when you change a corner. If the slab gets longer or wider, look at them again: the sheets are counted from its edges.
- On a small paper there may be no room for the marks of small pieces. A note on the drawing says how many have none; a larger paper shows them.
- Over [steel deck](topic:deck) the mesh goes in the top layer only. If it would reach below the top of the ribs, a check says by how much.
- A slab from an earlier version that had mesh chosen before it was drawn by points keeps its bars until you press {{ui:Lay the mesh}}.

A project with such mesh needs this version.

## Bar marks and the bending schedule

Identical bars share one mark: footings keep F marks (5F1), beams get B, columns C, slabs S and walls W (7B1, 8C1, 4S2). A wall with a sloped top or a slab by points has a mark for each length of bar. The {{ui:Bending schedule}} tab and its CSV now list every bar of the structure, footings first. {{ui:Output}} › {{ui:More}} › {{ui:Bending}} downloads it.

:::warning
**Lists made with earlier versions: check the ties.** Closed ties and stirrups with 135° hooks used to be listed too short, because each hook was taken to begin before it had gone round the corner bar. Each one was short by 67 mm in #3, 90 mm in #4, 112 mm in #5, 57 mm in H8, 71 mm in H10 and 85 mm in H12, or by less where a side of the tie was very short. A tie cut from such a list has hooks too short, or is too small. The lengths and weights are right now, and the marks did not change: if an older list shows a shorter length for the same mark, measure the bars cut from it before you use them, and ask the engineer about any already placed. Ties with 90° hooks were right. The bending schedule and the bar-bending sheets carry this note while the structure has such ties. The CSV file holds only the list.
:::

The tails of 135° hooks need room inside the tie. In a small section they may reach the far side; the checks then say how far they reach and what room there is. A tie with a side shorter than its two bends cannot be bent at all, with hooks of 135° or of 90°: the checks say so, and a note says by the schedule, on the bar-bending sheets and at the IFC export that its length and shape are not right.

## Marks after a list was sent

A bar already bent has its mark tied on. Once a list went to the shop, choose {{ui:Record this list as sent…}} above the bending schedule. It keeps the whole list with its date, your name and a note; it does not send anything. From then on:

- the same bar keeps its mark, wherever it stands;
- a bar that changes gets a new mark, and a mark that went out is never given to another bar;
- another steel is another bar: another fy, or another name where it had one.

A line says how many marks are new, no longer used or in another quantity since the last list. **What changed since list 1…** shows them one by one, with the difference, as a table to save as CSV or PDF for the shop. Only the last list can be taken back, and only do so when it did not go out. When two people sent the same mark for two different bars, the first list keeps it and the line says so: tell the shop.

This needs the lists of bars written the newer way, as new projects have them; see [Update how the sheets of an older project are written](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). There, bars of the same form and another fy also have marks of their own.

In such a project each bar also says its element and its steel, in the list, its CSV and the bar-bending sheets, and each sketch has the letters A, B and C on the sides they measure. A form without a name has no sketch; its angles stand beside it. Below the list are two more tables, with a CSV and a PDF each: {{ui:Bars by element}}, for tying the cages, and {{ui:Steel to buy, as listed}}, meters and weight by size and steel.

## Cut the bars from the lengths that are sold

{{ui:Cutting plan…}} beside the bending schedule says how many bars to buy, in which lengths, and what to cut from each. It is there in every project, the older ones too.

1. In {{ui:Lengths sold (mm)}} type what your supplier has, for example `6000 9000 12000`. For a size sold otherwise, use the next box: `#8: 12000; H20: 9000 12000`.
2. {{ui:Lost at each cut (mm)}} is the width of the saw cut; leave 0 for a shear. {{ui:Added to each bar (mm)}} is for a shop that wants some spare on every piece. Rests shorter than {{ui:Keep rests from (mm)}} count as scrap.
3. In {{ui:Plan for}} choose the whole project, a phase or a list that was sent. Buy by parts or for the whole project, not both.

These lengths are kept in the project, and can be undone. The program orders nothing.

- Bars of different size or steel are never cut from one another's stock. The steel of bars read from a file reads “steel not said”: ask before you buy it.
- The plan is a good one, not proved to be the best. It never buys more than cutting each bar from a stock bar of its own would.
- A bar longer than every length sold is not in the plan: it is named above it. For columns, beams, slabs and walls a button makes the laps so that every piece fits, with its hooks and what is added to it; the stock length it takes may be somewhat less than the length sold. This changes bars and marks. In a footing, tick {{ui:Cut the bars to the stock length}} yourself and type the length the window gives.
- One plan takes up to 200,000 bars. For more, choose a phase.
- Cut lengths are those of the bending schedule. What a bar stretches when it is bent is not taken off.
- Welded mesh has its own list, {{ui:Mesh sheets to order}}.

## How much concrete to order

The {{ui:By phase}} tab, its CSV and PDF, and the workbook {{ui:Excel, every list}} have two tables in a project whose [lists of bars are written the newer way](topic:drawings#update-how-the-sheets-of-an-older-project-are-written). {{ui:Concrete to order}} gives the volume by strength, and by phase when there are several. {{ui:Concrete, element by element}} shows where it comes from.

- Each place is counted once. Where elements run into each other the place goes to the footing or its pedestal, then the column, the wall, the beam and last the slab. The slab does not count what its beams take, so its figure is less than length by width by thickness.
- Openings and the pockets in footings are taken off. The steel inside is not.
- Two strengths are never added together. A strength typed in other words has a row of its own: 28 MPa and 28 MPa type V are two orders. 4,000 psi and 4000 psi are one, and so are 28,0 MPa and 28 MPa. A strength in another unit, such as kg/cm², stays as you typed it.
- Nothing is added for losses. Add what your site loses before you order.
- The tables say what they do not count: elements and bars read from a file without their concrete, blinding, grout, slabs on steel deck, the base of a tank. The concrete in the pans of steel stairs stands beside the total.
- Volumes are in m³ to three decimals, and in cubic yards when the lists are in feet and inches.

An element's drawing has its volume too, with what is counted in the elements it meets.

## Shop drawings

Choose {{ui:Output}} › {{ui:More}} › {{ui:Reinforcement drawings}}, {{ui:Reinforcement drawings}} in the {{ui:Concrete}} tab, or {{ui:Shop drawing}} beside one element. Each element gets a sheet with an elevation (a plan for a slab) showing every bar and its mark, the stirrup or tie zones and the laps dimensioned, and a section at the middle; then bar-bending sheets list every mark with a sketch of its shape, its dimensions, the number, the cut length and the weight.

In a beam that passes columns, each clear span is dimensioned and the section is in the first span. {{ui:Sheets of the concrete}}, under {{ui:Design code and materials}}, sets the sheet of a column with its names and figures clear of the bars and the two views side by side, and that of a beam with its names, laps, dimensions and notes clear of one another. New projects have it; in an older one, choose it yourself.

A wall with a sloped top and a slab by points have too many marks to write one on every bar. On their sheets each layer of bars has one label, for example `25 #5 5W3 to 5W17, 850 to 4419, each face`: 25 bars #5 on each face, with the marks 5W3 to 5W17 and cut lengths from 850 to 4419 mm. If a mark between them belongs to other bars, the label lists the marks without it. Marks also stand at the first, the last and the longest bar, and the bar-bending sheets give the length of every mark. The sheet of the wall dimensions the height of both ends and the height and place of the higher point; the sheet of the slab places every corner. If a sheet is hard to read, choose a larger paper size.

These sheets also dimension the size and the place of every opening. For a wall, the lines under it go from one end to the other, and those at its side go up from the foot, with the sill and the height of each opening. For a slab, the lines go from edge to edge both ways. Openings in one row share a line; where they overlap, each has a line of its own. These lines take room, so a sheet with many openings can come out at a smaller scale. Level walls and rectangular slabs keep the sheet they had, without these dimensions.

The sheets are made from the model each time, and again after every change while the window is open: the title block carries the model ref. Save {{ui:This sheet as PDF}} or {{ui:All sheets as PDF}}.

The title block and the lettering keep their size on every sheet, so a small one (A4, A3, ANSI B) has less room for the drawing. Where something would stand on the title block, the frame or other words, the figure, mark or heading moves, a long note goes on more lines beside the title block, and if that is not enough the view is drawn higher up or at a smaller standard scale. The heading over the view gives the scale used; choose a larger sheet for a larger scale. No words are left out. A very large or closely dimensioned element can still have words in the way on a small sheet. A bar mark stands on the bars it names, so bar lines can run through it. In the bar-bending sheets a long {{ui:Used for}} goes on more lines, and its row is higher where it needs more than three.

## Bars from an IFC file

{{ui:File}} › {{ui:Import IFC}} now reads IfcReinforcingBar: the swept disk along its center line comes back as straight legs and bends, with its diameter, its mark and the element that holds it. The bars are kept as they were read (they are not turned into a beam's or a slab's rules), shown in the view, listed in the bending schedule and written out again with the IFC export. The import report says how many bars were read, of which sizes, in how many elements, and what was left out and why. Bars whose legs are equal but whose bends are not get different marks, and the schedule gives the angle of each bend of a bar with no standard shape (a minus sign: it bends back the other way). Closed ties that an earlier version of DetailCraft wrote stay as short as they are in the file, and a note by the schedule counts them. A bar whose bends do not fit on its straight pieces is left out, and the report says so.

A beam, column, slab or wall of that file that holds bars or whose material is concrete is not taken for steel; the report says so. DetailCraft's own IFC export carries each concrete element's definition, so it comes back as itself, and its bars are made again from it. The design settings (code, strengths, stock length) come back with it; a file from an older version has none, and the report says which were used.

:::note
Reading a structural design program's own files (not IFC) is not built: export IFC from it.
:::

## The IFC export

Concrete beams, columns, slabs (with openings) and walls go out as IfcBeam, IfcColumn, IfcSlab and IfcWall, each with its bars as IfcReinforcingBar (main bars, ligatures for stirrups and ties, edge bars) aggregated to it, each bar a swept disk along its center line with true arcs at the bends, its mark and its cut length.
