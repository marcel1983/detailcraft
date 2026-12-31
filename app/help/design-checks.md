---
title: Check steel members to a design code
summary: Make load combinations from ASCE 7 or EN 1990, check each steel I-shape and tube against AISC 360 or EN 1993-1-1, and see how much of its capacity every member uses. An aid until an engineer has reviewed it.
section: tasks
order: 41
keywords: design, design check, steel design, utilisation, utilization, capacity, AISC 360, ASCE 7, EN 1990, EN 1993-1-1, Eurocode, load combinations, LRFD, National Annex, buckling, lateral-torsional buckling, shear, bending, interaction, structural, students, engineer
---

After you run the analysis, the {{ui:Design checks}} block in the {{ui:Analysis}} tab turns its forces into a verdict for every steel member: how much of its capacity the worst combination uses.

:::warning
It is an **aid until an engineer has reviewed it**. It uses first-order forces unless you ran the analysis with *Second order (P-Delta)*, checks no torsion, no slender parts in bending, no slender tube walls, no class 4 parts (a slender web or flange of an I-shape in compression is checked, AISC 360 E7), no welded shapes to EN 1993 and no connections, and it leaves out what it cannot check and says so. It does not replace an engineer's check, and its results are not a stamp.
:::

## Choose a code

{{ui:Design code}} is saved with the model; pick one of two families:

- **ASCE 7 + AISC 360** (US, LRFD): the load combinations of ASCE 7-16 §2.3.1 (with earthquake, §2.3.6) and the member checks of ANSI/AISC 360-16.
- **EN 1990 + EN 1993-1-1** (Eurocode): the combinations of EN 1990 (Eq. 6.10, or 6.10a and 6.10b) and the member checks of EN 1993-1-1.

Then pick the {{ui:Steel grade}} (A992, A36 and others; or S235 to S450, with the lower yield strength above 40 mm). Each member is checked with the steel its material names; the grade you pick is for the members that name none. Other US steels are taken from the table of the connection checks when the product and thickness fit: A53 Gr B, A588, A1085, A529, A913 and more grades of A572. Tubes of A500 Gr B and Gr C are known. A **round** one is checked with the yield strengths of the older A500 (290 and 315 MPa); if your mill certificates are of the newer edition, tick it beside the results and 315 and 345 MPa are used. When the material names a steel tubes are not made of, such as the A992 a column starts with, a Pipe is checked as **A53 Gr B** (Fy 240 MPa) and an HSS as A500 Gr C, or with the steel named when that is weaker. With the Eurocode, a Pipe whose material names no steel reads *not checked*. Cold-formed steel such as A653 is not checked.

## Make the combinations

Give each load case its **kind** (dead, live, roof live, snow, wind, seismic) in the case list, then press {{ui:Make combinations}}. DetailCraft writes the code's combinations as combinations of your cases: every strength combination the code lists for the kinds you have, and serviceability combinations for deflection. Making them again replaces only the ones the program made. The ones you typed yourself stay; the last column asks what each is for: {{ui:strength}}, {{ui:service}} or {{ui:neither}}. Until you say it, no check uses it. A case of kind {{ui:Other}} is not combined: it is in no combination until you put it in one.

Each made combination remembers the cases it came from and their kinds. When you add or remove a case, change its kind, or change SDS, the redundancy factor or a value of the National Annex, the checks stop with {{ui:The load cases, or the factors they are combined with (SDS, redundancy, National Annex), changed. Make the combinations again.}} A project made before this gets a reminder and no stop. Allowable stress combinations read {{ui:ASD: not checked}}: the member strengths here are LRFD, and only the connections use the ASD ones. Seismic cases enter with each sign, because the ground moves both ways. With ASCE 7 they take the vertical effect 0.2 SDS D and the redundancy factor from the seismic site block; the message after making them says which SDS was used: the Seismic block starts at 1 g until you type yours. With no SDS a message says the vertical effect is missing. When there are too many combinations to make them all, a message says how many were left out.

For the Eurocode the factors are the **recommended values** of EN 1990 Annex A1 (γG 1.35, γQ 1.5, the ψ values of imposed, snow and wind loads) and EN 1993-1-1 (γM0 = γM1 = 1.0). Your country's National Annex changes some of them: open {{ui:National Annex values}}, type yours, and make the combinations again. They are saved in the model. Wind cases never act together: each one gets its own combinations. A live, snow or wind load that helps is left out, so every one also comes in combinations without the others. Of two live cases beside a leading load each also goes alone; three or more go in all together or not at all.

## Check the members

Press {{ui:Check members}}. For each steel I-shape and tube the table shows its **utilization** (demand over capacity: 100 % is the limit), its result, which check governs, and which combination. Members are colored on the model: blue little used, green about half, ochre near the limit, red over it, gray not checked, and **striped** when it passes what was checked but something of it was not. A key beside the view says the same. Click a member's name to select it.

The results mean:

- **Passes the listed checks**: every check of the list for its forces was made and is within 100 %.
- **Passes what was checked**: something about it was not checked, and it is named beside the result, such as *not checked: torsion 5 kN·m*. The percentage is of the rest.
- **Not checked**: its main force has no check here, so no percentage is shown. That is so for a twist (torsion) that uses the member more than all that was checked, or over a fifth of what yields it; for a push in a section too slender for the compression check, over 1 % of its yield or 5 % of its buckling strength, or over all that was checked; and for a member with an end free to sway that passes with your K and would not with K = 2: type K = 2 or more. A second-order run does not change that, because it has neither the imperfections nor the lower stiffness that K = 1 asks for. An end counts as free in each direction by itself, so a column held one way at mid height is still free the other way over its whole length. The end of a column over its top beam, with 1 % of its strength or less on it, is left alone.
- **Over capacity**: something is over 100 %, whatever else was left unchecked.

A member is counted once, as you drew it, even if others cut it into pieces for the analysis.

**The box above the results** says what is missing before you read a number: how many members were checked, which load cases are in no combination, members that cross without being joined (no force passes between them), and that holes and connections are not checked here. It is also the first thing in the report.

**What the program assumed** is listed under that box: which ends are rigid or pinned, how the supports hold, the K factors, where a member counts as held, first or second order, and the floors. {{ui:Show}} selects the members a line is about, and {{ui:Change}} goes to the setting it comes from (for a support given at the foot of a column it selects that column first). In the table of results, click a member's lengths to read what holds each of them, such as *held by: a support – B-12*.

The checks, with the clause each one follows (they are listed in the report):

- tension, compression with flexural and torsional buckling, bending about both axes with lateral-torsional buckling, shear, and bending with axial force;
- deflection of the serviceability combinations against the {{ui:Deflection limit}} you set (L/360 to start; a project value, not a code value). It is measured over the whole drawn member, span by span; a free end, from the point it hangs from. One shorter than a tenth of the member is not judged by itself, so a beam that runs a little past its support goes by its span.

**Lengths.** The braced length is a share of the length between the points that hold the member (1 = no other braces); braces are taken equally spaced from the start. A member counts as held where another member runs across it (within 60° of square) and is itself held or joined on beyond, or where a support or floor holds it, and **only in that direction**: a beam that reaches a column at mid height from one side shortens its buckling length that way, not the other. A load alone holds nothing, so a column with a load at mid height keeps its whole length. K factors multiply the length for buckling. The table and the report show the lengths used; whether those members really hold it is not verified: an engineer must confirm the lengths and K. Where the next piece goes on in line past a member's end and nothing holds that joint, or a column's beams there run one way only, the length stops at that joint and the member reads *passes what was checked*. **K = 1 and sway.** K = 1 is for a frame that braces or walls keep from moving sideways. In a frame that may sway it can hide much of what a column carries: in a pinned portal with 1,200 kN on each column and 15 kN sideways, a column shows 73 % with K = 1 and 84 % with the sway counted. So a compressed column with K = 1 reads *passes what was checked*, with *sway of the frame: not included*, until you answer {{ui:Is the frame braced against sway?}}, give the K of that axis, or give the column a K of its own. Running with second order does not answer it by itself, because AISC 360-22 (C2) also asks for a lower stiffness and for imperfections. A column held by supports at both ends, or free to turn at both, is not asked about; a support with a spring gives, so it is no answer. **Springs.** A spring holds a length only when it is as stiff as a brace has to be: 8 times the push, and 20 times the moment over the depth between flanges, divided by 0.75 times the length (AISC 360-22 Appendix 6, Eq. A-6-4a and A-6-8a; used with the Eurocode too, which gives no figure for it). With a softer one the member reads *passes what was checked*, with *held by a spring that is too soft to hold it*: give a stiffer spring or a real support there, or have an engineer work out that length. The percentage does not change with your answer.

A cantilever gets no benefit from the shape of its moment diagram (AISC 360 F1: Cb = 1.0).

## What is not checked

A member shows **not checked**, with the reason, instead of a number when its section is not a shape the checks know (angles, channels, tees, cold-formed Cs and Zs; rectangular and round tubes are checked when their walls are compact), when it is a custom (welded) shape and the code is the Eurocode, when its steel is not in the list, or when a part is slender (AISC) or class 4 (Eurocode) in bending. **Welded I-shapes** (a custom I-shape: three plates, two equal flanges, no stiffeners) are checked to AISC 360: the flange limits with kc, webs that are not compact (F4) or slender (F5), and shear without stiffeners (G2.1). The weld between the web and the flanges is not checked, so they read *passes what was checked* at best; a web thinner than F13.2 allows without stiffeners reads *not checked* in bending. A slender wall of a tube (AISC) or a class 4 part (Eurocode) in compression has no compression check: with more than 1 % of the yield strength in compression the member reads *not checked*, with less it reads *passes what was checked*. The same two answers are given to bending about both axes at once with compression in a slender section. A member reads *passes what was checked* when it is twisted (torsion over 1 % of its shear yield), when it is bolted and pulled (the net section at its holes is not checked), when it is compressed with a free end and K below 2, when it is a compressed column with K = 1 in a frame that may sway and nobody said that it is braced, when a spring too soft for it is all that holds it, and, in the Eurocode, when it is a cantilever, for lateral-torsional buckling. The welds at the joints have [their own check](topic:weld-checks). Also not built: torsion, shear buckling together with bending, bolted connections, fatigue, fire and seismic detailing. Rolled members have [a check of their own](topic:rolled-member-check). Concrete members and seismic loads have [their own checks](topic:concrete-and-seismic). See [Not built yet](topic:not-built-yet).

## The report

{{ui:Report (PDF)}} and {{ui:Report (CSV)}} gain the design tables once you have checked: the code editions, the settings and National Annex values, utilization by member, every clause used, and for each member the demand, capacity and utilization of each check in its governing combination.
