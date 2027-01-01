---
title: Make shop drawings
summary: One sheet per part mark, made all at once: preview any of them and download one sheet or the whole set as a PDF on A4 to A0, ANSI B to E or a custom sheet, with holes, copes, dimensions and title block.
section: tasks
order: 110
keywords: small parts, several parts on one sheet, pack, group plates, plate sheet, shop drawing, shop drawings, all parts, batch, whole set, single part drawing, fabrication drawing, pdf, detail drawing, piece drawing, print
---

DetailCraft makes one sheet per part mark, for every beam, column, brace and plate in the model, all at once: you do not need to select them one by one. Identical pieces share a mark, so they share a sheet. The sheets are made on the spot from the model; they are not stored or edited.

## Make the whole set

1. Choose {{ui:Shop drawing}} in the {{ui:Output}} group. Nothing needs to be selected. With a part selected, the window opens on that part's sheet. In the {{ui:Properties}} panel the same button is called {{ui:Shop drawing}} for members and {{ui:Plate drawing}} for connections.
2. A preview opens, titled with the part mark, for example "Shop drawing b1". The first list next to the title holds every part mark with its profile, length and quantity: choose one to see its sheet. The second list changes the sheet size; the whole set is made again on it (see [General-arrangement and assembly drawings](topic:drawings#choose-the-sheet-size)).
3. Choose {{ui:Download all}} (the button shows the sheet count) for one PDF with a page per part mark, `<name> Shop drawings.pdf`. Each sheet says "Sheet 3 of 42" in its title block. Or choose {{ui:Download this sheet}} for the one you are looking at, `<name> <mark>.pdf`.
4. Close the preview with the × or {{key:Esc}}.

If {{ui:Shop drawing}} is grayed out, the model has no parts yet.

## Issue a part drawing

A part drawing is issued like a sheet of the drawing set ([Issue drawings and revisions](topic:drawings#issue-drawings-and-revisions)), from the bar over the preview: {{ui:Issue this sheet}}, or {{ui:Issue changed sheets}} for every part drawing changed since its last issue. The first issue is revision A, then B, C and so on.

- The title block shows the mark with its revision, for example "p5  rev B". The list of part marks says which drawings are issued and which need re-issue.
- A drawing counts as changed when what is drawn changes: a hole, a length, a cope, a dimension. The date and the sheet count do not.
- Issuing it keeps its part mark ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)).
- Its issues are in the same log as the other sheets', so they show in Issues and revisions and in the KISS file's revision field.
- {{ui:As issued}} shows and downloads each issue as it was printed ([See and print a sheet as it was issued](topic:drawings#see-and-print-a-sheet-as-it-was-issued)).

## What is on the sheet

For an I-shape:

- **Elevation**, looking at the web: the part with its copes notched, web holes as circles and flange holes as hidden (dashed) lines.
- **Top flange plan**, seen from above, when any flange has holes. Bottom-flange holes show dashed.
- **Section** through the profile.
- **Dimensions:** chained hole positions along the part plus the overall length, web hole heights, the gauge, and cope sizes.
- **Hole list:** each group of holes, for example "8 x Ø22 in the top flange".
- **Weld**, when the part has plates welded to it. When plates with one mark are welded differently, the sheet gives the weld in each assembly; a member's sheet, and that of a plate welded in two ways under one assembly mark, says that they differ.
- **Camber**, on a [beam that has it](topic:place-members#camber-a-beam): the note in capitals, and a small sketch when the sheet has room. The views show the beam straight.
- **View as rolled**, for a rolled member: its true shape with radius, chord, rise and distances to check it, on the sheet or on one of its own ([Rolled members on the drawings](topic:drawings#rolled-members-on-the-drawings)). The elevation shows the bar straight, as cut.
- **Title block:** part mark, assembly mark, profile, material, length, quantity, weight each and total, model name and date. A part used in several assemblies names each with how many go to it, for example "B1 ×6, B2 ×2"; where they do not all fit, it says how many more there are. It also carries [your office's logo, name, address and drawn by](topic:drawings#put-your-office-on-the-title-block), when you have set them.

For a channel, angle or hollow section the sheet is the same, looking at the web or the side: a tube's walls are hidden (dashed) lines, the section gives the wall thickness.

For a plate: the plate face with its holes, and its edge as the section. An end cut at an angle is drawn across the face, with how far each corner is from the end; one beveled through the thickness shows the edge that is cut back. A note gives both angles.

## Scales

The scale is picked from a list (1:1 up to 1:200) so the part fits the sheet. A long, shallow part would be too thin to read at one scale, so when the depth would come out under 30 mm on paper the depth is drawn at a larger scale than the length. The view title then says so, for example "length 1:20, depth 1:5 (not to one scale; dimensions govern)". Always read sizes from the dimensions, not by measuring the sheet.

On a small sheet such as A4, the views and notes would reach down to the title block in the corner for some parts. They are then drawn closer together: the top flange plan (or a beveled plate's list of edges) moves up, the plan gets a smaller scale when it has to, and long notes run on beside or below. The view title says the scale it is drawn at. Drawings with nothing in the way stay as they are, and so does one where you moved or hid the dimension that was in the way. A part with very many dimensions can need more room than a small sheet has: choose a larger sheet for it, or look its drawing over before you issue it.

To choose the paper or the scale of one part drawing, see [Give one sheet its own paper or scale](topic:drawings#give-one-sheet-its-own-paper-or-scale).

## Put small parts together on a sheet

Plates, angles and other short pieces can share a sheet, each in a space of its own with its mark, quantity, profile, material, weight, holes, slots, dimensions, bevels and welds.

1. In the shop drawing window choose {{ui:Small parts together…}}.
2. Choose the kinds of part, the largest size, how many go on a sheet, the smallest scale and the order. {{ui:A sheet for each material and thickness}} keeps unlike parts on different sheets. {{ui:One scale on each sheet, when it fits}} draws all the parts of a sheet at the same scale.
3. The window says how many parts go on how many sheets. Open the list under it to see which parts keep their own sheet, and why.
4. Choose {{ui:Pack}}. The new sheets, S-01, S-02 and so on, come after the others in the list. It is one Undo.

- Where each part goes is saved with the model. A new plate gets a sheet of its own until you choose {{ui:Add new parts}}, which uses the free spaces first. {{ui:Pack again}} fills the sheets afresh. It gives them back the paper and the scale of the project.
- Issued sheets are never filled again: their parts stay where they are. Parts already issued on their own sheet stay there too, unless you tick {{ui:Also parts already issued on their own sheet}}.
- A sheet is issued like any other, and its revision is the revision of every mark on it. When a mark moves to another sheet, the next revision there comes after the one it had, so a mark never has the same revision on two drawings.
- When a part changes and no longer fits its space, it gets its own sheet again. Its space then says where it is, and the bar under its sheet says why. When a part is deleted, its space stays empty.
- When one of several equal pieces is changed, the issued sheet keeps the mark it was issued with, with one piece fewer, and the changed piece gets a mark and a sheet of its own.
- A bevel is written in words, with its place marked on the plate; the sketch of the edge is only on a plate's own sheet.
- {{ui:Take apart}} gives the parts of a sheet their own sheets again. The notes, the welds changed on it and what you hid or added go with each part; the views and rows of dimensions you moved go back to their usual places. A note written in the space of a part is that part's. One held by the paper is about no part, so it goes on no sheet: {{ui:Unattached}} lists it.
- Bent plates, members rolled or with camber, tube ends with a template and outlines with more than 12 corners always keep their own sheet, and so does a part whose own sheet you changed.
## Weld symbols on a member's drawing
A beam, a column or a brace is cut and drilled first and gets its plates at the assembly, so its own drawing says little of the welds. When your shop marks out the plates from the part drawing, turn on {{ui:Weld symbols on members}} under the sheet. It is a setting of the project, saved in the model file, and it is off in a new project.
Each member with shop welds then shows:
- where each part is welded on, as a dashed outline with its mark: (N/S) on the near side, (F/S) on the far side, (B/S) on both. A part on a flange is in the flange's view when the sheet has one, else a dashed line along the flange.
- the weld symbols, the welded part's mark in the tail. Equal welds of parts with one mark have one symbol, with TYP. and how many.
- a note at the top that these welds are made at the assembly, not before cutting or drilling, and which assembly drawing has them.
One drawing stands for every piece with that mark. A weld that is not at the same place, with the same form, on all of them is left out, and the note says how many and which assembly drawings to see. At most 8 symbols are drawn, and only where they can be read: one that finds no free place beside the others is left out too. The note counts the rest. Welds made on site are not on this drawing.
Part drawings you issued before change when you turn this on or off: the window says how many, and asks first.

## Things to know

- To cut a section of the part, draw a detail larger or add a view, see [Cut a section, enlarge a detail or add a view](topic:drawings#cut-a-section-enlarge-a-detail-or-add-a-view).
- The quantity is the number of parts with that mark in the model. Marks can renumber after a change; see [Check marks and the bill of materials](topic:marks-and-bom).
- Each sheet is one part on its own, unless you [put small parts together](topic:shop-drawings#put-small-parts-together-on-a-sheet). A plate's sheet has the symbols of its welds; a member's sheet gives its weld as text. When plates with one mark are welded differently, the plate's sheet lists the welds of each assembly; a member's sheet says that they differ. Assembly drawings and general arrangement drawings are in [Drawings](topic:drawings). The sheet cannot be edited or annotated in DetailCraft. To mark it up, open the PDF in a PDF markup app such as MarkupCraft.
- Each sheet is one part on its own. A plate's sheet has the symbols of its welds; a member's sheet gives its weld as text, and has the symbols too when you turn them on ([Weld symbols on a member's drawing](topic:shop-drawings#weld-symbols-on-a-members-drawing)). When plates with one mark are welded differently, the plate's sheet lists the welds of each assembly; a member's sheet says that they differ. Assembly drawings and general arrangement drawings are in [Drawings](topic:drawings). Dimensions, marks, weld symbols and views can be moved or hidden by hand ([Move or hide marks, weld symbols and views](topic:drawings#move-or-hide-marks-weld-symbols-and-views)); the model's figures cannot be typed over. To mark the sheet up, open the PDF in a PDF markup app such as MarkupCraft.
- The title block says "DetailCraft lab build — millimeters".
- Text uses the standard PDF Helvetica font. Characters outside the Western European set print as "?", and the status bar counts them.

## Print it

Open the downloaded PDF in your PDF viewer and print it at 100% (no "fit to page") on paper of the size you chose if you want the stated scales to hold. On a smaller sheet, scale it and rely on the dimensions.
