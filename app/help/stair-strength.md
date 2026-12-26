---
title: Check the strength of a stair
summary: Work out the loads, forces and strength of a steel stair with its landings to AISC 360-22 and AISC Design Guide 34, see what fails, take larger sizes, and give the engineer a report. An aid until an engineer has reviewed it.
section: tasks
order: 38
keywords: stair strength, stair check, structural check, stringer design, tread deflection, landing beam, guard load, handrail load, vibration, live load, LRFD, ASD, AISC 360, Design Guide 34, ASCE 7, wind, earthquake, drift, report, engineer
---

A [stair with turns, landings and storeys](topic:steel-stair#stairs-with-turns-landings-and-storeys) can be checked with the loads you give. DetailCraft makes a frame of its stringers, landings, posts, hangers, brackets and braces, with the stair's own supports, and checks each piece and joint.

:::warning
It is an **aid until an engineer has reviewed it**. The structural engineer of record has to review the loads, the assumptions and the results. What is not worked out reads **not checked**, with the reason, and a stair with such a row never reads as passed. When a piece that carries has no check of what it carries, such as a stringer of a steel the program does not know or a grating tread, the result begins with **Not checked** and names those pieces; the ratio beside it is of the rest.
:::

## Check a stair

1. Select the stair and press {{ui:Check strength…}}, or press it in the window of the stair while you are changing it.
2. Choose the method (LRFD or ASD) and the use of the stair. The use puts in the usual loads, and you can change every one of them. A stair that follows an OSHA rule set starts with workplace loads, and the window warns when the use and the rule set do not go together.
3. For a stair outdoors, open {{ui:Wind (open stair)}} and give the wind speed of the place. For an earthquake, open {{ui:Earthquake}} and give the figures of the building. The structural engineer has them.
4. Read the answer at the top, then the sketch with the highest ratio of each member. A ratio over 1 is not enough.
5. Open a group, such as the treads, to see each limit state with its equation, what is needed and what there is.

Looking changes nothing. Your loads are stored in the stair when you change one or take new sizes. A stair made before, straight from the generator, has to be opened first in the form with turns and storeys.

## Take larger sizes

When something is over 1, press {{ui:Propose larger sizes}}. The window lists each change, the weight before and after, and what is still over 1. {{ui:Take these sizes}} makes them all in one step, and one undo brings the old ones back. Some things need another shape or support, not a larger size, and the list says which.

## What it checks

- **Loads.** Weight of the steel, concrete and finishes, live load spread and single on flights and landings, loads on railings, and wind and earthquake if you give them, with the combinations of ASCE 7-22. The weight of the railing is the greater of the one you give and the one made.
- **Members.** Bending, shear, push, pull, torsion, lateral buckling with what the treads really hold, the bend where a stringer turns level, and deflection.
- **Treads and decks.** Plate, bent plate, carrier angles, bolted ends, stiffeners and their welds.
- **Joints and bases.** Welds, bolts, tabs, end plates, splices, gussets, base plates and the steel of the anchors, where the stair has them.
- **Railings.** Top, middle and bottom rails, posts, bars, each across its weaker side when it is pushed that way, and the weld or plate at the foot of each post and the stiffener under it, where the stair has them.
- **Vibration.** The frequency and the acceleration of a flight when one person walks down, with AISC Design Guide 11.

## What reads not checked

- The concrete round the anchors, by ACI 318 chapter 17, until you give it: open {{ui:Anchors in the concrete}}, press the button of each place (floor, wall, under a slab, railing) and give the thickness and the edges. See [Check the anchors in the concrete](topic:anchors-in-concrete).
- Thin pans (cold-formed steel), and the concrete that fills them. The concrete counts as weight only.
- A flat tread plate that reaches out past the bearer of a single middle stringer.
- Grating, glass, cables and other bought products: use the maker's tables.
- What keeps a hung landing from swinging, when nothing of the stair does. The check takes it as held there and gives you the force.
- The pull of cables on the end posts, and the web of a channel under a post that stands where two members meet.
- Prying of bolts and block shear of tabs, and the bending of cap plates, washers, wall plates and angles at the foot.
- The bend of a tube stringer, and the twist that a railing post gives to a stringer.
- The larger earthquake forces for welds to the building, and for anchors unless you choose a way of ACI 318 17.10.
- Any joint the stair does not have yet, and a stair without a railing.

Snow, rain and loads from other parts of the building are not included. Neither is the strength of the building under the stair: the report lists the forces the stair puts on it.

## The report

{{ui:Report (PDF)}} gives the sketch, sizes, loads, combinations, forces, forces on the building, every row with the numbers used, what is not checked, the assumptions, what the engineer has to confirm, and a line for the review. {{ui:Report (CSV)}} gives the same as a table.
