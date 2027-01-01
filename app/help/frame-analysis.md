---
title: Analyze the frame
summary: Forces, reactions and deflections of the beams, columns and braces as drawn, under load cases and combinations you set. An analysis aid, not a code check; the design checks are a separate step.
section: tasks
order: 40
keywords: total force, share a load, tank, equipment weight, several beams, analysis, structural analysis, frame analysis, stiffness method, loads, load case, combination, dead load, live load, self weight, own weight, reactions, bending moment, shear, axial force, deflection, deflected shape, supports, pinned, fixed, release, report, pdf, csv, craftscript, frame3d
---

The {{ui:Analysis}} tab at the bottom finds the forces in every beam, column and brace of the model, the reactions at the column bases and how far the members bend, for the loads you give it.

:::warning
It is an **analysis aid, not a code check**. The analysis applies no design code: it does not size members, check capacities or connections, or pick load factors. An engineer checks the model, its loads and supports, and decides what the numbers mean. For member checks to ASCE 7 / AISC 360 or EN 1990 / EN 1993-1-1 see [Check steel members to a design code](topic:design-checks), a separate step that is an aid too.
:::

## Run it

The tab has five steps, in the order they are used: {{ui:Frame}} (how the ends, bases and supports hold), {{ui:Loads}}, {{ui:Combinations}}, {{ui:Results}} (run it and check it) and {{ui:Report}}. The heading of each one says how it stands, in red when something is missing. Open the ones you need: they stay open, and what you had half typed is not lost when something else changes.

1. Open the {{ui:Analysis}} tab.
2. Select one or more members in the view, pick a {{ui:Case}}, a {{ui:Load}} and a {{ui:Direction}}, type the value and press {{ui:Add load}}. A load spread along a member is in kN/m, a point load in kN. {{ui:Down (gravity)}} is the usual one.
3. Press {{ui:Run analysis}}.

The table lists each member's largest axial force N, shears Vz and Vy, bending moments My and Mz, torsion T and its deflection, largest moment first; click a member's name to select it. Below are the reactions at each support. {{ui:On the model}} draws the deflected shape, or one action as a diagram beside each member with its largest value written at its place. The results go out of date as soon as the model changes: run it again. Loads and supports follow the member they were put on; those left with no place are listed with the results.

Every load, case and setting is one undo step ({{key:Mod+Z}}) and is saved in the model file.

## One total force over several members

This is in the lab build.

A tank, a unit or a stack of goods that stands on several members can be typed as one number. In the Loads block choose the {{ui:Load}} {{ui:Total force over members}}, select the members, type the {{ui:Total force (kN)}}, choose a {{ui:Direction}} (down, or along X, Y or Z of the model) and how it is {{ui:Shared}}:

- {{ui:By length}}: one line load, the total divided by the lengths added together, on every member. A longer member gets more.
- {{ui:Equally}}: every member gets the same force, spread over its own length.

For example, 24 kN on beams of 3, 4 and 5 m: by length they get 6, 8 and 10 kN (2 kN/m each); equally they get 8 kN each (2.667, 2 and 1.6 kN/m). The table under the form shows each member's length, share and line load, and the sum; press {{ui:Add load}}.

The load stays one line in the list, with {{ui:Edit}} and {{ui:Delete}}: change the number and the shares follow. While editing you can remove a member in the table, or select members and press {{ui:Add the selected members}}, then {{ui:Save load}}. The shares are worked from the members as they are each time: if a member's length changes they change, and if a member is deleted the others carry the whole total, which the list and the report say. {{key:Mod+Z}} brings it back. If none of the members is left, the load is not applied.

This is statics by a simple rule, **not by stiffness**: a stiffer member does not take more, and where the thing actually rests is not looked at. Each share is spread evenly over the member's whole length, along the true length of a sloping member. If that does not describe your case, give each member its own load. The report lists the total, the rule, each member's share and a check that the shares add up to the total. An edition of the app from before this feature opens the file without the total load and gives no message: check the loads there before relying on its results. If you save the model there, the total load is no longer in the file.

## Load cases and combinations

The analysis starts with three: **Dead** (the members' own weight, from their drawn sections and 7850 kg/m³), **Live** (empty) and **Dead + live**. Add cases of your own (wind, snow …): {{ui:Add a case}} asks what type it is, because the type decides the combinations. Add combinations too: a combination adds the cases up with the factors you type. The analysis is linear, so each case is solved once and combinations are sums. Type the factors yourself, or choose a design code and let {{ui:Make combinations}} write the code's ([Check steel members to a design code](topic:design-checks)).

## What the frame is made of

- Beams, columns and braces, each on its work line (the line you drew), with the section's real properties worked out from its outline. Plates, stairs, footings and bolts are not part of the frame.
- A member is split where another member's end lands on it, so a beam framing into a column at mid-height joins the column there.
- A rolled member is analyzed **along its true curve**, with its loads and weight on its true length. See [Check rolled members](topic:rolled-member-check).
- **Column bases**: fixed (the start) or pinned (held in place and against twisting, free to turn). A base plate always makes a support. A column that stands on a beam gets no support of its own, unless it has a base plate; the results say so.
- **What is left out is said first**, above the results and in the report: a load or a support of your own whose point or member is gone, a load past the end of its member, and an end that touches nothing (it is analyzed as a cantilever).
- **Beam ends**: an end plate is rigid, a shear tab is pinned. {{ui:Beam ends with no connection}} sets the rest. **Braces** are pinned at both ends.
- Select one member, or several (a whole floor of beams), to give their ends, or the bases of columns, a rule of their own. A field reads **Mixed** when the picked members differ and changes nothing until you choose; a choice is written to every picked member in one undo step (in the lab build).
- A point load's distance from the start of its member can be typed: select the member and change the field beside the load in the list under the Loads block (in the lab build).
- **Supports of your own and members left out**: see [Supports and members left out](topic:frame-analysis#supports-and-members-left-out).
- Steel everywhere: E = 200 GPa, G = 77 GPa.

If the frame can move without bending anything — a mechanism, such as pinned bases with no bracing in one direction — the run stops and says where and which way. It first lists the ends that touch nothing, each with the nearest member and how far away it is, and {{ui:Show them}} selects their members: a purlin that ends beside a rafter holds nothing, and that is the usual cause. A cantilever's free end is listed too, and is not a fault; the free top of a post is listed only when a member is within 1 m. Join the ones that should touch first, for a support put there would hide the gap; or leave out the ones that are only drawn, with the button in {{ui:Frame}}. When every end is as it should be, hold that place with a support, a rigid joint or a brace.

## Supports and members left out

**A support on any place.** Column bases follow the rule above. To hold a member somewhere else, open {{ui:Frame}}, select one member or several, and under {{ui:Supports put by hand}} choose the start, the end or {{ui:At a distance}} (mm from its start) and {{ui:What it holds}}: fixed, pinned, a slide along X, Y or Z, or free, which takes away the base the rules give. Press {{ui:Put support}}. The list shows them all; change or remove each one there.

In the middle of a member, the calculation cuts it at the support and the model does not change. Forces, deflection and checks are still given for the whole member. The support goes with its member when you move, turn, mirror or copy it, and stays at the same place of it when the member is cut, joined or trimmed. A support holds along X, Y and Z: when a member is turned to another angle, what its supports hold is left as it was and the program tells you to look at them. If its member or its place is gone, the results say so, with a way to remove it. Example: a beam of 6 m with 10 kN/m, held at its ends and at 2 m from the start, gives 2.5, 41.25 and 16.25 kN when the three supports do not sink.

**Leave a member out.** Select it and press {{ui:Leave out the selected members}}: a handrail or a purlin that is only drawn need not stop the frame. It stays in the model, the drawings and the lists, but the calculation goes without its stiffness, weight, loads, base and checks, and without the supports put on it. Nothing is made up in its place: a column that stood on it gets no base. A load at a joint stays while another member is there. {{ui:Bring back}} undoes it.

A member left out is **never counted as checked**. It is named above the results and in the reports, with the loads that went with it, case by case; its connections read "not checked"; the 3D view draws it with a dashed line whenever results or colors show; and the Foundation tab says that its loads are missing. Tick {{ui:Show the supports and the members left out on the model}} to see both on the 3D view, before a run too.

A project with a support in the middle of a member or with a member left out needs this version to be opened. The copy for 0.10 goes without them, and says so.

## Signs

N > 0 is tension. My > 0 puts the member's local −z side in tension: a beam sagging under gravity has My > 0. Mz > 0 puts the local −y side in tension. Deflection is measured from the straight line between the ends of the member you drew, or between the columns it rests on; for a cantilever it is the movement of the free end. A member's local z points up (for a column: along X); its local axes turn with the member's rotation.

## The report

**A report for the engineer who reviews.** Choose {{ui:Short}} or {{ui:Full, with the forces of every member}} beside {{ui:Report to review}}, the paper (A4 or letter), and press {{ui:Make it (PDF)}}. It has, in this order: what is missing, a picture with the names of the members and another with those of the joints, what the program assumed, materials and sections, every joint with its coordinates and support, every member with its ends and lengths, **every load with its value, direction and place, case by case**, the combinations with their factors and clause, the sum of the loads against the reactions of each case, the largest and smallest reactions, the members used most and all that are over, what was not checked and why, and the movements. A load that found no place in the frame is listed and marked {{ui:NOT APPLIED: it has no place in the frame}}. The full one adds the forces, reactions and movements of every case and the tables of every check. It is a help: the last line of every page says who has to review it. A frame of about 70 members takes under 12 pages in the short one.

{{ui:Report (PDF)}} and {{ui:Report (CSV)}} stay as they were and hold everything: the assumptions the frame was built on, sections, cases and combinations, then for each case and combination the reactions (with the sums of loads and reactions, which balance), the member forces and the displacements, and an envelope of every case. {{ui:Export as CraftScript}} writes the same frame as a script for PartCraft's Script workspace, where the library function `frame3d` solves it step by step in readable code.

## Method

The direct stiffness method, linear and first order unless you tick Second order (P-Delta): two-node beam-columns with axial, torsion and two bending stiffnesses (no shear deformation, no warping), end releases by static condensation, loads along members through the members' own shape functions. Its answers are checked against the classic textbook cases (cantilevers, simple, fixed and continuous beams, a portal frame, a grid in torsion, a truss).

**Second order (P-Delta).** Tick *Second order (P-Delta)* beside Run: each combination is solved again with the members' axial forces acting on the deflected frame (each member cut into 4 pieces, so the bending of a member between its ends counts too), until the axial forces settle. The result line gives the number of passes and the greatest sway of a level over its first-order sway, with the level and the direction; the moments, deflections, design checks and report then use these results. Above the frame's elastic critical load the run stops and says so, and when the axial forces do not settle there is no result. It is elastic with small rotations, flexural only, with no stiffness reduction or notional loads (not the AISC direct analysis method by itself); with a slab, a wall or a rigid floor it is **not done**: the forces are of first order, and the box above the results says so.

**Natural frequencies (finite elements).** The {{ui:Finite elements: natural frequencies}} block under the results finds the lowest modes of the same model with the finite element engine: beams with their end releases, slabs and walls as flat four-node shells, rigid floors, supports. Choose how many modes (3, 6, 10 or 20) and the slab element (the four-node shell for thick or thin slabs, or the thin-slab one) and press {{ui:Find the frequencies}}. {{ui:Pieces per member}} says into how many each straight member is cut: with 1 the first frequency of a beam can be about 11 % high, and a note says so; {{ui:Use 4 pieces per member}} cuts them finer. The three blocks below use one piece. The table gives each mode's frequency in Hz, its period in seconds and its effective modal mass along X, Y and Z as a share of the mass that can move; {{ui:Show on the model}} draws any mode the way the deflected shape is drawn. Mass is the material density times the volume: loads do not add mass, and a material with no density has none. The report (PDF, CSV) carries the table. It is elastic and small-movement only, and no seismic or wind load is made from a code here. Not a code check; your engineer reviews the results.

**Response spectrum, time history and pushover.** Three more blocks sit below the frequencies, using the same finite element model. Mass for all of them is the material density plus the downward loads of the cases you tick, each times a factor you type (for example Dead at 1 and Live at the share you count as mass).

{{ui:Response spectrum}} reads each mode off a spectrum you give (a table of period and acceleration, or the ASCE 7 shape from SDS, SD1 and TL; the {{ui:Use the Seismic block values}} button copies those from the Seismic block) and combines the modes by CQC, SRSS, the ten percent rule or an absolute sum, then puts the X, Y and Z directions together (100 % + 30 % or SRSS). It gives the base shear, storey drifts, member end forces and a mode table that warns when the modes used carry less than 90 % of the mass. You can scale the results by a factor or up to a base shear you type; the block never computes that base shear itself. Results have no sign.

{{ui:Time history}} runs a ground acceleration by modal superposition (exact for the record's straight lines between points) or by direct integration (Newmark average acceleration with Rayleigh damping). The input is a made-up sine or pulse (always labeled synthetic), a record you paste, or a text file you open (time and acceleration, one acceleration per line with a step, or a PEER-style file with a DT= header; in g or m/s²). It gives the roof displacement (for a motion in Z, the vertical movement of the top level) and base shear against time, the drift of each level, and the envelope of the member end forces. Models with a very long record keep it for the session only.

{{ui:Pushover}} pushes the roof sideways in small steps (pattern like the first mode, or uniform), with plastic hinges at the ends of members that have an I shape. A hinge yields at the plastic moment, which falls as the axial force grows (worked out from the drawn shape, fillets ignored); hardening is optional, P-delta is optional, and a gravity combination can be applied first. It gives the capacity curve (base shear against roof displacement), the first hinge, and the state and plastic rotation of each hinge. {{ui:Run the nonlinear time history}} runs the same hinges under the Time history block's record on small models. Hinges form at member ends only (put a node where one should form inside a span); a member released at both ends gets none, and yielding and buckling of braces are not modeled; slabs and walls stay elastic; no acceptance criteria are given. Not a code check; your engineer reviews the results. The settings are saved with the model, and the report carries the tables.

Not built yet: buckling analysis, a missing-mass correction for the response spectrum, record scaling, acceptance criteria for hinges (dynamic response is there, above), loads made for you from areas, such as floor and snow loads (wind and earthquake forces on the floors are in [Wind, seismic site and ASCE 7 combinations](topic:wind-seismic-combinations) and [Check concrete members and make seismic loads](topic:concrete-and-seismic)), member offsets, tension-only braces. See [Not built yet](topic:not-built-yet).
