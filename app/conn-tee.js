/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-tee.js — a tee at a beam's end (kind 'tee'): its stem on one side of the beam's web, its flange on the support, bolted or welded. At a column's flange or web, at a
 * girder's web, and welded to the flat wall of a rectangular tube, where nothing can be bolted.
 */
import { add, sub, mul, dot, cross, norm, frame } from './geom.js';
import { getProfile } from './profiles.js';
import { edgeMin, enMin } from './bolt-code.js';
import { defineParams, supportFace, copesAt, offWeb, webLap, beamEnd, numText as num, ceil5 } from './connections.js';
import { extendKind } from './conn-kinds.js';
import { tubeColumn } from './conn-shear.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

export const TEE_DEFAULTS = Object.freeze({
  tee: 'WT5x22.5', boltD: 20, hole: 22, grade: 'A325', rows: 3, pitch: 75, edge: 38, ev: 0, gap: 32, gWeb: 65, gauge: 140,   // gauge: between the two bolt lines on the support; gap: the beam's web stops clear of the tee's flange and fillet, not of the support alone
  colJoin: 0, webWeld: 0, weld: 6, allowance: 30, boltL: 0, plateGrade: 'A992', flip: 0,
});
const tee = (name) => { try { const p = getProfile(name); return p?.kind === 'T' ? p : null; } catch { return null; } };

export function buildTee(conn, ctx) {
  const B = ctx.parts.get(conn.beam), C = ctx.parts.get(conn.column), p = conn.params;
  if (!B || !C) return { problems: [t('conn.err.part-missing')] };
  if (B.profile.kind !== 'I') return { problems: [t('sj.err.tee-beam')] };
  const tube = C.profile.kind === 'RHS' && C.m.type !== 'beam', weldOn = p.colJoin === 1 || p.colJoin === 2, shopCol = p.colJoin === 2;
  if (C.profile.kind === 'CHS') return { problems: [t('sj.err.tee-round')] };
  if (C.profile.kind !== 'I' && !tube) return { problems: [t('sj.err.tee-support')] };
  if (tube && !weldOn) return { problems: [t('sj.err.ca-tube-bolts')] };
  const a = tee(p.tee);
  if (!a) return { problems: [t('sj.err.tee-name', { name: String(p.tee) })] };
  const N = B.m[conn.end], O = conn.end === 'start' ? B.m.end : B.m.start, dir = norm(sub(O, N)), S = supportFace(conn, B, C, dir);
  if (S.error) return { problems: [t(S.error)] };
  const bp = B.profile, cp = C.profile, V = B.frame.v, U = B.frame.u, { n, onWeb, girder: gd } = S, bf = tube ? S.flat : onWeb ? S.flat : cp.bf;
  // square to the support in plan, level or sloped; the tee stands plumb on the support, its bolt rows too
  const cosA = dot(dir, n), level = Math.abs(N[2] - O[2]) <= 1, rise = level ? 0 : dir[2] / cosA;
  if (dot(norm([dir[0], dir[1], 0]), n) < 0.9999 || Math.abs(U[2]) > 1e-6 || V[2] < 0.5) return { problems: [t('sj.err.tee-square')] };
  if (!level && gd && (gd.hitTop || gd.hitBottom)) return { problems: [t('conn.err.gd-cope-level')] };
  const face = S.off, cope = gd && (gd.hitTop || gd.hitBottom) ? copesAt(conn, B, S, dir, face + p.gap, p.gap) : null;
  const wLo = cope ? cope.lo : -bp.d / 2 + bp.tf + (bp.r || 0), wHi = cope ? cope.hi : -wLo, ev = p.ev + (cope ? (wLo + wHi) / 2 : 0);
  const zc = N[2] + B.voff * V[2] + (face + p.gWeb - B.voff * dot(V, n)) * rise, at = (h, u, z) => { const q = add(N, add(mul(n, h), mul(U, u))); return [q[0], q[1], zc + z]; };
  const sd = p.flip ? -1 : 1, w2 = bp.tw / 2, u0 = sd * (w2 + a.tw / 2), lat = gd ? 0 : u0 * dot(U, S.across) - S.mid;   // u0: the stem's middle beside the beam's web; lat: from the middle of the support's face
  const rows = Math.max(1, Math.round(p.rows)), L = (rows - 1) * p.pitch + 2 * p.edge, vs = Array.from({ length: rows }, (_, i) => ev + ((rows - 1) / 2 - i) * p.pitch), problems = [];
  const reach = Math.abs(lat) + a.bf / 2;
  if (tube && reach > bf / 2 + 1e-6) return { problems: [t('sj.err.tee-flat', { w: num(2 * reach), flat: num(bf) })] };
  // the section's flange (+v) on the support, its stem out along the beam's web
  const key = conn.id + '.tee', v = mul(n, -1), x = [0, 0, 1], u = cross(v, x), c = at(face + a.d / 2, u0, ev), start = sub(c, mul(x, L / 2)), end = add(c, mul(x, L / 2)), f0 = frame(start, end, 0);
  const plate = { key, type: 'plate', ifc: 'IfcMember', role: t('sj.role.tee'), profileName: a.name, material: p.plateGrade || 'A992', start, end, rotation: Math.atan2(dot(u, f0.v), dot(u, f0.u)) * 180 / Math.PI, position: 'middle', attachTo: shopCol ? conn.column : conn.beam };
  const holes = [], bolts = [], welds = [], bolt = (head, axis, grip, more = {}) => bolts.push({ conn: conn.id, d: p.boltD, length: p.boltL || ceil5(grip + p.allowance), grip, grade: p.grade, head, axis, kind: 'BOLT', ...more });
  // the beam stops clear of the face by the gap at every corner of its end; cut plumb, all of it as far out as the farthest corner
  const plumbEnd = !level && !!B.m.cuts?.some((q) => q.kind === 'plumb' && q.end === conn.end), by = level ? [face + p.gap] : [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => (face + p.gap - dot(add(mul(U, i * bp.width / 2), mul(V, j * bp.depth / 2 + B.voff)), n)) / cosA);
  const setback = plumbEnd ? Math.min(...by) : Math.max(...by);
  for (const z of vs) {
    if (!p.webWeld) {
      holes.push({ target: key, world: at(face + p.gWeb, u0, z), face: 'web', d: p.hole }, { target: conn.beam, world: at(face + p.gWeb, 0, z), face: 'web', d: p.hole });
      bolt(at(face + p.gWeb, u0 + sd * a.tw / 2, z), mul(U, -sd), a.tw + bp.tw, shopCol ? {} : { shop: true });
    }
    if (!weldOn) for (const k of [-1, 1]) {
      const s = u0 + k * p.gauge / 2;
      holes.push({ target: key, world: at(face + a.tf / 2, s, z), face: 'top', d: p.hole }, { target: conn.column, world: at(face, s, z), face: onWeb ? 'web' : dot(dir, C.frame.v) > 0 ? 'top' : 'bottom', d: p.hole });
      bolt(at(face + a.tf, s, z), mul(n, -1), a.tf + S.wall);
    }
  }
  if (p.webWeld) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.beam, key], length: L + 2 * webLap(level, setback, plumbEnd, dir, cosA, zc - N[2] + ev, face, a.d, p.gap), ...whereAt('sj.weld.tee-web') });
  if (weldOn) for (const k of [-1, 1]) welds.push({ conn: conn.id, kind: 'fillet', size: p.weld, between: [conn.column, key], length: L, ...whereAt('sj.weld.tee-flange'), tip: at(face, u0 + k * a.bf / 2, ev + L / 2), edge: a.tf, face: S.wall, ...(shopCol ? {} : { field: true }) });   // down both edges of the flange
  // checks
  const d0 = p.hole, low = (e, code) => { if (e < enMin(1.2, d0)) problems.push(t(code, { e: num(e), min: num(1.2 * d0) })); };
  low(p.edge, 'conn.warn.e1');
  if (rows > 1 && p.pitch < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(p.pitch), min: num(2.2 * d0) }));
  if (!p.webWeld) { if (p.gWeb + d0 / 2 >= a.d) problems.push(t('sj.warn.tee-stem', { d: num(a.d), need: num(Math.ceil(p.gWeb + edgeMin(p.boltD, d0))) })); low(p.gWeb - p.gap, 'conn.warn.st-beam-edge'); }
  if (!p.webWeld && p.gWeb - 0.85 * p.boltD < a.tf + (a.r || 0)) problems.push(t('sj.warn.tee-fillet', { g: num(p.gWeb), min: num(a.tf + (a.r || 0) + 0.85 * p.boltD) }));
  if (p.gap < a.tf + (a.r || 0) - 0.05) problems.push(t('sj.warn.tee-gap', { gap: num(p.gap), min: num(Math.ceil(a.tf + (a.r || 0))) }));   // the beam's end in the tee's own flange or fillet
  if (shopCol && p.webWeld) problems.push(t('sj.warn.ca-no-bolts'));
  if (!weldOn) {
    if (p.gauge / 2 - 0.85 * p.boltD < a.tw / 2 + (a.r || 0)) problems.push(t('sj.warn.tee-gauge', { g: num(p.gauge), min: num(a.tw + 2 * (a.r || 0) + 1.7 * p.boltD) }));
    if (p.gauge / 2 + d0 / 2 >= a.bf / 2) problems.push(t('sj.warn.tee-flange', { w: num(a.bf) }));
    const lines = [-1, 1].map((k) => Math.abs(lat + k * p.gauge / 2));
    if (!onWeb && lines.some((g) => g - d0 / 2 < cp.tw / 2 + (cp.r || 0))) problems.push(t('conn.warn.holes-web'));
    if (!onWeb && lines.some((g) => g + d0 / 2 > cp.bf / 2)) problems.push(t('conn.warn.holes-off-flange'));
  } else if (reach + p.weld > (tube || !onWeb ? bf / 2 : Infinity) + 1e-6) problems.push(t(tube ? 'sj.warn.tee-flat' : 'sj.warn.tee-wide', { w: num(2 * (reach + p.weld)), flat: num(bf) }));
  const cosS = V[2], ride = Math.abs(rise) * Math.max(a.d - p.gWeb, p.gWeb);
  if (gd) { if (ev + L / 2 > gd.hi + 1e-6 || ev - L / 2 < gd.lo - 1e-6) problems.push(t('conn.warn.gd-tab-fit', { l: num(L), clear: num(gd.hi - gd.lo) })); }
  else if (onWeb) {
    if (a.bf > S.flat + 1e-6) problems.push(t('sj.warn.tee-between', { w: num(a.bf), clear: num(S.flat) }));
    if (bp.bf > cp.d - 2 * cp.tf + 1e-6) problems.push(t('conn.warn.web-beam-wide', { bf: num(bp.bf), clear: num(cp.d - 2 * cp.tf) }));
    offWeb(cp, S.mid, a.bf, bp.bf, problems);
  }
  if (ev + L / 2 + ride > wHi / cosS + 1e-6 || ev - L / 2 - ride < wLo / cosS - 1e-6) problems.push(t('sj.warn.tee-deep', { l: num(L), clear: num((wHi - wLo) / cosS) }));
  if (!level) {
    if (!p.webWeld && Math.min(...vs.map((z) => dot(sub(at(face + p.gWeb, 0, z), N), dir))) - setback < edgeMin(p.boltD, d0)) problems.push(t('conn.warn.ca-slope-edge'));
  }
  return {
    setbacks: [{ member: conn.beam, end: conn.end, by: setback }], ...(cope ? { cuts: cope.cuts.map((q) => ({ ...q, member: conn.beam })) } : {}), plates: [plate], holes, bolts, welds, problems: [...new Set(problems)],
    info: { ...(tube ? { tube: 'face' } : {}), face: onWeb ? 'web' : 'flange', skew: 0, ...(level ? {} : { slope: Math.atan2(dir[2], Math.hypot(dir[0], dir[1])) * 180 / Math.PI }), ...(gd ? { girder: cope ? 'cope' : 'clear' } : {}) },
  };
}

/** The first of three common tees whose flange, beside the beam's web, lies on the flat of the tube with room for its welds; none: the widest, and the joint says so. */
function teeFor(state, c) {
  const of = (id) => { const m = state.members.find((q) => q.id === id); return m && getProfile(m.profile, state.profiles); }, C = of(c.column), B = of(c.beam);
  if (!C || !B) return {};
  const m = state.members.find((q) => q.id === c.column), b = state.members.find((q) => q.id === c.beam), f = frame(m.start, m.end, m.rotation || 0), d = norm(sub(b[c.end === 'start' ? 'end' : 'start'], b[c.end])), side = Math.abs(dot(d, f.u)) > Math.abs(dot(d, f.v)) ? C.h : C.b;
  const flat = side - 2 * (C.ro || 2 * C.t), fits = ['WT5x22.5', 'WT5x15', 'WT4x9'].find((k) => { const q = tee(k); return q && q.bf + q.tw + (B.tw || 0) + 2 * TEE_DEFAULTS.weld <= flat; });
  return fits && fits !== TEE_DEFAULTS.tee ? { tee: fits } : {};
}

/** Across the support from another beam's tee: the stem on the same side of the two webs, so that both joints have the same bolts. A beam's own first side is another one for a beam that comes from there. */
function beside(state, c) {
  const of = (id) => state.members.find((m) => m.id === id), B = of(c.beam), away = (m, e) => norm(sub(m[e === 'start' ? 'end' : 'start'], m[e])), side = (m, flip) => mul(frame(m.start, m.end, m.rotation || 0).u, flip ? -1 : 1);
  if (!B?.[c.end]) return {};
  const o = state.connections.find((q) => { const m = q.type === 'tee' && q.column === c.column && q.beam !== c.beam ? of(q.beam) : null; if (!m) return false; const d = sub(m[q.end], B[c.end]); return Math.hypot(d[0], d[1]) < 50 && Math.abs(d[2]) < 600 && dot(away(m, q.end), away(B, c.end)) < -0.999; });
  return o && dot(side(B, 0), side(of(o.beam), o.params.flip)) < 0 ? { flip: 1 } : {};
}

defineParams({ tee: { label: 'sj.param.tee', help: 'sj.help.tee' } });
beamEnd('tee', {
  defaults: TEE_DEFAULTS, build: buildTee, analysis: 'pinned', drawnAs: 'clipangle', weldsEnd: (c) => !!c.params?.webWeld,
  notFor: (k, n, x) => k === 'colJoin' && n === 0 && ['RHS', 'CHS'].includes(x.profile(x.c.column)?.kind),
  hides: (p, k) => (k === 'gauge' && p.colJoin > 0) || (k === 'gWeb' && p.webWeld === 1) || (k === 'weld' && !p.webWeld && !p.colJoin) || (p.webWeld === 1 && p.colJoin > 0 && ['boltD', 'hole', 'grade', 'allowance', 'boltL'].includes(k)),
  starts: (state, c) => (tubeColumn(state, c.column) ? { colJoin: 2, ...teeFor(state, c) } : beside(state, c)),
  texts: { undo: 'sj.undo.tee', none: 'sj.tee.none', added: 'sj.tee.added' },
  offer: { icon: 'bi-distribute-vertical', words: ['TEE', 'WT'], help: 'a tee on one side of the web at every free end of the beams that meets a column or another beam\'s web; welded at rectangular tube columns.' },
});
extendKind('tee', { fit: (state, c, params, ctx) => { const tubeCol = tubeColumn(state, c.column, ctx?.by), q = { ...params }; return tubeCol && !q.colJoin ? { params: { ...q, colJoin: 2 }, changes: [{ key: 'colJoin', from: 0, to: 2, why: 'sj.why.tube' }], skip: null } : { params: q, changes: [], skip: null }; } });
