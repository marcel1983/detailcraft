// SPDX-License-Identifier: Apache-2.0
/**
 * anchor-rec.js — what a person says of the concrete round a group of anchors (`design.anc` of a connection, `check.anc` of a stair), read as strictly as a file.
 * No DOM, no import: conn-design.js (by anchor/rec.js) and stair-check-rec.js use it, and an unknown field is dropped.
 *
 *   { ed '19'|'25', from 'foot'|'typed', fc, edges { xp, xm, yp, ym }, ha, cover, un: true (uncracked), lam 0.85|0.75, supN, supV, bar 0|1|2, red, torq,
 *     end 'hook'|'post' (none: nut or head), eh, tip (from the rod's end up to where the nut or head bears), wash { side, t }, shear 'friction'|'lug'|'rods'|'embed', tight,
 *     seis { N 'a'|'b'|'c'|'d', V 'a'|'b'|'c', stretch }, barN { bar, legs, at, top, deep, fy }, barV { bar, legs, long, fy },
 *     post { cat, kc, cac, np, nsa, vsa, smin, camin, hmin, name } }
 *
 * An empty object means: started, with everything as it starts (318-19, cracked, nothing helps, edges from the footing). Lengths mm, fc and fy MPa, np, nsa and vsa kN (one anchor, nominal).
 */
const num = (v, lo, hi) => { const n = v === null || v === '' || typeof v === 'object' || typeof v === 'boolean' ? NaN : Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n + 0 : null; };
const pick = (raw, spec) => { const out = {}; if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out; for (const [k, r] of Object.entries(spec)) { const v = Array.isArray(r[0]) ? (r[0].includes(raw[k]) ? raw[k] : null) : num(raw[k], r[0], r[1]); if (v !== null && (!r[2] || Number.isInteger(v))) out[k] = v; } return out; };
const some = (o) => (Object.keys(o).length ? o : null), LEN = [0.1, 1e5];
export const SIDES = ['xp', 'xm', 'yp', 'ym'];
const BAR = /^(#\d{1,2}|H\d{1,2})$/, barName = (v) => (typeof v === 'string' && BAR.test(v) ? { bar: v } : {});

export function cleanAnc(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = pick(raw, { ed: [['19', '25']], from: [['foot', 'typed']], fc: [1, 200], ha: LEN, cover: [1, 1000], lam: [[0.75, 0.85]], bar: [[1, 2]], end: [['hook', 'post']], eh: LEN, tip: LEN, shear: [['friction', 'lug', 'rods', 'embed']] });
  for (const k of ['un', 'supN', 'supV', 'red', 'torq', 'tight']) if (raw[k] === true) out[k] = true;
  const e = some(pick(raw.edges, Object.fromEntries(SIDES.map((s) => [s, LEN])))); if (e) out.edges = e;
  const w = pick(raw.wash, { side: LEN, t: [0.1, 200] }); if (w.side && w.t) out.wash = w;
  if (raw.seis && typeof raw.seis === 'object' && !Array.isArray(raw.seis)) out.seis = pick(raw.seis, { N: [['a', 'b', 'c', 'd']], V: [['a', 'b', 'c']], stretch: LEN });
  for (const [k, spec] of [['barN', { legs: [1, 200, true], at: [0, 5000], top: [1, 5000], deep: LEN, fy: [100, 800] }], ['barV', { legs: [1, 200, true], long: LEN, fy: [100, 800] }]]) if (raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k])) { const o = { ...barName(raw[k].bar), ...pick(raw[k], spec) }; if (Object.keys(o).length) out[k] = o; }
  if (raw.post && typeof raw.post === 'object' && !Array.isArray(raw.post)) { const o = pick(raw.post, { cat: [[1, 2, 3]], kc: [1, 20], cac: LEN, np: [0.01, 1e5], nsa: [0.01, 1e5], vsa: [0.01, 1e5], smin: LEN, camin: LEN, hmin: LEN }), name = String(raw.post.name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60); if (name) o.name = name; if (Object.keys(o).length) out.post = o; }
  return out;
}
/** What a template keeps: how it is anchored and to which code, not the edges of one place. */
export function ancTemplate(a) { const { edges: _e, ha: _h, from: _f, ...rest } = a; return rest; }

/** The places of a stair with anchors, each with its own concrete: feet and posts on a floor, plates on a wall or a slab's edge, hangers under a slab, a railing's base plates. */
export const SITES = Object.freeze(['floor', 'wall', 'over', 'rail']);
/** `check.anc` of a stair: { floor, wall, over, rail }, each what cleanAnc keeps of one place without edges, shear and bars, and ex, ey: the least distance from an anchor to an edge, both sides. */
export function cleanSites(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null; const out = {};
  for (const k of SITES) { const r = Object.hasOwn(raw, k) ? raw[k] : null, c = cleanAnc(r); if (!c) continue; for (const x of ['from', 'edges', 'shear', 'tight', 'tip', 'torq', 'barN', 'barV']) delete c[x]; out[k] = { ...c, ...pick(r, { ex: LEN, ey: LEN }) }; }
  return some(out);
}
