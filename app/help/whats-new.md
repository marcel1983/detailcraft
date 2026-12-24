---
title: What's new in 0.14
summary: Reinforcement set out by a rule, welded mesh, connection templates, column stiffeners, staggered laps, Lua scripting, and the newest lab work: the Erection tab in 3D, end plates on skewed joints, weld lists and recent files as tiles.
section: start
order: 5
keywords: whats new, what's new, 0.14, 0.14.2, release notes, changelog, changes, version, new features, welded mesh, connection templates, stiffeners, laps, staggered laps, bar spacing, erection, cranes, 3d view, end plates, welds, weld list, lua, scripting, recent files
---

This is what changed in DetailCraft 0.14, compared with 0.13, and then what is new in the lab since. Earlier notes: What's new in 0.12.1 (earlier).

## In the lab build (0.16)
- **Members rolled in several runs or to a helix.** {{ui:Curve…}} makes one piece of straight runs and bends of different radius, or a helical stringer or handrail, from the figures you and your bender use, and says when a bend is tight. Holes, end cuts and connections follow the curve, and the clash check sees it where it is. Curved members you already have stay as they were: tick {{ui:Ends, holes and connections follow the curve}} to change one. See [Roll a member in several runs](topic:place-members#roll-a-member-in-several-runs-to-a-helix-or-with-ends-that-follow-the-curve).
- **Rolled members on the drawings.** Part and assembly drawings show the piece as rolled, true to scale, with its radii, chord and rise, a table of its runs, distances from a string to check the curve, and what is welded to it where it really is. Plans and elevations dimension the radius, the chord and the rise. Sheets you issued with a member rolled to an arc show as changed, because they gain this; all others stay as they were. See [Rolled members on the drawings](topic:drawings#rolled-members-on-the-drawings).
- **Welded and prequalified moment connections.** Beam flanges welded at a column's flange or web, with the web bolted or welded; radius cuts, stiffened end plates, stiffeners and doublers proposed when the column does not hold. Six connections of AISC 358-22 with their sizes set by the rules, a line by line check for the engineer, and the protected zone and demand critical welds on the drawings. See [Prequalified moment connections](topic:prequalified-connections).
- **Lay plates out on sheets.** The flat plates of the job, a lot or a phase go on your stock sheets and remnants by their true shape, small ones inside the openings of others. Move and fix them by hand and lay out the rest again; get a drawing, a DXF in cutting order and the lists of each sheet, mark a sheet as cut, and see which sheets are no longer right when the model changes. See [Lay plates out on sheets for cutting](topic:plate-nesting).
- **Rolled, conical and twisted plates.** Cylinders, reducers, eccentric cones, rectangle to round pieces, helical and twisted plates from a form: divided by the sheet you buy, with seams and nozzles, their flat pattern to cut or to lay out by hand, and how exact it is. The outside stringer of a spiral stair can be rolled too. See [Roll cones, tubes and twisted plates](topic:rolled-and-twisted-plates).
- **Show a laser scan beside the steel** (LAS, LAZ, PLY, E57, text): place it, measure and snap to its points, take planes, grid lines and pipes from it, check the steel against it, see how far built steel is from the model, and put it lightly behind a drawing. See [Laser scans](topic:point-clouds).
- **Follow production and load trucks.** Mark each piece as cut, welded, painted, shipped or erected, with stages of your own, a history and colors in 3D; you are asked when a piece changes after it was marked. Lots with their own lists and NC files, a table the shop fills in, labels with a QR code, and truck loads checked for size, weight and balance, with their drawing and shipping list. See [Follow production](topic:production) and [Load trucks](topic:truck-loads).
- **The shop's server: one model for everybody, with permissions.** A small program on a computer of your own network keeps the models. Each person signs in and may do only what you allow, by project and by phase; every change is saved at once, with who did it; go on without connection, take a copy and join it later, or go back to an earlier version. See [The shop's server](topic:shop-server).
- **Trusses, portal frames and spiral stairs from a form.** Fill it in, see the steel, and get ordinary members, connections and welds in one step, with a setting-out sheet for each. Open the form again to change it; it asks before it touches what you changed by hand. See [Make a truss, a portal frame or a spiral stair from a form](topic:forms).
- **Show other trades' 3D models beside the steel** (IFC, STEP, OBJ, STL): place them, snap and measure to them, and see what a newer revision changed. See [Reference models](topic:reference-models).
- **Clash check by rules**, with reference models, clear space, room for a wrench and pieces there twice; each clash keeps its state, and goes to Excel and PDF. See [Check for clashes](topic:clash-check#check-by-rules-with-other-trades).
- **Versions of the model, comparison and merge.** Keep the model under a name, see in 3D and in a list what changed, what to issue again and the weight difference, bring back all or some, and merge the copies of two people. See [Keep versions, compare and merge](topic:versions-and-compare).
- **Issues with other trades (BCF 2.1 and 3.0), and steel for other programs.** Read and answer issues with their views, make them from the clashes with what was decided, and send them back; write the steel as STEP, SDNF or CIS/2, and read SDNF and CIS/2. Try a file in the other program before you count on it. See [Exchange issues with other trades](topic:coordination-issues) and [Send steel to other programs, and read theirs](topic:exchange-steel).
- **Lay a DXF, DWG or PDF drawing under the model**, on a level, a grid line or a plane: snap to it, turn its lines into grids and members, and see what a newer revision changed. See [Lay a drawing under the model](topic:backgrounds).
- **Turned, skewed and radial grids, and work planes.** As many as 20 grids beside the first, with their bubbles on the plans, elevations and anchor bolt plan; catch ends, middles and faces of the steel, and draw in any plane. See [Set up grids and levels](topic:grids-and-levels) and [Draw off the grid and in a work plane](topic:work-planes).
- **Your own mark rules.** Prefixes, first numbers, what makes two pieces equal, the order, a position number and a finish for each piece, with the old and new marks side by side before you apply. See [Set your own mark rules](topic:set-mark-rules).
- **NC files for the pieces that had none, and a window to check them.** Tubes with slots, round tubes with holes, saddles and slanted ends (unrolled), weld access holes, slanted ends on every section, and cold-formed Cs and Zs now get their DSTV file. {{ui:Check NC files…}} shows each file as it is read back, says what it leaves out, and keeps what each machine takes. Try each kind on the real machine first. See [Send NC files to the shop](topic:nc-export).
- **Say what kind of report it is, and attach the log and a copy of the file.** {{ui:Report a problem}} (in {{ui:About}}) has three choices above the text, {{ui:A problem}}, {{ui:An idea}} and {{ui:A question}}, and two boxes you tick: {{ui:Attach the activity log}} (with {{ui:See what is sent}}) and {{ui:Attach a copy of the open file}} (your open model file, with its size). They travel in one zip that only our staff see, kept 14 days; nothing is sent until {{ui:Send}}.
- **Interface size: Automatic.** {{ui:Settings}} › {{ui:General}} › {{ui:Interface size}} has a new last entry, {{ui:Automatic}}: the bars, panels, dialogs and the touch toolbar take a size from the width of your display (90 % on a 13 inch laptop, 100 % on a 1920 monitor, 120 % from 2400 points, 130 % from 3200), a line under the list says which, and the size follows when you move the window to another screen. A size you chose before is never changed. Every app follows the choice.

- **DetailCraft: check a concrete corbel to ACI 318-19**: shear friction, main tension steel, closed ties and bearing under the plate, with its section drawn to scale. See [Corbel checks](topic:corbels).
- **DetailCraft: check a wall footing to ACI 318-19**: mark a load in Foundation checks as a concrete or masonry wall and read bending, shear, steel along the wall, anchorage and bearing per meter of wall. See [A wall footing](topic:foundation-checks#a-wall-footing).
- **Assistant suggestions you have not decided are kept** in this browser and offered again when you open the file: **Bring back** or **Discard**. A file never saved keeps none. See [Let it only suggest](topic:use-with-ai-assistants).
- **DetailCraft: check a pretensioned beam to ACI 318-19**: strand stress, stresses at transfer and in service, and bending strength. See [A pretensioned beam](topic:concrete-and-seismic#a-pretensioned-beam).
- **An assistant or script can work the window itself: list and press buttons, run commands, type answers and take a picture of the window.** It is off until you tick **Press buttons and take pictures of the window** under Assistants in Settings. See [Use DetailCraft with an assistant](topic:use-with-ai-assistants).

## New in 0.14

- **Welded mesh.** Slabs and walls take welded mesh sheets, laid at the cover with laps and cut at edges and openings, with a sheet list.
- **Bars set out by a rule.** A fixed number, a largest spacing, a number at a spacing or a smallest clear gap, with the result shown.
- **Laps.** Stagger the laps in long bars (every other bar laps further along) or put them where you type, keep zones free of laps, and pick how lapped bars are drawn.
- **Column stiffeners.** An end plate can add stiffeners in the column in line with the beam flanges.
- **Connection templates.** Keep any connection's settings as a named template and put it on one joint or many.
- **Frame analysis.** Type one total force and share it over several members, by length or equally.
- **Working live in 3D.** Each other person shows as a small camera with their name where they look from; click it to follow them.
- **Scripting.** A Language choice puts Lua 5.4 beside Python in the scripting panel.
- **Add-on panels.** An add-on's panel on the right now shows in the Ribbon and project browser layouts.

## New in the lab since 0.14

- **The Erection tab in 3D.** The 3D view draws the tab's cranes (the mast to the highest hook, the working radius ring, the center and the name), and Play in 3D view runs the erection movie in the view itself.
- **End plates on skewed joints.** An end plate now goes on a joint that is not square to the column, such as the ring-beam corners of a polygon plan: the plate lies on the column face and the beam end is cut on its plane. Shear tabs do the same.
- **Beams.** Main bars set out by a rule, and laps dragged along their bar in the view.
- **Welds.** Execution class and treatment, a weld list to export, and spot welds read from a CSV file.
- **Start screens.** Recent files show as tiles with a small picture of each file.
- **Problems tab.** It now says "No build problems" and points to the Problems panel for other checks, such as erection.
- **Add a crane.** The labels of the form line up with their boxes at every panel width.
