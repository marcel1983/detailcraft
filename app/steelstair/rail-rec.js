// SPDX-License-Identifier: Apache-2.0
/**
 * rail-rec.js: the stored choices of a railing: `rail` of a stair with turns, landings and storeys, and of a railing by itself (rail-own.js). Host-free. Millimetres.
 *
 *   railDefaults(ruleId, own)   the usual choices        cleanRail(v, rec) → the checked value, or undefined (untrusted)        mirrorRail(v) → the other hand's
 *   railAt(rail, key, side) → the choices of one stretch: rail with rail.at[key] over it, and `kind` ('guard' | 'wall' | 'none')
 *   railSections(rail) → the names of the sections it uses        EDGE = the name of a stretch
 *
 *   rail = { L, R: guard | wall | none (the side going up), hole: none | guard (round the opening at the floors), h (0: the rule's height; to the top of the rail),
 *     infill, top, mid, midN (0: as many as the rule asks), foot (clear under the lowest rail, bars or panel, over a level surface), bar, gap (clear between bars, at most; 0: the rule's),
 *     post, every (posts at most this far apart), inset (-1: over the middle of what it stands on), turn (at a corner), kink (from slope to level), r (center line of a bend), hand, handSec, handH, handGap (clear to the guard or the wall),
 *     wall (from the outer face of the stair to the wall), ends, fix (on steel), lap (a post on the face: how far it goes down), weld (the fillet at a post's foot; 0: by the thickness of what it joins), stiff, stiffT (a plate under a post on a channel with a thin web: rail-stiff.js), plate { t, w, h, d }, slab (on concrete), base { t, b, d }, embed, sleeve,
 *     panel { t, gap, wire, pitch }, cable { d, pitch, kn }, toe (0: none), toeT, piece (longest shop piece), wide (widest one, so that it lies on a truck; 0: no limit), vent, ventD, at: { <stretch>: { kind and any of AT } } }
 */
export const KINDS = Object.freeze(['guard', 'wall', 'none']);
export const INFILLS = Object.freeze(['bars', 'rails', 'plate', 'mesh', 'glass', 'cable', 'none']);
export const TURNS = Object.freeze(['post', 'bent', 'miter', 'elbow']);
export const PANELS = Object.freeze(['plate', 'mesh', 'glass']);
export const EDGE = /^((S\d{1,2})?[fl]\d{1,2}|T\d{1,2})(L|R|left|right|inner|outer|near|far|side)$|^o\d{1,2}[NFLR]$|^e\d{1,3}$/;
const LISTS = { L: KINDS, R: KINDS, hole: ['none', 'guard'], infill: INFILLS, turn: TURNS, kink: ['miter', 'bent', 'elbow'], hand: ['none', 'front'], ends: ['return', 'cap'], fix: ['top', 'face', 'plate'], stiff: ['auto', 'none'], slab: ['base', 'sleeve'], vent: ['none', 'tell', 'draw'] };
const NUMS = { h: [0, 1600], midN: [0, 12], foot: [0, 300], gap: [0, 600], every: [300, 3000], inset: [-1, 400], r: [20, 500], handH: [0, 1200], handGap: [0, 200], wall: [0, 500], lap: [40, 600], weld: [0, 16], stiffT: [5, 25], embed: [50, 600], toe: [0, 400], toeT: [3, 20], piece: [1200, 12000], wide: [0, 12000], ventD: [6, 25] };
const NAMES = ['top', 'mid', 'bar', 'post', 'handSec', 'sleeve', 'mat'];
const GROUPS = { plate: { t: [5, 30], w: [40, 300], h: [80, 500], d: [8, 30] }, base: { t: [5, 40], b: [60, 400], d: [6, 30] }, panel: { t: [1, 30], gap: [5, 80], wire: [2, 10], pitch: [10, 150] }, cable: { d: [2, 12], pitch: [30, 300], kn: [0, 20] } };
/** What one stretch may have otherwise. */
export const AT = Object.freeze(['infill', 'midN', 'bar', 'gap', 'every', 'fix', 'slab', 'toe']);

export function railDefaults(rule = 'us-ibc-2021') {
  const osha = rule === 'us-osha-1910';
  return {
    L: 'guard', R: 'guard', hole: 'none', h: 0, infill: osha ? 'rails' : 'bars', top: 'Pipe1-1/2STD', mid: 'Pipe1-1/4STD', midN: 0, foot: 90, bar: 'PL16x16', gap: 0, post: 'Pipe1-1/2XS', mat: 'A53 Gr B', every: 1200, inset: -1,
    turn: 'post', kink: 'miter', r: 100, hand: 'front', handSec: 'Pipe1-1/4STD', handH: 0, handGap: osha ? 60 : 50, wall: 13, ends: 'return', fix: 'top', lap: 150, weld: 6, stiff: 'auto', stiffT: 10, plate: { t: 10, w: 140, h: 120, d: 12 }, slab: 'base', base: { t: 10, b: 120, d: 12 }, embed: 150, sleeve: '',
    panel: { t: 3, gap: 20, wire: 5, pitch: 50 }, cable: { d: 5, pitch: 75, kn: 1 }, toe: 0, toeT: 6, piece: 6000, wide: 2400, vent: 'none', ventD: 12,
  };
}
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const word = (v) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '');
const number = (v, [lo, hi]) => { if (typeof v !== 'number' && typeof v !== 'string') return null; if (v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n + 0 : null; };

export function cleanRail(v, rec = {}) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const d = railDefaults(rec.rule), out = {};
  for (const [k, list] of Object.entries(LISTS)) out[k] = list.includes(v[k]) ? v[k] : d[k];
  for (const [k, lim] of Object.entries(NUMS)) out[k] = number(v[k], lim) ?? d[k];
  if (!Number.isInteger(out.midN)) out.midN = Math.round(out.midN);
  if (out.inset < 0) out.inset = -1;
  for (const k of NAMES) out[k] = word(v[k]) || d[k];
  for (const [g, f] of Object.entries(GROUPS)) { const q = obj(v[g]); out[g] = {}; for (const [k, lim] of Object.entries(f)) out[g][k] = number(q[k], lim) ?? d[g][k]; }
  const at = {};
  for (const [key, q] of Object.entries(obj(v.at)).slice(0, 600)) {
    if (!EDGE.test(key)) continue; const o = obj(q), r = {};
    if (KINDS.includes(o.kind)) r.kind = o.kind;
    for (const k of AT) { if (o[k] === undefined) continue; if (LISTS[k]) { if (LISTS[k].includes(o[k])) r[k] = o[k]; } else if (NUMS[k]) { const n = number(o[k], NUMS[k]); if (n !== null && (k !== 'midN' || Number.isInteger(n))) r[k] = n; } else { const w = word(o[k]); if (w) r[k] = w; } }
    if (Object.keys(r).length) at[key] = r;
  }
  if (Object.keys(at).length) out.at = at;
  return out;
}

const OTHER = { L: 'R', R: 'L', left: 'right', right: 'left' };
/** In the other hand the left side is the right one; an inner side stays an inner side. */
export function mirrorRail(v) {
  const out = { ...v, L: v.R, R: v.L };
  if (v.at) out.at = Object.fromEntries(Object.entries(v.at).map(([k, q]) => [k.replace(/(left|right|[LR])$/, (s) => OTHER[s]), q]));
  return out;
}
export function railAt(rail, key, side, open = true) {
  const own = rail.at?.[key] || {}, kind = own.kind || (key[0] === 'o' ? rail.hole : !open ? 'none' : side === 'R' ? rail.R : rail.L);
  return { ...rail, ...own, kind };
}
export function railSections(rail) {
  if (!rail) return [];
  return [rail.top, rail.mid, rail.bar, rail.post, rail.handSec, rail.sleeve, ...Object.values(rail.at || {}).map((q) => q.bar)].filter(Boolean);
}
