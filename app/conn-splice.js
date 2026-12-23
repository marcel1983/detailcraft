/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-splice.js — more ways to make a splice (extendKind('splice', …), conn-kinds.js). No DOM. Millimeters.
 *   spWay  0 bolted plates on the flanges and the web (buildSplice, connections.js)
 *          1 groove welds on site, partial penetration from outside: the flanges of an I-shape, whose web keeps its bolted plates (they hold the piece while it is
 *            welded), or a tube all round
 *          2 end plates: a plate welded to each piece in the shop, bolted together on site. I-shapes and rectangular or round tubes, also of different sizes
 * Welds of complete penetration need access holes in the web, which are not made yet, so they are not offered.
 */
import { add, sub, mul, dot, len, frame } from './geom.js';
import { getProfile, plateName } from './profiles.js';
import { enMin, underEn } from './bolt-code.js';
import { buildSplice, defineParams, SPLICE_DEFAULTS, SPLICE_DEPTH_MAX, numText as num, ceil5 } from './connections.js';
import { extendKind, allParams } from './conn-kinds.js';
import { whereAt } from './sheet-lang.js';
import { t } from './i18n.js';

const NEW = { spWay: 0, spBevel: 45, spRoot: 0, spDepth: 0, spThroat: 0, spT: 16, spExt: 0, spWidth: 0, spRows: 4, spPitch: 75, spGauge: 0, spWeld: 6 };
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
  const M = meeting(conn, ctx), p = allParams(conn);
  if (M.error) return no(M.error);
  const { A, B, J, out, bEnd, apart } = M, a = A.profile, b = B.profile, tube = a.kind === 'RHS' || a.kind === 'CHS';
  if ((a.kind !== 'I' && !tube) || b.kind !== a.kind) return no('sj.err.sp-weld-i');
  if (a.kind !== 'CHS' && Math.abs(dot(A.frame.v, B.frame.v)) < 0.9999) return no('sj.err.sp-weld-even');
  if (len(sub(mul(A.frame.v, A.voff), mul(B.frame.v, B.voff))) > EVEN) return no('sj.err.sp-weld-even');
  const more = tube ? Math.max(Math.abs(a.depth - b.depth), Math.abs(a.width - b.width)) : Math.abs(a.d - b.d);
  if (more / 2 > EVEN) return no(tube ? 'sj.err.sp-weld-tubes' : 'sj.err.sp-weld-depth', { d: num(more) });
  const tf = tube ? Math.min(a.t, b.t) : Math.min(a.tf, b.tf), root = Math.min(Math.max(p.spRoot, 0), 10);
  if (apart > root + TOL) return no('sj.err.sp-weld-apart', { g: num(apart), gap: num(root) });
  const made = tube ? { setbacks: [[conn.a, conn.aEnd], [conn.b, bEnd]].map(([member, end]) => ({ member, end, by: Math.max(0, (root - apart) / 2) })), plates: [], holes: [], bolts: [], problems: [] } : buildSplice({ ...conn, params: { ...SPLICE_DEFAULTS, ...conn.params, jointGap: root } }, ctx, { flanges: false });
  if (!made.plates) return made;
  const problems = made.problems.filter((s) => s !== t('conn.warn.sp-turned')), bevel = Math.min(Math.max(p.spBevel, 20), 60), depth = p.spDepth > 0 && p.spDepth < tf ? p.spDepth : 0, throat = p.spThroat > 0 ? p.spThroat : 0;
  if (p.spDepth >= tf) problems.push(t(tube ? 'sj.warn.sp-weld-wall' : 'conn.warn.f-pjp-deep', { s: num(p.spDepth), t: num(tf) }));
  if (depth && throat > depth) problems.push(t('conn.warn.mo-pjp-throat', { e: num(throat), s: num(depth) }));
  if (depth && throat && !underEn()) {
    const min = J23.find(([most]) => tf <= most)[1];
    if (throat < min - 1e-6) problems.push(t('sj.warn.sp-j23', { e: num(throat), min, t: num(tf) }));
    if (bevel < 45) problems.push(t('sj.warn.sp-j21-low', { a: num(bevel) }));
    else if (bevel < 60 && throat <= depth && throat > depth - 3 + 1e-6) problems.push(t('sj.warn.sp-j21-45', { e: num(throat), max: num(Math.max(0, depth - 3)) }));
  }
  if (bevel !== p.spBevel) problems.push(t('conn.warn.mo-bevel', { a: 20, b: 60 }));
  if (!tube && Math.abs(a.d / 2 - a.tf - (b.d / 2 - b.tf)) > tf - (depth || tf / 2)) problems.push(t('sj.warn.sp-weld-land'));   // the flanges' inner faces are so far apart that the land does not meet
  const V = A.frame.v, mid = add(J, mul(out, apart / 2)), groove = { angle: bevel, root, depth, throat };
  const welds = [1, -1].map((sg) => ({ conn: conn.id, kind: 'pjp', size: throat, between: [conn.a, conn.b], length: Math.min(a.bf, b.bf), ...whereAt('sj.weld.sp-flange'), typ: 'sp-flange', open: mul(V, sg), zone: sg, groove, tip: add(mid, mul(V, sg * Math.min(a.depth, b.depth) / 2 + A.voff)) }));
  if (tube) welds.splice(0, 2, { ...welds[0], length: Math.min(a.perimeter, b.perimeter), allRound: true, ...whereAt('sj.weld.sp-tube') }); if (tube) { delete welds[0].zone; delete welds[0].typ; }
  const cut = { kind: 'pjp', angle: bevel, depth, butt: true };
  return { ...made, welds, bevels: [{ member: conn.a, end: conn.aEnd, groove: cut }, { member: conn.b, end: bEnd, groove: cut }], problems: [...new Set(problems)] };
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
  if (a.kind === 'RHS' || a.kind === 'CHS') return { spWay: 2, spExt: 80, spRows: 2, ...(a.kind === 'CHS' ? { spRows: 3 } : {}) };
  return a.kind === 'I' && Math.abs(a.d - b.d) > SPLICE_DEPTH_MAX ? { spWay: 2 } : {};
}

defineParams({
  spWay: { label: 'sj.param.sp-way', help: 'sj.help.sp-way', choices: [0, 1, 2] },
  spBevel: { label: 'sj.param.sp-bevel' }, spRoot: { label: 'sj.param.sp-root' }, spDepth: { label: 'sj.param.sp-depth', help: 'sj.help.sp-depth' }, spThroat: { label: 'sj.param.sp-throat', help: 'sj.help.sp-depth' },
  spT: { label: 'sj.param.sp-t' }, spExt: { label: 'sj.param.sp-ext', help: 'sj.help.sp-ext' }, spWidth: { label: 'sj.param.sp-width', help: 'sj.help.sp-width' },
  spRows: { label: 'sj.param.sp-rows', help: 'sj.help.sp-rows' }, spPitch: { label: 'sj.param.sp-pitch' }, spGauge: { label: 'sj.param.sp-gauge', help: 'sj.help.sp-width' }, spWeld: { label: 'sj.param.sp-weld' },
});
const SHARED = new Set(['boltD', 'hole', 'grade', 'allowance', 'plateGrade', 'spWay']), WELDED = new Set(['spBevel', 'spRoot', 'spDepth', 'spThroat']);
extendKind('splice', {
  params: NEW,
  methods: [{ when: (c) => allParams(c).spWay === 1, build: buildWelded, called: 'splice-welded' }, { when: (c) => allParams(c).spWay === 2, build: buildPlated, plated: true, weldsEnd: () => true, closes: true, called: 'splice-ends', weldLines: () => 2 }],
  starts,
  fit(state, c, params) {
    const s = starts(state, c), q = { ...params };
    if (s.spWay !== 2 || (q.spWay || 0) === 2) return { params: q, changes: [], skip: null };
    return { params: { ...q, ...s }, changes: Object.keys(s).map((key) => ({ key, from: q[key] ?? NEW[key], to: s[key], why: 'sj.why.sp-ends' })), skip: null };
  },
  hides(p, k, x) {
    const way = p.spWay || 0, I = x.profile(x.c.a)?.kind === 'I', tubeOff = !I && way === 1;
    if (SHARED.has(k)) return tubeOff && k !== 'spWay';
    if (way === 0) return k in NEW;
    if (way === 1) return k in NEW ? !WELDED.has(k) : tubeOff || /^flange|^jointGap$/.test(k);
    return !(k in NEW) || WELDED.has(k) || (!I && (k === 'spWidth' || k === 'spPitch' || k === 'spGauge'));
  },
});
