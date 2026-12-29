---
title: NC file fields
summary: What DetailCraft writes in each DSTV NC file, field by field, and how faces and coordinates are measured.
section: reference
order: 40
keywords: nc1, dstv, nc file, st block, ak, bo, header, faces, coordinates, cnc, format
---

Each `.nc1` file describes one part mark. Lines end with CR LF. Text fields carry plain ASCII; other characters become "?". A text field that starts with two asterisks, such as a model name, is written as "* *", because a line starting with two asterisks is a comment. The second line is a comment, `** DetailCraft <mark>.nc1`.

## Header (ST)

| Field | I-shape, channel | Angle | Rectangular HSS | Round HSS | Plate |
|---|---|---|---|---|---|
| Order | The model name | ← | ← | ← | ← |
| Drawing, piece | Part mark | ← | ← | ← | ← |
| Phase | The part's phase, or 1 | ← | ← | ← | ← |
| Steel quality | The material grade | ← | ← | ← | ← |
| Quantity | Number of parts with this mark | ← | ← | ← | ← |
| Profile | The profile name, for example W16x26 | ← | ← | ← | `PL<t>*<width>` |
| Profile code | I or U (channel) | L | M | RO | B |
| Length | Cut length | ← | ← | ← | Length |
| Height | Depth d | Leg | Height | Diameter | Plate width |
| Flange width | bf | Leg | Width | Diameter | 0 |
| Flange thickness | tf | t | Wall t | Wall t | 0 |
| Web thickness | tw | t | Wall t | Wall t | Plate thickness |
| Radius | Fillet radius (0 for AISC channels) | 0 | Outside corner radius | 0 | 0 |
| Weight per meter | kg/m | kg/m | kg/m | kg/m | kg/m² |
| Paint surface per meter | Outside perimeter, m²/m | ← | ← | ← | 2 (both faces, m²/m²) |
| Saw angles (4 fields) | 0 (square); an end cut at an angle: its angles in degrees | ← | ← | 0 | ← |
| Text fields (4) | Notes on rolling, bends, weld preparation and countersinks when the part has them, else `-` | ← | ← | ← | ← |

Plates follow the standard's column "for the sheets". A cold-formed C or Z has code SO, its depth, its width and its thickness, and its inside bend radius. The standard has no column for round tubes: DetailCraft writes the diameter as both height and flange width and the wall as both thicknesses.

## Outer contours (AK)

- **I-shapes and channels:** the web (v), with a notch for each cope, its inside corner rounded when the cope has a radius and its long edge sloped when the cope is cut at an angle; each flange (o and u), shortened at an end where a cope is at least as deep as the flange (a sloped cope: up to the last place where it is). The outlines of an I-shape follow an end cut at an angle.
- **Rectangular HSS:** both side walls (v and h), notched for copes, and the top and bottom walls (o and u).
- **Tees:** the stem (u) with the notch of each cope, and the flange (v), shortened where a cope is at least as deep as the flange.
- **Angles:** one rectangle per leg (v and u). Copes on angles are not written: such a part is listed as not written. An angle brace bolted to a [gusset](topic:brace-gussets) has its holes on the leg that is bolted: v for the leg along the part's u, u for the leg along its v.
- **Round HSS:** one rectangle on v, the tube seen from the front (length × diameter). With anything cut in it, the tube is [unrolled](topic:nc1-fields#slots-round-tubes-and-cold-formed-sections).
- **Plates:** one rectangle on face v, or the true contour of a plate with an outline of its own, with its cutouts as inner contours (IK).

Each contour is closed (the first point is repeated at the end) and runs counter-clockwise.

## Holes (BO)

One line per hole: face, x, y, diameter, depth 0 (through). All holes are included, the ones you typed and the ones connections made. A hole through the side walls of a rectangular HSS is written twice, once on v and once on h.

## Faces and coordinates

Each profile is placed as the standard's figure of profile positions draws it (DSTV 1998, p. 7): x along the part, Y across, Z up from the behind face, with the zero point at the outside corner. DetailCraft never mirrors a part to fit the figure.

| Face | I-shape | Channel | Angle | Rectangular HSS | Plate |
|---|---|---|---|---|---|
| v | Web, front | Web, seen from the toes' side | The leg along the part's u | Side wall at −u | The plate face |
| h | | | | Side wall at +u | |
| o | Top flange | **Bottom** flange | | Top wall | |
| u | Bottom flange | **Top** flange | The leg along the part's v | Bottom wall | |

- **x** runs along the part from its cut start.
- **I-shapes and rectangular HSS:** y on the web or side walls from the underside of the profile; y on a flange or the top and bottom walls from its edge on the behind side (the part's +u side).
- **Channels** lie on their back with the toes up, as in the standard's figure. So y on the web runs from the top flange's outside down, the top flange is face u and the bottom flange face o, and y on a flange runs from the back of the web toward the toe.
- **Angles:** y on each leg from the heel.
- **Tees:** profile code T; height d, flange width bf, flange thickness tf, web thickness tw. The stem is face u, with y from the flange's outside down; the flange is face v, with y from its edge on the behind side. Check one piece on your machine before a run.
- **Plates:** y from the plate's −u edge.

**Rectangular HSS:** a hole in the side is written on both faces, v and h, unless it goes through one wall only (a [purlin cleat](topic:purlin-cleats) on the near wall): then on that wall's face.

**Slotted holes** are BO rows with the letter l after the depth, then three numbers: the run along x, the run along y and an angle, counter-clockwise. x and y of the row are the center of the slot's first round end, not its middle, and the diameter is its width. Not every machine cuts slots: check with your shop before you send the file.

Check how your machine software reads channel faces before cutting: some programs turn channels the other way up.

## Slots, round tubes and cold-formed sections

- **Rectangular HSS with slots:** a slot at an end is a notch in the outline of each wall it cuts; a slot away from the ends is an opening (IK).
- **I-shapes with weld access holes:** the web's outline follows the inside of the flange to the end of the hole and comes back along it, with its arcs. The flanges stay whole.
- **Ends cut at an angle:** the outlines follow the cut on every section, and the header has its two angles, over the front face and over the bottom face. On a plate the slope through the thickness is an angle at the edge, as for a weld preparation. x starts at the first steel, except on an I-shape that has only this cut.
- **Round tubes with holes, slots or shaped ends** (code RO): one outline on v, the outside unrolled: x along the tube, y round it, as wide as the outside perimeter, seen from outside. The standard does not say where y = 0 is; DetailCraft puts it where nothing is cut and says it in a text line, `UNROLLED, Y=0 AT 255 DEG FROM TOP BY FRONT`: degrees round the tube from its top, by the front, like those of the saddle template. A round hole in the middle of the tube is a BO row on each side; one off the middle, or a slotted one across the tube, is an opening with its true edge.
- **Cold-formed Cs and Zs** (code SO): the section as one closed line (PR), its bends in short straight steps; no outlines (AK); holes on v (web), u and o (flanges); a plane at each cut end (SC): a point and the direction out of the steel.
- **Bend lines** (KA), when chosen: two points on the flat plate, the angle, plus toward the face you see, and the inside radius.
- **Bevels of beam and tube ends**, when chosen: on the edge in the outline, the angle, plus cut from the face you see and minus from the other, and the size left square.

## Not written

The list of what is left out, and of the parts that get no file, is in [Send NC files to the shop](topic:nc-export#what-is-not-written). A countersink's large diameter and angle are written as header text only; see [Weld edge preparation](topic:weld-preparation). The part mark (SI) and the outlines of the plates welded to an I-shape (KO) are written.
