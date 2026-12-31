---
title: Make a tank from a form
summary: Give the diameter, the courses and the sheet you buy, and get the shell of a welded steel tank as rolled plates with staggered seams, welds, weights and capacity; also its bottom, annular plates, top angle, stiffening rings, manholes and nozzles. With a standard chosen, the thicknesses you leave blank are calculated.
section: tasks
order: 41
keywords: tank, storage tank, water tank, shell, course, ring, shell plate, api 650, awwa d100, shell thickness, stagger, vertical joint, horizontal joint, capacity, volume, corrosion allowance, water test, tank bottom, annular plate, sketch plate, top angle, curb angle, wind girder, wind, wind speed, earthquake, seismic, annex e, sloshing, freeboard, overturning, sliding, anchors, edition, 13th edition, 2020, stiffening ring, lapped bottom, lap joint, butt joint, cjp, backing strip, fillet weld, rolled plate, manhole, nozzle, coupling, opening, flange, cover, reinforcing pad, roof, cone roof, petal, rafter, rafter clip, column, guides, wear plate
---

{{ui:From a form}} in the {{ui:Assistants}} group ({{ui:Place}} in the classic order) makes the **shell** of a welded tank that stands upright: courses of rolled plate, one over the other, each with its own height, thickness and steel. What it makes is ordinary steel, numbered, drawn and listed like any other [rolled plate](topic:rolled-and-twisted-plates).

It also makes the **bottom**, the **annular plates** under the shell, the **angle at the top**, **stiffening rings** and [anchor rods with their chairs](topic:tank-anchors). It draws [the sheets of the tank](topic:tanks#the-sheets-of-the-tank) and writes its [calculation report](topic:tanks#the-calculation-report). [Manholes, nozzles and couplings](topic:tanks#manholes-nozzles-and-couplings) go in from a list. A [cone roof](topic:tanks#the-roof) with its rafters and column goes on with one button. Ladders, railings and vents are not built yet.

## Make one

1. Press {{ui:From a form}} and {{ui:New tank}}.
2. Choose the {{ui:Standard}}, or none. With a standard, give the specific gravity of the liquid and the corrosion allowance (0 when there is none).
3. Give the diameter and say where it is measured.
4. Give the courses, **from the bottom**: heights such as `4x1800` and thicknesses such as `8 6 6 6`, or in inches `5/16" 1/4"`. Put spaces between the values and a point in a decimal: `6,35` is refused, because it can be read in two ways. One value stands for every course. Leave the thicknesses blank, or write `-` for one course, and the form takes the plate it calculates.
5. Give the sheet you buy and what is trimmed off its ends and sides.
6. Look at the picture ({{ui:Unrolled}} shows the shell laid flat, from outside), the table and the lines under it, and press {{ui:Make it}}.

A course's height goes from the middle of one level seam to the middle of the next. The gap between plates comes off the plates.

## Plates and seams

- Every course has the same number of plates: the fewest that fit in the sheet after the trim, or the number you type. The plates of a course are all one mark.
- The seams of every second course are moved half a plate, or the distance you type. When they come closer than API 650 (5.1.5.2) asks for, 5 times the thicker plate, the form says so. AWWA D100 lets them be in line.
- Courses of different thickness share one middle line. When two differ by more than 3 mm the form says so: the taper of the thicker edge is not drawn.
- The height of a course goes across the sheet. When a course is higher than the sheet is wide after the trim, the form says how much is missing. Its plates may still go in standing along the sheet, but every course would then have that many plates: when that takes more of them, the form gives the number and makes the tank only if you type it.
- Upright and level seams have their own {{ui:Joint}}, gap, bevel and land. Both can be a single V, from outside or inside, or have square edges. Under the fields the form gives the clause of the standard and names the usual joints it does not make: double V and U for upright seams; the bevel of the upper plate only, and the top angle butt-welded to the shell, for level ones. These are not drawn either. A level seam with both plates beveled is not in the figure of API 650: the form and the sheet say so, and your qualified procedure has to cover it. {{ui:Put together in the shop}} says which welds are made on site.

## The thickness

With API 650 (13th edition, March 2020, with Errata 1) or ANSI/AWWA D100-21, the form calculates what each course needs for the liquid, the water test when the standard has one, corrosion and the least thickness. The table shows it beside your plate, with what governs.

- A course you left blank takes the next plate in {{ui:Thicknesses you can buy (mm; blank: 3/16 to 1/2 in.)}}. The table marks it as calculated and a line says which plates were taken.
- A plate you typed is never changed. When it is too thin, the form says by how much and makes the tank as you typed it.
- For a steel the program does not know, type its name, yield and tensile strength. A name it has nowhere is told in the form: nobody checked it.
- The lowest course has a least thickness of its own, 6 mm (1/4 in.), in tanks of 3.2 to 15 m (10.5 to 50 ft). An inch plate used in place of a metric one, such as 3/16 in. for 5 mm, needs the approval of the purchaser, and the form says which.
- Without a standard nothing is calculated, and the form says that nobody checked the thicknesses.

:::warning
This is an aid, not an approval. Pressure or vacuum, the loads of the pipes on the openings, foundation and more are **not checked**, and [the wind](topic:tanks#the-wind) and [the earthquake](topic:tanks#the-earthquake) only when somebody gives them: the form lists them each time. The responsible engineer decides which edition of the standard the tank needs, and has to review the tank.
:::

## The wind

The wind is a load that somebody gives. Open {{ui:Wind}} in the form and take the speed from the document of the project, **with its kind and its unit**. The program never proposes a speed, and without one the wind stays "not checked".

Each standard has its own kind of speed, and one typed for a standard is never used for another nor converted:

| Standard | Kinds of speed it takes |
|---|---|
| API 650, 13th edition (5.2.1 k) | {{ui:gust of 3 seconds}}; {{ui:basic speed of ASCE 7-05}} with its importance factor; {{ui:basic speed of ASCE 7-10}} |
| API 650, 10th edition (3.9.7, 3.11) | {{ui:fastest mile}} |
| AWWA D100-21 (3.1.6) | {{ui:basic speed of ASCE 7-16}}, with exposure and topographic factor |

Choose also the {{ui:Roof}} it will have: an open tank, a roof on rafters and one that carries itself are checked in different ways. Give the weight of the roof if you know it; what you leave blank counts as nothing. Then the form says:

- **The top of an open tank.** The section modulus it asks for, what your angle or ring has together with the strip of shell the standard allows, and the lightest angle listed that has enough, with which leg goes upright. A ring counts as the one at the top when it is in the top course and no more than 1225 mm (48 in.) under the edge; 1100 mm (42 in.) in the 10th edition and in AWWA D100. The standards only ask for it near the top: these figures are the most they name for a ring to walk on, and taking them is our reading.
- **Rings lower down.** Whether the shell keeps its shape without them, and if not, how many it needs and at what height, away from the level seams.
- **Overturning**, empty and with its liquid, and **sliding** of the empty tank. When friction does not hold it, how much liquid does. The weight of the top angle and of the rings counts against sliding and for the pull on the anchors; in the overturning of API 650 only the shell and the roof count.
- **Anchors.** Whether the wind asks for them, how many and the uplift of each. The form adds them with their chairs: see [Anchor a tank](topic:tank-anchors).

{{ui:Put them in the tank}} writes in the form the angles and rings that hold. The top angle keeps the position of its legs; only when no angle is enough that way is it turned, and the text says so. When something is needed that the program cannot put in, it says that too. Look at the tank and make it, as always. All rings have one section, so with a ring at the top those lower down get the same angle.

The report gives each step with its clause and page, and who gave the wind. `TK-1.1` says it too, and what does not comply is in the table of what fails.

**Not included:** pressure inside together with the wind, built-up rings, supports for a level leg wider than 16 times its thickness, and pressures by a national code. AWWA D100 gives no friction for sliding by wind: the form gives the coefficient the empty tank would need and leaves it as not checked.

## The earthquake

The earthquake is a load that somebody gives. Open {{ui:Earthquake}} in the form and take its figures from the soil study or the document of the project. **The program never proposes one and never takes it from the country**; without them the earthquake stays "not checked".

Each standard has its own figures, and those typed for one are never used for the other:

| Standard | What it takes |
|---|---|
| API 650, 13th edition (Annex E) | {{ui:mapped accelerations, SS and S1 (API 650)}}, with TL; or {{ui:only the peak acceleration of the ground (API 650)}}; and the seismic use group |
| AWWA D100-21 (Section 13) | {{ui:mapped accelerations, SS and S1 (AWWA D100)}}, with TL; and the risk category |

The 10th edition of API 650 works with the zones of an older code, and this program does not: [change the tank to the 2020 edition](topic:tanks#tanks-of-the-10th-edition) to check it.

Give also the class of the soil, the use of the tank and who gave the data. A roof has to have its weight, and with API 650 its height over the shell, because it moves with the tank: with the weight blank nothing is checked, for leaving it out would not be safe. Say how much of a supported roof rests on the shell. If you leave that blank, it counts on the bad side: as nothing where it holds the tank down, and all of it where it presses the shell. Then the form says:

- **At the bottom.** The push and the moment, to give to whoever designs the foundation.
- **Overturning.** Whether the tank holds itself, whether its edge rises, and if it does not hold, that it needs anchors. When thicker plates under the shell would do instead, it says which, and how far in they reach.
- **The shell.** Each course pressed by the moment and stretched by the liquid, against what the standard allows. {{ui:Put them in the tank}} writes in the form the thicker courses that hold, with their welds.
- **Sliding**, and **anchors**: the fewest allowed, the pull on each and what its chair has to hold.
- **The wave.** How high it rises and the height that is asked or recommended over the liquid.

If the tank will have anchors, choose {{ui:Yes, the tank will have anchors}}. That only calculates their number and their pull. To make them, press the button that the form offers: see [Anchor a tank](topic:tank-anchors). Wind and earthquake are never added; when both ask for anchors, the notes say which one pulls more.

What the program had to read for itself is said in the notes of the report. Two are left to the engineer, and there the form says neither yes nor no:

- **Height for the wave.** For seismic use group III, API 650 can be read in two ways for the height over the liquid. Between both figures it is not decided.
- **Anchors with AWWA D100-21.** When the plate under the shell is so thick that by its equation it would reach further in than 3.5 % of the diameter, the tank may hold itself by the figures, but section 13.5.4.1.2 then asks for anchors. The form gives both widths. If the engineer wants anchors, say in the form that the tank will have them.

When the weight or the height of the roof given for the wind does not agree with the one given for the earthquake, the notes say so: correct the wrong one.

**Not included:** a spectrum of the site or of a national code, and factors of a rule other than those of the standard; soil F; soil that moves together with the tank; the foundation; piping; the framing and columns of the roof; and pressure inside together with the earthquake.

## The calculation report

{{ui:Calculation report}}, {{ui:Report (PDF)}} and {{ui:Report (CSV)}} are in the form, over the table of the courses, and in the drawings window while a sheet of a tank is shown. The first opens the report on the screen; the others save it. It is written in the language of the program.

- It names the standard with its edition and errata, and gives every step of every course with its formula, figures, result, clause and page.
- **Loads, and who gave them.** Fill in {{ui:Data given by}} and {{ui:Document of the data}}. What nobody gave, such as wind or earthquake, is in the table as not given and not checked. When nobody gave a liquid level, the table says that the program took the top of the shell.
- **What fails** has its own table: what is too thin, small or narrow, and the rules of the standard that the form found broken, such as upright seams too close together. When nothing fails, it says that this is no approval.
- Plates the program proposed are marked. So are pieces changed by hand: the calculation is for what the form says.
- From the form, the report has the figures of the form at that moment, and says when they are not in the model yet.
- It ends with everything that was not checked, what the responsible engineer has to confirm, and a line for the reviewer.

Without a standard there is no report, and the program says so.

## Tanks of the 10th edition

New tanks use the 13th edition of API 650, of 2020. A tank calculated before with the 10th (1998, with addenda to 2003) **stays with it**: same thicknesses, same clauses. The program never changes it by itself.

To change one, open its form and press {{ui:Change to the 2020 edition}} under the standard. The form then lists what is different: the measures left blank, worked out again, the ones you typed that are no longer enough or are short by another amount, how many plates the bottom has and whether its joints move, and the warnings that come and go. Nothing changes in the model until you press {{ui:Make it again}}, and one undo brings the old tank back.

What usually changes: the lowest course of a small tank; the bottom and the annular plates go 50 mm past the outside **face** of the shell, not 25 mm past its weld; larger angles at the top; and annular plates that are wider when their steel is stronger.

## Bottom, annular plates, top angle and rings

Each is made only when you ask for it.

- **Bottom.** One round plate, when it comes out of the sheet, or rows of plates, lapped or butt-welded: see [Choose the bottom](topic:tanks#choose-the-bottom). The form lays the rows out so that the places where three plates meet are 300 mm or more from each other and from the shell, and says it when that cannot be done.
- **Annular plates** go under the shell, as few as the sheet allows, with their joints as far as possible from the upright seams. The bottom lies on them and is welded round its edge. When a seam of the bottom ends at one of their joints, the form gives a direction of the rows that avoids it.
- **Shell-to-bottom weld.** A fillet on each side. Blank, it takes the least size of the standard: API 650 (5.1.5.7) or AWWA D100 (8.7). Annular plates over 13 mm (1/2 in.) may need a groove with the fillet: the form says its size, and the model does not make it.
- **Top angle.** Outside or inside the shell, welded over the edge of the shell and along its toe.
- **Stiffening rings.** All of one angle, outside the shell, at the heights you give. A ring over a level seam, or one that runs into another piece, is refused.

With a standard, thicknesses and widths left blank come from the calculation, and a line lists what was taken. What you type is kept; when it is less than the standard asks, the form says so. Without a standard you have to type them.

The strength of these welds is **not checked**. That of the top angle and of the rings against wind is, when [a wind is given](topic:tanks#the-wind). The laps of the bottom have a fillet as large as the plate is thick, as the tank standards ask, and the sheet says so; the Problems panel does not hold the smaller maximum of AISC 360 against them.

**Not made yet:** a lapped bottom without annular plates, U grooves, a bottom with a slope or a sump, a top angle butt-welded on the edge of the shell, and rings of other sections.

## Choose the bottom

{{ui:Bottom}} gives the usual joints of API 650 and AWWA D100, and says under the fields what each one is.

| Choice | What it is | Clauses (API 650, 13th edition) |
|---|---|---|
| {{ui:Lapped plates, fillet on top}} | Each plate lies on the next one. One continuous fillet, as large as the plate is thick, follows every edge, from the top only. The least lap is 5 times the plate, and no more than 25 mm has to be given. It needs annular plates here | API 650 5.1.3.5, 5.1.5.4; AWWA D100 8.6.1, 8.13 |
| {{ui:Butt joints (CJP) on a backing strip}} | Plates at one level, welded from the top with complete penetration on a strip tacked under the joint. Single V, or square edges with an opening of 6 mm or more | API 650 5.1.5.5; AWWA D100 8.6.2 |
| {{ui:Butt joints (CJP) without a strip}} | The same without a strip: single V, double V or square edges. Usually welded from both sides | API 650 5.1.5.5, Figure 5.1 |
| {{ui:One round plate}} | No joints, for small tanks | |

- The joints between annular plates are always butt-welded, on a strip or without one (API 650, 5.1.5.6).
- Where two lapped plates come out on the annular plates, the 13th edition counts three plates in one place: the form keeps these laps 300 mm (12 in.) from each other and from the shell, and says it when it cannot. For that the bottom may be divided another way than with the 10th edition, sometimes with more plates. The exposed ends of the laps are seal-welded: the sheet says so, but the model has no weld for it.
- Leave the root opening blank and the form takes the usual one: 6 mm on a strip or with square edges, 2 mm without a strip. It says so. Your welding procedure decides.
- The form warns, by AWS D1.1 (2020, Figure 5.1), of a V on a strip that may be too tight for the weld to reach the strip, of a wide opening without a strip, and of square edges opened less than the plate is thick; also when little of the strip is left under each plate.
- The bevels are on each plate, on its drawing and in its data. The strips are pieces with their own mark, weight and tack welds.
- **Lapped plates lie flat in the model**, one, two or three thicknesses over what is under them, so that none runs into another. On site they are pressed down before they are welded. Their cut size, laps and weight are right.
- Not made: a lapped bottom **without** annular plates. The ends of its laps under the shell have to be hammered to one level (API 650, Figure 5.3b), and the program cannot give that shape. The form refuses it. It also refuses any lap in the bottom of a tank by Annex J (J.3.1.1), so there choose butt joints without annular plates.

## Manholes, nozzles and couplings

Open {{ui:Openings: manholes, nozzles, couplings}} in the form and press one of the buttons, such as **+ Manhole 600 mm** or **+ Nozzle NPS 4**. It goes in where there is room for it: at the least height of its size, and at the free angle nearest to 0°. In a form that is not filled in yet the place is looked for with what is known so far, and the line below says so: look at it again at the end. Then give each one its name, size, height, angle and projection. {{ui:Sizes by family}} lists every size of the tables with its hole, pad, flange and least height, for the first course and its corrosion allowance, and its **+** puts one in. Each opening has its own row: press it to open or close its fields.

- **Heights** go from the underside of the shell to the center. **Angles** go counterclockwise from 0° of the tank. The **projection** goes from the outside of the shell to the face of the flange; blank, it takes the usual one.
- With **API 650, 13th edition**, everything else comes from its metric tables: neck, hole in the shell, reinforcing pad, flange, bolts, cover and fillets. The cover of a manhole is calculated for the liquid (5.7.5.6). You can type any of them under {{ui:Own sizes (blank: from the table)}}; when one is less than the standard asks, the form says so.
- **What you type is judged by itself, not by the name of the size.** A neck wider than its size gets the pad, wall and least height of the next size of the table, and the cover is worked out with the bolt circle you typed. A figure that is not the one of the table and has no limit there, such as another bolt circle or flange diameter, reads {{ui:Not checked}} with its name, never as complying.
- With **AWWA D100, the 10th edition or no standard**, no table was read. The form asks for each size, takes none from API 650, and the openings read not checked.

For each one the program makes the hole in the shell plate, the round pad rolled to the shell with its small telltale hole, the neck, the flange with its bore and holes, and the welds. A manhole also has its cover and bolts. All have a mark, weight, drawing and cutting file, and the plate of the shell is cut flat **with its hole**. The bolts of a nozzle come with its pipe.

**Where it stands.** The table under the form, also in the calculation report, gives the clear distance from the edge of its weld to the upright seam, the level seams, the weld at the bottom, the nearest chair, ring and opening, beside what the standard asks. When one is too near a seam, the form says by how much and which angle or height is free, and makes it as you typed it. What cannot be made is refused, also with the free place: across a seam, in a chair or a ring, over another opening, or past the edge of the shell.

:::warning
The loads of the pipes, the bolts and the gaskets are **not checked**. The engineer has to review them, and the reinforcement below.
:::

### The area of reinforcement

A hole takes steel away from the shell, and the steel around it has to make up for it. With **API 650, 13th edition**, the program works this out for each opening over NPS 2 (5.7.2), and shows it in the form, in the calculation report with its steps, and on the sheet of the openings:

- **What is asked:** the diameter of the hole times the thickness the shell needs at that height, for the liquid, for the water test and for an earthquake when you give one. The corrosion allowance is taken off first.
- **What there is:** what the shell has to spare beside the hole, the pad, and the neck near the shell. Each counts only within the limits of the clause, and a weaker steel counts for less.
- **The welds** that carry the pad and the neck have to bring that load. With an earthquake their strength is not checked, and the list of what is not checked says so.
- **The largest hole without a pad** is told for each one.

When it is not enough, the form says how much is missing and what thickness or diameter of pad would do. That pad was tried first where the opening stands: when it does not fit there beside the seams, the bottom, the chairs or the other openings, the form says what is in the way and at which angle it fits. **It never changes what you typed**: write it under {{ui:Own sizes (blank: from the table)}} yourself. When it can only be said in part, because the steel of the shell or of the neck or a size is not known, it reads {{ui:Not checked}}.

When the reinforcement of two openings meets, none is counted twice: the one that lacks it is told to move away.

- The report also lists what API 650 asks at least of each opening, with its table or clause, and how the cover and flange of a manhole come out (5.7.5.6).
- With a pad, the hole in the shell is at least 13 mm wider than the neck (figure 5.7b). The symbol of the weld between them gives that real opening as its root: the pad stays behind it.
- The flanges of the nozzles are rings cut from plate with the sizes of API 650 (table 5.8a). The standard takes those of ASME B16.5 unless the buyer says otherwise (5.7.6.1): confirm it before you cut or buy them.
- Two pads too near each other need one pad for both, and this is not made: move one.
- A shell over a certain thickness needs heat treatment of the plate with its opening (5.7.4). The form says when, and its welding is for the engineer.
- **Not made yet:** handles, gaskets, the hinge or davit of a heavy cover, raised faces, threads of couplings, low nozzles that touch the bottom, cleanout doors, openings over a seam, and nozzles over NPS 24. The 5-hole flange of 4 in. of bolted tanks (API 12B, AWWA D103) is not in the table.
- Up to 40 openings in a tank and 12 in one plate.

## The roof

Press {{ui:Put a roof on it}} in the form. It puts in a **cone roof on rafters** with usual values: slope 1:16, plates that fit your sheet, a center cap, rafters with a column in the middle when the tank has a bottom, and the top angle if there is none. Change any of them in the group {{ui:Roof}}; a blank box takes a usual size.

**The plates.** The roof is made of petals, as few as your sheet allows, and a cap in the middle. Every second petal lies on its two neighbors, so one shape does for all. On a large tank each petal is made of two or more pieces, with their joints apart from those of the petal beside it. The edge rests on the top angle, with room for its weld. Each piece has its mark, weight, flat pattern and cutting file; the cap is rolled with a small hole at its tip, which is closed with weld.

**Rafters and column.** The rafters are channels with square ends, two bolts at each end, a clip on the shell and another on the round plate over the column. The program keeps the clips clear of the upright seams and the openings, or says how near they are when you type the angle. The column is a pipe that **stands** on a wear plate between four guides. Only the wear plate is welded to the bottom and only the guides to the wear plate, so that the bottom can go up and down under the column. The roof plates are not welded to the rafters.

**What API 650 asks.** With the 13th edition the form compares slope, thickness, laps, number of rafters, least thicknesses, slenderness of the column and its foot with section 5.10, and says what does not comply. With the loads of the roof given (dead, live, snow and external pressure) it also works out how far apart the rafters may be for these plates (5.10.4.4), and takes more rafters when they are needed. With another standard, or none, no figure is borrowed: it reads not checked.

:::warning
The strength of the rafters, their clips and bolts, the column, and what they put on the shell and the bottom is **not checked** yet. A usual size is where one starts, not a proof. The engineer has to calculate them. The loads you give are kept for that.
:::

**Its weight.** The form gives the weight of the plates and of what carries them. The checks for wind, earthquake and anchors use only the weight **you type** there: when it is not the one that is made, the form and the report say both, and nothing is changed by itself.

- The sheet `TK-1.5` shows the roof from above, half with its plates and half with its rafters, the edge, the middle and the foot of the column, the pieces and the notes for assembly.
- **Refused**, with the reason: a rafter over 12.2 m (it needs rings of columns), a clip that meets an opening, rafters that are not channels, a column that is not a round pipe, and a roof that carries itself.
- **Not made yet:** openings, vents, ladders and railings of the roof; roofs that carry themselves; a roof joint that gives way first (frangible); and rings of columns.

## The sheets of the tank

They come with the other drawings. For tank 1:

- **`TK-1.1`, general.** The elevation seen from 270°, and the plan with its degrees, the north arrow and the upright seams of the first course. Beside them, the data and who gave it, the table of the courses, the weights and the capacity; below, the notes, what fails, what the buyer has to approve (such as an inch plate in place of a metric one) and what was not checked.
- **`TK-1.2`, shell unrolled.** The shell laid flat, **seen from outside**: every plate with its mark, the seams, the heights and thicknesses, the top angle, the rings, the openings and a scale of degrees. Angles go counterclockwise from above, so they grow to the right. The distance of each seam from 0° is measured along the outside face of its own course, to the middle of the seam: mark it there with a tape. The joints are cut through, with the symbols of their welds. The figures under the shell are the seams of the first course, and those over it the seams of the top one; the rest are in the table. A mark that has no room on its plate is at the right, beside its course. On a small sheet the joints and the notes with no room go on a second one, `TK-1.2-2`, and the first says so. With openings, their table gives the plate, angle, distance from 0°, height and hole of each, with the marks of its pieces; when it does not fit it goes on a sheet of its own.
- **`TK-1.3`, bottom**, only when the tank has one.
- **`TK-1.5`, roof**, only when it is made: see [The roof](topic:tanks#the-roof).
- **`TK-1.7`, openings**, only when it has any, with one more sheet when they do not fit (`TK-1.7-2`). Each one is cut through its center and seen from outside, with its neck, pad, telltale hole, flange, cover, bolt holes, welds and dimensions, and a larger detail of the neck at the shell. Equal ones are drawn once with how many there are, and the table names every one. The largest, such as a 900 mm manhole, are drawn larger on a sheet after the others. The table gives sizes, bolts, the area asked and the area there is.
- **`TK-1.6`, anchor plan**, only when it has anchors: see [The anchor plan](topic:tank-anchors#the-anchor-plan).

A tank made with an older version gets the first two sheets when you open {{ui:Drawings}}. The other sheets keep their number and their revision.

**The sheet of the bottom** shows the bottom from above with its rows level, every plate with its mark and what lies under another one dashed; the diameters of the shell, of the bottom and of the annular plates, and the angle of their joints; each joint cut through with its root opening and the symbol of its weld; and notes on the order of the plates.

## Weight and capacity

The form gives the weight of each course and the capacity inside the shell to its top, taken with each course's own thickness. Say that the liquid reaches an overflow or a level given by the engineer and you get the capacity to that level and the free height above it.

## Good to know

- Up to 20 courses, 24 plates round each and 30 m across. A model holds at most 500 rolled plates.
- Change it later like any other form: select a plate and press {{ui:Open its form}}. See [Change it later](topic:forms#change-it-later). Mirrored, the steel leaves the form.
- A project with a tank cannot be opened by an older version of the program. One with a roof or openings, or with a wind or an earthquake given, needs this version.
