---
title: Bolt lengths
summary: How long the bolts of a connection are made, from the table of their own standard, and how to bring older connections to it.
section: tasks
order: 33
keywords: bolt length, grip, allowance, washer, nut, thread, shank, run-out, stick-out, too short, too long, inch, fraction, A325, A490, F1852, F2280, A307, tension control, metric, order
---

A new connection, stair or form gives each bolt the length its own standard asks for. You can type another length; DetailCraft says when it does not fit.

## How the length is found

Length = the steel the bolt holds + every washer that is there + what the nut and the thread need for that diameter, up to the next length sold.

| Bolt | Where the numbers come from | Lengths |
| --- | --- | --- |
| A325, A490, F1852 and F2280 in inches, 1/2 to 1 1/2 | AISC Manual, 16th edition, Table 7-14, and ASME B18.2.6 | By 1/4 in. |
| A325, A490 in metric sizes, M12 to M36 | Worked out from the sizes in ASME B18.2.6M: the washer, the highest nut and how short a bolt may come | By 5 mm to 100, by 10 mm over it |
| A307 in inches | Worked out from the sizes in ASME B18.2.1 and B18.2.2, in the same way | By 1/4 in. |
| Any other, for example 8.8 or 10.9 | No table was read for it | Grip + allowance, up to 5 mm |

Plate washers and extra washers over a slot count too, under the head and under the nut. Under the bolts, {{ui:Properties}} says which of these was used.

For example, a 3/4 A325 bolt through 1 in. of steel: 1 + 5/32 for the washer + 1 = 2 5/32, so 2 1/4 in.

## Warnings

{{ui:Problems}} says it, with the length that would do, also for a length you typed:

- **Too short.** The steel, a washer and the whole nut do not fit.
- **The thread ends too soon.** The nut could meet the plain shank before it pulls the steel together. A shorter bolt or one more washer cures it.
- **An anchor rod** that stands out of its plate less than the height of its nut.

A strength check to AISC 360-22 that was told the threads are out of the shear plane looks at the bolt too. When the plain shank may end before the last shear plane, the bolts read "not checked", with the two distances.

## Connections made before

They keep the lengths, drawings and files they had, by grip and allowance, until you ask:

1. Choose {{ui:Bolt lengths by the standard…}} in the {{ui:Connect}} group's {{ui:More}} menu.
2. Read the list: each bolt, its length now, the new one, how many and where.
3. Choose {{ui:Change the lengths}}. One undo takes all of it back.

For one connection only, set {{ui:Bolt length}} to {{ui:By the bolt's standard}} in {{ui:Properties}}. Lengths typed by hand stay. Bolts put in one by one are counted, not changed: the model does not say what they hold.

## Good to know

- Lists and drawings write an inch bolt with its inches: 57.2 (2 1/4") in millimeters, 2 1/4" in feet and inches.
- These bolts are drawn with the true sizes of their head, nut and washer, in the view, in STEP and IFC, and in the [clash check](topic:clash-check).
- Inch bolts over 6 in. may come up to 1/4 in. short. At the worst, the end is then about 0.05 in. inside the nut. Suppliers may also sell those lengths by 1/2 in. only: ask yours.
- A model with these bolts needs a build that knows them. {{ui:Save for 0.10}} writes the lengths as plain numbers and says how many could not stay the same.
- The rule is an aid to ordering. An engineer and the supplier have the last word.
