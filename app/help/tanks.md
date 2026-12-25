---
title: Make a tank from a form
summary: Give the diameter, the courses and the sheet you buy, and get the shell of a welded steel tank as rolled plates with staggered seams, welds, weights and capacity; also its bottom, annular plates, top angle and stiffening rings. With a standard chosen, the thicknesses you leave blank are calculated.
section: tasks
order: 41
keywords: tank, storage tank, water tank, shell, course, ring, shell plate, api 650, awwa d100, shell thickness, stagger, vertical joint, horizontal joint, capacity, volume, corrosion allowance, water test, tank bottom, annular plate, sketch plate, top angle, curb angle, wind girder, stiffening ring, fillet weld, rolled plate
---

{{ui:From a form}} in the {{ui:Place}} group makes the **shell** of a welded tank that stands upright: courses of rolled plate, one over the other, each with its own height, thickness and steel. What it makes is ordinary steel, numbered, drawn and listed like any other [rolled plate](topic:rolled-and-twisted-plates).

It also makes the **bottom**, the **annular plates** under the shell, the **angle at the top** and **stiffening rings**. The roof, openings, ladders and the sheets of the tank as a whole are not built yet.

## Make one

1. Press {{ui:From a form}} and {{ui:New tank}}.
2. Choose the {{ui:Standard}}, or none. With a standard, give the specific gravity of the liquid and the corrosion allowance (0 when there is none).
3. Give the diameter and say where it is measured.
4. Give the courses, **from the bottom**: heights such as `4x1800` and thicknesses such as `8 6 6 6`, or in inches `5/16" 1/4"`. Put spaces between the values and a point in a decimal: `6,35` is refused, because it can be read in two ways. One value stands for every course. Leave the thicknesses blank, or write `-` for one course, and the form takes the plate it calculates.
5. Give the sheet you buy and what is trimmed off its ends and sides.
6. Look at the picture, the table and the lines under it, and press {{ui:Make it}}.

A course's height goes from the middle of one level seam to the middle of the next. The gap between plates comes off the plates.

## Plates and seams

- Every course has the same number of plates: the fewest that fit in the sheet after the trim, or the number you type. The plates of a course are all one mark.
- The seams of every second course are moved half a plate, or the distance you type. When they come closer than API 650 (3.1.5.2) asks for, 5 times the thicker plate, the form says so. AWWA D100 lets them be in line.
- Courses of different thickness share one middle line. When two differ by more than 3 mm the form says so: the taper of the thicker edge is not drawn.
- The height of a course goes across the sheet. When a course is higher than the sheet is wide after the trim, the form says how much is missing. Its plates may still go in standing along the sheet, but every course would then have that many plates: when that takes more of them, the form gives the number and makes the tank only if you type it.
- Upright and level seams have their own gap, bevel and land. {{ui:Put together in the shop}} says which welds are made on site.

## The thickness

With API 650 (10th edition, 1998, with addenda to 2003) or ANSI/AWWA D100-21, the form calculates what each course needs for the liquid, the water test when the standard has one, corrosion and the least thickness. The table shows it beside your plate, with what governs.

- A course you left blank takes the next plate in {{ui:Thicknesses you can buy (mm; blank: 3/16 to 1/2 in.)}}. The table marks it as calculated and a line says which plates were taken.
- A plate you typed is never changed. When it is too thin, the form says by how much and makes the tank as you typed it.
- For a steel the program does not know, type its name, yield and tensile strength. A name it has nowhere is told in the form: nobody checked it.
- Without a standard nothing is calculated, and the form says that nobody checked the thicknesses.

:::warning
This is an aid, not an approval. Wind, earthquake, pressure or vacuum, openings, foundation and more are **not checked**: the form lists them each time. The API 650 edition is an old one. The responsible engineer decides whether it may be used, and has to review the tank.
:::

## Bottom, annular plates, top angle and rings

Each is made only when you ask for it.

- **Bottom.** One round plate, when it comes out of the sheet, or rows of plates butt-welded to each other. The form lays the rows out so that the places where three plates meet are 300 mm or more from each other and from the edge, and says it when that cannot be done.
- **Annular plates** go under the shell, as few as the sheet allows, with their joints as far as possible from the upright seams. The bottom lies on them and is welded round its edge. When a seam of the bottom ends at one of their joints, the form gives a direction of the rows that avoids it.
- **Shell-to-bottom weld.** A fillet on each side. Blank, it takes the least size of the standard: API 650 (3.1.5.7) or AWWA D100 (8.7).
- **Top angle.** Outside or inside the shell, welded over the edge of the shell and along its toe.
- **Stiffening rings.** All of one angle, outside the shell, at the heights you give. A ring over a level seam, or one that runs into another piece, is refused.

With a standard, thicknesses and widths left blank come from the calculation, and a line lists what was taken. What you type is kept; when it is less than the standard asks, the form says so. Without a standard you have to type them.

The strength of these welds, of the top angle and of the rings against wind is **not checked**. The Problems panel may say that the fillet round the bottom is over the maximum of AISC 360: the tank standards ask there for a fillet as large as the plate is thick.

**Not made yet:** lapped bottoms, backing strips, a bottom with a slope or a sump, a top angle butt-welded on the edge of the shell, and rings of other sections.

## Weight and capacity

The form gives the weight of each course and the capacity inside the shell to its top, taken with each course's own thickness. Say that the liquid reaches an overflow or a level given by the engineer and you get the capacity to that level and the free height above it.

## Good to know

- Up to 20 courses, 24 plates round each and 30 m across. A model holds at most 500 rolled plates.
- Change it later like any other form: select a plate and press {{ui:Open its form}}. See [Change it later](topic:forms#change-it-later). Mirrored, the steel leaves the form.
- A project with a tank cannot be opened by an older version of the program.
