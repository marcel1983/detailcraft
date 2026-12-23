---
title: Connections of your own
summary: Model a joint once, save it as a connection of your own with the numbers you want to change, put it at many joints of other sizes, and change it everywhere at once. No programming.
section: tasks
order: 62
keywords: my connections, own connection, custom connection, user connection, save joint, parametric, formula, condition, numbers, library, export, import, take apart, similar joints, MYCONN, SAVECONN, TAKEAPART
---

When the program has no connection like the one you need, model it once with loose plates, bolts and welds, and save it as **my connection**. It then goes at other joints and fits itself to the members there. When you change it, every joint made with it changes.

:::warning
The strength of a connection of your own is not checked. Its drawings and lists do not say that it is.
:::

## Make one

1. Model the joint by hand: the plates, their holes, the bolts and the welds.
2. Mark the plates and other loose pieces, and choose {{ui:Connect}} › {{ui:Save as my connection…}}. The members they join are found by themselves. The same command is in the menu of the right button in the view, in the ribbon and in the toolbox. In the {{ui:Drafting classic}} menus you can type its name: `SAVECONN` here, and `MYCONN` and `TAKEAPART` for the two below.
3. Go through the five steps. The picture is made again after each change, by the same code as the model.
   - {{ui:Pieces}}: names, steel, thickness, bolts and welds. Add, copy or remove a plate, and say when a piece is made only in some joints.
   - {{ui:The joint}}: where the beam stops, its copes, and the steepest beam it may go on.
   - {{ui:What each piece follows}}: which face each side follows, and at what distance. Questions at the top say what was not certain from the model.
   - {{ui:Numbers}}: the sizes, with their names. Tick the ones that may be changed at each joint, and give them a least and a most.
   - {{ui:Try and save}}: other sections, the other places of the project, and whether it gives the same steel as what you modeled. If it does not, every difference is listed.
4. Press {{ui:Save}}. With the tick {{ui:Put it in the place of what was modeled}} the loose pieces are replaced by the connection.

You can also start from a connection of the program: select the joint and press {{ui:Make my own from this…}} in {{ui:Properties}}.

## Formulas

A box takes a number, or a formula that starts with `=`:

| You type | It means |
|---|---|
| `75` | 75 mm |
| `=beam_d/2` | half the depth of the beam |
| `=(rows1-1)*step1+70` | as tall as its bolts, with 35 mm at each end |

{{ui:Names for formulas}} lists the names you can use, with their value at this joint. Formulas have `+ - * / ( )` and `round`, `ceil`, `floor` and `abs`. What cannot be read is not taken: the message says what to change.

{{ui:Make it only in some joints}} compares two numbers. A seat with `=beam_d` {{ui:is more than}} `400` is made only for beams deeper than 400 mm.

## Put it at joints

1. Mark the members, or nothing for the whole project, and choose {{ui:Connect}} › {{ui:My connections…}}.
2. Press {{ui:Put at joints…}}. The places are listed by section. Where it cannot go, the reason is given. Where it can go with a warning, the warning is there before you put it, and a place where two things would be in the same space is not ticked.
3. Take the tick off the ones you do not want, choose the side, and press the button. It is one undo step.

## Change it

- **At one joint:** select it and type in {{ui:Numbers of this joint}}. An empty box follows the connection.
- **At several joints:** select them all; the same boxes change them together.
- **Everywhere:** press {{ui:Change the connection…}}. Before you save, step 5 says how many joints change, which ones keep a value of their own, and which could no longer be made.

{{ui:Take apart…}} turns one joint into loose plates, bolts and welds again. It no longer follows the connection.

Build 0.10 has no connections of your own. {{ui:Save for 0.10}} writes their joints as loose plates, bolts and welds. If one joint cannot be written so, no copy is saved and the message says which one.

## Use it in other projects

In {{ui:My connections…}}, {{ui:Keep on this computer}} keeps it in this browser. {{ui:Save as a file}} makes a file you can send, and {{ui:Open a file…}} brings one in. A project file always carries the connections it uses.

A file from somebody else is only read as numbers and names. Nothing in it is run.

## Limits

- What cannot be made is refused with the reason: a hole cut open by an edge or a cope, a bolt that runs into steel, a formula that goes round in a circle. What can be made but is doubtful is a warning.
- A weld goes where its two pieces touch, along one line or all round, or along a line of its own when it was modeled so.
- For the end of a beam at a column or at another beam's web, two pieces end to end, and the foot or top of a column. Not yet for braces, skewed beams or more than two members.
- Bent plates, beveled edges and slots cut in tubes are not kept yet. The message names the piece.
- Clearances to other steel near the joint are not looked at: run the [clash check](topic:clash-check).

Next: [Holes and copes](topic:holes-and-copes), [Connection templates](topic:connection-templates).
