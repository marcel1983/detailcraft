/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-moment.js — more ways to make a moment connection (extendKind('moment', …), conn-kinds.js): the beam's flanges groove welded to the column
 * itself, and column stiffeners and doublers (conn-stiff.js) with either way. No DOM. mm.
 *
 * flangeJoin 1: the beam's end is cut to stand off the column's flange by the root opening, its flanges are beveled, a hole beside each flange in its
 * web lets the welder (and the backing bar) through, and its web is bolted to the same plate as with flange plates. Only complete joint penetration.
 *   wBottom 0  both flanges are welded from above, as on site: the bottom one's backing bar is under it
 *           1  the bottom flange is welded from below, its backing bar on it, inside the beam
 *
 * The hole's shape is a part cut (access-hole.js). Its least sizes, when the project is to AISC: 360-22 J1.6. A root opening of 6 mm (1/4 in.) with a
 * 45° bevel and one of 10 mm (3/8 in.) with 30° are the usual pairs with a backing bar.
 *
 * At a column's web the flanges are welded to two plates between the column's flanges, and the web can be welded too (conn-weldweb.js). rbsC over 0: the flanges are cut back
 * along an arc (rbs-cut.js), rbsA from the column's face and rbsB long. preq says that it is one of the prequalified connections of AISC 358 (conn-seismic.js).
 */
import { add, sub, mul, dot, norm, frame } from './geom.js';
import { buildMoment, buildShearTab, supportFace, columnFace, grooveOf, grooveProblems, num, ceil5, plName, defineParams } from './connections.js';
import { extendKind, allParams } from './conn-kinds.js';
import { STIFF_MORE, stiffHides, levelsFor, stiffen, stiffMirrored } from './conn-stiff.js';
import { enMin } from './bolt-code.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';
import { backSlope } from './access-hole.js';
import './rbs-cut.js';
import { WEB_JOIN, webHides, joinWeb, flangeSeats } from './conn-weldweb.js';
import { TUBE_FLANGE, tubeHides, ringPlates } from './conn-tubeflange.js';
import { withSeismic } from './conn-seismic.js';

const WELDED = { wBottom: 0, wBevel: 45, wRoot: 6, wBack: 1, barT: 10, barW: 25, barExt: 25, barWeld: 0, holeH: 0, holeL: 0, holeR: 10, holeSlope: 30 }, LATER = { holeWay: 0 };
const PLATED = new Set(['plumb', 'out', 'baseH', 'baseW', 'pad', 'gap']);   // settings of the web's plate that a welded beam has no use for: it always stops at the root opening
const HOLE_LEAST = 19, RUN_LEAST = 38, HOLE_MOST = 50, RADIUS_LEAST = 9.5;   // mm: J1.6

/** The access holes of a beam of section bp: { h, r, slope, run } with what is left to choose worked out; run is the straight part from the flange's end. */
export function holeSizes(p, bp) {
  const toe = p.wBevel > 0 ? bp.tf * Math.tan(p.wBevel * Math.PI / 180) : 0, bar = p.wBevel > 0 && p.wBack === 1 ? p.barT : 0;
  return { toe, h: p.holeH || Math.max(ceil5(Math.max(bp.tw, HOLE_LEAST)), ceil5(bar + 15)), r: p.holeR, slope: p.holeSlope, run: p.holeL || ceil5(toe + Math.max(1.5 * bp.tw, RUN_LEAST)) };
}

/** The same for the holes of AWS D1.8:2021 6.11.1.2 (holeWay 1), as detailed: meet the flange as far from the toe of the bevel as it is thick, 12 mm at least; the middle of the radius 20 mm
 *  off the flange, or 3/4 of a flange over 25 mm; and three flange thicknesses from the end, or more, so that the hole comes back at 25° at the most. */
export function backHole(p, bp) {
  const H = holeSizes(p, bp), meet = H.toe + Math.max(bp.tf, 12), up = bp.tf <= 25.4 ? 20 : Math.max(20, 0.75 * bp.tf), h = p.holeH || Math.ceil(up + p.holeR), y = h - p.holeR, s = 25 * Math.PI / 180, least = Math.max(3 * bp.tf, meet + (y * Math.cos(s) - p.holeR) / Math.sin(s));
  const run = p.holeL || ceil5(least); return { ...H, h, run, meet, slope: backSlope({ h, r: p.holeR, a: run, meet }), least, up };
}

/** What AISC 360-22 J1.6 asks of these holes in a section bp, when the project is to AISC. thick: of the thickest flange at the joint. */
export function holeLeast(H, bp, thick, say) {
  if (enMin(1, 1) >= 0) return;
  const h = Math.min(Math.max(bp.tw, HOLE_LEAST), HOLE_MOST), l = H.toe + Math.max(1.5 * bp.tw, RUN_LEAST);
  if (H.h < h - 0.05) say('moment.warn.hole-low', { h: num(H.h), need: num(h) });
  if (H.run < l - 0.05) say('moment.warn.hole-short', { l: num(H.run), need: num(l) });
  if (H.r < RADIUS_LEAST) say('moment.warn.hole-sharp', { r: num(H.r), need: '10' });
  if (thick > 50.8) say('moment.warn.heavy');
}

function buildWelded(c, ctx) {
  const B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), p = allParams(c), no = (k, v) => ({ problems: [t(k, v)] });
  if (!B || !C) return no('conn.err.part-missing');
  const tube = C.profile.kind === 'RHS' && C.m.type !== 'beam', ring = tube && p.wTube === 2;
  if (tube && B.profile.kind === 'I' && !p.wTube) return no('moment.err.tube-way');
  if (B.profile.kind !== 'I' || !(C.profile.kind === 'I' || tube) || C.m.type === 'beam') return no('conn.err.wf-kind');
  const N = B.m[c.end], O = c.end === 'start' ? B.m.end : B.m.start, dir = norm(sub(O, N)), S = supportFace({ ...c, params: {} }, B, C, dir);
  if (S.error) return no(S.error);
  const bp = B.profile, cp = C.profile, U = B.frame.u, V = B.frame.v, n = S.n, cos = dot(dir, n);
  if (cos < 0.866 || dot(norm([dir[0], dir[1], 0]), n) < 0.9999 || Math.abs(U[2]) > 1e-3 || V[2] < 0) return no('conn.err.mo-square');
  const q = { ...p, wJoint: 1, wDepth: 0, wThroat: 0, wDouble: 0 }, G = grooveOf(q, 'w', bp.tf), H = (p.holeWay === 1 ? backHole : holeSizes)({ ...p, wBevel: G.bevel }, bp), bar = G.bevel > 0 && p.wBack === 1, inner = bp.d / 2 - bp.tf;
  if (2 * inner - 2 * H.h < 20) return no('moment.err.hole-room', { h: num(H.h), d: num(2 * inner) });

  if (tube && Math.abs(dir[2]) > 1e-6) return no('moment.err.tube-level');
  if (tube && Math.abs(S.mid) > 0.5 || ring && !(p.rgExt >= 40 && p.rgSide >= 30)) return no(Math.abs(S.mid) > 0.5 ? 'moment.err.tube-off' : 'moment.err.ring-size');
  if (tube && !ring && bp.bf > S.flat + 0.05) return no('moment.err.tube-flat', { b: num(bp.bf), flat: num(S.flat) });
  const seated = S.onWeb, tips = cp.bf / 2, stand = seated ? tips + p.cwExt : ring ? S.off + p.rgExt : S.off, W = seated ? tips - S.off + p.width + p.cwExt : p.width;   // stand: from the column's line to what the flanges are welded to
  if (seated && (Math.abs(dir[2]) > 1e-6 || Math.abs(S.mid) > 0.5)) return no('moment.err.web-level');
  if (seated && !(p.cwExt >= 10)) return no('moment.err.seat-ext');

  // the plate on the web, as with flange plates; the beam stops at the root opening. Its end is cut plumb when it slopes
  const level = Math.abs(dir[2]) < 1e-6, plumbed = level ? ctx : { ...ctx, parts: new Map([...ctx.parts, [c.beam, { ...B, m: { ...B.m, cuts: [...(B.m.cuts || []), { kind: 'plumb', end: c.end }] } }]]) };
  const tab = buildShearTab({ ...c, ...(tube ? { type: 'sheartab' } : {}), params: { ...p, pad: 0, plumb: 1, ...(seated ? { out: 1, gap: G.root + p.cwExt, eh: p.eh + p.cwExt, width: p.width + p.cwExt } : { gap: G.root, out: 0, baseH: 0 }), ...(tube ? { tubeWay: 1, tabExt: ring ? p.rgExt : 0 } : {}) } }, plumbed);
  if (!tab.plates) return tab;
  if (tube && p.wWeb) return no('moment.err.tube-web');
  const problems = [...tab.problems], say = (k, v) => problems.push(t(k, v)), plates = [...tab.plates], welds = [...tab.welds];
  if (p.wWeb) { const j = joinWeb(c, p, { tab, W, G, hole: H, inner, dir, U, V, sd: p.flip ? -1 : 1, level, gap: stand - S.off + G.root, onWeb: seated, say }); plates.splice(0, plates.length, ...j.plates); welds.splice(0, welds.length, ...j.welds); }
  const at = (s, u, v) => add(N, add(mul(dir, s), add(mul(U, u), mul(V, v + B.voff)))), lean = dot(V, n);
  grooveProblems(q, 'w', G, bp.tf, problems);
  const seats = seated ? flangeSeats(c, p, { S, cp, bp, at, stand, say, V, inner }) : ring ? ringPlates(c, p, { S, cp, C, bp, at, say, V, inner }) : null; if (seats) { plates.push(...seats.plates); welds.push(...seats.welds); }

  for (const sg of [1, -1]) {
    const up = sg > 0 || p.wBottom !== 1, open = mul(V, up ? 1 : -1), key = c.id + (sg > 0 ? '.bar1' : '.bar2');   // the way its bevel opens
    const w = { conn: c.id, kind: 'cjp', size: 0, between: [c.beam, seats ? seats.keys[sg > 0 ? 0 : 1] : c.column], length: bp.bf, ...whereAt((seats ? (ring ? 'moment.weld.ring-' : 'moment.weld.seat-') : tube ? 'moment.weld.wall-' : 'moment.weld.') + (sg > 0 ? 'top' : 'bottom')), open, zone: sg };
    if (G.groove) w.groove = { ...G.groove };
    welds.push(w);
    if (!bar) continue;
    const off = sg < 0 && p.barOff === 1;   // taken off once the flange is welded, the root gouged and closed with a fillet
    if (off && p.wReinf > 0) welds.push({ conn: c.id, kind: 'fillet', size: p.wReinf, between: [seats ? seats.keys[1] : c.column, c.beam], length: bp.bf, ...whereAt('moment.weld.reinf'), zone: sg, across: G.root });
    // on the side away from the bevel, its nearest corner against the column
    const face = sg * (sg > 0 === up ? inner : bp.d / 2), v = face + (up ? -1 : 1) * p.barT / 2, s = (S.off + p.barT / 2 * Math.abs(lean) - (v + B.voff) * lean) / cos + p.barW / 2 + (seats ? stand - S.off + (G.root - p.barW) / 2 : 0), l = bp.bf / 2 + p.barExt, a = at(s, -l, v), b = at(s, l, v), f = frame(a, b, 0);
    plates.push({ key, role: t(off ? 'moment.role.bar-off' : 'moment.role.bar'), profileName: plName(p.barT, p.barW), material: p.plateGrade || 'A36', start: a, end: b, rotation: Math.atan2(-dot(V, f.u), dot(V, f.v)) * 180 / Math.PI, position: 'middle', attachTo: c.beam });
    if (p.barWeld > 0 && !off) welds.push({ conn: c.id, kind: 'fillet', size: p.barWeld, between: [seats ? seats.keys[sg > 0 ? 0 : 1] : c.column, key], length: 2 * l, ...whereAt(ring ? 'moment.weld.bar-ring' : tube ? 'moment.weld.bar-wall' : 'moment.weld.bar') });
  }
  const cuts = [1, -1].map((sg) => ({ member: c.beam, kind: 'access', end: c.end, up: mul(V, sg), flange: sg > 0 ? 'top' : 'bottom', h: H.h, r: H.r, slope: H.slope, run: H.run, ...(H.meet ? { meet: H.meet } : {}) }));
  if (p.rbsC > 0) {   // both tips of both flanges
    const from = p.rbsA - (stand - S.off) - G.root;   // on the beam, from its own end
    if (!level) return no('moment.err.rbs-level');
    if (!(p.rbsB >= 10) || p.rbsC > p.rbsB / 2 || from < 0 || 2 * p.rbsC > bp.bf - bp.tw - 2 * (bp.r || 0)) return no('moment.err.rbs-shape', { c: num(p.rbsC), max: num(Math.min(p.rbsB / 2, (bp.bf - bp.tw) / 2 - (bp.r || 0))), a: num(stand - S.off + G.root) });
    for (const sg of [1, -1]) for (const side of [1, -1]) cuts.push({ member: c.beam, kind: 'rbs', end: c.end, up: mul(V, sg), out: mul(U, side), at: at(S.off + p.rbsA, 0, 0), b: p.rbsB, c: p.rbsC });
  }

  // what does not fit, and the least sizes of the holes
  if (bar && !(p.barT > 0 && p.barW > 0)) return no('moment.err.bar');
  if (H.meet && !(H.slope >= 5 && H.slope <= 60 && H.r < H.h)) return no('moment.err.hole-back');
  if (!H.meet && (H.r > H.h + 1e-6 || H.slope < 10 || H.slope > 60)) return no('moment.err.hole-shape', { h: num(H.h) });
  if (bar && p.barT > H.h - 1) say('moment.warn.bar-high', { t: num(p.barT), h: num(H.h) });
  if (bar && p.barW > G.root + H.run + 1e-6) say('moment.warn.bar-long', { w: num(p.barW), l: num(G.root + H.run) });
  if (bar && p.barW < G.root + bp.tf / 2) say('moment.warn.bar-short', { w: num(p.barW) });
  if (H.meet) { if (H.slope > 25.05 || H.run < 3 * bp.tf - 0.05 || H.h - H.r < H.up - 0.05 || H.r < RADIUS_LEAST) say('moment.warn.hole-back'); } else holeLeast(H, bp, Math.max(bp.tf, tube ? cp.t : cp.tf), say);
  if (!seated && !tube && bp.bf > cp.bf + 1e-6) say('moment.warn.flange-wide', { b: num(bp.bf), c: num(cp.bf) });
  const high = (Math.max(1, Math.round(p.rows)) - 1) * p.pitch / 2 + p.edge + Math.abs(p.ev + (p.lift || 0)), room = inner - H.h - p.width * Math.abs(lean) / cos / 2;
  if (high > room + 0.05 && p.wWeb !== 1) say('moment.warn.tab-hole', { l: num(2 * high), room: num(2 * Math.max(0, room)) });
  return { ...tab, plates, welds, cuts: [...(tab.cuts || []), ...cuts], bevels: [{ member: c.beam, end: c.end, groove: { kind: 'cjp', angle: G.bevel, depth: 0, to: 'column', ...(p.wBottom !== 1 ? { up: true } : {}), ...(p.wWeb === 1 && !seated ? { web: p.flip ? 1 : -1 } : {}) } }],   // web: its bevel opens to this side of the beam (its own u), away from the plate that backs it
    setbacks: level ? [{ member: c.beam, end: c.end, by: stand + G.root }] : [], ...(level ? {} : { planes: [{ member: c.beam, end: c.end, n: mul(n, -1), p: add(N, mul(n, S.off + G.root)) }] }),
    problems: [...new Set(problems)] };
}

/** With what the column needs, the same for both ways. */
function stiffened(make, c, ctx) {
  const made = make(c, ctx), p = allParams(c); if (!made.plates || !(p.cstSides || p.dblT > 0)) return made;
  const B = ctx.parts.get(c.beam), C = ctx.parts.get(c.column), O = c.end === 'start' ? B.m.end : B.m.start, N = B.m[c.end], S = columnFace(C, norm([O[0] - N[0], O[1] - N[1], 0])), problems = [...made.problems];
  const more = stiffen(c, p, C, S, levelsFor(B, C, c, S), problems, ctx);
  return { ...made, plates: [...made.plates, ...more.plates], welds: [...made.welds, ...more.welds], problems: [...new Set(problems)] };
}

defineParams({
  flangeJoin: { label: 'moment.param.join', help: 'moment.help.join', choices: [0, 1] },
  wBottom: { label: 'moment.param.bottom', help: 'moment.help.bottom', choices: [0, 1] },
  wBevel: { label: 'conn.param.fp-bevel', help: 'moment.help.bevel' }, wRoot: { label: 'conn.param.fp-root', help: 'moment.help.root' }, wBack: { label: 'conn.param.fp-back', choices: [0, 1] },
  barT: { label: 'moment.param.bar-t', must: (p) => (p.flangeJoin === 1 && p.wBack === 1) || p.spWay === 3 }, barW: { label: 'moment.param.bar-w', must: (p) => (p.flangeJoin === 1 && p.wBack === 1) || p.spWay === 3 },
  barExt: { label: 'moment.param.bar-ext', help: 'moment.help.bar-ext' }, barWeld: { label: 'moment.param.bar-weld', help: 'moment.help.bar-weld' },
  rbsC: { label: 'moment.param.rbs-c', help: 'moment.help.rbs-c' }, rbsA: { label: 'moment.param.rbs-a', help: 'moment.help.rbs-a' }, rbsB: { label: 'moment.param.rbs-b' },
  holeWay: { label: 'moment.param.hole-way', help: 'moment.help.hole-way', choices: [0, 1] },
  holeH: { label: 'moment.param.hole-h', help: 'moment.help.hole-h' }, holeL: { label: 'moment.param.hole-l', help: 'moment.help.hole-l' }, holeR: { label: 'moment.param.hole-r' }, holeSlope: { label: 'moment.param.hole-slope', help: 'moment.help.hole-slope' },
});
const welded = (p) => p.flangeJoin === 1;
extendKind('moment', {
  mirrored: stiffMirrored,
  params: { flangeJoin: 0, ...WELDED, ...LATER, ...TUBE_FLANGE, cstSides: 0, cstT: 12, cstWidth: 0, cstClip: 20, cstWeld: 6, ...STIFF_MORE, ...WEB_JOIN, rbsC: 0, rbsA: 0, rbsB: 0 },
  hides: (p, k, x) => (Object.hasOwn(TUBE_FLANGE, k) && !welded(p)) || tubeHides(p, k, x?.info) || (welded(p) && x?.info?.tube && (/^(cst|dbl|wWeb$|rbs|preq$)/.test(k))) || stiffHides(p, k) || (k.startsWith('cst') && k !== 'cstSides' && !p.cstSides) || (welded(p) ? k.startsWith('fp') || (PLATED.has(k) && !((k === 'baseH' || k === 'baseW') && x?.info?.face === 'web')) || webHides(p, k, x?.info?.face === 'web') || ((k === 'rbsA' || k === 'rbsB') && !(p.rbsC > 0)) || (k === 'holeSlope' && p.holeWay === 1) : Object.hasOwn(WELDED, k) || Object.hasOwn(LATER, k) || Object.hasOwn(WEB_JOIN, k) || k.startsWith('rbs')) ||
    (welded(p) && ((k === 'wRoot' || k === 'wBack') && !(p.wBevel > 0) || k.startsWith('bar') && !(p.wBevel > 0 && p.wBack === 1))),
  methods: [
    { when: (c) => c.params?.flangeJoin === 1, build: (c, ctx) => withSeismic(c, ctx, stiffened(buildWelded, c, ctx)), scans: true, plated: true, weldsEnd: () => true, weldLines: () => 3, nick: () => 'flangeweld' },
    { when: (c) => c.params?.cstSides > 0 || c.params?.dblT > 0 || c.params?.preq === 3, build: (c, ctx) => withSeismic(c, ctx, stiffened(buildMoment, c, ctx)), scans: true },
  ],
});
