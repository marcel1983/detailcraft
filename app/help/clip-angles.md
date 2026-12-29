---
title: Clip angles
summary: Join a beam's web to a column or to another beam's web with one or two angles, bolted or welded to the beam in the shop and bolted or welded to the support on site.
section: tasks
order: 31
keywords: beam to beam, girder, cope, clip angle, clip angles, double angle, single angle, web cleat, cleat, angle cleat, framing angle, simple connection, web connection, shear connection, bolted, welded, site weld, field weld, connect
---

Clip angles (web cleats) are short angles on a beam's web: one leg lies on the web, the other on the column. They are fixed to the beam in the shop, with bolts or a weld, and to the column on site, with bolts or a weld. DetailCraft places the angles, cuts the beam back, drills every hole, adds the bolts and the welds, and warns about edge distances and fit.

## Where it works

- An I-shape beam that is **upright and square in plan** to a vertical I-shape column, at its **flange** or its **web**.
- The same beam at the web of **another beam** (the girder), between its ends. Where its flange would run into the girder's it is coped, as with a [shear tab](topic:shear-tabs#at-a-girder), and the angles are centered on the web that is left.
- The beam may **slope**. The angles then stand plumb on the column and the bolt rows are plumb, at the same heights on the column and in the web. Cut the beam's end plumb ([end cuts](topic:holes-and-copes)): cut square, its web bolts come too near the end, and a warning says so. A sloped beam at a girder that would need a cope is refused.
- A level beam **at an angle in plan**, up to 45°: [bent plates](topic:clip-angles#a-beam-at-an-angle-in-plan-bent-plates) take the place of the angles. Past that, use a [shear tab](topic:shear-tabs).
- A rectangular **tube column**, with the angles welded to it.

## Add clip angles

1. Select the beam.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Clip angles}} (or choose {{ui:Add clip angles}} in the {{ui:Properties}} panel).
3. Every free end of the beam that meets a column or a girder that way gets its angles. Each beam end takes one connection.

Select an angle or a bolt to see and change the settings. {{ui:Apply to similar}} copies them to every joint like it that has no connection yet.

## Settings

The numbers it starts with are a place to begin, not a design.

| Setting | Starts at | Meaning |
|---|---|---|
| Angle | L4x4x3/8 | Any angle of the catalog, for example L100x100x10 |
| Angles | Both sides of the web | One angle or two |
| Long leg of an unequal angle | On the beam | Which way round an angle such as L6x4x1/2 goes |
| Bolt diameter, Hole diameter, Bolt grade | 20, 22, A325 | The same for the shop and the site bolts |
| Bolt rows, Row pitch | 3, 75 | On both legs, at the same heights |
| Edge distance (top and bottom bolts) | 32 | The angle is (rows − 1) × pitch + 2 × this long |
| Bolt group raised by | 0 | 0 centers the angles on the beam depth |
| Gap to the column | 13 | How far the beam stops short of the column |
| Bolt line on the beam, from the column | 60 | From the angle's heel |
| Bolt line on the column, from the beam web | 65 | From the angle's heel. With two angles the bolts are 2 × this + the web apart |
| To the beam web | Bolted in the shop | Or welded: then that leg has no holes |
| To the support | Bolted on site | Or welded, on site or in the shop: then that leg and the column get no holes and no bolts, and the bolt line on the column is not used. See [welded to the support](topic:clip-angles#at-a-rectangular-tube-column) |
| Fillet weld size | 6 | Of the weld to the beam and the weld to the support |
| Slotted holes in the legs on the column, length | 0 | Overall length of the angles' holes there, slotted level so the beam can be adjusted sideways on site; the hole diameter is their width. 0 = round. The column's holes stay round |
| Slots run | Along the beam | The way those slots run: level (the beam can be adjusted sideways) or up and down (its height can be adjusted). Choose a pitch longer than the slot when they run up and down |

## Seated connection (seat and top angle)

Set {{ui:Angles}} to {{ui:Seat and top angle (seated)}} to seat the beam instead of bolting angles to its web (an AISC unstiffened seated connection):

- A **seat angle** ({{ui:Seat angle}}, L6x4x3/8 to start, {{ui:Seat angle length}} 200) goes under the bottom flange. Its long leg is on the column, with {{ui:Seat: bolt rows in the column}} rows of two bolts {{ui:Seat: gauge at the column}} apart (the second row a bolt pitch lower). Its short leg takes two bolts into the beam's flange.
- A **top angle** ({{ui:Top angle}}, L4x4x1/4, {{ui:Top angle length}} 150) goes on the top flange to keep the beam upright: two bolts in the column, two in the beam.
- For a **stiffened seat**, set {{ui:Seat stiffener}} to {{ui:Plate under the seat (stiffened)}}: a plate {{ui:Seat stiffener thickness}} thick (10 to start) is fitted inside the seat angle, under the beam's web, with its corner at the heel clipped. It is welded to both legs, on both sides ({{ui:Seat stiffener weld size}}, 6), in the shop, and ships with the column. A warning says when the nuts beside it have too little room.
- {{ui:Bolts from the angles' heel}} sets every bolt's distance from its angle's heel, in both legs of both angles. The bolts in the beam's flanges are as far apart as at the column, or less on a narrow flange.
- The beam keeps its gap to the column. The angles ship with the column, and the beam gets two holes in each flange.
- It works at a column's flange or web, and at a girder where the whole beam fits between the girder's flanges and is not coped. Warnings: an edge distance too small in either angle, a gauge that does not fit the beam's or the column's flange, and angles too long between the flanges of a column's web.
- {{ui:Slotted holes in the legs on the beam, length}} slots the seat's and the top angle's holes along the beam, so its length can be taken up on site. 0 = round; the beam's holes stay round.
- Site details call it a seated connection. DetailCraft does not size the seat or its stiffener (no check of the seat's bending, the stiffener or the beam's web).

## A beam at an angle in plan: bent plates

Where a level beam meets its support at an angle in plan, up to 45°, {{ui:Made of}} starts at {{ui:Bent plates}}: plates are bent to fit instead of rolled angles.

- {{ui:Bent plate, thickness}}, {{ui:Inside radius of the bend}} (0 = one and a half times the thickness) and {{ui:Leg on the support}} give the plate. With one plate, {{ui:On which side of the web}} says where it goes.
- {{ui:The beam's end}}: {{ui:Cut square}} stops where the beam's nearest flange corner clears the support, so the web's bolts stand farther out. {{ui:Cut along the support}} lets them be nearer.
- The part drawing shows the plate flat, with its bend line, its angle and its radius, and the bent side view. The hole places are given on the flat plate.
- The beam's assembly drawing shows the plates bent, as they stand, and its length over all goes to their tips.
- Welded to the beam's web, the weld runs only where the plate lies on the web, from the beam's end on. Where too little of the plate reaches the web, a problem says how far to move it.
- A plate bent on the closed side leaves little room for a wrench. Run [Constructability](topic:constructability).
- IFC files carry the bent plate, but the IFC import does not read it back.

## At a rectangular tube column

A closed tube has no way in for the nuts. In {{ui:To the support}} choose:

- {{ui:Welded on site}}: the angles are bolted or welded to the beam in the shop, and welded to the column on site.
- {{ui:Welded in the shop, web bolted on site}}: the angles are welded to the column, and the beam is bolted to them on site. With two angles the beam comes down between them, so its bottom flange must be coped, or use one angle.

The angles and their welds must fit on the flat of the wall. Both ways also work at I-shapes. A round tube is refused.

## A tee instead of angles

Choose {{ui:Tees}} in the {{ui:Connect}} group's {{ui:More}} menu. A tee ({{ui:Tee}}, for example WT5x22.5) has its stem on one side of the beam's web and its flange on the support: bolted at a column or a girder, welded at a rectangular tube. The beam meets its support square in plan and stops 32 mm from it, clear of the tee's flange and the curve at its stem; a warning says when a gap you type is too small. Across a web from another beam's tee, a new tee takes the same side of the web, so that both share their bolts.

## Good to know

- The angles ship with the beam: they are in its assembly, its drawing and its weight; welded to the support in the shop, they are in the support's instead. Their part marks start with a, and the two of a pair are the same piece. The [cut list](topic:cut-list) cuts them from bars.
- The bolts on the beam are marked as fitted in the shop on the assembly drawing and are left out of the site bolts on the [field connection sheets](topic:drawings).
- Welded to the column, each angle gets one fillet down the outer edge of its leg. Its length is the angle's and a short return at each end, as long as the weld's size; the returns are not drawn. The field connection sheet shows a site weld with its flag.
- No erection bolts are added to a joint welded on site: say on site how the beam is held while it is welded.
- Where two beams meet the two faces of one column web, weld both joints to the column, or bolt both through the same holes. With one welded and one bolted, the bolts through the column web can run into the welded angle, which has no holes for them; the clash check reports it.
- A warning says when there is no room for the fillet beside the angle on the column's flange or web, or when the angle reaches past the end of the column. It also says when the angle is shorter than four times the size of its fillet. The size of the fillet is checked by [Constructability](topic:constructability).
- In the [frame analysis](topic:frame-analysis) the beam end is pinned, as with a shear tab.
- DetailCraft does not check strength, and the EN connection check does not cover clip angles. Warnings use the project code's minimums for edge distances and pitch, AISC 360-22 or EN 1993-1-8 ([Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)), and say when a bolt line is too near the angle's heel, or the angles do not fit the beam or the column.
- Bolts on both legs sit at the same heights. Run [Constructability](topic:constructability) to see whether a wrench reaches them, and move a bolt line if it does not.
- Two beams on opposite sides of a web with the same bolt lines share their bolts: one longer bolt goes through both, and it is listed once. The first beam must stay safely held while the second one is set: agree with the erector how, for example with one bolt line apart from the other's. At a column's web, and over a column, a warning asks for it when the two joints share **every** bolt: give one of them bolts of its own (OSHA 29 CFR 1926.756(c)). One row more or one row fewer does it if you also change its {{ui:Bolt group raised by}} by half the row spacing, so that the other rows still line up; two rows more need no change of height; a seat does it too. Bolts that miss each other by little are a problem in the list, and so are two bolt grades or two hole sizes for the shared bolts: until you give both joints the same, the lists have the first joint's grade and the web gets one hole of the smaller size.
