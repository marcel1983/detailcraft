---
title: Tie rods with clevises and turnbuckles
summary: Turn a brace into a round bar with a clevis on a gusset at each end and a turnbuckle to tighten it, with the thread lengths on its drawing.
section: tasks
order: 34
keywords: tie rod, tension rod, round bar, rod bracing, clevis, turnbuckle, pin, threaded rod, left hand thread, gusset, brace, sag rod, connect
---

A tie rod is a round bar that works in tension only. At each end it is screwed into a **clevis**, whose two jaws go over a gusset with one bolt or pin through the three. A **turnbuckle** in the bar tightens it.

## Make a tie rod

1. Draw the brace from column to column (or beam) as any other brace, with any section, and select it.
2. In the {{ui:Connect}} group, open {{ui:More}} and choose {{ui:Tie rod with clevises}}.
3. Choose the {{ui:Bar}}, in inches or millimeters, and the {{ui:Pin or bolt of the clevis}}.
4. Tick {{ui:With a turnbuckle}} and say how far it is from the lower end, so that a person can reach it. In a short bar it goes in the middle.
5. Choose {{ui:Make}}. One undo takes it all back.

The section of the piece changes to the round bar, of A36 steel. A gusset the brace already had stays, with a clevis on it. An end that lands on no column or beam gets no clevis, and the window says how many there are.

With a turnbuckle the bar becomes two pieces, each with its mark. The window works on straight braces only, not on beams or on pieces that a form made.

## Change it

Select the gusset to change its clevis: {{ui:Clevis number}} at automatic takes the smallest that fits the bar and the pin. One too small is told, with the number that fits. Select the turnbuckle to change how far apart the bars stop inside it ({{ui:Between the bars' ends, inside}}, 75): that is what is left to tighten.

If you have two round bars of one size that meet end to end, {{ui:Turnbuckle}} in the same menu joins them.

## On the drawings and in the lists

- The sheet of each bar gives the length of its threads, and which one is **left hand**. A turnbuckle needs one of each.
- Clevises and turnbuckles are bought. They are one line each in the lists, with the weight of the table, and get no cutting file.
- Their sizes are typical, from Tables 15-4 and 15-6 of the AISC Manual (15th edition). What you buy may differ a little: check it with the maker before you cut the bars.

## What is not checked

The strength of the bar, its threads, the clevis, the pin, the gusset and the turnbuckle is not checked: the maker states the strength of what it sells, and an engineer has to choose them. The [frame analysis](topic:frame-analysis) takes the bar as one straight piece, pinned at its gussets. It can also put compression in it, and a tie rod carries none: your engineer has to leave the bar that would be pushed out of the count.
