---
title: Steel stair generator
summary: A steel stair from the floor-to-floor height, the run and the width: the rise and going by a rule set you choose, landings, rails and balusters, shop drawings and a cut list with weights.
section: tasks
order: 37
keywords: steel stair, stair generator, stringer, tread, chequer plate, grating, folded pan, landing, handrail, balusters, rise, going, osha, ibc, approved document k, cut list, weights, shop drawing, l stair, u stair, half turn, quarter turn, landing on posts, hangers, headroom, opening, concrete filled pan
---

The stair generator makes a whole steel stair from a few numbers: the stringers, the treads, landings when the flight is too high, handrails with posts and balusters, the fixing holes in the stringers, a cut list with weights, and the shop drawings. It starts from the {{ui:Stair}} tool, like the plain stair (see Stairs), with one switch added.

## Place a steel stair

1. Choose {{ui:Stair}} in the {{ui:Assistants}} group ({{ui:Place}} in the classic order), or press {{key:S}}.
2. On the right, tick {{ui:Use the steel stair generator}}.
3. Choose the **rule set** for where the stair is built, the **rise** (floor to floor; 0 = up to the next level), the **run available** (0 = let the rule decide), the **clear width** and the **tread type**: chequer plate, grating or folded plate pan.
4. Set the stringer section, the landings (by the rule, or a number), the handrails (both sides, one, none), the rail height and the baluster gap.
5. Click a grid intersection: that is the foot of the first riser.

Select the stair (click a stringer, tread or rail) to change any setting; the properties show the risers, going, pitch, flights and landings, the steel in it, the cut list and the rule set's sources.

## The rule sets

The rule set limits the shape of the stair: the rise and going, 2 × riser + going, the pitch, the landing, the rail height and the largest opening. DetailCraft offers the ones below; the region is a setting, not a guess. Open **Where this rule set's numbers come from** in the properties: each number names its source and says how well it was checked.

- **International Building Code 2021**: riser 4 to 7 in., tread at least 11 in., rails 34 to 38 in. The 12 ft limit between landings is shown as *not read* and the rail numbers as read in handouts quoting the code: confirm them before relying on them.
- **OSHA 29 CFR 1910.25 and 1910.29** (industrial standard stairs): 30° to 50°, riser at most 9.5 in., tread at least 9.5 in., at least 22 in. wide, landings as wide as the stair and 30 in. deep, a top rail used as the handrail 36 to 38 in. These were read in the regulation itself.
- **Approved Document K 2013, England** (general access and utility stairs): the rise and going ranges and 2 × riser + going 550 to 700 mm, read in the government-commissioned report that tabulates them. The document gives DetailCraft no rail height, so the height you set is used and the Problems list says so.

A rule set that is not here is not guessed: the stair then follows the plain 600 to 650 mm comfort rule and says it has no rule.

## What it works out

- **Risers and going.** The fewest risers whose 2 × riser + going sits in the middle of the rule's range, without the going falling under the rule's minimum. With a run given, the going is the run over the treads and anything outside the rule is said.
- **Flights and landings.** A flight higher than the rule allows is split with a landing as wide as the stair and not less than the rule's minimum; you can also ask for landings. A landing is a frame of two side beams and two cross angles under a cover, on two posts with base plates.
- **Treads.** Chequer plate is a welded plate (6 mm by default, the pattern is not added to the weight). A folded plate pan is one bent sheet with a return at the nosing. A bolted tread has an end plate welded under each end, bolted through the stringer web: two holes 2 mm larger than the bolt, at 0.3 and 0.7 of the depth but no farther apart than AISC 360-22 J3.6 allows, 24 times the end plate's thickness (96 mm for 4 mm). A stair saved by an earlier version keeps its holes; tick {{ui:Keep a tread’s bolts at most 24 × the end plate’s thickness apart (AISC 360-22 J3.6)}} in its properties to correct them. The bolts are in the bolt list. Channel stringers turn their flanges out when the treads are bolted, and in when they are welded. Grating is bought with its end plates: the lists call it grating, and it has no NC file, cutting file or shop drawing. It is drawn as the plate of equal weight (bearing bar depth × thickness ÷ pitch); the cross bars and banding are not counted and the cut list says so.
- **Rails.** A pipe top rail on posts along each flight and each landing, a baluster gap that no sphere larger than the rule's opening passes (100 mm at most by default). A flight's posts and balusters are cut to the slope, and a corner of a landing has one post.

## Drawings, cut list, export

- The flight is one assembly; the rails are another (both sides are the same assembly, made twice). Each has its assembly drawing, and the stringer's drawing shows its holes.
- The **stair sheet** (ST-…) shows each flight's stringer straight as it is cut, with the hole stations written from the lower end, and the tread detail: section, nosing, return, the sheet's flat length and the end plate with its holes.
- {{ui:Cut list and weights}} in the properties lists every section and length with quantities and kilograms; {{ui:Download the cut list (CSV)}} saves it.
- Everything goes to the bill of materials and IFC as ordinary parts (IfcMember, IfcColumn, IfcPlate). NC files are written for them too, a channel stringer with sloping ends included; the grating has none, as it is bought to size.

## Stairs with turns, landings and storeys

For an L or U stair, a stair of several storeys, landings on posts, hangers or brackets, or treads filled with concrete, choose {{ui:Stair}} and then {{ui:Stair with turns, landings and storeys…}}. A window shows the stair in plan and elevation, with its dimensions, while you fill it in. Nothing is made until you press {{ui:Make the stair}} or {{ui:Place it with a click}}.

1. **Place and levels.** Choose the grid point of the first step and the levels it goes from and to; the levels between them become its storeys. You can also type the coordinates and heights.
2. **Layout.** Straight, L or U, turning left or right, with the clear width, the gap between flights, the going and the landing depth (0 = by the rule set). The next storey goes over the one below, or on from it.
3. **Storeys.** Leave the risers empty and they are shared out by the rule set, or type them by flight, such as 10+9. In a stair of several storeys each one can have its own height, layout and hand.
4. **Finishes.** Type what is laid on the floors, treads and landings. The risers come out alike on the finished surfaces, so the first and last steel risers may differ.
5. **Stringers.** A channel with its toes out or in, a flat bar, a tube or a wide flange; one on each side, or a tube or wide flange in the middle. At a landing they stop at its beam, or bend and run on level (straight on and in a U) with a mitered or a plumb full penetration weld.
6. **Treads.** Flat or bent checkered plate, a pan with concrete, or grating; welded, on carrier angles, or with bolted end plates; open or closed risers. A new stair starts with bent plate: a flat plate as wide as a stair bends too much, unless it is thick.
7. **Landings.** The deck, the beams and stiffeners under it, and what holds them: posts with base plates and bracing, hanger rods, brackets on a wall, or steel of the building that you tick in a list of what is near. Each landing can be held in its own way.
8. **Joints and what is sent.** What fixes the stair and how it is divided for the truck; see below.
9. **Opening in the floor.** Give its size and slab thickness, or press {{ui:Smallest opening it goes through}}. The window says on which side the stair does not fit, and by how much. One opening serves every storey, so with storeys of different height it can be longer than one of them needs; the window also says when the opening cuts away the floor under the foot of the next flight.
10. **Railing.** Press {{ui:Add a railing}} for guards and handrails on each side, on the landings and round the opening. See [Railings](topic:railings).

The window also says how much steel and concrete there is and the least **headroom**, measured from the nosings and landings straight up to the steel of the model, the stair's own flights included, and to the slab's edge round the opening. What is not steel (walls, ducts, ceilings, reference models) is not checked.

To change it, select the stair and press {{ui:Change this stair…}}. Parts that stay keep their names, with the welds, marks, dimensions and notes you added to them. If a part goes that has something of yours on it, the window counts what is lost and asks first. A stair made before opens in the same form with {{ui:Open in the form with turns and storeys…}}: it changes only when you press the button, and its railing comes along.

### Joints and what is sent

A new stair comes with its joints; a stair made before joints existed keeps none until you press {{ui:Make the joints}}. {{ui:Leave the joints out}} takes them away.

- **Foot on the slab.** An angle or a base plate with anchors.
- **Stringer to landing beam.** A plate bolted to the web, a bolted end plate, or welded at site. Landing beams meet with bolts too.
- **Top of the stair.** Bolted to a floor beam that you pick from a list of what is near, or anchored to the concrete edge.
- **Posts, bracing, hangers and brackets.** Base plates and cap plates, gussets, rods with nuts and plates, welded to steel above or anchored to the slab above, and wall plates with anchors.
- **End free to slide.** For the storey drift, the foot or the top gets slots or large holes for the slide you type to each side. A top can slide only when it is bolted to a floor beam.
- **What is sent.** Give the longest, the widest and the heaviest piece. A flight over the limit is cut and bolted together, or you are told when it cannot be cut.

All of it is ordinary steel, with its holes, bolts, anchors and welds, so it goes to the lists, NC files, IFC, STEP and the clash check. The sizes are starting values for your engineer to confirm: their strength is checked when you ask for it (see [Check the strength of a stair](topic:stair-strength)). A joint that does not fit is not made, and Problems says why. Nothing is left loose without a warning.

### Its drawings

Each stair has a name of its own (ST-1, ST-2…; a railing by itself is RL-1…) that stays when you change it. In {{ui:Drawings}} it has its own sheets, numbered with that name, besides the assembly and part sheets: a plan of each storey with its setting out from the grids, sections with risers, levels and headroom, the anchors in the floor with a sheet for each level, a detail of each kind of joint, the order to put it up with marks, weights and bolts, the treads, and a cut list with weights. When a landing or a flight has more notes or parts than its assembly sheet has room for, they go on sheets of their own (A-ST3 N, A-ST3 L), with the place of each piece.

What it does not do yet:

- Its strength is checked only when you ask for it, and some things always read not checked: see [Check the strength of a stair](topic:stair-strength).
- It makes no clip angles, seats, bent plates or plates cast in the concrete with studs, and no footings under the posts. The joint of a landing with steel of the building is yours to place: Problems says so.
- Landings, tubes, middle stringers and flights with closed risers are not cut into shorter pieces. A tube is not bolted to a tube.
- It makes no winders and no curved flights. For those, see [spiral stairs from a form](topic:forms).
- A level stringer run does not go round a quarter turn, and grating or pan treads do not go on a single middle stringer.
- A model with such a stair cannot be saved for 0.10, and an older version says that it cannot read the file.

## Good to know

- This is a starting point, not a design. The rule set only limits the shape. Strength and deflection are checked only in a stair with turns, landings and storeys, and only when you ask: see [Check the strength of a stair](topic:stair-strength).
- {{ui:Stringer ends cut to the floors}}, ticked to start, cuts a stringer's foot level on the lower floor and its top plumb at the edge of the upper one; not ticked, the ends are square. A stringer with cut ends gets no NC file: send its shop drawing. How a stringer is fixed to the floors is not detailed, except in stairs with turns, landings and storeys.
- Landing posts stand to the floor below. {{ui:Base plates under the landing posts}}, ticked to start, puts a plate with four anchor holes under each; the anchors, the plate's thickness and the floor are not checked.
- Placing the stair as one element in BimCraft is not wired yet.
