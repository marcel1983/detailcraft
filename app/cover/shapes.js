/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and refusal codes only; the app words them */
/**
 * cover/shapes.js — the shapes of ribbed sheets for roofs, walls and slabs. Pure: no DOM, no words. Millimetres, kg.
 *
 *   shape = { key, name, use: ['roof' | 'wall' | 'deck'], form: 'rib' | 'wave' | 'deck' | 'free' | 'seam', cover, pitch, depth, top?, base?, low?, coil?, lap?, minSlope?, covers?, labels, sheets, rough, source? }
 *     cover     how much of the roof one sheet covers across, side lap taken off: from one rib or wave to the same point of another, so it holds a whole number of them, and all sheets lie the same side up. null: the makers do not agree, so it is typed on the surface (`covers` says what they print)
 *     top, base the widths of a rib at its top and at its foot      low: the average width of a deck's low rib, which its printed volume of concrete proves
 *     coil      the width of the flat sheet it is rolled from: for the weight
 *     labels    gauges that can be written on it, as a NAME only. sheets: [{ label, t, kg2? }] what a paper prints of the thickness (t) and weight (kg2, kg/m2 covered) of this very shape
 *     rough     its ribs can be drawn but are no sizes: no two papers print them
 *
 *   A shape somebody typed can say more (file version 67, usesProfiles), all of it from the paper of its supplier:
 *     form 'free', legs: [[length, angle], …]     its section by legs (legs.js); then its cover, pitch and depth are worked out from it and are never kept
 *     lapped    how many ribs or waves lie over the next sheet. Without it one rib laps, and waves are drawn without      sideLap   instead of it, in mm: the total width less the cover
 *     laps      [{ from: slope in per cent, lap: mm }]     the end lap from that slope on                 maxLen   the longest sheet that is made
 *     gauges    [{ label, t, kg? }]     what the paper calls it, how thick it is, and the weight of one metre of a sheet
 *     fix       { ends, field, stitch, screw, stitchScrew }     as in cover-rec.js                         drawn    true: nobody prints its coil, so it is worked out from the section
 *     printed   { cover, wide }     what the supplier prints of the cover and of the total width, to compare (compareFigures); its coil is `coil`
 *   And since file version 68 (usesSeams): `sideLap` of one that is not free, and
 *     form 'seam', seam: 90 | 180     a standing seam: `depth` is how high the seam is, and at how many degrees it is closed. It has no pitch: its cover is from seam to seam. One piece from eave to ridge, and no screw goes through it
 *     clips     { n, kind: 'fixed' | 'sliding', screws }     its clips for each sheet on each support, and the screws in each clip
 *               seam: 'snap'   it is pressed on and snaps shut          clips: { kind: 'none' }   it has none: how it is held is its supplier's, and nothing of that is counted. No `clips` at all is "nobody said"
 *     maxSpan   how far apart its supports may be, as its supplier says; `span` in a line of gauges is the same for that gauge (spanFor). It is compared and nothing more: no strength follows from it
 *     said      { pitch } or { cover }     of ribs and waves whose printed pitch does not add up to the printed cover: `cover` and `pitch` are always those that govern, and this is the printed figure that does not: the pitch when the cover
 *               governs, the cover when the pitch does. Then the cover is a whole number of that pitch (pitchGap)
 *     a line of gauges may have a weight and no `t`: its thickness is not given, and nothing makes one up
 *   What a surface of such a shape does not say itself (its laps, longest sheet, screws) it has from the shape, and follows it when the shape changes. None of it says how much it carries.
 *
 *   A gauge number is never a thickness by itself: "26" is 0.43 to 0.55 mm, as the maker goes. So `thicknessOf` answers only for a shape whose own papers say it, and all else is typed.
 *   Every value below has two public papers that were read for it; their codes are beside it. What one maker alone says is left out or marked.
 *
 *   SHAPES   shapeOf(key, own) → shape | null     own: state.coverShapes, or the one shape itself      shapeWith(shape, wide) → the shape with the cover that was typed
 *   checkShape(raw) → { ok, s } | { why, vars }   a shape somebody typed; untrusted                    cleanShape(raw) → s | null
 *   thicknessOf(shape, label) → mm | null         kgPerMetre(shape, { t, label, kg }) → kg for one metre of a whole sheet, or null: not given
 *   proposed(shape) → { lap, fix }                what is written in the fields at first; nothing where no two papers agree
 *   shapeProfile(shape) → { pts: [[x, y]], rough }     the folds of one sheet, from its first rib to the one that laps over the next sheet
 *   lapFor(shape, slope) → mm | null              the end lap it says for this slope in per cent; null for a wall, which is steeper than any
 *   thickOf(shape, { t, label }) → mm | null      typed, or what the table of the shape says for that gauge
 *   measuresOf(shape) → { wide, cover, lap, coil, ribs, pitch, depth, bends, rough }     from its section. coil: the legs added up, each bend as a sharp corner (legs.js flatWidth). rough: its ribs are no sizes, so neither is the coil
 *   compareFigures(shape) → [{ k: 'wide' | 'cover' | 'coil' | 'kg', is, said, label? }]      where the section and what the supplier prints do not go together
 *   ribsOf(pts) → { at: [the middle of each rib], open }      a rib: what stands over half the depth. open: the sheet begins or ends in the middle of one
 *   spanFor(shape, { t, label }) → mm | null      the greatest distance between supports that the supplier says for this gauge, else for the shape
 *   countOf(shape) → how many ribs or waves its cover holds, as it is: 10.5 of one that was made before only whole ones could be; null for one by legs and for a standing seam
 *   halfWave(shape) → null, or { n, near: [{ n, pitch, cover }] }     a cover that ends at half a wave: its sheets do not meet with the same side up, so it is to be put right. near: the whole numbers next to it, with the pitch that keeps the cover, and the cover that keeps the pitch
 *   apart(n, pitch, cover) → { n, pitch, cover, made: n pitches, off: made less the cover, differs: by more than 1 mm, far: by more than 5 per cent }          pitchGap(shape) → the same with by: 'cover' | 'pitch', what governs; or null
 *   nearOf(cover, pitch) → [{ n, pitch, cover }]       pitchOf(cover, n) → the pitch that is kept for n of them      isWhole(n)
 *   draftOf(shape) → what checkShape takes, to begin a new one from a copy: its name and its paper are for who makes it to say
 */
import { checkLegs, pointsOf, legsFrom, flatWidth, bendsOf, boxOf } from './legs.js';

const IN = 25.4, PSF = 4.88243, r3 = (v) => Math.round(v * 1000) / 1000 + 0, freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };
export const STEEL = 7.85;   // kg for 1 m2 of 1 mm
export const LAP = 200;   // what the owner of the project settled on where the papers of a shape do not say one

/* The papers (all public; read in full or in the page used):
 *   CREA   aceroscrea.com …/lamina-r101/ and …/lamina-r72/          PYA    panelyacanalados.com …/lamina-r101/ and …/lamina-r-72/       (these two print one table: one origin for thickness and weight)
 *   SRV    serviacero.com Lamina-Acanalada-Serviacero-Comercial.pdf  T-MX   mx.ternium.com manual-de-instalacion-acanalados.pdf          MP     metalpanel.com.mx …/r-101-sector-comercial-metal-panel/
 *   ACI    acibuildingsystems.com ACI2023-Catalog_PBRPanel.pdf       MS     buildsite.com metalsales PBR-Panel-Product-Data              MS-I   the same maker's installation instructions
 *   BEH    floridabuilding.org FL6617_R8_II_PBR                      WS     westernstatesmetalroofing.com pds-corrugated-bare-steel.pdf  MSC    buildsite.com metalsales 78-Corrugated-Product-Data
 *   SDI-W  sdi.org Steel-Deck-and-Concrete-Weight_031626.pdf         INT    the Intsel deck catalog                                      LANL   engstandards.lanl.gov 05-3000 (thickness without the gauge)
 *   VUL    vulcraft.com composite deck with studs                    V15 V2 V3  vulcraft.com, 1.5, 2 and 3 in composite deck, 2021
 *   ETP25  acerotechos.mx Ficha-Tecnica-Ternium-Losacero-25          LAM    laminapintada.net …/lamina-losacero/ */

/** Deck thickness of the steel alone, for the shapes below and no others: INT, VUL (by gauge) and LANL (the same numbers): 0.0295, 0.0358, 0.0474, 0.0598 in; 19 is 0.0418 in INT and VUL. */
const DECK_T = { 22: 0.0295, 20: 0.0358, 19: 0.0418, 18: 0.0474, 16: 0.0598 };
const deck = (psf) => Object.entries(DECK_T).map(([label, t]) => ({ label, t: r3(t * IN), ...(psf[label] ? { kg2: r3(psf[label] * PSF) } : {}) })).reverse();
const D15 = { 22: 1.6, 20: 2.0, 18: 2.6 };   // SDI-W and V15. Of 16 they say 3.0 and 3.3; 19 is in V15 alone: not given

export const SHAPES = freeze({
  // cover: CREA, PYA, T-MX, MP and SRV (1008.2 on its drawing). depth: CREA, PYA, T-MX (25), MP (24.6), SRV (24 ± 2). pitch: SRV prints 144; T-MX draws 8 ribs in 1008. coil: SRV 48 in; it gives the weights of CREA and PYA within 1.5 %
  // lap: T-MX 200, MP 300: they do not agree; 200 is what the field starts with. minSlope: T-MX and MP
  R101: { key: 'R101', name: 'R-101', use: ['roof', 'wall'], form: 'rib', cover: 1008, pitch: 144, depth: 25, coil: 1219, lap: 200, minSlope: 10, labels: ['22', '24', '26', '28'], sheets: [], rough: true },
  // cover: CREA, PYA, T-MX, SRV. depth: CREA, PYA, T-MX. pitch: SRV draws both with the same rib; T-MX draws 6 ribs in 720. coil: SRV 35.98 to 36.181 in. minSlope: T-MX alone, so it is only a warning
  R72: { key: 'R72', name: 'R-72', use: ['roof', 'wall'], form: 'rib', cover: 720, pitch: 144, depth: 25, coil: 914, lap: 200, minSlope: 10, labels: ['22', '24', '26', '28', '30'], sheets: [], rough: true },
  // cover 36 in, depth 1 1/4 in, ribs at 12 in: ACI, MS. lap 6 in: MS-I, BEH. The rib widths are in MS alone (1 and 3 5/16 in). No paper gives the coil, and the weights differ: weight is typed
  PBR: { key: 'PBR', name: 'PBR', use: ['roof', 'wall'], form: 'rib', cover: 914.4, pitch: 304.8, depth: 31.75, top: 25.4, base: 84.1, lap: 152, labels: ['22', '24', '26'], sheets: [], rough: true },
  // pitch 2.67 in, depth 7/8 in: WS, MSC. cover on a roof: 32 in MSC, 34.67 in WS, by how many waves are lapped
  C78: { key: 'C78', name: '7/8 in', use: ['roof', 'wall'], form: 'wave', cover: null, covers: [812.8, 880.6], pitch: 67.8, depth: 22.2, labels: ['20', '22', '24', '26'], sheets: [], rough: false },
  // depth, pitch and cover of the decks: SDI-W and INT (N: SDI-W 8 in; INT rounds to 8 1/8, but three of them are its own 24 in). low: from the volumes of SDI-W
  B: { key: 'B', name: 'B', use: ['deck', 'roof'], form: 'deck', cover: 914.4, pitch: 152.4, depth: 38.1, labels: ['22', '20', '19', '18', '16'], sheets: deck(D15), rough: true },
  N: { key: 'N', name: 'N', use: ['deck', 'roof'], form: 'deck', cover: 609.6, pitch: 203.2, depth: 76.2, labels: ['22', '20', '19', '18', '16'], sheets: deck({}), rough: true },   // of its weight no two papers agree
  C15: { key: 'C15', name: '1.5 x 6', use: ['deck'], form: 'deck', cover: 914.4, pitch: 152.4, depth: 38.1, low: 53.3, labels: ['22', '20', '19', '18', '16'], sheets: deck(D15), rough: true },
  C15i: { key: 'C15i', name: '1.5 x 6 inv.', use: ['deck'], form: 'deck', cover: 914.4, pitch: 152.4, depth: 38.1, low: 99.1, labels: ['22', '20', '19', '18', '16'], sheets: deck(D15), rough: true },
  C2: { key: 'C2', name: '2 x 12', use: ['deck'], form: 'deck', cover: 914.4, pitch: 304.8, depth: 50.8, low: 152.4, labels: ['22', '20', '19', '18', '16'], sheets: deck({ 22: 1.6, 20: 1.9, 18: 2.5, 16: 3.2 }), rough: true },   // SDI-W, V2
  C3: { key: 'C3', name: '3 x 12', use: ['deck'], form: 'deck', cover: 914.4, pitch: 304.8, depth: 76.2, low: 152.4, labels: ['22', '20', '19', '18', '16'], sheets: deck({ 22: 1.7, 20: 2.1, 18: 2.7, 16: 3.5 }), rough: true },   // SDI-W, V3
  // ETP25: 63.5, 914.4 and 304.84; LAM: 63, 914.4 and 305. Its thickness is typed: the same gauges are sold thinner in Central America. Its rib widths are printed nowhere
  L25: { key: 'L25', name: 'Losacero 25', use: ['deck'], form: 'deck', cover: 914.4, pitch: 304.8, depth: 63.5, labels: ['24', '22', '20', '18'], sheets: [], rough: true },
});

export const SEAMS = Object.freeze([90, 180, 'snap']), CLIPS = Object.freeze(['fixed', 'sliding']);
export const OWN = Object.freeze({ clips: 20, clipScrews: 10, spanMin: 100, spanMax: 20000, most: 200, name: 40, source: 200, coverMin: 50, coverMax: 3000, depthMax: 300, coilMax: 4000, tMin: 0.1, tMax: 10, kgMax: 200, laps: 8, lapMax: 2000, slopeMax: 1000, gauges: 24, label: 12, longMin: 500, longMax: 40000, count: 60, stitchMin: 10, stitchMax: 5000, screw: 60, back: 20 });
/** What only file version 67 has. */
const NEWER = ['maxSpan', 'said', 'legs', 'lapped', 'sideLap', 'laps', 'maxLen', 'gauges', 'fix', 'drawn', 'printed'];
export const isProfile = (s) => !!s && (s.form === 'free' || s.form === 'seam' || NEWER.some((k) => s[k] !== undefined));
export const usesProfiles = (state) => !!state?.coverShapes?.some(isProfile);
/** What only file version 68 has: a build before it would leave it out without a word. */
export const isSeamed = (s) => !!s && (s.form === 'seam' || s.maxSpan !== undefined || s.said !== undefined || (s.form !== 'free' && s.sideLap !== undefined) || !!s.gauges?.some((g) => g.span !== undefined || g.t === undefined));
/** A standing seam without clips: how it is held is its supplier's to say, and is not counted. */
export const isBare = (s) => s?.form === 'seam' && s.clips?.kind === 'none';
export const usesSeams = (state) => !!state?.coverShapes?.some(isSeamed);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), no = (why, vars = {}) => ({ why, vars });
/** One line of plain text: no control characters, none that turn the direction of writing. */
export const lineText = (v, most) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most).trim() : '');

/** A shape that somebody typed from the paper of a supplier. Without the paper it comes from it is refused. */
export function checkShape(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return no('what');
  const name = lineText(x.name, OWN.name), source = lineText(x.source, OWN.source), has = (k) => x[k] !== undefined && x[k] !== null;
  if (!name) return no('name');
  if (source.length < 3) return no('source');
  if (x.form === 'free') return checkFree(x, { name, source }); if (x.form === 'seam') return checkSeam(x, { name, source });
  if (!isNum(x.cover) || x.cover < OWN.coverMin || x.cover > OWN.coverMax) return no('cover', { min: OWN.coverMin, max: OWN.coverMax });
  if (!isNum(x.pitch) || x.pitch < 10 || x.pitch > x.cover + 0.5) return no('pitch', { min: 10, max: r3(x.cover) });
  if (!isNum(x.depth) || x.depth < 1 || x.depth > OWN.depthMax) return no('depth', { min: 1, max: OWN.depthMax });
  const s = { name, source, use: ['roof', 'wall', 'deck'].filter((u) => Array.isArray(x.use) && x.use.includes(u)), form: ['wave', 'deck'].includes(x.form) ? x.form : 'rib', cover: r3(x.cover), pitch: r3(x.pitch), depth: r3(x.depth) };
  if (!s.use.length) s.use = s.form === 'deck' ? ['deck'] : ['roof', 'wall'];
  if (has('said')) {
    if (typeof x.said !== 'object' || Array.isArray(x.said)) return no('what'); const { pitch, cover } = x.said, on = (v) => v !== undefined && v !== null, bad = no('said', { min: 10, max: OWN.coverMax }); if (on(pitch) && on(cover)) return bad;
    if (on(pitch)) { if (!isNum(pitch) || pitch < 10 || pitch > OWN.coverMax) return bad; s.said = { pitch: r3(pitch) }; }
    if (on(cover)) {   // the pitch governs: the cover is so many of it
      const n = s.cover / s.pitch; if (!isNum(cover) || cover < OWN.coverMin || cover > OWN.coverMax) return no('said', { min: OWN.coverMin, max: OWN.coverMax }); if (!isWhole(n)) return no('ribs', { n: r3(n) });
      s.cover = r3(Math.round(n) * s.pitch); s.said = { cover: r3(cover) }; if (s.cover < OWN.coverMin || s.cover > OWN.coverMax) return no('cover', { min: OWN.coverMin, max: OWN.coverMax });
    }
  }
  if (has('top') || has('base')) {
    if (!isNum(x.top) || !isNum(x.base) || x.top <= 0 || x.base < x.top || x.base > x.pitch) return no('rib', { max: r3(x.pitch) });
    s.top = r3(x.top); s.base = r3(x.base);
  }
  if (has('lapped') && has('sideLap')) return no('sidelap', { max: s.cover });
  if (x.drawn === true && s.form === 'wave' && !has('lapped') && !has('sideLap')) return no('lapped', { min: 0.5, max: 20 });   // its flat sheet cannot be worked out without its lap
  if (has('lapped') || has('sideLap') || (x.drawn === true && s.form === 'rib')) {
    const step = s.form === 'wave' ? 0.5 : 1, n = s.cover / s.pitch, whole = Math.round(n / step) * step, max = Math.min(s.form === 'deck' ? 1 : 20, whole), min = s.form === 'deck' ? 0 : step;
    if (whole < step || Math.abs(n - whole) > 0.05) return no('ribs', { n: r3(n) });   // the last ribs would not lie on the first of the next sheet
    if (has('lapped')) { if (!isNum(x.lapped) || x.lapped < min || x.lapped > max || Math.abs(x.lapped / step - Math.round(x.lapped / step)) > 1e-9) return no('lapped', { min, max }); s.lapped = r3(x.lapped); }
    if (has('sideLap')) { const least = s.form === 'deck' ? 0 : 1; if (!isNum(x.sideLap) || x.sideLap < least || x.sideLap > s.cover) return no('total', { min: r3(s.cover + least), max: r3(2 * s.cover) }); s.sideLap = r3(x.sideLap); }
  }
  return checkRest(x, s, s.cover);
}
/** A standing seam. What makes no sense for it, as an end lap or a screw through the sheet, is left out. */
function checkSeam(x, s) {
  if (!isNum(x.cover) || x.cover < OWN.coverMin || x.cover > OWN.coverMax) return no('cover', { min: OWN.coverMin, max: OWN.coverMax });
  if (!isNum(x.depth) || x.depth < 1 || x.depth > OWN.depthMax) return no('depth', { min: 1, max: OWN.depthMax });
  if (!SEAMS.includes(x.seam)) return no('seam');
  Object.assign(s, { use: ['roof', 'wall'].filter((u) => Array.isArray(x.use) && x.use.includes(u)), form: 'seam', cover: r3(x.cover), depth: r3(x.depth), seam: x.seam }); if (!s.use.length) s.use = ['roof', 'wall'];
  if (x.clips !== undefined && x.clips !== null) {
    const c = x.clips, count = (v, most) => Number.isInteger(v) && v >= 1 && v <= most; if (c.kind === 'none') s.clips = { kind: 'none' }; else if (!count(c.n, OWN.clips) || !count(c.screws, OWN.clipScrews) || !CLIPS.includes(c.kind)) return no('clips', { max: OWN.clips, screws: OWN.clipScrews }); else s.clips = { n: c.n, kind: c.kind, screws: c.screws };
  }
  const { laps: _l, printed: _p, drawn: _d, fix, ...rest } = x, screw = fix && typeof fix === 'object' && !isBare(s) ? fix.screw : null; return checkRest({ ...rest, ...(screw ? { fix: { screw } } : {}) }, s, s.cover);
}
/** What any shape may have. */
function checkRest(x, s, cover) {
  const has = (k) => x[k] !== undefined && x[k] !== null, within = (v, a, b) => isNum(v) && v >= a && v <= b;
  if (has('coil')) { if (!isNum(x.coil) || x.coil < cover || x.coil > OWN.coilMax) return no('coil', { min: r3(cover), max: OWN.coilMax }); s.coil = r3(x.coil); }
  if (has('kg')) {   // the weight its paper prints, for one metre of a sheet of this thickness
    if (!isNum(x.kg) || x.kg <= 0 || x.kg > OWN.kgMax || !isNum(x.kgT) || x.kgT < OWN.tMin || x.kgT > OWN.tMax) return no('kg', { max: OWN.kgMax });
    s.kg = r3(x.kg); s.kgT = r3(x.kgT);
  }
  if (has('minSlope')) { if (!isNum(x.minSlope) || x.minSlope < 0 || x.minSlope > 100) return no('slope'); s.minSlope = r3(x.minSlope); }
  if (has('laps')) {
    if (!Array.isArray(x.laps) || x.laps.length > OWN.laps) return no('laps', { most: OWN.laps }); const rows = [];
    for (const q of x.laps) { if (!within(q?.from, 0, OWN.slopeMax) || !within(q.lap, 0, OWN.lapMax) || rows.some((r) => r.from === r3(q.from))) return no('lap', { n: rows.length + 1, max: OWN.lapMax }); rows.push({ from: r3(q.from), lap: r3(q.lap) }); }
    if (rows.length) s.laps = rows.sort((a, b) => a.from - b.from);
  }
  if (has('maxLen')) { if (!within(x.maxLen, OWN.longMin, OWN.longMax)) return no('maxlen', { min: OWN.longMin, max: OWN.longMax }); s.maxLen = r3(x.maxLen); }
  if (has('maxSpan')) { if (!within(x.maxSpan, OWN.spanMin, OWN.spanMax)) return no('span', { min: OWN.spanMin, max: OWN.spanMax }); s.maxSpan = r3(x.maxSpan); }
  if (has('gauges')) {
    if (!Array.isArray(x.gauges) || x.gauges.length > OWN.gauges) return no('gauges', { most: OWN.gauges }); const rows = [];
    for (const q of x.gauges) {
      const label = lineText(q?.label, OWN.label), thick = q?.t !== undefined && q?.t !== null, kg = q?.kg !== undefined && q?.kg !== null, span = q?.span !== undefined && q?.span !== null, n = rows.length + 1; if (!label || !(thick || kg) || (thick && !within(q.t, OWN.tMin, OWN.tMax)) || (kg && !(within(q.kg, 0, OWN.kgMax) && q.kg > 0))) return no('gauge', { n, min: OWN.tMin, max: OWN.tMax });
      if (rows.some((r) => r.label === label)) return no('gauge-twice', { label }); if (span && !within(q.span, OWN.spanMin, OWN.spanMax)) return no('span', { min: OWN.spanMin, max: OWN.spanMax }); rows.push({ label, ...(thick ? { t: r3(q.t) } : {}), ...(kg ? { kg: r3(q.kg) } : {}), ...(span ? { span: r3(q.span) } : {}) });
    }
    if (rows.length) s.gauges = rows;
  }
  if (has('fix')) {
    if (typeof x.fix !== 'object' || Array.isArray(x.fix)) return no('what'); const fix = {}, given = (k) => x.fix[k] !== undefined && x.fix[k] !== null && x.fix[k] !== '';
    for (const k of ['ends', 'field']) if (given(k)) { if (!Number.isInteger(x.fix[k]) || !within(x.fix[k], 0, OWN.count)) return no('screws', { max: OWN.count }); fix[k] = x.fix[k]; }
    if (given('stitch')) { if (!within(x.fix.stitch, OWN.stitchMin, OWN.stitchMax)) return no('stitch', { min: OWN.stitchMin, max: OWN.stitchMax }); fix.stitch = r3(x.fix.stitch); }
    for (const k of ['screw', 'stitchScrew']) { const v = lineText(x.fix[k], OWN.screw); if (v) fix[k] = v; }
    if (Object.keys(fix).length) s.fix = fix;
  }
  if (has('printed')) {
    if (typeof x.printed !== 'object' || Array.isArray(x.printed)) return no('what'); const p = {};
    for (const k of ['cover', 'wide']) if (x.printed[k] !== undefined && x.printed[k] !== null) { if (!within(x.printed[k], OWN.coverMin, OWN.coilMax)) return no('printed', { min: OWN.coverMin, max: OWN.coilMax }); p[k] = r3(x.printed[k]); }
    if (Object.keys(p).length) s.printed = p;
  }
  if (x.drawn === true && s.coil === undefined) { if (measuresOf(s).rough) return no('drawn'); s.drawn = true; }   // of ribs that are no sizes there is no coil to work out
  return { ok: true, s };
}
/** One by legs. Its cover, pitch and depth come from the section, whatever else is said of them. */
function checkFree(x, s) {
  const r = checkLegs(x.legs); if (r.why) return r; const { wide, high } = boxOf(r.pts); if (high < 1 || high > OWN.depthMax) return no('depth', { min: 1, max: OWN.depthMax });
  const b = checkLegs(r.legs, { back: Math.max(OWN.back, high) }); if (b.why) return b;   // a fold may hook back, as in a standing seam or a dovetail; a sheet that goes back farther covers nothing there
  if (wide < OWN.coverMin || wide > OWN.coverMax) return no('wide', { min: OWN.coverMin, max: OWN.coverMax });
  Object.assign(s, { use: ['roof', 'wall', 'deck'].filter((u) => Array.isArray(x.use) && x.use.includes(u)), form: 'free', legs: r.legs }); if (!s.use.length) s.use = ['roof', 'wall'];
  const has = (k) => x[k] !== undefined && x[k] !== null, n = has('lapped'); if (n === has('sideLap')) return no('sidelap', { max: r3(wide - OWN.coverMin) });
  if (n) s.lapped = x.lapped; else { if (!isNum(x.sideLap) || x.sideLap < 0 || x.sideLap > wide - OWN.coverMin) return no('sidelap', { max: r3(wide - OWN.coverMin) }); s.sideLap = r3(x.sideLap); }
  const q = sectionOf(s); return q.why ? q : checkRest(x, s, q.cover);
}

/** The ribs of a section, whatever way its folds go. */
export function ribsOf(pts) {
  const half = Math.max(...pts.map((p) => p[1])) / 2, at = []; let up = null;
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]]; if ((a[1] > half) === (b[1] > half)) continue; const x = a[0] + (b[0] - a[0]) * (half - a[1]) / (b[1] - a[1]); if (b[1] > half) up = x; else if (up !== null) { at.push(r3((up + x) / 2)); up = null; } }
  return { at, open: pts[0][1] > half || pts.at(-1)[1] > half };
}
const SECTIONS = new Map();
/** What follows from the legs of a free shape: { pts, wide, cover, pitch, depth, at: where its lap has its screws } or why it cannot lap. */
function sectionOf({ legs, lapped, sideLap }) {
  const key = JSON.stringify([legs, lapped, sideLap]), had = SECTIONS.get(key); if (had) return had;
  const pts = pointsOf(legs), { wide, high } = boxOf(pts), { at, open } = ribsOf(pts), step = at.length > 1 ? at[1] - at[0] : 0, even = at.length > 1 && at.every((v, i) => !i || Math.abs(v - at[i - 1] - step) < 1); let out;
  if (lapped === undefined) { const cover = r3(wide - sideLap); out = { pts, wide, cover, pitch: even ? r3(step) : cover, depth: high, at: sideLap / 2 }; }
  else if (open || at.length < 2) out = no('open');   // there is no whole rib to count at its sides: the lap is typed in mm
  else if (!Number.isInteger(lapped) || lapped < 1 || lapped >= at.length) out = no('lapped', { min: 1, max: at.length - 1 });
  else {
    const cover = r3(at[at.length - lapped] - at[0]); out = at.slice(0, lapped).some((v, i) => Math.abs(at[at.length - lapped + i] - v - cover) > 1) ? no('nest') : { pts, wide, cover, pitch: even ? r3(step) : cover, depth: high, at: at[0] };
    if (cover < OWN.coverMin) out = no('sidelap', { max: r3(wide - OWN.coverMin) });
  }
  if (SECTIONS.size > 100) SECTIONS.clear(); SECTIONS.set(key, out); return out;
}
export function cleanShape(x) { const r = checkShape(x); return r.ok ? r.s : null; }

export function shapeOf(key, own = []) {
  if (typeof key !== 'string') return null; if (Object.hasOwn(SHAPES, key)) return SHAPES[key];
  const s = (own || []).find((q) => q.id === key); return s ? whole(s, key) : null;
}
/** A typed one with what follows from what was typed. */
function whole(s, key) {
  const q = { labels: [], sheets: [], rough: !['wave', 'free', 'seam'].includes(s.form) && s.top === undefined, ...s, key }; if (!isProfile(s)) return q;
  if (s.form === 'free') { const r = sectionOf(s); if (r.why) return null; Object.assign(q, { cover: r.cover, pitch: r.pitch, depth: r.depth, at: r.at }); } else if (s.form === 'seam') q.pitch = s.cover;
  if (s.gauges) { q.labels = s.gauges.map((g) => g.label); q.sheets = s.gauges; } if (s.drawn) q.coil = measuresOf(q).coil; return q;
}
export const shapeWith = (shape, wide) => (shape && wide ? { ...shape, cover: wide } : shape);
export const thicknessOf = (shape, label) => shape?.sheets?.find((q) => q.label === String(label))?.t ?? null;
export const thickOf = (shape, { t, label } = {}) => (isNum(t) ? t : shape?.gauges && label ? thicknessOf(shape, label) : null);
export function spanFor(shape, { t, label } = {}) { const L = (shape?.gauges || []).filter((g) => (label ? g.label === String(label) : isNum(t) && Math.abs(g.t - t) < 0.002)); return (L.length === 1 ? L[0].span : undefined) ?? shape?.maxSpan ?? null; }
export function lapFor(shape, slope) { const L = shape?.laps; return L?.length ? (slope === null ? L.at(-1) : L.filter((q) => q.from <= slope + 0.05).at(-1) || L[0]).lap : null; }

/** kg of one metre of a whole sheet. In this order: what was typed on the surface; what a paper prints for this very shape and thickness; the coil it is rolled from. Else null, which is "not given" and never zero. */
export function kgPerMetre(shape, { t: typed, label, kg } = {}) {
  if (isNum(kg) && kg > 0) return kg; const t = thickOf(shape, { t: typed, label }), row = t === null && label ? shape?.gauges?.find((x) => x.label === String(label)) : null; if (row) return row.kg ?? null;   // of a gauge whose paper gives its weight and no thickness
  if (!shape || !isNum(t) || !(t > 0)) return null;
  const q = shape.sheets?.find((x) => x.kg2 && x.label === String(label) && Math.abs(x.t - t) < 0.002); if (q && shape.cover) return q.kg2 * shape.cover / 1000;
  const g = shape.gauges?.filter((x) => x.kg && Math.abs(x.t - t) < 0.002 && (!label || x.label === String(label))) || []; if (g.length && g.every((x) => x.kg === g[0].kg)) return g[0].kg;
  if (shape.kg && Math.abs(shape.kgT - t) < 0.002) return shape.kg;
  return shape.coil ? shape.coil / 1000 * t * STEEL : null;
}

/** PBR: 6 at the ends and laps (7, 5, 7, 5, 7 in between them) and 3 at the purlins between (12 in): BEH, MS-I. #12-14 x 1 1/4: BEH, MS-I; 1/4-14 x 7/8 at the side laps: ACI, MS. For R-101 and R-72 one maker says a number: not given. */
export function proposed(shape) {
  if (isProfile(shape)) return { lap: null, fix: shape.fix || {}, max: shape.maxLen ?? (shape.form === 'seam' ? OWN.longMax : null), follows: true };   // the surface has them from its shape, and nothing is written on it
  return { lap: shape?.lap ?? null, fix: shape?.key === 'PBR' ? { ends: 6, field: 3, screw: '#12-14 x 1-1/4 in', stitchScrew: '1/4-14 x 7/8 in' } : {} };
}

// ---- how many ribs or waves the cover holds

export const isWhole = (n) => isNum(n) && n > 0.5 && Math.abs(n - Math.round(n)) <= 0.05;
export const pitchOf = (cover, n) => r3(cover / n);
export const countOf = (s) => (!s || s.form === 'free' || s.form === 'seam' || !(s.pitch > 0) || !(s.cover > 0) ? null : isWhole(s.cover / s.pitch) ? Math.round(s.cover / s.pitch) : r3(s.cover / s.pitch));
export const nearOf = (cover, pitch) => [...new Set([Math.floor(cover / pitch), Math.ceil(cover / pitch)])].filter((n) => n >= 1 && pitchOf(cover, n) >= 10).map((n) => ({ n, pitch: pitchOf(cover, n), cover: r3(n * pitch) }));
export const apart = (n, pitch, cover) => { const made = r3(n * r3(pitch)), off = r3(made - cover); return { n, pitch: r3(pitch), cover, made, off, differs: Math.abs(off) > 1, far: Math.abs(off) > cover * 0.05 }; };
export function pitchGap(s) { const q = s?.said, n = countOf(s); return !q || !Number.isInteger(n) ? null : isNum(q.cover) ? { by: 'pitch', ...apart(n, s.pitch, q.cover) } : { by: 'cover', ...apart(n, q.pitch, s.cover) }; }
export function halfWave(s) { if (s?.form !== 'wave') return null; const n = countOf(s), two = Math.round(n * 2); return two % 2 && Math.abs(n * 2 - two) <= 0.1 ? { n: two / 2, near: nearOf(s.cover, s.pitch) } : null; }
/** A pitch is kept to a thousandth, so that of 1020 / 7 is a hair short: what is worked out takes the true one. */
const truePitch = (W, P) => { const n = Math.round(W / P); return n > 0 && Math.abs(n * P - W) <= 0.0006 * n ? W / n : P; };
/** Of a side lap by the total width: how many whole ribs or waves more than one of the edge lie over, and what is left, half of it at each side. */
const splitLap = (form, P, lap) => { const more = form === 'rib' ? Math.max(0, Math.ceil(lap / P - 1e-6) - 1) : Math.floor(lap / P + 1e-6); return { more, rest: Math.max(0, lap - more * P) }; };

export function shapeProfile(shape) {
  if (shape.form === 'free') return { pts: pointsOf(shape.legs), rough: false }; if (shape.form === 'seam') { const { cover: w, depth: h } = shape; return { pts: [[0, h], [0, 0], [w, 0], [w, h]], rough: false }; }
  if (shape.sideLap !== undefined) return byTotal(shape);
  const { form, depth: D, lapped } = shape, W = shape.cover || shape.covers?.[0] || shape.pitch, P = truePitch(W, shape.pitch), more = lapped === undefined ? 0 : form === 'rib' ? lapped - 1 : lapped, n = Math.max(1, form === 'wave' && lapped !== undefined ? Math.round(W / P * 2) / 2 : Math.round(W / P)) + more, pts = [], put = (x, y) => { const q = pts.at(-1); if (!q || Math.abs(q[0] - x) > 1e-6 || Math.abs(q[1] - y) > 1e-6) pts.push([r3(x), r3(y)]); };
  if (form === 'wave') { const k = 12; for (let i = 0; i <= n * k; i++) put(P * i / k, D / 2 * (1 + Math.cos(2 * Math.PI * i / k))); return { pts, rough: false }; }
  if (form === 'deck') {   // it begins and ends in the middle of a low rib
    const low = shape.top !== undefined ? P - (shape.top + shape.base) / 2 : shape.low ?? P / 3, run = shape.top !== undefined ? (shape.base - shape.top) / 2 : Math.min(D * 0.3, low * 0.4, (P - low) * 0.4), foot = (low - run) / 2;
    put(0, 0); for (let i = 0; i < n; i++) { const x = i * P; put(x + foot, 0); put(x + foot + run, D); put(x + P - foot - run, D); put(x + P - foot, 0); } put(n * P, 0);
    return { pts, rough: shape.rough !== false };
  }
  const top = shape.top ?? Math.min(D, P / 4), base = shape.base ?? Math.min(2.4 * D, P / 2);   // a rib on each end: the last one lies over the first of the next sheet
  for (let i = 0; i <= n; i++) { const x = i * P; put(x - base / 2, 0); put(x - top / 2, D); put(x + top / 2, D); put(x + base / 2, 0); }
  return { pts, rough: shape.rough !== false };
}

/** One whose side lap is given by its total width: the same ribs or waves, cut where the sheet ends. The first and the last one of the cover have their middle at 0 and at the cover, as every other. */
function byTotal({ sideLap, ...s }) {
  const { form } = s, W = s.cover, P = truePitch(W, s.pitch), { more, rest } = splitLap(form, P, sideLap), half = rest / 2, end = W + more * P + half, base = s.base === undefined && form === 'rib' ? { top: Math.min(s.depth, P / 4), base: Math.max(Math.min(s.depth, P / 4), Math.min(2.4 * s.depth, P / 2, sideLap)) } : {};
  // one rib more at each side than it needs, and then cut
  const q = shapeProfile({ ...s, ...base, cover: W + (more + 2) * P, lapped: form === 'rib' ? 1 : form === 'wave' ? 0 : undefined }), pts = [], put = (x, y) => { const l = pts.at(-1), p = [r3(x), r3(y)]; if (!l || Math.abs(l[0] - p[0]) > 0.0015 || Math.abs(l[1] - p[1]) > 0.0015) pts.push(p); };
  for (let i = 1; i < q.pts.length; i++) { const [ax, ay] = q.pts[i - 1], [bx, by] = q.pts[i], a = ax - P, b = bx - P, x0 = Math.max(a, -half), x1 = Math.min(b, end); if (x1 < x0 || b - a < 1e-9) continue; const at = (x) => ay + (by - ay) * (x - a) / (b - a); put(x0, at(x0)); put(x1, at(x1)); }
  return { pts, rough: form !== 'wave' && s.rough !== false };
}

/** The true length of one wave, crest to crest: the sum over a whole wave of a smooth curve is as good as exact. */
const waveLength = (P, D) => { let s = 0; const n = 720; for (let i = 0; i < n; i++) s += Math.hypot(1, Math.PI * D / P * Math.sin(2 * Math.PI * i / n)); return P * s / n; };
/** … and of a part of one, as far to one side of its crest as to the other. */
const partLength = (P, D, wide) => { let s = 0; const n = 720; for (let i = 0; i < n; i++) s += Math.hypot(1, Math.PI * D / P * Math.sin(2 * Math.PI * ((i + 0.5) / n - 0.5) * wide / P)); return wide * s / n; };
export function measuresOf(shape) {
  const { form, depth } = shape; if (form === 'seam') return { wide: shape.cover, cover: shape.cover, lap: 0, coil: null, ribs: 1, pitch: shape.cover, depth, bends: 2, rough: true };   // what its seam takes of the flat sheet is its supplier's to say
  const pitch = form === 'free' || !shape.cover ? shape.pitch : truePitch(shape.cover, shape.pitch), free = form === 'free' ? sectionOf(shape) : null, rough = !free && form !== 'wave' && (shape.top === undefined || shape.rough === true), { pts } = shapeProfile({ ...shape, rough }), { wide } = boxOf(pts), cover = free ? free.cover ?? null : shape.cover || shape.covers?.[0] || null, n = wide / pitch;
  const legs = free ? shape.legs : legsFrom(pts), split = !free && shape.sideLap !== undefined ? splitLap(form, pitch, shape.sideLap) : null, coil = form === 'wave' ? r3(split ? (countOf(shape) + split.more) * waveLength(pitch, depth) + partLength(pitch, depth, split.rest) : n * waveLength(pitch, depth)) : flatWidth(legs);
  return { wide, cover, lap: cover === null ? null : r3(wide - cover), coil, ribs: free ? ribsOf(pts).at.length : form === 'rib' ? (split ? Math.round(countOf(shape)) + split.more + 1 : pts.length / 4) : r3(form === 'wave' ? n : Math.round(n)), pitch: free ? free.pitch ?? null : r3(pitch), depth: free ? free.depth ?? boxOf(pts).high : depth, bends: form === 'wave' ? 0 : bendsOf(legs).length, rough };
}
export function compareFigures(shape) {
  const m = measuresOf(shape), out = [], { cover, wide } = shape.printed || {}, put = (k, is, said, tol, more = {}) => { if (isNum(said) && isNum(is) && Math.abs(is - said) > tol) out.push({ k, is, said, ...more }); };
  const G = pitchGap(shape), known = G?.by === 'pitch' ? Math.abs(G.off) : 0;   // the person chose the pitch: what that takes from the cover is known, and is not told again
  put('cover', known ? G.cover : m.cover, cover, 1); if (!m.rough) { put('wide', m.wide, wide, known + Math.max(2, (wide || 0) * 0.005)); if (!shape.drawn) put('coil', m.coil, shape.coil, known + Math.max(3, (shape.coil || 0) * 0.015)); }   // the ribs of a paper are round to the millimetre, and the bends are round
  const coil = shape.coil && !shape.drawn ? shape.coil : m.rough ? null : m.coil; if (coil) for (const g of shape.gauges || []) put('kg', r3(coil / 1000 * g.t * STEEL), g.kg, (g.kg || 0) * 0.1, { label: g.label });   // a weight for a square metre is easily taken for one of a metre
  return out;
}
const COPIED = ['use', 'form', 'pitch', 'depth', 'top', 'base', 'legs', 'coil', 'kg', 'kgT', 'minSlope', 'lapped', 'sideLap', 'laps', 'maxLen', 'gauges', 'fix', 'printed', 'drawn', 'seam', 'clips', 'maxSpan', 'said'];
export function draftOf(shape) {
  const cover = shape.cover || shape.covers?.[0], own = !Object.hasOwn(SHAPES, shape.key ?? ''), out = JSON.parse(JSON.stringify({ name: shape.name, source: '', ...(shape.form === 'free' ? {} : { cover }), ...Object.fromEntries(COPIED.filter((k) => shape[k] !== undefined && !(k === 'coil' && shape.drawn) && !(k === 'pitch' && shape.form === 'seam')).map((k) => [k, shape[k]])) }));
  if (own) return out;   // of one of the program: its lap from its least slope on, and its thicknesses with what they weigh
  if (shape.lap) out.laps = [{ from: shape.minSlope || 0, lap: shape.lap }]; const g = (shape.sheets || []).map(({ label, t, kg2 }) => ({ label, t, ...(kg2 ? { kg: r3(kg2 * cover / 1000) } : {}) })); if (g.length) out.gauges = g; const { fix } = proposed(shape); if (Object.keys(fix).length) out.fix = { ...fix }; return out;
}
/** The highest point of a section at x, for the head of a screw. */
export function topAt(pts, x) { let y = null; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], lo = Math.min(a[0], b[0]), hi = Math.max(a[0], b[0]); if (x < lo - 0.01 || x > hi + 0.01) continue; const v = hi - lo < 0.01 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); y = y === null ? v : Math.max(y, v); } return y ?? 0; }
