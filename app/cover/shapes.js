/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and refusal codes only; the app words them */
/**
 * cover/shapes.js — the shapes of ribbed sheets for roofs, walls and slabs. Pure: no DOM, no words. Millimetres, kg.
 *
 *   shape = { key, name, use: ['roof' | 'wall' | 'deck'], form: 'rib' | 'wave' | 'deck', cover, pitch, depth, top?, base?, low?, coil?, lap?, minSlope?, covers?, labels, sheets, rough, source? }
 *     cover     how much of the roof one sheet covers across, side lap taken off. null: the makers do not agree, so it is typed on the surface (`covers` says what they print)
 *     top, base the widths of a rib at its top and at its foot      low: the average width of a deck's low rib, which its printed volume of concrete proves
 *     coil      the width of the flat sheet it is rolled from: for the weight
 *     labels    gauges that can be written on it, as a NAME only. sheets: [{ label, t, kg2? }] what a paper prints of the thickness (t) and weight (kg2, kg/m2 covered) of this very shape
 *     rough     its ribs can be drawn but are no sizes: no two papers print them
 *
 *   A gauge number is never a thickness by itself: "26" is 0.43 to 0.55 mm, as the maker goes. So `thicknessOf` answers only for a shape whose own papers say it, and all else is typed.
 *   Every value below has two public papers that were read for it; their codes are beside it. What one maker alone says is left out or marked.
 *
 *   SHAPES   shapeOf(key, own) → shape | null     own: state.coverShapes, or the one shape itself      shapeWith(shape, wide) → the shape with the cover that was typed
 *   checkShape(raw) → { ok, s } | { why, vars }   a shape somebody typed; untrusted                    cleanShape(raw) → s | null
 *   thicknessOf(shape, label) → mm | null         kgPerMetre(shape, { t, label, kg }) → kg for one metre of a whole sheet, or null: not given
 *   proposed(shape) → { lap, fix }                what is written in the fields at first; nothing where no two papers agree
 *   shapeProfile(shape) → { pts: [[x, y]], rough }     the folds of one sheet, from its first rib to the one that laps over the next sheet
 */
const IN = 25.4, PSF = 4.88243, r3 = (v) => Math.round(v * 1000) / 1000 + 0, freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };
export const STEEL = 7.85;   // kg for 1 m2 of 1 mm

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
  L25: { key: 'L25', name: '25', use: ['deck'], form: 'deck', cover: 914.4, pitch: 304.8, depth: 63.5, labels: ['24', '22', '20', '18'], sheets: [], rough: true },
});

export const OWN = Object.freeze({ most: 200, name: 40, source: 200, coverMin: 50, coverMax: 3000, depthMax: 300, coilMax: 4000, tMin: 0.1, tMax: 10, kgMax: 200 });
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), no = (why, vars = {}) => ({ why, vars });
/** One line of plain text: no control characters, none that turn the direction of writing. */
export const lineText = (v, most) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most).trim() : '');

/** A shape that somebody typed from the paper of a supplier. Without the paper it comes from it is refused. */
export function checkShape(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return no('what');
  const name = lineText(x.name, OWN.name), source = lineText(x.source, OWN.source), has = (k) => x[k] !== undefined && x[k] !== null;
  if (!name) return no('name');
  if (source.length < 3) return no('source');
  if (!isNum(x.cover) || x.cover < OWN.coverMin || x.cover > OWN.coverMax) return no('cover', { min: OWN.coverMin, max: OWN.coverMax });
  if (!isNum(x.pitch) || x.pitch < 10 || x.pitch > x.cover + 0.5) return no('pitch', { min: 10, max: r3(x.cover) });
  if (!isNum(x.depth) || x.depth < 1 || x.depth > OWN.depthMax) return no('depth', { min: 1, max: OWN.depthMax });
  const s = { name, source, use: ['roof', 'wall', 'deck'].filter((u) => Array.isArray(x.use) && x.use.includes(u)), form: ['wave', 'deck'].includes(x.form) ? x.form : 'rib', cover: r3(x.cover), pitch: r3(x.pitch), depth: r3(x.depth) };
  if (!s.use.length) s.use = s.form === 'deck' ? ['deck'] : ['roof', 'wall'];
  if (has('top') || has('base')) {
    if (!isNum(x.top) || !isNum(x.base) || x.top <= 0 || x.base < x.top || x.base > x.pitch) return no('rib', { max: r3(x.pitch) });
    s.top = r3(x.top); s.base = r3(x.base);
  }
  if (has('coil')) { if (!isNum(x.coil) || x.coil < x.cover || x.coil > OWN.coilMax) return no('coil', { min: r3(x.cover), max: OWN.coilMax }); s.coil = r3(x.coil); }
  if (has('kg')) {   // the weight its paper prints, for one metre of a sheet of this thickness
    if (!isNum(x.kg) || x.kg <= 0 || x.kg > OWN.kgMax || !isNum(x.kgT) || x.kgT < OWN.tMin || x.kgT > OWN.tMax) return no('kg', { max: OWN.kgMax });
    s.kg = r3(x.kg); s.kgT = r3(x.kgT);
  }
  if (has('minSlope')) { if (!isNum(x.minSlope) || x.minSlope < 0 || x.minSlope > 100) return no('slope'); s.minSlope = r3(x.minSlope); }
  return { ok: true, s };
}
export function cleanShape(x) { const r = checkShape(x); return r.ok ? r.s : null; }

export function shapeOf(key, own = []) {
  if (typeof key !== 'string') return null; if (Object.hasOwn(SHAPES, key)) return SHAPES[key];
  const s = (own || []).find((q) => q.id === key); return s ? { labels: [], sheets: [], rough: s.form !== 'wave' && s.top === undefined, ...s, key } : null;
}
export const shapeWith = (shape, wide) => (shape && wide ? { ...shape, cover: wide } : shape);
export const thicknessOf = (shape, label) => shape?.sheets?.find((q) => q.label === String(label))?.t ?? null;

/** kg of one metre of a whole sheet. In this order: what was typed on the surface; what a paper prints for this very shape and thickness; the coil it is rolled from. Else null, which is "not given" and never zero. */
export function kgPerMetre(shape, { t, label, kg } = {}) {
  if (isNum(kg) && kg > 0) return kg;
  if (!shape || !isNum(t) || !(t > 0)) return null;
  const q = shape.sheets?.find((x) => x.kg2 && x.label === String(label) && Math.abs(x.t - t) < 0.002); if (q && shape.cover) return q.kg2 * shape.cover / 1000;
  if (shape.kg && Math.abs(shape.kgT - t) < 0.002) return shape.kg;
  return shape.coil ? shape.coil / 1000 * t * STEEL : null;
}

/** PBR: 6 at the ends and laps (7, 5, 7, 5, 7 in between them) and 3 at the purlins between (12 in): BEH, MS-I. #12-14 x 1 1/4: BEH, MS-I; 1/4-14 x 7/8 at the side laps: ACI, MS. For R-101 and R-72 one maker says a number: not given. */
export function proposed(shape) {
  return { lap: shape?.lap ?? null, fix: shape?.key === 'PBR' ? { ends: 6, field: 3, screw: '#12-14 x 1-1/4 in', stitchScrew: '1/4-14 x 7/8 in' } : {} };
}

export function shapeProfile(shape) {
  const { form, pitch: P, depth: D } = shape, W = shape.cover || shape.covers?.[0] || P, n = Math.max(1, Math.round(W / P)), pts = [], put = (x, y) => { const q = pts.at(-1); if (!q || Math.abs(q[0] - x) > 1e-6 || Math.abs(q[1] - y) > 1e-6) pts.push([r3(x), r3(y)]); };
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
