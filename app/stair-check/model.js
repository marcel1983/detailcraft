/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/model.js — a stair with turns, landings and storeys (G of steelstair/stair-make.js build2) as a frame for frame/frame-solve.js. No DOM. N, mm, MPa.
 *
 *   stairFrame(rec, G, { profileOf, steel(profileName, material) → { fy, fu } | null, set }) → { model, chains, props, holds, loads, why }
 *     model    frame-model.js' format, in the stair's own axes (x along the first climb, y to its left, z up, from its foot). Lines on the pieces' middles; a stringer
 *              and the beam it meets are joined by a stiff plumb link where their middles are not at one height
 *     cases    D (weight), LF and LL (live load on the flights and on the landings), P (the single loads), LS (one half of every flight, a central stringer only),
 *              HX, HY (the whole weight taken sideways: 0.01 of it is the notional load, Fp/Wp of it the earthquake), WX, WY (wind)
 *     chains   what is checked as one member: [{ key, kind 'stringer' | 'beam' | 'post' | 'brace' | 'hanger' | 'arm' | 'strut', part, name: { what, n, side }, prof, mat, segs: [{ m, s0, s1 }], len, nodes: [{ id, s, held }], held }]
 *              held: how far apart the places are that carry it (its span), by node
 *     holds    [{ node, kind, key, beam }]      the supports, for the reactions
 *     loads    what was put on, for the report: { flight: [...], landing: [...] }
 *   why        what keeps it from being made
 */
import { FORMAT, VERSION, STEEL, RELEASES, G_ACC } from '../frame/frame-model.js';
import { DIRS, lane, spot } from '../steelstair/stair-path.js';
import { frameSection } from './section.js';
import { windOf } from './loads.js';

const R = Math.PI / 180, FREE = [...RELEASES.rigid], PIN = [...RELEASES.pinned], TRUSS = [...RELEASES.truss], ALL = [true, true, true, true, true, true], RHO = 7.85e-6;
const sub = (a, b) => a.map((v, i) => v - b[i]), dist = (a, b) => Math.hypot(...sub(a, b)), at = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The weight of a part, N. */
export function weightOf(part, profileOf) { const p = profileOf(part.profileName); return p ? (p.mass || (p.area || 0) * 7.85e-3) * part.length / 1000 * G_ACC : 0; }
/** What the railings made weigh, N per mm of them; 0 without one. */
export function railWeight(G, profileOf) { const L = (G.railing?.runs || []).reduce((a, r) => a + (r.strip?.len || 0), 0); return L ? G.parts.filter((p) => String(p.group).startsWith('rail-')).reduce((a, p) => a + weightOf(p, profileOf), 0) / L : 0; }
/** What a tread is held by: 'weld', 'angle', 'bolt', 'stub', or 'grating' (which joins nothing). */
export function treadHeld(G, key) {
  const p = G.parts.find((q) => q.key === key); if (!p || p.bought) return 'grating';
  if (G.parts.some((q) => q.key === key + 's')) return 'stub'; if (G.parts.some((q) => q.key === key + 'a' || q.key === key + 'aR')) return 'angle'; if (G.parts.some((q) => q.key === key + 'n')) return 'bolt';
  return 'weld';
}

export function stairFrame(rec, G, { profileOf, set }) {
  const c = Math.cos(-rec.dir * R), s = Math.sin(-rec.dir * R), inv = (p) => { const x = p[0] - rec.x, y = p[1] - rec.y; return [c * x - s * y, s * x + c * y, p[2] - rec.z]; };
  const Z = G.Z, part = new Map(G.parts.map((p) => [p.key, p])), lines = [], byKey = new Map(), chains = [], nodes = [], hash = new Map(), members = [], sections = new Map(), supports = new Map(), holds = [], why = [];
  const cases = Object.fromEntries(['D', 'LF', 'LL', 'P', 'LS', 'HX', 'HY', 'WX', 'WY'].map((k) => [k, []]));
  // ---- nodes: one for places within a millimeter ----
  function node(p) {
    const k = p.map((v) => Math.round(v / 2)); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) for (const n of hash.get([k[0] + i, k[1] + j, k[2] + l].join()) || []) if (dist(n.p, p) < 1) return n.id;
    const n = { id: 'n' + (nodes.length + 1), p }; nodes.push(n); const q = k.join(); if (!hash.has(q)) hash.set(q, []); hash.get(q).push(n); return n.id;
  }
  const posOf = (id) => nodes[Number(id.slice(1)) - 1].p;
  const secId = (name) => { if (!sections.has(name)) sections.set(name, frameSection(profileOf(name), 's' + (sections.size + 1))); return sections.get(name).id; };
  const stiff = () => { if (!sections.has('#link')) sections.set('#link', { id: 'link', name: 'link', A: 2e4, Iy: 2e8, Iz: 2e8, J: 2e8 }); return 'link'; };
  const member = (i, j, section, { relI = FREE, relJ = FREE, roll = 0, real = true } = {}) => { if (i === j) return null; const m = { id: 'm' + (members.length + 1), i, j, section, material: real ? 'st' : 'no', roll, rel: { i: [...relI], j: [...relJ] }, len: dist(posOf(i), posOf(j)) }; members.push(m); return m; };
  const hold = (id, fix, info) => { const was = supports.get(id); supports.set(id, was ? was.map((v, i) => v || fix[i]) : [...fix]); holds.push({ node: id, ...info }); };

  // ---- the lines ----
  /** A line of steel; pts: where something meets it, as a distance from its start. */
  const line = (key, kind, a, b, more = {}) => { const l = { key, kind, a, b, len: dist(a, b), pts: [], ...more }; lines.push(l); byKey.set(key, l); return l; };
  /** Puts a place on a line, nearest to p in plan; within `snap` of an end it is the end. Returns a function that gives its node once they are made. */
  const meet = (l, p, snap = 60, plumb = false) => {
    const d = sub(l.b, l.a), n = plumb ? 3 : 2, L2 = d.slice(0, n).reduce((x, v) => x + v * v, 0) || 1; let t = d.slice(0, n).reduce((x, v, i) => x + v * (p[i] - l.a[i]), 0) / L2 * l.len;
    t = Math.min(l.len, Math.max(0, t)); if (t < snap) t = 0; if (l.len - t < snap) t = l.len; l.pts.push(t); return () => l.nodeAt(t);
  };
  const later = [];   // joints, made when every line has its nodes
  const pieceOf = new Map();
  for (const f of G.flights) for (const q of f.pieces) { const cc = q.sg * (rec.width / 2 + Z.sw / 2), P = (a) => [...lane(f, a, cc), q.z0 + (a - q.a0) * q.dz / q.da]; pieceOf.set(q.key, { f, q, P, from: q.from, to: q.to }); }
  // landing frames
  for (const l of G.landings) {
    const own = Object.entries(l.beams).filter(([, k]) => k && part.has(k) && !pieceOf.has(k)); if (!own.length) continue;
    const pb = profileOf(rec.land.beam), bw = pb.kind === 'PL' ? pb.t : pb.width, z = l.beamTop - (l.beamTop - l.beamBottom) / 2, cc = bw / 2, D = l.D;
    const ring = l.through ? { F: [[D - cc, l.v0], [D - cc, l.v1]] } : { R: [[cc, l.v0 + cc], [D - cc, l.v0 + cc]], F: [[D - cc, l.v0 + cc], [D - cc, l.v1 - cc]], L: [[D - cc, l.v1 - cc], [cc, l.v1 - cc]], N: [[cc, l.v1 - cc], [cc, l.v0 + cc]] };
    for (const [side, key] of own) { const [a, b] = ring[side]; line(key, 'beam', [...spot(l, ...a), z], [...spot(l, ...b), z], { part: part.get(key), name: { what: 'beam', n: l.n, side }, land: l }); }
  }
  // stringers: from end to end, their ends taken on to the middle of the beam they meet
  const ends = new Map(G.rooms.filter((r) => r.kind === 'end').map((r) => [r.key, r]));
  for (const f of G.flights) {
    const [hx, hy] = DIRS[f.q];
    for (const side of Z.two ? ['L', 'R'] : ['C']) {
      const mine = f.pieces.filter((q) => q.side === side).sort((a, b) => a.from - b.from); if (!mine.length) continue;
      mine.forEach((q, i) => {
        const o = pieceOf.get(q.key), get = (end) => ends.get(q.key + ':' + end) || [...ends.values()].find((r) => r.part === q.key && r.key.endsWith(':' + end)), lo = i === 0 ? get('lo') : null, hi = i === mine.length - 1 ? get('hi') : null;
        const reach = (r, a, sg) => { const b = byKey.get(r.to); if (!b) return a; const p = o.P(a); return a + sg * Math.abs((b.a[0] - p[0]) * hx + (b.a[1] - p[1]) * hy); };
        if (lo && byKey.has(lo.to)) o.from = reach(lo, q.from, -1); if (hi && byKey.has(hi.to)) o.to = reach(hi, q.to, 1);
        const L = line(q.key, 'stringer', o.P(o.from), o.P(o.to), { part: part.get(q.key), name: { what: 'stringer', n: f.n, side }, flight: f, piece: q, first: i === 0, relI: lo ? PIN : FREE, relJ: hi ? PIN : FREE, side });
        for (const [r, end, p] of [[lo, 0, L.a], [hi, L.len, L.b]]) {
          if (!r) continue; const b = byKey.get(r.to); L.pts.push(end);
          if (b) { const g = meet(b, p); later.push(() => { const i1 = L.nodeAt(end), j1 = g(); member(i1, j1, stiff(), { real: false }); L.heldAt.add(end); }); }
          else later.push(() => { const id = L.nodeAt(end), top = r.to === 'floor-edge', fix = [...ALL]; if (top && set.top === 'slide') fix[f.q % 2] = false; hold(id, fix, { kind: r.to, key: r.key, name: L.name }); L.heldAt.add(end); });
        }
      });
    }
  }
  // a flight whose foot stands on a landing's beam and whose piece is shared with the flight before has no room of its own: its nodes fall together
  // ---- treads that join the two stringers ----
  const treadLines = [];
  if (Z.two) for (const st of G.steps) {
    const held = treadHeld(G, st.key), f = G.flights.find((q) => q.id === st.flight), mid = (st.front + st.back) / 2; if (held === 'grating') continue;
    const on = (side) => [...pieceOf.values()].find((o) => o.f === f && o.q.side === side && mid >= o.from - 1 && mid <= o.to + 1), a = on('L'), b = on('R'); if (!a || !b) continue;
    const ga = meet(byKey.get(a.q.key), a.P(mid), 5), gb = meet(byKey.get(b.q.key), b.P(mid), 5), t = rec.tread.t, d = Math.max(60, st.back - st.front), name = '#tread' + Math.round(d);
    treadLines.push({ st, held });
    later.push(() => { if (!sections.has(name)) sections.set(name, { id: 't' + Math.round(d), name: `PL${t}x${Math.round(d)}`, A: t * d, Iy: d * t ** 3 / 12, Iz: t * d ** 3 / 12, J: d * t ** 3 / 3 }); const rel = [false, false, false, false, true, false], m = member(ga(), gb(), sections.get(name).id, { relI: rel, relJ: rel, real: false }); if (m) m.tread = st.key; });
  }
  if (!Z.two) for (const st of G.steps) { const mid = (st.front + st.back) / 2, o = [...pieceOf.values()].find((q) => q.f.id === st.flight && mid >= q.from && mid <= q.to); if (o) meet(byKey.get(o.q.key), o.P(mid), 5); }

  // ---- what holds the landings ----
  const landOf = (id) => G.landings.find((l) => l.id === id), supportsOf = new Map(G.landings.map((l) => [l.id, G.supports.filter((q) => q.land === l.id)]));
  const near = (l, p) => { let best = null; for (const k of Object.values(l.beams)) { const b = byKey.get(k); if (!b) continue; const d = sub(b.b, b.a), t = Math.min(1, Math.max(0, ((p[0] - b.a[0]) * d[0] + (p[1] - b.a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2))), q = at(b.a, b.b, t), v = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!best || v < best.v - 0.5) best = { v, b }; } return best?.b || null; };
  for (const l of G.landings) {
    const list = supportsOf.get(l.id);
    for (const q of list) {
      const p = inv(q.p);
      if (q.kind === 'post' || q.kind === 'post-on-landing') {
        const b = byKey.get(q.beam) || near(l, p); if (!b) continue; const g = meet(b, p), pp = part.get(q.key), a0 = [p[0], p[1], p[2]], top = at(b.a, b.b, (() => { const d = sub(b.b, b.a); return Math.min(1, Math.max(0, ((p[0] - b.a[0]) * d[0] + (p[1] - b.a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); })());
        const lower = q.kind === 'post-on-landing' ? landOf(q.on) : null, lb = lower && near(lower, p), gl = lb && meet(lb, p);
        const P = line(q.key, 'post', a0, [p[0], p[1], top[2]], { part: pp, name: { what: 'post', n: l.n, side: q.key.slice(-1) }, relI: PIN, roll: 90 * l.q, land: l }); for (let i = 1; i < 4; i++) P.pts.push(P.len * i / 4);
        later.push(() => { member(P.nodeAt(P.len), g(), stiff(), { real: false }); b.heldAt.add(b.lastT(p)); if (gl) member(P.nodeAt(0), gl(), stiff(), { real: false }); else hold(P.nodeAt(0), ALL, { kind: 'post', key: q.key, name: P.name }); P.heldAt.add(0); P.heldAt.add(P.len); });
      } else if (q.kind === 'hanger') {
        const b = byKey.get(q.beam) || near(l, p); if (!b) continue; const g = meet(b, p), P = line(q.key, 'hanger', [p[0], p[1], b.a[2] + (b.b[2] - b.a[2]) / 2], p, { part: part.get(q.key), name: { what: 'hanger', n: l.n, side: q.key.slice(-1) }, relI: PIN, relJ: TRUSS, land: l });
        later.push(() => { member(P.nodeAt(0), g(), stiff(), { real: false }); b.heldAt.add(b.lastT(p)); hold(P.nodeAt(P.len), ALL, { kind: 'hanger', key: q.key, name: P.name }); });
      } else if (q.kind === 'structure') {
        const b = byKey.get(q.beam) || near(l, p); if (!b) continue; const g = meet(b, p); later.push(() => { hold(g(), [true, true, true, false, false, false], { kind: 'structure', key: q.key, name: { what: 'landing', n: l.n } }); b.heldAt.add(b.lastT(p)); });
      }
    }
    // brackets: an arm with a strut under it, out from the wall
    for (const pa of G.parts.filter((q) => q.group === l.group && /arm\d+$/.test(q.key))) {
      const i = pa.key.match(/\d+$/)[0], ps = part.get(pa.key.replace(/arm\d+$/, 'strut' + i)), A = line(pa.key, 'arm', inv(pa.start), inv(pa.end), { part: pa, name: { what: 'arm', n: l.n, side: i }, relI: PIN, land: l }); if (!ps) continue;
      const S = line(ps.key, 'strut', inv(ps.start), [...inv(ps.end).slice(0, 2), A.a[2]], { part: ps, name: { what: 'strut', n: l.n, side: i }, relI: PIN, relJ: TRUSS, land: l }), ga = meet(A, S.b, 5);
      const cross = []; for (const k of new Set(Object.values(l.beams))) { const b = byKey.get(k); if (!b) continue; const x = crossing(A.a, A.b, b.a, b.b); if (x) cross.push([b, meet(b, x), meet(A, x, 5), x]); }
      later.push(() => { member(S.nodeAt(S.len), ga(), stiff(), { real: false }); hold(A.nodeAt(0), ALL, { kind: 'wall', key: pa.key, name: A.name }); hold(S.nodeAt(0), ALL, { kind: 'wall', key: ps.key, name: S.name }); A.heldAt.add(0); A.heldAt.add(A.lastT(S.b)); for (const [b, g1, g2, x] of cross) { member(g2(), g1(), stiff(), { real: false }); b.heldAt.add(b.lastT(x)); } });
    }
    // braces: one of the two that cross, pulling; the other one is slack then
    for (const pa of G.parts.filter((q) => q.group === l.group && /brace[BLR]1$/.test(q.key))) {
      const room = G.rooms.find((r) => r.kind === 'gusset' && r.braces[0] === pa.key), [p1, p2] = (room?.posts || []).map((k) => byKey.get(k)), a = inv(pa.start), b = inv(pa.end); if (!p1 || !p2) continue;
      const d = sub(b, a), span = Math.hypot(d[0], d[1]), more = (Math.hypot(p2.a[0] - p1.a[0], p2.a[1] - p1.a[1]) - span) / 2, k = d[2] / span, near1 = Math.hypot(a[0] - p1.a[0], a[1] - p1.a[1]) < Math.hypot(a[0] - p2.a[0], a[1] - p2.a[1]), [Q1, Q2] = near1 ? [p1, p2] : [p2, p1];
      const g1 = meet(Q1, [Q1.a[0], Q1.a[1], a[2] - more * k], 20, true), g2 = meet(Q2, [Q2.a[0], Q2.a[1], b[2] + more * k], 20, true);
      const B = line(pa.key, 'brace', [Q1.a[0], Q1.a[1], a[2] - more * k], [Q2.a[0], Q2.a[1], b[2] + more * k], { part: pa, name: { what: 'brace', n: l.n, side: pa.key.slice(-2, -1) }, relI: PIN, relJ: TRUSS, land: l });
      later.push(() => { for (const [e, g] of [[0, g1], [B.len, g2]]) { const x = B.nodeAt(e), y = g(); if (x !== y) member(x, y, stiff(), { real: false }); } });
    }
  }
  function crossing(a, b, p, q) { const r = [b[0] - a[0], b[1] - a[1]], w = [q[0] - p[0], q[1] - p[1]], D = r[0] * w[1] - r[1] * w[0]; if (Math.abs(D) < 1e-6) return null; const t = ((p[0] - a[0]) * w[1] - (p[1] - a[1]) * w[0]) / D, u = ((p[0] - a[0]) * r[1] - (p[1] - a[1]) * r[0]) / D; return t > 0 && t < 1.02 && u > -0.01 && u < 1.01 ? [a[0] + r[0] * t, a[1] + r[1] * t, p[2]] : null; }

  // ---- lines to members ----
  for (const l of lines) {
    if (l.kind === 'stringer') for (let i = 1; i < 6; i++) l.pts.push(l.len * i / 6);
    if (l.kind === 'beam') for (let i = 1; i < 4; i++) l.pts.push(l.len * i / 4);
    const real = new Set([0, l.len, ...l.pts]), ts = [...real].sort((a, b) => a - b), keep = []; for (const t of ts) if (!keep.length || t - keep[keep.length - 1] > 2) keep.push(t); if (keep[keep.length - 1] !== l.len) keep[keep.length - 1] = l.len;
    l.ts = keep; l.ids = keep.map((t) => node(at(l.a, l.b, l.len ? t / l.len : 0))); l.heldAt = new Set();
    l.nodeAt = (t) => l.ids[keep.reduce((b, v, i) => (Math.abs(v - t) < Math.abs(keep[b] - t) ? i : b), 0)];
    l.lastT = (p) => { const d = sub(l.b, l.a), L2 = d[0] ** 2 + d[1] ** 2 || 1, t = ((p[0] - l.a[0]) * d[0] + (p[1] - l.a[1]) * d[1]) / L2 * l.len; return keep.reduce((b, v) => (Math.abs(v - t) < Math.abs(b - t) ? v : b), keep[0]); };
    if (!profileOf(l.part.profileName)) { why.push({ code: 'section', name: l.part.profileName }); continue; }
    const sid = secId(l.part.profileName), n = keep.length - 1; l.ms = [];
    for (let i = 0; i < n; i++) { const m = member(l.ids[i], l.ids[i + 1], sid, { relI: i === 0 ? l.relI || FREE : FREE, relJ: i === n - 1 ? l.relJ || FREE : FREE, roll: l.roll || 0 }); if (m) { m.line = l; l.ms.push(m); } }
  }
  for (const go of later) go();

  // ---- loads ----
  const uD = new Map(), add = (m, w) => uD.set(m, (uD.get(m) || 0) + w), put = (k, m, dir, w, a, b) => { if (Math.abs(w) > 1e-12) cases[k].push({ type: 'udl', member: m.id, dir, w, ...(a === undefined ? {} : { a, b }) }); };
  const sum = (test) => G.parts.filter(test).reduce((a, p) => a + weightOf(p, profileOf), 0), finW = (t) => t * set.finDens * G_ACC * 1e-9;   // N/mm2 of a finish t thick
  const gd = Math.max(set.guardD, railWeight(G, profileOf)), W = rec.width, said = { flights: [], landings: [], guard: gd }, fillOf = (id) => G.fill.filter((q) => q.of === id).reduce((a, q) => a + q.m3 * q.kgm3 * G_ACC, 0);
  for (const f of G.flights) {
    const E = (f.risers - 1) * G.going, run = E + f.lo + f.hi || G.going, mine = lines.filter((l) => l.flight === f && l.ms), n = Z.two ? 2 : 1;
    const steel = sum((p) => p.group === f.group && !pieceOf.has(p.key)), dead = (steel + fillOf(f.id)) / run + (finW(rec.fin.tread) + set.add / 1000) * W, live = set.q / 1000 * W;   // N per mm of plan, the whole width
    said.flights.push({ n: f.n, run, dead: dead / W * 1000, live: set.q, steel: steel / run / W * 1000 });
    for (const l of mine) for (const [i, m] of l.ms.entries()) {
      const a = l.piece.from, k = l.piece.da, s0 = l.ts[i], along0 = pieceOf.get(l.key).from + s0 * k, along1 = along0 + m.len * k, x0 = Math.max(along0, -f.lo), x1 = Math.min(along1, E + f.hi), share = (x1 - x0) / ((along1 - along0) || 1); void a;
      if (share <= 0) continue; add(m, dead * k * share / n); put('LF', m, 'Z', -live * k * share / n); add(m, gd * k * share * (n === 1 ? 2 : 1));
      if (!Z.two) { const M = set.q / 1000 * W * W / 8 * k * share * m.len / 2, [hx, hy] = DIRS[f.q]; put('LS', m, 'Z', -live / 2 * k * share); for (const id of [m.i, m.j]) cases.LS.push({ type: 'node', node: id, F: [0, 0, 0, -hx * M, -hy * M, 0] }); }   // on the left half: it turns the stringer to the left
    }
    for (const side of Z.two ? ['L', 'R'] : ['C']) {   // the single load, in the middle of every stringer
      const l = mine.filter((q) => q.side === side).reduce((a, b) => (!a || b.len > a.len ? b : a), null); if (!l || !l.ms.length) continue;
      const m = l.ms.reduce((b, q, i) => (l.ts[i] <= l.len / 2 ? q : b), l.ms[0]), a = l.len / 2 - l.ts[l.ms.indexOf(m)]; cases.P.push({ type: 'point', member: m.id, dir: 'Z', P: -set.P * 1000, a: Math.min(m.len, Math.max(0, a)) });
      if (!Z.two) { const [hx, hy] = DIRS[f.q], M = set.P * 1000 * W / 2; cases.P.push({ type: 'node', node: m.i, F: [0, 0, 0, -hx * M, -hy * M, 0] }); }
    }
  }
  for (const l of G.landings) {
    const V = l.v1 - l.v0, D = l.D, area = V * D, own = Object.entries(l.beams).map(([side, k]) => [side, byKey.get(k)]).filter(([, b]) => b?.ms), beams = own.filter(([, b]) => b.kind === 'beam');
    const steel = sum((p) => p.group === l.group && !Object.values(l.beams).includes(p.key) && !/post|rod|brace|arm|strut/.test(p.key)) + (l.through && l.turn !== 'on' ? sum((p) => p.group !== l.group && p.key.startsWith(l.id) && /stiff|cover|edge/.test(p.key)) : 0);
    const dead = (steel + fillOf(l.id)) / area + finW(l.fin) + set.addLand / 1000, live = set.qLand / 1000; said.landings.push({ n: l.n, D, V, dead: dead * 1000, live: set.qLand });
    const spread = (b, w, x0, x1) => { for (const [i, m] of b.ms.entries()) { const a = Math.max(l0(b, i), x0), z = Math.min(l0(b, i) + m.len, x1), sh = (z - a) / m.len; if (sh > 0) { add(m, w * dead * sh); put('LL', m, 'Z', -w * live * sh); } } };
    if (!l.through) {
      const across = V >= D, whole = across ? V : D, other = across ? D : V, ns = Math.max(0, Math.ceil(whole / rec.land.stiffAt - 1e-9) - 1), sp = whole / (ns + 1);   // the deck runs from stiffener to stiffener; they from beam to beam; the last half bay each side goes to the beam there
      for (const [side, b] of beams) { const carries = across ? 'NF'.includes(side) : 'LR'.includes(side); if (carries) spread(b, other / 2 * (whole - sp) / Math.max(1, b.len - sp), sp / 2, b.len - sp / 2); else spread(b, sp / 2 * other / b.len, 0, b.len); }
      Object.assign(l, { bay: { across, sp, ns, span: other } });
    } else {   // on the stringers that run through: the pieces of this landing
      const over = lines.filter((q) => q.kind === 'stringer' && q.ms && (l.turn === 'on' ? q.key === l.beams.L || q.key === l.beams.R : (q.key === l.after + 'stringerLb' || q.key === l.after + 'stringerRb' || q.key === l.before + 'stringerLa' || q.key === l.before + 'stringerRa')));
      const w = area / Math.max(1, over.length) / D; for (const b of over) for (const [i, m] of b.ms.entries()) { const ends_ = [posOf(m.i), posOf(m.j)].map((p) => { const [hx, hy] = DIRS[l.q]; return (p[0] - l.o[0]) * hx + (p[1] - l.o[1]) * hy; }).sort((x, y) => x - y), sh = (Math.min(ends_[1], D) - Math.max(ends_[0], 0)) / ((ends_[1] - ends_[0]) || 1); void i; if (sh > 0) { add(m, w * dead * sh); put('LL', m, 'Z', -w * live * sh); } }
      Object.assign(l, { bay: { across: false, sp: rec.land.stiffAt, ns: 0, span: rec.width } });
    }
    for (const e of G.edges.filter((q) => q.of === l.id)) { const b = e.beam && byKey.get(e.beam); if (!b?.ms) continue; const L = Math.hypot(e.pts[1][0] - e.pts[0][0], e.pts[1][1] - e.pts[0][1]), w = gd * Math.min(1, L / b.len); for (const m of b.ms) if (b.kind === 'beam') add(m, w); }
    for (const [, b] of beams) { const m = b.ms.reduce((q, x, i) => (b.ts[i] <= b.len / 2 - 1 ? x : q), b.ms[0]), a = b.len / 2 - b.ts[b.ms.indexOf(m)]; cases.P.push({ type: 'point', member: m.id, dir: 'Z', P: -set.PLand * 1000, a: Math.min(m.len, Math.max(0, a)) }); }
  }
  function l0(b, i) { return b.ts[i]; }
  for (const [m, w] of uD) { put('D', m, 'Z', -w); }
  // the weight taken sideways: what lies on the steel and the steel itself
  const secs = new Map([...sections.values()].map((q) => [q.id, q]));
  for (const m of members) { if (m.material !== 'st') continue; const w = (uD.get(m) || 0) + secs.get(m.section).A * RHO * G_ACC; put('HX', m, 'X', w); put('HY', m, 'Y', w); }
  let wind = null;
  if (set.wind) {
    const top = G.landings.reduce((a, l) => Math.max(a, l.z), 0), zm = set.wind.foot + Math.max(top, ...G.flights.map((f) => f.z1)) / 1000; wind = windOf(set.wind, zm, 0);
    const p = wind.p / 1000, face = set.wind.face * 1000;   // N/mm2; mm of the guard's face over the steel
    for (const l of lines) {
      if (!l.ms) continue; const d = sub(l.b, l.a), L = l.len || 1, pr = profileOf(l.part.profileName), deep = pr.kind === 'PL' ? pr.b : pr.depth, wide = pr.kind === 'PL' ? pr.t : pr.width;
      for (const [k, i] of [['WX', 0], ['WY', 1]]) {
        const along = Math.abs(d[i]) / L, plumb = Math.abs(d[2]) / L; let w;
        if (l.kind === 'stringer') { const f = l.flight, across = f.q % 2 !== i; const solid = rec.tread.riser === 'closed' ? 1 : Math.min(1, (rec.tread.kind === 'pan' ? rec.tread.fill : rec.tread.kind === 'grating' ? rec.tread.barDepth : rec.tread.kind === 'folded' ? rec.tread.fold : rec.tread.t) / f.riser); w = across ? p * (deep + face * l.piece.da) : p * solid * rec.width * Math.abs(l.piece.dz) / (Z.two ? 2 : 1); }
        else if (l.kind === 'beam') w = along > 0.5 ? 0 : p * (deep + face);
        else w = p * (plumb > 0.5 ? Math.max(deep, wide) : deep) * Math.sqrt(Math.max(0, 1 - along * along));
        for (const m of l.ms) put(k, m, i ? 'Y' : 'X', w);
      }
    }
  }

  // ---- chains: stringers of one flight are one member from what carries them to what carries them ----
  const chainOf = (list, more) => { const segs = [], ns = []; let s0 = 0; for (const l of list) { l.ms.forEach((m, i) => { if (!ns.length) ns.push({ id: m.i, s: 0, held: l.heldAt.has(l.ts[i]) }); segs.push({ m, s0: s0 + l.ts[i], s1: s0 + l.ts[i] + m.len, line: l }); ns.push({ id: m.j, s: s0 + l.ts[i] + m.len, held: l.heldAt.has(l.ts[i + 1]) }); }); s0 += l.len; } return { segs, nodes: ns, len: s0, part: list[0].part, lines: list, ...more }; };
  const done = new Set();
  for (const f of G.flights) for (const side of Z.two ? ['L', 'R'] : ['C']) {
    const start = lines.find((l) => l.flight === f && l.side === side && l.first && l.ms); if (!start || done.has(start)) continue;
    const list = []; let cur = start;
    // on from piece to piece, and into the next flight where the stringers run through a landing
    while (cur && !done.has(cur)) { list.push(cur); done.add(cur); const end = cur.ids[cur.ids.length - 1]; cur = cur.relJ === PIN ? null : lines.find((l) => l.kind === 'stringer' && l.ms && !done.has(l) && l.ids[0] === end && l.side === side) || null; }
    chains.push(chainOf(list, { key: start.key, kind: 'stringer', name: start.name, flights: [...new Set(list.map((l) => l.flight.n))] }));
  }
  for (const l of lines) if (l.kind !== 'stringer' && l.ms) chains.push(chainOf([l], { key: l.key, kind: l.kind, name: l.name, land: l.land }));
  const model = {
    format: FORMAT, version: VERSION, name: 'stair', nodes: nodes.map((n) => ({ id: n.id, x: n.p[0], y: n.p[1], z: n.p[2] })),
    materials: [{ id: 'st', name: 'Steel', E: STEEL.E, G: STEEL.G, rho: STEEL.rho }, { id: 'no', name: 'No weight', E: STEEL.E, G: STEEL.G, rho: 0 }],
    sections: [...sections.values()], members: members.map(({ id, i, j, section, material, roll, rel }) => ({ id, i, j, section, material, roll, rel })),
    supports: [...supports].map(([n, fix]) => ({ node: n, fix })),
    cases: Object.entries(cases).map(([id, loads]) => ({ id, name: id, kind: id === 'D' ? 'dead' : 'other', selfWeight: id === 'D' ? 1 : 0, loads })), combos: [],
  };
  return { model, members, chains, holds, treads: treadLines, posOf, inv, loads: said, wind, why, weight: { D: totalOf(cases.D, members) + members.filter((m) => m.material === 'st').reduce((a, m) => a + secs.get(m.section).A * RHO * G_ACC * m.len, 0), L: totalOf([...cases.LF, ...cases.LL], members) } };
}
const totalOf = (loads, members) => { const len = new Map(members.map((m) => [m.id, m.len])); return loads.reduce((a, q) => a + (q.type === 'udl' ? Math.abs(q.w) * len.get(q.member) : 0), 0); };
