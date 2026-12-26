---
title: Anchor a tank: rods and chairs
summary: Anchor rods and the chairs that hold the shell of a tank to them: sizes from the pull of the wind or the earthquake, each step with its clause, an anchor plan to set the rods and make the chairs, and a sample tank worked from start to end.
section: tasks
order: 41
keywords: tank anchor, anchor rod, anchor bolt, anchor chair, bolt chair, anchorage, uplift, overturning, anchor plan, bolt circle, projection, embedment, f1554, api 650, aisi, sample tank, example, earthquake, wind, holding down
---

A tank that is empty in the wind, or full in an earthquake, may tip or lift its edge. Then **anchor rods** hold it to the foundation, and a **chair** welded to the shell passes the pull from each rod to the shell. The [tank form](topic:tanks) makes both: rods, top plates, side plates, plate washers and welds, with their marks, weights, cutting shapes and an anchor plan.

Nothing is put in unasked. When a tank needs anchors and has none, the form says so and offers {{ui:Add anchors and chairs}}.

## The sample tank

Choose {{ui:Sample tank}} in the {{ui:File}} group, or the button on the empty screen. It is a small water tank with anchors, a manhole and two nozzles, worked below. **All its data are made up**, and it says EXAMPLE where a name or a document is asked: do not use its figures for a real tank.

| What | In the sample |
|---|---|
| Tank | 6000 mm inside, 9600 mm high, full of water to the top |
| Courses, from the bottom | four of 2400 mm: 8, 8, 6 and 6 mm, A36 |
| Bottom | butt-welded, 8 mm, A36 |
| Roof | one that carries itself, 2500 kg; not modeled |
| Openings | a manhole of 600 mm, M1, at 60°; an outlet of NPS 4, N1, at 140°, and an inlet of NPS 3 near the top, N2, at 225° |
| Standard | API 650, 13th edition |
| Earthquake | SS = 1.0 g, S1 = 0.4 g, TL = 4 s, soil D, use group I |

## The sample, worked from start to end

To see it in the program, choose {{ui:From a form}} and {{ui:Open its form}}.

**1. Does it need anchors?** The earthquake pushes the bottom of the shell with 451 kN and turns it with 1952 kN m. The measure of overturning is J = 3.95. A tank with no anchors may have 1.54 at most (E.6.2.1.1), so this one needs them.

**2. How many?** The standard asks for at least 4, no more than 3 m apart along the shell. Here that is 7. All together they hold 1194 kN: 171 kN each with 7. A designer rarely stops there: a number that divides by 4 is easier to set out, and more rods make smaller chairs. The program gives these:

| Rods | Diameter | Pull on each | What each chair has to hold | Height of the chair |
|---|---|---|---|---|
| 8 | 1-1/2 in. | 149 kN | 207 kN | 435 mm |
| **12** | **1-1/4 in.** | **99.5 kN** | **142 kN** | **365 mm** |
| 16 | 1-1/8 in. | 74.6 kN | 111 kN | 305 mm |

The sample has **12 rods of 1-1/4 in.**, one every 30°. With 8, the first course of only 8 mm needs a chair almost half as high again as the usual start of 305 mm. With 16, the chairs are the smallest, but there are four more to make, weld and set. With the number and the diameter left blank, the form chooses 12 too.

**3. The rod.** F1554 Gr 36, with 573.9 mm² at the root of its thread. 99,515 N / 573.9 mm² = 173.4 MPa; 198.4 MPa is allowed for an earthquake, 0.8 of its yield (table 5.20).

**4. What the chair has to hold.** The rod must yield before the chair gives way: the yield of the rod, 248 MPa x 573.9 mm² = 142 kN, or three times its pull, 299 kN, whichever is less (5.12.13). It is 142 kN.

**5. The chair**, by the method of AISI that API 650 names:

| Part | Size | Stress | Allowed |
|---|---|---|---|
| Top plate | 125 x 130 mm, 7/8 in. thick, hole of 38 mm | 154.4 MPa | 172.4 MPa |
| Side plates | 5/8 in., 60 mm apart, 120 mm wide at the top and 47 mm at the foot | 107.3 MPa | 172.4 MPa |
| Shell over the chair | first course, 8 mm | 201.5 MPa | 208.3 MPa |
| Fillet to the shell and the bottom | 6 mm | needs 2.8 mm | 6 mm is the least |

The shell is the tightest, at 97 %. That is why the chair is 365 mm high and not 305.

**6. Where they go.** The rod stands 82 mm from the outside of the shell, on a circle of 6180 mm. The first one is at 15°, so that every chair clears the seams: the nearest one is 383 mm away.

**7. The rod, whole.** 100 mm over the top plate for the washer and two nuts, 365 mm of chair, 8 mm of bottom, 25 mm of grout and 600 mm in the concrete: 1098 mm.

**8. What is left.** Every check of the rods and chairs complies. These read **not checked** and are for the engineer: the concrete, the 600 mm of embedment and the foundation; the plate washer; how the shell grows with liquid and heat; pressure inside; the wind, which nobody gave; and the top angle, which comes from the design of the roof. The tank is full to the top, and the form says that 450 mm free is recommended for the wave.

**9. The openings.** The sample has a [manhole and two nozzles](topic:tanks#manholes-nozzles-and-couplings) that stand clear of the chairs: the pad of M1 is 177 mm from the nearest one, and that of N1 is 36 mm. The program gives those distances and API 650 asks for none; look whether the nut can be turned there. M1 weighs 60 kg in its cover alone, so it needs a hinge or a davit, which is not made here.

## Put anchors in your tank

1. Give the tank its [wind](topic:tanks#the-wind) or its [earthquake](topic:tanks#the-earthquake), or type {{ui:Pull on each anchor, if somebody gives it (kN; blank: from wind and earthquake)}} with what it is of. It takes the place of the calculated pull of that same load; the other load is still checked. If it is less than the calculated one, the form says both figures.
2. Press {{ui:Add anchors and chairs}}, or open {{ui:Anchor rods and chairs}} and choose {{ui:Yes}}. The tank needs a bottom, or annular plates, that stands out past the shell.
3. Give the steel of the rods and, from the engineer, {{ui:Embedment in the concrete, given by the engineer (mm)}}, the grout and the end in the concrete. Give the thread too, if somebody has: the program does not work it out, and the anchor plan says when it is missing. Say who gave them and in which document.
4. Leave the sizes blank and the form works them out. What you type is never changed: when it does not comply, the form says what, by how much and what to do.
5. Look at the list of sizes and checks, and press {{ui:Make it}}.

## What the form works out

- **Number and diameter:** the fewest rods, in fours, that hold with a chair near its usual size. Rods start at 1 in., the least of API 650 after corrosion.
- **Shell to rod:** the most of what the nut needs, what API 650 asks (5.12.4) and what clears the bottom.
- **Height:** from 305 mm (12 in.), up to three times the width of the top plate. It grows until the shell holds, and stays under the first level seam and under a stiffening ring.
- **Plates and welds:** from the pull, in inch thicknesses. The fillets are never less than AISC 360 asks for their plates (table J2.4). With a steel of the chairs that yields under 36 ksi, less stress is allowed in its plates; with one whose strength the program does not know, they read not checked.
- **Angle of the first one:** clear of the upright seams and of those of the bottom or the annular plates. If you type one that brings a chair near a seam, the form says it.

Wind and earthquake are never added: each is checked with its own limits.

## The anchor plan

`TK-1.6` comes with the [other sheets of the tank](topic:tanks#the-sheets-of-the-tank):

- the **plan** with the angle of every rod, the circle, the distance between rods and 0°, to set the template;
- the **chair** in section and from the front, with its sizes, its welds, the projection of the rod and the top of concrete;
- the list of rods, plates and washers, who gave the pull and the embedment, and what was not checked.

The rods are cast before the tank arrives: agree on this sheet with whoever pours the concrete. The nuts are only made snug, with the tank full of test water, and then locked with the second nut (5.12.12).

## Limits

:::warning
This is an aid, not an approval. The concrete, the embedment and the foundation are **never checked here**. The responsible engineer has to review the anchorage.
:::

- Only API 650, 13th edition, is calculated. With AWWA D100-21, the 10th edition or no standard, the rods and chairs are made with sizes to start with, and read not checked.
- If a wind or an earthquake was given but lacks data, its pull reads not checked, and what the anchors comply with is only the rest.
- With an earthquake, rods held only by a hook do not comply (E.6.2.1.2).
- Not made: a ring that joins all the chairs, straps, slotted holes, rods moved one by one, and the plate or nut at the end of the rod in the concrete, which is only written.
- The fillet between the top plate and the side plates takes the least size for its plates; its strength is not calculated.
- Mirrored, the steel leaves the form, as with any tank.
- A project with these anchors needs this version of the program. {{ui:Save for 0.10}} cannot take a tank.
