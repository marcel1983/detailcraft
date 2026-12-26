---
title: Weld list, execution class and spot welds
summary: Give the project, an assembly or a connection an execution class and a weld treatment, say the filler metal, download the weld list and a weld report with the metal to buy, and read spot welds from a CSV file of points.
section: tasks
order: 43
keywords: weld, welds, weld list, execution class, EXC1, EXC2, EXC3, EXC4, treatment, ground flush, toe dressed, peened, quality, inspection, export, CSV, JSON, spot weld, spot welds, import points, resistance weld, electrode, filler metal, E7018, wire, weld report, efficiency, deposited metal, thickness
---

The {{ui:Welds}} tab under the view holds what a fabricator's quality check asks about the welds. {{ui:Weld list and spot welds}} in the {{ui:Output}} group's {{ui:More}} menu opens it too.

## Execution class

1. In the {{ui:Welds}} tab, pick the {{ui:Project execution class}}: {{ui:Not set}}, EXC1, EXC2, EXC3 or EXC4.
2. For one connection that differs, select it and pick its {{ui:Execution class}} in Properties.
3. For a whole welded assembly, select its main member and pick the class under the heading with the assembly's mark.

A weld takes its connection's class, else its assembly's, else the project's. An assembly's choice is kept with its main part, so it stays with the part when its mark changes. A copy of a member or connection starts with no choice of its own.

:::note
The class is a label written in the weld list. DetailCraft does not apply any execution standard to it: it changes no weld size and no check.
:::

## Treatment

{{ui:Weld treatment}} works the same way on a connection or an assembly, without a project default. The usual list is {{ui:As welded}}, {{ui:Ground flush}}, {{ui:Toe dressed}} and {{ui:Peened}}. Under {{ui:Weld treatments}} in the tab you can add your own (up to 40) or take one off. A treatment you take off stays on the welds that already have it. {{ui:Usual list}} puts the four back.

## Filler metal

The filler metal is the electrode or wire of the weld, such as E7018. It is a text you give; DetailCraft never assumes one. A weld nobody said anything of reads {{ui:Not set}}, and a line says how many there are.

1. In the {{ui:Welds}} tab, pick the {{ui:Filler metal}} of the project. Most projects need no more.
2. If the shop and the site, or fillets and grooves, use different ones, tick {{ui:Shop and site, fillet and groove apart}} and pick each.
3. For one connection, one welded assembly or one weld put in by hand that differs, select it and pick its {{ui:Filler metal}} in Properties. Several connections or members picked together take the same choice in one undo step.

A weld put in by hand takes its own filler, else its connection's, else its assembly's, else the project's. The list has the usual AWS classifications. {{ui:Other…}} takes any other text of up to 40 letters, and keeps it on the project's list. The list holds 40 fillers with something of their own.

DetailCraft warns, and changes nothing, when the strength read from the classification is:

- less than the weld metal strength that a joint was calculated with;
- less than what the steel of a complete penetration weld takes, or more than one level over it (AISC 360-22 J2);
- of an electrode that is not low hydrogen, on a steel that is paired only with those (AWS D1.1:2020 Table 5.4).

It knows A36, A500, A572 Gr 50, A588, A913 Gr 50 and A992. Any other steel, a stainless electrode, and a classification it cannot read read "not checked". That is not a pass.

A copy of a connection or a member starts with no filler of its own. When two people change the filler of the same project apart from each other, joining their copies asks which one to keep. An engineer approves the filler metal and the welding procedure, not this list.

## Several at once

1. Pick two or more connections, welded members, or both (Shift+click, or draw a selection window).
2. In Properties, under the quality heading, pick the {{ui:Execution class}} or the {{ui:Weld treatment}}. The choice is set on all of them, and one undo takes it back.

A field reads {{ui:Several}} when the picked items differ; it is left as it is until you choose a value. {{ui:Project default}} takes each item's own class off again. A member stands for its welded assembly, and a connection's own choice comes before its assembly's. Picked items that have no welds, such as a bolted splice, are left out and named in the status line.

## The weld list

{{ui:Export CSV}} and {{ui:Export JSON}} download one line per weld: the assembly mark, the part marks, the kind, size, length, class, treatment, x, y, z and, for a spot weld, its name. In the tab and the CSV file, sizes, lengths and places follow {{ui:Units on the drawings and lists}} in the settings (millimeters, or feet and inches to 1/16 in.); the JSON file is always in millimeters. For a fillet weld, x, y, z is the middle of the welded part (the second part named); for a spot weld it is the point itself. The next column is the weld metal, an estimate: for a fillet, its leg squared over 2 by its length; for a groove with its bevel given, from the bevel and the root opening; by 7850 kg/m³, with no reinforcement and no waste. A line under the list gives the total and how many welds have no estimate. The tab shows the first 500 lines; the files hold them all. In the JSON file the keys are always in English. After those come the columns for the report: the size that counts and of what it is (the leg of a fillet, the effective throat, or the thickness of a complete penetration weld), the thinner and the thicker part, the runs ("2 x 742" is two of 742 mm), shop or site, the phase, the filler metal and the process. Runs are empty when only their sum is known. A weld between two assemblies reads site, also when it was not marked so.

:::note
Some lengths are not those of earlier lists. If you ordered or billed from an earlier list, make it again and compare.

- Pieces you made one assembly with {{ui:Weld into one assembly}} are counted where the two touch, on every side that is welded. Earlier lists took the length of the piece, whatever touched: a post standing on a beam had the length of the post and not the round of its section.
- Three welds of stairs have both sides now, not one: treads to stringers, tabs to beams, gussets to posts. The weld of a sloped bracket strut goes round its cut.
:::

The welds of stairs, guard rails and ladders are starting values: the thinner part's thickness, 6 mm at most, rounded down to a whole millimeter, not a design. A part of them that goes to the shop with an assembly and has no weld in the list, such as a stringer whose treads are bolted, is counted in a line over the list.

## The weld report

{{ui:Weld report…}} in the {{ui:Output}} group's {{ui:More}} menu, or the button in the {{ui:Welds}} tab, opens a window that shows the report as you choose. {{ui:PDF}} and {{ui:Excel}} save it.

1. Choose which welds: all, a phase, an assembly, shop or site, or {{ui:Only what is picked in the model}}. Each page says which welds were taken.
2. Set the {{ui:Efficiency (%)}} if your shop knows its own.
3. Tick what to include: by kind, size and filler; filler laid down and to buy; by assembly; by phase; all the welds; what is missing.

**Efficiency.** Of each 100 kg of filler you buy, only a part stays in the weld. The rest is stubs, slag and spatter. DetailCraft uses 65 %, a typical value, until you give another: a whole or half percent from 10 to 100. It is kept with the project, and the report says which value it used and where it came from. In the {{ui:Welds}} tab, one filler can have its own, for example 80 for a solid wire. Look at the maker's data, or weigh what your shop buys and what it lays down.

In the Excel file the efficiency is a cell and the amount to buy is a formula, so you can try another value there.

**An example by hand.** Three W14x68 columns. A W16x36 beam goes between the first two with end plates and 6 mm fillets. A W18x35 beam goes between the last two; its flanges are welded on site with complete penetration, and its web tabs have 8 mm fillets. All in E7018, at 65 %:

| Weld | Length | Metal laid down | To buy |
|---|---|---|---|
| Shop, fillet 6 mm, 2 end plates | 2 x 1485.2 = 2970.4 mm | 6² / 2 x 2970.4 x 7850 / 10⁹ = 0.420 kg | 0.646 kg |
| Shop, fillet 8 mm, 2 tabs, both sides | 4 x 226 = 904 mm | 8² / 2 x 904 x 7850 / 10⁹ = 0.227 kg | 0.349 kg |
| Site, complete penetration, 4 flanges 10.8 mm thick | 4 x 152.4 = 609.6 mm | bevel and root opening of the joint: 0.589 kg | 0.906 kg |
| Total | 4484.0 mm | 1.236 kg | 1.901 kg |

One meter of 8 mm fillet is 0.251 kg laid down and 0.386 kg to buy.

**What it counts and what it does not.**

- The metal is the cross-section of the weld by its length and 7850 kg/m³. What stands over the face, the reinforcement, is not in it. A shop that lays down more than the drawing asks buys more.
- A weld with no bevel, no size, or a flare groove is in the lengths and not in the metal, and the report says how many there are.
- A piece made one assembly is measured where it touches the main part: both sides of a plate on edge or of a piece that lies along the other, all round the end of a post or under a cap plate. Where it touches other pieces is not counted: put those welds in by hand.
- When the two do not touch along a line (5 mm apart is still touching), or one runs into the steel of the other, no weld is counted, and the report and the properties of the piece say so. A rolled, bent or formed piece is not measured: twice its length is taken, and that is said too. Copes and holes of the other part are not looked at.
- A fillet with a different size on each side is told as two welds, each with its size and length. A partial groove or flare weld put in by hand is told by its throat, or by the depth of its bevel when it has no throat.
- A groove weld made from both faces is one length. A plug weld says how many plugs it has.
- What the model warns of a weld put in by hand is in the report too: counted twice, not marked as site, or not made because its pieces moved apart.
- A weld between two assemblies is made on site and is listed once, under one of the two.
- Spot welds are in neither. Pieces that go welded and have no weld in the model are named under {{ui:What is missing, and warnings}}.
- The lengths of stairs, railings and ladders are those of their starting values.

To have the filler metal in the notes of the assembly drawings, tick it in [Choose what else the sheets say](topic:drawings#choose-what-else-the-sheets-say).

## Spot welds from a CSV file

Spot welds cannot be worked out from the model, so you read them in.

1. Make a CSV file with one point per line: `x,y,z`, and if you want them `diameter` and `name`. A header line is optional; with one, the columns may be in any order. Semicolons or tabs work as separators, and then a decimal comma is read too.
2. In the {{ui:Welds}} tab, set {{ui:Snap within (mm)}} (5 mm to start with).
3. Press {{ui:Import spot welds (CSV)…}} and pick the file.

Each point moves to the face of the nearest plate within that distance. Plates are the connection plates and the plates you place; a member's own flanges and webs are not plates here. A point further from every plate is refused, as is one where a spot weld already is. The refused lines are listed with the reason.

Spot welds show as small red marks in the view, are saved in the model, and are one undo step per file. They stay where they are when members or plates move: remove them and read the file again after such a change. {{ui:Remove all spot welds}} clears them, and the x beside one removes it.

An older DetailCraft opens the model without the classes, treatments, filler metals and spot welds, and a file it saves no longer holds them.

## See also

[Check the welds where members meet](topic:weld-checks), [Open, save and export files](topic:files).
