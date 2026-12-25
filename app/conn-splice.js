/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-splice.js — more ways to make a splice (extendKind('splice', …), conn-kinds.js). No DOM. Millimeters.
 *   spWay  0 bolted plates on the flanges and the web (buildSplice, connections.js)
 *          1 groove welds on site, partial penetration from outside: the flanges of an I-shape, whose web keeps its bolted plates (they hold the piece while it is
 *            welded), or a tube all round
 *          2 end plates: a plate welded to each piece in the shop, bolted together on site. I-shapes and rectangular or round tubes, also of different sizes
 *          3 the flanges of an I-shape welded through (complete penetration) on backing bars, with an access hole beside each flange in both webs
 *            (access-hole.js); the web keeps its bolted plates, between the holes
 *            Tubes and channels are welded through all round (conn-splice-cjp.js). spWeb 1: the web of an I-shape welded through too, between the holes, in place of its plates.
 *            spStep 1: two sizes; the weld is sloped over the step and shims fill what is left under the backing bars
 * One piece is beveled and the other is square, so the bevel is the groove's whole angle: the upper piece of a post, whose lower one gives the weld a shelf.
 */
import { add, sub, mul, dot, len, frame } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { enMin, underEn } from './bolt-code.js';
import { buildSplice, defineParams, SPLICE_DEFAULTS, SPLICE_DEPTH_MAX, numText as num, ceil5 } from './connections.js';
import { extendKind, allParams, setting } from './conn-kinds.js';
import { whereAt } from './sheet-lang.js';
import { holeSizes, holeLeast } from './conn-moment.js';
import { buildAround, stepOf, shimFor } from './conn-splice-cjp.js';
import { t } from './i18n.js';

const NEW = { spWay: 0, spBevel: 45, spRoot: 0, spDepth: 0, spThroat: 0, spT: 16, spExt: 0, spWidth: 0, spRows: 4, spPitch: 75, spGauge: 0, spWeld: 6, barT: 10, barW: 25, barExt: 25, barWeld: 0, holeH: 0, holeL: 0, holeR: 10, holeSlope: 30, spWeb: 0, spStep: 0 };
const CJP_ROOT = 6;   // mm: with a 45° bevel and a backing bar; 10 mm goes with 30°
const EVEN = 1.6, TOL = 0.5;   // EVEN: how far apart two flanges to weld may stand, mm
const no = (key, more) => ({ problems: [t(key, more)] });

/** Where the two pieces meet: { A, B, J, out (from a into b), bEnd, apart }, or { error }. */
function meeting(conn, ctx) {
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b);
  if (!A || !B) return { error: 'conn.err.part-missing' };
  const J = A.m[conn.aEnd], ax = A.frame.x, out = conn.aEnd === 'end' ? ax : mul(ax, -1);
  if (Math.abs(dot(ax, B.frame.x)) < 0.9999) return { error: 'conn.err.sp-line' };
  const bEnd = dot(sub(B.m.start, J), out) < dot(sub(B.m.end, J), out) ? 'start' : 'end', d = sub(B.m[bEnd], J), apart = dot(d, out);
  if (len(sub(d, mul(out, apart))) > TOL || len(d) > 50) return { error: 'conn.err.sp-line' };
  return { A, B, J, out, bEnd, apart };
}

/** AISC 360-22 Table J2.3: [thickness of the thinner part up to, smallest effective throat of a partial penetration weld], mm. */
const J23 = [[6, 3], [13, 5], [19, 6], [38, 8], [57, 10], [150, 13], [Infinity, 16]];
/** 1: the web's plates and bolts as always, the flanges grooved from outside. */
function buildWelded(conn, ctx) {
  const M = meeting(conn, ctx), p = allParams(conn), full = p.spWay === 3;
  if (M.error) return no(M.error);
  const { A, B, J, out, bEnd, apart } = M, a = A.profile, b = B.profile, tube = a.kind === 'RHS' || a.kind === 'CHS', chan = full && a.kind === 'C', stepped = full && a.kind === 'I' && p.spStep === 1;
  if ((a.kind !== 'I' && !tube && !chan) || b.kind !== a.kind) return no('sj.err.sp-weld-i');
  if (a.kind !== 'CHS' && Math.abs(dot(A.frame.v, B.frame.v)) < 0.9999) return no('sj.err.sp-weld-even');
  if (chan && dot(A.frame.u, B.frame.u) < 0.9999) return no('sj.err.sp-weld-even');   // the toes to the same side
  if (len(sub(mul(A.frame.v, A.voff), mul(B.frame.v, B.voff))) > EVEN) return no(stepped ? 'sj.err.sp-step-axis' : 'sj.err.sp-weld-even');
  const more = tube ? Math.max(Math.abs(a.depth - b.depth), Math.abs(a.width - b.width)) : Math.abs(a.d - b.d);
  if (more / 2 > EVEN && !stepped) return no(tube ? 'sj.err.sp-weld-tubes' : full && !chan ? 'sj.err.sp-full-depth' : 'sj.err.sp-weld-depth', { d: num(more) });
  const tf = tube ? Math.min(a.t, b.t) : Math.min(a.tf, b.tf), root = chan ? Math.min(Math.max(p.spRoot, 0), 5) : full ? Math.min(p.spRoot > 0 ? p.spRoot : CJP_ROOT, 13) : Math.min(Math.max(p.spRoot, 0), 10);
  if (apart > root + TOL) return no('sj.err.sp-weld-apart', { g: num(apart), gap: num(root) });
  const post = Math.abs(out[2]) > 0.5, onA = post && out[2] < 0, solid = full && !tube && !chan && p.spWeb === 1;
  if (full && (tube || chan)) {
    const most = Math.min(Math.max(p.spBevel, 20), 60), r = buildAround(conn, p, M, { root, bevel: most, onA, bev: onA ? { member: conn.a, end: conn.aEnd } : { member: conn.b, end: bEnd } });
    if (most !== p.spBevel && r.plates) r.problems.push(t('conn.warn.mo-bevel', { a: 20, b: 60 })); return r;
  }
  const clear = full && !conn.params.webH ? 2 * holesOf(p, a, b, p.spBevel, onA).room : 0, webH = clear > 60 ? Math.floor(Math.min(clear, 2 * Math.min(a.d / 2 - a.tf - (a.r || 0), b.d / 2 - b.tf - (b.r || 0)) - 20) / 5) * 5 : 0;   // web plates as high as fits between the access holes
  const made = tube || solid ? { setbacks: [[conn.a, conn.aEnd], [conn.b, bEnd]].map(([member, end]) => ({ member, end, by: Math.max(0, (root - apart) / 2) })), plates: [], holes: [], bolts: [], problems: [] } : buildSplice({ ...conn, params: { ...SPLICE_DEFAULTS, ...conn.params, jointGap: root, ...(webH ? { webH } : {}) } }, ctx, { flanges: false });
  if (!made.plates) return made;
  const problems = made.problems.filter((s) => s !== t('conn.warn.sp-turned')), bevel = Math.min(Math.max(p.spBevel, 20), 60), depth = !full && p.spDepth > 0 && p.spDepth < tf ? p.spDepth : 0, throat = !full && p.spThroat > 0 ? p.spThroat : 0;
  if (!full && p.spDepth >= tf) problems.push(t(tube ? 'sj.warn.sp-weld-wall' : 'conn.warn.f-pjp-deep', { s: num(p.spDepth), t: num(tf) }));
  if (depth && throat > depth) problems.push(t('conn.warn.mo-pjp-throat', { e: num(throat), s: num(depth) }));
  if (depth && throat && !underEn()) {
    const min = J23.find(([most]) => tf <= most)[1];
    if (throat < min - 1e-6) problems.push(t('sj.warn.sp-j23', { e: num(throat), min, t: num(tf) }));
    if (bevel < 45) problems.push(t('sj.warn.sp-j21-low', { a: num(bevel) }));
    else if (bevel < 60 && throat <= depth && throat > depth - 3 + 1e-6) problems.push(t('sj.warn.sp-j21-45', { e: num(throat), max: num(Math.max(0, depth - 3)) }));
  }
  if (bevel !== p.spBevel) problems.push(t('conn.warn.mo-bevel', { a: 20, b: 60 }));
  if (!tube && !full && Math.abs(a.d / 2 - a.tf - (b.d / 2 - b.tf)) > tf - (depth || tf / 2)) problems.push(t('sj.warn.sp-weld-land'));   // the flanges' inner faces are so far apart that the land does not meet
  const V = A.frame.v, mid = add(J, mul(out, apart / 2)), groove = { angle: bevel, root, depth, throat };
  const bev = onA ? { member: conn.a, end: conn.aEnd } : { member: conn.b, end: bEnd };   // the piece that is beveled: the upper one of a post
  if (full) return throughFlanges(conn, p, { ...M, made, problems, root, bevel, post, onA, bev, mid });
  const welds = [1, -1].map((sg) => ({ conn: conn.id, kind: 'pjp', size: throat, between: [conn.a, conn.b], length: Math.min(a.bf, b.bf), ...whereAt('sj.weld.sp-flange'), typ: 'sp-flange', open: mul(V, sg), zone: sg, groove, tip: add(mid, mul(V, sg * Math.min(a.depth, b.depth) / 2 + A.voff)) }));
  if (tube) welds.splice(0, 2, { ...welds[0], length: Math.min(a.perimeter, b.perimeter), allRound: true, ...whereAt('sj.weld.sp-tube') }); if (tube) { delete welds[0].zone; delete welds[0].typ; }
  const cut = { kind: 'pjp', angle: bevel, depth, butt: true };
  return { ...made, welds, bevels: [{ ...bev, groove: cut }], problems: [...new Set(problems)] };
}
/** The access holes of both pieces, as high as each other: { Ha, Hb, h, inner: from the middle to the nearer flange's inside, room: to the holes }. */
function holesOf(p, a, b, bevel, onA) {
  const of = (k, on) => holeSizes({ ...p, wBack: 1, wBevel: on ? bevel : 0 }, k), Ha = of(a, onA), Hb = of(b, !onA), h = p.holeH || Math.max(Ha.h, Hb.h, ceil5(p.barT + 15 + (p.spStep === 1 ? Math.max(Math.abs(a.d - b.d) / 2, Math.abs(a.d / 2 - a.tf - b.d / 2 + b.tf)) : 0))), inner = Math.min(a.d / 2 - a.tf, b.d / 2 - b.tf);
  return { Ha, Hb, h, inner, room: inner - h };
}
/** 3: the flanges welded through. On a post both grooves open outward; on a beam both open upward, so that the lower flange is not welded overhead, and its bar is under it. */
function throughFlanges(conn, p, { A, B, J, bEnd, out, made, problems, root, bevel, post, onA, bev, mid }) {
  const a = A.profile, b = B.profile, { Ha, Hb, h, inner, room } = holesOf(p, a, b, bevel, onA), U = A.frame.u, V = A.frame.v, say = (k, v) => problems.push(t(k, v)), upward = !post && V[2] > 0.5 && B.frame.v[2] > 0.5;
  if (!(p.barT > 0 && p.barW > 0)) return no('moment.err.bar');
  if (p.holeR > h + 1e-6 || p.holeSlope < 10 || p.holeSlope > 60) return no('moment.err.hole-shape', { h: num(h) });
  if (2 * room < 20) return no('moment.err.hole-room', { h: num(h), d: num(2 * inner) });
  const stepped = p.spStep === 1, solid = p.spWeb === 1, faces = [];
  if (stepped) for (const sg of [1, -1]) {
    const q = stepOf(a, b, upward && sg < 0, root, bevel); faces.push(q);
    if (!q.lands) return no('sj.err.sp-step-land'); if (q.face > EVEN && q.face > q.most + 1e-6) return no('sj.err.sp-step-face', { e: num(Math.round(q.face * 10) / 10), most: num(q.most) });
  }
  const webStep = Math.abs(a.tw - b.tw) / 2, webMost = Math.floor((root + Math.min(a.tw, b.tw) * Math.tan(bevel * Math.PI / 180)) / 2.5 * 10) / 10;
  if (solid && webStep > (stepped ? webMost : EVEN) + 1e-6) return no(stepped ? 'sj.err.sp-step-face' : 'sj.err.sp-web-step', { e: num(Math.round(webStep * 10) / 10), most: num(webMost) });
  const plates = made.plates.map((q) => (stepped && /\.w[12][ab]$/.test(q.key) ? { ...q, tells: { k: 'sj.place.filler', profile: (/a$/.test(q.key) ? a : b).name } } : q)), welds = [], wide = Math.min(a.bf, b.bf), least = Math.min(a.d, b.d) / 2;
  for (const sg of [1, -1]) {
    const open = mul(V, upward ? 1 : sg), key = conn.id + (sg > 0 ? '.bar1' : '.bar2'), under = upward && sg < 0;   // under: the bar is outside, below the lower flange
    welds.push({ conn: conn.id, kind: 'cjp', size: 0, between: [bev.member, bev.member === conn.a ? conn.b : conn.a], length: wide, ...whereAt('sj.weld.sp-flange'), typ: 'sp-flange', open, zone: sg, groove: { angle: bevel, root, bar: true, ...(stepped && faces[sg > 0 ? 0 : 1].face > EVEN ? { step: Math.round(faces[sg > 0 ? 0 : 1].face * 10) / 10 } : {}) }, tip: add(mid, mul(V, sg * least + A.voff)) });
    const off = under ? -Math.max(a.d, b.d) / 2 - p.barT / 2 : sg * (inner - p.barT / 2), at = (u) => add(mid, add(mul(U, u), mul(V, off + A.voff))), l = wide / 2 + p.barExt, s = at(-l), e = at(l), f = frame(s, e, 0);
    plates.push({ key, role: t('moment.role.bar'), profileName: plateName(p.barT, p.barW), material: p.plateGrade || 'A36', start: s, end: e, rotation: Math.atan2(-dot(V, f.u), dot(V, f.v)) * 180 / Math.PI, position: 'middle', attachTo: onA ? conn.b : conn.a });
    const back = stepped ? faces[sg > 0 ? 0 : 1].back : 0;
    if (back > EVEN) {   // the piece whose flange is farther from the bar: under it the one with the smaller outside, inside the one with the larger opening
      const aShort = under ? a.d < b.d : a.d / 2 - a.tf > b.d / 2 - b.tf;
      plates.push({ tells: { k: 'sj.place.shim', profile: (aShort ? a : b).name, flange: 'conn.cst.' + (sg > 0 ? 'top' : 'bottom'), side: under ? 'sj.place.under' : 'sj.place.inside' }, ...shimFor({ key: conn.id + (sg > 0 ? '.shim1' : '.shim2'), mid, out, s: aShort ? -1 : 1, V, U, off: (under ? -(Math.min(a.d, b.d) / 2 + back / 2) : sg * (inner + back / 2)) + A.voff, thick: back, root, barW: p.barW, l, material: p.plateGrade || 'A36', attachTo: aShort ? conn.a : conn.b }) });
    }
    if (p.barWeld > 0) welds.push({ conn: conn.id, kind: 'fillet', size: p.barWeld, between: [onA ? conn.b : conn.a, key], length: 2 * l, ...whereAt('sj.weld.sp-bar') });
  }
  if (solid) welds.push({ conn: conn.id, kind: 'cjp', size: 0, between: [bev.member, bev.member === conn.a ? conn.b : conn.a], length: 2 * room, ...whereAt('sj.weld.sp-web'), open: (onA ? A : B).frame.u, groove: { angle: bevel, root, ...(webStep > EVEN ? { step: Math.round(webStep * 10) / 10 } : {}) }, tip: add(mid, add(mul(V, A.voff), mul((onA ? A : B).frame.u, Math.min(a.tw, b.tw) / 2))) });
  const cuts = [[conn.a, conn.aEnd, Ha], [conn.b, bEnd, Hb]].flatMap(([member, end, H]) => [1, -1].map((sg) => ({ member, kind: 'access', end, up: mul(V, sg), flange: sg > 0 ? 'top' : 'bottom', h, r: p.holeR, slope: p.holeSlope, run: H.run })));
  // what does not fit
  const step = Math.abs(a.d / 2 - a.tf - (b.d / 2 - b.tf)), low = Math.abs(a.d - b.d) / 2, run = Math.min(Ha.run, Hb.run);
  if (stepped) { /* shims */ } else if (step > EVEN) say('sj.warn.sp-bar-step', { e: num(step) }); else if (upward && low > EVEN) say('sj.warn.sp-bar-step', { e: num(low) });
  const pile = p.barT + (stepped ? step : 0); if (pile > h - 1) say('moment.warn.bar-high', { t: num(pile), h: num(h) });
  if (p.barW < root + Math.min(a.tf, b.tf) / 2) say('moment.warn.bar-short', { w: num(p.barW) });
  if (p.barW / 2 > root / 2 + run) say('moment.warn.bar-long', { w: num(p.barW), l: num(root + run) });
  for (const [H, k] of [[Ha, a], [Hb, b]]) holeLeast({ ...H, h, r: p.holeR }, k, Math.max(a.tf, b.tf), say);
  if ((bevel < 45 && root < 10 - 0.1) || root < CJP_ROOT - 0.1) say('sj.warn.sp-root', { a: num(bevel), r: num(root) });
  const high = Math.max(0, ...made.plates.filter((x) => !/fill/.test(x.key)).flatMap((x) => { const pr = getProfile(x.profileName), f = frame(x.start, x.end, x.rotation), y = Math.abs(dot(f.x, V)) > 0.7 ? len(sub(x.end, x.start)) : pr ? pr.b : 0; return y / 2 + Math.abs(dot(sub(mul(add(x.start, x.end), 0.5), mid), V) - A.voff); }));
  if (high > room + 0.05) say('moment.warn.tab-hole', { l: num(2 * high), room: num(2 * room) });
  return { ...made, plates, welds, cuts, bevels: [{ ...bev, groove: { kind: 'cjp', angle: bevel, depth: 0, butt: true, ...(upward ? { up: true } : {}), ...(solid ? { web: 1 } : {}) } }], problems: [...new Set(problems)] };
}

/** 2: a plate on each piece. The bolts stand in two lines beside the section's web, in two lines beside a rectangular tube, or on a circle round a round one. */
function buildPlated(conn, ctx) {
  const M = meeting(conn, ctx), p = allParams(conn);
  if (M.error) return no(M.error);
  const { A, B, J, out, bEnd, apart } = M, a = A.profile, b = B.profile, kind = a.kind;
  if (!['I', 'RHS', 'CHS'].includes(kind) || b.kind !== kind) return no('sj.err.sp-ends-kind');
  if (apart > 2 * p.spT + TOL) return no('sj.err.sp-ends-apart', { g: num(apart), t: num(2 * p.spT) });
  const turn = Math.abs(dot(A.frame.v, B.frame.v));
  if (kind !== 'CHS' && turn < 0.9999) return no('sj.err.sp-ends-turned');
  const U = A.frame.u, V = A.frame.v, sgB = dot(B.frame.v, V) < 0 ? -1 : 1, va = A.voff, vb = B.voff * sgB;   // the section's middle, off the line
  if (kind === 'CHS' && len(sub(mul(V, A.voff), mul(B.frame.v, B.voff))) > TOL) return no('sj.err.sp-ends-round');
  const problems = [], half = (q) => (q.d || q.h || q.D || q.depth) / 2, hi = Math.max(va + half(a), vb + half(b)), lo = Math.min(va - half(a), vb - half(b)), vc = (hi + lo) / 2, deep = hi - lo, wide = Math.max(a.width, b.width);
  const ext = Math.max(0, p.spExt), rows = Math.max(kind === 'CHS' ? 2 : 1, Math.min(20, Math.round(p.spRows))), d0 = p.hole;
  if (kind !== 'I' && !(ext > 0)) return no('sj.err.sp-ends-ext');
  const H = deep + 2 * ext, W = kind === 'I' ? p.spWidth || Math.max(wide, 0) : wide + 2 * ext, at = [];
  if (kind === 'CHS') { const n = 2 * rows, r = deep / 2 + ext / 2; for (let i = 0; i < n; i++) { const g = Math.PI * (2 * i + 1) / n; at.push([r * Math.sin(g), r * Math.cos(g)]); } }
  else if (kind === 'RHS') for (let i = 0; i < rows; i++) for (const s of [1, -1]) at.push([s * (wide + ext) / 2, rows > 1 ? (deep + ext) * (0.5 - i / (rows - 1)) : 0]);
  else {
    const g = p.spGauge || Math.round((W - 80) / 5) * 5, outer = ext > 0 && rows > 2 ? 2 : 0, inner = rows - outer, vs = [...(outer ? [deep / 2 + ext / 2] : []), ...Array.from({ length: inner }, (_, i) => ((inner - 1) / 2 - i) * p.spPitch), ...(outer ? [-deep / 2 - ext / 2] : [])];
    for (const v of vs) for (const s of [1, -1]) at.push([s * g / 2, v]);
    if (ext > 0 && !outer) problems.push(t('sj.warn.sp-ends-rows'));
    if (g < enMin(2.4, d0)) problems.push(t('conn.warn.sp-gauge', { g: num(g), min: num(2.4 * d0) }));
  }
  const mid = add(J, mul(out, apart / 2)), W3 = (s, u, v) => add(mid, add(mul(out, s), add(mul(U, u), mul(V, v + vc)))), plates = [], holes = [], welds = [], bolts = [];
  // each plate runs along the section's depth, its width along the flanges
  for (const [k, id, s, q] of [['ea', conn.a, -1, a], ['eb', conn.b, 1, b]]) {
    const start = W3(s * p.spT / 2, 0, -H / 2), end = W3(s * p.spT / 2, 0, H / 2), f = frame(start, end, 0), key = conn.id + '.' + k;
    plates.push({ key, role: t('sj.role.sp-end'), profileName: plateName(p.spT, W), material: p.plateGrade || 'A36', start, end, rotation: Math.atan2(dot(U, f.v), dot(U, f.u)) * 180 / Math.PI, position: 'middle', attachTo: id,
      ...(kind === 'CHS' ? { outline: { pts: [[0, 0, 1], [H, 0, 1]] } } : {}) });
    welds.push({ conn: conn.id, kind: 'fillet', size: p.spWeld, between: [id, key], length: q.perimeter, ...whereAt('sj.weld.sp-end'), allRound: true });
    for (const [u, v] of at) holes.push({ target: key, world: W3(s * p.spT / 2, u, v), face: 'plate', d: d0 });
  }
  const grip = 2 * p.spT, length = ceil5(grip + p.allowance);
  for (const [u, v] of at) bolts.push({ conn: conn.id, d: p.boltD, length, grip, grade: p.grade, head: W3(-p.spT, u, v), axis: out, kind: 'BOLT' });
  // checks: edges, spacing, room for the weld and the nut at each piece
  const edge = Math.min(...at.map(([u, v]) => (kind === 'CHS' ? H / 2 - Math.hypot(u, v) : Math.min(W / 2 - Math.abs(u), H / 2 - Math.abs(v)))));
  if (edge < enMin(1.2, d0)) problems.push(t('conn.warn.e1', { e: num(edge), min: num(1.2 * d0) }));
  let near = Infinity; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]));
  if (near < enMin(2.2, d0)) problems.push(t('conn.warn.pitch', { pitch: num(near), min: num(2.2 * d0) }));
  const room = Math.min(...[[a, va], [b, vb]].flatMap(([q, off]) => at.map(([u, v]) => clearOf(q, u, v + vc - off)))), need = 0.9 * p.boltD + p.spWeld;   // 0.9 d: half a nut across its corners
  if (room < need) problems.push(t('sj.warn.sp-ends-room', { e: num(Math.max(0, room)), need: num(Math.ceil(need)) }));
  for (const [q, off] of [[a, va], [b, vb]]) if (q.width > W + 1e-6) { problems.push(t('sj.warn.sp-ends-narrow', { w: num(W), need: num(q.width) })); break; }
  if (kind === 'I') for (const [q, off] of [[a, va], [b, vb]]) if (Math.abs(off - vc) > 1 && at.every(([, v]) => v + vc - off > half(q) || v + vc - off < -half(q))) { problems.push(t('sj.warn.sp-ends-out')); break; }
  const by = p.spT - apart / 2;
  return { setbacks: [{ member: conn.a, end: conn.aEnd, by }, { member: conn.b, end: bEnd, by }], plates, holes, bolts, welds, problems: [...new Set(problems)] };
}
/** How far (u, v), from the section's middle, is from its steel (0 on it). */
function clearOf(q, u, v) {
  if (q.kind === 'CHS') { const r = Math.hypot(u, v); return r > q.D / 2 ? r - q.D / 2 : Math.max(0, q.D / 2 - q.t - r); }
  const box = (w, h, y) => Math.hypot(Math.max(0, Math.abs(u) - w / 2), Math.max(0, Math.abs(v - y) - h / 2));
  if (q.kind === 'RHS') return box(q.b, q.h, 0);
  return Math.min(box(q.bf, q.tf, (q.d - q.tf) / 2), box(q.bf, q.tf, -(q.d - q.tf) / 2), box(q.tw, q.d, 0));
}

/** What a new splice of these two starts with: end plates at tubes and where bolted plates would need fillers that are too thick. */
function starts(state, c) {
  const of = (id) => { const m = state.members.find((q) => q.id === id); return m && getProfile(m.profile, state.profiles); }, a = of(c.a), b = of(c.b);
  if (!a || !b || a.kind !== b.kind) return {};
  if (a.kind === 'C') return { spWay: 3, spRoot: 2 };
  if (a.kind === 'RHS' || a.kind === 'CHS') return { spWay: 2, spExt: 80, spRows: 2, ...(a.kind === 'CHS' ? { spRows: 3 } : {}) };
  return a.kind === 'I' && Math.abs(a.d - b.d) > SPLICE_DEPTH_MAX ? { spWay: 2 } : {};
}

defineParams({
  spWay: { label: 'sj.param.sp-way', help: 'sj.help.sp-way', choices: [0, 1, 3, 2] },
  spBevel: { label: 'sj.param.sp-bevel' }, spRoot: { label: 'sj.param.sp-root' }, spDepth: { label: 'sj.param.sp-depth', help: 'sj.help.sp-depth' }, spThroat: { label: 'sj.param.sp-throat', help: 'sj.help.sp-depth' },
  spWeb: { label: 'sj.param.sp-web', help: 'sj.help.sp-web', choices: [0, 1] }, spStep: { label: 'sj.param.sp-step', help: 'sj.help.sp-step', choices: [0, 1] },
  spT: { label: 'sj.param.sp-t' }, spExt: { label: 'sj.param.sp-ext', help: 'sj.help.sp-ext' }, spWidth: { label: 'sj.param.sp-width', help: 'sj.help.sp-width' },
  spRows: { label: 'sj.param.sp-rows', help: 'sj.help.sp-rows' }, spPitch: { label: 'sj.param.sp-pitch' }, spGauge: { label: 'sj.param.sp-gauge', help: 'sj.help.sp-width' }, spWeld: { label: 'sj.param.sp-weld' },
});
const SHARED = new Set(['boltD', 'hole', 'grade', 'allowance', 'plateGrade', 'spWay']), WELDED = new Set(['spBevel', 'spRoot', 'spDepth', 'spThroat']), THROUGH = new Set(['spBevel', 'spRoot', 'barT', 'barW', 'barExt', 'barWeld', 'holeH', 'holeL', 'holeR', 'holeSlope', 'spWeb', 'spStep']), RINGED = new Set(['spWay', 'plateGrade', 'spBevel', 'spRoot', 'barT', 'barW']), GOUGED = new Set(['spWay', 'spBevel', 'spRoot']);
extendKind('splice', {
  params: NEW,
  methods: [{ when: (c) => setting(c, 'spWay') === 1, build: buildWelded, called: 'splice-welded' }, { when: (c) => setting(c, 'spWay') === 3, build: buildWelded, called: 'splice-welded' }, { when: (c) => setting(c, 'spWay') === 2, build: buildPlated, plated: true, weldsEnd: () => true, closes: true, called: 'splice-ends', weldLines: () => 2 }],
  starts,
  fit(state, c, params) {
    const s = starts(state, c), q = { ...params };
    if (s.spWay !== 2 || (q.spWay || 0) === 2) return { params: q, changes: [], skip: null };
    return { params: { ...q, ...s }, changes: Object.keys(s).map((key) => ({ key, from: q[key] ?? NEW[key], to: s[key], why: 'sj.why.sp-ends' })), skip: null };
  },
  /** Ways a splice of these two pieces cannot be made. */
  notFor: (k, n, x) => { const kind = x.profile(x.c.a)?.kind; return k === 'spWay' && (kind === 'C' ? n !== 3 : n === 0 && ['RHS', 'CHS'].includes(kind)); },
  hides(p, k, x) {
    const way = p.spWay || 0, kind = x.profile(x.c.a)?.kind, I = kind === 'I', tubeOff = !I && way === 1;
    if (way === 3 && !I) return !(kind === 'C' ? GOUGED : RINGED).has(k) && !/^sh/.test(k);
    if (SHARED.has(k) && !(way === 3 && p.spWeb === 1)) return tubeOff && k !== 'spWay';
    if (way === 0) return k in NEW;
    if (way === 3) return k in NEW ? !THROUGH.has(k) : /^flange|^jointGap$/.test(k) || (p.spWeb === 1 && (/^web/.test(k) || ['boltD', 'hole', 'grade', 'allowance'].includes(k)));
    if (way === 1) return k in NEW ? !WELDED.has(k) : tubeOff || /^flange|^jointGap$/.test(k);
    return !(k in NEW) || WELDED.has(k) || THROUGH.has(k) || (!I && (k === 'spWidth' || k === 'spPitch' || k === 'spGauge'));
  },
});
