---
title: Lay a drawing under the model
summary: Use a DXF, DWG or PDF drawing as a background on a level, a grid line or a plane, trace it, snap to it, turn its lines into grid lines and members, and see what a newer revision changed.
section: tasks
order: 41
keywords: background, underlay, reference drawing, dxf, dwg, pdf, trace, snap, attach, xref, scale, layers, revision, compare, overlay, grid lines from dxf, members from dxf, architect, engineer drawing
---

A background is a drawing somebody else made, laid under the model to work over it. DetailCraft reads DXF files (text or binary, versions R12 to 2018), DWG files (2000 to 2018) and the pages of a PDF. Backgrounds are only seen on the screen. They are never on a sheet, in a list or in an exported file.

## Add a drawing

1. Choose {{ui:Drawing as a background…}} in the {{ui:Place}} group's {{ui:More}} menu, or drop the file on the view. You can choose several files; each one is asked about in turn.
2. Look at the picture. If the drawing is empty in model space, choose one of its layouts under {{ui:What to show}}. For a PDF, choose the page.
3. Check the unit. A DXF or DWG often says it; when it does not, choose it. A PDF always needs the scale of its sheet, for example 50 for 1 : 50. The size the drawing will have in the model is shown under the boxes: compare it with a size you know.
4. Choose what it lies on: a level, a grid line, or a plane of three points that you click next.
5. Choose {{ui:Place it}}.

If you do not know the scale, tick {{ui:Scale it afterwards by a known distance}}. You then click two points of the drawing and type the real distance.

The window lists what is not shown as it is in the file, such as hatches, pictures or other drawings it refers to. A file that is damaged or can only be read in part is refused, and the message says what to do.

## Work with it

Each background is in the {{ui:Backgrounds}} tab at the bottom. Click its name to open its settings.

- {{ui:Move by two points}}: click a point of the drawing, then where it belongs.
- {{ui:Line up by two points}}: a point and its place, then a second point and its place. The drawing is moved and turned, not scaled. If the two distances differ, you are told by how much.
- {{ui:Scale by a distance}}: click two points and type the real distance between them.
- {{ui:Strength}}, {{ui:One quiet color}} and {{ui:Draw over the model}} change how it looks.
- {{ui:Copy to a level}} puts the same drawing on another level.
- The layer list shows and hides layers. Hidden layers are not snapped to.
- {{ui:Lock}} keeps it from being moved, replaced or deleted by mistake.

Plan shows the backgrounds that lie on its level, Elevation those on its grid line, and 3D all of them.

## Snap to it

While you place members, the pointer snaps to the ends, middles, centers and crossings of the lines of a background, as well as to the grid. The status bar says what it found and in which drawing. The lines of a PDF can be snapped to when the page has real lines; a scanned page is a picture and has none.

## Turn its lines into grid lines or members

1. Open the background and choose {{ui:Grid lines from it}} or {{ui:Members from it}}.
2. Choose the lines: click them, take a whole layer, or choose {{ui:Lines in a box}} and click two corners.
3. Check the list. Grid names and sections written beside the lines are read; what was not read is said. You can change a name or a section, or leave a row out.
4. Press the button. Nothing is made before that, and one Undo takes it all back.

Lines often stop short of the column or crossing they go to. The list says so. Type a distance in {{ui:Ends go to a grid crossing or member end nearer than (mm)}} to take those ends there.

Grid lines are made from a background that lies flat, from lines along X or Y. On a level, lines become beams; on an upright plane, columns, beams or braces by their slope.

## Replace it with a newer revision

Choose {{ui:Replace with a newer revision…}}. The new file goes exactly where the old one was. What changed is shown: gone in red, new in green. The tab counts the changes, lists the places so that you can go to each one, lists the texts that changed, and names the members that lie on lines that are gone. {{ui:Download CSV}} saves the list.

If the whole drawing was moved in the new file, you are told and can put it back in place.

## Kept in the model, or only linked

- {{ui:keep it inside the model}}: whoever opens the model has the drawing. The model file grows with it.
- {{ui:only link it}}: the model remembers which file it was. When you open the model, give the file again in the {{ui:Backgrounds}} tab. Another file is not taken for it.

A model with backgrounds needs this version or a newer one. {{ui:Save for 0.10}} leaves them out and says so.

## Limits

- DWG files older than 2000 are not read. Save them as DXF.
- Other drawings a file refers to are not shown. Add each one as a background of its own.
- Hatches and filled areas show their outline only, and pictures inside a drawing only their frame.
- A beam drawn as two lines is not found as one member: choose its center line.
- At most 30 backgrounds in a model, a million lines in each, and files of up to 80 MB.
