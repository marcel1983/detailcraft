---
title: Exchange issues with other trades (BCF)
summary: Read the issue files of architects, engineers and other trades, go to the place, answer, and send your own from the view, the clashes or the problems, as BCF 2.1 or 3.0.
section: tasks
order: 49
keywords: bcf, bcfzip, issue, topic, coordination, clash, comment, viewpoint, snapshot, rfi, architect, engineer, mep, buildingsmart
---

An issue is a remark tied to a place in the model: a title, who has to act, a status, answers, and views with a camera, the pieces it is about and a picture. Programs for coordination exchange issues as BCF files. DetailCraft reads and writes versions 2.1 and 3.0, and keeps the issues inside the model file.

## Read a file

1. Drop the `.bcf` or `.bcfzip` file on the view, or choose {{ui:Issues with other trades (BCF)…}} in the {{ui:More}} menu of the {{ui:Output}} group and then {{ui:Read BCF…}}.
2. A window lists the issues and says how each one stands against the model: new, already here, or already here with something new. It also says how many of the pieces its views point at are in this model, and what was not understood. Untick what you do not want.
3. Choose **Take … issues**. It is one step of undo.

If an issue is already in the model, nothing said here is lost: the answers and views of both are kept, and the title, status and the other fields come from the one that was changed last.

## Work through the list

The {{ui:Coordination}} tab at the bottom holds the list. Show those that are not closed, those that are, or all; or find a word or a person.

- {{ui:Go to the view}} puts the camera where the other person had it and selects the pieces.
- Open an issue with a click on its title: description, answers, views and pictures. Write an answer; tick the box beside it to send your view and the selected pieces with it.
- Change the {{ui:Status}} there. {{ui:Edit…}} changes the title, type, priority, the person and the date.

Type your name once above the list: it goes on what you write.

## Make your own

- {{ui:New issue…}}: from the view as you see it, with the selected pieces and a picture.
- {{ui:From the clashes}}: one for each pair of pieces that the last [clash check](topic:clash-check) found. The {{ui:Clashes}} tab has the same as {{ui:Make issues (BCF)}}. After a [check by rules](topic:clash-check#send-clashes-to-other-trades) the pieces of other trades are in it too, and the state of each clash. Made again, a clash that is in the list already is not put in twice.
- {{ui:From the problems}}: one for each line of the {{ui:Problems}} tab.

## Send a file

Choose {{ui:Write BCF…}}, the version, and all issues or those the list shows now. Version 2.1 is the one most programs read.

What other programs wrote in an issue and DetailCraft does not use (links, documents, clipping planes, colors, and what a program adds of its own) is kept and goes back in the file. When an issue came in one version and you write the other, what that version has no place for is named after writing.

:::tip
The other program finds the pieces by the ids of the IFC file. Send it the IFC file of this model too ([Export IFC](topic:ifc-export)), written from the same model.
:::

## Good to know

- Try the file in the other program before you count on it.
- Files up to 200 MB are read. Pictures have to be PNG or JPG. A link in an issue is kept, never opened.
- The issues are not on the drawings and do not change a sheet's model reference.
- A copy saved with {{ui:Save for 0.10}} goes without them.
- DetailCraft does not connect to an issue server: you exchange files.
