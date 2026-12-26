/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank-open.js — the steel of the openings in the shell of a tank (gen-tank.js): the hole in the shell plate, the round reinforcing pad rolled to the shell with its telltale hole, the neck, the flange with its bore, the
 * cover of a manhole with its bolts, and their welds. No DOM. Millimeters. The sizes come from tank/openings.js, what is asked for from tank-open.js. Every neck is level and points at the axis of the tank.
 *
 *   buildTankOpen(K, rec, { D, ts, stats, set })      pieces O.<tag>.P (pad), .N (neck or coupling), .F (flange), .V (cover); bolts O.<tag>.B<n>; welds O.<tag>.wp (pad to the shell), .wn (neck to the pad, or to the shell from
 *       outside), .ws (neck to the shell, through it), .wi (fillet inside), .wf, .wg (flange to the neck, its back and its face)
 *     stats.open [{ tag, kind, size, z, at, asked (is there a standard that was read), ref, size0 (sizeOf), plate 'C1.2', in (its angle in that plate), low, gaps, free { at, z }, heat, kg }]; the plates that have a hole weigh less it
 *   openWays(rec, stats, { D, ts, profileOf, foot }) → (o) => { me, all } of tank-open.js standing(), also for the button that adds one (tank-open-ui.js)
 *   openSpot(kind, size, rec, res, profileOf) → a new opening where there is room for it, or null
 *   openPlace(kind, size, rec, build, profileOf) → { o: the same, how: 'free' | 'trial' (looked for in this tank with water and no corrosion, or with plates of 10 mm, for its seams are not known yet) | 'blind' (not looked for) }; build(rec) → what buildGen gives
 *   Not made, and said: handles, gasket, hinge or davit of the cover, raised faces, threads.
 */
import { mm, cutKg, r3 } from './gen-kit.js';
import { frame, dot } from './geom.js';
import { rotationFor, cleanOutline } from './plate.js';
import { t as tr } from './i18n.js';
import { shellOf, MAX_OPS } from './shell.js';
import { MAX_SHELLS } from './shell-part.js';
import { discShell } from './shell-disc.js';
import { getProfile, plateName } from './profiles.js';
import { sizeOf, gapsFor, GASKET, TELLTALE } from './tank/openings.js';
import { standing, wrongIn, freeAngle, freeHeight, pipeName, newOpening } from './tank-open.js';
import { openName, hitText, wayOut, partName, withOpenings, openFails, unreadText } from './tank/open-words.js';
import { openAreas } from './tank-open-area.js';
import { LEAST_RING } from './tank/open-area.js';
import { chairYield } from './tank-anchor.js';
import { legsOf, ringLegs } from './tank-settle.js';
import { apiOf, findSteel } from './tank/values.js';

const D2R = Math.PI / 180, STEEL = 7.85e-6, mod = (a, m) => ((a % m) + m) % m, COVER_KG = 34;

/** What has to be typed, and why the program does not give it: another standard, a calculation that could not be made (and what that lacks), or a plate the tables do not reach. */
function lacking(keys, api, stats) {
  const list = (l) => ({ list: l.map((k) => partName(k, tr)).join(', ') }), of = (k, l, more = {}) => (l.length ? [tr('gen.tank.open.lacks.' + k, { ...list(l), ...more })] : []); if (!api) return of('own', keys).join(' '); const liquid = stats.calc ? [] : keys.filter((k) => k === 'ct' || k === 'ft');
  return [...of('calc', liquid, { why: (stats.why || []).join(' ') }), ...of('over', keys.filter((k) => !liquid.includes(k)))].join(' ');
}

/** What the sizes of an opening need to be known: the plate it is in, and the liquid. */
export function openSize(o, rec, { ts, stats }) {
  let z = 0, c = -1; rec.courses.forEach((q, i) => { if (c < 0 && o.z < z + q.h) c = i; z += q.h; }); if (c < 0) c = rec.courses.length - 1;
  const v = stats.calc?.v, H = stats.level ?? stats.high, t = ts[c]; return { c, t, S: sizeOf(o, { code: rec.code, t, CA: rec.courses[c].ca ?? rec.liquid.ca ?? 0, H, G: v ? rec.liquid.G : null, Fy: v ? chairYield(rec.open?.mat ?? 'A36', v) : null, out: o.proj }) };
}
/** One opening as the others see it: how far it reaches. */
const reach = (o, S, t, rec) => { const leg = S.pad ? S.weld.pad : S.weld.neck, R = (S.pad ? S.pad.d : S.od) / 2 + leg, W = Math.max(S.weld.pad, S.weld.neck), padded = !!S.pad; return { tag: o.tag, z: o.z, at: o.at, R, F: S.flange ? S.flange.od / 2 : S.od / 2, J: S.flange ? S.proj - S.flange.t : 0, W, padded, gaps: gapsFor({ code: rec.code, method: rec.method, t, W, padded }) }; };

/** Sizes that cannot be put together, whoever gave them, in a shell of this inside radius: [key of 'gen.tank.open.odd.', the least projection], or null. */
function oddOf(S, Rin) {
  const F = S.flange, P = S.pad, R0 = S.od / 2, least = (P?.t ?? 0) + S.weld.neck + (F ? S.weld.back + F.t : 0) + 5;
  const odd = S.bore < 5 ? 'bore' : R0 > Rin * 0.6 || (P && P.d > Rin * 1.6) ? 'wide' : P && P.d < P.bore + LEAST_RING ? 'pad' : F && (F.bc + F.hole + 6 > F.od || F.bc - F.hole < F.bore + 2 * S.weld.back) ? 'flange' : F && F.bc * Math.sin(Math.PI / F.n) < F.hole * 1.5 ? 'bolts' : F && F.back >= F.t ? 'thin' : S.proj < least ? 'short' : ''; return odd ? [odd, least] : null;
}

export function openWays(rec, stats, { D, ts, profileOf, foot = 0 }) {
  const list = rec.open?.list || [], all = list.map((o) => { const q = openSize(o, rec, { ts, stats }); return q.S.lacks.length ? null : reach(o, q.S, q.t, rec); }); let z = 0;
  const rows = rec.courses.map((c, i) => { const z0 = z; z += c.h; return { z0, z1: z, seams: Array.from({ length: stats.n }, (_, j) => stats.turn(i) + stats.step * j) }; }), bands = [], C = stats.chairs;
  if (rec.rings) { const P = profileOf(rec.rings.sec), L = ringLegs(P); for (const h of rec.rings.at) bands.push({ lo: h - L.a - rec.rings.weld, hi: h + rec.rings.weld, b: L.b, name: P.name || rec.rings.sec }); }
  if (rec.top) { const P = profileOf(rec.top.sec), L = legsOf(P, rec.top.leg === 'up'), out = rec.top.turn === 'out', lo = stats.high + rec.top.weld - L.a - rec.top.weld; bands.push({ lo, hi: stats.high + rec.top.weld, b: out ? L.b : 0, name: P.name || rec.top.sec }); }
  return (o) => { const q = openSize(o, rec, { ts, stats }); if (q.S.lacks.length) return { ...q, me: null }; return { ...q, me: reach(o, q.S, q.t, rec), all: { Ro: D / 2 + q.t / 2, rows, high: stats.high, foot, others: all.filter((x) => x && x.tag !== o.tag), bands, chairs: C ? { n: C.n, at: C.at, half: C.size.a / 2 + C.size.w, h: C.size.h + C.size.w, rod: C.size.h + C.size.proj, b: C.size.b } : null } }; };
}

export function buildTankOpen(K, rec, { D, ts, stats, set }) {
  const O = rec.open; if (!O) return; const sys = rec.units, api = rec.code === 'api650-13', ways = openWays(rec, stats, { D, ts, profileOf: K.profileOf, foot: set?.foot?.out ?? 0 }), done = [], r = D / 2, base = K.profileOf, own = new Map(), before = new Map(), out = []; let z = 0, n = 0;
  K.profileOf = (name) => own.get(name) || base(name); const rows = rec.courses.map((c, i) => { const z0 = z + (i ? rec.hj.gap / 2 : 0); z += c.h; return { z0, z1: z - (i < rec.courses.length - 1 ? rec.hj.gap / 2 : 0) }; });
  for (const o of O.list) {
    const w = ways(o), S = w.S, name = openName(o, tr), there = (z) => { const q = ways({ ...o, z }); return q.me ? { me: q.me, all: q.all } : null; }, stop = (why, what = wayOut({ ...o, free: free() }, sys, tr)) => K.say('tank-opening', { name, why, do: what }, true); let known = null;
    /** Where it could go: another angle at its height, else another height, else both. */
    function free() { if (known) return known; if (!w.me) return { at: null, z: null }; const low = S.low ?? 0, ok = o.z >= low - 0.05, at = ok ? freeAngle(o, w.me, w.all) : null; if (at !== null) return (known = { at, z: null }); const h = freeHeight(o, w.me, w.all, low, there); if (h !== null) return (known = { at: null, z: h }); for (let q = Math.ceil(Math.max(low, w.me.R, 50) / 50) * 50; q < stats.high; q += 50) { const p = there(q), a = p ? freeAngle({ ...o, z: q }, p.me, p.all) : null; if (a !== null) return (known = { at: a, z: q }); } return (known = { at: null, z: null }); }
    if (S.lacks.length) { K.say('tank-opening', { name, why: lacking(S.lacks, api, stats), do: '' }, true); continue; }
    const Ro = r + w.t / 2, Rin = r - w.t / 2, R0 = S.od / 2, F = S.flange, P = S.pad, tp = P?.t ?? 0;
    const odd = oddOf(S, Rin); if (odd) { stop(tr('gen.tank.open.odd.' + odd[0], { d: mm(odd[1]) }), ''); continue; }
    const at = standing(o, w.me, w.all); if (at.hits.length) { stop(at.hits.map((g) => hitText(g, sys, tr)).join(' ')); continue; }
    // the plate it is in, its hole there
    const j = Math.floor(mod(o.at - stats.turn(w.c), 360) / stats.step + 1e-9) % stats.n, plate = `C${w.c + 1}.${j + 1}`, M = K.by.get(plate), len = rows[w.c].z1 - rows[w.c].z0, inside = mod(o.at - stats.turn(w.c), 360) - j * stats.step, ops = M.shell.ops ||= [];
    if (ops.length >= MAX_OPS) { K.say('tank-opening', { name, why: tr('gen.tank.open.odd.many', { max: MAX_OPS }), do: '' }, true); continue; } if (!before.has(plate)) before.set(plate, { c: w.c, A: shellOf(M.shell, len, w.t).area, len, t: w.t });
    ops.push({ at: Math.round(inside * 1e4) / 1e4, z: Math.round((o.z - rows[w.c].z0) * 1000) / 1000, d: S.hole, aim: 'level' }); const V = shellOf(M.shell, len, w.t); if (V.bad) { stop(tr('gen.tank.open.odd.edge')); continue; }
    if (P && stats.plates + ++n > MAX_SHELLS) { K.say('tank-many', { n: stats.plates + n, max: MAX_SHELLS }, true); return; }
    const pipe = pipeName(S.od, S.tn), had = base(pipe); if (had && (had.kind !== 'CHS' || Math.abs(had.D - S.od) > 0.006 || Math.abs(had.t - S.tn) > 0.006)) { K.say('tank-opening', { name, why: tr('gen.tank.open.odd.name', { name: pipe }), do: '' }, true); continue; }
    if (!had && !own.has(pipe)) { const q = { name: pipe, kind: 'CHS', D: Math.round(S.od * 100) / 100, t: Math.round(S.tn * 100) / 100 }; own.set(pipe, getProfile(pipe, [q])); K.profiles.push(q); }

    const a = o.at * D2R, X = [Math.cos(a), Math.sin(a), 0], Y = [-X[1], X[0], 0], pt = (x, y, h) => [X[0] * x + Y[0] * y, X[1] * x + Y[1] * y, o.z + h], hold = rec.ship === 'one' ? 'C1.1' : rec.ship === 'courses' ? `C${w.c + 1}.1` : plate, k = (p) => `O.${o.tag}.${p}`, from = K.members.length;
    /** A ring round the neck: on a cylinder R about the axis of the tank, or flat at x from it. */
    const ring = (q, { R = null, x = null }) => Array.from({ length: 49 }, (_, i) => { const b = i * Math.PI / 24, y = q * Math.cos(b), h = q * Math.sin(b); return pt(x ?? Math.sqrt(R * R - y * y), y, h); });
    if (P) {
      const d = discShell({ r: Ro + tp / 2, d: P.d, ops: [{ along: 0, up: 0, d: P.bore, aim: 'level' }, { along: Math.round((P.bore + P.d) / 4), up: 0, d: TELLTALE }] }), q = shellOf(d.shell, d.H, tp); if (q.bad) { stop(tr('gen.tank.open.odd.pad-roll'), ''); continue; }
      K.bar(k('P'), { type: 'plate', profile: plateName(tp, q.w), material: rec.courses[w.c].mat, a: [0, 0, o.z - d.H / 2], b: [0, 0, o.z + d.H / 2], u: X, shell: d.shell, name: 'gen.name.tank-pad', attach: hold });
      if (S.weld.pad) K.weld(k('wp'), k('P'), plate, { type: 'fillet', size: S.weld.pad, edge: 'R-', whole: true, most: 1, tol: 3 });
    }
    const small = !S.need.big, flush = Math.sqrt(Rin * Rin - R0 * R0), xi = Math.floor((o.kind === 'cpl' || small ? flush - S.weld.neck - 2 : flush) * 2) / 2, xf = Ro + S.proj, xo = xf - (F?.back ?? 0);
    K.bar(k('N'), { type: 'beam', profile: pipe, material: O.pipe, a: pt(xo, 0, 0), b: pt(xi, 0, 0), v: [0, 0, 1], name: o.kind === 'cpl' ? 'gen.name.tank-coupling' : 'gen.name.tank-neck', attach: hold });
    const A = S.weld.neck; K.weld(k('wn'), k('N'), P ? k('P') : plate, { type: 'fillet', size: A, path: ring(R0, { R: Ro + tp }) });
    if (o.kind === 'cpl' && !P) K.weld(k('wi'), k('N'), plate, { type: 'fillet', size: A, path: ring(R0, { R: Rin }) });
    else K.weld(k('ws'), k('N'), plate, { type: 'cjp', groove: { angle: small ? 45 : 35, root: P ? Math.round((S.hole / 2 - R0) * 10) / 10 : 1.5 }, path: ring(R0, { R: Rin }), reach: Math.max(6, Math.ceil(S.hole / 2 - R0 + 2)) });
    if (F) {
      /** A round plate, its length straight up: found from its outline it would lie at some angle of its arcs. */
      const disc = (p, x, t, bore, name, more = {}) => {
        const like = same(p); if (like.like) { K.plate(k(p), { ...like, ...more }); return; } const q = F.od / 2, b = Math.SQRT2 - 1, start = K.W(pt(x, 0, -q)).map(r3), end = K.W(pt(x, 0, q)).map(r3), rotation = rotationFor(start, end, K.D(X)), f = frame(start, end, rotation), loop = (r) => [[q, -r, b], [q + r, 0, b], [q, r, b], [q - r, 0, b]].map((v) => v.map((w, i) => (i < 2 ? r3(w) : w)));
        K.put({ key: k(p), type: 'plate', profile: plateName(t, F.od), material: O.mat, start, end, rotation, position: 'middle', outline: cleanOutline({ pts: loop(q), ...(bore ? { inner: [loop(bore / 2)] } : {}) }).outline, cuts: [], name, ...more,
          holes: Array.from({ length: F.n }, (_, i) => { const w = (i + 0.5) * 2 * Math.PI / F.n; return { face: 'plate', x: r3(q + F.bc / 2 * Math.cos(w)), y: r3(F.bc / 2 * Math.sin(w) * Math.sign(dot(f.u, K.D(Y)) || 1)), d: F.hole }; }) });   // they straddle the upright center line
      };
      const same = (p) => { const q = done.find((x) => x.p === p && x.z !== undefined && ['od', 't', 'bore', 'bc', 'n', 'hole'].every((i) => x.F[i] === F[i]) && Math.abs(x.xf - xf) < 1e-6 && x.ct === S.cover?.t); return q ? { like: { of: q.key, turn: (o.at - q.at) * D2R, up: o.z - q.z } } : (done.push({ p, key: k(p), at: o.at, z: o.z, F, xf, ct: S.cover?.t }), {}); };
      disc('F', xf - F.t / 2, F.t, F.bore, 'gen.name.tank-flange', { attach: hold });
      K.weld(k('wf'), k('N'), k('F'), { type: 'fillet', size: S.weld.back, path: ring(R0, { x: xf - F.t }) });
      if (o.kind === 'man') K.weld(k('wg'), k('N'), k('F'), { type: 'pjp', groove: { angle: 45, depth: Math.min(S.tn, F.t), throat: Math.min(S.tn, F.t) }, path: ring(R0, { x: xf }) }); else K.weld(k('wg'), k('N'), k('F'), { type: 'fillet', size: Math.round(S.tn * 10) / 10, path: ring(R0, { x: xo }) });
      if (S.cover) {
        const e = xf + GASKET + S.cover.t; disc('V', xf + GASKET + S.cover.t / 2, S.cover.t, 0, 'gen.name.tank-cover');
        for (let i = 0; i < F.n; i++) K.through(k('B' + (i + 1)), { at: pt(e, F.bc / 2 * Math.sin((i + 0.5) * 2 * Math.PI / F.n), F.bc / 2 * Math.cos((i + 0.5) * 2 * Math.PI / F.n)), axis: X.map((v) => -v), grip: S.cover.t + GASKET + F.t, d: S.cover.bolt, hole: F.hole, on: [], grade: 'A307' });
      }
    }
    let kg = 0; for (const m of K.members.slice(from)) { const p = K.profileOf(m.profile), L = Math.hypot(...m.end.map((v, i) => v - m.start[i])); kg += m.shell ? shellOf(m.shell, L, p.t).area * p.t * STEEL : m.outline ? cutKg(m.outline.pts, p.t) - (m.outline.inner || []).reduce((s, l) => s + cutKg(l, p.t), 0) : p.mass * L / 1000; }
    const high = !!apiOf(findSteel(rec.courses[w.c].mat, rec.code), rec.code)?.high, big = S.need.big, cover = S.cover ? Math.PI / 4 * F.od * F.od * S.cover.t * STEEL : 0, q = { ...o, asked: api, ref: w.me.gaps.ref, size0: S, plate, course: w.c, in: inside, low: S.low, gaps: at.gaps, R: w.me.R, heat: api && ((high && big && w.t > 13) || (!high && S.od > 320 && w.t > 25)), kg, coverKg: cover, free: { at: null, z: null } };
    if (wrongIn(at) || (S.low !== null && o.z < S.low - 0.05)) q.free = free(); out.push(q);
  }
  for (const [key, b] of before) { const q = K.by.get(key), V = shellOf(q.shell, b.len, b.t); if (!V.bad) stats.courses[b.c].kg -= (b.A - V.area) * K.profileOf(q.profile).t * STEEL; }
  stats.open = out; if (!out.length || K.problems.some((p) => p.hard)) return; openAreas(out, rec, { D, ts, stats, placeAt: (o) => { const q = ways(o); return { ...q, odd: q.me ? oddOf(q.S, r - q.t / 2) : null }; } }); if (stats.calc) stats.calc = withOpenings(stats.calc, out);
  const fails = openFails(out, sys, (k) => k).length; if (fails) K.say('tank-opening-bad', { n: fails }); const typed = out.filter((q) => unreadText(q, tr)); if (typed.length) K.say('tank-opening-own', { list: typed.map((q) => `${q.tag} (${unreadText(q, tr)})`).join('; ') }); if (!api) K.say('tank-opening-unread');
  const left = out.filter((q) => !q.area || q.area.ok === null); K.say(left.length ? 'tank-opening-left' : 'tank-opening-left-made', left.length ? { list: left.map((q) => q.tag).join(', ') } : {}); if (out.some((q) => q.kind === 'noz') && api) K.say('tank-opening-flange'); if (out.some((q) => q.kind === 'cpl')) K.say('tank-opening-coupling'); const heavy = out.filter((q) => q.coverKg > COVER_KG); if (heavy.length) K.say('tank-opening-heavy', { list: heavy.map((q) => `${q.tag} (${Math.round(q.coverKg)} kg)`).join(', '), max: COVER_KG });
  const heat = out.filter((q) => q.heat); if (heat.length) K.say('tank-opening-heat', { list: heat.map((q) => q.tag).join(', ') });
}
/**
 * One more opening where there is room for it (the buttons of the form): at the least height the standard gives it, raised to a round figure, and the free angle nearest to 0°; else higher up. null: no room at all.
 * res: what buildGen gave for rec; when it could not set the shell out, the opening goes in where nothing is known of the seams.
 */
const plainOne = (kind, size, rec) => { const list = rec.open?.list || []; return newOpening(kind, size, list, { z: Math.min(1000, Math.round(rec.courses[0].h / 2)), at: list.length * 30 % 360 }); };
export const openSpot = (kind, size, rec, res, profileOf) => { const o = spotIn(kind, size, rec, res, profileOf); return o === undefined ? plainOne(kind, size, rec) : o; };
/** The same, and undefined when the seams or its own sizes are not known. */
function spotIn(kind, size, rec, res, profileOf) {
  const st = res?.stats, plain = plainOne(kind, size, rec); if (!st?.step || !st.D) return undefined;
  const box = { D: st.D, ts: st.courses.map((c) => c.t), stats: st }, w = openWays(rec, st, { ...box, profileOf, foot: st.foot?.out ?? rec.foot?.out ?? 0 })(plain); if (!w.me) return undefined;
  const up = (v, k) => Math.ceil(v / k - 1e-9) * k, low = up(Math.max(w.S.low ?? 0, w.me.R + w.all.foot + (w.me.gaps.low ?? 25)), 10);
  for (let z = low; z < st.high; z += z === low ? up(low, 100) - low || 100 : 100) { const o = { ...plain, z, at: 0 }, q = openWays(rec, st, { ...box, profileOf, foot: st.foot?.out ?? rec.foot?.out ?? 0 })(o), at = wrongIn(standing(o, q.me, q.all)) ? freeAngle(o, q.me, q.all) : 0; if (at !== null) return { ...o, at }; }
  return null;
}
/** For the form of a tank that is not filled in yet: where the seams will be hardly hangs on the thickness of the plates, so a place is looked for with a stand-in for what is missing, and that is said. */
export function openPlace(kind, size, rec, build, profileOf) {
  const { bottom, ring, foot, top, rings, cover, chairs, wind, quake, ...shell } = rec, wet = { ...rec.liquid, G: rec.liquid?.G ?? 1, ca: rec.liquid?.ca ?? 0 };
  const tries = [['free', () => rec], ['trial', () => ({ ...rec, liquid: wet })], ['trial', () => ({ ...shell, liquid: wet, courses: rec.courses.map((c) => ({ ...c, t: c.t ?? 10 })) })]];
  let st = null; for (const [how, of] of tries) { const q = of(), res = build(q), o = spotIn(kind, size, q, res, profileOf); if (o !== undefined) return { o, how }; if (res?.stats?.step) st ??= res.stats; }
  const o = plainOne(kind, size, rec), k = rec.open?.list.length || 0; return { o: { ...o, at: st ? Math.round(mod(st.turn(0) + st.step * (k % st.n + 0.5), 360) * 100) / 100 : (o.at + 15) % 360 }, how: 'blind' };   // in the middle of a plate, where those are known
}
