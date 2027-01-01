---
title: DetailCraft settings
summary: Start new members as US or European shapes, set how far Duplicate moves a copy, choose whether copies bring their connections, and show or hide bolts in the 3D view.
section: reference
order: 5
keywords: settings, preferences, sheet size, paper size, drawings, options, steel, aisc, en, european, us shapes, metric shapes, default profile, grade, s355, a992, duplicate offset, paste offset, copy connections, bolts, anchor rods, hide bolts, reset, search settings, find a setting, custom size, upright, title block, office name, address, drawn by, logo, nc files, part mark, scribing, sheet set-up, save settings, load settings, export settings, import settings, share settings, colleague, office standard
---

Open {{ui:Settings}} with the gear in the app bar or {{key:Mod+,}}. The first tab, {{ui:DetailCraft}}, holds the settings that belong to this app; {{ui:General}} holds the ones every CadCraft app shares (theme, toolbar, panels). DetailCraft's settings exist only in the app: you change them here, they take effect at once, and this browser remembers them. They are not saved in your model file.

## New members

Which profiles and grades the placing tools start with:

| Tool | US shapes (AISC), A992 | European shapes (EN), S355 |
|---|---|---|
| {{ui:Beam}} | W16x26, A992 | IPE300, S355 |
| {{ui:Column}} | W12x50, A992 | HEB200, S355 |
| {{ui:Brace}} | HSS6x6x1/4, A500 Gr C | HEA160, S355 |
| {{ui:Plate}} | A36 | S355 |

US shapes is the start. {{ui:New HSS members (US steel)}} starts them in A500 Gr C or, if that is what your supplier has, in A500 Gr B. The European choice starts braces with an HEA160; for a hollow brace pick an SHS, RHS or CHS size ([Profile catalog](topic:profile-catalog)). You can still pick any profile and grade for the next piece in the {{ui:Properties}} panel while a placing tool is on. Members already in the model keep their own profile and grade.

## Material shown first

A column and a beam have one button for steel and for concrete. Choose {{ui:Steel}} or {{ui:Concrete}} under {{ui:Material shown first}} and the button always opens with that one, and the list of pieces in the browser of the ribbon layouts starts with it. The other stays under the arrow. {{ui:Both}}, the start, shows the one you used last.

The menu styles of the classic layout keep the last one used.

## Order of the commands

Where each command is in the toolbar, in the tabs of the ribbons and in the report tabs. The commands, their keys, the words you type and the right-click menu are the same in both.

- {{ui:By workflow}}: the groups follow the work, from modeling to erection. A new user starts with this one.
- {{ui:Classic}}: the order DetailCraft had before. Newer commands are in it too, most of them under {{ui:More}} or an arrow.

If you already used DetailCraft, it stays on {{ui:Classic}} and a notice offers the new order once. The change takes effect at once, and your model, your selection and the tool in use stay as they are. {{ui:Reset DetailCraft settings}} does not change this one.

A toolbar you arranged yourself stays arranged in both orders. If you arrange it again in one of them, the buttons of the groups that only the other one has go back to their own places.

## Duplicate and paste

- **Offset (mm)**: x, y and z. {{ui:Duplicate}} ({{key:Mod+D}}) puts the copy this far from the original, and the {{ui:Paste by offset (mm, from the original)}} form starts with it. It starts at 6000, 0, 0: one 6 m bay along the numbered grids. Set it to your bay spacing, or to a level height in z to copy a floor up.
- **Copy end plates and base plates with their members** (on at the start): a connection comes along with a copy only when every member it joins is copied. Clear it to copy members and footings without their connections, for example to try a different connection on the copy.

See [Copy, paste and duplicate](topic:copy-paste).

## 3D view

**Show bolts and anchor rods** (on at the start). Clear it to hide them in the view and see the holes and plates of a busy joint. Hidden bolts cannot be clicked; click the plate to select the connection. The bill of materials, drawings and every export still include every bolt and rod.

Seen from near, a bolt has its hexagon head, its washer and its nut, sized from its diameter, and an anchor rod has its washer and nut on the base plate. They show how much room a joint leaves; the [bill of materials](topic:marks-and-bom) counts the same nuts and washers. From far off, and in a model with more than 25,000 bolts, bolts are plain cylinders so that the view moves as fast as ever.

## Corner indicator

What shows in the corner of the 3D view: **View cube** (the start; top right — click a face, edge or corner to look from there, drag it to orbit, drag its compass ring to turn the model), **Axis icon** (a small X, Y, Z marker at the bottom left that turns with the view: X red, Y green, Z blue) or **None**. Only in {{ui:3D}}; {{ui:Plan}} and {{ui:Elevation}} show neither. See [The view cube](topic:view-cube).

## Reset

{{ui:Reset DetailCraft settings}} at the bottom of the dialog puts these back to the start (US shapes, offset 6000, 0, 0, connections copied, bolts shown, your office's boxes empty and its logo removed), along with the {{ui:General}} ones.

## Drawings

**Sheet size**: the sheet drawings and shop drawings are made on: A4, A3 (the start), A2, A1, A0, ANSI B, ANSI C, ANSI D or ANSI E, landscape, and from A3 and ANSI C up also upright. The {{ui:Drawings}} and shop drawing windows have the same list.

**Custom size (mm)**: type a width and a height, or pick {{ui:Custom size (the boxes below)}} in the list, and the drawings go on that sheet. It can be 297 to 2000 mm wide and 210 to 2000 mm high: on a narrower sheet the notes and tables of the drawings do not fit, so A4 and ANSI B are not offered upright either. On an upright or tall sheet the views are laid out as on a landscape one, at the scale its width allows; the rest of the height stays free. On a long, low one it is the width that stays free. See [General-arrangement and assembly drawings](topic:drawings).

**How shop and assembly drawings are dimensioned**: chained, from one end or both, the figure height, equal spaces as one figure, and which groups are dimensioned (holes, edges of the welded parts, heights, overall). See [Choose how dimensions are made](topic:drawings#choose-how-dimensions-are-made).

**Weights on the lists and drawings**: {{ui:Gross}} (the start), {{ui:Gross and net}} or {{ui:Net}}, for the bill of materials, the weight report and the drawings' part lists. See [Weight report](topic:weight-report).

**Add approval sheets** (off at the start): the plans and elevations once more, with the section of each member instead of its mark. **List where each assembly goes** (off at the start): a table on each assembly drawing with the place of every assembly of that mark. **Cut a section at each group of plates** (off at the start): lettered sections on assembly drawings instead of the views of the two ends. See [How the dimensions are written](topic:drawings#how-the-dimensions-are-written).

## Project template

{{ui:Project template}} sets the sheet, dimensions, CAD layers, stock bars and splices for this browser, and in the open model its [dimension rules](topic:drawings#rules-by-kind-of-part-and-sheet), the drawing setup it keeps itself and the mark numbering. When issued sheets would show as changed, it asks first. {{ui:Save these settings as a template}} writes them all to a file for colleagues. A template from before there were rules leaves the model's rules alone.

## Your office

**Office name**, **Address** (three lines) and **Drawn by**: printed in the title block of general-arrangement, assembly and shop drawings. Fill in the ones you want; the others are left out. See [General-arrangement and assembly drawings](topic:drawings#put-your-office-on-the-title-block). A job number, a client and other words of one job are not settings: they go into the model ([Add a job number, a client or a field of your own](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own)).

**Logo**: a PNG or JPEG picture for the same title blocks. Choose {{ui:Choose a logo…}}, and look at the picture that then shows: that is what prints. {{ui:Remove the logo}} takes it away.

- The file may have 5 MB, and the picture 6000 pixels a side. A picture larger than a title block needs (1000 pixels a side) is made smaller, and one with very much detail smaller still, so that it takes little room in the browser. An SVG or another kind of file is refused with a message, and the logo you had stays.
- A PNG may be transparent: the paper shows through.
- It is kept in this browser. A colleague who opens your model prints their own logo or none. The model has yours only on the sheets you issue, in the [copies kept of them](topic:drawings#see-and-print-a-sheet-as-it-was-issued): whoever gets the file can see those sheets.
- It is for the program's own title blocks. A title block of your own, chosen in {{ui:Title blocks…}}, has the logo that is loaded there.

## Give your sheet set-up to a colleague

{{ui:Sheet set-up file}} puts the settings about your sheets in one small file, so that an office does not type them again on every computer.

1. Choose {{ui:Save sheet set-up}}. The file is named `DetailCraft sheet set-up.json`. Rename it if you like, and send it as you send any file.
2. On the other computer, open {{ui:Settings}}, tab {{ui:DetailCraft}}, and choose {{ui:Load sheet set-up…}}. ({{ui:Open}} is for models and does not take this file.)
3. Read the list: each setting that differs, with its value now and the value in the file. Nothing has changed yet. Choose {{ui:Use this set-up}} to take all of it, or {{ui:Cancel}}. Closing Settings is a no as well.

In the file are the sheet size, the place of the title block, how the drawings are dimensioned, the units on the drawings and lists, the layer names of the DWG and DXF files, the names of ASTM bars, the shape codes of the bending schedule, and your office's name and address.

Not in the file:

- **Drawn by**. Each person types their own, and loading a file leaves it alone.
- A title block of your own: its drawing, its logo and the data typed for it. Give your colleague [its file](topic:drawings#use-your-offices-title-block) as well.
- The [rules by kind of part](topic:drawings#rules-by-kind-of-part-and-sheet), the numbering of marks, the stock bars and the splices. {{ui:Project template}} carries those.
- The **logo**. Send the picture along, and your colleague chooses it once.
- Anything about the open model: its name, its parts, its sheet issues or the dimensions you moved on one drawing.
- The other settings of this page, such as the steel of new members, the 3D view, KISS and NC files, and the stock lengths of the cut list.

To go back, choose {{ui:Put the earlier set-up back}}. It goes back one file, and is there until you close or reload the app or reset the settings. A setting you have changed by hand since then keeps your change. To keep your own set-up for longer, save it to a file before you load another.

The office's name and address go together: a file that has them replaces all four lines, and a file without them leaves yours. A value this version does not know is left as it is on your computer and named, and an entry that is not a sheet setting is left out and counted. A file that is not a sheet set-up, or that comes from a newer version of the format, is refused and changes nothing.

Sheets are made again with the new settings, so sheets you have already issued can show as changed, as after any change to these settings by hand. When some would, DetailCraft asks first. A setting that the open project keeps itself is changed in the project, the others in this browser.

## Rebar

- **ASTM bar names**: #3 to #11, or the soft-metric #10 to #36 for the same bars.
- **Bending schedule shape codes**: DetailCraft's S, L, U; ACI 315 types; or BS 8666 shape codes. See [Rebar reference](topic:rebar-reference).

## Dragging to select

**Rectangle** (as before) or **Lasso**: a freehand line, with {{key:Space}} switching between inside, touching and fence while you drag. See [Select with a window](topic:select-and-change#select-with-a-window).

## Search the settings

Type in the **Search settings** box at the top of {{ui:Settings}} (or press {{key:Ctrl+F}} while Settings is open) to find a setting without knowing which tab or section it is in. The search looks at the setting's name, its help text and the name of the section it sits in, on both tabs. Each word you type narrows the list; a section whose own name matches shows everything in it. While you search, the list of sections steps aside and every match is shown one after the other, with folded parts that hold a match opened. If nothing matches, Settings says "No settings match". Press {{key:Esc}} to clear the box (press it again to close Settings), or pick a tab to go back to the normal view.
