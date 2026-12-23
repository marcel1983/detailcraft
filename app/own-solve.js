/* SPDX-License-Identifier: Apache-2.0 */
/**
 * own-solve.js — a connection of the user's (own-def.js) at one joint: the numbers worked out, then every side of every piece on the plane it
 * follows, one axis at a time, then the rows of bolts. All in the joint's axes (own-frame.js). No DOM. Millimeters.
 *
 *   solveOwn(own, J, set) → { get, plane(tie), ends: { role: x }, pieces: [{ d, box: { x: [lo, hi], y, z }, pts?, inner? }],
 *                             groups: [{ g, d, hole, spots: [[along a, along b]], … }], welds: Set of the places in own.welds that are made }     or { error: { code, at, … } }
 * A side whose planes go round in a circle, a piece with nothing between its sides, or a plane a member there does not have stops all of it:
 * the joint is not built and errorText says why. Nothing is put somewhere else instead.
 *   errorText(own, error)    the sentence for it, in the reading language
 *   planeText(own, plane)    what a plane is called on screen
 */
import { numbers, sizesOf } from './own-num.js';
import { memberPlanes, num } from './own-frame.js';
import { OWN_MOST } from './own-def.js';
import { getProfile } from './profiles.js';
import { t, has } from './i18n.js';

const AX = ['x', 'y', 'z'], FAR = 20000, IS = { '>': (a, b) => a > b, '>=': (a, b) => a >= b, '<': (a, b) => a < b, '<=': (a, b) => a <= b, '=': (a, b) => a === b, '!=': (a, b) => a !== b };
class Stop extends Error { constructor(own) { super(own.code); this.own = own; } }
const stop = (code, at, more = {}) => { throw new Stop({ code, at, ...more }); };

export function solveOwn(own, J, set = {}, profiles = []) {
  const sizes = Object.entries(J.roles).flatMap(([r, p]) => sizesOf(r, p)), N = numbers(own.nums, set, sizes);
  if (N.error) return { error: { at: 'nums.' + N.error.key, num: true, ...N.error } };
  const get = (v, at) => { try { const n = N.get(v); if (!Number.isFinite(n) || Math.abs(n) > FAR) stop('number', at); return n; } catch (e) { if (e instanceof Stop || !e.own) throw e; return stop(e.own.code, at, { num: true, ...e.own }); } };
  const count = (v, at) => { const n = get(v, at); if (Math.abs(n - Math.round(n)) > 1e-6 || n < 1 || n > 100) stop('count', at, { value: n }); return Math.round(n); };
  const pieces = new Map(own.pieces.map((p) => [p.key, p])), groups = new Map(own.bolts.map((g) => [g.key, g])), made = new Map(), rows = new Map(), busy = new Set(), planes = new Map();
  // what is made here: the conditions first, since a piece that is not made may have no room either
  const yes = (w, at) => { if (!w) return true; const [a, b] = [w[0], w[2]].map((v) => Math.round(get(v, at) * 1e3)); return IS[w[1]](a, b); };
  const here = new Set(Object.keys(J.roles)), off = new Set(), holds = new Map();
  function sort() {
    for (const p of own.pieces) if (yes(p.when, 'pieces.' + p.key) && (p.on === undefined || here.has(p.on))) here.add(p.key);
    for (const g of own.bolts) { const l = g.through.filter((q) => here.has(q.on)); const two = (a) => new Set(a.map((q) => q.on)).size > 1; holds.set(g.key, l); if (!yes(g.when, 'bolts.' + g.key) || !l.length || (!two(l) && two(g.through) && !g.open && !g.rod)) off.add(g.key); else if (!g.open && !g.rod && !two(l)) stop('bolt-one', 'bolts.' + g.key); }
    return new Set(own.welds.map((w, i) => (yes(w.when, 'welds.' + (i + 1)) && w.on.every((k) => here.has(k)) ? i : -1)).filter((i) => i >= 0));
  }
  /** One at a time: what asks for itself on the way is a circle. */
  const once = (id, at, fn) => { if (busy.has(id)) stop('circle', at); busy.add(id); const r = fn(); busy.delete(id); return r; };
  const tie = (T, at) => plane(T[0], at) + get(T[1], at);
  function plane(name, at) {
    const [who, rest] = name.split('.'), a = rest[0], code = rest.slice(1);
    if (who === 'joint') return 0;
    if (pieces.has(who)) { const [lo, hi] = side(pieces.get(who), a); return code === '0' ? lo : code === '1' ? hi : (lo + hi) / 2; }
    if (groups.has(who)) { const l = along(groups.get(who), a, at), lo = Math.min(...l), hi = Math.max(...l); return code === '0' ? lo : code === '1' ? hi : (lo + hi) / 2; }
    const part = J.roles[who], end = own.ends?.[who];
    if (a === 'x' && J.mains[who] && code === (who === 'b' ? '1' : '0')) return end ? once(who, at, () => tie(end, 'ends.' + who)) : lineEnd(who);
    // up from a beam that climbs only its center line has one place, where its bolts are (or where it stops)
    if (J.tan && who === 'beam' && a === 'z') { if (code !== 'm') stop('slope-plane', at, { plane: name }); return J.tan * once('slope', at, () => where(at)); }
    if (!planes.has(who)) planes.set(who, memberPlanes(part, J));
    const v = planes.get(who)[a][code]; if (v === undefined) stop('no-plane', at, { plane: name, profile: part.profile.name });
    return v;
  }
  /** Where the line of a member ends, along x: what it is without a cut. */
  const lineEnd = (who) => { const { P, end } = J.mains[who], d = P.m[end].map((v, i) => v + P.frame.v[i] * P.voff - J.o[i]); return AX.reduce((s, _, i) => s + d[i] * J.axes.x[i], 0); };
  const where = (at) => { const l = own.bolts.filter((g) => !off.has(g.key) && g.axis === 'y' && g.through.some((q) => q.on === 'beam')).flatMap((g) => along(g, 'x', at)); return l.length ? (Math.min(...l) + Math.max(...l)) / 2 : plane('beam.x0', at); };
  function side(p, a) {
    const k = p.key + a; if (made.has(k)) return made.get(k);
    const at = 'pieces.' + p.key + '.' + a;
    const r = once(k, at, () => {
      const s = p[a]; let size = s.size === undefined ? null : get(s.size, at);
      if (p.profile && a !== p.long[1]) { const q = getProfile(p.profile, profiles); if (!q) stop('profile', at, { profile: p.profile }); size = a === p.thick[1] ? q.depth : q.width; }
      if (s.lo && s.hi) { const lo = tie(s.lo, at), hi = tie(s.hi, at); if (hi - lo < 1) stop('no-room', at, { have: hi - lo }); return [lo, hi]; }
      if (!(size >= 0.5)) stop('no-size', at, { value: size });
      if (s.lo) { const v = tie(s.lo, at); return [v, v + size]; }
      if (s.hi) { const v = tie(s.hi, at); return [v - size, v]; }
      const v = tie(s.mid, at); return [v - size / 2, v + size / 2];
    });
    made.set(k, r);
    return r;
  }
  function along(g, a, at) {
    if (a === g.axis) stop('no-plane', at, { plane: g.key + '.' + a });
    const k = g.key + a; if (rows.has(k)) return rows.get(k);
    const me = 'bolts.' + g.key, r = once(k, at || me, () => {
      const s = g[AX.filter((x) => x !== g.axis)[0] === a ? 'a' : 'b'];
      if (s.at) return s.at.map((T) => tie(T, me));
      const n = count(s.n, me), step = get(s.step, me); if (n > 1 && !(step >= 1)) stop('no-step', me, { value: step });
      const L = (n - 1) * step, lo = s.lo ? tie(s.lo, me) : s.hi ? tie(s.hi, me) - L : tie(s.mid, me) - L / 2;
      return Array.from({ length: n }, (_, i) => lo + i * step);
    });
    rows.set(k, r);
    return r;
  }
  try {
    const out = { welds: sort(), get, plane: tie, ends: {}, pieces: [], groups: [] };
    for (const [r, T] of Object.entries(own.ends || {})) { const v = tie(T, 'ends.' + r), line = lineEnd(r); if (r === 'b' ? v > line + 0.05 : v < line - 0.05) stop('end-short', 'ends.' + r, { have: Math.abs(line - v) }); out.ends[r] = v; }
    for (const d of own.pieces.filter((p) => here.has(p.key))) {
      const at = 'pieces.' + d.key, box = Object.fromEntries(AX.map((a) => [a, side(d, a)]));
      const pts = (l) => l.map((q) => [tie(q[0], at), tie(q[1], at), q[2] || 0]);
      out.pieces.push({ d, box, ...(d.pts ? { pts: pts(d.pts) } : {}), ...(d.inner ? { inner: d.inner.map(pts) } : {}) });
    }
    let bolts = 0, holes = 0;
    for (const g of own.bolts.filter((q) => !off.has(q.key))) {
      const at = 'bolts.' + g.key, [aa, ba] = AX.filter((x) => x !== g.axis), A = along(g, aa, at), B = along(g, ba, at), skip = new Set((g.skip || []).map((q) => q.join())), size = (v) => { const n = get(v, at); if (!(n > 0 && n <= 200)) stop('no-size', at, { value: n }); return n; };
      const spots = A.flatMap((p, i) => B.map((q, j) => (skip.has(i + ',' + j) ? null : [p, q]))).filter(Boolean);
      bolts += g.open ? 0 : spots.length; holes += spots.length * holds.get(g.key).length;
      if (bolts > OWN_MOST.bolts || holes > OWN_MOST.holes) stop('many', at, { max: bolts > OWN_MOST.bolts ? OWN_MOST.bolts : OWN_MOST.holes });
      const r = { g, axis: g.axis, aa, ba, spots, d: size(g.d), hole: size(g.hole) };
      const slot = (s) => { const run = get(s.run, at); if (!(run >= 0 && run <= 500)) stop('no-size', at, { value: run }); return run > 0 ? { run, way: s.way } : null; };
      if (g.over !== undefined) r.over = get(g.over, at);
      if (g.length !== undefined) { r.length = get(g.length, at); if (!(r.length > 0)) stop('no-size', at, { value: r.length }); }
      if (g.slot) r.slot = slot(g.slot);
      if (g.rod) { r.rod = { proj: get(g.rod.proj, at), embed: get(g.rod.embed, at) }; if (!(r.rod.proj > 0 && r.rod.embed > 0)) stop('no-size', at, { value: Math.min(r.rod.proj, r.rod.embed) }); }
      r.through = holds.get(g.key).map((q) => ({ ...q, d: q.hole === undefined ? r.hole : size(q.hole), slot: q.slot ? slot(q.slot) : r.slot || null }));
      if (!g.open) for (const q of r.through) { if (q.d < r.d - 0.05) stop('hole-small', at, { value: q.d, need: r.d }); if (!g.rod && q.d >= 2 * r.d) stop('hole-big', at, { value: q.d, need: r.d }); }
      out.groups.push(r);
    }
    if (own.pieces.length + own.bolts.length + own.welds.length && !out.pieces.length && !out.groups.length && !out.welds.size) stop('nothing', '');
    return out;
  } catch (e) { if (e instanceof Stop) return { error: e.own }; throw e; }
}

/** What the place `at` of a definition is called on screen. */
export const nameAt = (own, at) => {
  const [k, id] = String(at || '').split('.');
  if (k === 'pieces') return own.pieces.find((p) => p.key === id)?.name || id;
  if (k === 'bolts') { const i = own.bolts.findIndex((g) => g.key === id); return own.bolts[i]?.name || t('own.name.bolts', { n: i + 1 }); }
  if (k === 'welds') return t('own.name.weld', { n: id });
  if (k === 'nums') return own.nums.find((n) => n.key === id)?.name || id;
  if (k === 'ends') return t('own.role.' + id);
  return k === 'copes' ? t('own.name.cope') : own.name || '';
};
export const roleText = (r) => t('own.role.' + r);
export function planeText(own, name) {
  const [who, rest] = name.split('.'), code = rest.slice(1), a = rest[0];
  if (who === 'joint') return t(own.place === 'column' || own.place === 'girder' ? 'own.plane.face' : own.place === 'pair' ? 'own.plane.end' : 'own.plane.end.' + own.place);
  const role = !/\d$/.test(who), tube = role && ['RHS', 'CHS'].includes(getProfile(own.made?.[who] || '', [])?.kind), tail = (role ? 'm.' : 'p.') + a + (code || ''), k = [tube && own.place === 'top' ? 'tube.foot' : '', tube ? 'tube.' + own.place : '', tube ? 'tube' : '', own.place, own.place === 'top' ? 'foot' : ''].map((q) => q && 'own.plane.' + q + '.' + tail).find((q) => q && has(q)) || 'own.plane.' + tail;   // at a column's foot up is another way
  const what = has(k) ? t(k) : t('own.plane.any', { p: a + code });
  return t('own.plane.of', { plane: what, who: role ? roleText(who) : nameAt(own, (who[0] === 'p' ? 'pieces.' : 'bolts.') + who) });
}
export function errorText(own, e) {
  const one = (v) => (v === undefined || v === null ? '' : num(v)), key = 'own.err.' + e.code, calc = 'own.err.calc.' + e.code;
  const fills = { name: own.name, at: nameAt(own, e.at), have: one(e.have), need: one(e.need), value: one(e.value), limit: one(e.limit), max: one(e.max), plane: e.plane ? planeText(own, e.plane) : '', profile: e.profile || '', text: e.text || '' };
  return t('own.err.not-made', { name: own.name, why: t(has(key) ? key : has(calc) ? calc : 'own.err.calc.other', fills) });
}
