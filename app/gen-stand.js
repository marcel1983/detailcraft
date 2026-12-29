/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-stand.js — the steel of the model that purlins and girts stand on (gen-purlins.js), read as frames one behind the other. No DOM. Millimeters.
 *
 * x goes across the frames, y from one to the next, z up from rec.origin[2]. The beams are parallel, their webs upright, and their tops lie in one plane from frame to frame; of the
 * columns only those furthest out on each side count, with a flange (or a tube's face) to the outside. How far a beam really goes is taken from the made steel: its connections cut it back.
 *   standOn(state, rec) → { origin, angle, Y, planes: [{ x0, x1, a: [x, z], d: [dx, dz], from, to }], walls: { L, R }, top, at(kind, f, i, along) } or { why: code, fills }
 *       planes: from the left; x0, x1: where every frame has steel; from, to: 'ridge' where two slopes meet, else 'free'     walls: { x, tops } or null
 *       host: { id, name, kind, d, bf, tf, tw } of the beam or column there, or null
 *   standSets(state) → [{ hosts: [member id], angle, frames, beams, cols }]      what could be stood on: the highest beams of each direction, with their outside columns; the most frames first
 *   canStand(state, id) → is it a beam or column that can be asked for?
 */
import { build } from './build.js';
import { membersOf } from './conn-kinds.js';
import { getProfile } from './profiles.js';
import { frame, dot, sub, endX, voffFor } from './geom.js';
import { r3 } from './gen-kit.js';

const FLAT = 3, NEAR = 1500, KINDS = ['I', 'RHS'], turn180 = (a) => { const v = ((a % 180) + 180) % 180; return v > 179.99 ? 0 : r3(v); };
export function canStand(state, id) {
  const m = state.members.find((q) => q.id === id), p = m && (m.type === 'beam' || m.type === 'column') && !m.curve && getProfile(m.profile, state.profiles); return !!p && KINDS.includes(p.kind);
}
/** Every wanted member as made: its line, its section, and from where to where its outside face goes. */
function read(state, ids) {
  const want = new Set(ids), own = state.connections.filter((c) => membersOf(c).some((id) => want.has(id))), need = new Set([...want, ...own.flatMap(membersOf)]), have = new Set(state.members.map((m) => m.id));
  const b = build({ ...state, members: state.members.filter((m) => need.has(m.id)).map((m) => (m.attach && !need.has(m.attach) ? { ...m, attach: undefined } : m)), connections: own.filter((c) => membersOf(c).every((id) => have.has(id))), footings: [], stairs: [], bolts: [], plant: [], welds: [] });
  return state.members.filter((m) => want.has(m.id)).map((m) => { const p = getProfile(m.profile, state.profiles); return { m, p, f: frame(m.start, m.end, m.rotation), part: b.byId.get(m.id) }; });
}
const upright = (q) => Math.abs(q.f.x[2]) > 0.9998;
const cluster = (list, tol) => { const out = []; for (const v of [...list].sort((a, b) => a - b)) { const l = out[out.length - 1]; if (l && v - l[l.length - 1] <= tol) l.push(v); else out.push([v]); } return out.map((l) => l.reduce((a, v) => a + v, 0) / l.length); };
const sectionOf = ({ m, p }) => ({ id: m.id, name: p.name, kind: p.kind, d: p.depth, bf: p.width, tf: p.tf ?? p.t, tw: p.tw ?? p.t });

/** The outside face of a beam, in the frames' own axes: from [x, z] to [x, z], rising or level to the right. */
function topLine(q, W) {
  const { m, p, f, part } = q, s = Math.sign(f.v[2]) || 1, v = voffFor(m.position, p.depth) + s * p.depth / 2, g = part?.frame || f, len = part?.length ?? f.len, face = part ? v - (part.voff ?? 0) : 0, x0 = part ? endX(part, 'start', 0, face) : 0, x1 = part ? endX(part, 'end', 0, face) : len;
  const at = (x) => W([0, 1, 2].map((i) => g.o[i] + g.x[i] * x + f.v[i] * v)), a = at(x0), b = at(x1); return a[0] <= b[0] ? [[a[0], a[2]], [b[0], b[2]]] : [[b[0], b[2]], [a[0], a[2]]];
}

export function standOn(state, rec) {
  const ids = [...new Set(rec.hosts || [])]; if (!ids.length) return { why: 'stand-none', fills: {} };
  const lost = ids.filter((id) => !state.members.some((m) => m.id === id)).length; if (lost) return { why: 'stand-gone', fills: { n: lost } };
  for (const id of ids) if (!canStand(state, id)) { const m = state.members.find((q) => q.id === id); return { why: 'stand-kind', fills: { name: m.profile } }; }
  const all = read(state, ids), cols = all.filter(upright), beams = all.filter((q) => !upright(q)), one = beams[0] || cols[0], X0 = beams.length ? one.f.x : one.f.v, angle = turn180(Math.atan2(X0[1], X0[0]) * 180 / Math.PI), a = angle * Math.PI / 180, X = [Math.cos(a), Math.sin(a), 0], N = [-X[1], X[0], 0];
  for (const q of beams) { if (Math.abs(q.f.x[2]) > 0.87) return { why: 'stand-steep', fills: { name: q.p.name } }; if (Math.abs(dot(q.f.x, N)) > 0.002) return { why: 'stand-turned', fills: { name: q.p.name } }; if (Math.abs(dot(q.f.u, N)) < 0.9998) return { why: 'stand-tilted', fills: { name: q.p.name } }; }
  for (const q of all) q.y = dot(q.m.start, N);
  const ys = cluster(all.map((q) => q.y), FLAT); if (ys.length < 2) return { why: 'stand-one', fills: {} };
  if (all.some((q) => Math.min(...ys.map((y) => Math.abs(y - q.y))) > FLAT)) return { why: 'stand-line', fills: {} };
  const least = Math.min(...all.flatMap((q) => [dot(q.m.start, X), dot(q.m.end, X)])), z0 = rec.origin?.[2] || 0, origin = [0, 1, 2].map((i) => r3(X[i] * least + N[i] * ys[0] + (i === 2 ? z0 : 0))), W = (p) => { const d = sub(p, origin); return [dot(d, X), dot(d, N), d[2]]; };
  const Y = ys.map((y) => r3(y - ys[0])), frameOf = (q) => Y.reduce((b, y, i) => (Math.abs(y + ys[0] - q.y) < Math.abs(Y[b] + ys[0] - q.y) ? i : b), 0);

  // ---- the slopes: beams whose tops lie in one plane ----
  const flats = [];
  for (const q of beams) {
    const [s, e] = topLine(q, W), l = Math.hypot(e[0] - s[0], e[1] - s[1]), d = [(e[0] - s[0]) / l, (e[1] - s[1]) / l], n = [-d[1], d[0]], off = s[0] * n[0] + s[1] * n[1], row = { ...sectionOf(q), f: frameOf(q), x0: s[0], x1: e[0] };
    const P = flats.find((k) => Math.abs(k.d[0] * d[1] - k.d[1] * d[0]) < 0.0025 && [s, e].every((c) => Math.abs(c[0] * k.n[0] + c[1] * k.n[1] - k.off) <= FLAT)); if (P) P.list.push(row); else flats.push({ d, n, off, a: s, list: [row] });
  }
  const planes = [], runs = [];
  for (const P of flats) {
    const by = Y.map((_, i) => P.list.filter((r) => r.f === i).sort((p, q) => p.x0 - q.x0)), joined = by.map((l) => { const out = []; for (const r of l) { const w = out[out.length - 1]; if (w && r.x0 - w.x1 < NEAR) { w.x1 = Math.max(w.x1, r.x1); w.list.push(r); } else out.push({ x0: r.x0, x1: r.x1, list: [r] }); } return out; });
    const missing = joined.findIndex((l) => l.length !== Math.max(...joined.map((q) => q.length))); if (missing >= 0) return { why: 'stand-uneven', fills: { n: missing + 1 } };
    joined[0].forEach((_, k) => { const x0 = Math.max(...joined.map((l) => l[k].x0)), x1 = Math.min(...joined.map((l) => l[k].x1)); runs.push({ x0, x1, P, by: joined.map((l) => l[k].list) }); });
  }
  if (runs.some((r) => r.x1 - r.x0 < 500)) return { why: 'stand-short', fills: {} };
  runs.sort((p, q) => p.x0 - q.x0); for (let i = 1; i < runs.length; i++) if (runs[i].x0 < runs[i - 1].x1 - 50) return { why: 'stand-over', fills: {} };   // one over the other
  const on = (P, x) => P.a[1] + (x - P.a[0]) * P.d[1] / P.d[0];
  for (const r of runs) planes.push({ x0: r3(r.x0), x1: r3(r.x1), real: [r.x0, r.x1], a: r.P.a, d: r.P.d, from: 'free', to: 'free', by: r.by, z: (x) => on(r.P, x) });
  for (let i = 1; i < planes.length; i++) {
    const p = planes[i - 1], q = planes[i]; if (q.x0 - p.x1 > NEAR || !(p.d[1] > 0.004 && q.d[1] < -0.004)) continue;
    const mp = p.d[1] / p.d[0], mq = q.d[1] / q.d[0], x = (q.a[1] - mq * q.a[0] - p.a[1] + mp * p.a[0]) / (mp - mq); if (x < p.x1 - NEAR || x > q.x0 + NEAR) continue; p.x1 = q.x0 = r3(x); p.to = q.from = 'ridge';
  }

  // ---- the walls: the columns furthest out ----
  const walls = { L: null, R: null }, posts = cols.map((q) => { const c = W(q.m.start), web = Math.abs(dot(q.f.v, X)), good = web > 0.9998 || (q.p.kind === 'RHS' && web < 0.02), half = (web > 0.7 ? q.p.depth : q.p.width) / 2, z = [q.m.start[2], q.m.end[2]].map((v) => v - z0).sort((p, r) => p - r); return { ...sectionOf(q), ...(web < 0.7 ? { d: q.p.width, bf: q.p.depth } : {}), f: frameOf(q), x: c[0], good, lo: c[0] - half, hi: c[0] + half, z0: z[0], z1: z[1] }; });
  let bad = null;
  if (posts.length) {
    const mid = (Math.min(...posts.map((p) => p.x), ...planes.map((p) => p.x0)) + Math.max(...posts.map((p) => p.x), ...planes.map((p) => p.x1))) / 2;
    for (const [w, face, s] of [['L', 'lo', -1], ['R', 'hi', 1]]) {
      const mine = posts.filter((p) => (p.x - mid) * s > 0 || (Math.abs(p.x - mid) < 1 && w === 'L')), by = Y.map((_, i) => { const l = mine.filter((p) => p.f === i), out = Math.max(...l.map((p) => p.x * s)); return l.filter((p) => p.x * s > out - 100).sort((p, q) => p.z0 - q.z0); });
      if (by.every((l) => !l.length)) continue; const lack = by.findIndex((l) => !l.length), list = by.flat(), x = list[0][face];
      if (lack >= 0) { bad = { why: 'wall-lack', fills: { n: lack + 1, wall: w } }; continue; } const ask = list.find((p) => !p.good); if (ask) { bad = { why: 'wall-askew', fills: { name: ask.name } }; continue; }
      if (list.some((p) => Math.abs(p[face] - x) > FLAT)) { bad = { why: 'wall-line', fills: { wall: w } }; continue; }
      walls[w] = { x: r3(x), by, top: Math.min(...by.map((l) => l[l.length - 1].z1)) };
    }
  }
  const first = planes[0], last = planes[planes.length - 1];
  if (first && walls.L && Math.abs(first.x0 - walls.L.x) < NEAR) first.x0 = Math.min(first.x0, walls.L.x); if (last && walls.R && Math.abs(last.x1 - walls.R.x) < NEAR) last.x1 = Math.max(last.x1, walls.R.x);   // the slope is measured from the outside of the wall
  return { origin, angle, Y, planes, walls, bad, beam: (f, i, x) => planes[i].by[f].find((r) => x >= r.x0 - 1 && x <= r.x1 + 1) || null, column: (f, w, z) => walls[w].by[f].find((p) => z >= p.z0 && z <= p.z1) || null };
}

export function standSets(state) {
  const gens = new Set((state.gens || []).filter((g) => g.kind === 'purlins').map((g) => g.id)), all = state.members.filter((m) => canStand(state, m.id) && !(m.gen && gens.has(m.gen.split(':')[0]))).map((m) => ({ m, p: getProfile(m.profile, state.profiles), f: frame(m.start, m.end, m.rotation) }));
  const beams = all.filter((q) => !upright(q) && Math.abs(q.f.x[2]) < 0.87), posts = all.filter(upright), ways = new Map(), out = [];
  for (const q of beams) { q.angle = turn180(Math.atan2(q.f.x[1], q.f.x[0]) * 180 / Math.PI); const k = [...ways.keys()].find((a) => Math.min(Math.abs(a - q.angle), 180 - Math.abs(a - q.angle)) < 0.1) ?? q.angle; ways.set(k, [...(ways.get(k) || []), q]); }
  if (!beams.length) for (const q of posts) { const k = turn180(Math.atan2(q.f.v[1], q.f.v[0]) * 180 / Math.PI); ways.set(k, []); }
  for (const [angle, list] of ways) {
    const a = angle * Math.PI / 180, X = [Math.cos(a), Math.sin(a), 0], N = [-X[1], X[0], 0]; for (const q of list) { q.y = dot(q.m.start, N); q.x = [dot(q.m.start, X), dot(q.m.end, X)].sort((s, e) => s - e); q.z = (q.m.start[2] + q.m.end[2]) / 2; }
    const top = list.filter((q) => Math.abs(dot(q.f.u, N)) > 0.9998 && !list.some((o) => o !== q && Math.abs(o.y - q.y) < FLAT && o.z > q.z + 50 && Math.min(o.x[1], q.x[1]) - Math.max(o.x[0], q.x[0]) > (q.x[1] - q.x[0]) / 2));   // nothing of its frame is over it
    const lines = cluster([...top, ...(list.length ? [] : posts.map((q) => ({ y: dot(q.m.start, N) })))].map((q) => q.y), FLAT), like = new Map();
    for (const y of lines) { const l = top.filter((q) => Math.abs(q.y - y) < FLAT), ends = l.map((q) => [Math.min(...q.x), Math.max(...q.x), q.z].map((v) => Math.round(v / 50)).join('/')).sort(), s = Math.min(...l.flatMap((q) => q.x)), e = Math.max(...l.flatMap((q) => q.x)), key = [Math.round(s / 100), Math.round(e / 100), [...new Set(ends)].length ? Math.round(Math.max(...l.map((q) => q.z)) / 50) : 0].join('|'); like.set(key, [...(like.get(key) || []), { y, l }]); }
    const best = [...like.values()].sort((p, q) => q.length - p.length)[0]; if (!best || best.length < 2) continue;
    const mine = best.flatMap((q) => q.l), cols = posts.filter((q) => best.some((b) => Math.abs(b.y - dot(q.m.start, N)) < FLAT) && (Math.abs(dot(q.f.v, X)) > 0.9998 || q.p.kind === 'RHS')).map((q) => ({ q, x: dot(q.m.start, X) })), lo = Math.min(...cols.map((c) => c.x)), hi = Math.max(...cols.map((c) => c.x)), outer = cols.filter((c) => c.x < lo + 100 || c.x > hi - 100);
    out.push({ hosts: [...mine.map((q) => q.m.id), ...outer.map((c) => c.q.m.id)], angle, frames: best.length, beams: mine.length, cols: outer.length });
  }
  return out.sort((p, q) => q.frames - p.frames || q.beams - p.beams).slice(0, 12);
}
