---
title: The shop's server: one model for everybody, with permissions
summary: Keep the models on one computer of the shop, give each person a name, a password and only the rights they need, work on together, go on without connection, and get back to an earlier version. How to install it, open it to the network, back it up and move it.
section: tasks
order: 136
keywords: vpn, outside, remote, from home, internet, proxy, server, central model, shared model, multi-user, multiuser, permissions, rights, users, password, administrator, network, project, versions, history, backup, copies, offline, merge, join, https, certificate
---

## What you will learn

How to keep the shop's models on one of your own computers, so that several people work in the same model, with a history of who changed what. Nothing goes to the internet: the server is a program on your computer, and it works for the computers of your network.

Without a server nothing changes: models are files, as always, and a TeamWork session works as before ([Detail one structure together](topic:work-live)).

## Install it

Choose a computer that stays on during working hours. It needs:

1. **Node**, version 20.19 or newer, from its own page, nodejs.org.
2. **The DetailCraft folder**, the complete source, for example in `C:\detailcraft`.
3. **The outside libraries**, once, with an internet connection. In that folder, type `npm run fetch-vendor`. Afterwards no internet is needed.

The other computers need only a browser.

## Start and stop

In the folder `server`, type:

`detailcraft-server start`

On Windows you may also open `detailcraft-server.cmd` with two clicks. On Linux and macOS, type `./detailcraft-server start`.

The first time it asks for the name and the password of the first administrator. That can only be done there, on the computer itself. Then it says the address to open in a browser, for example `http://localhost:8210/`. Leave its window open: closing it stops the server.

| Type | What it does |
|---|---|
| `detailcraft-server stop` | Saves and stops |
| `detailcraft-server state` | Says whether it runs, its addresses, the free disk space and the last copy |
| `detailcraft-server open` | From the next start, other computers may open it |
| `detailcraft-server close` | From the next start, only this computer |
| `detailcraft-server from 192.168.1.0/24` | Lets in only that network, and this computer; `from private` goes back to all private networks |
| `detailcraft-server check` | Says how the server stands towards the outside, and what to do. It changes nothing |
| `detailcraft-server port 8211` | Another number after the address, if 8210 is taken |
| `detailcraft-server copies E:\copies 14` | Where the automatic copies go, and how many are kept |
| `detailcraft-server password ana` | A new password for ana, typed there |
| `detailcraft-server admin ana` | Makes ana an administrator |

## Let the other computers in

At first only the server's own computer can open it. To let in the others of your network, stop it, type `detailcraft-server open` and start it again. It writes the addresses to type on the other computers, such as `http://192.168.1.20:8210/`. If they do not get there, the firewall of the server's computer has to allow Node on your private network.

The program goes out compressed to the browsers, so the first opening over a slow line takes about a third of the data. There is nothing to set; {{ui:State}} says how much was saved.

Each browser keeps the program's files and asks for them only once for each version: from the second time on, a project opens without fetching any of them again. When the program on the server is replaced, the old files are not mixed with the new ones: until the server is started again no page opens, and a page says so; after that every page has to be opened anew. After an update, always stop the server and start it again.

If people use a name for that computer that is not in the list, say it: `detailcraft-server open shop.lan`. Any other name is refused, on purpose.

### What http and https mean here

- **An address that starts with http:// is not encrypted.** Whoever can listen on your network can read the passwords and the models on their way. That may be acceptable on a cable network where you know every computer. It is not on a Wi-Fi that visitors use.
- **With a certificate the address starts with https:// and everything is encrypted.** Whoever looks after your network can make one for the server's name. Type `detailcraft-server https shop.crt shop.key`; `detailcraft-server https off` goes back. When you replace the files later, stop the server and start it again: a running server keeps the certificate it started with.
- **Never open the server to the internet**, by a port of the router for example. The next section says how to work from another town.

## Work from another town

The server answers only its own computer and private networks: those of a shop, and those of a private network connection (VPN). Whoever comes with an address of the internet gets a page that says so, with nothing of the shop on it. The program itself opens nothing: no port in the router, no way through the firewall, no call to the internet.

There are three ways to work from outside:

| Way | What it takes |
|---|---|
| Take a copy with you, and [join it later](topic:shop-server#work-somewhere-else-with-a-copy) | Nothing to set up. The safest |
| Connect to the shop through a VPN | Somebody sets it up once. Then you work live, as in the shop |
| Open the server to the internet | Never. Strangers try passwords on every open port, day and night, and one weak password is enough to lose the models |

For the second way, you or whoever looks after your network do this once:

1. Set up a VPN: in the router if it has one, or with a program on a computer that is always on. It is not part of DetailCraft.
2. Give each person and each device an own key or account in it. Take it away when somebody leaves or a computer is lost.
3. Let the VPN reach only the server's address and port 8210.
4. In the router, leave no port open to the server, and turn off the automatic opening of ports (UPnP).
5. In the firewall of the server's computer, allow port 8210 only from the shop's network and the VPN's.
6. Stop the server, type `detailcraft-server open`, then `detailcraft-server from` with both networks, for example `detailcraft-server from 192.168.1.0/24 10.8.0.0/24`. Start it again and type `detailcraft-server check`.
7. Prove it with a phone on its own internet, not on the shop's Wi-Fi. With the VPN on, the server's address opens. **With the VPN off it must not open.**

Over a VPN the way is encrypted already, also with an http:// address. In the shop's own Wi-Fi, https is still better.

### What `check` tells you

`detailcraft-server check`, and {{ui:From outside}} under {{ui:State}}, go through the addresses, the certificate and its last day, first passwords nobody changed, people who have not come for 90 days, the copies and the clock. Each line is good, needs a look, has to be put right, or cannot be known from here. Whether the router lets the internet in can only be seen in the router. But when somebody opened the server by an address of the internet, that is a sign of an open port, and the line is red.

That sign has a gap. Some routers hide where a visitor comes from. If a port is open in one of those, anybody on the internet who opens the server by a name that leads to your router gets as far as the sign-in page with an ordinary browser, and so does a person who writes a false address by hand. Then only the passwords are left, so shut the port. `check` lists the names you gave with `open` that the internet may know, under “cannot be known from here”. A name that only your network knows, such as `shop.lan`, avoids the doubt.

### If somebody of the shop is not let in

The page that person sees says why. On the server's computer, `detailcraft-server check` shows who was refused and the command that lets him in. Stop the server, type it, and start again. This door is new: before, the server answered whoever could reach it. If a computer that came in before is refused after an update, this is the way back. When the server starts, its window also says which of its own addresses are shut.

| Why | Command |
|---|---|
| His network is private, but not among those you gave with `from` | `detailcraft-server from`, with all the networks |
| The shop's own network uses addresses of the internet, which is rare | `detailcraft-server inside 203.0.113.0/24`; `inside none` goes back |
| A program between him and the server passes requests on (a proxy) | `detailcraft-server behind 192.168.1.5`; `behind none` goes back |

Say `behind` only for a program of your own that lets nobody in from the internet: the server cannot see who comes through it.

### Who is signed in

{{ui:My sign-ins}}, at the top of the server's page, lists every browser you are signed in with, from which address and since when. {{ui:Sign out}} ends one, {{ui:Sign out everywhere else}} all but this one. Administrators see everybody's under {{ui:State}}, {{ui:Who is signed in}}. What had not gone in yet stays in that browser until the person signs in again.

## People and rights

An administrator adds each person in {{ui:People}} › {{ui:Add a person}}, with a first password. Give it by voice or on paper: at the first sign-in the person has to choose another. The server keeps no password that can be read, only the result of a slow calculation with it. After five wrong ones it makes that person wait, a little longer each time. Right ones never count, however many people come from one address.

What each may do is set in the page of every project, under {{ui:What each may do}}:

| Right | Lets a person |
|---|---|
| {{ui:look}} | open the project, take a copy, make PDFs and files from it |
| {{ui:detail}} | change the model, and the notes and dimensions of its drawings, and keep versions |
| {{ui:issue drawings}} | issue sheets and keep their marks |
| {{ui:production status}} | say what is cut, painted or shipped, and the lots and truck loads |
| {{ui:unlock members}} | take off the lock of a member |
| {{ui:manage the project}} | set these rights and rename the project; with {{ui:detail}} too, go back to a version |

**Only some phases.** Write the numbers in {{ui:Only these phases}}, such as `1 3`. That person then changes only what is wholly in those phases: a connection needs the phases of all the members it joins, and a concrete element has the phase its form says. Grids, levels, loose bars, the settings of the concrete and of the project are left to the others. Who manages only some phases gives rights only in those.

**Only some kinds of work.** The button in the column {{ui:Kinds of work}} opens six ticks: {{ui:members}}, {{ui:joints}}, {{ui:concrete}}, {{ui:stairs and plant steel}}, {{ui:drawings}} and {{ui:grids, levels and settings}}. They limit {{ui:detail}}, and a change goes in only when everything it writes is ticked. Know these before you use them:

- A joint cuts, drills and welds the members it is on. Who has only {{ui:joints}} does that, but cannot change a profile, move a beam or delete it.
- To delete a member that has joints takes both {{ui:members}} and {{ui:joints}}.
- Base plates and anchors are joints, not concrete. A rack is made of members and needs both.
- Everybody who may detail can still add a profile, keep a version and write in the issues.

**Only some zones.** A zone is a named part of the building. Who manages the whole project makes one under {{ui:Zones}}: choose lines, choose crossings on the plan, or type the corners, and heights if it is one floor. Then give it with the button in the column {{ui:Zones}}. That person changes only pieces that are wholly in his zones, for detailing, issuing, production and unlocking alike:

| Piece | Where it counts as being |
|---|---|
| Beam, column, brace | along its whole axis; a bent one along its curve |
| Plate, slab, wall, concrete beam or column | at all its corners |
| Footing | at its middle; one that reaches more than 2 m from it, or stands more than 2 m high or deep, at its corners less those 2 m |
| Stair, rack, handrail, platform | in all its pieces |
| Joint, weld, base plate, shop record | in all the pieces it joins or names, a base plate in its footing too |
| Part or assembly drawing, and its mark | in every piece that has the mark, not only the one that is drawn |
| Plan, elevation | in every piece that is on it |

- The {{ui:Edge that still counts as inside, mm}} is 300 at first, so a column on the border line is in both zones. You can type numbers as the page shows them: 12,000 is twelve meters, not 12 mm.
- A beam from one zone into the next is only for a person who has both, and so is its joint. Let zones overlap by the bay on the border when two people need it.
- A piece cannot be taken out of a zone, or fetched from another, with a move. Grids, levels, sheets, profiles and settings are of the whole job, and so is anything whose place cannot be told.
- The server works out by itself which pieces a drawing is of, and phases follow the same rule. So a drawing of a plate that is also used in another zone is issued by a person who has both, or the whole job. Drawings that go over the whole model, such as anchors, site details and sheets of views, are of the whole job.
- Moving a grid line does not move a zone. The page says which corners no longer lie on their lines.
- When a change in one zone moves a joint that reaches a piece in the next, whoever works there is told, now or at the next opening.
- A zone somebody works in cannot be taken away. When you change it, the rights of the people named change at once.

Under each name the page says how many pieces and connections that person can change. The program refuses a change outside the zone at once, also without a connection, and says which piece is outside.

Phases, kinds and zones can be used together; every limit counts. Nobody gives a right, a phase, a kind or a zone that he does not have himself. A server with an older version of the program lets a person with a limit on kinds or zones only look, so nobody gets more than you gave.

The server itself holds to the rights, whatever a window sends. A change that is not allowed is undone on the screen, with the reason, and the rest of your work stays.

## Work in a project

Make a project with {{ui:New project}}, empty or from a `.detailcraft` file, and choose {{ui:Open}}. Work as always. There is nothing to save: every change is written to the server's disk before the others see it. The button beside the name of the project tells you how it stands: {{ui:Saved}}, or how many changes are on their way. Choose it to see who is in, your rights, and what was taken back and why.

{{key:Mod+Z}} undoes your own last change, not other people's. When somebody else has changed the same thing since, it is left as it is and you are told.

When two people set the same thing at the same moment, the later one counts. The other is told who it was, which setting, and what counts now: in the line below, and in the list behind the button beside the project's name.

The forms of the grid lines and of the levels show the whole list. If somebody changes it while you fill one in, only what you changed goes in, the rest stays as the other person left it, and the line below names it.

## Reserve pieces while you work on them

Pick the pieces, press the right button and choose {{ui:Reserve…}}, or use the same button in the properties. Say for how long, from 2 hours to 14 days, and write a note if you like. Until then only you change those pieces and the joints, welds and plates on them. The others see who has them and until when: in the properties, behind the button beside the project's name, on the project's page, and in the 3D view as a box with the person's letters. The button with a person and a lock over the view hides the boxes.

- What is welded to a piece goes with it. A rack, a platform with its guards and ladders, or a structure made by the assistant (a truss, a frame, a spiral stair, a tank) goes together: one of its members reserves all of it, and what you add to it later is yours too. If some of the pieces are not free, nothing is reserved: you are told who has them, and may take the others.
- A joint between your piece and somebody else's reserved piece can be changed by neither. {{ui:Let others in…}} lets a person change your pieces too. A base plate goes with its footing as well as with its column.
- Loose bolts and loose bars do not say which piece they are in, so everybody can still change them.
- {{ui:Ask for it…}} tells the person you need a piece. He cannot keep it longer then, and when it is free you have the first ten minutes to reserve it. {{ui:I no longer need it}} takes the request back, and whoever is let in waits no longer.
- It ends by itself, also when a computer is off or the server was stopped. Half an hour before the end you are told. {{ui:Longer…}} counts from now, but nobody keeps a piece more than 14 days from the first time; giving it back and taking it again within a day does not start anew.
- One person may have a quarter of the pieces of a project at once, 50 in any case and never more than 2,000. A rack, a platform or a structure made by the assistant counts as one.
- Who manages the project can end a reservation on the project's page, under {{ui:Reserved pieces}}. The person is told why, and it is written in the history. It also ends when somebody is taken off the project or loses the right to detail.
- To go back to an earlier version while others have pieces reserved, you are asked to end their reservations first.
- If you worked without connection, or in a copy, on a piece that somebody has reserved, that change is left out and named, and you can ask for it from the same list. If somebody reserves a piece while you look at the list, you are shown the new list before anything goes in. Your copy stays, and you can join it when the piece is free.

What still goes on: the shop status, issuing drawings (you are told when somebody is still working on a piece of the drawing), notes on drawings, grids and settings. A neighbor may also move a free piece whose joint reaches yours, as long as nothing made on your piece changes; you are told, so that you look at that end.

### Ask for a change on a reserved piece

A change by somebody else does not go in when it touches a reserved piece, or when it alters what is made on it: a hole, a plate, a cut or a weld, also through a joint with a free neighbor. The change is put back at once and kept, and you can ask for it.

An example: Ana has reserved column C-4, and you connect a beam to it.

1. The joint is put back. The line at the bottom says that Ana has the column and until when. Press the button beside it, **Ask Ana…**
2. The window shows your change and what is made otherwise on the column: plates, holes, welds and bolts, with their sizes and steel, before and after. Write why you need it, if you like, and press {{ui:Ask}}. You can go on working or close the window.
3. Ana reads the request at the bottom of her window, or the next time she opens the project. The button beside the project's name counts what waits for her. She presses {{ui:Answer…}}, and {{ui:Show it}} takes her to the column. When a list is long, it says how many lines are missing, and {{ui:See the whole list}} shows them.
4. She chooses one of three:
   - {{ui:Let this change in}}: what she saw goes in, and nothing else. Her reservation stays.
   - {{ui:Release the piece}}: the change goes in and her piece is free for everybody.
   - {{ui:No, say why…}}: nothing changes. She has to write the reason, and you read it as she wrote it.
5. You are told the answer, also if you come back another day.

- **The yes is checked again.** If the model changed meanwhile and your change would now do something else on her piece, it does not go in: she is shown what is different and answers again. If the change no longer fits, for example because the beam was deleted, both of you are told.
- **Several changes together.** Changes on the same place that were put back one after another are asked for as one. They go in all or none. A change that touches pieces of two people needs the yes of both. What cannot be asked for stays in your list with the reason.
- **A second request on the same pieces.** It is joined with the one that waits, and nothing of the first is lost. If the two do not fit together, the last one counts, and you are told so before you send it.
- **An end that is taken.** If somebody else has put a joint at the same end of the beam meanwhile, yours does not go in beside it: it cannot be let in, and you are told.
- **No answer.** When the reservation ends, your request says so and offers {{ui:Put it in now}}. It never goes in by itself.
- **Who may answer.** The owner, those let in with {{ui:Let others in…}}, and who manages the project, under {{ui:Requests about reserved pieces}} on its page. The history says who asked, who answered and the reason. Nobody answers a request of his own. While another owner still has to answer, whoever said yes can say no instead.
- **Without connection, or from a copy.** What could not go in stays in the list behind the button beside the project's name, where you can ask for it. When you join a copy, tick the box under what cannot go in.
- **Limits.** 20 of your requests can wait at once. The same change can be asked for again only with a new note, and three times a day at most. After ten requests in a day on the same pieces that you took back, changed or were told no to, you have to wait until the next day. A very large change is refused: ask for it in parts.
- What was let in on a piece that is still reserved is not undone by you alone: ask for that too.
- What is made is compared by the program from the model. When a change is too large to compare, the request says that it could not be worked out: look at it together before you say yes.

| | Whom it stops | How it ends | Where it is kept |
|---|---|---|---|
| {{ui:Reserve…}} | everybody but you and those you let in; the others can ask you to let a change in | by itself, or you give it back | on the server only, not in the model file |
| {{ui:Lock}} | everybody, you too, until it is unlocked | somebody with the right unlocks it | in the model |
| [Sent to production](topic:send-to-production) | everybody, you too, for what would change what the shop was given | somebody with the rights opens a revision or calls it off | in the model |

## Large deletes

One wrong selection and half a structure is gone for everybody. So in a new project the program asks before a delete goes to the others when it takes more than a fifth of the pieces: never for fewer than 10, always for more than 50. When there were five or more and none would be left, it asks too. What the same person deleted in the last ten minutes counts too, and connections, welds and loose bolts are counted on their own.

The question says how many go and of what. Nobody else sees the delete until you answer. {{ui:Cancel}} puts everything back. {{ui:Delete them}} first keeps the model as it was, as a version of the project, and then tells who manages the project, now or when that person opens it next. {{key:Mod+Z}} still undoes it as always.

A project from before is not asked about until you want it: in its page, under {{ui:Large deletes}}, choose {{ui:Ask from now on}}. There you may also leave large deletes to who manages the project, or turn the question off. Without the question no version is kept.

The server counts for itself. A window that cannot ask, because it was opened before the program on the server changed, has its large delete taken back: open the page again.

## When the connection is lost

Go on working. The button says {{ui:No connection}} and how many changes wait. They are kept in your browser, even if you close the window. When the server is there again and you open the project, they go in.

If somebody changed the same thing in the meantime, theirs stays and yours is listed with the reason. Choose {{ui:Save my version as a file}} to keep yours, and bring that file back as described next: there you choose what counts, one by one.

## Work somewhere else with a copy

1. In the project's page, or from the button beside its name, choose {{ui:Take a copy}}. You get a normal `.detailcraft` file.
2. Work on it wherever you like, for days if you need to, and save it.
3. Back in the shop choose {{ui:Bring a copy back…}} and then {{ui:See what it changes}}. Nothing is changed yet.
4. For what was changed on both sides, choose which one counts. Unless you say otherwise, what is in the project stays. Then choose {{ui:Join it}}.

When the list is long, show only one {{ui:Person}}, one {{ui:Kind}} or one {{ui:Phase}}, and answer for all that is shown with {{ui:All as in the project}} or {{ui:All as in the copy}}.

Two people may each take a copy and both add pieces. Everything goes in: when two different new pieces have the same internal number, those of the copy get another one, with their joints, welds, notes and records, and the page says how many. If both made something new at the same place, you are asked. Until you answer, both stay, and they may lie in each other; when they are the same in everything, only one stays. Two connections at the same end of a piece cannot both stay: choose one.

The same copy can be brought back again after more work: only what was done in it since goes in, also what was taken out or put back. If its file was last saved by an older version of the program, it does not say whether the copy ever had what was joined before. Then you are asked, and until you answer nothing is taken out of the project.

The version before is kept, and a joined copy can be taken back, as the next section says.

## Take changes back

This takes out what one person did, or what one copy brought, and leaves what the others did.

1. In the project's page choose {{ui:Take changes back…}}. For a joined copy, choose {{ui:Take this copy back…}} in its line under {{ui:Versions}}.
2. Choose the person and the time, and tick the changes. {{ui:Only joined copies}} shows only those.
3. Choose {{ui:See what it changes}}. Nothing is changed yet.
4. Read the list, answer the questions and choose {{ui:Take it back}}. When pieces go, the button says how many.

What somebody else said last in the same field stays, also when it is the same value again; it is listed or asked. When others worked on a piece that was new, or put a connection on it, you are asked. You are also asked when something was deleted and somebody else has put another connection or another piece in its place, and when a grid line or level got another name and somebody worked on it since: it is one line, so it stays whole or goes back whole. Unless you say otherwise, it stays as it is. Under {{ui:Look at these afterwards}} you find what others made while one of these pieces was otherwise, for example a connection on a beam that gets its old profile back. The program does not know everything that belongs together: a brace somebody moved to follow a beam is not named. Look at the model afterwards.

The shop status, issued drawings, versions, issues and other people's files always stay. The order of things in their lists is not put back either. If one of the pieces was already made or drawn, the page says how many.

You may take back your own changes. Those of others take {{ui:manage the project}} for the whole project. Phases, kinds of work, zones, locked members and [large deletes](topic:shop-server#large-deletes) count as always. What cannot be taken back is listed with the reason.

The version before is kept first, and those whose changes were taken back are told. This is itself a change and can be taken back the same way. It reaches back to the last {{ui:Go back}}, and as far as the server still keeps every single change; the page says from when. At most 2,000 changes go in one go.

## Versions

The project's page lists its versions, with who and when. {{ui:Changes}} shows what was done after one, piece by piece up to now, {{ui:File}} gives you the model as it was, and {{ui:Go back}} makes the project what it was then. What there is now is kept as a version first. It takes {{ui:detail}} and {{ui:manage the project}} for the whole project, and {{ui:unlock members}} if a locked member would change.

{{ui:Go back}} leaves what happened since as it is: the shop status, lots and truck loads, the drawings issued and their marks, the versions kept in the {{ui:Compare}} tab, and backgrounds and other people's models. Pieces already made that are other ones then go to the {{ui:To check}} list. Tick {{ui:Put those back too}} for everything to be as it was then.

{{ui:Compare}} opens the model and shows [what changed since](topic:versions-and-compare) that version, with what was already made of it.

{{ui:Name this version…}}, in the project's window, keeps the present one under a name, for example "Sent for approval".

Versions with a name are always kept. A project can have 500; {{ui:Need not stay}} lets one go. The version a copy was taken from is kept too, for the newest 300 copies. So are the newest 30 {{ui:Kept before a large change}}. Of the others the newest 100 stay, or fewer in a very large project.

## History: who changed what

{{ui:History}}, on the project's page, lists what everybody did, the newest first and as far back as it is kept. Nobody can change or remove a line of it there.

1. Choose a person, a time, what was done ({{ui:New}}, {{ui:Deleted}}, {{ui:Changed}}, {{ui:Production}}…), a kind of work, a phase, a zone, or a mark (for concrete, its name or number). Several together narrow it down. A piece that went from phase 1 to 2 is found under both, and so is one that went from one zone to another. A zone counts as it is drawn now. Who made, changed or took away a zone is listed with the rights.
2. {{ui:Only this}}, beside a piece, shows what happened to that one. In the program, pick a piece, press the button beside the project's name and choose {{ui:History of this piece}}.
3. {{ui:Older}} goes on further back.
4. Tick changes and press {{ui:Take these back…}} to undo them (“Take changes back”). You see what would change first.
5. {{ui:Save as a table (CSV)}} saves all that fits, 20,000 rows at most, with who, when, the piece, the setting, and its value before and after.

When the whole project went back to an earlier version, the history of a piece has a line for it if that changed the piece, with what changed. Marks are the ones pieces have now. For a deleted piece, choose {{ui:Deleted}} and look for its profile and place. If a file on the server is damaged, the list says between which hours something is missing, and goes on. If what a setting was before is lost with it, the list says that it is not known.

Who manages the project also sees who changed rights, the question before large deletes and the name of the project, who kept a version or let one go, who took a copy or got the file of a version (also to compare with it), and who took the project off or brought it back. Locks of members are in the changes of the model. For the server itself, administrators find {{ui:What was done on the server}} under {{ui:State}}: sign-ins, people, and projects made, taken off and brought back. Both begin with this version of the server; what was done before is only in `server.log`.

If the disk is so full that this line cannot be written, a right or the question is not changed either.

## Take a project off, and bring it back

An administrator takes a finished project off the list in its page, with {{ui:Take the project off the server…}}, after typing its name. Nobody can open it then. The program deletes nothing: the project goes, whole, to the folder `removed` in the server's folder.

Under the projects, {{ui:Projects}} shows administrators what was taken off, when and by whom. {{ui:Bring it back…}} puts one on the list again as it was, with its versions, its history and the same people with the same rights. It is still the same project: a copy taken before can be joined, and changes that waited in somebody's browser go in. If another project has its name by now, you are asked for a new one.

Somebody who has the project open when it is taken off is told within seconds. What that person does afterwards waits in the browser and goes in only if the project comes back.

If none of its model files is sound, it stays where it is and the page says so. To make room, delete its folder in `removed` by hand; the program never does that.

## Back it up

The server copies everything once a day and keeps the newest 14 copies. At first they are on the same disk, which does not help if that disk fails. **Put them on another disk or on another computer**: `detailcraft-server copies E:\copies`. Look at {{ui:State}} now and then: it says when the last copy was made and how much space is left. {{ui:Make a copy now}} makes one at once.

Each copy is a complete server folder: people and rights, and of each project the model, all its versions with their names, and the history. It is read back after it is written. If an earlier version was damaged in the project already, {{ui:State}} names it, and the rest is copied. What did not change since the copy before takes no more room, where the disk allows it; each copy can still be deleted by itself. Projects you took off are in it too, and a server started on the copy can bring them back. If the disk does not give some file of one of those, the copy has it from the copy before, where that had it, and {{ui:State}} says so: have the disk looked at. Only the file `server.json`, with the address, the certificate and whom the server lets in, is not in it.

## Go back to a copy, or move to another computer

1. Stop the server.
2. Install DetailCraft on the new computer, as above.
3. Copy the server's folder there. It is `detailcraft-server` in your own user folder, and `detailcraft-server state` says where. To go back to a copy, take the folder of that copy, such as `copy-20270115-120000`, and leave the original copy where it is.
4. Start with that folder: `detailcraft-server start --data D:\detailcraft-server`. Every other command needs the same `--data`, unless the folder is in the usual place.
5. On a new computer the address changes: type `detailcraft-server open` there too, and `from`, `inside` or `behind` if you used them: they are kept in `server.json`, which is not in the copies.

Never run two servers on the same folder. The program refuses to.

## When something fails

| What you see | What to do |
|---|---|
| The page does not open | Is the server's computer on, and does `detailcraft-server state` say that it is running? Then look at the firewall, and whether `detailcraft-server open` was typed |
| A page says that the server answers only private networks, or that you opened it by an address of the internet | You are outside the shop's network: connect to its VPN and use the address the server has in the shop. In the shop, see “If somebody of the shop is not let in” above |
| It says that another program uses the port | `detailcraft-server port 8211`, and start again |
| The power went out | Start it again. Every change that was written is there. If the last one was cut in half it is set aside, and {{ui:State}} says so |
| The disk is full | Changes are refused with that reason and put back on the screen as they were. {{ui:Save my version as a file}}, behind the button beside the project's name, gives you what you had. People can still sign in and look. Make room; the server's folder, the projects in its folder `removed` and the copies are the first places to look |
| It says that the program on the server changed | Open the page again. An old window and a new one cannot work in one project. What had not gone in yet is kept in the browser and goes in then |
| Nobody knows the administrator's password | On the server's computer: `detailcraft-server password` and the name |
| A project says it is damaged | The others go on. Stop the server, and go back to the newest copy |
| {{ui:State}} says that some lines could not be written yet | Something was done, but the list of what was done could not be written: the disk is full, or the program may not write in that folder. Put that right; the server then writes them by itself, with the hour they had. A restart does not lose them, unless the server's own folder could not be written either |
| Something else | The reason is in the file `server.log` in the server's folder. It has names and addresses, no passwords |
