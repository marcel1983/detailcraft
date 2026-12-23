---
title: Splices
summary: Join two pieces of a beam or column end to end with bolted cover plates, a site weld or end plates, also tubes and two sizes.
section: tasks
order: 33
keywords: splice, beam splice, column splice, cover plate, splice plate, flange plate, web plate, bolted splice, joint, lift, connect
---

A bolted splice joins two pieces of one I-shape end to end: a cover plate outside each flange and a plate on each side of the web, bolted through both pieces. DetailCraft cuts the pieces back to the gap, places the four plates, drills the holes in the plates and in both pieces, adds the bolts and warns about edge distances, spacing and fit.

## Where it works

- Two beams, or two column lifts, of **I-shape profiles**, meeting **end to end in line**: the ends no more than 50 mm apart, the pieces parallel and on one line (within 1 mm). Either piece may be drawn in either direction.
- Level, sloped or vertical pieces all work.
- Two sizes of one depth series also work, for example a W14x90 column over a W14x132: their depths may differ by up to 50 mm. {{ui:Splice}} joins two sizes when you select both pieces; with one selected it looks for pieces of the same profile only.
- Tubes, and I-shapes farther apart in depth, are joined in [another way](topic:splices#other-ways-to-make-a-splice). Channels and angles are refused.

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

{{ui:How it is made}} chooses between three. A joint starts with the one that suits its pieces: tubes, and pieces of quite different depth, start with end plates; the rest with bolted plates.

### Welded on site

{{ui:Welded on site}} joins the two pieces with partial penetration groove welds, beveled in the shop and welded on site from outside:

- **I-shapes** of one depth: the flanges are welded, and the web keeps its two bolted plates, which hold the piece while it is welded.
- **Tubes** of one size, square, rectangular or round: the weld goes all round. The piece must be held by other means until it is welded.
- Type {{ui:Weld: bevel angle (°)}}, {{ui:Weld: root opening}}, and from the engineer {{ui:Weld: bevel depth S}} and {{ui:Weld: effective throat E}}. While they are 0 the drawings say PENDING. Unless the project's design code is EN, a warning says when the throat is under the smallest of AISC 360-22 Table J2.3, or more than Table J2.1 gives for the bevel.
- The shop drawings note the bevel at the end of the piece, and the site detail has the weld symbol.
- The pieces must lie on one axis, turned the same way. Complete penetration welds, which need access holes in the web, are not made here.

### With end plates

{{ui:End plates}} welds a plate to the end of each piece in the shop and bolts the two together on site. It joins I-shapes, rectangular tubes or round tubes, also **of two sizes**:

- {{ui:End plate, thickness}}, {{ui:End plate, width}}, {{ui:End plate past the section}}, {{ui:Rows of bolts}}, {{ui:Rows between the flanges, spacing}}, {{ui:Between the two bolts of a row}} and {{ui:Fillet weld to the piece}} give the plates and bolts. On a round tube the plates and the bolts are round the tube.
- Each piece is cut back by its own plate's thickness, and each plate ships with its piece.
- Warnings say when a bolt is too near the steel of a piece, or when all the bolts stand outside the smaller piece.

## Good to know

- The plates belong to the **first piece drawn** of the two (its properties call it the first piece): they show on its assembly drawing and ship with it, bolted, not welded. The second piece's assembly drawing shows only its holes.
- Flange bolts grip the flange and its plate; web bolts grip the web and both web plates. The bolt lengths are listed separately in the properties.
- Warnings use the same EN 1993-1-8 minimums as the other connections (end and edge distance 1.2 × hole, pitch 2.2 × hole along and 2.4 × hole across), plus a web plate deeper than the clear web and flange bolts too close to the web for the fillet.
- Two sizes: the flange plates bear on the deeper piece and are as wide as the narrower flange; the shallower piece gets a **filler** under each flange plate, half the difference in depth thick (to 0.1 mm), from the joint to the plate's end. The web plates stand off the thicker web; the thinner one gets a filler on each side. A difference under 1 mm gets no filler. The fillers are in the lighter piece's assembly, with holes for the bolts, whose grip goes through them.
- A filler over 6 mm (1/4 in.) is warned of: AISC 360 J5.2 lowers the bolts' shear strength unless the filler is developed, which the engineer decides.
- DetailCraft does not design the splice (no strength check).
- Copying both pieces copies their splice; deleting either piece deletes it.
