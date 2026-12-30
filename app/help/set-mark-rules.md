---
title: Set your own mark rules
summary: Give your project its own prefixes, first numbers and series, decide what makes two pieces equal, and see the old and new marks before you apply.
section: tasks
order: 101
keywords: mark rules, numbering, prefix, start number, series, digits, renumber, assembly position, galvanized, finish, same mark, main part
---

DetailCraft numbers the model by its [usual rules](topic:mark-rules). When an office or a client asks for something else, set it once for the project: open {{ui:Numbering…}} at the top of the {{ui:Bill of materials}} tab, or in {{ui:Output}} › More.

The right side of the window always shows which marks would change, old and new. Nothing changes until you choose {{ui:Apply}}, and one undo brings the old marks back.

## Choose a way of numbering

The window has three steps.

1. Choose how to number. Each choice shows how a piece of your own model would be called.
   - {{ui:Usual marks}}: assembly B1 with its beam b1 and plate p1. A project has these until you change them.
   - {{ui:Simple}}: beam and assembly are both B-01, and the plates are P-01, P-02.
   - {{ui:By phase}}: the same, and each phase counts on its own, such as 2-B-01.
   - {{ui:By place}}: the numbers go up level by level and along the grid lines, and the drawings say where each piece goes.
   - {{ui:Each piece on site}}: five equal beams are B-05/1 to B-05/5 on site. The shop still makes five B-05.
   - {{ui:My own way}}: starts from the one you had chosen and opens every option below.
2. Look at what changes. {{ui:Show}} on a row makes room and lights up its pieces in the view; {{ui:Back to numbering}} returns.
3. Fix the marks. Tick {{ui:Fix all the marks when I apply}} when nobody should see another number from then on. New pieces take new numbers.

## How firm a mark is

{{ui:Properties}} says it beside each mark, and the [selection box](topic:select-and-change) finds pieces by it: type `provisional`, `fixed` or `issued`.

| It says | It means |
|---|---|
| {{ui:Provisional}} | It can still change when the model changes |
| {{ui:Fixed}} | It stays |
| {{ui:Issued}} | A drawing with this mark was issued |
| {{ui:In the shop}} | It was sent to production |

The {{ui:Drawings}} window says how many marks can still change, with {{ui:Fix them now}}.

## Why two pieces have different marks

Select the two pieces. {{ui:Properties}} answers under {{ui:Why not the same mark?}}: another length, other holes, a plate welded to one of them, and so on, with the figures of each.

## Numbers

- **{{ui:Between prefix and number}}** and **{{ui:Digits}}**: B1, B-1, B-001. Footings take neither.
- **{{ui:Order of the numbers}}**: by profile and length, as usual, or as the pieces stand: along the grid lines or level by level.
- **{{ui:The main part has the same mark as its assembly}}**: column C-01 is made of C-01 and its plates. The plates keep marks of their own.
- **{{ui:Number each assembly in its place}}**: five equal beams B5 are B5/1 to B5/5 on the plans and elevations, in the erection list, in {{ui:Properties}} and in IFC. The shop still makes five B5.
- **{{ui:Say on the drawings where each piece goes}}**: a table of grid lines and levels on every assembly drawing, and a line on every part drawing.

With either of the last two, the workbook of {{ui:Excel, every list}} has a sheet with every piece on site: its mark, place, levels, phase, finish and weight.

## What makes two pieces different

Two pieces with the same shape and holes share a mark. Another steel grade, finish or camber makes another mark unless you untick it here. When pieces that differ share a mark, their drawings say how many there are of each, the bill of materials names every grade, and the cut list still buys each grade on its own.

{{ui:Holes this near each other's places count as the same}} lets holes be 2, 3 or 5 mm apart. The drawing and the NC file are those of the first piece, so allow only what your holes can take. Rolled bars and tubes cut to sit on another tube are always compared to the millimeter.

Type a member's {{ui:Finish}}, such as galvanized, in {{ui:Properties}}, for one member or for all that are selected. It is written on the drawings, in the workbook and in IFC.

## Series

In {{ui:Series by kind of piece}}, each kind has a prefix and a first number, for parts and for assemblies. Kinds with the same prefix and first number share their numbers. Leave the prefix empty for marks such as 1001.

{{ui:Special series}} are for pieces that need numbers of their own: by kind, phase, profile, material or {{ui:Name}}. For example, profile `HSS*` with prefix T and first number 100, or name `Roof*` with prefix R. The first row that fits a piece is the one used; the arrows move a row up or down. An assembly goes by its main part.

When a series runs into the next one, no number is used twice, but the window tells you to leave more room.

## Marks that stay

Marks you have [kept](topic:marks-and-bom#keep-the-marks-of-what-you-issued), and marks on drawings you have issued, stay as they are whatever the rules say. To change them too, tick **Change the (n) kept marks too**. The window names the issued drawings that would get another mark and asks once more. If a kept mark is on pieces that differ in something that counts, such as the steel grade, the window names it: the lists and files then give every grade it has.

{{ui:Renumber everything}} in the {{ui:Bill of materials}} tab lets the kept marks go and numbers by the rules you have set.

## Use the rules again

{{ui:Save these settings as a template}} in [DetailCraft settings](topic:settings#project-template) saves the mark rules with the rest. Applying a template changes no kept mark. Models you start afterwards in the same browser get the same rules.

A model with mark rules or finishes is saved in a newer file version, which an older DetailCraft refuses to open rather than number its own way. {{ui:Save for 0.10}} makes a copy without them and says first how many pieces get another mark in it.

:::note
A spreadsheet program that opens a CSV file may take marks such as 001 or 1-2 for numbers or dates. The Excel workbook keeps them as text.
:::

Windows takes two file names that differ only in capital letters for one. When two files of an export would clash like that, the second one gets a number, for example B1 (2).nc1, and a message says so. The mark inside the file does not change.
