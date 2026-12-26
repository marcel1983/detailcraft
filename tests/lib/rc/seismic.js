/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes and clause names only; the words are the app's (rc.chk.fr-*, rc.chk.frame*) */
/**
 * seismic.js — the columns of moment frames by chapter 18 of ACI 318: what a person said of the frame, the limits that follow, and the checks against the bars as they are drawn. No DOM, no words. mm, MPa, kN.
 *
 *   settings.frame   'ordinary' | 'intermediate' | 'special'      what somebody chose for the project; absent: nothing was said and nothing of this is looked at
 *   column.frame     the same for one column, or 'none': it is no part of the frame that resists earthquakes · pu: its largest factored compression with earthquake, kN · vs: the shear its ties carry, kN
 *   column.start     its bars begin this far over its foot: the bars from below come up past it and the lap lies higher · column.rise: its bars go on this far over its top (absent: the length of a lap)
 *   The program never chooses a frame, a force or a lap, and changes no bar because of a frame: it says what is so, what is not, and what was not checked. The beams of frames: seismic-beam.js.
 *
 *   frameOf(el, settings) → null | 'ordinary' | 'intermediate' | 'special' | 'none'
 *   clearParts(joints, H) → { parts: [[from, to]], stubs: [[from, to]] }     between the faces of the joints (joint-ties.js jointsOfColumn), heights from the foot; stubs: under 300 mm, no clear height of a column
 *   gradeOf(fy) → 420 | 550 | null                                           60 ksi or 4200 kg/cm² are Grade 420, 80 ksi Grade 550
 *   heldSpan(info, el, lb) → { hx, each, seismic, n }                        hx: the most between two held bars, centers · each: is every bar held · seismic: with hooks of 135° at both ends · n: bars held by a corner or such a hook
 *   limitsOf(kind, { el, lb, least, fy, hx, lu }) → { lo, s, mid, lap, so }  lo: the end zone; s: ties in it; mid: beyond it (special); lap: over a lap (special) · least: the thinnest upright bar inside the ties
 *   measure(zs, from, to, lo, s, ends?) → { zone, first, mid, all, reach }   what the ties drawn at the heights zs have between two faces; ends: is there a face at each end, or is one of them free (a cantilever)
 *   frameIntro(el, ctx, words) → { out, kind, stop }                         what is said first of a column or a beam: the frame chosen, and what is not checked; stop: nothing else is looked at
 *   legsAt(info, level) → { w, d }                                           legs of ties across the depth (they hold the bars along the width) and across the width
 *   lapLeast(bar, other, o) → { value, clause }                              a lap in tension, Class B (bars of two sizes: 25.5.2.2)
 *   frameChecks(el, info, ctx, { mk, note, clause, below, lapOf }) → [check]   the checks; a note with ask: true was not checked because somebody has to say something first
 *   zonesFor(el, info, ctx, lapped) → { patch, set: [{ key, from, to }] } | { why }     what would have to change for the zones to be so: nothing but the ties, and only what is not so yet
 *   ZONES the checks those zones answer to; they are measured on the drawn ties, so what was typed can be within the limits and what is drawn not (rc-frame.js zonesNext looks again)
 *   lapPlace(el, info, need) → { start, lap, rise } | { why, … }              a lap of `need` mm in the middle half of the lowest clear height
 *
 * Read in ACI 318-19 (SI, Spanish edition; the printed page in brackets), and in 318-25 (SI), where these clauses have the same numbers and figures but for 18.7.4.3:
 *   Intermediate: 18.4.3.3 zone and spacing (305), 18.4.3.4 first tie at half the spacing (305), 18.4.3.5 with Table 10.7.6.5.2 beyond it (305, 167); 25.7.4 hoops have seismic hooks (523).
 *   Special: 18.7.2.1 least side 300 mm and 0.4 of the other (316), 18.7.4.1 steel 1 to 6 %, 18.7.4.3 1.25 ld in half the clear height, 18.7.4.4 laps (317, 318), 18.7.5.1 zone, 18.7.5.2 (e) 350 mm between held bars and (f) with
 *   Pu over 0.3 Ag f'c or f'c over 70 MPa each bar held, 200 mm (318), 18.7.5.3 spacing (319), Table 18.7.5.4 quantity, 18.7.5.5 beyond the zone (320), 18.7.5.7 cover over 100 mm; 19.2.1.1 f'c of 21 MPa or more, lightweight 35 at most (367).
 *   Over a floor the first tie at half the spacing: 10.7.6.2 (166). 318-25 lets 18.7.4.3 be met also with Ktr of 1.2 db (336): that is not worked out here.
 * Not checked, and always said: shear from the strengths of the ends (18.4.3.1, 18.7.6), strong column and weak beam (18.7.3), the joints (18.4.4, 18.8), columns under walls that stop (18.4.3.6, 18.7.5.6), the kind of steel (20.2.2.5),
 *   the foot in a footing: ties that go on into it near its edge, hooks turned to the axis (18.13.2.3, 18.13.2.4; categories D, E and F, 18.13.2.1).
 */
import { develop, lap as lapLen } from './anchorage.js';

export const FRAMES = Object.freeze(['ordinary', 'intermediate', 'special']), OWN = Object.freeze([...FRAMES, 'none']);
export const FORCE_MOST = 1e6, SHORT = 300, ZONES = Object.freeze(['fr-s', 'fr-zone', 'fr-first', 'fr-mid', 'fr-shear', 'fr-lap-s']);
const EPS = 1, r1 = (v) => Math.round(v * 10) / 10, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), most = (l) => Math.max(0, ...l);

export const frameOf = (el, settings) => (el.kind === 'column' || el.kind === 'beam' ? el.frame || settings.frame || null : null);
export const gradeOf = (fy) => (fy >= 410 && fy <= 425 ? 420 : fy >= 545 && fy <= 555 ? 550 : null);

export function clearParts(joints, H) {
  const all = []; let from = 0;
  for (const j of joints) { if (j.low - from > EPS) all.push([from, j.low]); from = Math.max(from, Math.min(H, j.high)); }
  if (H - from > EPS) all.push([from, H]);
  return { parts: all.filter(([a, b]) => b - a >= SHORT), stubs: all.filter(([a, b]) => b - a < SHORT) };
}

export function heldSpan(info, el, lb) {
  const xs = info.positions.map((p) => p[0]), ys = info.positions.map((p) => p[1]), H = info.held, both = el.ties.hook === 135 && el.ties.inner?.ends === 135, hoops = new Set(info.cross.filter((q) => q.ring && el.ties.hook === 135).flatMap((q) => q.ring.map((i) => q.side + i)));
  let hx = 0, n = el.ties.hook === 135 ? 4 : 0, each = true, seismic = el.ties.hook === 135;
  for (const [side, count, half] of [['w', el.long.nw, Math.max(...xs)], ['d', el.long.nd, Math.max(...ys)]]) {
    const step = 2 * half / (count - 1), at = [0, ...H.held[side], count - 1]; hx = Math.max(hx, ...at.slice(1).map((i, k) => (i - at[k]) * step));
    if (H.held[side].length < count - 2) each = false;
    for (const i of H.held[side]) { const s = hoops.has(side + i) || both; if (!s) seismic = false; n += s ? 2 : 1; }   // with one hook of 90° a crosstie holds one of its two bars with a seismic hook
  }
  return { hx, each, seismic, n };
}

export function limitsOf(kind, { el, lb, least = lb.db, fy, hx = 350, lu }) {
  const small = Math.min(el.w, el.d), big = Math.max(el.w, el.d), g = gradeOf(fy), lo = Math.max(big, lu / 6, 450); if (!g) return { lo, s: null, mid: null, lap: null };
  if (kind === 'intermediate') return { lo, s: Math.min(g === 420 ? 8 * least : 6 * least, g === 420 ? 200 : 150, small / 2), mid: null, lap: null };
  const so = clamp(100 + (350 - hx) / 3, 100, 150), k = (g === 420 ? 6 : 5) * least, s = Math.min(small / 4, k, so); return { lo, s, mid: Math.min(150, k), lap: s, so };
}

export function measure(all, from, to, lo, s, ends = [true, true]) {
  const zs = all.filter((z) => z >= from - 0.5 && z <= to + 0.5); if (!zs.length) return { zone: to - from, first: [Infinity, Infinity], mid: 0, all: to - from, reach: [0, 0], none: true };
  const gaps = zs.slice(1).map((z, i) => ({ a: zs[i] - from, b: to - z, g: z - zs[i] })), in_ = (q) => (ends[0] && q.a < lo - EPS) || (ends[1] && q.b < lo - EPS);   // it begins inside the zone of one of the two faces
  const chain = (l) => { let d = l[0]; for (let i = 1; i < l.length && l[i] - l[i - 1] <= s + 0.5; i++) d = l[i]; return d; };
  return { zone: most(gaps.filter(in_).map((q) => q.g)), mid: most(gaps.filter((q) => !in_(q)).map((q) => q.g)), all: most(gaps.map((q) => q.g)), first: [zs[0] - from, to - zs.at(-1)], reach: [chain(zs.map((z) => z - from)), chain(zs.map((z) => to - z).reverse())] };
}

export function legsAt(info, level) {
  const n = { w: 2, d: 2 }, held = info.held.held;
  for (const q of info.cross) if (q.level === level && (q.ring || [q.i]).every((i) => held[q.side].includes(i))) n[q.side] += q.ring ? 2 : 1;
  return n;
}

/** The depth to the middle of the bars beyond the middle of the section, for each way of bending: less than to the farthest bars, as those at the sides count too. */
const depths = (info, el) => [[0, el.w, el.d], [1, el.d, el.w]].map(([k, h, b]) => { const far = info.positions.map((p) => p[k]).filter((v) => v > EPS); return { d: h / 2 + far.reduce((s, v) => s + v, 0) / far.length, b }; });

/** The two limits of the ties for shear (Table 10.7.6.5.2) and up to what shear carried by them the wide one does, kN. */
function shearLimits(info, el, fc) {
  const D = depths(info, el), d = Math.min(...D.map((q) => q.d)); return { d, wide: Math.min(d / 2, 600), tight: Math.min(d / 4, 300), V: Math.min(...D.map((q) => 0.33 * Math.min(Math.sqrt(fc), 8.3) * q.b * q.d)) / 1000 };
}

export function lapLeast(bar, other, o) {
  const opts = { ...o, compression: false, lapClass: 'B', lapPct: 100 }, a = lapLen(bar, opts); if (!other || other.db === bar.db) return a;
  const [small, big] = other.db < bar.db ? [other, bar] : [bar, other], l = lapLen(small, opts), d = develop(big, opts); return d.value > l.value ? { ...d } : l;
}

/** The laps that lie in a column: with the bars from below, and those of its own bars where they are longer than the stock. [{ a, b, other }] */
export function lapsIn(el, info, below, bars) {
  const own = [...new Map(info.ownLaps.map((l) => [Math.round(l.at), { a: l.at - l.provided / 2, b: l.at + l.provided / 2, other: null }])).values()];
  return [...(below ? [{ a: info.start || 0, b: below.provided, other: bars.get(below.bar), foot: true }] : []), ...own];
}

export function frameIntro(el, ctx, { note, clause }) {
  const S = ctx.settings, kind = frameOf(el, S), b = el.kind === 'beam' ? 'b-' : ''; if (!kind) return { out: [], kind, stop: true };
  if (S.code === 'ec2') return { out: [note('frame', 'frame-ec', '', { frame: kind })], kind, stop: true };
  if (kind === 'none') return { out: [note('frame', b ? 'frame-b-none' : 'frame-none', clause('18.14'), {})], kind, stop: true };
  return { out: [note('frame', 'frame', '', { frame: kind, own: el.frame ? 'own' : 'project' }), note('frame-not', 'frame-not-' + b + kind, '', {})], kind, stop: false };
}

export function frameChecks(el, info, ctx, { mk, note, clause, below, lapOf }) {
  const { out, kind, stop } = frameIntro(el, ctx, { note, clause }); if (stop) return out; const S = ctx.settings, ask = (id, code, cl, vars = {}) => ({ ...note(id, code, cl ? clause(cl) : '', vars), ask: true });
  const open = S.jointTies === 'open' && !!info.runs?.joints.length;   // 15.3.1.1: only of a frame that resists no earthquake
  if (kind === 'ordinary') return out;   // the joint left without ties says already of what frames that holds (joint-ties.js)
  const special = kind === 'special', c = (a, b) => clause(special ? a : b), F = info.frame, lb = ctx.bars.get(el.long.bar), tb = ctx.bars.get(el.ties.bar), pct = (v) => v * 100, H = el.z1 - el.z0;
  const fail = (id, code, cl, vars = {}) => ({ id, code, clause: cl ? clause(cl) : '', status: 'fail', severity: 'warning', vars });
  if (open) { const vars = { frame: kind }; out.push(info.runs.joints.some((j) => j.left) ? fail('fr-open', 'fr-open', '15.3.1.1', vars) : note('fr-open', 'fr-open', clause('15.3.1.1'), vars)); }
  out.push(note('fr-clear', F.beams ? 'fr-clear' : 'fr-clear-none', '', { list: F.parts.map(([a, b]) => Math.round(b - a)).join(', ') })); if (!F.parts.length) return [...out, ask('fr-no-clear', 'fr-no-clear', '')];
  if (F.stubs.length) out.push(ask('fr-stub', 'fr-stub', '', { n: F.stubs.length, mm: Math.round(Math.max(...F.stubs.map(([a, b]) => b - a))) }));
  const g = gradeOf(S.fy), lapped = lapsIn(el, info, below, ctx.bars), least = Math.min(lb.db, ...lapped.map((l) => l.other?.db ?? Infinity)), held = heldSpan(info, el, lb), low = Math.min(...F.parts.map(([a, b]) => b - a));
  if (!g) out.push(special ? fail('fr-fy', 'fr-fy', '20.2.2.5', { fy: S.fy }) : ask('fr-fy', 'fr-fy-int', '18.4.3.3', { fy: S.fy }));
  out.push(el.ties.hook === 135 ? { ...note('fr-hook', 'fr-hook', clause('25.7.4')), status: 'ok' } : fail('fr-hook', 'fr-hook', '25.7.4', {}));
  if (special) {
    out.push(mk('fr-size', 'fr-size', clause('18.7.2.1 (a)'), Math.min(el.w, el.d), 300, '>=', 'mm'), mk('fr-ratio', 'fr-ratio', clause('18.7.2.1 (b)'), pct(Math.min(el.w, el.d) / Math.max(el.w, el.d)), 40, '>=', 'pct'),
      mk('fr-fc', 'fr-fc', clause('19.2.1.1'), S.fc, 21, '>=', 'MPa'), ...(S.lambda < 1 ? [mk('fr-fc-light', 'fr-fc-light', clause('19.2.1.1 (d)'), S.fc, 35, '<=', 'MPa')] : []),
      mk('fr-rho', 'fr-rho', clause('18.7.4.1'), pct(info.positions.length * lb.area / (el.w * el.d)), 6, '<=', 'pct'), mk('fr-cover', 'fr-cover', clause('18.7.5.7'), el.cover, 100, '<=', 'mm'));
    const ld = develop(lb, { ...lapOf, compression: false }); out.push(mk('fr-ld', 'fr-ld', clause('18.7.4.3'), 1.25 * ld.value, low / 2, '<=', 'mm', { bar: el.long.bar, ld: r1(ld.value) }));
  }
  const pu = Number.isFinite(el.pu) ? el.pu : null, Ag = el.w * el.d, limP = 0.3 * Ag * S.fc / 1000, high = special && (S.fc > 70 || (pu !== null && pu > limP)), bc = { w: el.w - 2 * el.cover, d: el.d - 2 * el.cover }, Ach = bc.w * bc.d;
  if (special) {
    out.push(mk('fr-hx', 'fr-hx', clause(high ? '18.7.5.2 (f)' : '18.7.5.2 (e)'), held.hx, high ? 200 : 350, '<=', 'mm'));
    if (high && !(held.each && held.seismic)) out.push(fail('fr-each', held.each ? 'fr-each-hook' : 'fr-each', '18.7.5.2 (f)'));
    if (pu === null) out.push(ask('fr-pu', S.fc > 70 ? 'fr-pu-high' : 'fr-pu', 'Table 18.7.5.4, 18.7.5.2 (f)', { limit: Math.round(limP) }));
  }
  const axial = high && pu !== null, loose = axial && held.n <= 2;   // kn has no value with two or fewer bars held by a corner or a hook of 135°: what the force asks for is not known then, and said so
  const need = Math.max(0.3 * (Ag / Ach - 1) * S.fc / S.fy, 0.09 * S.fc / S.fy, axial && !loose ? 0.2 * Math.max(1, S.fc / 175 + 0.6) * held.n / (held.n - 2) * pu * 1000 / (S.fy * Ach) : 0);
  if (loose) out.push(ask('fr-ash-loose', 'fr-ash-loose', 'Table 18.7.5.4', { n: held.n }));
  F.parts.forEach(([from, to], i) => {
    const L = limitsOf(kind, { el, lb, least, fy: S.fy, hx: held.hx, lu: to - from }), M = measure(info.stations, from, to, L.lo, Math.max(L.s || 0, el.ties.ends.s)), at = { z0: Math.round(from), z1: Math.round(to) };
    if (L.s) out.push(mk('fr-s:' + i, 'fr-s', c('18.7.5.3', '18.4.3.3'), M.zone, L.s, '<=', 'mm', { ...at, lo: Math.round(L.lo) }));
    out.push(mk('fr-zone:' + i, 'fr-zone', c('18.7.5.1', '18.4.3.3'), Math.min(...M.reach), Math.min(L.lo, to - from - M.first.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)), '>=', 'mm', at));
    const s = Math.min(M.zone || Infinity, L.s || Infinity); if (Number.isFinite(s)) out.push(mk('fr-first:' + i, 'fr-first', c('10.7.6.2', '18.4.3.4'), M.none ? to - from : Math.max(...M.first), s / 2, '<=', 'mm', at));
    if (special) {
      if (L.mid) out.push(mk('fr-mid:' + i, 'fr-mid', clause('18.7.5.5'), M.mid, L.mid, '<=', 'mm', at));
      const levels = info.stations.map((z, k) => ({ z, k })).filter(({ z }) => z >= from - 0.5 && z <= to + 0.5 && (z - from < L.lo + EPS || to - z < L.lo + EPS)), legs = levels.map(({ k }) => legsAt(info, k));
      for (const side of ['w', 'd']) { const n = legs.length ? Math.min(...legs.map((l) => l[side])) : 0, A = n * tb.area; if (!loose || A < need * M.zone * bc[side] - 1e-6) out.push(mk('fr-ash-' + side + ':' + i, 'fr-ash-' + side, clause('Table 18.7.5.4'), A, need * M.zone * bc[side], '>=', 'mm²', { ...at, n, bar: el.ties.bar, s: r1(M.zone), enough: Math.floor(A / (need * bc[side])) })); }
    } else {
      const { d, wide, tight, V } = shearLimits(info, el, S.fc), vars = { ...at, d: Math.round(d), v: Math.round(V) }, vs = Number.isFinite(el.vs) ? el.vs : null;
      if (M.all <= wide + EPS && M.all > tight + 1e-6 && vs === null) out.push(ask('fr-shear:' + i, 'fr-shear-ask', '18.4.3.5, Table 10.7.6.5.2', { ...vars, s: r1(M.all), wide: r1(wide), tight: r1(tight) }));
      else out.push(mk('fr-shear:' + i, 'fr-shear', clause('18.4.3.5, Table 10.7.6.5.2'), M.all, M.all > wide ? wide : vs !== null && vs <= V ? wide : tight, '<=', 'mm', vars));
    }
  });
  if (special) out.push(...lapChecks(el, info, ctx, { mk, clause, ask, fail, below, lapOf, lapped, held, least }));
  if (F.beams && !S.jointTies && out.some((q) => q.status === 'fail' && ZONES.includes(q.code))) out.push(note('fr-joint-off', 'fr-joint-off', '', {}));   // the ties run from end to end of the column, whatever is typed: no zone begins at a beam
  return out;
}

function lapChecks(el, info, ctx, { mk, clause, ask, fail, below, lapOf, lapped, held, least }) {
  const out = [], F = info.frame, lb = ctx.bars.get(el.long.bar), S = ctx.settings, s = limitsOf('special', { el, lb, least, fy: S.fy, hx: held.hx, lu: 0 }).lap;
  if (!below) out.push(ask('fr-lap-none', 'fr-lap-none', '18.7.4.4'));
  if (el.top === 'splice' && !info.over) out.push(ask('fr-lap-above', 'fr-lap-above', '18.7.4.4', { mm: Math.round(info.rise) }));
  lapped.forEach((l, i) => {
    const p = F.parts.find(([a, b]) => (l.a + l.b) / 2 >= a && (l.a + l.b) / 2 <= b), at = { z0: Math.round(l.a), z1: Math.round(l.b) }, id = i; if (l.b - l.a <= EPS) { out.push(fail('fr-lap:' + id, 'fr-lap-miss', '18.7.4.4', { start: Math.round(l.a), up: Math.round(l.b) })); return; }
    const lo = p && p[0] + (p[1] - p[0]) / 4, hi = p && p[1] - (p[1] - p[0]) / 4;
    if (!p) out.push(fail('fr-lap:' + id, 'fr-lap-joint', '18.7.4.4', at)); else if (l.a < lo - EPS || l.b > hi + EPS) out.push(fail('fr-lap:' + id, 'fr-lap-place', '18.7.4.4', { ...at, lo: Math.round(lo), hi: Math.round(hi) }));
    const q = lapLeast(lb, l.other, lapOf); out.push(mk('fr-lap-len:' + id, 'fr-lap-len', clause('18.7.4.4') + ', ' + q.clause.replace(/^ACI 318-19 /, ''), l.b - l.a, q.value, '>=', 'mm', at));
    const zs = info.stations, over = zs.slice(1).map((z, k) => [zs[k], z]).filter(([a, b]) => b > l.a + EPS && a < l.b - EPS), gap = Math.max(over.length ? most(over.map(([a, b]) => b - a)) : l.b - l.a, zs.length ? zs[0] - l.a : 0, zs.length ? l.b - zs.at(-1) : 0);
    if (s) out.push(mk('fr-lap-s:' + id, 'fr-lap-s', clause('18.7.4.4, 18.7.5.3'), gap, s, '<=', 'mm', at));
  });
  return out;
}

const down = (v, step = 5) => Math.max(40, Math.floor(v / step + 1e-6) * step), up = (v, step = 25) => Math.ceil(v / step - 1e-6) * step;

export function zonesFor(el, info, ctx, below) {
  const S = ctx.settings, kind = frameOf(el, S), F = info.frame; if (S.code === 'ec2' || !F?.parts.length || (kind !== 'intermediate' && kind !== 'special')) return { why: 'none' }; if (!gradeOf(S.fy)) return { why: 'fy' };
  const lb = ctx.bars.get(el.long.bar), lapped = lapsIn(el, info, below, ctx.bars), least = Math.min(lb.db, ...lapped.map((l) => l.other?.db ?? Infinity)), hx = heldSpan(info, el, lb).hx, T = el.ties, set = [], ties = {}, put = (key, from, to) => { if (from !== to) set.push({ key, from, to }); };
  const all = F.parts.map(([a, b]) => limitsOf(kind, { el, lb, least, fy: S.fy, hx, lu: b - a })), lo = Math.max(...all.map((l) => l.lo)), H = kind === 'intermediate' ? shearLimits(info, el, S.fc) : null, shear = !H ? Infinity : el.vs > H.V ? H.tight : H.wide, s = Math.min(shear, ...all.map((l) => l.s)), es = T.ends.s > s + 1e-6 ? down(s) : T.ends.s, len = T.ends.len < lo - 1e-6 ? up(lo) : T.ends.len;
  const beyond = kind === 'special' ? (lapped.length ? all[0].lap : all[0].mid) : Math.min(shear, 16 * lb.db, 48 * ctx.bars.get(T.bar).db, el.w, el.d), ms = T.s > beyond + 1e-6 ? down(beyond) : T.s, first = T.first > Math.min(es, s) / 2 + 1e-6 ? Math.max(10, Math.floor(Math.min(es, s) / 10 + 1e-6) * 5) : T.first;
  put('hook', T.hook, 135); put('len', T.ends.len, len); put('ends', T.ends.s, es); put('mid', T.s, ms); put('first', T.first, first);
  if (T.hook !== 135) ties.hook = 135; if (len !== T.ends.len || es !== T.ends.s || T.ends.rule) ties.ends = { len, s: es, ...(T.ends.rule ? { rule: null } : {}) }; if (ms !== T.s) ties.s = ms; if (first !== T.first) ties.first = first;
  if (T.rule) ties.rule = null; if (T.rule || T.ends.rule) set.push({ key: 'rule', from: '', to: '' });
  return { patch: { ties }, set };
}

export function lapPlace(el, info, need) {
  const p = info.frame?.parts[0]; if (!p) return { why: 'none' }; const [from, to] = p, lu = to - from, lap = up(need), mid = (from + to) / 2;
  if (lap > lu / 2 + 1e-6) return { why: 'long', lap, half: Math.floor(lu / 2) };
  const lo = from + lu / 4, start = clamp(Math.round((mid - lap / 2) / 5) * 5, Math.ceil(lo), Math.floor(to - lu / 4 - lap)); return { start, lap, rise: start + lap };
}
