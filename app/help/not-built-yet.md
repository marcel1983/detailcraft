---
title: What is not built yet
summary: What this early DetailCraft build cannot do, and what to do instead today.
section: trouble
order: 20
keywords: limits, limitations, missing, roadmap, not supported, coming, planned, workaround, todo
---

DetailCraft is an early build. This page lists what it does not do yet, so you can plan around it. Nothing here is a promise of a date.

## Modeling

| Not yet | Instead, today |
|---|---|
| Trimming, splitting or joining members rolled only by their rise, and formed plates; making a plate with its own outline longer; a trim that carries a connection to another member | Tick {{ui:Ends, holes and connections follow the curve}} in {{ui:Curve…}} first; change the form or the outline in {{ui:Properties}}. Tapered beams, bent plates and plates with their own outline are trimmed, split and joined, and a connection on the end is kept where it still fits ([Trim, split and join members](topic:select-and-change#trim-split-and-join-members)) |
| Picking a rotation's line or a mirror's three points with the pointer; copies along a path that lean with it; footings and stairs mirrored in a sloped plane | Type the points, or use a [work plane](topic:work-planes) with a name; copies along a member stay upright and may turn in plan ([Array a selection](topic:select-and-change#array-a-selection)) |
| Work planes that follow a member when it moves; an elevation unrolled along a ring; curved grid lines | Take the plane from the face again; an elevation of a [named plane](topic:work-planes) for each bay of a ring |
| Concrete elements and plant steel typed on the lines of a [further grid](topic:grids-and-levels#add-a-turned-skewed-or-radial-grid) | Place plant steel by the first grid, then move or turn it. A concrete element cannot be moved: give the first grid the lines it needs |
| Holes as real openings in the parts that are far away, and on formed plates, in the 3D view | The parts near the eye have real openings once the view stands still; farther away a hole is a dark plug. They are real in every export ([See the holes](topic:holes-and-copes#add-a-hole)) |
| Notches and other cuts on rolled members and double angles; a cut with a curved surface other than the hole under a tube; notches on a flat bar drawn as a beam or a brace | [Notches, openings and flat cuts](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut) on every straight section; draw a flat bar as a plate and change [its outline](topic:shaped-plates) |
| A round tube cut to follow the rounded corner of a rectangular tube, or to sit on a rolled tube | A round tube is cut to sit on another round tube or on the flat of a rectangular one, with its template, the hole under it and the bevel round the cut ([Ends cut plumb or at an angle](topic:end-cuts)) |
| Curved members in the SDNF and CIS/2 files; a helix read from another program's IFC file; shear studs on them, double angles rolled, and a rolled member that changes size along its length | {{ui:Curve…}} rolls a member to an arc, to several runs or to a helix, with ends and connections that follow the curve ([Curve a member](topic:place-members#curve-a-member-rolled)) |
| The number of shear studs a composite beam needs, their strength and the slab over them; studs on a rolled beam, on a beam welded to another as a part of it, and in the clash check | Type the engineer's number under {{ui:Shear studs}} ([Put shear studs on a beam](topic:place-members#put-shear-studs-on-a-beam)). Their sizes and spacing are checked against AISC 360-22; the cover, the slab's edges and the spacing limit of 8 slab thicknesses are not |
| Bending a plate with an outline of its own; bends along one plate in both directions | Bend a rectangular plate across, or turn it first to bend it along its length, up to 5000 mm ([Bend a plate](topic:plates-and-profiles#bend-a-plate)); weld shaped plates to it for the rest |
| Poles with many flat sides, dished heads and spheres; reinforcement round the openings of a shell; formed plates read back from an IFC file | Cylinders, cones, rectangle to round pieces, helical and twisted plates, with their patterns ([Roll cones, tubes and twisted plates](topic:rolled-and-twisted-plates)) |
| The {{ui:Erection}} tab and the NC, IFC and KISS files in feet and inches; grids, levels and custom profiles typed in feet and inches | Drawings, the material list, the weight report by phase, the weld list, the cut list and the plate list can be in feet and inches, with weights in pounds ([General-arrangement and assembly drawings](topic:drawings)); most other lengths can be typed in feet and inches, and are turned into millimeters ([Select by window, move, rotate, mirror, change many](topic:select-and-change)) |
| Editing or removing a custom profile that something in the model uses | Give those members another profile first, or add the corrected one under a new name ([Edit or remove a custom profile](topic:plates-and-profiles#edit-or-remove-a-custom-profile)) |

## Stairs

| Not yet | Instead, today |
|---|---|
| The openings, vents, ladders and railings of the roof of a tank, roofs that carry themselves, rings of columns, and the calculation of rafters and column; one pad for two openings, low nozzles, cleanout doors, openings over a seam, and the handles, gaskets and davit of a manhole; U grooves, double V and one-sided bevels in the seams of its shell; lapped bottoms without annular plates, sloped bottoms and rings of sections other than angles; the concrete, embedment and foundation of the anchors of a tank; the groove at the foot of the shell over thick annular plates; horizontal and bolted tanks | The shell by courses, a lapped or butt-welded bottom, annular plates, top angle, stiffening rings and [anchor rods with their chairs](topic:tank-anchors), [manholes, nozzles and couplings](topic:tanks#manholes-nozzles-and-couplings), a [cone roof with its rafters and column](topic:tanks#the-roof), with welds, weights, capacity, the area of reinforcement of its openings, its sheets, the thickness for the liquid, the checks for a wind and an earthquake you give and its report ([Make a tank](topic:tanks)). Draw the rest as plates and members; the engineer calculates it |
| Winders, and landings of a spiral stair joined to the floor | Straight flights ([Stairs](topic:stairs)) and spiral stairs ([from a form](topic:forms)). The [steel stair generator](topic:steel-stair) adds landings, handrails with balusters, and grating or folded-pan treads, and L and U stairs of several storeys |
| Railings of flat bar or open sections, on spiral stairs, on a stair with a single middle stringer, and rails that end on the posts or go round the hangers of a landing | [Railings](topic:railings) of pipe and tube on straight flights, landings, slab edges and beams; draw the others as members |
| On a stair with turns, landings and storeys: clip angles, seats, plates cast in the concrete, footings under its posts, and the joint of a landing with the building’s steel | Its other [joints](topic:steel-stair) are made with starting sizes for your engineer to confirm; place these yourself |
| In the strength check of a stair: thin pans, prying and block shear, the bend of a tube stringer, bought products such as grating and glass | The check says "not checked" with the reason and lists the forces for the engineer ([Check the strength of a stair](topic:stair-strength)) |
| Stringer end cuts against the floors on the plain stair | Its stringers are cut square: cut them in your shop software |

## Connections

DetailCraft builds these connections:

- **Shear:** bolted [end plates](topic:end-plates), flush or extended, from an upright I-shape beam, level or sloped, square or at an angle, to an I-shape column's flange or web, or bolted through a square tube; [shear tabs](topic:shear-tabs) from a beam, square, skewed or sloped, to a column or another beam's web, also one plate through a tube column; [clip angles](topic:clip-angles), bent plates for a beam up to 45° off square in plan, seats, or a tee in their place.
- **Moment:** [flange plates](topic:flange-plates) with a shear tab from a square, level beam to a column; [beam flanges welded to a column](topic:welded-beam-flanges), at its flange or its web, with access holes; six [prequalified connections](topic:prequalified-connections) of AISC 358-22; [moment plates](topic:moment-plates-over-a-girder) that join two beams over a girder.
- **Pieces in line or at a corner:** [splices](topic:splices) between two I-shapes, two tubes or two channels, bolted, welded or with end plates; a [miter](topic:mitres) between two I-shapes, cut only, with bolted end plates or welded through.
- **Bracing:** [one gusset for the braces of a node](topic:bracing-gussets); a [gusset for one brace](topic:brace-gussets).
- **Column foot and roof:** [base plates](topic:base-plates) with any pattern of anchor rods, stiffeners, grout holes and a shear lug in its pocket; [plates cast into concrete](topic:embedded-plates) with headed studs at a beam's end; [purlin cleats](topic:purlin-cleats).
- **Your own:** a joint you model once and [save as a connection of your own](topic:my-connections), with its numbers.

| Not yet | Instead, today |
|---|---|
| Forces of a gusset at a sloped beam, or with force moved to the column when two braces share a corner; the check of the gusset between those two braces, and of the base plate under a gusset | [Bracing gussets](topic:bracing-gussets) gives the forces on the edges for the other cases; the engineer works out these |
| Beam flanges welded to a round tube, plates that pass through a tube, one plate round a tube shared by two beams; prequalified connections of AISC 358 beyond the reduced section, the extended end plates, the bolted flange plate and the welded one, and any of them at a sloped or skewed beam or at a column's web | Flanges welded to a rectangular tube or box, or to a plate round it: see [Welded beam flanges](topic:welded-beam-flanges#at-a-tube-column) and [Prequalified moment connections](topic:prequalified-connections). [Shear tabs](topic:shear-tabs) go to a round tube |
| Haunches at a miter, a splice or a beam's middle; backing bars in a welded miter | A haunch at an [end plate](topic:end-plates), also on a sloped or skewed beam; a [miter](topic:mitres) welded from both sides; add other plates by hand as loose parts |
| End plates with blind bolts (bolted from one side) on a tube, on a round tube, or on a tube with a beam that slopes or meets it at an angle | An [end plate on the web](topic:end-plates#to-a-tube-column) with bolts right through a square or rectangular tube, or [shear tabs](topic:shear-tabs) |
| Bent plates past 45° in plan or on a sloped beam; stiffened seats made of a tee or two angles | [Shear tabs](topic:shear-tabs) for those angles; clip angles take a sloped beam; a seat and top angle, unstiffened or with a stiffener plate under the seat, are a [clip angles](topic:clip-angles) choice |
| Welded splices of two sizes whose step is wider than the weld can slope over, or of two depths far apart; tapered filler plates; tubes or channels of two sizes welded through | A step sloped in the weld with shims, for two I-shapes near in size; end plates for the rest ([Splices](topic:splices)) |
| The largest bolt spacing for bare weathering steel | Smallest spacing and edge distances to AISC 360-22 or EN 1993-1-8 ([Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)) |
| Strength checks of end plates with four bolts in a row or skewed in plan, of a haunch under the pulled flange, and of splices to EN | A calculation aid for the other connections to AISC 360-22, with sizes proposed for end plates that carry moment ([Check a connection to AISC 360-22](topic:connection-checks-aisc)), and for shear tabs, end plates in shear, base plates and gussets to EN 1993-1-8 ([Check a connection to EN 1993-1-8](topic:connection-checks)), for an engineer to review |
| Deformed bars on an embedded plate, and one at a sloped or skewed beam or with two members on it | [Embedded plates](topic:embedded-plates) with headed studs at the end of a level, square beam |
| Checks of adhesive anchors, of a column cast into the concrete that takes the shear, of a base plate bent both ways at once, and of the footing or wall that holds the anchors | [Cast-in rods and studs, and mechanical anchors by the maker's data](topic:anchors-in-concrete), to ACI 318 chapter 17; the engineer does the rest |
| Slots longer than those of the AISC table, slots in both pieces of a joint, and hole sizes of EN 1090, in end plates, splices, gussets and flange plates | Oversize holes, short slots and long slots of AISC 360-22 are a setting there: see [Holes and copes](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) |

## Analysis

| Not yet | Instead, today |
|---|---|
| Design checks of steel members beyond I-shapes and tubes: angles, channels, tees, cold-formed shapes, welded shapes to the Eurocode or with stiffeners, unequal flanges or a depth that changes, slender parts in bending, class 4 parts, torsion; concrete: sway slenderness, torsion, seismic detailing, walls, and the deflection and punching of slabs | The {{ui:Analysis}} tab checks steel I-shapes and tubes to AISC 360 or EN 1993-1-1 ([Check steel members to a design code](topic:design-checks)); the rest it leaves marked "not checked"; an engineer reviews it all |
| In the strength check of portal frames: tapered or welded frames, haunches, purlins, girts, connections, base plates, snow moved over a ridge, wind on roofs with valleys | The form says what it leaves out and never calls it a pass ([Only model, or check the strength](topic:forms)) |
| Rolled members: buckling of a helix and of an arch of several runs, twist of an I-shape rolled to a helix; channels, angles, tees and welded sections rolled; a bend tighter than 10 times the depth | The analysis follows the true curve, and I-shapes and tubes are checked where the rules reach ([Check rolled members](topic:rolled-member-check)) |
| Buckling analysis, vibration | Second order is P-Delta only (elastic); no buckling analysis (modal, response spectrum, time history and pushover are in the Analysis tab) |
| Design checks that an engineer has reviewed | They are an aid until then: check two or three members by hand or in your engineer's own software before you rely on them |
| Floor and snow loads made for you from areas; wind on open or flexible buildings | Put loads on members by hand, in kN/m or kN. Wind on an enclosed, rigid building is made for you ([Wind, seismic site and ASCE 7 combinations](topic:wind-seismic-combinations)) |
| Member offsets, eccentric joints, tension-only braces, plates and footings in the frame | Members are analyzed on their work lines; braces carry tension and compression |

## Rebar

| Not yet | Instead, today |
|---|---|
| Round columns, spirals, sloped or curved beams, slabs other than rectangles, walls that are not straight | Rectangular beams, columns, slabs and walls ([Detail reinforced concrete](topic:reinforced-concrete)) |
| Pedestals turned on their footing, round or of another concrete, stepped or sloped footings, side bars and bar chairs, and the strength of a pedestal | Square-set rectangular [pedestals, a top mat, laps and starters for several columns](topic:footings-and-rebar#pedestals-a-top-mat-laps-and-further-columns), with their reinforcement drawings |
| Concrete on elevations and on the views you cut; bars on the general plans; a share for losses in the volume of concrete, and that volume in [lists in your own format](topic:own-reports) | Concrete beams, columns, walls and slabs [on the general plans](topic:drawings#concrete-on-the-general-plans), and [how much concrete to order](topic:reinforced-concrete#how-much-concrete-to-order), to which you add the losses |
| Bars placed by hand in 3D, or spread along a 3D path | Bars set out by a rule over a width or a zone: fixed number, largest spacing, number at a spacing, smallest clear gap; a beam's main bars by smallest clear gap ([Set out by a rule](topic:reinforced-concrete#set-out-by-a-rule)) |
| Bars of beams, slabs and walls cranked into a lap; dowels drawn where a column face is 75 mm or more out of line; what Eurocode 2 asks for in bent column bars | [Column bars bent into the lap of a narrower column](topic:reinforced-concrete#column-bars-under-a-narrower-column); laps staggered, at equal steps or at positions you type (or dragged along the bar of a beam), with zones kept free of laps ([Where the laps go](topic:reinforced-concrete#where-the-laps-go)) |
| Diamond ties inside a column or a pedestal | [Crossties](topic:concrete-column-reinforcement#crossties), or [further closed ties](topic:concrete-column-reinforcement#further-closed-ties) |
| Hooks of column bars lowered, and corner or side bars moved, to clear those of a beam, beams that cross without a column or lean, and the strength of a joint | [Stirrups that stop at the columns, beam bars beside the column bars, and beams that cross with the bars of one under the other; ties of the column inside the joint](topic:reinforced-concrete#beams-at-the-columns); the engineer reviews the joint |
| Corner bars at openings, punching shear reinforcement, seismic detailing (ACI 318-19 chapter 18) of joints and walls | Trimmers each side of an opening. The columns and beams of moment frames are checked ([Reinforce a rectangular concrete column](topic:concrete-column-reinforcement), [beams](topic:reinforced-concrete#beams-of-moment-frames)); check the rest yourself |
| Reading a structural design program's own files | Export IFC from it: its IfcReinforcingBar come in as bars ([Bars from an IFC file](topic:reinforced-concrete#bars-from-an-ifc-file)) |
| Shape codes of a standard beyond straight, one bend and a U; ACI 315 types for straight and one-hook bars | The three shapes print as BS 8666 00, 11, 21 or ACI Type 2; see [Rebar reference](topic:rebar-reference) |
| Shape codes of your own for the bars; the stretch of a bar at its bends; prices and orders of bars | The [cutting plan](topic:reinforced-concrete#cut-the-bars-from-the-lengths-that-are-sold): how many of each length to buy, with a length you add to every bar |
| Metric bars other than BS 4449 H8–H40 (e.g. CSA 10M–35M) | ASTM soft-metric names #10–#36, or BS bars |

## Drawings and exports

| Not yet | Instead, today |
|---|---|
| Upright sheets under 297 mm wide (A4, ANSI B) | Landscape A4 and ANSI B, upright from A3 and ANSI C up, A0, ANSI E or a size of your own ([General-arrangement and assembly drawings](topic:drawings)) |
| Groove welds in the model other than bevels | Assembly drawings carry fillet, CJP and PJP symbols (single or double bevel). A plate's own drawing has the symbol of each of its welds, its arrow at the edge or on the face where the weld is made and the part it is welded to in the tail; a member's drawing gives the weld as text, and has the symbols when the project turns them on ([Weld symbols on a member's drawing](topic:shop-drawings#weld-symbols-on-a-members-drawing)). Any other symbol can be [put on a sheet by hand](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet) |
| Areas without paint hatched on the views, how a bolt put in by hand is tightened, and the set-backs of columns, braces and trusses | The notes of each piece's sheet name the areas without paint, with side and distance, and each beam has its set-backs ([Choose what else the sheets say](topic:drawings#choose-what-else-the-sheets-say)) |
| Weld symbols and automatic dimensions in the sections, details and views you add; one cut that turns a corner | Add the dimensions you need in the view ([Move or hide a dimension](topic:drawings#move-or-hide-a-dimension)); the main views and the lettered sections of an assembly drawing carry the weld symbols; draw a section for each stretch of the cut |
| Where positions count from, chains or ordinates, and the space between figures on the three stacked views; a title block, table of places or shop splices for one sheet only | Those rows follow the figure height and the units; the rest holds for the whole set ([Rules by kind of part and sheet](topic:drawings#rules-by-kind-of-part-and-sheet)) |
| Moving a part by hand to another space or another sheet of small parts; two sizes of space on one sheet | {{ui:Small parts together…}} fills the sheets by mark, thickness, profile or size ([Put small parts together on a sheet](topic:shop-drawings#put-small-parts-together-on-a-sheet)) |
| Free drawing on a sheet beyond [dimensions](topic:drawings#move-or-hide-a-dimension), [sections, details and views](topic:drawings#cut-a-section-enlarge-a-detail-or-add-a-view), [moved marks, weld symbols and views](topic:drawings#move-or-hide-marks-weld-symbols-and-views) and [notes, weld symbols and shapes](topic:drawings#put-notes-weld-symbols-and-shapes-on-a-sheet): shapes with more points, melt-through and combined welds on one side of a symbol, picking and moving several things at once | Change the model and make the drawing again; mark up the PDF in a PDF app such as MarkupCraft |
| In a DWG or DXF: 3D steel, annotative objects, the views at two scales inside the model without drawing them again; the issued copies as layouts | The model at true size with the sheets as layouts, and plans and elevations as a background ([DWG or DXF for an office](topic:drawings#download-for-an-office)) |
| Compressed IFC files and IFC written as XML, solids in DWG or DXF and other programs' own files as a reference model; a reference model on a sheet, or its pieces made into steel | Ask for a plain IFC, STEP, OBJ or STL file ([Show another trade's 3D model](topic:reference-models)); {{ui:Import IFC}} makes steel of an IFC file |
| Steel, walls or pipes recognized in a laser scan by themselves; scans in PTX or in a scanner maker's own format, the photographs of a scan, more than 10 million points at once; a scan in a DXF or DWG file | Click on each face or pipe to take a plane or a center line from it; save the scan as E57 or LAS; read only a box of it, with all its points ([Laser scans](topic:point-clouds)) |
| A background drawing on a sheet or in an exported file; DWG files older than 2000 as a background; a beam drawn as two lines found as one member | Backgrounds are for the screen; save old DWG files as DXF; choose the beam's center line ([Lay a drawing under the model](topic:backgrounds)) |
| NC files of a rolled tube with cuts, of a cold-formed C or Z with notches, of a cut that stops inside a wall's thickness or leaves one wall in two parts, and of an opening through a wall at an angle | These parts get no NC file, and {{ui:Check NC files…}} says why; see [NC export](topic:nc-export#what-is-not-written) |
| Places of welded pieces marked on round tubes and cold-formed sections in NC files | The part mark (SI) and the plates welded to an I-shape (KO) are written, and every welded piece on every flat face when you [choose it](topic:nc-export#check-each-file-and-choose-what-a-machine-takes) |
| Bolt holes, bolts, shear studs, welds and footings in the USD export | They are in the IFC, NC and BOM outputs; see [Export the steel model as USD](topic:usd) |
| Bringing connections, footings, rectangular holes, bent plates and holes in only one side wall of a round tube in from an IFC file | {{ui:Import IFC}} brings in beams, columns, members, plates, grids, levels, round and slotted holes, copes, bolts and reinforcing bars, and its report lists what it left out |
| Bolt lengths from the table of the standard for 8.8, 10.9 and other metric bolts to ISO and EN | They have the grip and the allowance you give; type a length where you know it ([Bolt lengths](topic:bolt-lengths)) |
| Weights of metric bolts, anchor rods and grades other than A325 and A490; nuts and washers on bolts placed on their own | The bolt list counts them and says how many have no weight ([Marks and the bill of materials](topic:marks-and-bom)) |
| Shear studs from another program's IFC file as studs of their beam | They come in as loose bolts, each in its place. Studs in an IFC file that DetailCraft wrote come back on their beam |
| Bolts, welds, copes, grids, loads and curved members read from SDNF and CIS/2; solids from STEP made into steel; a live connection to an issue (BCF) server | Members, plates and holes are read, the rest is counted ([Send steel to other programs, and read theirs](topic:exchange-steel)); issues go by file ([Exchange issues with other trades](topic:coordination-issues)) |
| Machine code for cutting tables (G-code, ESSI), cutting speeds, cuts shared by two plates, bridges, beveled cutting; plates turned over on the sheet | {{ui:Plate nesting}} lays the plates on your sheets by their true shape and writes a DXF of each sheet for the program of your table ([Lay plates out on sheets for cutting](topic:plate-nesting)) |
| Plans, elevations, site details, IFC, KISS, plate DXF and plate layouts frozen with what is sent to production; notes of a sheet passed to the new mark of the pieces that stay; concrete in the same sending | Part and assembly drawings, marks, quantities, lists and NC files are frozen ([Send to production](topic:send-to-production)); for concrete, the record of the bar lists sent |
| Work hours, cost, buying, and stock beyond the plate stock of one computer; a live link to a production system; reading labels with the camera; bar codes; axle loads, lashing and road permits of a truck | {{ui:Production}} keeps the stages, lots and loads, reads the shop's table and prints labels with a QR code ([Follow production](topic:production), [Load trucks](topic:truck-loads)) |
| Pictures, bar codes and charts in a list of your own format; several lists in one report; a formula over words or with conditions; a report sent by mail by itself | One list for each format, with columns, filters, groups and numbers worked out ([Lists in your own format](topic:own-reports)); labels with a code in the {{ui:Production}} tab |

## Panels

| Not yet | Instead, today |
|---|---|
| Moving the reports at the bottom ({{ui:Problems}}, {{ui:Bill of materials}}, {{ui:Bending schedule}}) | Only the {{ui:Model}} and {{ui:Properties}} panels move. See [Arrange the panels](common:arrange-panels) |

## Working together and saving

| Not yet | Instead, today |
|---|---|
| Cloud saving and sync between computers | Save `.detailcraft` files and share them like any file, or keep the models on one computer of your own network, where everybody works in them ([The shop's server](topic:shop-server)). Cloud saving is not available yet |
| On the shop's server: a second step at sign-in, such as a code on the phone; accounts that end on a date; making the https certificate | From outside, let people in only through a VPN with a key for each device; take the person off under {{ui:People}}; bring a certificate of your own ([Work from another town](topic:shop-server#work-from-another-town)) |
| Other people's cursors and "is editing" labels in a TeamWork session; the list of phases merged phase by phase | Edits still merge (the list of phases goes whole, the later change wins); see [Detail one structure together, live](topic:work-live) |
| Comparing two versions of a drawing line by line, or concrete bar by bar; mixing what two people changed in one piece; who made each change, except on the shop's server | The {{ui:Compare}} tab tells what changed in the steel and which drawings that touches; in a merge each piece is taken whole from one copy ([Keep versions, compare and merge](topic:versions-and-compare)) |

## Platforms

- DetailCraft is made for a desktop, laptop or tablet screen. It works on a phone too: the model keeps the screen and the panels and reports open as sheets from a bar at the bottom, but there is little room for the panels.
- Offline use needs DetailCraft saved for offline use first, with {{ui:Save for offline}} in the app bar; once it reads {{ui:Offline ready}}, everything in this build works with no connection. See [Working offline](common:offline).

If one of these gaps blocks your work, tell us through the [support page](https://getcadcraft.com/support); it helps us decide what to build next.
