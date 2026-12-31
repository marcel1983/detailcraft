---
title: Rules that choose your connections
summary: Write once which connection goes where, see what the rules would do in the whole model, accept it in one step, and apply them again after a change of profile. With the engineer's forces, they can ask for the strength check.
section: tasks
order: 63
keywords: connection rules, rule, own rules, standard, office standard, automatic connections, connect all, template, node, out of date, by hand, end forces, reaction, strength check, AISC, EN 1993
---

A rule says which connection goes at which places: for example, this shear tab where a W12 to W18 beam meets a column. {{ui:Connect all}} then finds those places, builds each connection as a trial, and puts them in when you accept.

:::warning
A rule puts what you or your engineer chose. It does not design a connection. Without known forces its strength is **not checked**, and the program says so. An engineer must review the results.
:::

## Write a rule

The easiest way starts from a connection that is already as you like it.

1. Select it and choose {{ui:Make a rule from this connection}} in {{ui:Properties}}. The form opens filled in with its place and its settings.
2. Under {{ui:For which nodes?}}, leave only what matters: profile (`W12*, W14*` takes several), depth, what it arrives at, angle, material, phase, level or group. An empty box means any.
3. Under {{ui:Which connection?}}, choose the kind and one or more templates. They are tried in order: the first that can be built there without warnings is used.
4. The line below counts the nodes of this model that the rule takes, and how many can be built. {{ui:See them in the model}} shows them before you save.
5. Press {{ui:Save the rule}}. No connection of the model changes yet.

You can also press {{ui:New rule…}} in the {{ui:Rules}} view of {{ui:Connect all}}. A rule can also put a [connection of your own](topic:my-connections), use the program's starting values, or leave a place without a connection, with a note.

The rules are read from the first to the last, and **the first one that takes a node decides**. Put the special ones before the general ones. A rule that the others leave nothing is marked.

## See, review, accept

The {{ui:Nodes}} view lists every place with its state, and the model shows a mark on each. Press a mark to read what each rule said of it.

| State | What it means |
|---|---|
| {{ui:Ready}} | The connection can go in |
| {{ui:As its rule asks}} | It is there, and nothing changed |
| {{ui:Out of date}} | The rule or the profile changed, and it now asks for something else |
| {{ui:Cannot be built}} | A rule takes it, and none of its templates goes there: the reason is given |
| {{ui:No rule}} | No rule takes it |
| {{ui:By hand}} | You put it or changed it: the rules do not touch it |
| {{ui:Locked or sent}} | It would change, but the piece is locked or was sent to the shop |

1. Press {{ui:Review and accept}}. The window says what is new, what is made again and what stays.
2. The whole model is built once as a trial. If something new is wrong, the place is named, and you can leave it out.
3. Press {{ui:Accept}}. It is one undo step.

The trial does not look for pieces that run into each other: run the [clash check](topic:clash-check) afterwards.

## After a change

- **You change a connection by hand:** it stays yours. {{ui:Return to the rule}} in {{ui:Properties}} makes it again as the rule asks.
- **You change a profile:** the program looks at that member's connections and asks whether to apply the rules or leave them. The answer is part of the same undo step. {{ui:When a profile changes}}, below the list of rules, sets it to always apply or only tell.
- **You change a rule or a template:** its connections show as out of date until you accept the change.

{{ui:No connection}} lists the nodes that stay without one, with the reason. Save the list, or mark a node as reviewed with a note.

## Forces and strength

The rules know a force at the end of a member in two ways:

1. **The engineer's.** Select the member and open {{ui:Forces at the ends}} in {{ui:Properties}}. Type shear, axial force and moment, in kN or kip as the project's units are, and say whether they are factored (LRFD, EN) or service loads (ASD). They stay with the member even when its connection changes.
2. **The analysis of the frame.** After [running it](topic:frame-analysis), the largest force of the strength combinations at each end is used. When the model changes, run it again: until then, connections made with its forces stay as they were.

What you typed comes before the analysis.

With forces a rule can do two more things:

- **Ask for a range.** Under {{ui:Forces}}, choose {{ui:with forces given}} and type from and to. The sign is not looked at.
- **Ask for the strength check.** With the tick {{ui:Where forces are known, use only a template that passes the strength check}}, a template that does not pass is not used, and the next one is tried. The check is the program's own one by [AISC 360](topic:connection-checks-aisc) or [EN 1993-1-8](topic:connection-checks).

What it does not do:

- Where no force is known, the connection goes in and says **not checked**.
- If a part of the check could not be worked out, the template does not count as passed. A base plate often waits for this reason: its anchors and concrete need data that a template does not have.
- Connections of your own and the program's starting values are not checked by a rule.

## Use the rules in other projects

{{ui:Rule sets…}} keeps the rules of a project in a list on this computer, or saves them as an office standard: one file with a name and a revision, with every template and connection they use. When you bring a set in, a window shows what is equal, what is new and what the project has different, and asks. Nothing is written over.

A project with rules or end forces needs this version of DetailCraft. The copy for an older version is saved without them, and says so.

Next: [Connection templates](topic:connection-templates), [Connections of your own](topic:my-connections).
