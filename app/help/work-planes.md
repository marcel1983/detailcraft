---
title: Draw off the grid and in a work plane
summary: Catch ends, middles and faces of the steel, type points from a picked one, set a work plane on a level, a grid line, three points or a face, and keep it with a name.
section: tasks
order: 32
keywords: work plane, workplane, snap, snaps, object snap, osnap, off the grid, offset, relative, polar, coordinates, distance along, midpoint, endpoint, face, sloping, roof plane, named plane, move and copy in a plane, elevation of a plane
---

Not all steel starts on a grid crossing. While you place something, the pointer also catches places of the steel, you can type a point, and a work plane keeps every point in one flat place: a frame line, a roof slope, the face of a column.

## Catch places of the steel

Choose a placing tool ({{ui:Column}}, {{ui:Beam}}, {{ui:Brace}}, {{ui:Plate}}, {{ui:Footing}} and the others) and move the pointer near what you want. A small sign beside it says what is caught, and the status bar where that is. Under {{ui:Points}} in the {{ui:Properties}} panel, tick what the pointer catches:

- **{{ui:Grid crossings}}**, of every grid.
- **{{ui:Ends}}**, **{{ui:Middles}}** and **{{ui:Crossings of pieces}}**: on the line that a member is drawn by, not on its cut steel.
- **{{ui:Square to a member}}**: the place of a member that is square across from the first point.
- **{{ui:Corners of the steel}}** and **{{ui:Edges of the steel}}**: of the pieces as they are built, plates too.
- **{{ui:On a member or grid line}}**: any place along it, rounded to {{ui:Pick step (mm)}}.
- **{{ui:Any point of the plane}}**: empty space too, on the work plane, or on the level or line you look at.

**A distance along a member.** Type it in {{ui:Distance along a member (mm)}}, for example `1500`, and point at the member near one of its ends: the place 1500 mm from that end is caught.

## Type a point

Type in {{ui:Type a point}} and press {{key:Enter}}:

| Type | It is |
|---|---|
| `6000, 7000, 4000` | x, y and z in the building |
| `1200, 800` | across and up on the work plane; only when there is one |
| `@1500, 0` | from the last point: on the work plane its two directions, else x and y (and z) of the building |
| `@2000<45` | 2000 mm from the last point at 45 degrees |

The last point is the one you clicked or typed. To measure from another one, choose {{ui:From a point…}} and click it: it places nothing. The text above that button says where you measure from.

## Set a work plane

The list {{ui:Work plane}} in the view bar has the levels, the lines of every grid and the planes you kept. The plane a [background drawing](topic:backgrounds) lies on is taken from its settings, with {{ui:Draw on its plane}}. Under {{ui:New}}:

- **{{ui:Three points…}}**: its zero, a point along its first direction, and any other point of the plane.
- **{{ui:Face of the steel…}}**: click a face of a member or a plate. On a curved member the plane touches the face where you clicked, and a face that stays flat along the bend is one plane. Bent and formed plates have no single face; use three points.

While a plane is in use its name stands in the view bar and it is drawn in the model with its two directions, x′ and y′. Every point you pick or type falls on it: something caught in front of it or behind it is brought square onto it, and the sign says by how much. {{ui:Look at it}} turns the view square to the plane. {{ui:No work plane}} takes it away.

Under {{ui:Work planes}} in the {{ui:Model}} panel you can move the plane toward you or away by a distance, and keep it.

## Move and copy in the plane

- Drag a selected piece: it stays in the plane, and its ends catch the places in it.
- Choose {{ui:Move}} ({{key:M}}), click the point to move from and the one to move to, or type `@1000<90`. Tick {{ui:Keep the original (make a copy)}} in the panel to copy instead.

## Keep a plane with a name

1. Under {{ui:Work planes}}, type a name and choose {{ui:Keep}}.
2. It is now in the work plane list and in the {{ui:Elevation}} list, where it has its own {{ui:Depth}}.
3. Tick {{ui:Drawing}} beside it to get an elevation of it in the [drawings](topic:drawings), with the grid lines that pass it, and its levels when it is upright. The sheet appears once there are members within its depth.

:::note
A kept plane stays where it is. It does not follow the column or beam it was taken from: when the steel moves, take the plane again.
:::

A file with further grids or kept planes cannot be opened by older versions. {{ui:Save for 0.10}} writes a copy without them and says how many were left out; the steel stays where it is.

See also [Set up grids and levels](topic:grids-and-levels) and [Place columns, beams and braces](topic:place-members).
