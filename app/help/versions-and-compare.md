---
title: Keep versions, compare and merge
summary: Keep the model as it is today under a name, see what changed since, what to issue again, bring back pieces, and merge the copies of two people.
section: tasks
order: 50
keywords: version, versions, compare, comparison, difference, diff, what changed, revision, bring back, restore, undo, older, backup, merge, two copies, colleague, three-way, conflict, reissue, weight difference
---

The {{ui:Compare}} tab under the view answers three questions: what is not the same as before, what has to be issued again because of it, and how to go back.

## Keep a version

1. Open the {{ui:Compare}} tab and choose {{ui:Keep a version…}}.
2. Give it a name, such as "Issued for approval", and a note if you like.
3. Save the model. The versions are inside its own `.detailcraft` file.

Tick {{ui:Keep one each time drawings are issued}} to have it done by itself at every issue. That is a setting of this browser.

- {{ui:Look at it}} shows the version in 3D, only to look at. The model does not change.
- {{ui:Open as a copy}} opens it as another model. {{ui:Save as a file}} writes it to a file of its own.
- A file holds at most 100 versions and 20 MB of them, so that saving stays quick. A frame of 4,700 members takes about 0.2 to 0.6 MB a version.
- A version has the steel, connections, footings, stairs, concrete, grids, levels, phases, mark rules, and the notes and dimension changes on the drawings. It does not have the issue records, pictures, backgrounds, reference models, clash results or issues with other trades.
- {{ui:Save for 0.10}} leaves the versions out and says so. In a live session, a large version does not go to the others.

## See what changed

Choose {{ui:Compare}} beside a version, or {{ui:Compare with a file…}} for another file of the model.

- Pieces are paired by their number in the model. When the files are not copies of one model, or a number is another one, pieces are paired by place and shape. The tab says which way was used, and how many to check.
- If the whole model was moved, that is said once and not of each piece.
- The list goes assembly by assembly. Each line says what is not the same: section, material, length, place, rotation, holes, cuts, welds, bolts, numbers of a connection, marks, phase.
- Show only what {{ui:Changes a shop drawing}}, {{ui:Changes the erection}} or {{ui:Changes the weight}}, one kind of thing, one kind of change, or a mark you type.
- {{ui:One over the other}} colors the pieces in the view: green added, red taken out, amber moved, purple changed. The edges show where a piece was. {{ui:Side by side}} puts the version from before beside the model. Click a colored piece to find its line, or {{ui:Show}} in a line to go to the piece.
- {{ui:Weight}} has the difference by section, as the parts list counts it: holes and copes not taken off, without bolts and weld metal.

The comparison is not run again by itself. After a change the tab says so: press {{ui:Compare again}}.

## See what was already made

When the [production](topic:production) of the model is kept, the list also says, for each assembly that changed, how far it is in the shop and which truck took it:

- It was made before the piece changed: the steel has to be checked.
- The steel is right, but the mark painted on it is another one.
- The steel is as the model has it now, or was checked after the change.
- The piece is gone from the model, or is welded to another one now.

{{ui:Already cut or further}} in the first list shows only those. The PDF, Excel and CSV reports have it in a column of their own. What to do with each piece is decided in the {{ui:To check}} list of the {{ui:Production}} tab.

Only drawn or issued does not count as made.

## See what to issue again

{{ui:To issue again}} lists the drawings, NC files and lists that are not the same, with the revision each drawing was last issued at.

**Look at the marks.** After a change, a mark can name another piece: the tab says "b2 is another piece now; the one with this shape was b1". A cut file or a print with that mark in the shop is wrong from then on. Marks that were issued with revisions are kept, so this happens to those that were not.

A part or an assembly drawing is listed when its own piece, its marks or its quantity changed. Plans, elevations, the anchor plan and site details are listed when steel on them changed: look at them before you issue.

{{ui:What changed since it was issued}} needs no version. It takes every issued drawing, and says if its pieces are as they were at its last issue. The table names the marks that changed. Pieces that were added since are not on that list.

The report as PDF, Excel or CSV has the lines the filters show, and all of the other tables.

## Bring back

- **All of it:** {{ui:Bring back…}} beside the version. {{ui:Keep today as a version, then bring back}} is the safe way. The issue records and what a version does not hold stay as they are today. So do the shop status, the lots and the truck loads.
- **Some pieces:** compare with the version, tick the lines, and choose {{ui:Bring back the picked}}. A piece that was added since goes away. Before it is done you see what else has to come, such as the beam of a connection, which connections go or do not come, and new problems.

Either is one undo step. Structures from a form, rails and ladders only come back with the whole version.

Before a version or a piece comes back, you are told which pieces were already made and are not what the model will have, and which are right again. The first go to the {{ui:To check}} list. A piece that comes back has the status it had.

## Merge the copies of two people

Two people took the same file and each worked on it. One opens their own copy and chooses {{ui:Merge a colleague’s copy…}}.

1. Pick the colleague's file. It has to be a copy of the same model; otherwise the merge is refused.
2. If both have a version in common, that is the start. If not, give the file both of you started from. Without a start nobody can tell a piece one added from a piece the other deleted.
3. What only one of you changed is taken by itself. What you do not agree on is listed, one by one: both changed it, one deleted what the other changed, two connections at one end, a piece you both modeled. Concrete elements, loose bars, grid lines and levels are looked at one by one too.
4. Decide each. A piece is taken whole from one copy: the length of one and the holes of the other are not mixed.
5. {{ui:Keep mine as a version, then merge}}, then look at the problems and run the [clash check](topic:clash-check).

New pieces of both copies may have the same internal number, which nobody sees. Then both stay, and those of the colleague's copy get another number, with their joints, welds, notes and records. The tab says how many. Marks do not change by it.

The shop status of both copies goes in. When both changed the status of the same pieces and the order matters, such as cut in one and taken back in the other, you are asked whose word is the last. A truck load or a lot that both changed is taken whole from one. If one piece is then on two trucks, you are asked on which it went.

To work on one model at the same time, see [Detail one structure together, live](topic:work-live).

If one copy sent pieces to production and the other changed them, it asks whether they stay as they were sent or a revision is opened. If both sent the same pieces, you say which sending they belong to; the other keeps its files and says so ([Send to production](topic:send-to-production)).

## Versions on the shop's server

In a project on [the shop's server](topic:shop-server), {{ui:Versions on the shop's server}} lists those the server kept by itself. {{ui:Compare}} beside one compares the model with it, and from there you can bring back some pieces. {{ui:Compare}} in the project's page does the same.

## What it does not do

- It does not compare the drawings line by line, only the steel they show.
- Concrete is told element by element, not bar by bar.
- It does not say who made a change. On the shop's server, {{ui:Changes}} in the project's page does.
