---
title: Detail one structure together with TeamWork
summary: What changes in DetailCraft while you are in a TeamWork session from CadCraft Studio: everyone's members, connections and footings in one model, your own undo, and joining from a browser on the same network.
section: tasks
order: 135
keywords: live, camera, show cameras, follow, live teamwork, studio live, together, collaborate, session, share live, join, members, connections, cursor, pointer, see each other, names, color, selection, undo, host
---

## What you will learn

What happens to a model while several people detail it at the same time. CadCraft Studio starts and joins the TeamWork session (Share, Join); this page is about the model itself. In such a session one person's computer has the model, and it ends when they close it. To keep a model where everybody can open it any day, each with their own rights, see [The shop's server](topic:shop-server).

## Everyone works at once

Add and edit members, connections, footings, stairs and bolts as usual. Your own edits show at once; other people's appear a moment after they make them.

- **Two people change one member:** different settings (one the profile, the other the end point) are both kept; the same setting goes to the later change.
- **A connection on a member someone just deleted** is taken back, and the status bar says why.
- **Concrete elements, loose bars, grid lines and levels** are sent one by one, like members: two people can add or change them at once and everything stays. The list of phases goes whole, to whoever changed it last.
- Everybody in a session needs the same version of DetailCraft. A window with another one is not let in and says so; open its page again.
- Built geometry, piece marks and the schedule are worked out in every window from the same model, so they agree.

## See each other

Everyone in the session has a color of their own. You see each person's pointer as an arrow in their color with their name beside it, on the member or plate they are pointing at, and a dashed box in their color round the members, connections, footings and stairs they have selected.

In a 3D view each other person also shows as a small camera in their color with their name, where they look from, its lens and a short line pointing at what they look at. Click a camera to follow them: your view goes to theirs and moves with it until you move it yourself. A camera shows only while the place they look from is inside your picture, so zoom out to find people who are farther away. {{ui:Show cameras}} in the people list ({{ui:People (n)}}, top left of the view) turns the cameras off and on in this browser; pointers and selections stay.

Pointers, cameras, names and selections are only for the session: they are never saved in the file and never go into anyone's undo. They glide to where each person is, so they stay smooth on a slow connection too.

## Undo undoes your own work

{{key:Mod+Z}} undoes your own last edit and leaves everyone else's alone. When someone changed the same thing since, nothing is undone and the status bar says who.

Saving the file is not such a change. When several of you have saved, each can still undo their own steel, and **Last saved**, **Last saved by** and **Saves** in **Drawing details** stay as they are.

## Join from a browser

A teammate without Studio can scan the picture under the host's code with a phone, tablet or computer on the same network. DetailCraft opens in the browser and fills with the host's model once the host lets you in. An invite link lets someone join from another network: the host needs a Team Cloud Plan seat for the app, everyone else joins free, and the link works only while the host's session is open.

## In a class room

The host of a session can start a class room before anyone joins. Then everyone keeps a file of their own: what a student draws goes sealed to the teacher only, and nothing goes out before the student joins the class.

- **{{ui:Look in}}** shows the teacher a copy that follows the student's work. **{{ui:Help}}** lets both edit the student's file. Edits made at the same time both stay; the same setting goes to the later change.
- **Undo** works in your own file as when you are alone. While the teacher helps, each of you undoes only what you did since the help started. Afterwards the student can undo earlier steps too, but none from before an edit of the teacher.
- **A student who may only look** in the session works in their own file, but the teacher does not get it until the host lets them edit.
- The others in the session can see that somebody edited, and when, but not what. They also see pointers, cameras and the boxes round what is selected.

A project on [the shop's server](topic:shop-server) has no class room.

## When the session ends

Only the host saves the model. Everyone else keeps an unsaved copy: save it if you want to keep it.

Opening or starting another model ends your part in the session first: DetailCraft asks, then the host ends it for everyone and anyone else leaves it. While you look at a student's file in a class, go back to class before you open another model.
