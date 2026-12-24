---
title: Show a laser scan (point cloud) beside the steel
summary: Open a LAS, LAZ, PLY, E57 or text scan, place it, measure and snap to it, take planes, grid lines and pipes from it, check the steel against it and see how far built steel is from the model.
section: tasks
order: 43
keywords: point cloud, laser scan, scanner, survey, as built, existing building, las, laz, ply, e57, xyz, pts, csv, measure, snap, clash, plane, pipe, deviation, tolerance, retrofit, level, floor
---

A point cloud is what a laser scanner measures: millions of points on what stands at the site. DetailCraft shows it beside your steel, so that you can model over it and check against it. A scan is only a reference: it is never steel, it has no marks and is in no list or exported model.

Its points are **not stored in the model**. The model keeps the name of the file, its place and your settings. Who opens the model on another computer is asked for the same file.

## Add a scan

1. Choose {{ui:Point cloud of a laser scan…}} in the {{ui:Place}} group's {{ui:More}} menu, or {{ui:Add a laser scan…}} in the {{ui:Point clouds}} tab. A LAS, LAZ, PLY, E57, XYZ or PTS file can also be dropped on the view.
2. For a text file, say what each column is. DetailCraft proposes it from the first lines: check it, above all which is east and which is north.
3. Choose {{ui:Points to keep, at most}}. A larger file is thinned out evenly. Press {{ui:Read the points}}. You see how far it is and can stop it.
4. Check the size shown. If the file does not say its unit, choose it, and compare the size with something you know.
5. Say where it goes and press {{ui:Place it}}.

| Where it goes | Use it when |
|---|---|
| {{ui:At its own coordinates}} | The scan and the model have the same zero |
| {{ui:Its middle on a grid crossing, its bottom on a level}} | Its coordinates are those of a survey, far from zero, and you will place it better after |
| {{ui:By one point to click}}, {{ui:By two points: it is also turned}}, {{ui:By three points: it is also tilted}} | You can see the same points in both |
| With another scan of the model | Both are of one survey |

Survey coordinates of any size keep their precision: the scan is moved to the model, and the point of the file it is held by is shown under {{ui:Place}}.

## Place it well

Everything measured on the scan is only as good as its place. Come close before each click: a click far away takes the nearest point under the pointer, which can be 100 mm off.

- {{ui:Move by a point}} moves it. {{ui:Move by two points}} also turns it, level. {{ui:Move by three points}} also tilts it. After two or three points, the message says how far the points are from each other.
- Or type its position and its turn.
- **A floor that is not level:** under {{ui:Take from the scan}} choose {{ui:a face in any direction}}, press {{ui:Pick the place}}, click the floor, then {{ui:Level the scan by it}}.
- Press {{ui:Lock}} when it is right, so that nobody moves it by accident.

## See it

- {{ui:Color by}}: {{ui:its own colors}}, {{ui:intensity}}, {{ui:height}} or {{ui:one color}}; and {{ui:Point size}}.
- {{ui:Shown in}}: on or off in this view, in 3D, in plans and in elevations. In a plan or an elevation only the points near it are shown; you choose how near.
- {{ui:Show only a part}}: a slice at a level, a grid line or a work plane, with its thickness; or a box around the steel. {{ui:Read only the box, finer}} reads the file again and spends all the points on the box.

While you turn the view, fewer points are drawn so that it stays smooth; they come back when you stop.

## Measure and take things from it

With a tool that asks for a point, the pointer also takes points of the scan. Corners of steel and grid crossings go first. The tick {{ui:Points of a laser scan}} turns it off.

- {{ui:Measure point to point}} and {{ui:Least distance, steel to scan}} give the distance and its parts in X, Y and Z.
- {{ui:Take from the scan}}: click on a floor, a wall, the face of a column or a pipe. DetailCraft finds the shape through the points around the click and tells its typical error and how many points were left out. From it make a work plane, a grid line, or for a pipe its center line with its diameter.

If less than a quarter of a pipe was scanned, its diameter is uncertain, and the program says so.

## Check the steel against it

{{ui:Clashes}}, {{ui:Rules and follow-up}}, has two more rules when there is a scan: steel that runs into it, and steel nearer to it than a distance you set (off until you turn it on). The results are reviewed, accepted, printed and sent as the others ([Check for clashes](topic:clash-check#check-by-rules-with-other-trades)).

The scan does not know what its points belong to. If the modeled steel already stands and was scanned, each piece is listed against itself: compare that steel as below, or keep it out with a box.

## Compare built steel with the model

1. Place the scan well, by something other than the steel you want to judge.
2. Open {{ui:Steel as built, against the model}}, type {{ui:Allowed difference (mm)}} and press {{ui:Compare}}.
3. The points take a color: green within the difference, to red outside the modeled steel, to blue inside it.

| Column | What it says |
|---|---|
| {{ui:95 % within}} | 95 % of the piece's points are no farther from its faces than this |
| {{ui:Moved by (mm)}} | How far the piece stands from its place. A question mark: the faces seen do not tell, such as along a beam |
| {{ui:Rest}} | What is left after that move: the piece is turned, bent or of another size |
| {{ui:Seen}} | How much of its length was scanned |

A piece that was not seen, or that has points on less than a fifth of its length, reads {{ui:not checked}}, never right and never beyond: a few points at its foot may be of the floor. {{ui:Workbook (XLSX)}} and {{ui:Report (PDF)}} save the list. This compares with a scan; it does not judge erection tolerances: the surveyor and the engineer do.

## Put it behind a drawing

Under {{ui:Behind the drawings}} tick the plans and elevations. Each shows a light picture of the points near it, inside the view. The sheet names the scan and says it is for reference only. Where its file is not at hand, the sheet says that the background is missing. A DXF or DWG file leaves it out and says so.

## What is read

- **LAS** 1.0 to 1.4, all its point formats. **LAZ** of point formats 0 to 3 and 6 to 8; a file that does not unpack to exactly what it says is refused.
- **PLY** as text or bytes. **E57** with its points as numbers packed in bits, or as plain numbers, each scan at its own position; its photographs are not read.
- **Text:** XYZ, PTS, CSV or TXT, with the columns you choose. A PTX file is refused: save it as E57 or LAS.
- A file up to 200 GB; at most 10 million points are kept, and at most 20 scans in a model. The file is read a piece at a time, never whole.

The formats of the scanner makers can only be read by their own programs: save the scan there as E57 or LAS. Coordinates in degrees are refused too: save it in a projected system.

{{ui:Keep the points in this browser}} lets you open the model the next day without the file. Take the tick off, or press {{ui:Forget them}}, on a computer that is not yours. Nothing leaves your computer.
