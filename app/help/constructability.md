---
title: Constructability checks
summary: Problems for the things a detailer catches by eye: a bolt a wrench cannot reach, bolts too close for the socket, fillet welds outside their size limits, welds a torch cannot reach, tubes that hold water, and beams that cannot be brought in between their supports.
section: reference
order: 30
keywords: constructability, erection clearance, swing, tight fit, play, beam between columns, wrench, socket, bolt access, tightening, weld size, fillet weld, minimum weld, maximum weld, water, vent hole, drain hole, galvanising, hollow section, problems, galvanizing
---

DetailCraft looks for six kinds of trouble that no strength check finds, and lists them in the {{ui:Problems}} panel. They are warnings and notes to look at, not errors: the model still builds.

The check runs after the picture, a little at a time, so you can go on working. Until it has ended, {{ui:Problems}} says that the model is being checked; a report made meanwhile waits for it.

## A bolt a wrench cannot reach

For every bolt, DetailCraft puts a socket over the head and over the nut. The socket is a cylinder as wide as the nut across its corners plus a wall of 4 mm, 60 mm long. If a beam web, a flange, a plate or a brace stands inside that cylinder, the problem names the connection, how many bolts, which part is in the way and how far from the bolt it is.

The bolts of frames and stairs, and those you place yourself, are looked at too. Their joints have no connection to name, so the line gives the marks of the pieces they join, the place and the level. Joints that are alike are one line that says how many bolts it is about. For these bolts DetailCraft looks along the whole socket, so a sheet of any thickness is met. For those of a connection it looks at every quarter of it, so a thin plate that lies right across, away from those four places, can be missed.

Not looked at: anchor rods, and a loose bolt that goes through only one piece, because the model does not say where its nut goes. One note gives how many of those there are.

The socket is a typical impact socket. A spanner needs less room and a bigger tool more. Ask your connected assistant to run `constructability_check` with another `socketLength` to see how the answer changes.

## Bolts too close for the socket

A socket over one bolt must not touch the head of the next. The bolts of a connection that are nearer than the socket's width plus the neighbor's head are listed with the spacing found and the spacing needed.

## Bolt spacing and edge distances

Every bolt of a connection or a stair, and every bolt you place yourself, is held to a code's smallest spacing and edge distances. Which code: the one chosen under {{ui:Design code}} in the {{ui:Analysis}} tab. With none chosen, the bolt's grade says: an ASTM name (A325, A490, A307, F1554) goes to AISC 360-22, a class such as 8.8 or 10.9 to EN 1993-1-8 Table 3.3 (edge 1.2 × hole, pitch 2.2 × hole, gauge 2.4 × hole, 1.5 × hole for slots), as before. Under EN 1993-1-8 the bolts of a stair and the ones you place yourself are measured on the finished part: 1.2 × hole to an edge (1.5 for a slot) and 2.2 × hole between centers. The model does not say which way they are loaded, so the 2.4 across the load is for you to check.

To AISC 360-22, every hole with a bolt in it is measured on the finished part, after copes, end cuts and clipped corners:

| Limit | Section |
|---|---|
| Bolts at least 2 2/3 diameters apart, center to center, and one diameter of steel between two holes or slots; under 3 diameters is a note, because 3 is preferred | J3.4 |
| Center of a hole to any edge: Table J3.4 for inch bolts, Table J3.4M for metric ones; more for an oversized hole or a slot that runs toward the edge (Tables J3.5 and J3.5M) | J3.5 |
| Under one diameter from an edge: said apart, because it needs the engineer of record's approval | J3.5, table note |
| The bolt nearest an edge at most 12 times the thickness from it, 6 in. (150 mm) at most; bolts in a row between plates at most 24 times the thinner one apart, 12 in. (300 mm) at most. For plates, angles, flanges and a tee's stem; fillers and shims are left out | J3.6 |

Each line in {{ui:Problems}} gives the part, the distance found, the limit and its section; for each part, the worst place. A metric size that the table does not have takes the next larger one's distance. The shorter spacing for bare weathering steel is not checked, because the model does not say what is painted. These are distances, not strength: bearing and tearout (J3.11) and block shear (J4) are for the engineer.

## Fillet weld sizes

AISC 360-16 Table J2.4 sets the smallest fillet weld by the thickness of the thinner part (3 mm up to 6.35 mm thick, 5 mm to 12.7, 6 mm to 19.05, 8 mm above), and J2.2b the largest along an edge of material: no bigger than the material when it is thinner than 6.35 mm, otherwise 1.6 mm less. Connections with the same size on the same thickness are listed as one problem.

The smallest size uses the thinnest part named by the weld. The largest is only for a lap, where a plate or an angle's leg lies flat on another part and the weld runs along its edge: an 8 mm weld along a 6.35 mm leg is listed. Where a part stands on another (an end plate, a base plate, a shear tab, a stiffener), the clause sets no largest size and none is listed.

## Water and vents

- An **open upper end** of a hollow section that stands upright or slopes by more than 10° lets rain in.
- A hollow section **closed at both ends** needs a vent and a drain hole; hot-dip galvanizing and the pressure of heated air both ask for one.

## Can the beam be brought in

For each level beam held at both ends, DetailCraft compares its length, with the plates and angles the shop fixes to it, with the clear distance between the faces of its two supports. The beams of one mark are one line, with the figures of the worst. Those that only lack play are one line for the whole job.

| What it finds | What to look at |
|---|---|
| The beam is longer than the room between its supports | A warning. Its length and its joints, before it is cut |
| Less than 1.5 mm of play | A note. How it will be brought in, and the tolerances. The joints put plates and angles right against the support, so this is common until you leave a gap |
| Between two beams, longer than the room when it is swung in level, measured from corner to corner | A note. It goes in only if it is forced, or with the angles of one end left loose; a beam with no angles needs another joint at one end |
| Between the webs of two columns, longer than the room less 3 mm when it is let down tilted | A note. Leaving loose the top angle of the seat or the angles of one end, where it has them, or another joint |

Between the flanges of two columns the beam can come in from the side, so only its length and its play are looked at. The same is done where its two supports are of different kinds. The corner-to-corner rules follow AISC, *Detailing for Steel Construction*, 3rd edition, pages 7-80 to 7-82. The 1.5 mm is our own figure.

This is advice about the figures of the model, not a plan to erect it. Beams that slope, are curved or meet a support at an angle are not looked at. Neither is a beam with an end that no connection holds, or other steel that stands in the way.

## Can the welder reach it

A fillet weld is made with the torch half way between the two faces it joins. For each all-round fillet weld (an end plate, a base plate, a miter plate) the check takes the member's section outline at the plate and, every 20 mm, runs a torch path out at 45° from where its nozzle (10 mm radius to start) first clears both faces, for another 30 mm. If the path meets the beam's own flange or another part, that share of the weld is listed with the part and the distance. These numbers are typical, not a standard's: ask your fabricator for the process and nozzle. Welds along two edges (a shear tab) are not located and are not checked.
