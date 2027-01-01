---
title: Profile catalog
summary: Every built-in steel size, how profile names are written, where the dimensions come from, and how plates and custom sections are named.
section: reference
order: 20
keywords: profiles, sections, catalog, sizes, w shapes, wide flange, s shapes, channel, angle, hss, tube, pipe, ipe, hea, heb, upn, uk, british, ub, uc, pfc, ea, uea, unequal angle, shs, rhs, chs, cold formed, lipped, stud, track, zee, tee, wt, mt, st, mc, hp, m shapes, hot finished, blue book, plate, aisc, en 10365, naming
---

DetailCraft has 3,137 built-in sizes, each copied from a published table and checked by the app's tests: the area worked out from the dimensions must match the published area, and the published weight must match that area times the density of steel. Plates and custom profiles are made from their dimensions.

## Naming

- **US shapes** are written the way the AISC Manual prints them, with a lowercase x: W12x50, C10x15.3, L4x4x1/2, HSS6x6x1/4, HSS6.625x0.280, MC12x31, M8x6.5, HP12x53, WT8x25. Typing is not case-sensitive.
- **Pipe** is written as in the AISC database: Pipe4STD, Pipe4XS, Pipe4XXS (standard, extra strong, double extra strong).
- **US cold-formed shapes** are written as in the AISI manual: 8CS2.5x105 (C with lips), 800S162-54 (stud), 800T200-54 (track), 8ZS2.25x105 (Z with lips), 8ZU1.25x060 (Z without lips).
- **European shapes** are written as in EN 10365: IPE200, HEA240, HEB300, UPN200 (no space).
- **UK shapes** are written with the family first, then the Blue Book's size: UB305x165x40, UC203x203x46, PFC200x90x30, EA100x100x10.0, UEA150x90x10.0, SHS100x100x5.0, RHS200x100x8.0, CHS88.9x5.0. Cold-formed hollow sections start with CF: CFSHS100x100x5.0. Typing the way drawings often say it also works: 305x165x40 UB, L100x100x10, SHS100x5.
- **Plates** are `PL<thickness>x<width>` in millimeters: PL20x200 is 20 mm thick and 200 mm wide. Any size up to 500 mm thick and 5000 mm wide works.
- **Custom profiles** have whatever name you give them, as long as it is not a catalog name and does not look like a plate name.

MC, M, HP, the tees and the cold-formed shapes, and custom profiles of the last two kinds, are newer than the rest: a version of DetailCraft from before them does not open a model that uses one, and says it was saved by a newer one.

In the {{ui:Profile}} lists, each group's heading names its source, for example "W shapes — AISC Shapes Database v16.0".

## Sources

| Group | Source | Notes |
|---|---|---|
| W shapes, S shapes, Channels (C), Angles (L), HSS, Pipe | AISC Shapes Database v16.0 | Dimensions converted from inches to millimeters exactly; mass per meter from the published lb/ft |
| MC, M, HP, WT, MT, ST | AISC Steel Construction Manual, 16th edition, Part 1 | As above |
| Cold-formed C, stud, track and Z | AISI Cold-Formed Steel Design Manual, 2002 edition, Part I | Dimensions converted from inches; mass per meter from the published lb/ft |
| IPE, HEA, HEB, UPN | EN 10365:2017 | Millimeters and kg/m as published |
| UB, UC, PFC, EA, UEA, SHS, RHS, CHS, CFSHS, CFRHS, CFCHS | Steel for Life Blue Book (UK), table v18 (BS EN 10365, BS EN 10056-1, BS EN 10210-2, BS EN 10219-2) | Millimeters and kg/m as published |
| Plates | Parametric | Mass from area × 7850 kg/m³ |
| Custom | Your dimensions | Mass from area × 7850 kg/m³ |

How shapes are drawn:

- **W shapes:** the AISC database gives no fillet radius, so DetailCraft draws the fillet as r = kdes − tf.
- **S shapes and channels (C, UPN):** parallel flanges of the published average thickness, square corners (the real flange is sloped).
- **M and HP shapes, WT and MT tees:** a tee is half of the shape it is cut from, its flange on top. The Manual gives no fillet radius for M and HP, so it is worked out from the published h/tw; M5x18.9 and the MT cut from it have square corners. MC channels and ST tees are drawn like C and S.
- **Cold-formed C, stud, track and Z:** one thickness all round, with the inside bend radius of the table and the lips turned as published (50° on the Z).
- **Angles:** square corners.
- **Rectangular HSS:** the design wall thickness (0.93 × nominal, as AISC 360-22 B4.2 allows) with an outer corner radius of twice that.
- **Round HSS and Pipe:** design wall thickness (0.93 × nominal).
- **IPE, HEA, HEB, UB, UC:** the published root radius.
- **PFC, EA, UEA:** square corners (the published mass and area still include the radii).
- **SHS, RHS, CHS:** the nominal wall. Hot finished corners: outer 1.5 t, inner t. Cold formed: outer 2 t, inner t up to 6 mm; 2.5 t and 1.5 t up to 10 mm; 3 t and 2 t above.

## The sizes

Every size the tables list in these groups, smallest first:

| Group | Sizes |
|---|---|
| W shapes (289) | W4x13 to W44x408 |
| S shapes (28) | S3x5.7 to S24x121 |
| Channels (32) | C3x3.5 to C15x50 |
| Angles, equal legs (61) | L2x2x1/8 to L12x12x1-3/8 |
| HSS, rectangular and square (525) | HSS1-1/2x1-1/2x1/8 to HSS34x10x1 |
| HSS, round (189) | HSS1.660x0.140 to HSS28.000x1.000 |
| Pipe (51) | Pipe1/2STD to Pipe26XS |
| Channels (MC) (40) | MC3x7.1 to MC18x58 |
| M shapes (16) | M3x2.9 to M12.5x12.4 |
| HP shapes (22) | HP8x36 to HP18x204 |
| Tees cut from W (WT) (289) | WT2x6.5 to WT22x204 |
| Tees cut from M (MT) (14) | MT2x3 to MT6.25x6.2 |
| Tees cut from S (ST) (28) | ST1.5x2.85 to ST12x60.5 |
| Cold-formed C with lips (85) | 4CS2x059 to 12CS4x105 |
| Cold-formed studs (99) | 250S137-33 to 1200S250-97 |
| Cold-formed tracks (143) | 162T125-18 to 1200T200-97 |
| Cold-formed Z with lips (60) | 3.5ZS1.5x059 to 12ZS3.25x105 |
| Cold-formed Z without lips (30) | 1.5ZU1.25x036 to 8ZU1.25x105 |
| IPE (18) | IPE80 to IPE600 |
| HEA (24) | HEA100 to HEA1000 |
| HEB (24) | HEB100 to HEB1000 |
| UPN (18) | UPN50 to UPN400 |
| Angles, unequal legs (76) | L2-1/2x1-1/2x3/16 to L8x6x1 |
| UB (107) | UB127x76x13 to UB1016x305x584 |
| UC (46) | UC152x152x23 to UC356x406x1299 |
| PFC (16) | PFC100x50x10 to PFC430x100x64 |
| EA (42) | EA20x20x3.0 to EA200x200x24.0 |
| UEA (39) | UEA30x20x3.0 to UEA200x150x18.0 |
| SHS, hot finished (123) | SHS40x40x3.2 to SHS400x400x17.5 |
| RHS, hot finished (161) | RHS50x30x3.2 to RHS500x300x17.5 |
| CHS, hot finished (103) | CHS42.4x3.2 to CHS508.0x17.5 |
| CFSHS, cold formed (96) | CFSHS25x25x2.0 to CFSHS400x400x12.5 |
| CFRHS, cold formed (137) | CFRHS50x25x2.0 to CFRHS500x300x12.5 |
| CFCHS, cold formed (106) | CFCHS33.7x3.0 to CFCHS508.0x16.0 |

A mirrored unequal angle is the same piece turned end for end, the way a shop makes the opposite hand: its holes, copes and gusset go with it.

Choose a placing tool and pick a size to see its depth, flange width, web and flange thickness, fillet radius, area (cm²), mass (kg/m) and source in the {{ui:Profile}} box of the {{ui:Properties}} panel.

## What each shape can do

| Shape | Holes | Copes | End plates and base plates | NC file | Shop drawing |
|---|---|---|---|---|---|
| I-shapes (W, S, M, HP, IPE, HEA, HEB, UB, UC, custom I) | Web, top flange, bottom flange | Yes | End plates: beam and column. Base plates: yes | Yes | Yes |
| Channels (C, MC, UPN, PFC) | Web, top flange, bottom flange | Yes | Base plates only | Yes (1) | Yes |
| Rectangular HSS, SHS, RHS | Side wall (web), top, bottom | Yes | Base plates only | Yes (1) | Yes |
| Round HSS, Pipe, CHS | Across (web), top, bottom | No | Base plates only | Yes (1) | Yes |
| Angles (L, EA, UEA) | Either leg | No | Base plates only | Yes (1) | Yes |
| Tees (WT, MT, ST, custom tee) | Stem, flange | Yes | Base plates only | Yes (1) | Yes |
| Cold-formed C, stud, track and Z | Web, top flange, bottom flange | No | Base plates only | Yes (2) | Yes |
| Plates and custom flat bars | Plate face | No | No | Yes (1) | Yes |

(1) With holes, slots or a shaped end, a round tube is written unrolled. A few cuts get no file: [What is not written](topic:nc-export#what-is-not-written).

(2) As a special section drawn in the file, for machines that take them.

For a tube, a hole on the "web" face goes through both side walls. What each NC file holds is in [NC file fields](topic:nc1-fields).

## Need another size?

Add it as a [custom profile](topic:plates-and-profiles#add-a-custom-profile). The built-in list cannot be edited from the app yet.
