---
title: Check rolled members
summary: Forces along the true curve of arches, curved beams and helical stringers, and their strength to AISC 360-22 with AISC Design Guide 33. What you have to say, what is checked and what is not. An aid for the engineer's review.
section: tasks
order: 41
keywords: rolled member, curved member, arch, curved beam, bow girder, helix, helical stringer, spiral stair, analysis, strength check, torsion, twist, buckling, AISC 360, Design Guide 33, LRFD, ASD, snow, unbalanced load, thrust
---

The {{ui:Analysis}} tab follows a member made with {{ui:Curve…}}, or with {{ui:Curve: rise (0 = straight)}}, along its true curve, and the {{ui:Check of rolled members}} block checks its strength.

:::warning
It is a **calculation aid**. The engineer of record has to review the codes, the supports, the loads, the combinations and where each member is held. A limit state that is not coded, or that lacks something from you, says **not checked** and why, and then the member is never shown as within its strength. When what is missing is the check of its main force, such as the buckling of an arch that you have not said how it is held, or the twist of an I-shape, no ratio stands for the member: the rows that were worked out are still listed.
:::

## What the analysis does with a curve

- A rolled member is a row of short pieces, each with the stiffness of its own bit of arc or helix. Against textbook rings, arches, curved girders and helical girders, its forces and movements are within 0.2 %.
- Its weight and its loads count along its **true length**. In a member of several runs or a helix, distances are measured along it. In one rolled only by its rise they are measured on the straight line between its ends, as its holes are.
- A member that meets it between its ends joins it where the curve really is, within 2 mm.
- The deflected shape and the diagrams are drawn along the curve. In the table a rolled member has one row for each stretch between joints.
- Frequencies, the response spectrum, the time history and the second-order term take its pieces as straight ones: within about 1.5 %.

:::note
Before, the analysis took every curved member as a straight line between its ends. A model that has one now gives **other forces** than in earlier versions: run it again and look at what depends on it.
:::

## Loads you have to give

- **Snow or live load given on plan**: a line load is for each meter of the member itself. Multiply the plan load by the plan length and divide by the true length.
- **Half loads**: an arch is often worst with load on one half only. Make a load case for each half, and wind where it applies.
- **Loads beside the member** twist it, as treads on one side of a stringer do. Draw the arm they hang on and load the arm.
- **Supports**: open the member in the block and say what its start and its end stand on: {{ui:a support, free to turn}} or {{ui:a support, fixed}}. An arch pushes outward, and these supports do not give.
- **Combinations**: LRFD ones from {{ui:Design checks}}, LRFD or ASD ones with {{ui:Make ASCE 7 combinations}}. The check reads only those of the {{ui:Method}} you choose.

## Check one

1. Give the supports and loads, make the combinations and press {{ui:Run analysis}}.
2. In {{ui:Check of rolled members}} open the member and press {{ui:Fill with its joints}}. It puts the places where other steel or a support meets it.
3. Take out the places that do not keep it from moving **out of the plane of its curve and from twisting**. A purlin on top of a flange, for example, may not stop the twist.
4. If it works as an arch, say in {{ui:As an arch, its feet are}} how its feet are held.
5. Tick {{ui:The forces have the effects of AISC 360-22 Chapter C (second order, reduced stiffness, out of plumb)}} only when your engineer has made sure of it. Second order (P-Delta) alone does not cover it all.
6. Press {{ui:Check rolled members}}. The table gives each limit state with its section or equation, what is required, what is available and the ratio. {{ui:Report (PDF)}} and {{ui:Report (CSV)}} hold it all, with the values used and the assumptions.

What you say belongs to the member at the length it has. When the length changes, the block asks for it again.

## What is checked

For I-shapes as rolled, rectangular tubes and round tubes, bent about either axis, LRFD or ASD:

- **Buckling in the plane of the curve**, for an arch of one single arc that rises between a tenth and a half of its span (Design Guide 33, 6.3.1), and **out of the plane** between the places where it is held (6.3.2).
- **Bending about both axes**, with the part of the section that the curve takes away (6.7, 7.8), and lateral-torsional buckling: easier when the moment opens the curve, harder when it closes it (6.4.2), and in beams curved in plan (7.4).
- **Twist**: in an I-shape as sideways bending of each flange between the places held against twist (7.5.2), in a tube by AISC 360-22 H3.
- **Shear**, tension, the web pressed between the flanges, and all of it together (H1, H3 and Design Guide 33, 7.6).

## What is not checked

- Channels, angles, tees, double angles and welded sections; walls or webs too thin for the rules above.
- Buckling of a helix. The section of a tube is still checked at every place; an I-shape rolled to a helix has no check of its twist.
- An arch of several runs, very flat or steeper than half a circle, buckling in its own plane.
- A stretch between two held places that is part straight and part bent.
- A radius under 10 times the depth, and the bending itself: ask the shop that bends it.
- Net sections, holes, copes, connections, loads at a point on a flange, deflection limits, vibration and fatigue.
