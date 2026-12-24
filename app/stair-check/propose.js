/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/propose.js — larger sizes for what fails in the check of a stair. No DOM; the stair given is not touched.
 *
 *   propose(rec, { profileOf, build, names, check?, tick? })  → Promise<{ rec, changes: [{ path, from, to, family, id }], left: [row] (still over 1), stuck: [path], problems: [{ code, fills, hard }] (new ones), kg: [before, after], res }>
 *     build(rec) → G; names(family) → the sizes of a catalog family, tick() is awaited between two rounds. The field a row names (`fix`) is the one made larger: a plate thicker, a bolt
 *     larger, a section the lightest one of its own family, no shallower, that is stiffer and stronger by what it lacks; then the whole stair is checked again.
 *     res.why.loose: a stair without a frame that stands has no sizes to propose
 *   larger(path, name, ratio, { … }) → the next size, or null
 */
import { checkStair, steelOf } from './check.js';
import { sectionFor, angleLeg } from './section.js';
import { weightOf } from './model.js';

export const PLATES = Object.freeze([5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 32, 35, 40]), BOLTS = Object.freeze([12, 16, 20, 22, 24, 27, 30, 36]), RODS = Object.freeze([12, 16, 20, 22, 24, 27, 30, 33, 36, 39, 42, 48]);
const ROUNDS = 14, at = (r, p) => p.split('.').reduce((o, k) => o?.[k], r);
const withAt = (r, p, v) => { const [k, ...rest] = p.split('.'); return { ...r, [k]: rest.length ? withAt(r[k] || {}, rest.join('.'), v) : v }; };
export const LIMITS = Object.freeze({ 'tread.t': 30, 'land.t': 30, 'hold.baseT': 40, 'tread.bolt': 24, 'hold.anchor': 36, 'rail.weld': 12, 'rail.stiffT': 20, 'rail.plate.t': 25, 'rail.base.t': 30, 'joints.anchor': 30, 'joints.wallT': 40 });

export function larger(path, was, need, { profileOf, names, material }) {
  if (typeof was === 'number' && path === 'joints.embed') { const v = Math.ceil(was * Math.min(1.6, Math.max(1.05, need.str) ** (2 / 3)) / 25) * 25; return v > was && v <= 400 ? v : null; }
  if (typeof was === 'number') { const list = /bolt|anchor/.test(path) ? BOLTS : PLATES, f = (need.sag ** (1 / 3) > need.str ** 0.5 ? need.sag ** (1 / 3) : need.str ** 0.5) || 1; return list.find((v) => v > was + 0.01 && v >= was * f - 0.01 && v <= (LIMITS[path] || 40)) ?? null; }
  const p = profileOf(was); if (!p) return null;
  if (/^ROD/.test(p.name || was)) { const d = RODS.find((v) => v > p.width + 0.01 && v >= p.width * Math.sqrt(need.str) - 0.01); return d ? 'ROD ' + d : null; }
  if (p.kind === 'PL') { if (Math.abs(p.b - p.t) < 0.5) { const f = Math.max(need.sag ** 0.25, need.str ** (1 / 3)), v = PLATES.find((q) => q > p.t + 0.01 && q >= p.t * f - 0.01 && q <= 40); return v ? `PL${v}x${v}` : null; } const ts = PLATES.filter((t) => t > p.t + 0.01 && t <= 25), t = ts.find((v) => v >= p.t * Math.max(need.sag, need.str) - 0.01); return t ? `PL${t}x${p.b}` : ts.length ? `PL${ts[ts.length - 1]}x${Math.ceil(p.b * 1.15 / 10) * 10}` : null; }
  const val = (q) => { const m = steelOf(q, material) || { fy: 250, fu: 400 }, S = sectionFor(q, m); if (!S.kind) return null; const x = q.kind === 'L' ? angleLeg(q, m).I : S.x.I, s = q.kind === 'L' ? angleLeg(q, m).s.Rn : (S.x.Z || S.x.S) * m.fy; return { I: x, s, y: S.y.I, mass: q.mass || q.area * 7.85e-3, d: q.depth }; }, v0 = val(p); if (!v0) return null;
  const list = names(was).map((n) => [n, profileOf(n)]).filter(([, q]) => q && q.kind === p.kind).map(([n, q]) => ({ n, q, v: val(q) })).filter((o) => o.v && o.v.mass > v0.mass * 1.001 && o.v.d >= v0.d - 0.5 && o.v.I >= v0.I * Math.max(1, need.sag) - 1 && o.v.s >= v0.s * Math.max(1.001, need.str) - 1e-6 && (p.kind !== 'RHS' || (Math.abs(p.b - p.h) < 0.5 ? Math.abs(o.q.b - o.q.h) < 0.5 : o.q.b >= p.b - 0.5)) && (p.kind === 'L' ? Math.abs(o.q.b - (o.q.h || o.q.b)) < 0.5 || Math.abs(p.b - (p.h || p.b)) > 0.5 : true));
  return list.sort((a, b) => a.v.mass - b.v.mass || a.v.d - b.v.d)[0]?.n ?? null;
}

export async function propose(rec, { profileOf, build, names, check = checkStair, tick = async () => {} }) {
  const G0 = build(rec), kg = (G) => G.parts.reduce((a, p) => a + weightOf(p, profileOf), 0) / 9.80665, changes = new Map(), stuck = new Set(); let now = structuredClone(rec), G = G0, res = check(now, G, { profileOf });
  for (let i = 0; i < ROUNDS && res.ok; i++) {
    const want = new Map();
    for (const r of res.rows) { if (r.status !== 'fail' || !r.fix || stuck.has(r.fix) || at(now, r.fix) === undefined) continue; const w = want.get(r.fix) || { sag: 1, str: 1, row: r }, x = Number.isFinite(r.ratio) ? r.ratio : 2; if (r.id === 'sag') w.sag = Math.max(w.sag, x); else if (r.id === 'walk') w.sag = Math.max(w.sag, r.unit === 'Hz' ? x * x : x); else w.str = Math.max(w.str, x); if ((r.ratio || 0) > (w.row.ratio || 0)) w.row = r; want.set(r.fix, w); }
    if (!want.size) break;
    for (const [path, need] of want) {
      const material = path.startsWith('rail.') ? (/^PL/.test(String(at(now, path))) ? now.material : now.rail.mat) : /^(HSS|Pipe|SHS|RHS|CHS)/i.test(String(at(now, path))) ? now.tubeMaterial : now.material, one = (v) => larger(path, v, need, { profileOf, names, material }), v = at(now, path), to = one(v); if (to === null) { stuck.add(path); continue; }
      if (!changes.has(path)) changes.set(path, { path, from: v, family: need.row.family, id: need.row.id }); changes.get(path).to = to; now = withAt(now, path, to);
      const [g, k] = path.split('.'); if (g === 'hold' && now.lands) now = { ...now, lands: Object.fromEntries(Object.entries(now.lands).map(([id, h]) => { if (h[k] === undefined) return [id, h]; const b = one(h[k]); if (b === null) return [id, h]; const key = path + '@' + id; if (!changes.has(key)) changes.set(key, { path, land: id, from: h[k], family: need.row.family, id: need.row.id }); changes.get(key).to = b; return [id, { ...h, [k]: b }]; })) };
    }
    await tick(i + 1); G = build(now); res = check(now, G, { profileOf });
  }
  // deeper anchors that did not help (an edge or the floor's thickness governs) go back to what they were
  const deep = changes.get('joints.embed'), over = (r) => Math.max(0, ...r.rows.filter((q) => q.fix === 'joints.embed' && q.status === 'fail').map((q) => q.ratio));
  if (deep && res.ok && over(res) > 0) { const back = withAt(now, 'joints.embed', deep.from), G1 = build(back), r1 = check(back, G1, { profileOf }); if (r1.ok && over(r1) <= over(res) * 1.03) { now = back; G = G1; res = r1; changes.delete('joints.embed'); } }
  const had = new Set(G0.problems.map((p) => p.code + JSON.stringify(p.fills))), problems = G.problems.filter((p) => !had.has(p.code + JSON.stringify(p.fills)));
  return { rec: now, changes: [...changes.values()], left: res.ok ? res.rows.filter((r) => r.status === 'fail') : [], stuck: [...stuck], problems, kg: [kg(G0), kg(G)], res };
}
