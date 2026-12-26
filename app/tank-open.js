/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-open.js — the openings somebody asks for in the shell of a tank, manholes, nozzles and couplings: what is kept of them in its record (tank-rec.js, file version 48), where each stands among the seams, the chairs, the
 * rings and the others, and their list in the form (tank-open-ui.js). No DOM. The sizes: tank/openings.js; the steel: gen-tank-open.js.
 *
 *   rec.open { mat (pads: the steel of their course; flanges and covers: this), pipe (necks), list [{ tag, kind, size, z, at, proj, pad, own? }] }      only when a tank has one
 *       tag     'M1', 'N2': its name on the sheets and the key of its pieces, once in a tank      kind 'man' | 'noz' | 'cpl'      size: one of SIZES[kind]
 *       z       height of its center over the underside of the shell      at: its angle, counterclockwise from 0° of the tank      proj: from the outside of the shell to the face of the flange (a coupling: to its end); null: the usual
 *       pad     'auto' | 'no'      own { key of OWN: figure }: what was typed in the place of a table
 *   cleanOpen(raw, { num, text, no, steel }) → the same, strictly          usesTankOpen(state) → has a tank one (file version 48)
 *   nextTag(list, kind) → 'M1' …          newOpening(kind, size, list, place) → one ready to add
 *   pipeName(od, t) → the name of the section of a neck, PIPE_NAME: is it one
 *   standing({ z, at }, me, all) → { gaps [{ id 'v' | 'h' | 'low' | 'top' | 'open' | 'chair' | 'ring', v, least (null: not asked, or not read), with }], hits [the same, that cannot be made] }      see there
 *   freeAngle(o, me, all) → the nearest angle where nothing is wrong, or null          freeHeight(...) → the nearest height, or null
 */
import { SIZES, OWN, padsApart } from './tank/openings.js';

export const MOST_OPEN = 40, OPEN_KINDS = ['man', 'noz', 'cpl'], OPEN_PADS = ['auto', 'no'], OPEN_LETTER = { man: 'M', noz: 'N', cpl: 'C' };
export const OPEN_RANGE = Object.freeze({ z: [50, 60000], at: [-360, 360], proj: [20, 2000], od: [15, 1500], tn: [2, 60], pd: [40, 4000], pt: [3, 60], fd: [60, 2000], ft: [4, 120], bc: [40, 1900], n: [4, 80], hole: [10, 60], ct: [4, 100], w: [3, 25] });
export const OPEN_DEFAULTS = Object.freeze({ mat: 'A36', pipe: 'A53 Gr B' }), PIPE_STEELS = ['A53 Gr B', 'A106 Gr B', 'API 5L Gr B', 'A36'];
/** The necks are pipes of their own sizes, in no list of sections. */
export const pipeName = (od, t) => `PIPE ${Math.round(od * 100) / 100}x${Math.round(t * 100) / 100}`, PIPE_NAME = /^PIPE \d{1,4}(\.\d{1,2})?x\d{1,2}(\.\d{1,2})?$/;
export const TAG = /^[A-Z][A-Z0-9]{0,5}$/;
export const usesTankOpen = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.open !== undefined);

export function cleanOpen(q, { num, no, steel }) {
  const list = Array.isArray(q.list) && q.list.length && q.list.length <= MOST_OPEN ? q.list : no([]), tags = new Set(); const one = (o) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return no({}); const tag = String(o.tag ?? ''), kind = OPEN_KINDS.includes(o.kind) ? o.kind : no('noz'), size = String(o.size ?? ''); if (!TAG.test(tag) || tags.has(tag) || !SIZES[kind].includes(size)) no(null); tags.add(tag);
    const out = { tag, kind, size, z: num(o.z, OPEN_RANGE.z, null, true), at: num(o.at, OPEN_RANGE.at, 0), proj: num(o.proj, OPEN_RANGE.proj, null), pad: o.pad === undefined || o.pad === null ? 'auto' : OPEN_PADS.includes(o.pad) ? o.pad : no('auto') }, own = {};
    if (o.own !== undefined && o.own !== null) { if (typeof o.own !== 'object' || Array.isArray(o.own) || Object.keys(o.own).some((k) => !OWN[kind].includes(k))) no(null); else for (const k of OWN[kind]) { const v = num(o.own[k], OPEN_RANGE[k], null); if (v !== null) own[k] = k === 'n' && !Number.isInteger(v) ? no(null) : v; } }
    return Object.keys(own).length ? { ...out, own } : out;
  };
  return { mat: steel(q.mat, OPEN_DEFAULTS.mat), pipe: steel(q.pipe, OPEN_DEFAULTS.pipe), list: list.map(one) };
}
export function nextTag(list, kind) { const L = OPEN_LETTER[kind]; for (let i = 1; ; i++) if (!list.some((o) => o.tag === L + i)) return L + i; }
export const newOpening = (kind, size, list, { z, at }) => ({ tag: nextTag(list, kind), kind, size, z, at, proj: null, pad: 'auto' });

const D2R = Math.PI / 180, turn = (a) => { const v = ((a % 360) + 540) % 360 - 180; return v === -180 ? 180 : v; }, ROOM = 10, EDGE = 25;
/**
 * Where an opening stands, along the outside of the shell: z its record's height and angle. me { R (its weld's toe, from its center), F (the largest thing that stands out from the shell at it: flange or cover; its radius), J (the
 * inner face of that, from the shell), W, padded, gaps (gapsFor) }.  all { Ro, rows [{ z0, z1, seams [angle] }] (courses), high, foot (leg of the outer weld at the bottom), others [{ tag, z, at, R, F, W, padded, gaps }],
 *   chairs { n, at, half (width, mm), h, rod (to the top of the rods), b (standing out) } | null, bands [{ lo, hi, b, name }] (rings and the top angle) }
 * A hit is what cannot be made: across a seam, off the shell, one over another, in a chair or a ring.
 */
export function standing({ z, at }, me, all) {
  const gaps = [], hits = [], put = (id, v, least, { stop, ...q }) => { (v < stop ? hits : gaps).push({ id, v: Math.round(v * 10) / 10, least, ...q }); }, arc = (a) => Math.abs(turn(a - at)) * D2R * all.Ro, c = all.rows.findIndex((r) => z >= r.z0 - 1e-6 && z <= r.z1 + 1e-6);
  if (c < 0) { hits.push({ id: 'off', v: z, least: null, most: all.high }); return { gaps, hits }; }
  const near = (row) => Math.min(...row.seams.map(arc)); let v = near(all.rows[c]) - me.R; put('v', v, me.gaps.v, { stop: 2 });
  if (c) put('h', z - all.rows[c].z0 - me.R, me.gaps.h, { with: c, stop: 2 }); if (c < all.rows.length - 1) put('h', all.rows[c].z1 - z - me.R, me.gaps.h, { with: c + 1, stop: 2 }); else put('top', all.high - z - me.R, null, { stop: EDGE });
  if (!c) put('low', z - me.R - all.foot, me.gaps.low, { stop: 2 });
  if (z < me.F) hits.push({ id: 'floor', v: Math.round((z - me.F) * 10) / 10, least: 0 });
  for (const q of all.others) {
    const d = Math.hypot(arc(q.at), q.z - z), gap = d - me.R - q.R, wide = d - me.F - q.F; if (gap > 1500) continue; const both = me.padded && q.padded, asked = [me.gaps.open, q.gaps.open].some((x) => x === null) ? null : Math.max(me.gaps.open, q.gaps.open, both && me.gaps.v !== null ? padsApart(Math.max(me.W, q.W)) : 0);
    put('open', gap, asked, { with: q.tag, stop: 2, ...(both && me.gaps.v !== null && gap < padsApart(Math.max(me.W, q.W)) ? { common: true } : {}) }); if (wide < ROOM && gap >= 2) hits.push({ id: 'flange', v: Math.round(wide * 10) / 10, least: ROOM, with: q.tag });
  }
  const C = all.chairs; if (C) {
    const step = 360 / C.n, k = turn(at - C.at), side = Math.max(0, Math.abs(k - Math.round(k / step) * step) * D2R * all.Ro - C.half), to = (R, h) => Math.hypot(side, Math.max(0, z - h)) - R;
    const g = Math.min(to(me.R, C.h), me.J < C.b + ROOM ? to(me.F, C.rod) : Infinity); if (g < 1500) put('chair', g, null, { stop: ROOM });
  }
  for (const b of all.bands) { const to = (R) => (z > b.hi ? z - b.hi : z < b.lo ? b.lo - z : 0) - R, g = Math.min(to(me.R), me.J < b.b + ROOM ? to(me.F) : Infinity); if (g < 1500) put('ring', g, null, { with: b.name, stop: ROOM }); }
  return { gaps, hits };
}
export const wrongIn = (s) => s.hits.length > 0 || s.gaps.some((g) => g.least !== null && g.v < g.least - 0.05);
/** The nearest angle, by whole steps of 1 degree, or of a quarter in a crowded shell; and the nearest height, by 5 mm; there(z) → { me, all } at another height, null where it cannot be: another course has another plate. */
export function freeAngle(o, me, all) { for (const by of [5, 1, 0.25]) for (let d = by; d <= 180; d += by) for (const s of [1, -1]) { const at = by === 5 ? Math.round(o.at / 5) * 5 + s * d : o.at + s * d, a = ((at % 360) + 360) % 360; if (!wrongIn(standing({ z: o.z, at: a }, me, all))) return Math.round(a * 100) / 100; } return null; }
export function freeHeight(o, me, all, least = 0, there = null) {
  const from = Math.round(o.z / 5) * 5, course = (z) => all.rows.findIndex((r) => z < r.z1), by = new Map([[course(o.z), { me, all }]]);
  for (let d = 0; d <= all.high; d += 5) for (const s of [1, -1]) {
    const z = from + s * d; if (z < Math.max(50, least) || z >= all.high) continue; const c = course(z); if (!by.has(c)) by.set(c, there ? there(z) : { me, all }); const q = by.get(c);   // its pad, welds and distances are those of the plate it would be in
    if (q && !wrongIn(standing({ z, at: o.at }, q.me, q.all))) return z;
  } return null;
}
