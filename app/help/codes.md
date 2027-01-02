---
title: Codes of a project
summary: One screen shows the steel, concrete and masonry codes of a project, what each one is used for, and what would be judged differently before you change it.
section: tasks
order: 40
keywords: code, codes, design code, standard, steel code, concrete code, AISC, Eurocode, EN 1993, EN 1992, ACI 318, NTC, masonry code, change the code, unknown code, CODES, CODIGOS
---

Press {{ui:Codes of this project}} under the name of the model. In the {{ui:Drafting classic}} menus you can type `CODES`.

- {{ui:Steel}}: the strength of members and bolted connections, and the distances between bolts. It is the same choice as in the {{ui:Analysis}} tab. With none chosen, each bolt is judged by its own grade.
- {{ui:Concrete}}: laps, anchorage and hooks of bars, and the checks of reinforced concrete. It is the same choice as in {{ui:Design code and materials}} of the {{ui:Concrete}} tab.
- {{ui:Masonry}}: where the tie-columns and bond beams of [confined walls](topic:block-walls#tie-columns-and-bond-beams) go and how they are detailed, not their strength. With none chosen they are compared with NTC-Mampostería 2023 too, and their sheets say that none is chosen. The text that was read is not the official copy.

## Change a code

1. Choose another code in the list. Nothing is changed yet.
2. Read what would be judged differently: elements whose bars get other lengths, checks that do not pass, connections whose bolt distances follow another code, and whether the analysis has to be run again. In a large model press {{ui:Show what would change}} first.
3. Press {{ui:Use this code}}. It is one undo step.

Another steel code also brings its usual steel grade. A bar placed by hand keeps its shape, but a hook or a lap that follows the code can change its length, and the screen says how many. Bars taken from a file keep their lengths.

:::warning
Changing a code does not check the design of the structure. The responsible engineer chooses the code.
:::

## A concrete code that is not known here

A file can name a concrete code that this version does not have. The name is kept and shown, and the screen says with which code the lengths are worked out meanwhile. If you choose another one, only Undo brings the first back. A copy saved for version 0.10 cannot have that name, and you are told.

Looking at this screen stores nothing in the file. In a central project only those who may change everything can change a code; the others can read them.
