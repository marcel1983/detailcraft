---
title: Export IFC for coordination
summary: Write an IFC 4.3 or IFC4 file of the whole model, steel, bolts, footings and rebar, to share with architects, engineers and other software.
section: tasks
order: 130
keywords: ifc round trip, round trip, kept, left out, built-up beam, weld size, ifc, ifc4, ifc 4.3, ifc4x3, ifc version, ifc2x3, bim, export, import, import ifc, holes, bolts, loose bolts, openings, fasteners, coordination, model exchange, step, openbim, clash, viewer
---

The IFC export writes the whole model as one IFC file, IFC 4.3 or IFC4, that BIM software and IFC viewers can open.

## Export

1. Choose {{ui:IFC}} in the {{ui:Output}} group.
2. Pick the {{ui:IFC version}}: {{ui:IFC 4.3 (ADD2)}} or {{ui:IFC4 (ADD2 TC1)}}. The last one you picked is highlighted.
3. The browser downloads `<name>.ifc`. For IFC4 the status bar says what went in, for example "IFC4 exported: 25 parts, 88 fasteners, 7 footings, 132 bars."

IFC 4.3 is written as IFC4 first, then moved to 4.3 with every value checked against the 4.3 schema. Nothing is left out without a note: when the move has anything to say, the status bar shows how many notes there are and the first few.

If the model has no parts, footings or bars, the status bar says "Nothing to export yet."

## What is in the file

| In DetailCraft | In the IFC file |
|---|---|
| Each level | A building storey (IfcBuildingStorey), under one project, site and building |
| Grids | An IfcGrid with its axes and labels for each grid, straight, skewed or radial |
| Columns, beams, braces | IfcColumn, IfcBeam, IfcMember (brace), each an extrusion of a standard profile shape with its real dimensions |
| Plates, end plates, base plates | IfcPlate |
| Holes and copes | Openings (IfcOpeningElement) cut from the part |
| A member and its welded plates | An assembly (IfcElementAssembly) tagged with the assembly mark |
| Bolts and anchor rods | IfcMechanicalFastener with diameter and length |
| [Shear studs](topic:place-members#put-shear-studs-on-a-beam) | IfcMechanicalFastener of type STUDSHEARCONNECTOR, one for each stud; the ones welded in the shop are in their beam's assembly |
| Footings | IfcFooting (pad footing), with the concrete text as its material |
| Each bar | IfcReinforcingBar with its bar mark, diameter, area and length, swept along its true centerline with real arcs at the bends |
| [Generic walls](topic:reinforced-concrete#generic-walls) | IfcWall with its openings and its type, marked as not load-bearing, with no material and no quantities |
| [Walls of block and brick](topic:block-walls) | IfcWall with its openings, the size of its piece as its material, and its net area; the pieces are not in the file. Of a confined wall also its tie-columns, its bond beams and their bars |
| [Sheets of roofs and walls](topic:sheeting), trims | IfcCovering, one for each sheet and each run of trim |
| Gutters and downspouts | IfcPipeSegment, one for each part of a gutter and each leg of a downspout |
| [Steel deck](topic:deck) | IfcPlate, one for each sheet |
| [Pour stops](topic:deck#pour-stops) | IfcPlate, one for each run along an edge, with the ObjectType POUR STOP. An edge of bent plate is in the file with the steel |

Each part's tag is its part mark. Each element also carries a "DetailCraft" property set with its marks, profile and weight. Each element sits in the highest storey at or below its lowest point. Materials are grouped by grade. A curved (rolled) member is written as it is rolled: each bend is its section turned about an axis (IfcRevolvedAreaSolid), each straight run an extrusion, end to end. A helix, and an end that is no plane once it is rolled, is a mesh within 0.5 mm of the true shape. Its set also has the radius, chord, rise and developed length, and for a helix its radius in plan, turn, height and twist. A beam's camber is a property, Camber: the beam itself is written straight.

## Sheets and steel deck

Every sheet, trim, gutter, downspout and pour stop has its marks, its surface, its shape and thickness, and its weight. The screws are not in the file.

- **A slab over steel deck is solid in the file**, without the ribs. Do not take concrete volumes from it. The status bar says so after the export, and the slab says so in the file. The volume without the ribs is in the concrete lists of DetailCraft.
- When you import the file again, each surface is made again from the record that DetailCraft wrote in it, with its openings and trims. It comes in **by points**: it no longer follows the building form or the steel it was laid on. A deck stays under its slab, and its pour stops are worked out again from the slab and the beams in the file; without the slab they do not come back, and the report says how many. If the beam of an edge is not in the file, as in a file of one phase or of some pieces, its stops have no overhang, or one measured to another beam: the report says at how many edges the stops are not as in the file. The plates of an edge of bent plate do not come back: the deck says so, and {{ui:Make the plates}} makes them again. If another program changed the sheets, those changes are not read. In a file of one phase, a ridge or valley whose other surface is not in the file does not get its trim or gutter again; the report says how many. A downspout with no wall behind it, as in a valley, is measured from the foot of its column afterwards; its height over the foot is changed so that it ends where it did.
- The sheets are not in an export by level.
- Welded mesh is not in the file.

## Stable ids for re-exports

Every element's IFC id (GlobalId) is worked out from a number the model keeps in its file and the element's own id in the model. Export the same model twice and the ids match, so software that compares versions can tell what changed.

:::warning
A model saved before models had that number has its ids worked out from its name instead: renaming such a model changes every id, so keep its name the same between issues of a project.
:::

## Check it

DetailCraft's IFC files are read back by an independent IFC reader in its test suite. Programs differ in how they read IFC, so open the file in the software your team uses before you rely on it. CadCraft's BimCraft app opens IFC files too.

## Not yet

- Bringing connections and footings back from an IFC file (see What an IFC round trip keeps and what it leaves out, below). {{ui:Import IFC}} brings in beams, columns, members, plates, grids, levels, holes, copes and bolts, and lists what it left out.
- Analytical or structural-analysis data.
- Anything other than the IFC4 reference view.

## Import

{{ui:Import IFC}} in the {{ui:File}} group (or dropping an `.ifc` file on the view) makes a new model from an IFC2X3, IFC4 or IFC4X3 file:

- **Beams, columns, members (braces) and plates** whose body is one extruded profile DetailCraft knows, matched to the catalog or kept as a custom profile; **grids** and **levels** from the file's grid and storeys.
- **Holes:** every round opening (IfcOpeningElement voiding a part that came in) square to one of the part's faces: the web or flanges of an I-shape, channel, tee or Z, a tube's walls, a plate, an angle's legs. Slotted openings with half circles for ends come in as slotted holes. A hole through both side walls of a tube comes in as one hole; one through its top and bottom, or through both flanges, as a hole in each. An opening with no depth cuts nothing and is listed instead.
- **Plates of any outline:** straight edges, arcs, circles and voids, in any placement; see [Plates of any shape](topic:shaped-plates).
- **Assemblies:** the parts of an IfcElementAssembly stay together, led by the heaviest.
- **Copes:** a rectangular opening that takes the full width of an I-shape or channel from one end, down from the top or up from the bottom.
- **Slots in tubes:** a rectangular opening through one wall or both of a rectangular or round tube, at its end or along it, and a slot with a half circle at its end, as DetailCraft writes them.
- **Rolled members:** a body of one section turned about an axis, alone or end to end with straight runs, from any program, comes in as a member rolled in those runs, with its holes, square copes and end cuts. A helix comes in from DetailCraft's own files only; from others the report lists it.
- **Bolts:** every IfcMechanicalFastener or IfcFastener, with its diameter, length, grade and kind (bolt or anchor rod), as a **loose bolt**. A fastener that holds several rods comes in as that many bolts. Loose bolts show in the view, the bill of materials and the IFC export, and stay where they are when you move members. The {{ui:Properties}} panel, with nothing selected, counts them and has {{ui:Remove loose bolts}} for when you add connections instead.

The report lists everything else by class with the reason it was left out: walls and slabs of other programs, footings, rectangular holes, openings turned at an angle to the part, bent plates, connections (an IFC file carries their plates and bolts, not the rule that made them). It also warns when something came in only in part: a member with a cut that could not be read, a member with no material (its part type is looked at too) and the grade put in its place, grid lines over the 60 a model holds each way.

## What an IFC round trip keeps and what it leaves out

A round trip is {{ui:IFC}} in the {{ui:Output}} group, then {{ui:Import IFC}} on that file. Each line below is checked by the test suite on a real export and import.

**Kept**

- The phase of each steel part (not the phase's name), and a part's material; a part with none takes its type's, and when the file has none the usual one for its kind is used and the report says how many.
- Every part: members and plates (plates of any outline), their profiles, levels and grids. Grid lines in one direction only are not written: an IFC grid needs both, and the status bar says so.
- Round and slotted holes, and rectangular copes at the end of an I-shape.
- Rolled members, with the same runs, radii, holes and copes. A member rolled only by its rise stays one; if an end was cut at an angle, it comes back as a run with ends that follow the curve, and a cut that is no plane once it is rolled comes back as the plane nearest to it: the report says how far off.
- Bolts, as loose bolts with their diameter, length and grade.
- Assemblies: the parts stay together, with the same assembly marks.
- Sheets of roofs, walls and decks, with their trims, gutters, downspouts and pour stops, from their own record ([Sheets and steel deck](topic:ifc-export#sheets-and-steel-deck)).
- A built-up (tapered welded) beam comes back as **one controlled member**: the web depth at the start and at the end, the flange width and thickness and the web thickness are in the file, so {{ui:Properties}} offers the beam's controls again and changing an end depth rebuilds all three plates. See [Tapered welded beam](topic:tapered-beam).
- The weld size (for example 6 mm) of a plate welded to a member, and its kind and length: the file carries all three as the "DetailCraft" property set on each plate (and the sizes on the beam's assembly), where other software can read them. On import DetailCraft reads the size and works the length out again from the plates.

**Left out on purpose**

- Connections as connections. An IFC file holds a connection's plates and bolts, not the rule that made them, so the plates come back as plain plates and the bolts as loose bolts. Many can be made into connections again: see [Joints from an imported model](topic:imported-joints). Change the connection before you export, or add a new one after the import.
- The welds on connection plates. They belong to the connection, so they are not in the file.
- Footings. They are listed in the import report and not brought in.

**Files from other programs**

A file made by other software has no DetailCraft properties. Plates that were grouped as an assembly come in as separate plates welded to the heaviest one, and the import report says that the weld sizes and the beam's controls are not restored. Set them again on the web plate.

Older files made by this app import as before. Exporting the same model twice still gives the same ids.
