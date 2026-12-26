/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/open-area.js — the reinforcement round an opening in the shell of a tank: the area that the hole takes away, what there is in its place, and whether the welds pass its force on. No DOM, no language. mm, mm², N, MPa.
 *
 * API 650, 13th edition, March 2020, 5.7.1.8 and 5.7.2, pages 5-28, 5-33, 5-41, 5-47, 5-48 and A.1.1, J.3.6.1, read in the document itself. Other standards: not read, nothing is worked out here for them.
 *   Asked:   Dp × t, along the upright line through the center: Dp the hole in the shell, t the thickness that the course needs, for the liquid with its corrosion, for the test, and for an earthquake when one was
 *            worked out; when nothing was calculated, the whole thickness of the plate (5.7.2.1). An opening no larger than one of NPS 2 needs none.
 *   Counted: no farther than Dp over and under the center (5.7.2.3): the thickness the shell has to spare, the pad, and of the neck what lies in the shell and four times its wall outside it, less if its steel is weaker, and nothing
 *            when it is much weaker (5.7.2.3 e, 5.7.2.4). Not counted, and so on the safe side: the welds, the flange, and the little of the neck that reaches inside the shell.
 *   Welds:   the force that goes through the pad and through the neck, each its part of the whole (5.7.2.5, 5.7.2.6), against the fillet round the pad outside the two upright lines that touch the hole, the fillet of the neck, its groove in the
 *            shell and its wall in shear, with the stresses of 5.7.2.8. That is every way the force can take: out of the pad, out of the neck, and out of both into the shell.
 *   When the zones of two openings meet, no metal is counted for both: each keeps its part of the distance between them. A rule of this program, stricter than 5.7.2.9.
 *
 *   strengthOf(name, v, pipe) → { fy, fu, by 'std' | 'typed' | 'pipe' | 'unread' } | null      the least known of a neck; v { code, units, steels }; 'unread': the usual strength of that pipe, not read in its own specification
 *   shellStrength(name, t, v) → { fy, fu } | null      the most known of a shell plate t thick: a neck is compared with it, and against a figure that is too low a weak neck would count
 *   shellNeeds(calc, i) → { liquid, test, quake } mm, corrosion included, null: that load has none; or null when nothing was calculated of that course
 *   areaOf({ S (openings.js sizeOf), z, plates [{ z0, z1, t, CA, needs }], i (its course), Sd, St, fy, fu (of the shell), neck (strengthOf), most (the pad is no thicker), limit { h, with } | null }) → {
 *       asked: is reinforcement asked for      by 'calc' | 'plate'
 *       cases [{ id 'liquid' | 'test' | 'quake' | 'plate', t, need, half, shell, bits [{ h, t, n }] (its heights with their plate and what it needs), pad, neck, f (part of the neck's area that counts), has, short, ok, welds [{ id 'pad' | 'neck' | 'both' | 'wall', force, holds, ok }] | null }]
 *       Dp, limit, neckWhy 'weak' | 'steel' (of the neck, not known) | 'shell' (of the shell) | null, weldWhy 'neck' | 'steel' | null
 *       ok true | false | null, fails [{ id 'area' | 'weld' | 'thick', … }], why null | 'load' | 'near' | 'weld' | 'steel' (enough only if the neck counts, and a steel is not known), worst (the case with the least to spare), free (the largest hole that would need no pad here, mm; Infinity: any) }
 *   improve(x) → [{ pd, pt, by 'thick' | 'wide' | 'both' | 'room', tight? }] pads that would do: the thinnest of its diameter, the smallest of its thickness, or the thinnest that reaches as far as counts; x: what areaOf takes, S with a pad; from: the
 *       thickness to begin with, when it has none yet; fits(d, t): is there room for that pad where it stands. When none of those fits, the widest that does ('room'); when none does at all, the first ones with tight: true
 */
import { PSI, apiOf, findSteel, gradeOf, steelId, yieldOf } from './values.js';
import { materialOf } from '../aisc/materials.js';
import { realPlate } from '../gen-kit.js';

export const RAREA = Object.freeze({ need: '5.7.2.1', limit: '5.7.2.3', shell: '5.7.2.3 d', neck: '5.7.2.3 e, 5.7.2.4', pad: '5.7.2.3 b', fitting: '5.7.2.5', plate: '5.7.2.6', outer: '5.7.2.7', stress: '5.7.2.8', near: '5.7.2.9', other: '5.7.1.8', thick: 'A.1.1' });
/** Parts of the design stress for the welds and for the neck in shear (5.7.2.8), and of a fillet's leg that is its throat. */
export const PART = Object.freeze({ fillet: 0.6, groove: 0.875 * 0.7, neck: 0.8 * 0.875, throat: 0.707 });
const WEAK = Object.freeze({ fy: 0.7, fu: 0.8 }), TOL = 1e-6, NEAR = 0.002;   // A53 Gr B on a steel of 50 ksi is 0.70 of it, and 0.6995 in rounded MPa
export const THINNEST = 5;   // the table of pads begins with it (5.7a)
/** A pad is wider than its own hole by this at least, or it is no pad (gen-tank-open.js). */
export const LEAST_RING = 40;
const THICKEST = 40;   // the fillet round a pad grows no more than this (5.7.2.7)
const KSI = 6.894757, PIPES = /^(A106|API ?5L)( ?GR\.?)? ?B$/i;

export function strengthOf(name, v, pipe = false) {
  const own = (v.steels || []).find((s) => steelId(s.name) === steelId(name)), f = apiOf(findSteel(name, v.code), v.code), g = f ? null : gradeOf(name, v.code), least = (a, b) => (b && b.fy > 0 && b.fu > 0 ? { fy: Math.min(a.fy, b.fy), fu: Math.min(a.fu, b.fu) } : a);
  if (f || g) { const q = f || g; return { ...least({ fy: q.fyBy ? Math.min(...q.fyBy.map((r) => r[2][0])) : q.fy[0], fu: q.fu[0] }, own), by: own ? 'typed' : 'std' }; }
  if (own) return { fy: own.fy, fu: own.fu, by: 'typed' };
  if (!pipe) return null; const q = materialOf(name, { product: 'pipe' }); if (q.ok) return { fy: q.fy, fu: q.fu, by: 'pipe' };
  return PIPES.test(String(name).trim()) ? { fy: 35 * KSI, fu: 60 * KSI, by: 'unread' } : null;
}

export function shellStrength(name, t, v) {
  const fy = yieldOf(name, t, { ...v, steels: v.steels || [] }), q = apiOf(findSteel(name, v.code), v.code) || gradeOf(name, v.code), own = (v.steels || []).find((s) => steelId(s.name) === steelId(name)), fu = Math.max(q?.fu[0] ?? 0, own?.fu ?? 0); if (!(q || own) || !(fy > 0) || !(fu > 0)) return null;
  return { fy: v.units === 'us' ? fy * PSI : fy, fu };
}

export function shellNeeds(calc, i) {
  const c = calc?.courses?.[i]; if (!c || typeof c.design !== 'number' || !Number.isFinite(c.design)) return null; const e = calc.quake?.courses?.[i]?.hoop, t = c.typed ?? c.plate, on = !!calc.quake && !calc.quake.why.length && !calc.quake.free;
  return { liquid: Math.max(0, c.design), test: typeof c.test === 'number' ? Math.max(0, c.test) : null, quake: on && e && e.most > 0 && Number.isFinite(e.s) && t !== null ? e.s / e.most * (t - c.CA) + c.CA : null, lost: on && (!e || e.most === null || !Number.isFinite(e.s)) };
}

/** Stress a steel may take in each case, MPa; ceil: no more than this for any steel (Annex A). */
const allowed = (q, id, ceil) => { const d = Math.min(q.fy * 2 / 3, q.fu * 2 / 5, ceil ?? Infinity); return id === 'test' ? Math.min(q.fy * 3 / 4, q.fu * 3 / 7) : id === 'quake' ? Math.min(1.33 * d, 0.9 * q.fy) : d; };
/** Half of the fillet round a pad, on one side of the upright center line, that lies outside the lines that touch the hole. */
export const outerArc = (d, Dp) => (Dp >= d ? 0 : d * Math.acos(Dp / d));

function caseOf(x, id, half) {
  const { S, z, plates, i, Sd, St, neck } = x, me = plates[i], Dp = S.hole, need = (p) => (id === 'plate' ? p.t : p.needs?.[id] ?? null), t = need(me), CA = id === 'test' || id === 'plate' ? 0 : me.CA, P = S.pad; if (t === null) return null;
  let shell = 0; const bits = []; for (const [a, b] of [[z + Dp / 2, z + half], [z - half, z - Dp / 2]]) for (const p of plates) { const h = Math.min(b, p.z1) - Math.max(a, p.z0), n = need(p); if (h > 1e-6 && n !== null && p.t > n) { shell += h * (p.t - n); const same = bits.find((q) => q.t === p.t && q.n === n); if (same) same.h += h; else bits.push({ h, t: p.t, n }); } }
  const pad = P ? Math.max(0, Math.min(P.d, 2 * half) - P.bore) * P.t : 0, wall = Math.max(0, S.tn - CA), inside = Math.max(0, me.t - CA), out = Math.min(4 * wall, S.proj - (S.flange?.t ?? 0)), steel = x.fy > 0 && x.fu > 0 ? { fy: x.fy, fu: x.fu } : null;
  const weak = !neck || !steel ? null : neck.fy < (WEAK.fy - NEAR) * steel.fy || neck.fu < (WEAK.fu - NEAR) * steel.fu, base = id === 'test' ? St : id === 'quake' && steel ? Math.min(1.33 * Sd, 0.9 * steel.fy) : Sd, may = neck ? allowed(neck, id, x.ceil) : null, f = id === 'plate' || weak !== false || !(base > 0) ? 0 : Math.min(1, may / base);
  const full = 2 * wall * (out + inside), nk = full * f, ask = Dp * t, has = shell + pad + nk, short = Math.max(0, ask - has), q = { id, t, need: ask, half, shell, bits, pad, neck: nk, full, wall, inside, out, f, has, short, ok: short <= ask * TOL + 0.05, base, may, CA, welds: null };
  if (id === 'quake' || !(Sd > 0) || !(base > 0)) return q;   // the welds have no stress of their own for an earthquake in 5.7.2.8
  // what goes through each: its part of the force of the whole reinforcement
  const part = has > 0 ? Math.min(1, ask / has) : 1, Fp = base * pad * part, Fn = base * nk * part, Sn = neck ? Math.min(Sd, allowed(neck, 'liquid', x.ceil)) : null, A = S.weld.neck, B = S.weld.pad, side = Math.PI * S.od / 2, arc = P ? outerArc(P.d, Dp) : 0;
  const outer = P ? PART.throat * B * PART.fillet * Sd * arc : 0, inner = Sn === null ? null : PART.throat * A * PART.fillet * Sn * side, groove = Sn === null ? null : PART.groove * Sn * inside * side, shear = Sn === null ? null : PART.neck * Sn * wall * Math.PI * (S.od - wall) / 2, rest = Math.max(0, Fp - outer), W = [], put = (w, force, holds) => W.push({ id: w, force, holds, ok: force <= holds * (1 + TOL) + 0.5 });
  Object.assign(q, { part, Fp, Fn, Sn, A, B, side, arc, outer, inner, groove, shear, rest });
  if (Sn === null) { if (P) W.push({ id: 'pad', force: Fp, holds: outer, ok: Fp <= outer + 0.5 ? true : null }); q.welds = W; return q; }   // nothing is known of the neck: only the fillet of the pad counts
  if (P) { put('pad', Fp, outer + inner); if (rest > 0.5) put('wall', rest, shear); } if (nk > 0) put('neck', Fn, inner + groove); if (P && nk > 0) put('both', Fp + Fn, outer + groove); q.welds = W; return q;
}

export function areaOf(x) {
  const { S, plates, i, limit = null } = x, Dp = S.hole, me = plates[i], out = { asked: S.need.big, by: me.needs ? 'calc' : 'plate', Dp, limit: null, cases: [], neckWhy: null, weldWhy: null, ok: true, fails: [], why: null, worst: null, free: null, Sd: x.Sd ?? null, neckOf: x.neck, mostPad: Math.min(THICKEST, x.most ?? Infinity), quake: !!me.needs?.quake, lost: !!me.needs?.lost }; if (!out.asked) return out;
  const ids = out.by === 'calc' ? ['liquid', 'test', 'quake'] : ['plate'], half = limit && limit.h < Dp - 0.05 ? Math.max(Dp / 2, limit.h) : Dp, run = (h) => ids.map((id) => caseOf(x, id, h)).filter(Boolean); out.cases = run(half); if (half < Dp) out.limit = { ...limit, h: half };
  if (out.by === 'calc') { if (!x.neck) out.neckWhy = 'steel'; else if (!(x.fy > 0 && x.fu > 0)) out.neckWhy = 'shell'; else if (out.cases.some((c) => c.f === 0)) out.neckWhy = 'weak'; }
  const welds = out.cases.filter((c) => c.id !== 'quake'), blind = welds.some((c) => !c.welds || c.welds.some((w) => w.ok === null)); if (blind) out.weldWhy = x.Sd > 0 ? 'neck' : 'steel';
  out.worst = out.cases.reduce((a, c) => (!a || c.has / Math.max(c.need, 1e-9) < a.has / Math.max(a.need, 1e-9) ? c : a), null);
  const blindNeck = ['steel', 'shell'].includes(out.neckWhy), lacks = (c) => !c.ok && c.short > (blindNeck ? c.full : 0) + c.need * TOL + 0.05;   // a neck of a strength nobody knows may count whole
  const byShort = (a, b) => b.short - a.short, all = out.cases.filter((c) => !c.ok).sort(byShort), sure = all.filter(lacks)[0], bad = sure || all[0], apart = bad && half < Dp ? !run(Dp).some((c) => !c.ok) : false;
  if (bad) { if (out.by === 'plate') { out.ok = null; out.why = 'load'; } else if (apart) { out.ok = null; out.why = 'near'; } else if (!sure) { out.ok = null; out.why = 'steel'; } else out.fails.push({ id: 'area', case: bad.id, short: bad.short, need: bad.need, has: bad.has }); }
  for (const w of ['pad', 'wall', 'neck', 'both']) { const all = welds.flatMap((c) => (c.welds || []).filter((k) => k.id === w && k.ok === false).map((k) => ({ ...k, case: c.id }))).sort((a, b) => b.force / b.holds - a.force / a.holds); if (all.length) out.fails.push({ id: 'weld', weld: w, case: all[0].case, force: all[0].force, holds: all[0].holds }); }
  if (x.most && S.pad && S.pad.t > x.most + 0.05) out.fails.push({ id: 'thick', t: S.pad.t, most: x.most });
  if (out.fails.length) { out.ok = false; out.why = null; } else if (out.ok && blind) { out.ok = null; out.why = 'weld'; }
  // the largest hole that this plate and this neck make good by themselves
  if (out.by === 'calc' && !(blindNeck && out.cases.some((c) => c.t > me.t - c.t + 1e-9))) out.free = Math.min(...out.cases.map((c) => { const spare = Math.max(0, me.t - c.t); return c.t <= spare + 1e-9 ? Infinity : c.neck / (c.t - spare); })); return out;
}

export function improve(x) {
  const { S, from = null, fits = null } = x, me = x.plates[x.i], P = S.pad, most = Math.min(THICKEST, x.most ?? Infinity), far = Math.ceil(2 * S.hole / 5) * 5, out = [];
  const does = (d, t) => areaOf({ ...x, S: { ...S, pad: { d, t, bore: P.bore }, weld: { ...S.weld, pad: Math.min(THICKEST, me.t, t) } } }).ok === true, plates = (v) => { const l = []; for (let t = realPlate(v); t <= most + 0.05; t = realPlate(t + 0.2)) l.push(t); return l; }, put = (pd, pt, by) => out.push({ pd, pt, by });
  const least = Math.max(from ?? (P.t > most ? THINNEST : P.t), THINNEST), t1 = plates(least)   // none thinner than the table has
    .find((t) => does(P.d, t)); if (t1 !== undefined) put(P.d, t1, 'thick');
  if (from === null && P.t >= THINNEST - 0.25 && P.t <= most + 0.05) for (let d = Math.ceil((P.d + 1) / 5) * 5; d <= far; d += 5) if (does(d, P.t)) { put(d, P.t, 'wide'); break; }
  if (!out.length && (P.d < far || P.t > most)) { const d = Math.max(P.d, far), t = plates(least).find((q) => does(d, q)); if (t !== undefined) put(d, t, 'both'); }
  if (!fits || !out.length) return out; const good = out.filter((b) => fits(b.pd, b.pt)); if (good.length) return good;
  for (let d = Math.floor((Math.max(...out.map((b) => b.pd)) - 1) / 5) * 5; d >= P.bore + LEAST_RING; d -= 5) { const l = plates(least), k = l.findIndex((q) => does(d, q)), t = k < 0 ? undefined : l.slice(k, k + 3).find((q) => fits(d, q)); if (t !== undefined) return [{ pd: d, pt: t, by: 'room' }]; }
  return out.map((b) => ({ ...b, tight: true }));
}
