---
title: Moment plates over a girder
summary: Join two beams in line across the girder between them with a plate over the top and plates below, bolted or welded on site.
section: tasks
order: 33
keywords: moment plate, beam to beam, continuous beam, over the girder, cover plate, flange plate, girder, cantilever, connect
---

Two beams in line meet a girder, one on each side. A plate over the girder ties their top flanges together, and plates below tie the bottom ones, so the bending passes from one beam to the other.

:::warning
The sizes are a place to begin, not a design. DetailCraft does not check the strength of the plates, the bolts, the welds or the girder.
:::

## Before you begin

- Both beams are level, upright I shapes, square to the girder and in line, with their tops at one height. The girder's top flange is not above them.
- Each beam already has its own [shear tab](topic:shear-tabs) or [clip angles](topic:clip-angles) at the girder. They hold the web and set where the beam stops and how it is coped. The moment plates follow them.

What does not fit is refused, with the reason and the distance that is wrong. Nothing is moved.

## Add them

1. Select the two beams.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Moment plates over a girder}}.

## Settings

- {{ui:Plates to the beams}}: bolted, or welded on site with fillets along the plate's sides and across its ends.
- {{ui:Under the beams}}: no plates; one on each side, welded to the girder's web in the shop; or a single plate under the girder, which needs beams that reach down as far as the girder.
- Thickness, width, bolts and lap. The plates below can have a width of their own: a plate wider than the flange lets its site weld be made from above.
- Welds start at 0, not decided: the drawings say PENDING until you type the engineer's size.

## Good to know

- The holes can be oversize or slotted, and the bolts snug tight, pretensioned or slip critical: see [Oversize and slotted holes in connections](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- A bolted plate over or under the girder is sent bolted to the first beam. One that is welded on site is sent loose, with a mark of its own.
- In the [frame analysis](topic:frame-analysis) both beam ends are rigid.
- The bolts of the plates below go in from underneath. Where the girder's bottom flange leaves no room for that, they go in from above; where neither way fits, a warning says how far out to start them.
- The site detail of welded plates gives the length of each weld and dimensions the lap.
- The girder's flange is not bolted or welded to the plate over it.
- Two beams of different depths can be joined with a plate on each side below.
