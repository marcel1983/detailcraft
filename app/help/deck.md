---
title: Steel deck under a slab or on a roof
summary: Click a concrete slab and its steel deck is laid on the beams under it, cut at the edges and openings of the slab, and counted. The concrete in the ribs is taken into account, and each floor has a deck plan.
section: tasks
order: 42
keywords: steel deck, steeldeck, metal deck, composite deck, composite slab, roof deck, floor deck, deck, ribs, flutes, low rib, concrete over deck, LOSACERO, STUDRIBS, POURSTOP, shear studs, pour stop, edge form, STEELDECK, 1.5 x 6, 2 x 12, 3 x 12, losacero 25, type B, type N, puddle weld, 36/4, side lap, deck plan, slab on deck
---

{{ui:Steel deck}} is in {{ui:Assistants}} › {{ui:More}}. In the classic order it is at the end of {{ui:Place}} › {{ui:More}}. The panel of a slab has the button {{ui:Deck under this slab}}. In the {{ui:Drafting classic}} menus you can type `STEELDECK`, `STUDRIBS` and `POURSTOP`.

:::warning
The deck is laid out, drawn and counted. It is **not checked**: span, shoring, strength of deck, slab and beams, diaphragm, uplift, openings and fire are for an engineer.
:::

## Lay a deck under a slab

1. Start the command and click a slab. Click more slabs to do them together; a second click lets a slab go.
2. The sheets are shown at once. Choose the shape, the gauge and the direction. {{ui:Turn the ribs}} turns them a quarter of a turn. The program proposes the ribs across the beams that are there.
3. Look at {{ui:Depth of the slab}}. The line under it says how much concrete is over the deck. If you change the depth, the underside stays on the beams and the top goes up or down.
4. Press {{ui:Lay the deck}} or Enter. All of it is one undo step, also the new depth.

The deck follows its slab. Change the outline, the depth or the openings of the slab, or move a beam, and the sheets are laid again. Sheets under concrete are butted over a beam, not lapped.

## Shapes and gauges

Shapes that hold on to concrete stand first in the list. B and N are roof shapes: under a slab they are only a form for the concrete.

Of some shapes no public paper gives every size. For Losacero 25 you type the thickness and the average width of the low rib from the supplier's paper. Until then the concrete is counted solid, and the program says so.

What you leave empty is **not given** in the lists and drawings. Nothing is filled in for you.

## Fastening, openings and start line

These are folded. The heading of each shows what it has now.

- {{ui:Fastening}}: the fastener on the supports, its pattern, and the fastener on side laps with its spacing. Without them the deck plan says that the fastening is not given.
- {{ui:Openings}}: the openings are those of the slab. Say what is done at each one: nothing, a flat sheet, added bars or a steel frame. This is a note for the shop and the site, not a design.
- {{ui:Start line}}: where the first whole sheet begins. {{ui:Share it out}} makes the first and the last strip alike. {{ui:Put them on one line}} makes the ribs run on from the deck next to it.
- {{ui:Lengths and ends}} and {{ui:More}}: longest and shortest sheet, finish, weight, and how far the sheets go beyond each edge.

## When something does not fit

The panel lists what it found, and some lines have a button that mends it:

| What it says | What the button does |
| --- | --- |
| Beams stand into the slab, or are too low for it | {{ui:Put the slab on the beams}} moves only the slab |
| The bottom bars lie inside the ribs | {{ui:Take the bottom bars off}}, or {{ui:Lift them over the deck}} |
| The ribs do not run on from the next deck | {{ui:Put them on one line}} |
| A narrow strip at an edge | {{ui:Share it out}} |
| A deck drawn by points is under a slab | {{ui:Tie it to the slab}} |
| The slab changed, and a part of it has no deck, or the deck goes past its edge | {{ui:Under the whole slab}}. It is not there for a deck that you divided |

## A roof deck without concrete

Start the command and click the steel of a roof: two or more beams or joists side by side, in one plane. Three or more level beams that step up with the slope, as in an ordinary flat roof, are found too. The ribs go across that steel. {{ui:By points}} is for a floor or roof with no steel to click; a deck like that stays where you drew it.

A beam that stands upright under a slight slope is taken as a support while the edges of its flange are no more than 5 mm off the deck and the slope is no more than 10 %. The program proposes these limits; they are not from a code. Past them it says that the beam is not turned to the slope.

## Studs in the ribs

Shear studs under a steel deck can stand only in its low ribs. Select the beams that the ribs cross and press {{ui:Studs in the ribs}}. Each low rib over the beam gets a stud. In the panel of the beam you can choose:

- how many there are in each rib, one to three, and whether every rib has them, or every second or third;
- {{ui:A number I was given}}: the engineer's number is shared out among the ribs. When they do not all go in, the panel says how many did. The program does not work out how many a beam needs;
- under {{ui:More}}, the place in the rib, the distance from the ends of the beam, and if they are welded in the shop or on site.

**Studs never move by themselves.** When you change the deck, they stay where they are. The panel of the beam, the panel of the deck and the list of problems say how many no longer stand in a low rib. Press {{ui:Adjust studs}} to set them out again with the same choices. One undo takes it back.

Where the ribs run along the beam, a high rib may be right over it. The panel says so and offers to shift the start line of the deck, so that a low rib is there. The other decks on that line go with it. The panel also tells you when a stud stands on a high rib, is not wholly in the concrete, is too short over the deck or has too little concrete over it. These are rules of size and place, not a check of strength.

## Pour stops

A pour stop is the bent sheet that holds the concrete at the edge of the slab. Select the slab or its deck and choose {{ui:Pour stops}}: the panel of the deck opens at {{ui:Edges}}. Choose what closes the {{ui:Edge of the slab}}, and below it the {{ui:Edges of the openings}}. Open one edge in the list to give it something else.

- {{ui:Pour stop}}: its gauge comes from a table, by the depth of the slab and how far it goes past the beam. It is a table value, not a calculation, and it does not look at the turning of the beam. Where the table has no value the panel says {{ui:by an engineer}}. You can also type the gauge.
- {{ui:Bent plate}}: press {{ui:Make the plates}}. They are pieces of steel with marks and drawings of their own. When the slab changes, press {{ui:Make them again}}.

The leg on the beam, the lip, the length of a piece and the welds are proposals that you can change. The size of the weld is for the engineer to give. An edge with no beam under it needs its overhang typed, and no welds are counted there: how it is held is for the engineer to say. An edge beside another slab gets nothing.

## Concrete, lists and the deck plan

Concrete volumes leave out the ribs of the deck, so you order what goes in. The panel shows both numbers, with and without the ribs. The sheets are in the tab {{ui:Sheets}} of the lists, with the sheets of roofs and walls.

Each floor with a deck has a **deck plan** in the drawings: sheets with their marks and lengths, the direction of the ribs, the openings with their place, the fasteners and a section. It also has the number of studs on each beam, [40], their size and how far they stand from the middle of the rib, and the mark, gauge and overhang of each pour stop, PS1, with a section through the edge. When the beams do not all have the same studs, a letter after the number says which: [40] B. The stops have a list of their own. A deck on a slope of 1 % or more has a drawing of its own, seen square to it, with the same notes.

## What it does not do yet

- Only steel beams and joists are found. On beams or walls of concrete the sheets are laid, but without supports, and the program says so.
- Fasteners on beams that run along the ribs are not counted. The lists and the drawings say so.
- In the [IFC file](topic:ifc-export#sheets-and-steel-deck) the sheets have their ribs, but the slab over them is solid. Do not take concrete volumes from that file. The pour stops and the studs are in it too, and come back with it.
- The clash check looks at the sheets and the pour stops, and says what goes through them. It does not look at the studs, which go through the sheets on purpose.

See also [Cover a roof or a wall with sheets](topic:sheeting).
