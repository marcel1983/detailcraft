---
title: Cover a roof or a wall with sheets
summary: Click a roof slope or a wall of a building and the ribbed steel sheets are laid on its purlins or girts, cut at doors and edges, lapped over the supports and counted. They follow the building when it changes.
section: tasks
order: 40
keywords: sheeting, cladding, roof sheets, wall sheets, metal roofing, siding, ribbed, corrugated, r-101, r-72, pbr, sheet list, layout drawing, side lap, end lap, overhang, eave, screws, stitch, ripped, cut length, purlin, girt, SHEETING, LAMINAS
---

{{ui:Roof and wall sheets}} is in {{ui:Assistants}} › {{ui:More}}. In the classic order it is at the end of {{ui:Place}} › {{ui:More}}. In the {{ui:Drafting classic}} menus you can type `SHEETING`.

:::warning
Sheets and screws are only counted. The program does not check that they resist the wind, nor that the purlins carry them.
:::

## Cover a face

1. Start the command and move the pointer over the building. The roof slopes, side walls and end walls that have purlins or girts light up.
2. Click one or more faces. The sheets are shown before they are made, and the panel says how many there are, the longest one and the weight. A second click lets a face go.
3. Set the shape, the thickness, the side where the first sheet goes and the longest sheet you accept. {{ui:Lap and fixing}} has the end lap, the overhang at the eave and the screws.
4. Press {{ui:Make the sheets}} or Enter. All the faces are made in one undo step.

The slopes and walls come from [a portal frame or purlins made with a form](topic:forms), with one span or several, canopies, valleys, end walls and doors. Purlins and beams that you placed by hand work too, when two or more lie side by side in one plane.

A value you leave empty is **not given**. Without the thickness there is no weight, and without the screws of each support they are not counted. The program does not fill them in for you.

## Draw one by points

Choose {{ui:By points}} when there is no steel to click. The first three points fix the plane, and the next ones follow the edge. Backspace takes the last point back. A surface like this follows nothing: it stays where you drew it.

## How the sheets are laid

- The ribs go up the slope, and up the wall. The first sheet starts at the side you choose, and the last one is ripped to width. You can have it lapped more instead.
- When the slope is longer than the longest sheet, end laps are put on the lines of screws of the purlins. A sheet that no purlin can shorten is told as a problem.
- Doors of the building are left open. A sheet beside a door has a notch, and says that it is cut on site.
- Lengths are rounded up to whole millimeters. {{ui:Lengths rounded to}} takes another step.

## Change them

Click a sheet to select its surface. {{ui:Properties}} shows the length and the width of that sheet, and the settings of the whole surface.

- Drag the square at the edge to move the line where the sheets start. Drag a square on an end lap to take it to another purlin; {{ui:End laps as worked out}} puts them back.
- {{ui:Add an opening}} asks for two corners. {{ui:Divide}} makes two surfaces with the same sheets, so that each can have its own settings.
- {{ui:Free from the building}} leaves the sheets where they are. From then on they do not follow the steel.
- Another shape does not keep the weight per meter that you typed for the one before, nor its proposed lap and screws.
- Select several surfaces to change them together.

When you change the form of the building, the sheets are laid again. If you delete the building, the program asks whether its sheets go too.

## Sheet shapes

The list has R-101, R-72, PBR and the 7/8 in corrugated sheet. The makers do not agree on the cover width of that last one, so you type it. {{ui:Type another shape…}} takes the sizes of any other sheet from its supplier's drawing and keeps it in the project.

The ribs of some shapes are drawn only to give an idea, because their paper does not give all the sizes. The panel says when it is so. The cover width and the lengths do not depend on it.

## Marks and lists

Equal sheets have one mark: RS1, RS2… on roofs and WS1, WS2… on walls. A click on a sheet shows its mark. A mark that is on an issued drawing stays.

The tab {{ui:Sheets}}, at the bottom, lists the sheets to order with their mark, length, width, pieces, area, weight and cuts, and below them the screws with their spares. {{ui:By surface}} and {{ui:By phase}} divide the list. It can be saved as CSV. {{ui:Excel, every list}} has the same two tables, and [your own reports](topic:own-reports) can list the sheets too.

What was not given is not counted, and a note under the list says which surface it is. Sheets that could not be laid well are in {{ui:Problems}}, and so are two surfaces in the same place, whose sheets would be ordered twice.

## The layout drawing

{{ui:Drawings}} has a drawing for each surface, numbered SH-01, SH-02… It shows the surface square on, so that lengths on a slope are true: the supports, the side where the first sheet goes, the marks, the laps, the openings and their dimensions. Equal sheets side by side are written once, such as `12 x RS1`.

The same drawing has the table of its sheets, the rule of the screws and the details that this surface has: side lap, end lap, eave, ridge, edges, and head and side of an opening. Details with no room go on to a second one, SH-01.2. When the makers do not print the sizes of the rib, the detail says that its shape is indicative.

If you move the start of the sheets on a surface whose drawing was issued, the program asks first, because the sheets are numbered again.

## Good to know

- The sheets have their own weight. It is not added to the weight of the steel, and they are not in the files for machines or for other programs.
- Trims, gutters and steel deck under a slab are not made yet. The IFC file does not have the sheets yet either.
- Near, the sheets show their ribs. Far away they are drawn flat, so that a large roof still turns smoothly.
