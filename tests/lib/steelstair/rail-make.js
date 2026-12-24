// SPDX-License-Identifier: Apache-2.0
/**
 * rail-make.js: a railing as steel along the legs it is given (rail-line.js): posts and what fixes them, top rail, middle or lowest rails, bars, panels, cables, toe plates, handrail with its brackets,
 * extensions and returns, splices, caps, vent holes. Host-free. Millimetres, model coordinates. Starting sizes, not design.
 *
 *   makeRailing(kit, G, legs, rail, ru, o) → adds to kit and to G.railing
 *     leg = as in rail-line.js, with opt (railAt), foot(t) → { z (the top of what a post stands on), key (that part, or null: concrete), wide (its width), flat (its outer face is one flat face), deep (its depth, plumb), slope } or null
 *     ru = railRule(); o = { going, wallOut (the wall's face, from the edge), first, last (the run starts, ends at a floor with no landing of the stair) }
 *   G.railing = { runs: [{ strip, legs, h, top, lifts, posts, bars, panels, cables, foot, side, closed }] (what rail-check.js looks at), groups: [{ group, main, of, kind }], hands: [{ strip, h, size, off, wall, need, clear }], clips, vents, cable }
 * Keys: r<stretch><what><n>; an assembly's main piece is its top rail. A post at a corner belongs to the piece that arrives there.
 */
import { runsOfLegs, linesOf, sub, add, mul, dot, len, unit } from './rail-line.js';
import { tools, frameOf } from './rail-tube.js';
import { PANELS } from './rail-rec.js';
import { filletOf } from './stair-kit.js';
import { box as blockOf } from './rail-free.js';

// i18n-ignore: part roles: written into marks, cut list, NC, IFC and matched by name
const ROLE = { top: 'Top rail', mid: 'Middle rail', low: 'Bottom rail', post: 'Rail post', bar: 'Baluster', cap: 'Rail end cap', plate: 'Rail infill plate', mesh: 'Rail mesh panel', glass: 'Rail glass panel', cable: 'Rail cable', toe: 'Toe plate', hand: 'Handrail', arm: 'Handrail bracket', wallPlate: 'Handrail wall plate', base: 'Rail base plate', side: 'Rail side plate', sleeve: 'Rail post sleeve', splice: 'Rail splice sleeve' };
const over = (d) => Math.ceil((1.9 * d + 3) / 5) * 5;   // what an anchor stands over its plate: washer, nut and some thread
const SPLICE = 150, r2 = (v) => Math.round(v * 100) / 100;
export const freshRailing = () => ({ runs: [], groups: [], hands: [], clips: 0, vents: 0, cable: null });

export function makeRailing(kit, G, legs, ru, o = {}) {
  const tubes = legs[0]?.opt.mat || kit.rec.tubeMaterial; const plain = kit.rec.material; kit = { ...kit, mat: (p) => (p && (p.kind === 'RHS' || p.kind === 'CHS') && !/^ROD/i.test(p.name) ? tubes : plain) };
  const T = tools(kit), out = (G.railing ||= freshRailing()), count = new Map();
  const key = (leg, what) => { const k = 'r' + leg.key + what, n = (count.get(k) || 0) + 1; count.set(k, n); return k + n; }, group = () => 'rail-' + (out.groups.length + 1);
  const mount = (l) => (l.solid ? 'slab' + l.opt.slab : l.opt.fix), solid = legs.filter((l) => l.opt.kind !== 'none');
  for (const run of runsOfLegs(solid, (p, q) => p.opt.kind === q.opt.kind && (p.opt.kind === 'wall' || mount(p) === mount(q) || p.opt.fix === q.opt.fix && !p.solid === !q.solid))) { if (run[0].opt.kind === 'wall') wall(run); else guard(run); }

  // ================ a guard ================
  function guard(run) {
    const ring = !!o.ring && run.length === legs.length;
    const R = run[0].opt, top = T.size(R.top), mid = T.size(R.mid), post = T.size(R.post); if (!top || !mid || !post) return;
    for (const [q, n] of [[top, R.top], [mid, R.mid]]) if (!['CHS', 'RHS'].includes(q.kind)) { kit.say('rail-section', { name: n }, true); return; }
    if (!['CHS', 'RHS', 'PL'].includes(post.kind)) { kit.say('rail-post-section', { name: R.post }, true); return; }
    if (post.kind === 'RHS' && (top.round || mid.round)) { kit.say('rail-round-square', {}, true); return; }
    if (post.round && !(top.round && mid.round)) { kit.say('rail-square-round', {}, true); return; }
    if (post.round && mid.d > post.d + 0.1) kit.say('rail-cope', { d: r2(mid.d), on: r2(post.d) });
    const wide = Math.min(...run.map((l) => l.wide || Infinity)), h = R.h || ru.guard || 1067, base = run[0].solid;
    const inset = R.inset >= 0 && (base || R.fix === 'top') ? R.inset : base ? (R.slab === 'base' ? R.base.b / 2 + 25 : 100) : R.fix === 'face' ? -post.w / 2 : R.fix === 'plate' ? -(post.w / 2 + R.plate.t) : (Number.isFinite(wide) ? wide / 2 : post.w / 2);
    const footWeld = (on) => Math.max(filletOf(post.p, on), R.weld || 0);
    let turn = R.turn, kink = R.kink; const flat = run.some((l) => PANELS.includes(l.opt.infill) || l.opt.infill === 'cable');
    const headOf = (l) => unit(sub(l.b, l.a)), bends = run.slice(1).filter((l, i) => dot(headOf(l), headOf(run[i])) < 0.999), outer = run.slice(1).some((l, i) => dot(run[i].out, headOf(l)) < -0.02);
    if (!base && turn === 'post' && bends.length && (R.fix === 'plate' || (R.fix === 'face' && outer))) {   // outside the steel there is nothing at a corner to fix a post to
      if (flat) { kit.say('rail-corner-panel', { at: run[0].key }, true); return; }
      kit.say('rail-corner-out', {}); turn = 'miter';
    }
    if (flat && turn !== 'post' && run.length > 1) { kit.say('rail-panel-turn', {}); turn = 'post'; }
    if (!top.round) { if (turn === 'elbow') { kit.say('rail-elbow-square', {}); turn = 'miter'; } if (kink === 'elbow') { kit.say('rail-elbow-square', {}); kink = 'miter'; } }
    if (!ru.guard && !R.h) kit.say('rail-no-rule', { v: h });
    if (!base && R.fix !== 'top') { const bad = run.find((l) => !l.flat); if (bad) { kit.say('rail-open-face', { at: bad.key }, true); return; } }
    if (!base && R.fix === 'plate' && run.some((l) => l.tube)) { kit.say('rail-blind-bolt', {}, true); return; }
    if (!base && R.fix === 'top' && Number.isFinite(wide) && post.w > wide + 0.5) kit.say('rail-narrow', { v: r2(post.w), on: r2(wide) });
    const strips = linesOf(run, { inset: () => inset, turn, kink, r: R.r, d: Math.max(top.d, top.w), near: post.w / 2 + 50, ring, say: kit.say });
    if (!strips.length) { kit.say('rail-no-line', { at: run[0].key }, true); return; }
    if (!base && strips.length > 1 && (R.fix === 'plate' || (R.fix === 'face' && outer))) { kit.say('rail-corner-plate', { at: strips[1].legAt(0).leg.key }, true); return; }
    let carry = null, first0 = null, toe0 = null, toeEnd = null; const toeWeld = (a, b, O) => { if (a && b) kit.weld({ between: [a, b], size: filletOf({ t: O.toeT }, { t: O.toeT }), length: O.toe, where: 'toe plate to toe plate' }); };   // i18n-ignore
    if (ring && strips[0].start === 'post') {   // it ends where it begins: the first corner's post is there before the first rail, and is the last one's too
      const st = strips[0], q = st.at(0), leg = st.legAt(0).leg, turn = Math.atan2(q.head[1], q.head[0]), P = { S: 0, p: q.p.slice(0, 2), turn, key: key(leg, 'post'), g: { name: group(), main: 'r' + leg.key + 'top1', top: [] } }, F = footOf(st, 0, P.p, leg), zr = q.p[2] + h + 5;
      if (F) { P.z0 = stand(P, F, zr, null, leg, P.g, q).z0; P.z1 = zr; T.cap({ key: key(leg, 'cap'), group: P.g.name, sec: R.post, p: [...P.p, zr], n: [0, 0, 1], attach: P.key }); carry = first0 = P; }
    }
    strips.forEach((st, i) => { carry = strip(st, strips[i + 1], carry, i === strips.length - 1 ? first0 : null); });
    if (ring && R.hand === 'front') kit.say('rail-ring-hand', {}); else if (R.hand === 'front') hand(run, inset, post.w / 2, false, R, strips.into);

    function strip(st, next, first, closing) {
      const lift = h - top.d / 2, face = post.d / 2, em = Math.max(face + 12, 30), infillAt = (S) => st.legAt(S).leg.opt.infill, any = (k) => st.legs.some((q) => q.leg.opt.infill === k), cosOf = (S) => Math.hypot(st.at(S).dir[0], st.at(S).dir[1]);
      if (first && st.end === 'post' && st.len < post.w + 25) { kit.say('rail-post-clash', { v: Math.round(st.len), at: st.legAt(0).leg.key }, true); }
      // ---- where the posts stand ----
      // a bolted side plate needs the steel behind all of it: at the end of a flight the post stands further in
      const seat = (S, way) => { if (base || R.fix !== 'plate') return S; for (let x = S, n = 0; n < 60 && x > 0 && x < st.len; n++, x += 10 * way) { const q = st.legAt(x); if (!q.leg.holds || q.leg.holds(q.t, R.plate.w / 2, R.plate.h / 2)) return x; } return S; };
      const S0 = first ? 0 : seat(em, 1), S1 = st.end === 'post' ? st.len : Math.max(S0 + 1, seat(st.len - em, -1)), fixed = [S0];
      const clear = !base && R.fix === 'plate' ? R.plate.w / 2 - inset + 15 : Math.max(face + 40, base && R.slab === 'base' ? R.base.b + 5 : 0), walls = st.corners.map((c) => [c.S - c.t - clear, c.S + c.t + clear]);
      walls.forEach(([a, b], i) => { const before = i ? walls[i - 1][1] : S0, after = i + 1 < walls.length ? walls[i + 1][0] : S1; if (a - before > 60) fixed.push(a); if (after - b > 60 || (i + 1 < walls.length && walls[i + 1][0] - b > 300)) fixed.push(b); });
      for (const k of st.kinks) if (infillAt(k.S - 1) === 'cable' || infillAt(k.S + 1) === 'cable') fixed.push(k.S);   // a cable is straight from post to post
      for (const q of st.legs) if (q.leg.opt.toe > 0 && q.leg.kind === 'landing') for (const [e, w] of [[q.S0, 1], [q.S0 + len(sub(q.leg.b, q.leg.a)), -1]]) { const x = Array.from({ length: 25 }, (_, i) => e + w * (60 + 10 * i)).find((v) => st.clear(v, face + 40)); if (x > S0 + 150 && x < S1 - 150) fixed.push(x); }   // a post at each end of a toe plate that ends where a flight begins
      fixed.push(S1); fixed.sort((a, b) => a - b);
      const at = [fixed[0]];
      for (let i = 1; i < fixed.length; i++) {
        const a = fixed[i - 1], b = fixed[i], every = Math.min(...st.legs.filter((q) => q.S0 < b && q.S0 + len(sub(q.leg.b, q.leg.a)) > a).map((q) => q.leg.opt.every), R.every), over = walls.some(([p, q]) => p >= a - 1 && q <= b + 1), n = over ? 1 : Math.max(1, Math.ceil((b - a) / every - 1e-6));
        for (let k = 1; k <= n; k++) at.push(a + (b - a) * k / n);
      }
      if (at.length > 1 && at[at.length - 1] - at[at.length - 2] < 40 && at.length > 2) at.splice(at.length - 2, 1);
      const stations = at.map((S, i) => { if ((i === 0 && first) || (i === at.length - 1 && st.end === 'post')) return S; const k = st.kinks.find((q) => Math.abs(S - q.S) < q.t + face + 30); if (!k) return S; const by = k.t + face + (infillAt(k.S - 1) === 'cable' || infillAt(k.S + 1) === 'cable' ? 10 : 30); if (Math.abs(S - k.S) >= by) return S; const up = S >= k.S ? k.S + by : k.S - by, other = S >= k.S ? k.S - by : k.S + by; const ok = (x) => x > 0 && x < st.len - 1 && st.clear(x, face); return ok(up) ? up : ok(other) || !(up > 0 && up < st.len - 1) ? other : up; });
      if (!base && R.fix === 'plate') stations.forEach((S, i) => { const ok = (x) => { const q = st.legAt(x); return x > 20 && x < st.len - 20 && st.clear(x, face + 10) && (!q.leg.holds || q.leg.holds(q.t, R.plate.w / 2, R.plate.h / 2)); }; for (let d = 0; d <= 400; d += 10) { const x = [S - d, S + d].find(ok); if (x !== undefined) { stations[i] = x; return; } } kit.say('rail-no-foot', { at: st.legAt(S).leg.key }, true); });
      if (!base) stations.forEach((S, i) => {   // on steel, and wholly on one piece of it: not over the gap at a stringer's end
        const last = i === stations.length - 1; if ((i === 0 && first) || (last && (st.end === 'post' || closing)) || stands(st, S) === 2) return; let least = stands(st, S) ? S : null;
        for (let d = 5; d <= 300; d += 5) for (const x of [S + d, S - d]) { if (x < 20 || x > st.len - 20 || (i > 0 && x - stations[i - 1] < 60) || (!last && stations[i + 1] - x < 60) || !st.clear(x, face + 10)) continue; const q = stands(st, x); if (q === 2) { stations[i] = x; return; } if (q && least === null) least = x; }
        if (least !== null) stations[i] = least;
      });
      if (!base && o.free?.any) stations.forEach((S, i) => {   // clear of the stair's joints and of what holds its landings
        const last = i === stations.length - 1, corner = last && st.end === 'post'; if (i === 0 && first) return;
        if (!taken(st, S)) return; if (!corner) for (let d = 10; d <= 400; d += 10) { const x = [S + d, S - d].find((v) => v > 20 && v < st.len - 20 && (i === 0 || v - stations[i - 1] > 150) && (last || stations[i + 1] - v > 150) && st.clear(v, face + 10) && (R.fix !== 'plate' || !st.legAt(v).leg.holds || st.legAt(v).leg.holds(st.legAt(v).t, R.plate.w / 2, R.plate.h / 2)) && !taken(st, v)); if (x !== undefined) { stations[i] = x; return; } }
        kit.say('rail-post-hit', { at: st.legAt(S).leg.key });
      });
      // ---- where it is cut into shop pieces ----
      const cuts = []; { let from = 0; const cand = []; for (let i = 0; i + 1 < stations.length; i++) { const x = stations[i] + face + SPLICE; if (x < stations[i + 1] - face - 60 && st.clear(x, 60) && !cand.includes(x)) cand.push(x); } for (;;) { const rest = lengthOf(st, from, st.len); const fits = (a, b) => !R.wide || wideOf([0, h].flatMap((z) => st.cut(a, b).map((v) => add(v.p, [0, 0, z])))) <= R.wide + 1; if (rest <= R.piece + 1 && fits(from, st.len)) break; const ok = cand.filter((x) => x > from + 300 && lengthOf(st, from, x) <= R.piece + 1 && fits(from, x)), x = ok[ok.length - 1]; if (!x) { if (rest > R.piece + 1) kit.say('rail-piece', { v: Math.round(rest), max: R.piece }); else kit.say('rail-wide', { at: st.legAt(from + 1).leg.key, max: R.wide }); break; } cuts.push(x); from = x; } }
      // ---- bars: where they stand between two posts, and the cuts moved between two of them ----
      const gapMax = R.gap || Math.min(ru.opening ? ru.opening - 1.6 : 100, 100), bays = [], bars = [];
      for (let i = 0; i + 1 < stations.length; i++) {
        const a = stations[i], b = stations[i + 1], bay = { a, b, cut: null, infill: infillAt((a + b) / 2), opt: st.legAt((a + b) / 2).leg.opt, bars: [] }; bays.push(bay);
        const c = cuts.findIndex((x) => x > a && x < b);
        if (bay.infill === 'bars') {
          const s = T.size(bay.opt.bar); if (!s) continue; const g = Math.min(bay.opt.gap || gapMax, 600), clear = b - a - 2 * face, n = Math.max(0, Math.ceil((clear - g) / (g + s.d) - 1e-9)), gap = (clear - n * s.d) / (n + 1);
          for (let k = 1; k <= n; k++) bay.bars.push(a + face + k * gap + (k - 0.5) * s.d); bay.size = s;
          if (c >= 0) { const mids = Array.from({ length: n + 1 }, (_, k) => a + face + (k + 0.5) * gap + k * s.d).filter((x) => st.clear(x, 60)); if (mids.length) cuts[c] = mids.reduce((p, q) => (Math.abs(q - cuts[c]) < Math.abs(p - cuts[c]) ? q : p)); }
          bars.push(...bay.bars.map((S) => ({ S, d: s.d })));
        }
        if (c >= 0) bay.cut = cuts[c];
      }
      // ---- the pieces: a group from cut to cut, its main piece the top rail ----
      const leg0 = st.legAt(1).leg, groups = [0, ...cuts].map((from, i) => ({ from, to: cuts[i] ?? st.len, name: group(), main: null, leg: st.legAt(from + 1).leg, ...(out.groups.push({ group: '', main: null, of: '', kind: 'guard' }), {}), at: out.groups.length - 1 })), of = (S) => groups.find((q, i) => S <= q.to + 1e-6 || i === groups.length - 1);
      groups.forEach((g) => { g.name = 'rail-' + (g.at + 1); });
      const raise = (pts, z) => pts.map((v) => ({ ...v, p: [v.p[0], v.p[1], v.p[2] + z] })), refOf = (q) => ({ post: { p: [...q.p, 0], size: post, turn: q.turn } });
      const joinTop = (a, b) => first && a === 0 ? refOf(first) : null, lastPost = { p: st.at(st.len).p.slice(0, 2), turn: Math.atan2(st.at(st.len).head[1], st.at(st.len).head[0]) };
      groups.forEach((g, i) => {
        const pts = raise(st.cut(g.from, g.to), lift), leg = g.leg, ends = { start: i ? null : joinTop(0), end: i === groups.length - 1 && st.end === 'post' ? refOf(lastPost) : null };
        const keys = T.rail({ key: () => key(leg, 'top'), group: g.name, role: ROLE.top, sec: R.top, pts, ends }); g.main = keys[0]; g.top = keys; Object.assign(out.groups[g.at], { group: g.name, main: g.main, of: leg.key, S: [g.from, g.to], strip: out.runs.length }); if (!g.main) return;
        if (i) splice(groups[i - 1].top, g, pts[0].p, st.at(g.from).dir, R.top, top); vent(keys, top, [!i && !!first, i === groups.length - 1 && st.end === 'post'], true);
        if (!i && !first) capAt(keys[0], pts[0].p, mul(st.at(0).dir, -1), R.top, g, leg); if (i === groups.length - 1 && st.end !== 'post') capAt(keys[keys.length - 1], pts[pts.length - 1].p, st.at(st.len).dir, R.top, g, leg);
        if (first && !i) kit.weld({ between: [first.key, keys[0]], size: filletOf(post.p, top.p), length: round(top), allRound: true, where: 'rail to corner post' });   // i18n-ignore
      });
      // ---- the posts ----
      const posts = stations.map((S, i) => {
        if (first && i === 0) return { ...first, S: 0 };
        if (closing && i === stations.length - 1) { const g = of(S); if (g.top.length) kit.weld({ between: [closing.key, g.top[g.top.length - 1]], size: filletOf(post.p, top.p), length: round(top), allRound: true, where: 'rail to corner post' }); return { ...closing, S }; }   // i18n-ignore
        const q = st.at(S), leg = st.legAt(S).leg, corner = i === stations.length - 1 && st.end === 'post', g = of(S), turn = Math.atan2(q.head[1], q.head[0]), P = { S, p: q.p.slice(0, 2), turn, key: key(leg, 'post'), g };
        const F = footOf(st, S, P.p, leg), headZ = q.p[2] + lift; if (!F) { kit.say('rail-no-foot', { at: leg.key }, true); return { ...P, key: null }; }
        const zr = corner && next ? Math.max(headZ, next.V[0].p[2] + lift) + top.d / 2 + 5 : headZ;
        const made = stand(P, F, zr, corner ? null : { p: [...P.p, headZ], dir: q.dir, size: top }, leg, g, q);
        P.z0 = made.z0; P.z1 = zr;
        if (corner) { T.cap({ key: key(leg, 'cap'), group: g.name, sec: R.post, p: [...P.p, zr], n: [0, 0, 1], attach: P.key }); if (g.top.length) kit.weld({ between: [P.key, g.top[g.top.length - 1]], size: filletOf(post.p, top.p), length: round(top), allRound: true, where: 'rail to corner post' }); }   // i18n-ignore
        else kit.weld({ between: [topAt(g, S, st), P.key], size: filletOf(post.p, top.p), length: round(post), allRound: true, where: 'post to rail' });   // i18n-ignore
        return P;
      });
      // ---- between the posts ----
      const hasSlope = st.legs.filter((q) => q.leg.over !== undefined), over = Math.max(-1e9, ...hasSlope.map((q) => q.leg.over)), lift0 = st.kinks.length || over > -1e8 ? 0 : st.raise, steep = Math.min(1, ...st.legs.filter((q) => q.leg.slope).map((q) => { const s = q.leg.slope; return (s.t1 - s.t0) / Math.hypot(s.t1 - s.t0, s.z1 - s.z0); }));
      const low = Math.max(R.foot, over > -1e8 ? over + 15 : 0) - lift0, lowC = Math.max(R.foot + mid.d / 2, over > -1e8 ? over + 15 + mid.d / 2 / steep : 0) - lift0, panels = [], cables = [], lifts = new Set([lift]);
      bays.forEach((bay, i) => {
        const a = posts[i], b = posts[i + 1], O = bay.opt, heights = bay.infill === 'bars' ? [lowC] : bay.infill === 'rails' ? middles(O.midN) : []; if (!a.key || !b.key) return;
        const parts = bay.cut ? [[bay.a, bay.cut], [bay.cut, bay.b]] : [[bay.a, bay.b]];
        heights.forEach((z) => { lifts.add(z); let before = null; parts.forEach(([p, q], k) => {
          const g = k ? of(bay.b) : of((p + q) / 2), leg = st.legAt(p + 1).leg, keys = T.rail({ key: () => key(leg, bay.infill === 'bars' ? 'low' : 'mid'), group: g.name, role: bay.infill === 'bars' ? ROLE.low : ROLE.mid, sec: R.mid, pts: raise(st.cut(p, q), z), ends: { start: k ? null : refOf(a), end: k === parts.length - 1 ? refOf(b) : null }, attach: g.main });
          for (const kk of keys.slice(1)) { const t = kit.part(kk); if (t) t.attachTo = keys[0]; }
          const w = (P, kk) => kk && kit.weld({ between: [P.key, kk], size: filletOf(post.p, mid.p), length: round(mid), allRound: true, where: 'rail to post' });   // i18n-ignore
          if (!k) w(a, keys[0]); if (k === parts.length - 1) w(b, keys[keys.length - 1]);
          if (before) splice(before, { name: g.name, main: keys[0], leg }, add(st.at(p).p, [0, 0, z]), st.at(p).dir, R.mid, mid); before = keys; bay.low ||= []; bay.low.push([p, q, keys]); vent(keys, mid, [!k, k === parts.length - 1], false);
        }); });
        if (bay.infill === 'bars') for (const S of bay.bars) {
          const q = st.at(S), leg = st.legAt(S).leg, g = of(S), up = unit(sub([0, 0, 1], mul(q.dir, q.dir[2]))), under = add([q.p[0], q.p[1], q.p[2] + lowC], mul(up, mid.d / 2)), zt = q.p[2] + lift - top.d / 2, B = key(leg, 'bar'), on = bay.low?.find(([p, e]) => S >= p && S <= e)?.[2];
          T.upright({ key: B, group: g.name, role: ROLE.bar, sec: O.bar, at: q.p.slice(0, 2), z0: under[2], z1: zt, heading: Math.atan2(q.head[1], q.head[0]), head: { p: [q.p[0], q.p[1], q.p[2] + lift], dir: q.dir, size: top }, foot: { n: mul(up, -1), p: under }, attach: g.main, type: 'stringer' });
          kit.weld({ between: [topAt(g, S, st), B], size: filletOf(bay.size.p, top.p), length: round(bay.size), allRound: true, where: 'baluster to rail' }); if (on) kit.weld({ between: [on[pick(st, S, bay, on)], B], size: filletOf(bay.size.p, mid.p), length: round(bay.size), allRound: true, where: 'baluster to bottom rail' });   // i18n-ignore
        }
        if (PANELS.includes(bay.infill)) panel(bay, a, b, O);
        if (bay.infill === 'cable') for (let z = Math.max(Math.min(R.foot, O.cable.pitch), over > -1e8 ? over + 20 : 0) - lift0, top0 = h - top.d - 20; z < top0 + 1e-6; z += O.cable.pitch) {
          const g = of(bay.a + 1), leg = st.legAt(bay.a + 1).leg, zl = (S) => st.at(S).p[2], ext = over > -1e8 && bay.b - bay.a > 60 ? [zl(bay.b - 1) - (zl(bay.b - 1) - zl(bay.b - 2)) * (bay.b - 1 - bay.a) - zl(bay.a), zl(bay.a + 1) + (zl(bay.a + 2) - zl(bay.a + 1)) * (bay.b - bay.a - 1) - zl(bay.b)] : [0, 0], zAt = ext.map((e) => (e > 0.5 && e < 80 ? Math.max(z, over + 20 - lift0 + e) : z)),   // a stringer runs on past the kink, over the level
            A = add(st.at(bay.a).p, [0, 0, zAt[0]]), B = add(st.at(bay.b).p, [0, 0, zAt[1]]), k = kit.add({ key: key(leg, 'cable'), type: 'stringer', markAs: 'hr', group: g.name, role: ROLE.cable, profileName: 'ROD ' + Math.max(5, O.cable.d), material: '–', start: A, end: B, attachTo: g.main, bought: true, label: 'Cable ' + O.cable.d });   // i18n-ignore
          if (k) { cables.push([[bay.a, A[2]], [bay.b, B[2]], O.cable.d]); (out.cable ||= { n: 0, kn: O.cable.kn, m: 0 }).m += len(sub(B, A)) / 1000; if (i === 0) out.cable.n = Math.max(out.cable.n, cables.length); for (const [j, P] of [a, b].entries()) hole(P, zAt[j] + st.at(P.S).p[2], O.cable.d + 2 + Math.abs(B[2] - A[2]) / len(sub(B, A)) * post.d); }
        }
      });
      // ---- toe plates on level stretches ----
      if (st.legs.some((q) => q.leg.opt.toe > 0)) toes(st, posts, of, { d: st.legs.some((q) => q.leg.opt.infill === 'bars') ? mid.d : 0, low });
      out.runs.push({ strip: st, legs: st.legs.map((q) => q.leg), h, top, mid, post, lifts: [...lifts], posts: posts.map((p) => p.S), postKeys: posts.map((p) => p.key), bars, panels, cables, bays: bays.map((q) => ({ a: q.a, b: q.b, infill: q.infill })), side: leg0.side, lift, groups: groups.map((g) => g.at), low: lowC });
      const end = posts[posts.length - 1]; return st.end === 'post' ? { ...end, g: end.g } : null;

      function middles(n0) {   // the clear spaces alike, from the walking surface to the top rail
        const clear = h + lift0 - top.d, most = ru.opening ? ru.opening - 1.6 : null, n = n0 || (most ? Math.max(1, Math.ceil((clear - most) / (most + mid.d) - 1e-9)) : 1), g = (clear - n * mid.d) / (n + 1);
        if (g < 10) { kit.say('rail-too-many', { n }); return []; } return Array.from({ length: n }, (_, i) => r2(g * (i + 1) + mid.d * (i + 0.5) - lift0));
      }
      function capAt(k, p, n, sec, g, leg) { T.cap({ key: key(leg, 'cap'), group: g.name, sec, p, n, attach: k }); }
      function splice(before, g, p, dir, sec, s) {
        const t = s.p.t ?? s.p.tw ?? 3, L = 120; let name; if (s.round) name = 'ROD ' + Math.max(5, Math.floor((s.d - 2 * t - 0.8) * 2) / 2); else name = 'PL' + Math.floor(s.d - 2 * t - 1.5) + 'x' + Math.floor(s.w - 2 * t - 1.5);
        const k = kit.add({ key: key(g.leg, 'splice'), type: 'stringer', markAs: 'hr', group: g.name, role: ROLE.splice, profileName: name, material: kit.rec.material, start: sub(p, mul(dir, L / 2)), end: add(p, mul(dir, L / 2)), attachTo: g.main });
        if (k) { kit.weld({ between: [g.main, k], size: 3, length: 60, where: 'splice sleeve to rail' }); kit.weld({ between: [before[before.length - 1], g.main], size: 3, length: round(s), allRound: true, where: 'rail splice' }); }   // i18n-ignore
      }
      function panel(bay, a, b, O) {
        const gap = O.panel.gap, x0 = bay.a + post.d / 2 + gap, x1 = bay.b - post.d / 2 - gap, m = (x0 + x1) / 2, q = st.at(m), hd = [...q.head, 0], ks = st.kinks.filter((k) => k.S > x0 + 1 && k.S < x1 - 1).map((k) => k.S), zAt = (S) => { const v = ks.find((k) => Math.abs(k - S) < 1e-6); return v !== undefined ? st.kinks.find((k) => k.S === v).p[2] : lin(S); }, lin = (S) => st.at(S).p[2];
        const topZ = h - top.d - gap, zm = zAt(m), leg = st.legAt(m).leg, g = of(bay.cut ? bay.b : m), kind = bay.infill, xs = [x0, ...ks, x1]; if (x1 - x0 < 60 || topZ - low < 60) return;
        const shape = [...xs.map((S) => [S - m, zAt(S) + low - zm]), ...xs.slice().reverse().map((S) => [S - m, zAt(S) + topZ - zm])].map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
        const n = [...(q.n || leg.out), 0], t = kind === 'mesh' ? r2(Math.PI * O.panel.wire ** 2 / (2 * O.panel.pitch)) : O.panel.t, k = T.sheet({ key: key(leg, 'panel'), group: g.name, role: ROLE[kind], at: [q.p[0], q.p[1], zm], x: hd, up: [0, 0, 1], n, t, shape, attach: g.main, more: kind === 'mesh' ? { bought: true, label: `Mesh ${O.panel.pitch}x${O.panel.pitch}x${O.panel.wire}` } : kind === 'glass' ? { bought: true, label: 'Glass ' + O.panel.t, density: 2500 } : {} });   // i18n-ignore
        if (k) { out.clips += 4; panels.push({ k, pts: [...xs.map((S) => [S, zAt(S) + low]), ...xs.slice().reverse().map((S) => [S, zAt(S) + topZ])], mesh: kind === 'mesh' ? O.panel.pitch - O.panel.wire : 0 }); }
      }
      function hole(P, z, d) { const q = kit.part(P.key); if (!q || !(P.z0 !== undefined)) return; const x = z - q.start[2]; for (const f of ['top', 'bottom']) q.holes.push({ face: post.kind === 'PL' ? 'plate' : f, x: r2(x), y: 0, d: r2(Math.min(d, post.w * 0.8)) }); if (post.kind === 'PL') q.holes.pop(); }
      /** Toe plates: always on the side one walks on, as long as the landing's edge; on past it a flight's stringer stands up in their place. Of two that meet at a corner one butts the other and is welded to it. */
      function toes(st, posts, of, low) {
        const off = post.w / 2 + R.toeT / 2, toeGap = base && R.slab === 'base' ? R.base.t + 2 : 6; if (toeGap > 6.4 && !ru.toeGap) kit.say('rail-toe-gap', { v: toeGap });
        const own = st.legs.filter((q) => q.leg.opt.toe > 0 && q.leg.kind !== 'flight').map((q) => ({ leg: q.leg, a: q.S0, b: q.S0 + len(sub(q.leg.b, q.leg.a)) })), spans = [];
        for (let i = 0; i + 1 < st.V.length; i++) { const p = st.V[i], q = st.V[i + 1]; if (Math.abs(p.p[2] - q.p[2]) > 0.5 || q.S - p.S < 1) continue;
          for (const w of own) { const h = unit(sub(q.p.slice(0, 2), p.p.slice(0, 2))); if (Math.abs(dot(h, w.leg.out)) > 0.05) continue; const past = (v, S) => v && Math.abs(v.S - S) < 1 && ['corner', 'post'].includes(v.kind), a = past(p, w.a) || p.S > w.a || (p.kind !== 'kink' && p.S > w.a - 150) ? p.S : w.a, b = past(q, w.b) || q.S < w.b || (q.kind !== 'kink' && q.S < w.b + 150) ? q.S : w.b; if (b - a >= 80) spans.push({ i, p, q, a, b, leg: w.leg }); } }
        for (const { i, p, q, a, b, leg } of spans) {
          const m = (a + b) / 2, O = leg.opt, hx = (q.p[0] - p.p[0]) / (q.S - p.S), hy = (q.p[1] - p.p[1]) / (q.S - p.S), sd = -hy * leg.out[0] + hx * leg.out[1] < 0 ? -1 : 1, n = [-hy * sd, hx * sd, 0], g = of(m), hd = [hx, hy, 0];
          const corner = (w, before) => {   // how much shorter it is there: it stops at the next one, or against the post
            const edge = !(before ? st.V[i - 1] : st.V[i + 2]); if ((w.kind === 'end' && !(ring && edge)) || w.kind === 'kink') return [0, false]; let o2 = before ? st.V[i - 1] : st.V[i + 2], to = o2 && st.legAt(before ? w.S - 1 : w.S + 1).leg;
            if (!o2) { if (st[before ? 'start' : 'end'] !== 'post' && !ring) return [0, false]; const at = strips.indexOf(st) + (before ? -1 : 1), nb = strips[ring ? (at + strips.length) % strips.length : at]; if (!nb) return [off, false]; o2 = nb.V[before ? nb.V.length - 2 : 1]; to = nb.legAt(before ? nb.len - 1 : 1).leg; }
            const d = before ? [w.p[0] - o2.p[0], w.p[1] - o2.p[1]] : [o2.p[0] - w.p[0], o2.p[1] - w.p[1]], inward = (d[0] * n[0] + d[1] * n[1]) * (before ? 1 : -1) > 0, meets = to.opt.toe > 0 && to.kind !== 'flight' && Math.abs(o2.p[2] - w.p[2]) < 0.5;
            if (meets && (before ? st.V[i - 1] : st.V[i + 2]) && ['bent', 'elbow'].includes(R.turn) && low.d && toeGap + O.toe > low.low) kit.say('rail-toe-bend', { v: O.toe, max: Math.floor(low.low - toeGap) });
            return meets ? [(inward ? off : -off) + (before ? O.toeT / 2 : -O.toeT / 2), true] : [inward ? off : 0, false];
          };
          const [ea, ma] = a > p.S + 0.5 ? [2, false] : corner(p, true), [eb, mb] = b < q.S - 0.5 ? [2, false] : corner(q, false), at = (S) => [p.p[0] + hx * (S - p.S), p.p[1] + hy * (S - p.S), p.p[2]], A = add(add(at(a), mul(n, -off)), mul(hd, ea)), B = add(add(at(b), mul(n, -off)), mul(hd, -eb)), z = leg.z !== undefined && !leg.slope ? leg.z : p.p[2];
          const holds = posts.filter((P) => P.key && P.S >= a + ea - 1 && P.S <= b - eb + 1); if (!holds.length && !(ma && mb)) { kit.say('rail-toe-free', { at: leg.key }); toeEnd = null; continue; }   // nothing there to weld it to
          const k = T.sheet({ key: key(leg, 'toe'), group: g.name, role: ROLE.toe, at: [...mul(add(A, B), 0.5).slice(0, 2), z + toeGap + O.toe / 2], x: hd, up: [0, 0, 1], n, t: O.toeT, shape: box(len(sub(B, A).slice(0, 2)), O.toe), attach: g.main });
          if (!k) continue; (out.toes ||= []).push({ at: leg.key, gap: toeGap, h: O.toe });
          for (const P of holds) kit.weld({ between: [P.key, k], size: filletOf(post.p, { t: O.toeT }), length: 2 * O.toe, where: 'toe plate to post' });   // i18n-ignore
          if (ma && toeEnd) toeWeld(toeEnd, k, O); else if (ma) toe0 = k; toeEnd = mb ? k : null; if (toeEnd && ring && closing) toeWeld(toeEnd, toe0, O);
        }
      }
    }
    function topAt(g, S, st) { return g.top[pick(st, S, { a: g.from, b: g.to }, g.top)]; }
    /** Of the pieces of a rail cut at its bends, the one over S. */
    function pick(st, S, bay, keys) { if (keys.length < 2) return 0; let i = 0; for (const v of st.cut(bay.a, bay.b).slice(1, -1)) if (v.style !== 'bent' && S > v.S) i += v.style === 'elbow' ? 2 : 1; return Math.min(i, keys.length - 1); }
    function footOf(st, S, p, leg) {   // what is under a post: at a corner the piece of either side may be the one
      const { t } = st.legAt(S), own = leg.foot(t); if (own) return own; for (const q of st.legs) if (q.leg !== leg) { const f = q.leg.foot(S - q.S0); if (f) return f; }
      for (const l of legs) if (l !== leg) { const d = unit(sub(l.b, l.a)), w = sub(p, l.a), t2 = dot(w, d), off = Math.abs(dot(w, l.out)); if (off < 150 && t2 > -150 && t2 < len(sub(l.b, l.a)) + 150) { const f = l.foot(Math.max(0, Math.min(len(sub(l.b, l.a)), t2))); if (f) return f; } }
      return null;
    }
    /** 2: a post here stands wholly on one piece of steel; 1: only its middle does; 0: nothing is under it. */
    function stands(st, S) {
      const foot = (x) => footOf(st, x, st.at(x).p.slice(0, 2), st.legAt(x).leg), F = foot(S); if (!F) return 0; if (R.fix !== 'top') return 2;
      return [-1, 1].every((i) => { const x = S + i * post.d / 2, E = x < 0 || x > st.len ? F : foot(x); return E && Math.abs(E.z - F.z - i * F.slope * post.d / 2) < 3; }) ? 2 : 1;
    }
    /** A post, with its side plate, would stand in a joint's plate or bolt, in a post, brace or rod of a landing, or over the place where two pieces of a stringer meet. */
    function taken(st, S) {
      const q = st.at(S), at = st.legAt(S), F = footOf(st, S, q.p.slice(0, 2), at.leg); if (!F?.key) return false;
      if (R.fix === 'top' && at.leg.kind === 'flight') { const w = post.d / 2 + 2, [a, b] = [at.leg.foot(at.t - w), at.leg.foot(at.t + w)]; if (a && b && Math.abs(a.slope - b.slope) > 0.02) return true; }
      const hd = [...q.head, 0], n = [...(q.n || at.leg.out), 0], ax = [hd, n, [0, 0, 1]], B = R.plate, zc = F.z - F.deep / 2, z0 = R.fix === 'top' ? F.z + 1 : R.fix === 'face' ? F.z - Math.min(R.lap, F.deep - 10) : zc - B.h / 2, z1 = q.p[2] + h;
      if (o.free.hit(blockOf([q.p[0], q.p[1], (z0 + z1) / 2], ax, [post.d / 2, post.w / 2, (z1 - z0) / 2]), F.key)) return true;
      return R.fix === 'plate' && o.free.hit(blockOf(add([q.p[0], q.p[1], zc], mul(n, -(post.w / 2 + B.t / 2))), ax, [B.w / 2, B.t / 2, B.h / 2]), F.key);
    }
    /** A post on what it stands on: welded on top, on the face, on a side plate with bolts, on a base plate, in the concrete. */
    function stand(P, F, z1, head, leg, g, q) {
      const n = [...(q.n || leg.out), 0], hd = [...q.head, 0], put = (z0, foot, more = {}) => T.upright({ key: P.key, group: g.name, role: ROLE.post, sec: R.post, at: P.p, z0, z1, heading: P.turn, head, foot, attach: g.main, more });
      let z0 = F.z;
      if (!F.key && leg.solid) {
        if (R.slab === 'sleeve') { z0 = F.z - R.embed; put(z0); if (R.sleeve) { const s = T.size(R.sleeve); if (s && (s.round ? s.d - 2 * s.p.t : 1e9) < post.w + 4) kit.say('rail-sleeve', { name: R.sleeve }); if (s) kit.add({ key: key(leg, 'sleeve'), type: 'stringer', markAs: 'hr', group: g.name + '-sleeve', role: ROLE.sleeve, profileName: R.sleeve, material: kit.mat(s.p), start: [...P.p, F.z - R.embed - 10], end: [...P.p, F.z], attachTo: null }); } }
        else {
          const B = R.base, e = Math.max(1.5 * B.d, 20), k = key(leg, 'base'), c = B.b / 2 - e; z0 = F.z + B.t; put(z0); const holes = [[-c, -c], [c, -c], [c, c], [-c, c]];
          if (Math.hypot(c, c) - Math.hypot(post.w, post.d) / 2 < 1.2 * B.d && c - Math.min(post.w, post.d) / 2 < B.d) kit.say('rail-base-small', { v: B.b });
          T.sheet({ key: k, group: g.name, role: ROLE.base, at: [...P.p, F.z + B.t / 2], x: hd, up: [-hd[1], hd[0], 0], n: [0, 0, 1], t: B.t, shape: box(B.b, B.b), holes: holes.map(([x, y]) => ({ x, y, d: B.d + 2 })), attach: P.key });
          kit.weld({ between: [P.key, k], size: footWeld({ t: B.t }), length: round(post), allRound: true, where: 'post to base plate' });   // i18n-ignore
          for (const [x, y] of holes) kit.bolt({ d: B.d, length: Math.ceil((B.t + 8 * B.d + over(B.d)) / 10) * 10, grip: B.t, grade: 'F1554 Gr 36', kind: 'ANCHORBOLT', proj: over(B.d), head: add([...P.p, F.z + B.t + over(B.d)], [hd[0] * x - hd[1] * y, hd[1] * x + hd[0] * y, 0]), axis: [0, 0, -1] });
        }
      } else if (R.fix === 'top') {
        put(z0, F.slope ? { n: [q.head[0] * F.slope / Math.hypot(1, F.slope), q.head[1] * F.slope / Math.hypot(1, F.slope), -1 / Math.hypot(1, F.slope)], p: [...P.p, z0] } : null);
        if (F.key) kit.weld({ between: [F.key, P.key], size: footWeld(kit.prof(kit.part(F.key)?.profileName || '') || post.p), length: round(post), allRound: true, where: 'rail post to stair' });   // i18n-ignore
        else (G.feet ||= []).push({ key: P.key, p: [...P.p, z0], size: footWeld(post.p), length: round(post) });
      } else if (R.fix === 'face') {
        const lap = Math.min(R.lap, F.deep - 10); if (lap < R.lap - 0.5) kit.say('rail-lap', { v: Math.round(lap) }); z0 = F.z - lap; put(z0);
        if (F.key) kit.weld({ between: [F.key, P.key], size: footWeld(kit.prof(kit.part(F.key)?.profileName || '') || post.p), length: 2 * lap, both: true, where: 'rail post to stair' });   // i18n-ignore
      } else {
        const B = R.plate, zc = F.z - F.deep / 2, e = Math.max(1.5 * B.d, 20), k = key(leg, 'side'), xs = B.w / 2 - e, ys = B.h / 2 - e, holes = [[-xs, -ys], [xs, -ys], [xs, ys], [-xs, ys]], on = kit.part(F.key), pr = on && kit.prof(on.profileName); z0 = zc - B.h / 2; put(z0);
        if (xs - post.d / 2 < B.d + 4) kit.say('rail-plate-narrow', { v: B.w });
        const face = add([...P.p, zc], mul(n, -(post.w / 2 + B.t / 2)));
        T.sheet({ key: k, group: g.name, role: ROLE.side, at: face, x: hd, up: [0, 0, 1], n, t: B.t, shape: box(B.w, B.h), holes: holes.map(([x, y]) => ({ x, y, d: B.d + 2 })), attach: P.key });
        kit.weld({ between: [P.key, k], size: footWeld({ t: B.t }), length: 2 * B.h, both: true, where: 'side plate to post' });   // i18n-ignore
        if (on && pr) {
          const f = frameOf(on.start, on.end, on.rotation), tw = pr.kind === 'PL' ? pr.t : pr.tw || 6, half = (pr.kind === 'PL' ? pr.b : pr.depth) / 2 - (pr.kind === 'PL' ? 0 : pr.tf || 0), grip = tw + B.t;
          for (const [x, y] of holes) { const w = add(add(face, mul(hd, x)), [0, 0, y]), l = sub(w, f.o), y1 = dot(l, pr.kind === 'PL' ? f.u : f.v), x1 = dot(l, f.x); if (half - Math.abs(y1) < 1.25 * B.d) kit.say('rail-plate-out', { at: leg.key }); on.holes.push({ face: pr.kind === 'PL' ? 'plate' : 'web', x: Math.round(x1 * 1000) / 1000, y: Math.round(y1 * 1000) / 1000, d: B.d + 2 }); kit.bolt({ d: B.d, length: Math.ceil((grip + 2 * B.d) / 5) * 5, grip, grade: 'A325', head: add(w, mul(n, B.t / 2)), axis: mul(n, -1) }); }
        }
      }
      if (post.kind !== 'PL' && R.vent !== 'none') { out.vents += 2; if (R.vent === 'draw') { const p = kit.part(P.key); if (p) p.holes.push({ face: 'top', x: r2(30), y: 0, d: R.ventD }, { face: 'top', x: r2(z1 - z0 - top.d / 2 - 30), y: 0, d: R.ventD }); } }
      return { z0 };
    }
    /** Where zinc and air go in and out of a closed rail: a hole under each end that is closed. */
    function vent(keys, s, closed) { if (R.vent === 'none' || s.kind === 'PL' || !keys.length) return; const [a, b] = closed; for (const [on, k, e] of [[a, keys[0], 0], [b, keys[keys.length - 1], 1]]) if (on) { out.vents++; const p = kit.part(k); if (R.vent === 'draw' && p) p.holes.push({ face: 'bottom', end: e ? 'end' : 'start', x: r2(Math.min(40 + post.d / 2, p.length / 2)), y: 0, d: Math.min(R.ventD, s.d / 3) }); } }
  }

  // ================ a handrail: on the wall, or in front of the guard ================
  function wall(run) { hand(run, 0, 0, true, run[0].opt); }
  function hand(run, inset0, postHalf, onWall, R, least = null) {
    const s = T.size(R.handSec); if (!s) return; if (!['CHS', 'RHS'].includes(s.kind)) { kit.say('rail-section', { name: R.handSec }, true); return; }
    const hr = ru.handrail, h = R.handH || (hr ? Math.round((hr.min + hr.max) / 2) : 900), wide = Math.max(0, ...run.map((l) => (Number.isFinite(l.wide) ? l.wide : 0))), off = Math.max(postHalf + R.handGap + s.w / 2, !onWall && inset0 < 0 ? wide - inset0 + s.w / 2 + 5 : 0), inset = onWall ? R.handGap + s.w / 2 - R.wall : inset0 + off, style = R.kink === 'elbow' && !s.round ? 'miter' : R.kink, turn = R.turn === 'post' ? style : R.turn === 'elbow' && !s.round ? 'miter' : R.turn;
    if (!hr && !R.handH) kit.say('rail-no-hand-rule', { v: h });
    const probe = linesOf(run, { inset: () => inset, turn: 'post', kink: 'miter', r: 0, d: 1 }); if (!probe.length) return;
    const l0 = run[0], l1 = run[run.length - 1], up = probe[probe.length - 1].kinks.filter((k) => k.way === 'level').pop(), level = up ? probe[probe.length - 1].len - up.S : Infinity;   // how far it is level past the last riser
    const lastRise = l1.slope && l1.slope.t1 >= len(sub(l1.b, l1.a)) - 1, first = l0.floor && ru.below === 'going' && l0.slope ? Math.max(0, -l0.slope.t0) : 0, last = ru.above && (lastRise || Number.isFinite(level)) ? Math.max(0, ru.above - (lastRise ? 0 : level)) : 0;
    const strips = linesOf(run, { inset: () => inset, turn, kink: style, r: R.r, d: Math.max(s.d, s.w), jumps: true, first, last, least, say: kit.say }), lift = h - s.d / 2;
    strips.forEach((st) => {
      const pts = st.cut(0, st.len).map((v) => ({ ...v, p: [v.p[0], v.p[1], v.p[2] + lift] })), leg = st.legAt(1).leg, g = { name: group() }, th = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))), ends = { start: null, end: null }, bend = (a, b) => { const q = th(a, b), t = style === 'miter' ? s.d / 2 * Math.tan(q / 2) + 2 : R.r * Math.tan(q / 2); return { th: q, style, r: style === 'miter' ? 0 : R.r, t }; };
      out.groups.push({ group: g.name, main: null, of: leg.key, kind: 'hand', S: [0, st.len] }); const slot = out.groups[out.groups.length - 1];
      let capped = [true, true];
      if (R.ends === 'return') for (const e of [0, 1]) {   // back to the wall, or down to the floor
        const q = st.at(e ? st.len : 0), P = pts[e ? pts.length - 1 : 0].p, away = mul(q.dir, e ? 1 : -1), n = [...(q.n || leg.out), 0]; let to, L;
        if ((e ? st.end : st.start) === 'post') continue;
        if (onWall) { to = n; L = R.handGap + s.w / 2; } else { to = [0, 0, -1]; L = lift + (e ? 0 : 0); const z = st.V[e ? st.V.length - 1 : 0].p[2]; L = P[2] - z; }
        const b = bend(e ? away : mul(to, -1), e ? to : mul(away, -1)); if (b.t > L - 1) { kit.say('rail-return', { v: Math.round(b.t), have: Math.round(L) }); continue; }
        const w = { p: add(P, mul(to, L)), kind: 'end' }, c = { p: P, kind: 'corner', ...b }; if (e) pts.splice(pts.length - 1, 1, c, w); else pts.splice(0, 1, w, c); capped[e] = false;
      }
      // cut into lengths a shop can send: on straight stretches
      const total = pts.slice(1).reduce((a, v, i) => a + len(sub(v.p, pts[i].p)), 0), pieces = [], want = Math.ceil(total / R.piece - 1e-6); let list = [pts[0]], done = 0, k = 1;
      for (let i = 1; i < pts.length; i++) { const a = list[list.length - 1], l = len(sub(pts[i].p, a.p)), d = unit(sub(pts[i].p, a.p)); let from = 0; while (k < want && done + l - from + from > 0 && total * k / want <= done + l) { let x = total * k / want - done; x = Math.max((a.t || 0) + 80, Math.min(l - (pts[i].t || 0) - 80, x)); if (x < (a.t || 0) + 60 || l < 200) { k++; continue; } const p = { p: add(a.p, mul(d, x)), kind: 'end' }; if (len(sub(p.p, list[list.length - 1].p)) < 60) { k++; continue; } list.push(p); pieces.push(list); list = [{ ...p }]; k++; from = x; } list.push(pts[i]); done += l; } pieces.push(list); if (R.wide) pieces.splice(0, pieces.length, ...pieces.flatMap((q) => narrow(q, R.wide)));
      let before = null;
      pieces.forEach((q, i) => {
        const nm = i ? group() : g.name; if (i) out.groups.push({ group: nm, main: null, of: leg.key, kind: 'hand', S: [0, 0] }); const at = out.groups[out.groups.length - 1], keys = T.rail({ key: () => key(leg, 'hand'), group: nm, role: ROLE.hand, sec: R.handSec, pts: q, ends, elbow: 'Handrail elbow' }); (i ? at : slot).main = keys[0] || null;   // i18n-ignore
        if (!keys.length) return; if (!i && capped[0]) T.cap({ key: key(leg, 'cap'), group: nm, sec: R.handSec, p: q[0].p, n: unit(sub(q[0].p, q[1].p)), attach: keys[0] }); if (i === pieces.length - 1 && capped[1]) T.cap({ key: key(leg, 'cap'), group: nm, sec: R.handSec, p: q[q.length - 1].p, n: unit(sub(q[q.length - 1].p, q[q.length - 2].p)), attach: keys[keys.length - 1] });
        if (before && s.round) { const d = unit(sub(q[1].p, q[0].p)), t = s.p.t ?? 3, sk = kit.add({ key: key(leg, 'splice'), type: 'stringer', markAs: 'hr', group: nm, role: ROLE.splice, profileName: 'ROD ' + Math.max(5, Math.floor((s.d - 2 * t - 0.8) * 2) / 2), material: kit.rec.material, start: sub(q[0].p, mul(d, 60)), end: add(q[0].p, mul(d, 60)), attachTo: keys[0] }); if (sk) { kit.weld({ between: [keys[0], sk], size: 3, length: 60, where: 'splice sleeve to rail' }); kit.weld({ between: [before, keys[0]], size: 3, length: round(s), allRound: true, where: 'rail splice' }); } }   // i18n-ignore
        before = keys[keys.length - 1]; q.keys = keys;
      });
      // ---- brackets ----
      const holds = [], on = (P) => { let best = null; for (const q of pieces) for (let i = 0; i + 1 < q.length; i++) { const w = sub(q[i + 1].p, q[i].p), l = len(w), f = dot(sub(P, q[i].p), w) / l / l; if (f < -1e-6 || f > 1 + 1e-6) continue; const d = len(sub(P, add(q[i].p, mul(w, f)))); if (!best || d < best.d) best = { d, q, i, room: Math.min(f * l - (q[i].t || 0), (1 - f) * l - (q[i + 1].t || 0)) }; } return best; };
      const keyOver = (b) => { let n = 0; for (let j = 1; j <= b.i; j++) if (b.q[j].style !== 'bent' && b.q[j].th) n += b.q[j].style === 'elbow' ? 2 : 1; return b.q.keys?.[Math.min(n, (b.q.keys?.length || 1) - 1)]; };
      const arm = (root, q, postRef, host, legK) => {   // from the post or the wall plate up to the underside of the rail
        const c = [q.p[0], q.p[1], q.p[2] + lift], b = on(c); if (!b || b.d > 6 || b.room < 8 || !keyOver(b)) return false; const upv = unit(sub([0, 0, 1], mul(q.dir, q.dir[2]))), under = sub(c, mul(upv, s.d / 2)), k = keyOver(b);
        const a = T.rail({ key: () => key(legK, 'arm'), group: kit.part(host)?.group || g.name, role: ROLE.arm, sec: 'ROD 12', pts: [{ p: root }, { p: under }], ends: { start: postRef, end: { plane: { n: upv, p: under } } }, attach: host })[0];
        if (a) { kit.weld({ between: [host, a], size: 4, length: Math.PI * 12, allRound: true, where: 'bracket arm' }); kit.weld({ between: [k, a], size: 4, length: Math.PI * 12, allRound: true, where: 'bracket to handrail' }); holds.push(q.S ?? 0); }   // i18n-ignore
        return !!a;
      };
      if (onWall) {
        const em = Math.min(300, st.len / 4), n = Math.max(1, Math.ceil((st.len - 2 * em) / Math.min(1200, R.every) - 1e-6));
        for (let i = 0; i <= n; i++) {
          let S = em + (st.len - 2 * em) * i / n; const bad = st.V.find((v) => (v.kind === 'kink' || v.kind === 'corner') && Math.abs(S - v.S) < v.t + 40); if (bad) S = S >= bad.S ? bad.S + bad.t + 40 : bad.S - bad.t - 40; if (S < 20 || S > st.len - 20) continue;
          const q = { ...st.at(S), S }, nn = [...(q.n || leg.out), 0], reach = R.handGap + s.w / 2, legK = st.legAt(S).leg, z = q.p[2] + lift - s.d / 2 - 60, face = add([q.p[0], q.p[1], z], mul(nn, reach)), hd = [...q.head, 0], k = key(legK, 'wall');
          if (st.corners.some((c) => c.jump) && holds.length > 200) break;
          T.sheet({ key: k, group: g.name, role: ROLE.wallPlate, at: sub(face, mul(nn, 3)), x: hd, up: [0, 0, 1], n: mul(nn, -1), t: 6, shape: box(60, 110), holes: [[0, -35], [0, 35]].map(([x, y]) => ({ x, y, d: 11 })), attach: null });
          for (const y of [-35, 35]) kit.bolt({ d: 10, length: 100, grip: 6, grade: 'F1554 Gr 36', kind: 'ANCHORBOLT', proj: over(10), head: add(sub(face, mul(nn, 6 + over(10))), [0, 0, y]), axis: nn });
          const pk = kit.part(k); if (!arm(sub(face, mul(nn, 6)), q, { plane: { n: nn, p: sub(face, mul(nn, 6)) } }, k, legK) && pk) pk.idle = true; else if (pk) { const b = on([q.p[0], q.p[1], q.p[2] + lift]), main = b && keyOver(b); if (main) pk.attachTo = main; }
        }
      } else for (const r of out.runs) if (r.legs.some((l) => run.includes(l))) r.posts.forEach((S, i) => {
        const w = r.strip.at(S), b = st.near(w.p.slice(0, 2)), P = r.strip.legAt(S).leg; if (!b || Math.abs(b.d - off) > 2) return; const q = { ...st.at(b.S), S: b.S }, pk = r.postKeys?.[i]; if (!pk) return; const z = q.p[2] + lift - s.d / 2 - 45;
        if (!holds.some((x) => Math.abs(x - b.S) < 60)) arm([w.p[0], w.p[1], z], q, { post: { p: [w.p[0], w.p[1], z], size: T.size(R.post), turn: Math.atan2(w.head[1], w.head[0]) } }, pk, P);
      });
      out.hands.push({ strip: st, h, size: s, off, wall: onWall, gap: onWall ? R.handGap : off - postHalf - s.w / 2, holds: holds.sort((a, b) => a - b), legs: st.legs.map((q) => q.leg), first, last, into: onWall ? Math.max(0, R.handGap + s.w - R.wall - (l0.edgeIn || 0)) : Math.max(0, inset + s.w / 2 - (l0.edgeIn || 0)) });
    });
  }
}
const box = (l, w) => [[-l / 2, -w / 2], [l / 2, -w / 2], [l / 2, w / 2], [-l / 2, w / 2]].map((p) => p.map(r2));
const round = (s) => (s.round ? Math.PI * s.d : 2 * (s.w + s.d));
/** The length of the rail between two places of a strip, along the slope. */
/** How wide a piece through these points is when it lies along its longest stretch: the second of the three sides of its box, with 60 for the tube and what stands out. */
export function wideOf(P) {
  let x = null, most = 1; for (let i = 1; i < P.length; i++) { const d = sub(P[i], P[i - 1]), l = len(d); if (l > most && Math.hypot(d[0], d[1]) > 0.1 * l) { most = l; x = unit(d); } } if (!x) return 0; const u = unit([-x[1], x[0], 0]), v = [-x[2] * u[1], x[2] * u[0], x[0] * u[1] - x[1] * u[0]];
  return [x, u, v].map((a) => { const q = P.map((p) => dot(p, a)); return Math.max(...q) - Math.min(...q); }).sort((p, q) => q - p)[1] + 60;
}
/** A handrail too wide to be sent, cut on its straight stretches. */
function narrow(pts, most) {
  if (wideOf(pts.map((v) => v.p)) <= most + 1) return [pts]; let best = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], l = len(sub(b.p, a.p)), lo = (a.t || 0) + 80, hi = l - (b.t || 0) - 80; if (hi <= lo) continue;
    for (const x of [lo, (lo + hi) / 2, hi]) { const p = { p: add(a.p, mul(unit(sub(b.p, a.p)), x)), kind: 'end' }, q = [...pts.slice(0, i + 1), p]; if (i === 0 && x < 300) continue; if (wideOf(q.map((v) => v.p)) <= most + 1) best = [q, [{ ...p }, ...pts.slice(i + 1)]]; }
  }
  return best && len(sub(best[1][1].p, best[1][0].p)) > 60 ? [best[0], ...narrow(best[1], most)] : [pts];
}
export const lengthOf = (st, a, b) => { const v = st.cut(a, b); return v.slice(1).reduce((s, q, i) => s + len(sub(q.p, v[i].p)), 0); };
