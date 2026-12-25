---
title: Follow production
summary: Mark what is cut, welded, painted, shipped and erected, piece by piece, see it in color, make lots for the shop, and send and read a table the shop fills in.
section: tasks
order: 47
keywords: production, status, stage, progress, cut, fitted, welded, painted, inspected, shipped, received, erected, tracking, history, lot, work order, batch, shop table, csv, spreadsheet, label, tag, qr code, scan
---

The {{ui:Production}} tab keeps what has been done to each piece. A piece is one assembly on site: a beam with its plates, or a loose part. Open it with {{ui:Production…}} in the {{ui:Output}} group's {{ui:More}} menu.

To freeze what goes to the shop, with its marks, quantities, drawings, lists and NC files, press {{ui:Send to production…}} in {{ui:Sendings}} ([Send to production](topic:send-to-production)).

## Mark what is done

1. In {{ui:Status}}, tick the marks in the table, or pick the pieces in the model and choose {{ui:Picked in the model}} as {{ui:Pieces}}.
2. Choose the {{ui:Stage}}. To mark some of a mark, type {{ui:How many of each}}: 3 of 5 cut, for example. The pieces nearest the first grid line that do not have the stage yet are taken first.
3. Check the date, the person and the note, and press {{ui:Mark done}}.

{{ui:Also the stages before it}} marks the earlier ones too. {{ui:Take back}} takes a stage back. Nothing is erased: click a mark to see its history, with every date, person and note.

{{ui:Mark as issued what the drawings say}} marks as issued the pieces whose assembly drawing you have [issued](topic:drawings#issue-drawings-and-revisions).

## Your own stages

{{ui:Stages}}… opens the list: ten to start with, from {{ui:Drawn}} to {{ui:Erected}}. Rename them, change their order and color, add yours (galvanized, for example) or delete those you do not use. A stage that has something marked cannot be deleted.

## See it

- {{ui:Color the model by stage}} colors each piece by the last stage it has, with a legend. It is only for the screen: drawings and files do not change.
- {{ui:Totals by}} phase, lot or type gives pieces and weight at each stage.
- {{ui:Stage}} shows only the pieces that are at a stage, or that do not have it yet.

## When something changes after it was marked

DetailCraft does not carry a stage over in silence. These go to the {{ui:To check}} list, and to the {{ui:Problems}} tab, and are not counted as done until you decide:

| What happened | What you can say |
|---|---|
| The piece changed: another profile, length, hole or plate | {{ui:Still good}}, {{ui:Take back}}, or {{ui:Give to another piece}} |
| Its mark changed: the steel is the same, the mark painted on it is not | {{ui:Still good}} or {{ui:Take back}} |
| Its drawing was issued again with a new revision | {{ui:Still good}} or {{ui:Take back}} |
| The piece is gone from the model, or is welded to another now | {{ui:Give to another piece}} or {{ui:Take off the list}} |

{{ui:Give to another piece}} passes the steel that was made to an equal piece that has nothing done yet. You see which, and can choose another.

:::tip
Marks renumber when the model changes. Issue the drawings or press {{ui:Keep all marks}} before the shop starts ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
:::

## When you compare or go back to a version

[Comparing](topic:versions-and-compare#see-what-was-already-made) says which changed pieces were already cut, painted or shipped. Bringing back a version does not touch what is kept here: what the shop did stays done, and pieces that are other ones then go to {{ui:To check}}.

## Make lots

A lot is a group of assemblies that the shop makes together. In {{ui:Lots}}, press {{ui:New lot}}…:

- {{ui:By phase, type or area}}: phases, types, between grid lines, between levels. A piece is in an area when its middle is.
- {{ui:Those picked in the model}}: the pieces you picked.

A piece that is in another lot stays there. The tab says which pieces are in no lot, or in two. When the model changes, a lot made by a rule tells you what would come in and go out; it changes only when you press {{ui:Update by its rule}}….

Each lot has its own files:

- {{ui:Lists (Excel)}}: parts, assemblies, bolts, welds, bars to buy and cut, and plates, of this lot only. The site bolts of a joint go with the piece that is bolted on, once.
- {{ui:NC files}}: one file for each part mark, with the quantity of the lot.
- {{ui:Drawings (PDF)}}: the drawings of its marks. The quantity on a drawing is that of the whole job; the lists have the lot's.

## A table the shop can fill in

A shop without DetailCraft can keep the status in a spreadsheet.

1. In {{ui:Table and labels}}, press {{ui:Save as Excel}} or {{ui:Save as CSV}}. There is one row for each mark and one column for each stage.
2. In each stage column, the shop writes how many pieces of that mark are done **in all**, not how many more. An empty cell says nothing.
3. Press {{ui:Read a table}}… and choose the file. You see what is new and which rows are refused, and why. Nothing changes until you press {{ui:Put it in the model}}.

A row is refused when its mark is not in the model, when it says more pieces than there are, when a day cannot be read or could be two days (03/04/2026), or when the piece changed since the table was written. When the table says fewer than the model has, nothing is taken back unless you tick it.

Columns may be in any order, and a table with one row for each stage (mark, stage, quantity) is read too.

## Labels

{{ui:Labels (PDF)}} gives one label for each piece, on label paper of 100 x 50, 100 x 70 or 70 x 40 mm, or ten on a sheet. It has the mark, the piece, its weight, its lot and load, and a QR code. A code reader that works as a keyboard finds the piece when you scan the label into {{ui:Find a mark}}.

## Good to know

- Only steel is followed. Concrete, rebar and loose bolts have no stages.
- The stages are not in the IFC or NC files, and do not change a drawing's model reference.
- In a [TeamWork session](topic:work-live), everybody sees what each one marks.
- A model with stages, lots or loads is saved in file format 12, which an earlier DetailCraft cannot open. A copy saved with {{ui:Save for 0.10}} goes without them.
- Plates can be marked as cut by sheet: [Lay plates out on sheets for cutting](topic:plate-nesting#when-a-sheet-is-cut).
- What goes on each truck: [Load trucks and make shipping lists](topic:truck-loads).
