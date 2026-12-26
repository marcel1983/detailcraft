---
title: Lists in your own format
summary: Make a material, purchase, shop, shipping, bolt or weld list with your own columns, order, totals and page, see it with the open model, and save it as PDF, spreadsheet or CSV.
section: tasks
order: 48
keywords: report, reports, own report, custom report, template, list, columns, filter, group, subtotal, total, sort, formula, computed column, purchase list, shop list, check boxes, shipping list, bolt list, weld list, inspector, weight summary, pounds, feet, spreadsheet, pdf, csv, logo, signature
---

{{ui:Own reports}} makes a list the way your shop wants it. Choose {{ui:Own reports…}} in the {{ui:Output}} group's {{ui:More}} menu, or {{ui:Own reports}} beside {{ui:Excel, every list}} in the tabs of the lists.

The figures are those of the usual lists: the same pieces, marks, lengths and weights. A format says only which of them are shown and how.

## Use a ready format

The formats are at the left and the list is at the right, as it will be printed, with the open model. Under {{ui:Ready to use}} there are fifteen: material list, purchase list with stock lengths, shop list with places to tick, shipping list by truck, bolt list by joint, weld list for the inspector, weights, plates, saw list, stairs, concrete bars, production by lot, changes between versions and site bolts by joint.

1. Press a format and look at the list.
2. Press {{ui:Save PDF}}, {{ui:Save Excel}} or {{ui:Save CSV}}.

- In Excel the numbers are numbers, the subtotals and the total are formulas, and the heading stays in sight. Lengths in feet and inches go in as decimal inches.
- The purchase list and the saw list use the stock lengths of the [cut list](topic:cut-list). A piece longer than any stock is named under the list.
- The list of changes needs a comparison open in the {{ui:Compare}} tab.

## Make your own

1. Press a format that is near what you want, then {{ui:Copy and change}}. The ready ones stay as they are.
2. Change it in the five parts below. The list at the right follows.
3. Press {{ui:Save the format}}.

- {{ui:What it lists, language, units}}: parts, assemblies, bolts, welds, plates, bars to buy, bars, cuts, concrete bars or changes; the language of the headings; millimeters or feet and inches, kilograms or pounds.
- {{ui:Columns}}: add, take out and move them. Type another heading over the usual one. The button with the sliders gives the width, the side, the unit, the decimals and whether it is added up. There are columns to tick, to write in and to number the lines.
- {{ui:Which lines: filters}}: such as profile contains W12; W16, or length more than 6000. A filter without a value does not count. Numbers are compared as the list shows them, in its unit and with its decimals. Type 6000 or 6000.5, with no comma for thousands. With a type, a phase or an article you can choose several.
- {{ui:Groups, order and totals}}: up to three groups, such as phase, lot, truck, joint or drawing, each with its subtotal and on a new page if you want.
- {{ui:Page, heading, notes and signatures}}: paper, size of the text, logo, heading, foot, a note and up to four lines to sign. {{ui:Logo and project data…}} opens [Title blocks](topic:drawings#use-your-offices-title-block), where the logo and the project's data are kept.

Lines that say the same in every column are put together, and their count and weight are added. {{ui:A line for every single piece}} keeps them apart.

## A computed column

Choose {{ui:Computed}} in {{ui:Add column}} and write a formula. Columns go in square brackets, and {{ui:Put a column in the formula…}} writes them for you.

- `[Weight] * 1.05` adds 5 percent.
- `roundup([Count] * 1.1; 0)` adds 10 percent and rounds up.

There are + − * /, brackets, `round`, `roundup`, `min` and `max`. Write decimals with a point and part the numbers in brackets with a semicolon. A formula reads the numbers in the units of the list, before they are rounded. A line without one of the values stays empty, and a message says how many.

## Keep it and give it to others

- **In this browser**: for you, in every model you open.
- {{ui:Put in the model}}: everyone who opens the model has it, also on the [shop's server](topic:shop-server), where adding or changing one needs the right to detail. Older versions of the program cannot open a model that has formats in it.
- {{ui:Save as a file}} and {{ui:Read a file}}: to give it to somebody else. What the program cannot use in a file is left out, and it says how much.

A list with many columns may not fit the paper. The program says how many millimeters it needs: take a column out, or choose larger paper or smaller text. A list of more than 1000 pages is not saved as PDF: save it in Excel or CSV, or use filters.

## See also

- [Marks and the bill of materials](topic:marks-and-bom)
- [Follow production](topic:production)
- [Open, save and export files](topic:files#exports)
