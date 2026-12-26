/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-roof.js — the cone roof somebody asks for on a tank: what is kept of it in its record (tank-rec.js, file version 50), what it is by default, and its boxes in the form. No DOM. Its figures: tank/roof.js; its steel:
 * gen-tank-roof.js (plates).
 *
 *   rec.roof { run, t, mat, ca, over, cap, n }      only when a tank has one, and then its cover is 'supported'
 *       run     how far it goes in for 1 of rise: 16 is a slope of 1:16      t: its plates (null: the least of the standard and its corrosion, the next plate one can buy)      ca: corrosion of the roof (null: that of the liquid)
 *       over    how wide the laps are      cap: diameter of the plate at the center (null: 600 mm, larger when the petals would end too narrow)      n: petals, an even number; 0: as few as the plate allows
 *   cleanRoof(raw, { num, word, text, steel, no }) → the same, strictly      usesTankRoof(state) → has a tank one, or a plate a lap of constant width (file version 50)
 *   openRoof(rec) · closeRoof(draft, num)      offerRoof(draft) → the values that the button puts in, or null when it has one
 */
export const ROOF_DEFAULTS = Object.freeze({ run: 16, t: null, mat: 'A36', ca: null, over: 40, cap: null, n: 0 });
export const ROOF_RANGE = Object.freeze({ run: [1.33, 57], t: [3, 40], ca: [0, 12], over: [15, 150], cap: [200, 6000], n: [0, 120] });
export const usesTankRoof = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.roof !== undefined) || (state.members || []).some((m) => m.shell?.over !== undefined);

export function cleanRoof(q, { num, steel, no }) {
  const n = num(q.n, ROOF_RANGE.n, 0); if (!Number.isInteger(n)) no(null);
  return { run: num(q.run, ROOF_RANGE.run, ROOF_DEFAULTS.run), t: num(q.t, ROOF_RANGE.t, null), mat: steel(q.mat, ROOF_DEFAULTS.mat), ca: num(q.ca, ROOF_RANGE.ca, null), over: num(q.over, ROOF_RANGE.over, ROOF_DEFAULTS.over), cap: num(q.cap, ROOF_RANGE.cap, null), n };
}

// ---- the form ----
export const openRoof = (rec) => { const q = rec.roof || ROOF_DEFAULTS; return { 'roof.on': rec.roof ? 'yes' : 'no', ...Object.fromEntries(Object.keys(ROOF_DEFAULTS).map((k) => ['roof.' + k, q[k]])) }; };
export const closeRoof = (d, num) => (d['roof.on'] !== 'yes' || d.cover !== 'supported' ? null : Object.fromEntries(Object.keys(ROOF_DEFAULTS).map((k) => [k, num(d['roof.' + k])])));
/** What the button puts in: a supported roof, the angle it rests on when there is none, and the thickness where no standard that was read gives one. */
export const offerRoof = (d) => (d['roof.on'] === 'yes' && d.cover === 'supported' ? null : { cover: 'supported', 'roof.on': 'yes', ...(d['top.turn'] === 'none' ? { 'top.turn': 'out' } : {}), ...(d.code !== 'api650-13' && typeof d['roof.t'] !== 'number' ? { 'roof.t': d.units === 'us' && d.code !== 'none' ? 4.7625 : 5 } : {}) });
