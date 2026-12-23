---
title: Make a truss, a portal frame or a spiral stair from a form
summary: Fill in a form, see the steel it makes, and put it in the model in one step as ordinary members, connections and welds. Open the form again later to change it.
section: tasks
order: 39
keywords: form, generator, truss, pratt, howe, warren, fan, bowstring, joist, portal frame, rigid frame, shed, warehouse, haunch, knee, ridge, purlin, girt, sag rod, fly brace, eave strut, bracing, door, spiral stair, helical stair, center post, sleeve, tread template, camber, work point, tapered
---

{{ui:From a form}} in the {{ui:Place}} group makes a whole piece of structure from a few numbers: a truss, a row of portal frames with their roof, or a spiral stair. A picture shows the steel before it is made. What it makes is **ordinary steel**: it is numbered, drawn, listed and sent to files like steel you placed by hand.

**No strength is checked here.** The sections, plates, bolts and welds in the form are yours or the engineer's. The values it opens with are only a place to start.

## Make one

1. Press {{ui:From a form}} and one of the three {{ui:New truss}}, {{ui:New portal frames}} or {{ui:New spiral stair}} buttons.
2. Say where it goes. A truss can go from one grid crossing to another ({{ui:From crossing}}, {{ui:To crossing}}). Portal frames can stand on a grid you have, turned ones too ({{ui:On a grid}}), or make one ({{ui:Make a grid on its lines}}).
3. Change the values. Lists of lengths are typed as `1500 4x1800 1500`. Lengths can be typed in feet and inches too.
4. Look at the picture and at the lines under it. A line in red must be put right first. The others tell you what to look at.
5. Press {{ui:Make it}}. {{ui:Undo}} takes it all out in one step.

## Change it later

Select any of its members and press {{ui:Open its form}} in Properties, or press {{ui:From a form}} and pick it from the list. Change a value and press {{ui:Make it again}}. The pieces that stay keep their numbers, and so do your own connections and welds on them.

You can also change its steel by hand. The form sees it: before it makes the steel again it lists what you changed and asks.

- {{ui:Keep what I changed}} leaves those pieces as they are and takes them out of the form. The rest is made round them.
- {{ui:Make those again from the form}} throws your changes away.

{{ui:Take it out of the form}} in Properties does the first for one piece at any time. {{ui:Keep the steel, drop the form}} in the list does it for all.

When you move, turn or copy **all** the steel of a form, the form goes with it. When you move only part of it, or mirror or lean it, that steel leaves the form and stays as ordinary steel.

If a grid under portal frames changes, the frames stay. The form says that the grid was changed, and {{ui:Take the grid as it is now}} brings them to it.

## Trusses

- **Shapes**: parallel chords, one slope, pitched to a middle ridge, or a bowstring made of straight pieces. **Webs**: Pratt, Howe, Warren with and without verticals, and fan.
- **Panels**: how many, or their lengths.
- **Chords**: wide flange, channel, tee, square or round tube, or double angle. **Webs**: single or double angle, channel, tee or tube. The form refuses a pair that cannot be joined and says which to use.
- **Joints**: webs welded straight to the chord, or plates with the webs welded or bolted to them.
- **Work points**: with no eccentricity all lines meet at one point. When the webs would touch, the form can move the work points out and says by how much; the engineer must know it.
- **Splices** in the panels you name: butt welds for tubes, bolted plates for wide flanges.
- **Camber** at the middle, with the figure for each panel point. The model is drawn without it; the chords' drawings say it.
- **Ends**: left free, joined to the columns that are there, or on bearing plates bolted to the beam or plate under them.

## Portal frames and their roof

- One or more spans, bays by a list, a ridge in each span, one ridge over all of them, or a single slope.
- Rolled or tapered members, haunches, bolted end plates or a mitered knee, a bolted ridge and base plates with anchor rods.
- **Purlins and girts** in Cs, Zs, channels or tubes on cleats: with a gap at the frames, lapped (channels back to back) or in one length.
- **Doors** in the side walls. Write `L2 3000x3000` for the left wall, second bay, width by height. The girts stop at the jambs.
- **Sag rods, fly braces, eave struts**, and crossed angles in the roof and wall bays you name.

## Spiral stairs

- A center post, a sleeve for each tread or treads welded to the post, treads of plate, pan or a frame for bought grating, a landing with its guard, handrail and balusters, and an outside stringer if you want one.
- With no number of risers it takes the fewest the chosen rule allows. Riser, tread depth at the walking line, clear width, headroom, rail height and the gap between balusters are held against the rule you choose. When a limit was not read in the code itself, the form says so: check it before you rely on it.
- The rail and the outside stringer are made in the model as short straight pieces. The form and the sheet give the radius, slope and length to have them rolled in one.

## Its sheet

A truss and a spiral stair each have a **setting-out sheet** at the end of the drawing set. The truss sheet has the work points, the panels, the heights, the camber and the mark of each piece. The stair sheet has the tread template with the place of every corner and baluster, and the outside stringer unfolded. These sheets show what the form says; a piece you changed by hand is right on its own drawing.

## Good to know

- Not made here: crane brackets, cladding, posts in end walls, nested laps of Z purlins, wide flange chords in a truss that ends in a point with plates, and the joint of a stair's landing to the floor.
- Haunches, tapered members, truss joints and the bracing plates have no connection check. Where a joint is one of the program's own connections, such as an end plate, its checks work as usual.
- The nuts of sag rods are not in the lists.
- {{ui:Save for 0.10}} leaves the forms out. Their steel is in the copy as ordinary steel.
