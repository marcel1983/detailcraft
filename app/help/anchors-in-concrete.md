---
title: Check the anchors in the concrete
summary: Check the concrete round anchor rods and headed studs to ACI 318 chapter 17, say how the shear goes down, use anchor reinforcement, take larger sizes, and give the engineer a report. An aid until an engineer has reviewed it.
section: tasks
order: 74
keywords: anchor, anchor rod, anchor bolt, ACI 318, chapter 17, breakout, pullout, side-face blowout, pryout, edge distance, embedment, uplift, shear lug, friction, anchor reinforcement, hairpin, post-installed, seismic, headed stud, Design Guide 1
---

Rods that are strong enough can still pull a piece out of the concrete. This check looks at that piece: under base plates, [embedded plates](topic:embedded-plates) and the feet, posts, wall plates and railings of a [stair](topic:stair-strength).

:::warning
It is an **aid until an engineer has reviewed it**. You say what the concrete is; DetailCraft does not know it. What is left empty and matters reads **not checked**, and then the answer is never "all within 1". The footing, wall or slab itself is another check.
:::

## Check the rods of a base plate

1. Select the base plate and give it its forces under {{ui:Strength check, AISC 360-22}}. Use LRFD: ACI 318 has no other loads. Add the case with the least load down as well, because it is often the worst one for the rods.
2. Press {{ui:Check the anchors in the concrete}}.
3. Choose the {{ui:Code}}: ACI 318-19 or ACI 318-25. Ask your engineer which one the job uses.
4. Under {{ui:Edges and thickness}}, take them from the footing the plate [stands on](topic:base-plates#base-plates-and-footings), or type them. On a pedestal its sides are the edges, and its height is the thickness unless the rods go on into the footing. A side left empty is taken as far away, and the report says so.
5. Say how the rods end in the concrete: a nut or head, with or without a plate washer, or a hook.
6. Under {{ui:The shear goes down by}}, choose friction, the shear lug or the rods. Until you do, the shear is not checked.
7. Read the table, the sketch and {{ui:Not checked}}.

The sketch shows the edges of the concrete, what breaks out in tension and towards an edge, and the pull of each rod.

## How the shear goes down

| Way | What is checked | Watch out |
|---|---|---|
| Friction under the plate | 0.4 times what presses down in the same case | Not counted against an earthquake, nor when nothing presses down |
| The shear lug | The concrete it presses on, the piece it breaks out, the lug, its weld and the plate | At least four rods; the lug only holds shear square to its broad face |
| The anchor rods | Steel, breakout to each edge, pryout, the rod's bending through the grout, and tension with shear | Holes are large. Only the row that leads takes the shear, unless the plate washers are welded or, with round holes, you say that no rod can slide |

A column cast into the concrete that takes the shear with its own faces is not checked.

When the plate has [slots for the rods](topic:base-plates), a rod slides in its slot until its washer is welded, whatever you said, and the rods may end up out of the middle: measure the edges again once they are cast. How the washers bend over slots or very wide holes reads not checked, unless the shear goes down by friction or a lug and nothing pulls.

## Anchor reinforcement

When the piece that breaks out is too weak, hairpins or stirrups can hold it. Under {{ui:Anchor reinforcement}} give the bar, its legs and where it is. The check then takes the bars in place of the breakout, and looks at their length on both sides of it. DetailCraft does not draw these bars in the footing: the anchor bolt plan names them, and your concrete drawings have to show them.

## Earthquake

Tick the box under {{ui:Earthquake}} when your engineer says so. Then choose which of the ways of ACI 318 17.10 the forces follow. DetailCraft does not make the forces larger: they have to be those of the way you choose.

## Post-installed anchors

Their strength comes only from the maker's report. Type what the report gives for that anchor in your concrete. Nothing is filled in for you, and what is missing reads not checked. Mechanical anchors only: adhesive anchors are not checked.

## Take larger sizes

{{ui:Propose sizes}} tries deeper and thicker rods, a thicker plate and a larger lug. It lists every change, and one undo takes them all back. It never changes the concrete, its edges or the number of rods. When that is not enough, it says what is still over 1 and what else helps.

## On the drawings

The anchor bolt plan shows, for each pattern, the depth and the projection, what the rods end in, the concrete past the outer rods, and the anchor reinforcement when you use it. {{ui:Report (PDF)}} adds the sketch, the forces of each rod, every limit state with its section of ACI 318, and what the engineer has to confirm.

## What is not checked

- Adhesive anchors, and anchors in lightweight concrete on a steel deck.
- A base plate with moments both ways at once, and one with a lug that is bent both ways while the rods pull.
- A shear lug that is not square to the edges of the concrete.
- Headed bars as anchor reinforcement; anchors where a concrete member yields in an earthquake; fatigue and impact.
- The footing, slab or wall itself, and other anchors, holes or joints near these.

Next: [Put a plate with studs in the concrete](topic:embedded-plates).
