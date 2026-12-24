---
title: Put a plate with studs in the concrete
summary: Hold the end of a beam on a steel plate cast into a concrete wall, beam or footing, with headed studs and a shear tab, with its drawings, its list for the forms and its strength check.
section: tasks
order: 71
keywords: embedded plate, embed plate, cast-in plate, embed, headed studs, stud, concrete wall, shear tab, bracket, forms, formwork, setting drawing
---

An embedded plate is a steel plate that is in the forms before the concrete is poured. Headed studs on its back hold it. Its face is flush with the concrete, and the beam is joined to it later.

:::warning
The sizes are a place to begin, not a design. [Check them](topic:embedded-plates#check-its-strength) with your engineer's forces.
:::

## Add one

1. Draw a level beam or a short bracket up to the face of the concrete. Its end must be free: no column, beam or other connection there.
2. Select the beam and choose {{ui:Embedded plate}} in the {{ui:Connect}} group's {{ui:More}} menu.
3. Choose {{ui:What it holds}}: a shear tab with bolts, or the member itself, welded all round on site.
4. Set the plate, the studs and the holes for the forms in the {{ui:Properties}} panel.

The face of the concrete is at the end of the beam's line. If it is not, give the distance in {{ui:Face of the concrete, from the end of the beam’s line}}.

You do not need the concrete in the model. The plate says nothing about bars it may meet in the wall: look at the concrete drawings.

DetailCraft tells you when studs are too close, too near the edge or off the plate, when the plate is thin for its studs, and when a hole meets a stud or the tab. Nothing is moved.

## Its drawings and lists

- The plate with its studs and its tab is a piece of its own: it has its own mark, assembly drawing and part drawing, because it goes to the site before the steel.
- The sheet **Embedded plates** is for who sets them in the forms. It shows each kind from the front and from the side, and lists where each one goes: grid, level and the side it faces.
- The studs are in the bill of materials, KISS, IFC and STEP. SDNF, CIS/2 and USD take the plate without them, and say so.
- In the [frame analysis](topic:frame-analysis) the plate is a support that does not move.

The plate is in the [phase](topic:phases) of its beam. To send the plates early, put them in a [lot](topic:production) of their own.

## Check its strength

1. Select the plate and add a load case under {{ui:Strength check, AISC 360-22}}.
2. Press {{ui:Check the anchors in the concrete}} and give the concrete's strength, its thickness, and the distances from the middle of the plate to its edges. Left and right are as you look at the concrete.
3. Read the table. It has the tab, its bolts and weld, the bending of the plate between its studs, and the studs and the concrete to ACI 318 chapter 17.

{{ui:Propose sizes}} tries more, longer and thicker studs and a larger and thicker plate. The rest is in [Check the anchors in the concrete](topic:anchors-in-concrete).

## What it does not do

- Deformed bars in place of studs.
- A beam that slopes, or that meets the concrete at a skew.
- A plate pushed into the concrete: its pressure on the concrete reads not checked.
- A plate that holds two members.
