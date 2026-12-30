---
title: Coming from other detailing software
summary: How the habits of a full detailing package map to DetailCraft, and the differences that catch experienced detailers out.
section: switching
order: 10
keywords: switching, migrate, familiar, workflow, comparison, differences, numbering, components, catalog, drawings, habits
---

If you detail in Tekla Structures, most of DetailCraft will look familiar: grids, levels, profiles from a catalog, parts and assemblies, connections, numbering, NC files, IFC. The scale is very different: Tekla Structures is a full production system, and DetailCraft is a small, early browser app that does a few jobs end to end. This page tells you where your habits carry over and where they do not.

:::tip
If your hands know the ribbon of Tekla Structures, pick the {{ui:Steel ribbon}} menu style in {{ui:Settings}} › {{ui:DetailCraft}} › {{ui:Menus, keys and mouse}}: Modeling, Detailing, Edit, Drawings, Fabrication and View tabs, and the middle button pans. If you come from AutoCAD and like to type commands, {{ui:Drafting classic}} adds a command line (BEAM, COLUMN, ENDPLATE, ZOOM …). See [Menus, keys and mouse](topic:menus-keys-and-mouse).
:::

## Quick map

| You are used to | In DetailCraft |
|---|---|
| Creating grids with coordinates in a grid dialog | {{ui:Grids}} in the left panel: labels and the spacings between lines, not absolute coordinates. Numbered lines run one way, lettered lines the other. Turned, skewed and radial grids beside it, typed or taken from the lines of a drawing ([Set up grids and levels](topic:grids-and-levels)) |
| Levels as grid Z coordinates | A separate {{ui:Levels}} list, name and elevation per row, applied with {{ui:Apply levels}} |
| Picking points anywhere with snaps | The placing tools catch grid crossings, ends, middles, crossings, corners, places square to a member and distances along it, and the lines of a [background drawing](topic:backgrounds); type `@1500,0` or `@2000<45` from the last point ([Draw off the grid](topic:work-planes)) |
| Reference drawings under the model | {{ui:Drawing as a background…}}: DXF, DWG and PDF, with layers, scale, revisions compared, and lines turned into grids of any kind and members ([Lay a drawing under the model](topic:backgrounds)) |
| Reference models of other trades, and a clash check manager | {{ui:3D model of another trade…}}: IFC, STEP, OBJ and STL, with revisions compared ([Reference models](topic:reference-models)); the {{ui:Clashes}} tab checks by rules and keeps the state of each clash ([Check for clashes](topic:clash-check#check-by-rules-with-other-trades)) |
| Point clouds of laser scans, and as-built checks | {{ui:Point cloud of a laser scan…}}: LAS, LAZ, PLY, E57 and text; planes, grid lines and pipes taken from the scan, clashes against it, and how far built steel is from the model ([Laser scans](topic:point-clouds)) |
| Model history, comparison of two versions, and merge of two copies | The {{ui:Compare}} tab: versions kept with a name in the file, what changed and what to issue again, bring back all or some, and merge a copy a colleague worked on ([Keep versions, compare and merge](topic:versions-and-compare)) |
| The column, beam and plate commands | {{ui:Column}} ({{key:C}}), {{ui:Beam}} ({{key:B}}), {{ui:Brace}} ({{key:R}}), {{ui:Plate}} ({{key:P}}), {{ui:Footing}} ({{key:F}}) |
| Part properties dialog (double-click a part) | Click once: the {{ui:Properties}} panel on the right is always live; there is no dialog and no Modify or Apply button |
| Position on plane, rotation and depth settings | {{ui:Position}} (top of steel, centered or bottom on the line) and {{ui:Rotation (°)}}. No separate horizontal offsets |
| The profile catalog | A fixed list of 3,137 published sizes (AISC W, S, M, HP, C, MC, L, WT, MT, ST, HSS, Pipe; AISI C, Z; European IPE, HEA, HEB, UPN; UK UB, UC, PFC, EA, UEA, SHS, RHS, CHS and cold-formed hollow sections), plus parametric plates and your own {{ui:Custom profile}} sections |
| Material catalog | Eight grades in a list: A992, A36, A572 Gr 50, A500 Gr C, A500 Gr B, S235, S275, S355 |
| Applying a connection component and its dialog | Select the beam, choose {{ui:End plates}}. The settings appear in the {{ui:Properties}} panel. There are nine: end plates, shear tabs, clip angles, flange plates, purlin cleats, splices, gussets, miters and base plates |
| Components that make a truss, a portal frame with its roof or a spiral stair | {{ui:From a form}} makes them as ordinary steel, and its form can be opened again to change them. See [Make a truss, a portal frame or a spiral stair from a form](topic:forms) |
| Conical, rolled and twisted plates, and their flat patterns | {{ui:From a form}} makes them, with seams, nozzles, a pattern to lay out by hand and a DXF. The sheet says how exact the pattern is. See [Roll cones, tubes and twisted plates](topic:rolled-and-twisted-plates) |
| Tank components | {{ui:From a form}} makes a welded tank: shell by courses, bottom (lapped or butt-welded), annular plates, top angle, stiffening rings and [anchor rods with their chairs](topic:tank-anchors), [manholes, nozzles and couplings](topic:tanks#manholes-nozzles-and-couplings), with welds, weights, capacity, the checks for a wind and an earthquake you give, the reinforcement of the openings, a [cone roof with its rafters and column](topic:tanks#the-roof), its sheets and a calculation report. The strength of the rafters and the column is not checked, and stairs and other accessories are not built yet. See [Make a tank](topic:tanks) |
| Auto-connection, or copying a joint to similar joints | Select a connection, choose {{ui:Apply to similar (n)}} |
| Numbering with series and start numbers | {{ui:Numbering…}} in the {{ui:Bill of materials}} tab: prefix and first number by kind of piece, phase, profile, material or name, digits, and what makes two pieces equal, with the old and new marks side by side before you apply ([Set your own mark rules](topic:set-mark-rules)). There is no command to run after a change: marks update by themselves |
| Cut, fit and polygon cut tools | Copes, ends cut plumb or at an angle, and on every straight section [notches, copes at an angle in plan, openings, cuts by an outline and second flat cuts](topic:holes-and-copes#add-a-notch-an-opening-or-another-cut). Connection cut-backs are automatic |
| Bolt and hole dialogs | Holes and slotted holes are typed in by face and position; in a connection, [standard, oversize or slotted](topic:holes-and-copes#oversize-and-slotted-holes-in-connections) is one of its settings. Bolts come from connections, or one by one with {{ui:Single bolt}} |
| Reports and templates | Reports in tabs at the bottom (problems, materials, bending, weights by phase, welds, cut list and more), and CSV downloads. {{ui:Own reports…}} makes lists with your own columns, groups, totals and page ([Lists in your own format](topic:own-reports)) |
| Drawing creation and the drawing list | {{ui:Shop drawing}} makes a sheet per part mark and {{ui:Drawings}} the plans, elevations and assembly drawings, all at once from the model. You can issue them with revisions, and move, hide or add dimensions on them; nothing else on a sheet is edited |
| NC file export | {{ui:NC files}}: one DSTV file per part mark, zipped. {{ui:Check NC files…}} shows each one as it is read back, says which parts get none and why, and keeps the choices of each machine ([Check each file](topic:nc-export#check-each-file-and-choose-what-a-machine-takes)) |
| IFC export | {{ui:IFC}}: IFC 4.3 or IFC4 of the whole model, with rebar |
| SDNF, CIS/2 and STEP files | {{ui:Steel for other programs…}} writes the three, whole model, phase or selection; SDNF and CIS/2 are read too, with a table for the section names ([Send steel to other programs, and read theirs](topic:exchange-steel)) |
| BCF issues in a coordination program | {{ui:Issues with other trades (BCF)…}}: read, go to the view, answer, write back, versions 2.1 and 3.0 ([Exchange issues with other trades](topic:coordination-issues)) |
| Plate nesting in a cutting program | {{ui:Plate nesting}}: true shapes on your sheets and remnants, moved by hand if you want, with a drawing, a DXF and a cutting list of each sheet. No machine code ([Lay plates out on sheets for cutting](topic:plate-nesting)) |
| Freezing or releasing numbered parts for fabrication | {{ui:Send to production…}} freezes marks, quantities, drawings, lists and NC files of the pieces you choose, and a revision opens them again ([Send to production](topic:send-to-production)) |
| Fabrication status, lots and shipping kept in a production system | The {{ui:Production}} tab: stages by piece with history and color, lots with their own lists and NC files, truck loads with a load drawing and shipping list, and a table to send to the shop and read back ([Follow production](topic:production), [Load trucks](topic:truck-loads)) |
| Rebar in any concrete part | Footings with mats, [pedestals](topic:footings-and-rebar) and starter bars, and rectangular beams, columns, slabs and walls in the {{ui:Concrete}} tab ([Detail reinforced concrete](topic:reinforced-concrete)) |
| Model saved in a project folder, multi-user | One `.detailcraft` file on your computer. Several people can work on one model at once in a TeamWork session ([Detail one structure together, live](topic:work-live)), or on models kept on the shop's own server, with people, rights and versions ([The shop's server](topic:shop-server)) |
| Undo history | {{key:Mod+Z}} and {{key:Mod+Y}}, up to 200 steps, kept until you open or start another model |

## Differences that trip people up

### Marks change on their own

There is no numbering step to run. Marks are recalculated after every change, so they are always current, but they can also renumber: add a column and yesterday's c3 may now be c4. Issuing a drawing keeps the marks it shows, and {{ui:Keep all marks}} in the {{ui:Bill of materials}} tab keeps them all ([Keep the marks of what you issued](topic:marks-and-bom#keep-the-marks-of-what-you-issued)). Do one or the other before the BOM, NC files or shop drawings leave your office.

### Middle mouse button zooms; it does not pan

In the 3D view: left-drag turns, right-drag pans, the wheel zooms, and dragging with the middle button also zooms. Holding {{key:Ctrl}} or {{key:Mod}} while left-dragging pans too; holding {{key:Shift}} draws a selection window. The wheel zooms toward the middle of the view, not toward the pointer. There is no rotation-center pick: the model turns around the middle of the view. See [Move around the 3D view](topic:navigate-3d).

### Columns face one way by default

At rotation 0 a column's flanges face along the numbered-grid direction. Beams that run between lettered grid lines frame into the web: end plates and shear tabs go there too, but rotate those columns 90° where you want them on a flange.

### One work plane at a time

The {{ui:Elevation}} view takes any straight grid line and any plane kept with a name, and the [drawing set](topic:drawings) has an elevation for every grid line. [Work planes](topic:work-planes) are set from a level, a grid line, three points or a face, and the one in use has its name in the view bar. A plane does not follow the steel it was taken from.

### Selection, copy and move

Select several parts with {{key:Shift}}+click, a window or a lasso, or {{key:Mod+A}}, then copy, cut, paste (on a grid intersection, at a typed offset, or in place) and duplicate them, connections included ([Copy, paste and duplicate](topic:copy-paste)). Move, rotate, mirror or array the selection, and change the profile, material, position or rotation of many members at once ([Select by window, move, rotate, mirror, change many](topic:select-and-change)). Trim, extend, split and join members, and select them by several properties at once.

### Grids do not drag members along

When you move a grid line or a level with steel on it, DetailCraft asks whether the steel moves too, and shows what would move first. See [Does the steel move too?](topic:grids-and-levels#does-the-steel-move-too).

### Connections are not designed

The connections place plates, holes, bolts and welds from the numbers you give, with edge and spacing warnings (AISC 360-22 or EN 1993-1-8, [Bolt spacing and edge distances](topic:constructability#bolt-spacing-and-edge-distances)). Two things propose sizes: the {{ui:Autopilot}} counts the bolts, and an end plate that carries a moment can be sized by its own check, which lists what it changed. The checks help, for an engineer to review: connections to AISC 360-22 ([Check a connection to AISC 360](topic:connection-checks-aisc)), some to EN 1993-1-8 ([Check a connection to EN 1993-1-8](topic:connection-checks)) and steel I-shapes to AISC 360 or EN 1993-1-1 ([Check steel members to a design code](topic:design-checks)).

### Far holes are plugs in the 3D view

Near the eye, holes and slots are real openings once the view stands still; farther away they show as dark plugs, which keeps a large model quick. They are true holes in the NC files, the shop drawings and the IFC file. {{ui:Holes and slots as real openings in 3D}} in the settings turns them off.

### Weights are gross unless you ask

The steel weight does not deduct holes or copes at the start. Net weights are a choice in [DetailCraft settings](topic:settings#drawings). Bolts are weighed apart, in the bolt list.

### The model is in millimeters

The app shows millimeters, even for AISC shapes; the drawings, the bill of materials and the cut list can be in feet and inches ([Feet and inches](topic:drawings#feet-and-inches)). You can type a length in feet and inches, and it is turned into millimeters ([Lengths in feet and inches](topic:select-and-change#lengths-in-feet-and-inches)). Profile names keep their published form (W12x50, HSS6x6x1/4).

### Drawings are made again, not edited

The sheets are made from the model each time you open them. To change one, change the model and make it again. What is kept is what you issued: the revisions, the log and the marks on those sheets ([Issue drawings and revisions](topic:drawings#issue-drawings-and-revisions)).

### It runs in a browser

Saving downloads a file. Keyboard shortcuts that the browser keeps for itself cannot be used. DetailCraft does not upload your models: see [Where your files go](common:your-files).

## What to keep doing in your current software

Today DetailCraft suits small frames, checking an idea, teaching, or producing NC files, shop drawings and general arrangement drawings for simple beam and column work. Keep complex connections, large projects and anything listed in [What is not built yet](topic:not-built-yet) in the software you use now.
