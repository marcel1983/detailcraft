/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-roof.js — the cone roof somebody asks for on a tank: what is kept of it in its record (tank-rec.js, file version 50), what it is by default, and its boxes in the form. No DOM. Its figures: tank/roof.js; its steel:
 * gen-tank-roof.js (plates), gen-tank-roof-frame.js (rafters and column).
 *
 *   rec.roof { run, t, mat, ca, over, cap, n, frame?, loads? }      only when a tank has one, and then its cover is 'supported'
 *       run     how far it goes in for 1 of rise: 16 is a slope of 1:16      t: its plates (null: the least of the standard and its corrosion, the next plate one can buy)      ca: corrosion of the roof (null: that of the liquid)
 *       over    how wide the laps are      cap: diameter of the plate at the center (null: 600 mm, larger when the petals would end too narrow)      n: petals, an even number; 0: as few as the plate allows
 *       frame { n, at, sec, mat, d, clip, col, colMat, crown, load, wear }: rafters and column, only when they are made. n 0: as many as their spacing asks; at: angle of the first (null: clear of the seams); null in the others: a usual size
 *       loads { dead, live, snow, ext } kPa, only when somebody gave one of them: kept for the calculation, and the spacing of the rafters asks for them
 *   cleanRoof(raw, { num, word, text, steel, no }) → the same, strictly      usesTankRoof(state) → has a tank one, or a plate a lap of constant width (file version 50)
 *   openRoof(rec) · closeRoof(draft, num)      offerRoof(draft) → the values that the button puts in, or null when it has one
 */
export const ROOF_DEFAULTS = Object.freeze({ run: 16, t: null, mat: 'A36', ca: null, over: 40, cap: null, n: 0 });
export const ROOF_RANGE = Object.freeze({ run: [1.33, 57], t: [3, 40], ca: [0, 12], over: [15, 150], cap: [200, 6000], n: [0, 120] });
export const FRAME_DEFAULTS = Object.freeze({ n: 0, at: null, sec: null, mat: 'A36', d: null, clip: null, col: null, colMat: 'A53 Gr B', crown: null, load: null, wear: null }), LOAD_KEYS = ['dead', 'live', 'snow', 'ext'];
export const FRAME_RANGE = Object.freeze({ n: [0, 120], at: [-360, 360], d: [12, 30], clip: [4, 25], crown: [6, 50], load: [6, 50], wear: [4, 40], kPa: [0, 20] });
export const usesTankRoof = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.roof !== undefined) || (state.members || []).some((m) => m.shell?.over !== undefined);

export function cleanRoof(q, { num, text, steel, no }) {
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : no(null) || {}), has = (v) => v !== null && v !== undefined, R = FRAME_RANGE, name = (v) => (has(v) && v !== '' ? text(v, 40) || no(null) : null), n = num(q.n, ROOF_RANGE.n, 0); if (!Number.isInteger(n)) no(null);
  return { run: num(q.run, ROOF_RANGE.run, ROOF_DEFAULTS.run), t: num(q.t, ROOF_RANGE.t, null), mat: steel(q.mat, ROOF_DEFAULTS.mat), ca: num(q.ca, ROOF_RANGE.ca, null), over: num(q.over, ROOF_RANGE.over, ROOF_DEFAULTS.over), cap: num(q.cap, ROOF_RANGE.cap, null), n, ...(has(q.frame) ? { frame: frame(obj(q.frame)) } : {}), ...loads(has(q.loads) ? obj(q.loads) : {}) };
  function frame(f) { const D = FRAME_DEFAULTS, k = num(f.n, R.n, 0); if (!Number.isInteger(k) || (k > 0 && k < 3)) no(null); return { n: k, at: num(f.at, R.at, null), sec: name(f.sec), mat: steel(f.mat, D.mat), d: num(f.d, R.d, null), clip: num(f.clip, R.clip, null), col: name(f.col), colMat: steel(f.colMat, D.colMat), crown: num(f.crown, R.crown, null), load: num(f.load, R.load, null), wear: num(f.wear, R.wear, null) }; }
  function loads(l) { const out = Object.fromEntries(LOAD_KEYS.map((k) => [k, num(l[k], R.kPa, null)])); return LOAD_KEYS.some((k) => out[k] !== null) ? { loads: out } : {}; }
}

// ---- the form: its boxes are 'roof.', 'raf.' (what carries it) and 'rload.' (its loads) ----
const NAMED = new Set(['sec', 'col']);
export const openRoof = (rec) => { const q = rec.roof || ROOF_DEFAULTS; return { 'roof.on': rec.roof ? 'yes' : 'no', ...Object.fromEntries(Object.keys(ROOF_DEFAULTS).map((k) => ['roof.' + k, q[k]])), 'raf.on': rec.roof?.frame ? 'yes' : 'no', ...Object.fromEntries(Object.keys(FRAME_DEFAULTS).map((k) => ['raf.' + k, (q.frame || FRAME_DEFAULTS)[k] ?? (NAMED.has(k) ? '' : null)])), ...Object.fromEntries(LOAD_KEYS.map((k) => ['rload.' + k, q.loads?.[k] ?? null])) }; };
export const closeRoof = (d, num) => (d['roof.on'] !== 'yes' || d.cover !== 'supported' ? null : ({ ...Object.fromEntries(Object.keys(ROOF_DEFAULTS).map((k) => [k, num(d['roof.' + k])])), ...(d['raf.on'] === 'yes' ? { frame: Object.fromEntries(Object.keys(FRAME_DEFAULTS).map((k) => [k, NAMED.has(k) && !d['raf.' + k] ? null : num(d['raf.' + k])])) } : {}), ...(LOAD_KEYS.some((k) => typeof d['rload.' + k] === 'number' && Number.isFinite(d['rload.' + k])) ? { loads: Object.fromEntries(LOAD_KEYS.map((k) => [k, num(d['rload.' + k])])) } : {}) }));
/** What the button puts in: a supported roof, the angle it rests on when there is none, and the thickness where no standard that was read gives one. */
export const offerRoof = (d) => (d['roof.on'] === 'yes' && d.cover === 'supported' ? null : { cover: 'supported', 'roof.on': 'yes', ...(d['bottom.kind'] !== 'none' ? { 'raf.on': 'yes' } : {}), ...(d['top.turn'] === 'none' ? { 'top.turn': 'out' } : {}), ...(d.code !== 'api650-13' && typeof d['roof.t'] !== 'number' ? { 'roof.t': d.units === 'us' && d.code !== 'none' ? 4.7625 : 5 } : {}) });
