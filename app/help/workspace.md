---
title: A tour of the screen
summary: Every bar, panel and tab in DetailCraft by its on-screen name, and what each one is for.
section: start
order: 20
keywords: screen, layout, toolbar, panels, properties, status bar, reports, interface, ui, tabs
---

DetailCraft fills the browser window below the app bar. From top to bottom: the toolbar, then three columns (the {{ui:Model}} panel, the view, the {{ui:Properties}} panel), then the report tabs, then the status bar.

## The app bar

The slim bar at the very top belongs to the CadCraft site, not to the model. It shows the app name and version, a link to {{ui:About DetailCraft}}, {{ui:Help}} (or {{key:F1}}) for this help, {{ui:Save for offline}}, the screen-mode button and the {{ui:Paper}} / {{ui:Model}} switch.

- {{ui:Save for offline}} keeps DetailCraft, its 3D view and this help in your browser so it opens with no connection. It reads {{ui:Offline ready}} once saved; click it then for {{ui:Save again (get the newest version)}} or {{ui:Remove the offline copy}}. See [Working offline](common:offline).
- {{ui:Paper}} gives a light screen and {{ui:Model}} a dark one. The 3D view follows at once; nothing in your model changes.
- The screen-mode button and {{key:Ctrl+Shift+F}} cycle through normal, full screen, and full screen with the bars hidden. {{key:Ctrl+Shift+F}} uses the Control key on every computer, a Mac included. With the bars hidden, point at the top edge of the screen (or tap it) to bring them back. {{key:Esc}} leaves full screen.

## The toolbar

The toolbar has seven groups; {{ui:File}} and {{ui:Edit}} come first. In a layout with tool rows, a toolbox or tool sets, a {{ui:View}} group follows them. Hover over a button to see what it does and its key.

This page describes the order {{ui:By workflow}}. With {{ui:Classic}}, under {{ui:Order of the commands}} in {{ui:Settings}}, the toolbar has the groups {{ui:File}}, {{ui:Edit}}, {{ui:Place}}, {{ui:Connect}} and {{ui:Output}}: what is under {{ui:Assistants}} and {{ui:Reinforcement}} here is in {{ui:Place}} there. See [Order of the commands](topic:settings#order-of-the-commands).

| Group | Buttons | What they do |
|---|---|---|
| {{ui:File}} | {{ui:New}}, {{ui:Open}}, {{ui:Import IFC}}, {{ui:Save}}, {{ui:Save for 0.10}}, {{ui:Close}}, {{ui:Sample}} | Start a model, open a saved `.detailcraft` file (or an older `.detailcraft.json`) or an IFC file, save one (or a copy for version 0.10 and older), close it, or open the sample frame |
| {{ui:Place}} | {{ui:Select}}, {{ui:Column}}, {{ui:Beam}}, {{ui:Brace}}, {{ui:Plate}}, {{ui:Single bolt}}, {{ui:Footing}}, and in {{ui:More}}: {{ui:Wall}}, {{ui:Slab}}, {{ui:Opening, door or window}}, {{ui:Concrete column}}, {{ui:Concrete beam}}, {{ui:Grids}}, {{ui:Plate by outline}}, {{ui:Tapered beam}}, {{ui:Single weld}} | The tool the next click in the view uses. {{ui:Concrete column}} and {{ui:Concrete beam}} open the {{ui:Concrete}} tab ready to add that element by grid lines and levels; {{ui:Grids}} goes to the grid lines in the left panel |
| {{ui:Assistants}} | {{ui:Portal frame}}, {{ui:Stair}}, {{ui:From a form}}, {{ui:Plant steel}}, and in {{ui:More}}: {{ui:Truss}}, {{ui:Purlins and girts}}, {{ui:Platform}}, {{ui:Spiral stair}}, {{ui:Pipe rack}}, {{ui:Tank}}, {{ui:Rolled or twisted plate}} | Makes a whole piece of structure from a form. The first ones are the most used. {{ui:From a form}} and {{ui:Plant steel}} also list what is already in the model |
| {{ui:Reinforcement}} | {{ui:Place bar}} | One bar in the concrete by hand. The bars of a whole element are in the {{ui:Concrete}} tab |
| {{ui:Connect}} | {{ui:End plates}}, {{ui:Base plate}}, and in {{ui:More}}: {{ui:Shear tabs}}, {{ui:Clip angles}}, {{ui:Flange plates}}, {{ui:Weld beam flanges}}, {{ui:Purlin cleats}}, {{ui:Splice}}, {{ui:Gusset}}, {{ui:Tie base plates to footings}}, {{ui:Miter}}, {{ui:Moment plates over a girder}}, {{ui:Similar}} | Add a connection to the selected members, or copy the selected connection to every joint like it |
| {{ui:Edit}} | {{ui:Undo}}, {{ui:Redo}}, {{ui:Copy}}, {{ui:Paste}}, {{ui:More}} | Step back and forward through edits; copy the selection and paste it. {{ui:More}} opens a menu with {{ui:Cut}}, {{ui:Copy}}, {{ui:Paste}}, {{ui:Paste in place}}, {{ui:Duplicate}}, {{ui:Move}}, {{ui:Delete}}, {{ui:Select all}} and {{ui:Select none}}, each with its key; [My objects](topic:my-objects); {{ui:Trim or extend…}}, {{ui:Split…}}, {{ui:Join into one}} and {{ui:Array of holes…}}; {{ui:Select similar}}, selecting by material, phase or assembly, and {{ui:Select by properties…}}; and {{ui:Lock}} and {{ui:Unlock}} |
| {{ui:Output}} | {{ui:IFC}}, {{ui:USD}}, {{ui:NC files}}, {{ui:BOM}}, {{ui:Shop drawing}}, {{ui:Drawings}}, and in {{ui:More}}: {{ui:Bending}}, {{ui:Reinforcement drawings}}, {{ui:Mesh list (CSV)}}, {{ui:Weld list and spot welds}}, {{ui:Weight report by phase}}, {{ui:KISS file for fabrication software}}, {{ui:Check NC files…}}, {{ui:Cutting files (DXF)}}, {{ui:Check against IDS…}} | Download an export, open the drawing sheets, or check the model against an IDS |

Buttons and menu items that cannot act right now are grayed out, and hovering over one says why. {{ui:End plates}} needs a selected beam, {{ui:Base plate}} a selected column, {{ui:Similar}} a selected connection, {{ui:Shop drawing}} a model with parts, {{ui:Copy}} a selected member or footing, and {{ui:Paste}} something copied. See [Copy, paste and duplicate](topic:copy-paste).

## The Model panel (left)

- {{ui:Model}}: the model {{ui:Name}}. It names every file you save or export.
- {{ui:Title block fields}}: a job number, a client and other words for the title block of this model's sheets. Closed until you open it. See [Add a job number, a client or a field of your own](topic:drawings#add-a-job-number-a-client-or-a-field-of-your-own).
- {{ui:Grids}}: the grid lines and their spacings, and {{ui:Apply grids}}. See [Set up grids and levels](topic:grids-and-levels).
- {{ui:Levels}}: one row per level (name and elevation in mm), {{ui:Add level}} and {{ui:Apply levels}}.
- {{ui:Groups}}: the groups saved in the project. Click a name to select its pieces; the box beside it shows or hides them. See [Groups](topic:select-and-change#groups).
- {{ui:Custom profile}}: make your own parametric section. Closed until you open it.
- {{ui:Part marks}}: every part mark in the model with its profile, length and count. Click a mark to select the first part with it.

{{ui:Title block fields}}, {{ui:Grids}}, {{ui:Levels}} and {{ui:Custom profile}} fold away: click their headings.

## The view (middle)

The view shows the model in 3D. Above it, the view bar has three buttons and a list:

- {{ui:3D}}: turn around the model freely.
- {{ui:Plan}}: look straight down at one level. A list of levels appears beside the buttons. Anything more than 1.5 m above the level is cut away so you can see and click the level clearly.
- {{ui:Elevation}}: look straight at one grid line (Grid A, Grid 1 …) or a named plane. A list of them appears. Only the steel within its depth of that line is shown (1 m each side unless you set it: {{ui:Depth}} in the view bar). See [Set how deep an elevation looks](topic:elevation-depth).
- The fit button at the right end of the view bar zooms to show the whole model.

Small dots mark every grid intersection at every level. While a placing tool is on, the dot nearest the pointer lights up and the status bar names it, for example "A/2 at Level 1". Colors tell the member types apart: columns, beams, braces and plates each have their own color, bolts and rods another, footings are see-through and rebar is drawn as tubes. Holes show as dark plugs; copes are cut.

How to turn, pan and zoom: [Move around the 3D view](topic:navigate-3d).

When the model is empty, the view shows a short "Start a model" list. You can also drop a saved model file anywhere on the view to open it.

## The Properties panel (right)

What this panel shows depends on what you are doing, and its heading says which: "Model", "Place a beam", "Beam b2", "End plate connection", "Base plate", "Footing F1", "3 selected" or "Paste".

- **Nothing selected:** a summary of the model (members, connections, footings, parts, marks, bolts, steel and rebar weight, grids, levels).
- **A placing tool on:** the options for the next piece (profile, material, position, rotation, and for columns {{ui:Up to}}), a summary of the chosen profile, and an {{ui:Add by grid}} form for placing without clicking in the view.
- **A member selected:** first which piece it is: its mark with its [state](topic:set-mark-rules), its assembly, its cut length and its weight. Then its profile, material and position, the connections at its nodes, and the rest: name, finish, phase, the coordinates of its two ends, its holes and copes, and buttons for connections, its shop drawing and {{ui:Delete}}.
- **A concrete element selected:** its name, its size and its reinforcement, then its laps, checks and bars, and its phase.
- **A connection selected:** every plate, bolt and weld setting, the bolts and weld it makes, its warnings, and {{ui:Apply to similar}}.
- **A footing selected:** its size, the bottom mat, the starter bars and the bar marks it uses, then its position and phase.
- **Several things selected:** how many members of each type, their steel weight, the concrete elements, connections and footings, and {{ui:Copy}}, {{ui:Duplicate}} and {{ui:Delete}}.
- **Pasting:** what is on the clipboard, and forms to paste by a typed offset or onto a grid intersection you pick from lists.

Number fields take effect when you press {{key:Enter}} or leave the field. Each change is one step you can undo.

## The report tabs (bottom)

The bottom panel has two rows of tabs. The first row has the stages of the work; the second has the tabs of the stage that is open.

With {{ui:Classic}} under {{ui:Order of the commands}}, all the tabs are in one row, without stages.

| Stage | Tabs | What they are for |
|---|---|---|
| {{ui:Model}} | {{ui:Concrete}}, {{ui:Framing}}, {{ui:Backgrounds}}, {{ui:Reference models}}, {{ui:Point clouds}} | Concrete and its bars, wall and floor panels, and the drawings, models and scans you work over |
| {{ui:Connections}} | {{ui:Connect all}}, {{ui:Welds}} | Connections proposed for the joints that have none, and the list of welds |
| {{ui:Check}} | {{ui:Problems}}, {{ui:Clashes}}, {{ui:Analysis}}, {{ui:Foundation}}, {{ui:Corbels}}, {{ui:Dapped ends}}, {{ui:Congestion}} | What is wrong or needs a look, parts that run into each other, and the checks of steel frames and concrete |
| {{ui:Lists}} | {{ui:Bill of materials}}, {{ui:By phase}}, {{ui:Bending schedule}} | Materials, weights and bars, to read or download |
| {{ui:Fabrication}} | {{ui:Cut list}}, {{ui:Plate nesting}}, {{ui:Supply}}, {{ui:Production}} | What to buy and cut, and where each assembly is in the shop |
| {{ui:Erection and coordination}} | {{ui:Erection}}, {{ui:Coordination}}, {{ui:Compare}} | The order of erection, issues shared with other people, and what changed between versions |

A stage opens at the tab you used last in it, and DetailCraft opens at the tab you had open the last time. {{ui:Check}} shows in brackets how many problems and clashes there are together, so you see them from any stage; once clashes are followed up by rules, only the new ones count.

The three tabs used most:

- {{ui:Problems}}: everything DetailCraft could not build or wants you to check, with a {{ui:Select}} button on each line. The panel behind the warning sign in the app bar groups them by what is wrong. The tab shows the count in brackets.
- {{ui:Bill of materials}}: parts, assemblies, and bolts and anchor rods, with weights and a {{ui:Download CSV}} link. Click a part mark to select that part.
- {{ui:Bending schedule}}: every bar mark in every footing, with a {{ui:Download CSV}} link.

With a tab focused, {{key:Left}} and {{key:Right}} move between the tabs of its row.

## The status bar

The bar along the bottom has three parts: the grid intersection under the pointer while placing, the latest message (what just happened, or why something was refused), and running totals of parts, bolts, steel weight and rebar weight. When an action seems to do nothing, read the message here first.

The browser tab title starts with a dot (•) while the model has changes you have not saved. A new model has no dot until you change something in it; until then, opening another model in its place asks nothing.

## On a narrow screen

Below about 760 pixels wide, the 3D view keeps the whole screen and the page does not scroll. The toolbar is one row that you swipe sideways. A bar at the bottom has {{ui:Model}}, {{ui:Properties}} and {{ui:Reports}} (the report tabs); tap one and that panel opens as a sheet over the view. Only one sheet is open at a time, so tapping another button swaps it. Close a sheet with the X in its corner, by tapping its button again, or by tapping the view. DetailCraft is laid out for a desktop or laptop screen; a phone works for looking, not for detailing.
