---
title: Railings
summary: Guards and handrails on a stair, or by themselves along a slab edge, a line or beams: what goes between the posts, corners and bends, how the posts are fixed, the check against the rule set, and the shop drawings with the tube templates.
section: tasks
order: 38
keywords: railing, guard, guardrail, handrail, baluster, post, toe plate, mesh, glass, cable, elbow, bent tube, coped tube, fish mouth, template, miter, wall bracket, base plate, anchor, side plate, sleeve, splice, galvanizing holes, sphere, 4 inch ball, extension, return
---

DetailCraft makes the railing of a stair with turns, landings and storeys, and railings by themselves. Every tube is cut as it is made in the shop: coped to the post, mitered or bent. The program measures the finished steel against the rule set you choose.

## On a stair

1. Open the stair's window (see [Steel stair generator](topic:steel-stair)) and press {{ui:Add a railing}}.
2. Choose what the **left and right side** have, going up: a guard with posts, a handrail on a wall, or nothing. If you gave the opening in the floor, there can be a guard round it too.
3. Choose what is **between the posts**: vertical balusters, middle rails, plate, mesh, glass, cables or nothing.
4. In {{ui:Railing by stretches}}, change one flight or one side of a landing without changing the rest, or take the guard away where people go out to the floor.
5. Read {{ui:Railing against the rules}} on the right, then press the button of the window.

To take the railing away, press {{ui:Take the railing away}}.

## By itself

Choose {{ui:Stair}} and then {{ui:Railing by itself}}.

- **On concrete**: type the points of the edge, seen from the first one. The line may come back to its start, to go round an opening. Two points at different heights make a sloped stretch.
- **On beams**: select the beams, one after another, and press {{ui:Railing on these beams…}} in the properties. The line follows the middle of their tops, and each post is welded to the beam under it. If the beams move, the list of problems says which posts no longer stand on them.
- Say on which side people can fall. The arrow in the plan shows it.

## Corners and changes of slope

- **One post** at the corner, and the rails end on it. If the two rails arrive at different heights, the window says by how much; more level space before the flight brings them together.
- **Bent**, **mitered** or with a **bought elbow**: the rail goes round in one line with a post at each side. Where a bend has no room, a post or a miter takes its place, and it is told.
- The radius is to the middle of the tube. Ask your bender for the smallest one for your tube.
- Elbows are listed by their angle. An angle that is not sold is cut from a larger elbow.

## The handrail

A rule set can ask for a handrail at a height the guard does not have. It then goes in front of the guard on brackets, or on the wall. It goes on past the last risers as the rule set asks, and its ends return to the wall or down to the floor, or are capped.

## How the posts are fixed

- **On the steel of the stair**: welded on top, welded to the outer face, or with a side plate and bolts. The last two need a flat face outward: turn channels with their toes in. Posts at the face have nothing to hold them at an outer corner, so the rail goes round it between two posts.
- **Stiffeners under the posts**: a post welded on top of a channel with a web of 1/4 in or less gets a plate under it, inside the channel. You can change its thickness or leave it out. Where a joint takes its place, Problems counts those posts for the engineer.
- **Clear of the joints**: a post that would stand on a plate or a bolt of the stair moves along. Problems names a place where it can not.
- **On concrete**: a base plate with four anchors, or set in the concrete with or without a sleeve.
- **Splices**: give the longest and the widest shop piece. A bar inside the tube joins two pieces, welded to one in the shop.
- **Galvanizing**: closed tubes need holes. The sheet can say so, or the program can drill them. Their size and place were not read in a standard: ask your galvanizer.

## What is checked

The window lists what the steel has, what the rule set asks and where the number comes from:

- the height of the guard and of the handrail, plumb over the nosings and the floor;
- the largest ball that passes: between balusters, rails and panels, at the posts, and in the triangle of riser, tread and lowest rail;
- the size of the handrail to grip, the room for the hand, and how far it stands into the stair's width.

What a rule set does not limit reads **Not checked**, never a pass. The strength of posts, rails, bars, welds and bolts on a stair is checked apart, when you ask for it: see [Check the strength of a stair](topic:stair-strength). A railing by itself is **not checked** for strength: that is for an engineer.

## Drawings and lists

- Each shop piece is an assembly with a mark of its own (HR1, HR2…). Pieces that are alike share it; a left and a right one do not.
- Its sheet shows it opened out flat, with the posts, the spacing of the balusters in each bay, heights, slope and bends, and the **templates** of the coped ends to wrap round the tube. It also lists the welds made at the site with their sizes.
- A piece that turns a corner has a second sheet (A-HR2 P) that shows it **from above**, with the coordinates of every corner and bend and which way it turns.
- Plans numbered R1, R2… show **where the railing stands**, one for each storey: every post with its distances, the wall brackets, and the site welds. The details of its fixings are on the joint sheets.
- The part sheets have each tube with its cuts, full-size templates and the table of its bends. NC files, the bill of materials and the weights include them. In IFC a piece is a railing (IfcRailing).
- Glass, mesh, cables and elbows are **bought**: they are listed, with no part drawing and no NC file. The number of clips for the panels is told, not drawn.
- Cables pull on the end and corner posts before anyone leans on them. The program gives that force and does not check the posts.

## What it does not do

- Rails of flat bar or open sections, round rails on square posts, and panels or cables round a bent corner.
- Side plates at the edge of a slab, and bolting to beams you select: there the posts are welded on top.
- Rails that end on the posts of a landing, or go round its hangers. When they run through one, Problems says where and what to do.
- A guard on the flights of a stair with a single middle stringer, on spiral or curved stairs, and a handrail in front of a guard that goes all the way round.
- A model with such a railing cannot be saved for 0.10.
