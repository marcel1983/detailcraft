// SPDX-License-Identifier: Apache-2.0
/**
 * rail-stair.js: the railings of a stair with turns, landings and storeys: what of its edges is guarded, what the posts stand on there, and the edge of the opening at the floors. Host-free. Millimetres.
 *
 *   RAIL              the entry of stair-more.js
 *   stretchesOf(G)  → [{ key, of, side, kind, open }] all stretches a choice can be made for, up the stair and then round the openings
 */
import { cleanRail, mirrorRail, railAt } from './rail-rec.js';
import { railRule } from './rail-rules.js';
import { makeRailing, freshRailing } from './rail-make.js';
import { checkRailing } from './rail-check.js';
import { sub, add, mul, dot, len, unit } from './rail-line.js';
import { inTheWay, throughRails, stepRoom } from './rail-free.js';
import { postStiffeners } from './rail-stiff.js';

const xy = (p) => [p[0], p[1]];
export const RAIL = { key: 'rail', clean: cleanRail, mirror: mirrorRail, make };

export function stretchesOf(G) {
  const out = G.edges.map((e) => ({ key: e.key, of: e.of, side: e.side, kind: e.kind, chain: e.chain, open: e.open }));
  if (G.rec.opening && !G.rec.opening.shaft) for (const s of G.storeys) for (const side of ['N', 'F', 'L', 'R']) out.push({ key: 'o' + s.n + side, of: 'o' + s.n, side, kind: 'slab', chain: null, open: true });
  return out;
}

/** The edges in the order they are walked round. At the landing at the top its far side goes on from its side as one line, or from its outer edge: two railings never end in one corner; closed all round there is no way off it. */
function topEdges(rail, G, kit) {
  let out = G.edges;
  for (const l of G.landings) {
    if (l.kind !== 'top') continue; const [far, side, outer] = ['far', 'side', 'outer'].map((k) => G.edges.find((e) => e.of === l.id && e.side === k)), on = (e) => !!e && railAt(rail, e.key, e.chain, e.open).kind !== 'none';
    if (!on(far) || !on(side)) continue; out = out.filter((e) => e !== far);
    if (on(outer)) kit.say('rail-top-closed', {}, true); else out.push({ ...far, chain: side.chain, was: far.chain, pts: far.pts.slice().reverse() });
  }
  return out;
}

function make(rec, G, kit) {
  const rail = rec.rail, ru = railRule(rec.rule), g = G.going, Z = G.Z, free = inTheWay(G, kit.prof); G.railing = freshRailing(); let central = false;
  const edges = topEdges(rail, G, kit);
  for (const chain of ['L', 'R']) {
    const legs = [];
    for (const e of edges.filter((q) => q.chain === chain)) {
      const opt = railAt(rail, e.key, e.was || chain, e.open), a = xy(e.pts[0]), b = xy(e.pts[e.pts.length - 1]), out = xy(e.out), leg = { key: e.key, kind: e.kind, side: chain, a, b, out, opt, solid: false, edgeIn: Z.two ? Z.sw : 0, slope: null };
      if (e.kind === 'flight') {
        const f = G.flights.find((q) => q.id === e.of), lo = f.lo > 1 ? f.lo : 0, E = (f.risers - 1) * g, h = G.half * (e.side === 'L' ? 1 : -1); void h;
        if (!Z.two && opt.kind === 'guard') { central = true; opt.kind = 'none'; }
        leg.slope = { t0: lo - g, z0: rec.z + f.z0, t1: lo + E, z1: rec.z + f.z1 }; leg.floor = !f.below; leg.over = f.topV ?? 0; leg.steps = { t: lo, g, n: f.risers, z0: rec.z + f.z0, r: f.riser }; leg.wide = Z.sw; leg.flat = Z.kind === 'PL' || Z.kind === 'RHS' || (Z.kind === 'C' && rec.toes === 'in'); leg.tube = Z.kind === 'RHS';
        leg.foot = (t) => {   // past the stringer's end there is nothing of it: the landing's beam is the next leg's to give
          const x = t - lo, q = f.pieces.find((p) => p.side === e.side && x >= p.from - 0.5 && x <= p.to + 0.5) || f.pieces.filter((p) => p.side === e.side).sort((p, r) => Math.min(Math.abs(p.from - x), Math.abs(p.to - x)) - Math.min(Math.abs(r.from - x), Math.abs(r.to - x)))[0]; if (!q || x < q.from - 0.5 || x > q.to + 0.5) { const l = q && G.landings.find((v) => v.id === (x > q.to ? f.above : f.below)), p = l && add(a, mul(unit(sub(b, a)), t)); return l ? beamUnder(l, sub(p, mul(out, opt.fix === 'top' ? (Z.two ? Z.sw : 0) / 2 : 0)), opt, out, p) : null; } const c = Math.abs(q.da), k = q.dz / q.da; const l = opt.fix === 'top' && rec.land.deck === 'plate' && Math.abs(k) < 1e-6 && G.landings.find((v) => (v.id === f.above || v.id === f.below) && v.through && v.turn !== 'on'), at = l && add(a, mul(unit(sub(b, a)), t)), on = l && deckUnder(l, at, out); if (on) return { z: rec.z + l.steelTop, key: on, deep: Z.sd, slope: 0 };   // the deck reaches over the level piece
          return { z: rec.z + q.z0 + (x - q.a0) * k + Z.sd / 2 / c, key: q.key, deep: Z.sd / c, slope: Math.abs(k) > 1e-6 ? k : 0 }; };
        leg.top = (t) => leg.foot(t)?.z;
        const own = f.pieces.filter((p) => p.side === e.side), zf = f.below ? -Infinity : rec.z + f.z0;
        const B = rail.plate, eb = Math.max(1.5 * B.d, 20), room = opt.fix === 'plate' ? stepRoom(kit, G, f) : null;
        leg.holds = (t, w, h2) => { const m = leg.foot(t); if (!m) return false; const zc = m.z - m.deep / 2; return [-w, w].every((d) => { const x = t - lo + d, q = own.find((p) => x >= p.from && x <= p.to), k = q && leg.foot(t + d); return k && zc + h2 <= k.z + 1 && zc - h2 >= Math.max(k.z - k.deep, zf) - 1; }) && [-1, 1].every((i) => [-1, 1].every((j) => room(t - lo + i * (B.w / 2 - eb), zc - rec.z + j * (B.h / 2 - eb), 0.9 * B.d + 2))); };   // a plate w and h2 to each side of the stringer's middle is on it, its bolts clear of the treads
      } else {
        const l = G.landings.find((q) => q.id === e.of), p = kit.prof(rec.land.beam), isRun = l.through && e.beam !== l.beams.F && e.side !== 'near', deep = isRun ? Z.sd : p ? (p.kind === 'PL' ? p.b : p.depth) : 200, plate = rec.land.deck === 'plate' && !(l.through && l.turn === 'on');
        leg.z = rec.z + l.z; leg.wide = isRun ? Z.sw : p ? (p.kind === 'PL' ? p.t : p.width) : 60; leg.flat = isRun ? Z.kind === 'PL' || Z.kind === 'RHS' || (Z.kind === 'C' && rec.toes === 'in') : p?.kind === 'PL' || p?.kind === 'RHS' || (p?.kind === 'C' && !l.through); leg.tube = isRun ? Z.kind === 'RHS' : p?.kind === 'RHS';
        if (l.through && l.turn === 'on') leg.over0 = rec.up;
        leg.holds = (t, w) => t - w >= 0 && t + w <= len(sub(b, a));
        leg.foot = (t) => { const at = add(a, mul(unit(sub(b, a)), t)), key = e.beam && kit.part(e.beam) ? e.beam : runs(l, at); if (!key) return null; const top = opt.fix === 'top' && plate && deckUnder(l, at, out); return { z: rec.z + (top ? l.steelTop : l.beamTop), key: top || key, deep, slope: 0 }; };
      }
      legs.push(leg);
    }
    makeRailing(kit, G, legs, ru, { free });
  }
  if (central) kit.say('rail-central', {}, true);
  if (rec.land.deck !== 'plate') { const on = new Set(G.landings.filter((l) => !(l.through && l.turn === 'on')).flatMap((l) => Object.values(l.beams || {}))), n = G.welds.filter((w) => w.where === 'rail post to stair' && on.has(w.between[0]) && !(rail.fix !== 'top')).length; if (n) kit.say(rec.land.deck === 'pan' ? 'rail-in-pan' : 'rail-in-grating', { n }); }   // i18n-ignore
  if (rec.opening && !rec.opening.shaft) for (const s of G.storeys) round(s);
  postStiffeners(kit, G, rail); throughRails(kit, G); wrap(kit, G, ru);

  /** Where the stringers of the flights run through a landing: the one under this place. */
  function runs(l, at) { for (const q of G.lines.stringers) { const p = kit.part(q.key), d = sub(xy(p.end), xy(p.start)), L = len(d), t = dot(sub(at, xy(p.start)), d) / L; if ([l.after, l.before].includes(q.flight) && t > -80 && t < L + 80 && Math.abs((at[0] - p.start[0]) * d[1] - (at[1] - p.start[1]) * d[0]) / L < Z.sw + 5) return q.key; } return null; }
  /** Past the end of a flight's stringer: the beam of the landing's frame that is under a place, with the deck on it. */
  function beamUnder(l, at, opt, out, edge) {
    for (const key of new Set(Object.values(l.beams || {}))) {
      const q = key && kit.part(key), pr = q && kit.prof(q.profileName); if (!q || Math.abs(q.start[2] - q.end[2]) > 1) continue; const d = sub(xy(q.end), xy(q.start)), L = len(d), w = sub(at, xy(q.start)), t = dot(w, d) / L; const half = (pr.kind === 'PL' ? pr.t : pr.width) / 2; if (t < -half - 1 || t > L + half + 1 || Math.abs(w[0] * d[1] - w[1] * d[0]) / L > half + 1) continue;
      const deep = pr.kind === 'PL' ? pr.b : pr.depth, deck = opt.fix === 'top' && rec.land.deck === 'plate' && deckUnder(l, edge, out); return { z: rec.z + (deck ? l.steelTop : q.start[2] - rec.z + deep / 2), key: deck || key, deep, slope: 0 };
    }
    return null;
  }
  function deckUnder(l, at, out) { const p = sub(at, mul(out, 40)); for (const q of G.parts) if (q.key.startsWith(l.id + 'cover')) { const m = mul(add(xy(q.start), xy(q.end)), 0.5), d = unit(sub(xy(q.end), xy(q.start))), w = kit.prof(q.profileName)?.b || 0, r = sub(p, m); if (Math.abs(dot(r, d)) < q.length / 2 + 45 && Math.abs(r[0] * d[1] - r[1] * d[0]) < w / 2 + 45) return q.key; } return null; }

  // ---- round the opening at a floor: four sides, less where the stair comes up or its landing stands against the slab ----
  function round(s) {
    const o = rec.opening, zf = rec.z + s.z1, C = [[o.a, o.c], [o.a + o.l, o.c], [o.a + o.l, o.c + o.w], [o.a, o.c + o.w]], SIDE = [['R', 0, 1, [0, 1]], ['F', 1, 2, [-1, 0]], ['L', 2, 3, [0, -1]], ['N', 3, 0, [1, 0]]];
    const free = []; const top = G.landings.find((l) => l.kind !== 'mid' && l.storey === s.n), last = G.flights.filter((f) => f.storey === s.n || (top && f.id === top.after)).pop();
    const world = (p) => xy(kit.W(p, 0));
    if (top) { for (const l of G.edges.filter((e) => e.of === top.id)) free.push([xy(l.pts[0]), xy(l.pts[1])]); } else if (last) { const L = G.edges.find((e) => e.key === last.id + 'L'), R = G.edges.find((e) => e.key === last.id + 'R'); if (L && R) free.push([xy(L.pts[L.pts.length - 1]), xy(R.pts[R.pts.length - 1])]); }
    for (const f of G.flights) if (!f.below && Math.abs(f.z0 - s.z1) < 1) { const L = G.edges.find((e) => e.key === f.id + 'L'), R = G.edges.find((e) => e.key === f.id + 'R'); if (L && R) free.push([xy(L.pts[0]), xy(R.pts[0])]); }   // the next storey's flight starts on this floor
    const legs = [], told = []; let whole = true;
    for (const [side, i, j, out] of SIDE) {
      const key = 'o' + s.n + side, opt = railAt(rail, key, null), a = world(C[i]), b = world(C[j]), d = unit(sub(b, a)), L = len(sub(b, a)), n = xy(kit.vec([...out, 0])); let spans = [[0, L]];
      if (opt.kind === 'none') { whole = false; continue; }
      for (const [p, q] of free) { const u = [dot(sub(p, a), d), dot(sub(q, a), d)].sort((x, y) => x - y), w = [dot(sub(p, a), n), dot(sub(q, a), n)]; if (u[1] - u[0] < 200 || Math.max(...w) > 400 || Math.min(...w) < -400) continue; spans = spans.flatMap(([x, y]) => [[x, Math.min(y, u[0])], [Math.max(x, u[1]), y]]).filter(([x, y]) => y - x > 250); told.push(side); whole = false; }
      for (const [x, y] of spans) legs.push({ key, kind: 'slab', side: null, a: add(a, mul(d, x)), b: add(a, mul(d, y)), out: n, opt: { ...opt, kind: opt.kind === 'wall' ? 'none' : opt.kind }, solid: true, z: zf, slope: null, wide: Infinity, foot: () => ({ z: zf, key: null, deep: o.slab, slope: 0 }) });
    }
    if (!legs.length) return; if (told.length) kit.say('rail-hole-free', { n: s.n });
    // begin after the gap where the stair comes in
    if (!whole) { const k = legs.findIndex((l, i) => len(sub(legs[(i + legs.length - 1) % legs.length].b, l.a)) > 30); if (k > 0) legs.push(...legs.splice(0, k)); }
    makeRailing(kit, G, legs, ru, { ring: whole });
  }
}

/** The checks, as rows and, where one fails or was not worked out, as something to say. Also for a railing by itself. */
export function wrap(kit, G, ru) {
  const q = G.railing; if (!q) return; shorts(kit, G); q.rule = ru; q.checks = checkRailing(q, ru);
  for (const c of q.checks) if (c.ok === false) kit.say(`rail-${c.key}`, { at: c.at, v: c.have, min: c.min === null ? null : Math.round(c.min), max: c.max === null ? null : Math.floor(c.max), ...(c.up !== undefined ? { up: c.up } : {}) });
  if (q.cable) kit.say('rail-cable', { n: q.cable.n, kn: Math.round(q.cable.n * q.cable.kn * 10) / 10 });
}

/** A piece of rail too short to be held and welded: told, with where it is. */
function shorts(kit, G) {
  const least = {};
  for (const p of G.parts) {
    const at = /^r(.+?)(?:top|mid|low|hand)\d+$/.exec(p.key)?.[1]; if (!at || p.line || p.bought) continue;
    const L = len(sub(p.end, p.start)) - ['start', 'end'].reduce((a, e) => a + (p.saddles?.[e]?.d || 0) / 2, 0); if (L < 15) least[at] = Math.min(least[at] ?? Infinity, L);
  }
  for (const [at, v] of Object.entries(least)) kit.say('rail-short', { at, v: Math.max(0, Math.round(v)) });
}
