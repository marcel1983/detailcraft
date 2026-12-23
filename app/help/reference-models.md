---
title: Show another trade's 3D model beside the steel
summary: Open an IFC, STEP, OBJ or STL model as a reference, place it, see its pieces, snap and measure to it, and see what a newer revision changed.
section: tasks
order: 42
keywords: reference model, ifc, step, stp, obj, stl, overlay, coordination, ducts, pipes, mechanical, architect, concrete, machine, attach, link, revision, compare, measure, distance, federated model
---

A reference model is a 3D model somebody else made, shown beside your steel: ducts, pipes, concrete, an architect's model, a machine. It is only seen on the screen and used in the [clash check](topic:clash-check). It is never steel of your project: it has no marks and is not on a sheet, in a list or in an exported file. To turn an IFC file into steel you can change, use {{ui:Import IFC}} instead.

## Add a model

1. Choose {{ui:3D model of another trade…}} in the {{ui:Place}} group's {{ui:More}} menu, or {{ui:Add a 3D model…}} in the {{ui:Reference models}} tab. A STEP, OBJ or STL file can also be dropped on the view. A `.stp` file that holds members and plates (CIS/2) and not solids is told by its first lines and is [read as steel](topic:exchange-steel). An IFC file dropped on the view opens as a new model.
2. Check the size shown. IFC and STEP files say their unit. OBJ and STL files do not: choose it, and compare the size with something you know.
3. Say which way is up. Many OBJ files have Y up.
4. Choose {{ui:Where it goes}}.
5. Read the list under {{ui:What to know about this file}}: it says what is not shown, and why.
6. Press {{ui:Show it}}.

| Where it goes | Use it when |
|---|---|
| {{ui:At its own coordinates}} | Both models have the same zero |
| {{ui:Its zero on a grid crossing}} | Its zero is on a grid crossing that you know |
| {{ui:Its middle on a grid crossing, its bottom on a level}} | You only need it near, or its coordinates are those of a survey |
| {{ui:Its own grid lines on ours}} | The IFC file has grid lines: choose two of its lines and the two of yours |
| {{ui:By one point to click}}, {{ui:By two points: it is also turned}}, {{ui:By three points: it is also tilted}} | You can see a point in both. The model is first shown beside the steel. Click a point of the model, then its place; and again for each point |

With two or three points, DetailCraft tells how far the later points are from where you put them. More than a few millimeters means a wrong unit or a wrong point.

## What is read

- **IFC:** IFC2x3, IFC4 and IFC4.3, with extrusions, faces, tessellations, repeated shapes and openings, and each piece's name, type, layer, level, system and properties.
- **STEP:** AP203, AP214 and AP242, with solids of plane, cylinder, cone, sphere, torus and free-form faces, and assemblies.
- **OBJ and STL:** triangles and polygons, STL as text or as bytes. An OBJ file's colors are in another file, which is not read.
- A file up to 200 MB, 200,000 pieces and 4 million triangles. One that is larger is refused, never shown in part: ask for it by floor or by system. A compressed file (.ifczip, .zip) must be unzipped first.

Reading is done apart from the screen, so you can stop it by closing the window. Nothing leaves your computer.

## See its pieces

In the {{ui:Reference models}} tab, click a model's name to open it.

- **Click a piece in the view** with {{ui:Select}} to see its name, type, size, volume and properties. {{ui:Hide this piece}} and {{ui:Hide this type}} are beside them.
- **List by** type, layer, level or system: a tick shows or hides each group, and the small square changes its color.
- **Search** a piece by its name or its id, and go to it.
- Fade the model, give it one color, or a color for each type, layer, level or system.
- Hide, lock, move, turn or delete it. A locked model cannot be moved.
- The view's section cuts it like the steel.

## Snap and measure

The placing tools catch the corners, the middles of edges and the edges of a reference model. {{ui:Reference models}} has two ways to measure:

- {{ui:Measure point to point}}: click two points.
- {{ui:Least distance between two pieces}}: click two pieces, of the steel or of a reference model. The shortest line between the two solids is drawn, or how far one is in the other is told.

## A newer revision

Press {{ui:Replace…}} and give the new file. It goes where the earlier one was. Then the view shows new pieces in green, those that are gone in red, moved ones in orange and those of another shape in purple, and the tab lists them, with {{ui:List of changes in Excel}}. When the whole model comes at another place, DetailCraft says by how much and offers to move it back.

Pieces are matched by the id they have in the file. When the two files have other ids, they are matched by name, size and place, and a piece that moved far may show as gone and new.

## Kept or linked

- **Kept in the model:** the file travels inside your `.detailcraft` file, packed. Whoever opens it, and whoever is in a [live session](topic:work-live), has it.
- **Only linked:** your file stays small. The next time you open it, DetailCraft asks for the model with {{ui:Give the file…}}, and knows whether it is the same one.

You can change this later. {{ui:Save a copy of the file}} gives back a file that was kept.

A model with a reference model in it needs this version of DetailCraft or a newer one. {{ui:Save for 0.10}} makes a copy without them.

## Good to know

- A piece that is not a closed solid is shown, and the clash check finds where its faces are crossed, but not what is wholly inside it.
- As many as 20 reference models can be shown at a time.
