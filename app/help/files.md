---
title: Open, save and export files
summary: The DetailCraft model file, every export it writes, where the files go, and what differs by browser and connection.
section: start
order: 30
keywords: open, save, export, download, file, json, ifc, nc1, dstv, csv, pdf, zip, formats, import
---

DetailCraft has one file of its own, the model, and a set of exports. Every save and every export is a download. Nothing is uploaded, and nothing is kept on a server.

## The model file

{{ui:Close}} in the {{ui:File}} group closes the open model, asking first when there are unsaved changes; a new model (grids 1–3 × A–B, two levels) takes its place.

A DetailCraft model is saved as `<name>.detailcraft` (older versions saved `<name>.detailcraft.json`; those files open the same way and hold the same thing), where `<name>` is the model name in the {{ui:Model}} panel. It holds the grids, levels, members (with their holes and copes), connections and their settings, footings, your custom profiles, the [title block fields](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own), weld execution classes and treatments, and spot welds read from a CSV file (see [Weld list](topic:weld-list)).

Parts, marks, bolts, welds and bars are not stored: DetailCraft works them out again from the model every time it opens. That is why a model file is small.

### Save

1. Type a name in the {{ui:Name}} field at the top of the {{ui:Model}} panel.
2. Choose {{ui:Save}} in the {{ui:File}} group, or press {{key:Mod+S}}.
3. The browser downloads `<name>.detailcraft`. The status bar says "Saved … (downloaded)", and the dot at the start of the browser tab title goes away.

Each save is a new download. The browser does not overwrite the file you opened; depending on its settings it adds a number to the name, such as `Frame (1).detailcraft`, or asks where to save. Keep your own versions by renaming the downloads.

:::chromium
Chrome and Edge save to your Downloads folder unless **Ask where to save each file before downloading** is on in the browser's download settings. Turn it on if you want to pick a folder and file name each time.
:::

:::firefox
Firefox saves to your Downloads folder, or asks each time if **Always ask you where to save files** is on in its settings.
:::

:::safari
Safari saves to your Downloads folder. To change the folder, open **Safari, Settings, General, File download location**.
:::

### Open

1. Choose {{ui:Open}} in the {{ui:File}} group, or press {{key:Mod+O}}.
2. Pick a `.detailcraft` file (or an older `.detailcraft.json`).

Or drag the file from {{pick:mac=Finder|windows=File Explorer|linux=your file manager}} and drop it on the view. The view says "Drop a DetailCraft model to open it" while you drag.

If the open model has unsaved changes, DetailCraft asks first: {{ui:Cancel}}, {{ui:Discard changes}} or {{ui:Save first}}.

DetailCraft checks every field of a file before it uses it. Anything it cannot use is left out and the status bar says what, for example "2 members were not valid and left out." A model saved by a newer DetailCraft is refused with a message rather than opened half right.

### What it opens

Its own model files (`.detailcraft`, or an older `.json`, up to 400 MB) and IFC files (`.ifc`, IFC2X3, IFC4 or IFC4X3, up to 200 MB). An IFC file, opened or brought in with {{ui:Import IFC}}, becomes a new model of its beams, columns, members, plates, grids and levels, with the holes and copes cut in them and its bolts as loose bolts; a report lists what was left out. See [IFC export](topic:ifc-export#import). A DXF, DWG or PDF drawing is laid under the open model instead ([Lay a drawing under the model](topic:backgrounds)). Steel from SDNF (`.sdn`, `.sdnf`) and CIS/2 (`.stp`, `.step`, `.p21`) files goes into the open model after you have looked at it ([Send steel to other programs, and read theirs](topic:exchange-steel)), and issue files (`.bcf`, `.bcfzip`) open in the {{ui:Coordination}} tab ([Exchange issues with other trades](topic:coordination-issues)). It does not open any other detailing program's own model file; trying shows which files it opens.

## Lost work, recent files, the desktop app

- While the model has changes you have not saved, DetailCraft keeps a copy in this browser. If the tab or the browser stops before you save, the next time you open DetailCraft it asks **Recover your work?**: recover the copy, or let it go. See [Recover your work](common:recover).
- Models you opened lately are listed on the start screen when the browser lets DetailCraft open them again; click one to reopen it.
- In the desktop app, {{ui:Save}} writes the model back to the file you opened (in the browser it downloads a copy), and double-clicking a DetailCraft model or an IFC file opens it in DetailCraft.
- DetailCraft opens up to 20,000 members, 40,000 connections, 5,000 footings and 200,000 loose bolts. With a larger file it says first how much would be left out and of what, and asks: {{ui:Cancel}} keeps the open model as it is, {{ui:Open without them}} opens the rest, and {{ui:Save}} then makes a new file, so the original stays whole. A model that grows past that is named in {{ui:Problems}} and when you save it: split it in two.
- A model with more than 20,000 connections, or one that keeps a named version with that many, is saved in a newer file version. Earlier versions of DetailCraft opened 20,000 at most and would leave the rest out, so they say they cannot read it, and {{ui:Save for 0.10}} makes no copy of a model that has more now.
- A model with [groups](topic:select-and-change#groups) is saved in a newer file version too, which earlier versions of DetailCraft say they cannot read. {{ui:Save for 0.10}} keeps the pieces and leaves the groups out.
- The same goes for a model with [generic walls](topic:reinforced-concrete#generic-walls): {{ui:Save for 0.10}} leaves them out and says so. A model without them is saved as before.
- And for a model with [walls of block or brick](topic:block-walls), which {{ui:Save for 0.10}} leaves out too, with their tie-columns, their bond beams and the masonry code.

## Exports

All exports use the model name. Choose them in the {{ui:Output}} group; some are in its {{ui:More}} menu.

| Button | File | What is in it |
|---|---|---|
| {{ui:IFC}} | `<name>.ifc` | IFC 4.3 or IFC4, which you pick: storeys, grids, every steel part as a profile extrusion with its holes and copes, assemblies, bolts and anchor rods, footings and every bar. See [Export IFC](topic:ifc-export). |
| {{ui:NC files}} | `<name> NC.zip` | One DSTV `.nc1` file per part mark; {{ui:Check NC files…}} shows each one and keeps the choices of each machine. See [Send NC files to the shop](topic:nc-export). |
| {{ui:Steel for other programs…}} | `<name>.stp`, `<name>.sdn` | Solids (STEP), or the steel as SDNF or CIS/2, of the model, a phase or the selection. See [Send steel to other programs](topic:exchange-steel). |
| {{ui:Write BCF…}} | `<name>.bcfzip`, `<name>.bcf` | The issues of the {{ui:Coordination}} tab with their views, answers and pictures. See [Exchange issues with other trades](topic:coordination-issues). |
| {{ui:BOM}} | `<name> BOM.csv` | Three tables in one file: parts, assemblies, and bolts and anchor rods. See [Marks and the bill of materials](topic:marks-and-bom). |
| {{ui:Every list as an Excel workbook}} | `<name> lists.xlsx` | Every list on its own sheet, with the numbers as numbers: parts, assemblies, bolts, weights by phase, welds, cut list, plates. See [Marks and the bill of materials](topic:marks-and-bom#download-it). |
| {{ui:Own reports…}} | `<name> <format>.pdf`, `.xlsx`, `.csv` | One list with your own columns, filters, groups, totals and page. A format itself goes to others as `<format>.report.json`. See [Lists in your own format](topic:own-reports). |
| {{ui:Bending}} | `<name> bending schedule.csv` | Every bar mark in the footings. See [Footings and rebar](topic:footings-and-rebar). |
| {{ui:Shop drawing}} | `<name> <mark>.pdf` | `<name> Shop drawings.pdf` holds a sheet per part mark; {{ui:Download this sheet}} gives the one shown (A3 unless you chose another size). See [Make shop drawings](topic:shop-drawings). |
| {{ui:Drawings}} | `<name> drawings.pdf`, `<name> <sheet>.pdf`; `<name> <sheet>.dwg` or `.dxf`, several in `<name> drawings DWG.zip` (or `DXF.zip`) | The plans, elevations and assembly drawings on the sheet size you chose; DWG and DXF at full size, 1 unit = 1 mm on the paper. See [General-arrangement and assembly drawings](topic:drawings). |
| {{ui:DWG or DXF for an office…}} | `<name> drawings.dwg` or `.dxf`, `<name> <sheet>.dwg`; `<name> background.dwg` | The model at true size with the sheets as layouts, or the plans and elevations at their place, on layers you name. See [DWG or DXF for an office](topic:drawings#download-for-an-office). |
| {{ui:USD}} | `<name>.usda`, `.usdc` or `.usdz` | The steel parts as 3D objects. See [Export the steel model as USD](topic:usd). |
| {{ui:Weight report by phase}} | `<name> weight report.csv` or `.pdf` | Weights by phase; the button opens the tab it is downloaded from. See [Weight report](topic:weight-report). |
| {{ui:KISS file for fabrication software}} | `<name>.kss` | The bill of materials for a fabrication program. See [Export a KISS file](topic:kiss-export). |
| {{ui:Load drawing and list (PDF)}}, {{ui:Lists (Excel)}}, {{ui:Save as Excel}}, {{ui:Labels (PDF)}} | `<name> …pdf`, `.xlsx`, `.csv` | What the {{ui:Production}} tab makes: load drawings and shipping lists, the lists, NC files and drawings of a lot, the status table and labels. See [Follow production](topic:production) and [Load trucks](topic:truck-loads). |
| {{ui:Cutting files (DXF)}} | `<name> DXF.zip` | One DXF per plate mark at full size, with its outline and holes. |

### Notes on the CSV files

- They start with a byte-order mark so spreadsheet programs read accented characters correctly.
- A cell that starts with `=`, `+`, `-` or `@` (and is not a plain number) gets a leading apostrophe, so a spreadsheet never runs it as a formula.
- Lengths are millimeters and weights kilograms. When you choose feet and inches for the drawings, the bill of materials, the cut list and the plate list follow, with weights in pounds ([General-arrangement and assembly drawings](topic:drawings)).

### Notes on the PDF

Text in the PDF uses the standard Helvetica font. Characters it does not have (outside the Western European set) print as "?", and the status bar tells you how many.

## Units

DetailCraft works in millimeters throughout: grids, levels, coordinates, profiles, holes and every export. Profile names keep their published form (W12x50 is a US designation even though its dimensions are shown in mm). A length can also be typed in feet and inches, and it is turned into millimeters ([Select by window, move, rotate, mirror, change many](topic:select-and-change)).

## Online and offline

Opening, saving and exporting all happen in your browser, so they work the same with or without a connection once DetailCraft has loaded.

To use DetailCraft with no connection later, choose {{ui:Save for offline}} in the app bar while you are online. The button counts up ("Saving 3 of 20") and then reads {{ui:Offline ready}}. The saved copy includes the 3D graphics library (about 2.6 MB) and this help, so once it is saved the 3D view, every export and the help all work offline. Details, and what still needs a connection: [Working offline](common:offline).

:::offline
You are offline. If the app bar shows {{ui:Offline ready}}, opening, saving and exporting work as usual. If it does not, keep this tab open, do not reload it until you are back online, and save your model now.
:::

Cloud saving is not available yet. Back up your `.detailcraft` files the way you back up any other work file. More in [Where your files go](common:your-files).

## Unsaved work

Until you save, your changes are only in the open tab and in the copy this browser keeps for recovery ([Lost work, recent files, the desktop app](topic:files#lost-work-recent-files-the-desktop-app)). If you close or reload the tab with unsaved changes, the browser asks whether to leave the page; its wording is the browser's own. Save with {{key:Mod+S}} often.
