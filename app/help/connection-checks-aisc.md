---
title: Check a connection to AISC 360-22
summary: Give a connection its forces, or take them from the solved frame, and see each limit state of its bolts, plates, welds and support to AISC 360-22, what is not checked and why, and a report to hand to the engineer.
section: tasks
order: 73
keywords: connection check, AISC 360-22, LRFD, ASD, bolt shear, bearing, tearout, block shear, slip-critical, prying, weld group, Whitmore, gusset buckling, base plate, Design Guide 1, limit state, ratio, report, engineer
---

:::warning
Calculation aid. To be reviewed by a licensed engineer. It works with the forces you give it and does not design the connection. What is not coded is listed as not checked, and then the answer is never "all within 1". The drawings never say that a connection is checked.
:::

A connection with US bolts and steels, or in a project that designs to AISC, is checked to AISC 360-22 and the 16th edition Manual. One with EN bolt classes goes by [EN 1993-1-8](topic:connection-checks).

## Check one connection

1. Choose {{ui:Select}} and click a connection.
2. In the {{ui:Properties}} panel, find {{ui:Strength check, AISC 360-22}}.
3. Choose the {{ui:Method}} (LRFD or ASD), whether the threads are in the shear plane, and what else the job asks for. What you leave alone is taken by default and is listed under {{ui:Assumptions}}.
4. Press {{ui:Add a load case}} and type its forces, or press {{ui:Take the forces of the solved frame}} after running the analysis. LRFD takes the strength combinations, ASD the ASD ones.
5. Read the table. Each limit state shows the force on it, its available strength, the equation and the ratio, for the worst of the cases. A ratio over 1 is also listed in {{ui:Problems}}.
6. Read {{ui:Not checked}} and {{ui:Assumptions}}. They are part of the answer.

V bears down on the support, N over 0 pulls away from it, and M over 0 pulls the top. A gusset with braces has a force for each brace instead; with no load case, the forces typed on the braces are used. Forces are in kN and kN·m, or in kip and kip-in. when the drawings are in feet and inches.

## When the answer is "all within 1"

Only when every one of these holds. Otherwise a line under {{ui:Not checked}} says which one does not.

- There is a force. A case with no force answers nothing.
- {{ui:Problems}} lists nothing on the connection. A User Note's preference, such as 3 d between bolts, is told under {{ui:Assumptions}} instead.
- Every bolt goes through all its parts, in whole holes, and is long enough for the steel and its nut.
- Every limit state that applies was worked out.
- The forces are of the frame as it is now. When the model or its loads change, forces taken from the frame are old: run the analysis and take them again. Forces you typed are yours to keep up.

A column with a flange-plate moment connection may ask for its axial force, Pr, because it weakens the panel zone. Give the greatest one, from any combination.

When the column's web or flange is over 1 at a moment connection, {{ui:Propose column plates}} tries stiffeners and a doubler until the column holds, and lists what it changed.

A shear tab's weld must be at least five eighths of its plate, so that the plate yields before the weld breaks. When it is not, the line says which weld or which plate would do.

## What is checked

| Connection | Checked |
|---|---|
| Shear tab | bolts, bearing and tearout bolt by bolt, slip, shear and block shear of the plate and the beam web, the plate in the conventional or the extended configuration, the weld, the cope, the column's flange or web at the weld. At a tube: the wall, or both walls when the plate goes through |
| Tee | the bolts or the weld of the stem, the stem with its lever, the flange's bolts with prying or its welds, and that the beam's end can turn |
| Clip angles and seats | the same for the angles, the bolts on the support with prying, the seat's leg and the beam's web on it |
| End plate | shear, and tension with prying |
| Flange plates, or beam flanges welded to the column | the flange force through bolts, plates, welds and the beam's flange; the web's bolts or weld; the column's flange, web and panel zone, with what its stiffeners and doublers add (J10.8, J10.9) |
| [Prequalified connections](topic:prequalified-connections) | besides the above, the limits and design steps of AISC 358-22 and 341-22, from the beam's own strength |
| Moment plates over a girder | the plates and their bolts or welds, for the same moment in both beams |
| Splice | flange and web plates and their bolts, the beam's flange with holes; partial penetration welds of the flanges or of a tube; flanges welded through and the web between their access holes; the bolts and welds of end plates |
| Gusset | bolts or the weld of a slotted tube, the brace's net section with shear lag, block shear, Whitmore's width, buckling, the weld to the support |
| Bracing gusset | each brace's end by the way it is held (bolts, welds, a slotted tube, claw angles), the gusset ahead of it, the forces on the gusset's edges with the uniform force method or by statics, the welds and plates at those edges, and the beam and the column there |
| Base plate | bearing on the concrete, bending of the plate and tension of the rods with Design Guide 1, in rows, on a circle or anywhere even about the column, also with uplift and with rods between the flanges, the column's weld; [the concrete round the rods and how the shear goes down](topic:anchors-in-concrete) when you give the concrete |
| [Embedded plate](topic:embedded-plates) | the shear tab or the weld, the plate between its studs, and the studs in the concrete when you give it |
| Purlin cleat | its bolts and its weld |

## What is not checked

- The concrete around the anchor rods and how the shear reaches the foundation, until you [say what the concrete is](topic:anchors-in-concrete).
- What a gusset adds to the connection between the beam and the column. The panel shows those forces: add them to that connection's own load cases.
- Two braces in one corner, a brace's force at a base plate, and a pull on a plate through a tube.
- The bending of a splice's end plates that are pulled apart, and a round base plate.
- An end plate that is not a prequalified one. All its limit states are shown, but the plate reaches both flanges and holds the beam's end, so a moment comes with the shear, and that is not coded.
- The panel zone when beams with moments meet the column from both sides, and the support's web when two connections share its bolts.
- Haunches, stiffeners on one side of the column's web only, mitered joints and cold-formed purlins.
- A plate or weld the program cannot place exactly, such as a tab that follows a sloped beam. Set {{ui:Web plate at a sloped beam}} to plumb to have its weld checked.
- Whether the engineer approved oversize holes, long slots, or slots along the force, as J3.3 asks. Say it in the project's notes.
- A steel or bolt grade it does not know. It is never replaced by another.
- A tube with bolts through it, an end plate at an angle, a splice of a tube, a channel or a web welded through, what the step of two flanges brings on the thinner one, and slots that are not those of the AISC table.
- The members themselves. Use {{ui:Analysis}} › {{ui:Design checks}}.

## The report

{{ui:Report (PDF)}} writes the forces, every limit state with the values used, what is not checked, the assumptions, a hash of the model as it was checked, and a blank line for the reviewer. Every page says that a licensed engineer must review it. {{ui:Report (CSV)}} writes the same as a table.

If the hash of a new report is another, the connection, its members or its forces have changed since.

## Check every connection

In the {{ui:Analysis}} tab, {{ui:Check connections}} runs both codes: each connection goes by its own, with the worst combination of the solved frame.
