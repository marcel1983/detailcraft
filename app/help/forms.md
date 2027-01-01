---
title: Make a truss, a portal frame or a spiral stair from a form
summary: Fill in a form, see the steel it makes, and put it in the model in one step as ordinary members, connections and welds. Open the form again later to change it.
section: tasks
order: 39
keywords: form, generator, truss, pratt, howe, warren, fan, bowstring, joist, portal frame, rigid frame, shed, warehouse, haunch, knee, ridge, purlin, girt, sag rod, fly brace, eave strut, bracing, door, window, sill, roof sheets, wall sheets, spiral stair, helical stair, center post, sleeve, tread template, camber, work point, tapered
---

{{ui:From a form}} in the {{ui:Assistants}} group ({{ui:Place}} in the classic order) makes a whole piece of structure from a few numbers: a truss, a row of portal frames with their roof, purlins on frames you already have, or a spiral stair. It also makes [rolled, conical and twisted plates](topic:rolled-and-twisted-plates) and [a tank](topic:tanks). A picture shows the steel before it is made. What it makes is **ordinary steel**: it is numbered, drawn, listed and sent to files like steel you placed by hand.

**No strength is checked unless you ask for it.** The sections, plates, bolts and welds in the form are yours or the engineer's. The values it opens with are only a place to start. The forms of [portal frames](topic:forms#portal-frames-only-model-or-check-the-strength) and of purlins and girts can check strength with the loads you give. The tank form calculates the thickness of its shell for the liquid, the least sizes of its bottom, annular plates and top angle, what a wind or an earthquake you give asks for, and its [anchors](topic:tank-anchors), with a [report](topic:tanks#the-calculation-report).

## Make one

1. Press {{ui:From a form}} and one of the buttons, such as {{ui:New truss}}, {{ui:New portal frames}} or {{ui:New spiral stair}}.
2. Say where it goes. A truss can go from one grid crossing to another ({{ui:From crossing}}, {{ui:To crossing}}). Portal frames can stand on a grid you have, turned ones too ({{ui:On a grid}}), or make one ({{ui:Make a grid on its lines}}): if nothing uses the grid the model began with, the new lines take its place.
3. Change the values. Lists of lengths are typed as `1500 4x1800 1500`. Lengths can be typed in feet and inches too.
4. Look at the picture and at the lines under it. A line in red must be put right first. The others tell you what to look at. When pieces would run into each other, a line says which.
5. Press {{ui:Make it}}. {{ui:Undo}} takes it all out in one step.

## Change it later

Select any of its members and press {{ui:Open its form}} in Properties, or press {{ui:From a form}} and pick it from the list. Change a value and press {{ui:Make it again}}. The pieces that stay keep their numbers, and so do your own connections and welds on them.

You can also change its steel by hand. The form sees it: before it makes the steel again it lists what you changed and asks.

- {{ui:Keep what I changed}} leaves those pieces as they are and takes them out of the form. The rest is made round them.
- {{ui:Make those again from the form}} throws your changes away.

{{ui:Take it out of the form}} in Properties does the first for one piece at any time. {{ui:Keep the steel, drop the form}} in the list does it for all.

When you move, turn or copy **all** the steel of a form, the form goes with it. When you move only part of it, or mirror or lean it, that steel leaves the form and stays as ordinary steel.

Pieces that left the form do not follow it. Before it makes the steel again, the form says how many would stay behind, and you can have them made again with the rest.

If a grid under portal frames changes, the frames stay. The form says that the grid was changed, and {{ui:Take the grid as it is now}} brings them to it.

## A whole building, step by step

{{ui:Whole building, step by step…}} asks for a building of portal frames in seven steps, with a picture that follows what you type:

1. **Building**: spans, bays, height and slope of the roof.
2. **Frames**: sections, corners and base plates.
3. **Roof and sides**: roof struts and bracing, purlins, girts, canopies and sag rods.
4. **End walls, doors and windows**.
5. **Footings** under the columns, as in [Footings under many columns](topic:footings-and-rebar#footings-under-many-columns).
6. **Roof and wall sheets**: sheets, trims and gutters for the building, if you want them. All of it is off at first.
7. **Look over and make**: the warnings of all of it, and whether the strength of frames and purlins is checked.

Go from one step to another as you like. All of it is made at once, and one {{ui:Undo}} takes it back. To change it, open the form of its frames and choose {{ui:Step by step}}: the footings go with their columns and keep their sizes. A grid that was made with the building does not change with it. **End walls and footings are not checked for strength here.**

### Sheets with the building

The step {{ui:Roof and wall sheets}} has a tick for the roof, one for the side walls and one for the end walls. Choose the shape, the thickness, the side to start from and the longest sheet. {{ui:Trims at the ridge, edges and corners}} adds the proposed trims. A line under the ticks says how many sheets that makes and what they weigh. Steel, footings, sheets, trims and gutters are one undo step. Without a tick only the steel is made.

{{ui:Gutters and downspouts}} gives each eave a gutter and each level valley a box gutter, with downspouts at the columns. It needs sheets on the roof. Choose the form; the sizes are proposals that you change in the panel of the roof, see [Gutters and downspouts](topic:sheeting#gutters-and-downspouts). Take the tick away and they go, but one with sizes you typed stays. One that you took off does not come back.

- When you open the form again, the ticks show what is there, and {{ui:Open}} beside a surface goes to its panel.
- **The fields are for new surfaces.** One that is there follows the building, with its openings, laps and trims. Without the tick for the trims nothing else of it changes. With it, an edge without a trim gets one, also between two surfaces that are there; when the building had trims before, only edges that are new get one, so a trim you took away does not come back. Where new sheets come beside a surface that is there, its trim on that edge changes too, and its sheets go on to reach it.
- **A surface you changed by hand is left as it is**: no trim of it is added, changed or taken away for new sheets, and its sheets stay. The form says which ones these are, and you finish them in their own panel. Changed by hand is one with a name, openings, joints, a start line or trim sizes of its own, or with a color, a finish, screws, a thickness, a longest sheet, a shape or an overhang that the others do not have. When two surfaces have the same color, finish or screws, the form takes it as chosen for the building.
- A tick that is half set means that only a part has sheets. What you took away stays away until you tick it.
- Take a tick away to remove the sheets. When you changed one of them by hand, the program asks first.

[Purlins on frames you already have](#purlins-and-girts-on-frames-already-in-the-model) have the same fields, in the last part of their form.

### Along the building, canopies and inside columns

- **Inside columns** says how many columns stand across the width. The spans come out equal; for others, write them, such as 8000 12000.
- **Roof struts** divide each slope in equal parts: 3 for thirds, 4 for quarters. They run from frame to frame, bolted to the webs of the rafters. On trusses they go at the nearest panel points of the top chord and, if you ask for it, of the bottom chord.
- **Roof bracing** goes in the bays you name, between the lines of struts. You can choose which panels have it, counted from the eave, and whether it is made of angles or of round bars.
- **Side walls** are braced along the building with crossed bracing or with **moment frames**: a beam welded to the columns at both ends of a bay. They bend the columns about their weak axis, so your engineer has to give the sections.
- **Canopies**: a bracket on each outside column, in the line of the roof, with purlins on it. At the ends of the building the purlins run past the last frame.

**The strength of struts, bracing, moment frames and canopies is not checked here.** The nuts and washers of the round bars are not drawn or listed.

### Trusses on columns

With {{ui:Members}} set to trusses on columns, a truss takes the place of the rafters in each span: the trusses of [the truss form](topic:forms), with a level bottom chord and both chords bolted to the columns. You give its height at the low end; the slope of the roof gives the rest.

- **Purlins over the panel points** puts a purlin at each panel point, so that they do not bend the top chord. The one beside the ridge stands off its panel point by the distance you give, and does bend it there. Without it, they go by the spacing you give, and that is said.
- The top chord is a square or rectangular tube, an I-shape or a tee. Roof bracing needs a tube or an I-shape.
- Wind posts of an end wall pass outside the truss and are bolted to its top chord in upright slots. The girts there are farther out than in a rigid frame: the form says how far purlins and side girts have to run past the end frames.

**Trusses on columns are not checked for strength.** Nothing here holds the bottom chords sideways between columns; your engineer has to say what does.

### Beams over the columns, with joists

With {{ui:Members}} set to beams over the columns, with joists, a beam goes over each column on a plate, and open web joists carry the roof in place of the purlins. {{ui:The beams and the joists go}} says which way:

- **Beams across, joists along the building.** The beam of each frame has the slope of the roof. The canopy along the side walls is the beam going on past the wall.
- **Beams along the building, joists across.** The beams are level and the joists give the slope, so the ridge needs a line of columns under it. End walls and roof bracing are left out, and nothing here resists wind across the building.

{{ui:The joists are}} bought or made in the shop. A **bought** joist is one piece in the lists, by its designation; its angles and bars are drawn to see the room it takes, and it has no shop drawing. Give its weight if the supplier told you. A joist **made in the shop** has every angle, bar and weld.

There is a joist at every column, bolted, with a stabilizer plate for its bottom chord, as OSHA 1926.757 asks. The exception is a ridge over an inside column with the beams across: there is a joist on each side of the column, bolted, with no plate, and the form says so. The form says what else it asks: bolts in bays of 40 ft or more, bridging, and joists over 60 ft.

{{ui:Rows of bridging between the joists}} says how many lines of angles keep the joists upright:

- **By the joist and its span.** SJI 100, Table 5.5-1, gives the rows from the designation and the span. For a joist made in the shop, write the designation it is equal to; without one, the rows are only spaced so that the top chord is held, and your engineer has to say if they will do.
- **As many as you say.** The form compares them with the table and says so when there are fewer. Where the row by midspan has to be bolted, an even number gets one more. Write 0 when the supplier sends the bridging.

Left as SJI and OSHA ask, the rows are level angles, top and bottom, welded on site. From the spans in OSHA 1926.757, Tables A and B, the row by midspan is crossed angles with bolts, and so it is where the span is over 24 times the depth of the joist, which SJI 100 does not allow. Over 60 ft all rows are. At each end, the last two joists are tied together with crossed angles and a horizontal truss, which anchor the lines. For wind uplift there is also a line at the bottom chord near each end of the joists, as SJI 100 asks. **The strength of the bridging and of its anchors is not checked.**

You can also choose the kind of all the rows, level or crossed (X), and whether they are welded or bolted. Bolted level angles, and all crossed ones, go to clips on the joists; the horizontal truss at the ends is always welded. The rows that OSHA asks to be crossed and bolted stay so, whatever you choose, and the form tells you.

**The strength of these beams, columns and joists is not checked.** The supplier or your engineer designs the joists.

## Portal frames: only model, or check the strength

At the top of the form of portal frames you choose what to do:

- {{ui:Only model}} draws the steel with the sizes you give. The setting-out sheet says that its strength was not checked.
- {{ui:Check the strength}} also asks for the loads, and says whether the columns, the rafters, the purlins and the girts have enough strength. It works for frames of rolled I sections, and for purlins and girts of cold-formed channels or Zs.

You give the loads: the program proposes none. Type 0 for one that there is not, and choose {{ui:Does not apply}} for wind or earthquake where it is so. While one is missing the answer is **incomplete**, never a pass. From the wind speed the program works out the pressures on the walls and the suction on the roof, by ASCE 7.

{{ui:Propose larger sections}} looks for the lightest ones that have enough, and {{ui:Use these sections}} puts them in the form. {{ui:Report (PDF)}} has the loads, the combinations, the results and what was not checked.

Say too how the sheets are held to the purlins. Where they are **screwed**, purlins and girts are checked by AISI S100-16, with the local wind of ASCE 7, which is stronger at the edges and corners. On **sliding clips** they are not checked: that strength comes from tests of the roof. Lapped rows count as continuous where the lap goes 1.5 depths or more past each side of the frame; with a shorter lap each piece is a simple span. The bolts of the laps are not checked. In continuous rows, snow and a roof live load under 0.96 kPa are also tried on some bays only (ASCE 7-16, 7.5.1 and 4.8.1); a larger one is taken on all bays, as ASCE 7 allows for a load from maintenance. If people will use the roof, that is not enough.

Connections, sag rods, bracing, base plates and foundations are **not** checked here. The check is a calculation aid: a licensed engineer has to review it.

## Trusses

- **Shapes**: parallel chords, one slope, pitched to a middle ridge, or a bowstring made of straight pieces. **Webs**: Pratt, Howe, Warren with and without verticals, and fan.
- **Panels**: how many, or their lengths.
- **Chords**: wide flange, channel, tee, square or round tube, or double angle. **Webs**: single or double angle, channel, tee or tube. The form refuses a pair that cannot be joined and says which to use.
- **Joints**: webs welded straight to the chord, or plates with the webs welded or bolted to them.
- **Work points**: with no eccentricity all lines meet at one point. When the webs would touch, the form can move the work points out and says by how much; the engineer must know it.
- **Splices** in the panels you name: butt welds for tubes, bolted plates for wide flanges.
- **Camber** at the middle, with the figure for each panel point. The model is drawn without it; the chords' drawings say it.
- **Ends**: left free, joined to the columns that are there, or on bearing plates bolted to the beam or plate under them.

**At columns**, each chord end is bolted to a plate welded on the column. The column is a wide flange or a square or rectangular tube, its line at the end of the span, turned square to the truss. The truss is made shorter to stand clear of it. Where a column is missing, askew or too low, the form says which one and leaves that end free. With both chords joined the columns take bending; the engineer must know it.

**Bearing plates** need a wide flange right under them, with room for the bolts on both sides of its web. The form says how far off the beam is, or how far apart the bolts must be. Bolts are not put through a tube.

## Portal frames and their roof

- One or more spans, bays by a list, a ridge in each span, one ridge over all of them, or a single slope.
- Rolled or tapered members, haunches, bolted end plates or a mitered knee, a bolted ridge and base plates with anchor rods.
- **Purlins and girts** in Cs, Zs, channels or tubes on cleats: with a gap at the frames, lapped (channels back to back, Zs one in the other) or in one length. The support is a plate welded in the shop or an angle bolted to the flange, and the purlin or girt is bolted or welded to it. Lapped channels take the welded plate only, and lapped Zs are always bolted: every other piece lies one thickness higher and farther out, so order Zs that nest.
- **End walls** at the first frame, the last or both: wind posts on their base plates, held under the rafter by a plate with upright slots, so that the rafter can go down without resting on them. Give the most between two posts or a list. The girts have the section and heights of the side walls and go on up to the roof. A post that would land on the ridge stands 200 mm beside it. **Nothing of an end wall is checked for strength.**
- **Doors** in the side walls and the end walls. Write `L2 3000x3000` for the left wall, second bay, width by height; `F` is the wall at the first frame and `B` that at the last, with the bays between posts counted from the left column. The girts stop at the jambs.
- **Windows** are written in the same field, with their sill after a plus sign: `L2 1500x1200 +1000` is 1500 wide, 1200 high, and starts 1000 above the floor. A window gets a girt over it, a girt under it and two jambs between them. Rows of girts that are in its way are left out in that bay. A bay with a window takes no other opening. **The steel around doors and windows is not checked for strength.**
- **Sag rods**: one to three lines in each bay, in the roof, in the walls or in both. In the roof they can be tied over the ridge, where the rods need beveled washers. In the walls they hang from the top girt: the engineer must say what holds that girt. **Diagonal rods** can bring the pull of one or two lines to the frames, at the top of each slope and wall. They go up over as few rows as keep them within 45°, and need hillside washers.
- **Fly braces, eave struts**, and crossed angles in the roof and wall bays you name. The sheet of a sag rod gives its thread; its nuts and washers are in the bolt lists.
- **Bays are counted** from the first frame, and on a grid from the grid's first line. The picture shows the number of each bay, the walls L and R, and the grid lines. Under the picture it says between which lines each door and window of the side walls is, and how far a window of an end wall is from the left wall.
- {{ui:Add a level at the roof, for its plan}} gives the drawings a plan of the roof when no level shows it.
- Haunch plates are of a thickness that is sold, not less than the rafter's own. Give yours in the two haunch plate fields.

## Purlins and girts on frames already in the model

Use {{ui:Purlins and girts}} when the beams and columns are there already, drawn by hand, imported, or left by a form you let go of.

1. Select the beams and columns that will hold them, and open the form. With nothing selected it proposes the frames it finds, and you can pick another set in **They stand on**.
2. Give the sections, the spacing, the supports, the sag rods, the fly braces, the doors and the windows, as for a portal frame.
3. Press {{ui:Make it}}.

The frames must be parallel, with the tops of their beams in one plane from frame to frame, within 3 mm. Beams of different depth are fine when their tops are level. Girts go on the outside columns, on their flange. Beams and columns can be wide flanges or rectangular tubes; a tube takes welded supports only, and no fly braces.

The form does not change your frames, except for the holes of bolted supports. If a frame moves, open the form and press {{ui:Make it}} again: the purlins follow. Take the form away and the holes go too. With {{ui:Check the strength}} only the purlins and girts are checked: **the beams and columns under them are not**, and somebody has to check them with the new load.

## Spiral stairs

- A center post, a sleeve for each tread or treads welded to the post, treads of plate, pan or a frame for bought grating, a landing with its guard, handrail and balusters, and an outside stringer if you want one.
- With no number of risers it takes the fewest the chosen rule allows. Riser, tread depth at the walking line, clear width, headroom, rail height and the gap between balusters are held against the rule you choose. When a limit was not read in the code itself, the form says so: check it before you rely on it.
- The model has the rails and the outside stringer as short straight pieces. Their sheets show each in one piece: a rail to be rolled, with its radius, slope and length; the stringer cut in one plate and bent at the marked lines. With plate treads the stringer can be [rolled to the curve](topic:rolled-and-twisted-plates#the-rolled-stringer-of-a-spiral-stair) instead.

## Its sheet

Each form has a **setting-out sheet** at the end of the drawing set. It says which assemblies it is for, how many and where they go by the grid, and repeats the form's warnings that the shop or the site must know. The assembly sheets of trusses and stairs name it. The truss sheet has the work points, the panels, the heights, the camber and the mark of each piece. The stair sheet has the tread template with the place of every corner and baluster, and the outside stringer unfolded. The portal frame sheet has the heights of eave and ridge, the purlins along the slope, the girts, the sag rods and the doors. These sheets show what the form says; a piece you changed by hand is right on its own drawing.

## Good to know

- Not made here: crane brackets, wide flange chords in a truss that ends in a point with plates, and the joint of a stair's landing to the floor. The sheets of the roof and walls have [their own command](topic:sheeting).
- Haunches, tapered members, truss joints and the bracing plates have no connection check. Where a joint is one of the program's own connections, such as an end plate, its checks work as usual.
- The plates that join a truss to its columns and its bearing plates have no strength check either.
- The nuts of sag rods are in the lists but are not drawn.
- {{ui:Save for 0.10}} leaves the forms out. Their steel is in the copy as ordinary steel. With rolled or twisted plates no copy is made.
