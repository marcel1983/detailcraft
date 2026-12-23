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

V bears down on the support, N over 0 pulls away from it, and M over 0 pulls the top. Forces are in kN and kN·m, or in kip and kip-in. when the drawings are in feet and inches.

## What is checked

| Connection | Checked |
|---|---|
| Shear tab | bolts, bearing and tearout bolt by bolt, slip, shear and block shear of the plate and the beam web, the plate in the conventional or the extended configuration, the weld, the cope, the column's flange or web at the weld |
| Clip angles and seats | the same for the angles, the bolts on the support with prying, the seat's leg and the beam's web on it |
| End plate | shear, and tension with prying |
| Flange plates | the flange force through bolts, plates, welds and the beam's flange; the column's flange, web and panel zone |
| Splice | flange and web plates and their bolts, the beam's flange with holes |
| Gusset | bolts or the weld of a slotted tube, the brace's net section with shear lag, block shear, Whitmore's width, buckling, the weld to the support |
| Base plate | bearing on the concrete, bending of the plate and tension of the rods with Design Guide 1, the column's weld |
| Purlin cleat | its bolts and its weld |

## What is not checked

- The concrete around the anchor rods (ACI 318), and how the shear reaches the foundation.
- An end plate that carries a moment, haunches, stiffeners, web doublers, mitered joints and cold-formed purlins.
- A plate or weld the program cannot place exactly, such as a tab that follows a sloped beam. Set {{ui:Web plate at a sloped beam}} to plumb to have its weld checked.
- A steel or bolt grade it does not know. It is never replaced by another.
- The members themselves. Use {{ui:Analysis}} › {{ui:Design checks}}.

## The report

{{ui:Report (PDF)}} writes the forces, every limit state with the values used, what is not checked, the assumptions, a hash of the model as it was checked, and a blank line for the reviewer. Every page says that a licensed engineer must review it. {{ui:Report (CSV)}} writes the same as a table.

If the hash of a new report is another, the connection, its members or its forces have changed since.

## Check every connection

In the {{ui:Analysis}} tab, {{ui:Check connections}} runs both codes: each connection goes by its own, with the worst combination of the solved frame.
