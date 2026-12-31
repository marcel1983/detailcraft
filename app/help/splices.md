---
title: Splices
summary: Join two pieces of a beam or column end to end with bolted cover plates, site welds or end plates, also tubes and two sizes.
section: tasks
order: 33
keywords: splice, beam splice, column splice, cover plate, splice plate, flange plate, web plate, bolted splice, joint, lift, connect
---

A bolted splice joins two pieces of one I-shape end to end: a cover plate outside each flange and a plate on each side of the web, bolted through both pieces. DetailCraft cuts the pieces back to the gap, places the four plates, drills the holes in the plates and in both pieces, adds the bolts and warns about edge distances, spacing and fit.

## Where it works

- Two beams, or two column lifts, of **I-shape profiles**, meeting **end to end in line**: the ends no more than 50 mm apart, the pieces parallel and on one line (within 1 mm). Either piece may be drawn in either direction.
- Level, sloped or vertical pieces all work.
- Two sizes of one depth series also work, for example a W14x90 column over a W14x132: their depths may differ by up to 50 mm. {{ui:Splice}} joins two sizes when you select both pieces; with one selected it looks for pieces of the same profile only.
- Tubes, and I-shapes farther apart in depth, are joined in [another way](topic:splices#other-ways-to-make-a-splice). Two channels of one size are [welded through](topic:splices#welded-through). Angles are refused.

## Add splices

1. Draw the two pieces so they meet end to end. To cut a member that is already drawn, use [Split](topic:select-and-change#split).
2. Select one (or both) and choose {{ui:Splice}} in the {{ui:Connect}} group's {{ui:More}} menu.
3. Every free joint of the selected pieces with another piece of the same profile gets a splice; for two sizes select both pieces. The status bar says how many.

Select the splice (click one of its plates) to change its settings in the right panel. {{ui:Apply to similar (n)}} copies it to every other free joint between pieces of the same profile.

## Settings (mm)

| Setting | Default | What it does |
|---|---|---|
| Gap between the ends | 10 | Each piece is cut back by half of it. Pieces drawn farther apart than this stay there, and the plates are made longer |
| Bolt diameter, hole, grade, length allowance | 20, 22, A325, 30 | As for end plates |
| Flange plate thickness | 12 | The plate is as wide as the flange |
| Flange bolt rows (each side) | 3 | Rows across the flange on each side of the joint |
| Flange bolt pitch | 75 | Along the member |
| Flange bolt gauge | 0 | Between the two bolt lines; 0 = flange width less 80 |
| Flange end distance | 40 | Member end to first bolt, and last bolt to plate end |
| Web plate thickness | 8 | One on each side of the web |
| Web bolt rows | 3 | Up the web, centered |
| Web bolt columns (each side) | 2 | Along the member on each side of the joint |
| Web bolt pitch, up the web / along the member | 75, 75 | |
| Web end distance | 40 | As for the flanges |
| Web plate height | 0 | 0 = the clear web between the fillets less 10 at top and bottom |
| Plate material | A36 | Text |

Plate lengths follow from the bolts: flange plate = gap + 2 × (2 × end distance + (rows − 1) × pitch); the web plates likewise with their columns. With the defaults the flange plates are 470 long.

## Other ways to make a splice

{{ui:How it is made}} chooses between four. A joint starts with the one that suits its pieces: tubes, and pieces of quite different depth, start with end plates; the rest with bolted plates.

### Welded on site, partial penetration

{{ui:Partial penetration welds, on site}} joins the two pieces with partial penetration groove welds. One piece is beveled in the shop, the upper one of a column, and the other is cut square, so the bevel is the angle of the groove. They are welded on site from outside:

- **I-shapes** of one depth: the flanges are welded, and the web keeps its two bolted plates, which hold the piece while it is welded.
- **Tubes** of one size, square, rectangular or round: the weld goes all round. The piece must be held by other means until it is welded.
- Type {{ui:Weld: bevel angle (°)}}, {{ui:Weld: root opening}}, and from the engineer {{ui:Weld: bevel depth S}} and {{ui:Weld: effective throat E}}. While they are 0 the drawings say PENDING. Unless the project's design code is EN, a warning says when the throat is under the smallest of AISC 360-22 Table J2.3, or more than Table J2.1 gives for the bevel.
- The shop drawing of the beveled piece notes the bevel at its end, and the site detail has the weld symbol.
- The pieces must lie on one axis, turned the same way.

### Welded through

{{ui:Welded through, on site}} joins the two pieces with complete penetration welds. Two I-shapes have both flanges welded on steel backing bars, and the web keeps its two bolted plates:

- An **access hole** beside each flange is cut in both webs, so that the bar and the weld go past the web. At 0 its height and length are worked out to AISC 360-22 J1.6; a warning says when what you type is less.
- One piece is beveled: the upper one of a column. On a column both welds are made from outside, with the bars inside. On a beam both are made from above, and the lower flange's bar lies under it.
- With {{ui:Weld: root opening}} at 0 the root is 6 mm, which goes with a bevel of 45°. A root of 10 mm goes with 30°. Another pair is warned of: it needs a tested welding procedure.
- With {{ui:Web plate height}} at 0 the web plates are as high as fits between the access holes. A warning says when plates you size yourself cover a hole.
- Whether the bars stay or are removed after welding is for the engineer to say. The access holes are in the beam's NC file, in the outline of its web.
- Set {{ui:Web}} to {{ui:Welded through}} to weld the web too, between the access holes, from one side, with its root gouged and welded from the other. There are no plates then: the piece must be held by other means until it is welded.
- **Two sizes:** place both pieces centered on one line, and set {{ui:Two sizes}} to {{ui:Sloped weld and shims}}. The weld is sloped over the step, 1 in 2.5 at most, and a shim fills what is left between a backing bar and the thinner flange. A step wider than the groove can slope over is refused, with the largest there can be: widen the bevel or the root, or use end plates.
- **Tubes** of one size and wall, square, rectangular or round: one weld all round, on a **backing ring** inside. The ring is a flat bar bent to the inside of the tube; its flat length and its bends are on its own drawing. Weld its ends together. A bar too thick for the corners is refused, with the thickest there can be.
- **Two channels** of one size: welded from outside, both flanges and the back of the web, with the root gouged and welded from inside. There is no backing bar.
- A tube or a channel has nothing to hold it while it is welded: plan how with the erector.

### With end plates

{{ui:End plates}} welds a plate to the end of each piece in the shop and bolts the two together on site. It joins I-shapes, rectangular tubes or round tubes, also **of two sizes**:

- {{ui:End plate, thickness}}, {{ui:End plate, width}}, {{ui:End plate past the section}}, {{ui:Rows of bolts}}, {{ui:Rows between the flanges, spacing}}, {{ui:Between the two bolts of a row}} and {{ui:Fillet weld to the piece}} give the plates and bolts. On a round tube the plates and the bolts are round the tube.
- Each piece is cut back by its own plate's thickness, and each plate ships with its piece.
- Warnings say when a bolt is too near the steel of a piece, or when all the bolts stand outside the smaller piece.

## Good to know

- The plates belong to the **first piece drawn** of the two (its properties call it the first piece): they show on its assembly drawing and ship with it, bolted, not welded. The second piece's assembly drawing shows only its holes.
- The holes can be oversize or slotted, and the bolts snug tight, pretensioned or slip critical: see [Oversize and slotted holes in connections](topic:holes-and-copes#oversize-and-slotted-holes-in-connections).
- Flange bolts grip the flange and its plate; web bolts grip the web and both web plates. The bolt lengths are listed separately in the properties.
- Warnings use the same EN 1993-1-8 minimums as the other connections (end and edge distance 1.2 × hole, pitch 2.2 × hole along and 2.4 × hole across), plus a web plate deeper than the clear web and flange bolts too close to the web for the fillet.
- Two sizes: each flange plate is as wide as the narrower flange and bears on the flange that stands out further on its side; the other piece gets a **filler** under that plate, as thick as the step (to 0.1 mm), from the joint to the plate's end. The step follows the {{ui:Position}}, which should be the same on both pieces (if it differs, the splice is warned of and its plates follow the first piece): with {{ui:Centered on the line}} it is half the difference in depth at both flanges; with {{ui:Top of steel on the line}} the tops are flush and the whole difference is packed at the bottom flange (with {{ui:Bottom on the line}}, at the top one). The web plates sit in the clear web that the two pieces share and stand off the thicker web; the thinner one gets a filler on each side. A step under 1 mm gets no filler. Each filler is in the assembly of the piece it packs, with holes for the bolts, whose grip goes through it.
- A filler over 6 mm (1/4 in.) is warned of: AISC 360 J5.2 lowers the bolts' shear strength unless the filler is developed, which the engineer decides.
- DetailCraft does not size the splice from forces. The [strength check](topic:connection-checks-aisc) tells what it holds, for an engineer to review; two end plates that carry a moment can have sizes proposed by it. What it does not cover reads not checked.
- Copying both pieces copies their splice; deleting either piece deletes it.
