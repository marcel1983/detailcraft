---
title: Material and weight report by phase
summary: Cut lengths, counts, weights and paint areas for each phase, with its bolts and rebar, as a table, CSV or PDF.
section: tasks
order: 52
keywords: report, weight, tonnage, kg, paint, paint area, surface area, coating, cut length, material list, phase, bill of materials, csv, pdf
---

In the {{ui:Output}} group, open {{ui:More}} and choose {{ui:Weight report by phase}}, or open the {{ui:By phase}} tab under the view. It shows:

- **Summary by phase**: for each phase, the number of parts, the steel weight, the paint area, the bolts and anchor rods, and the rebar; then the totals.
- **One table per phase**: each part mark in it with its type, profile, material, cut length, count, weight each, weight, and paint area; then its bolts and anchor rods, with their nuts and washers ([Marks and the bill of materials](topic:marks-and-bom#read-the-bill-of-materials)).
- **Concrete**: the volume to order by strength and phase, and element by element, in projects with concrete whose lists of bars are written the newer way ([How much concrete to order](topic:reinforced-concrete#how-much-concrete-to-order)).

{{ui:Download CSV}} saves the same tables in one CSV file (`<name> weight report.csv`). {{ui:Excel, every list}} saves every list in one workbook. {{ui:Download PDF}} makes a report on the sheet size from [DetailCraft settings](topic:settings#drawings), with the summary first, each phase after, long tables carried over to the next page, and every page numbered. The tab and both files follow {{ui:Units on the drawings and lists}} in the settings: in feet and inches the weights are in pounds and the paint areas in square feet.

## How the figures are worked out

- **Weights** are gross, as in the bill of materials: the profile's weight per meter times the cut length. Holes and copes are not taken off, unless {{ui:Weights on the lists and drawings}} in the [settings](topic:settings#drawings) asks for net weights. Net weights take off holes (slots and countersinks too), copes, cut ends and cutouts; the bevels of groove welds are left in, and weld metal and bolts are not added. A plate with an outline of its own is weighed by its true face either way.
- **Paint area** is the outside of the section along the cut length: for an I-shape every face of the flanges and web, for a plate both faces and the edges, for a tube the outside only. The ends and the holes are not counted.
- **Rebar** is the weight of the bars of the phase's footings and of its concrete beams, columns, slabs and walls, and of the bars placed by hand in that phase. Bars read from a file are in no phase: they have a line of their own in the summary. All of it adds up to the total of the [bending schedule](topic:reinforced-concrete#bar-marks-and-the-bending-schedule). Welded mesh sheets are not in these weights: a note under the tables gives theirs, and they have [a list of their own](topic:reinforced-concrete#mesh-sheets).
- A connection's plates and bolts count in the phase of its main member. See [Phases](topic:phases).

With [marks per phase](topic:phases#marks-per-phase) on, each phase has its own marks (1-b1, 2-b1). With it off, a mark can appear in more than one phase: each phase lists the pieces it has.
