---
title: Send to production
summary: Freeze what goes to the shop: its marks, quantities, part and assembly drawings, lists and NC files stay as they were sent while the rest of the project keeps changing.
section: tasks
order: 46
keywords: send to production, release, freeze, frozen, sending, shop, fabrication, revision, call off, void, quantity, marks, lot, partial release, change after sending, reissue
---

{{ui:Send to production…}} is for a project where one part goes to the shop now and another part is still going to change. What you send stays as it was sent, with its marks, quantities, part and assembly drawings, lists and NC files, and what you change, number or draw later does not touch it.

## An example

There are six equal beams W16x26 of 6 m, all with the mark B1. Three go to the shop today. The client is going to change the other three.

| Moment | The three that went | The other three |
|---|---|---|
| Before sending | B1, quantity 6 in all | B1, the same six |
| You press {{ui:Send to production}} for three | B1, quantity 3, drawing A-B1 rev A. Frozen | They become B2, quantity 3. Nothing has been issued for them yet |
| You make those three 7 m long | B1, quantity 3: the same | B2, 7 m, quantity 3 |
| You add one more beam of 6 m, equal to B1 | B1, quantity 3: the same | The new one gets another mark, B2, and the 7 m ones become B3: what has not gone can still change its mark |
| You ask for the files again a month later | The same lists, NC files and drawings that went | Not in those files |

B1 is closed: no other piece gets that mark, and its quantity stays 3. If somebody tries to change one of the three, the program refuses and says in which sending it went.

## Before you press it

- The connections of what goes are made. A connection added later puts holes or plates in the piece, and that is refused.
- {{ui:Problems}} has nothing serious about those pieces.
- You have looked at the drawings of those pieces, their dimensions and notes.
- You know which pieces go: a phase, a lot, those you pick, or an area.
- The model is saved.

## Send

1. Open {{ui:Production…}} in the {{ui:Output}} group's {{ui:More}} menu, and in {{ui:Sendings}} press {{ui:Send to production…}}. The same command is in the {{ui:More}} menu. If you had picked pieces in the model, those are proposed.
2. In {{ui:Pieces}}, choose the {{ui:Phase}}, the {{ui:Lot}}, **Picked in the model** or the {{ui:Area}} between grid lines and levels.
3. Give a {{ui:Name}} if you want one, such as Columns, and check the {{ui:Date}} and the {{ui:Person}}.
4. In {{ui:What they get}}, choose what happens to the equal pieces that stay. The usual choice is the first ([the three choices](topic:send-to-production#equal-pieces-that-stay)).
5. Read {{ui:Check before sending}}. It has the marks and quantities that go, the marks that change for the pieces that stay, the sheets with their revision and the NC files. Pieces that already went are not sent twice.
6. If there is something to look at with care, such as a serious problem or a mark without a drawing, tick {{ui:I have seen this and want to send it as it is}}, or press {{ui:Cancel}} and correct it.
7. Press {{ui:Send to production}} below. Save {{ui:Lists (Excel)}}, {{ui:NC files}} and {{ui:Drawings (PDF)}} and give them to the shop.

The **?** button closes the window and opens this page; what you typed is there when you open it again. Nothing is written until step 7, and one {{ui:Undo}} takes all of it back. {{ui:Keep a version of the model with this sending}} also keeps the whole model of that day, to [compare or go back](topic:versions-and-compare). {{ui:Mark these pieces as issued to the shop}} puts that stage in [Production](topic:production).

### Equal pieces that stay

| Choice | What it does | When |
|---|---|---|
| {{ui:A new mark, for assemblies and parts}} | The mark that went is closed. Equal pieces that stay, or are made later, get another | Almost always |
| {{ui:A new mark for assemblies; equal parts keep theirs}} | The beams get another mark, but a plate or angle that is the same everywhere keeps one mark, and each sending says how many it takes | Clips and plates that repeat in the whole project |
| {{ui:The same mark; they are counted in the next sending}} | B1 stays B1 for all, and the drawing and lists of each sending give only their own quantity. The next sending of B1 is its next revision | When the shop wants one mark for equal pieces, in parts |

## What is frozen, and what is not

| Frozen | Not frozen |
|---|---|
| The shape, place, holes, cuts and welds of the pieces | General plans, elevations and site connection details: they follow the model. The marks that went do not change on them |
| Assembly and part marks | The pieces that did not go, also those that join the ones that went |
| Quantities | IFC, KISS, plate DXF and [plate layouts](topic:plate-nesting): they are made with today's model |
| Part and assembly drawings, with their revision | Stages, lots and truck loads: you keep marking what is done |
| Lists: parts, assemblies, shop and site bolts, welds, cuts and plates, and the NC files | Concrete and its bars: they have [their own record of what was sent](topic:reinforced-concrete#marks-after-a-list-was-sent) |

The lists and the NC files are the same files, byte for byte. In the drawings each line, text and quantity is as it was sent; only the PDF around them is written again.

A piece that stays and joins one that went can change, but not in a way that changes the holes, plates or cuts of the one that went. For example, a deeper beam needs other holes in its column: if the column went, the change is refused, and the message says what to do.

## Get the files again

1. In {{ui:Production}} › {{ui:Sendings}}, click the sending in the table, unless its details are already below it: the one just sent is open.
2. Under {{ui:Files as sent:}}, press {{ui:Lists (Excel)}}, {{ui:NC files}} or {{ui:Drawings (PDF)}}.

They come out as they went, whatever the model is now. {{ui:Color the model by sending}} shows which pieces went in each one, and {{ui:Show in the model}} picks those of one.

## Change something that already went

Tell the shop first. Then:

1. In {{ui:Sendings}}, click the sending, if its details are not open, and press {{ui:Open a revision}}….
2. Choose whether the whole sending can change or only the pieces picked in the model. If the shop has already cut or welded something, the window says so. Write the {{ui:Reason}} and press {{ui:Open the revision}}.
3. Change the model. {{ui:What is different}} says which pieces changed, were deleted or were added, and what the shop had already done with them.
4. Press **Send revision B** (or C, and so on), read what goes and send it. The shop gets a new package. Only the sheets that changed are issued again.

What went before is kept under {{ui:Before}}, with its own files. When only some pieces of a mark change, those get another mark and the others keep theirs: of three B1, if one is made longer, B1 stays for two and the third gets a new mark. If all three change alike, they stay B1. But if the same mark also went in another sending, the changed ones always get a new mark, so that no mark names two different pieces in the shop.

If you opened the revision for some pieces only and another piece of that sending has to change too, pick it in the model and press {{ui:Add the picked pieces}}.

If in the end nothing changes, press {{ui:Close without changes}} and the pieces are frozen again.

### Add equal pieces

- **To the same sending:** open a revision, pick the new pieces in the model and press {{ui:Add the picked pieces}}. They take the mark that went, and the revision says the new quantity. From then on they go with that revision: another sending leaves them out and says so.
- **In another sending:** model them and send them when it is time. They have a mark of their own.

### Take a piece away, or the whole sending

- One piece: open a revision for it, delete it from the model and send the revision. It is listed as deleted, in the window and in the lists the shop gets. If nothing of the sending is left, send the revision all the same: it tells the shop that everything is cancelled.
- The whole sending, because it was the wrong one: press {{ui:Call off the sending}}…. The record stays, crossed out, with its files. You can do it with a revision open too. If the shop has already marked something as made, it cannot be called off: open a revision.

If you have only just sent it, {{ui:Undo}} is enough.

## When several people work on the project

- In a [live session](topic:work-live) or on the [shop's server](topic:shop-server), everybody sees what went, and nobody changes it.
- If two people send the same piece at the same moment, the first one counts. The other gets a message and sends what is left.
- If somebody changed a piece just before you sent it, your sending is taken back and the message says which piece. Look at it and send again.
- On the shop's server, sending needs the right to issue. Opening a revision, or adding pieces of the sending to one, and calling off also need the right to unlock. Without the right to change the production status, the pieces are sent but not marked as issued to the shop, and the window says so. Who has only some phases or zones of the building can send, open a revision or call a sending off when all its pieces are in his part, and so is every other piece with the same marks: what stays would get another mark. The rest is for somebody with the right to the whole job. If somebody has [reserved](topic:shop-server#reserve-pieces-while-you-work-on-them) a piece you send, you are told, and it is sent.
- When you [merge the copies of two people](topic:versions-and-compare#merge-the-copies-of-two-people), and one changed what the other sent, the program asks: {{ui:As it was sent}}, or {{ui:Take the change and open a revision}}. If one of the two sent a revision, its pieces come as that revision says, without asking.

## A project that went to the shop before this button

1. Save a copy of the file.
2. Compare the model with the papers the shop has: marks, quantities and revisions. What the shop has in its hands is what counts.
3. If something that went has changed in the model since, put it back as it went before you send it, or leave it out for now. [Compare](topic:versions-and-compare#bring-back) can bring it back if you kept a version of that day.
4. Pick the pieces that went, open {{ui:Send to production…}} and put the day they really went as {{ui:Date}}, with a note.
5. Read the check. What you want to see is **Sheets that go as they were already issued**, with their number. Sheets with a new revision differ from what was issued, often in the quantity: then give the shop the new sheet.
6. If the marks in the check are not those the shop has, press {{ui:Cancel}}. The button freezes the marks of today and cannot know the earlier ones.

## Frequent doubts

**Is it the same as locking?** No. [Lock](topic:select-and-change#lock-parts-and-assemblies) stops you from changing a member by mistake, but its marks, quantities and drawings are worked out again. What was sent is opened only with a revision: {{ui:Unlock}} does not open it.

**Is it the same as issuing the drawings?** Sending issues the sheets that need it, and also closes the quantity, keeps the lists and NC files and stops changes. You do not have to issue them before.

**Is it the same as a lot?** A [lot](topic:production#make-lots) says what is made together, and its lists are worked out again each time. You can send a whole lot.

**Does {{ui:Renumber everything}} change what went?** No. The marks that went stay.

**Can I move the whole building?** Not with frozen pieces in it: the move is refused and changes nothing.

**Why does the drawing on the screen look a little different from the one that went?** The {{ui:Drawings}} window draws today's sheet. The one that went is the one the sending gives.

**Does it take much room?** The window says how much before you send. Three beams take some 7 kB. If there is no room, nothing is sent and you are told what to free.

**What about a colleague with an older version?** A file with sendings does not open there. {{ui:Save for 0.10}} makes a copy without them. In it the pieces that went are locked and keep their marks, but that version can unlock them. It refuses when that version would give a mark that went to another piece.
