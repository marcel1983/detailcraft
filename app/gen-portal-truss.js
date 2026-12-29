/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-portal-truss.js — trusses on the columns of a building of frames (gen-portal.js, build 'truss'): the trusses of gen-truss.js, bolted to the columns as gen-truss-ends.js does it. No DOM. Millimeters.
 *
 * One truss a span, with a level bottom chord; its top chord's outside is the line of the roof. `td` is its height between lines at the low end, on the columns' middle.
 *   TRUSS_FRAME, cleanTrussFrame(raw) → its fields, or {} where frames are not made so
 *   trussTop(rec, K) → the section of the top chord as gen-portal.js needs one, or null (said why)
 *   trusses(B) → { hostAt(f, piece, x), nodes: [per piece, x of its panel points], half, clear, low: [per span], work } or null (said why)      puts them in B.K; B: what gen-portal.js knows of its frames
 *       bottomAt(span, x) → { x, z, p, host(f) } the panel point of the bottom chord nearest to x
 *       spliceNear(piece, x, reach) → the bolted splice of the top chord there, or null      webHalf: the same as half, of the bars between the chords alone; webTops: where they meet the top chord
 *       half: from the middle of a truss to its outermost bar, across it
 * No size is worked out here: they are the user's or the engineer's.
 */
import { r3, txt, num, pick, middleOfArea, dot, sub } from './gen-kit.js';
import { frame } from './geom.js';
import { SPLICE_DEFAULTS } from './connections.js';
import { WEBS, TRUSS_DEFAULTS, cleanTruss, buildTruss } from './gen-truss.js';

/** The field here → that of a truss of its own. */
const SAME = { tpan: 'panels', tweb: 'web', ttop: 'top', tbot: 'bottom', tdiag: 'diag', tvert: 'vert', tpost: 'post', tmat: 'material', tjoint: 'joint', tgt: 't', tlap: 'lap', tbolted: 'bolted', tbd: 'boltD', tbn: 'bolts', tst: 'splitTop', tsb: 'splitBottom', tcam: 'camber', ted: 'endD', ten: 'endN', tet: 'endT' };
export const TRUSS_FRAME = Object.freeze({ td: 1200, ...Object.fromEntries(Object.entries(SAME).map(([k, v]) => [k, TRUSS_DEFAULTS[v]])), tpan: '10', tnode: true });
export function cleanTrussFrame(raw) {
  if (raw.build !== 'truss') return {};
  const q = cleanTruss({ ...Object.fromEntries(Object.entries(SAME).map(([k, v]) => [v, raw[k] === undefined ? TRUSS_FRAME[k] : raw[k]])) });
  return { td: num(raw.td, 100, 15000, TRUSS_FRAME.td), ...Object.fromEntries(Object.entries(SAME).map(([k, v]) => [k, q[v]])), tpan: txt(raw.tpan, TRUSS_FRAME.tpan, 200), tweb: pick(raw.tweb, WEBS, TRUSS_FRAME.tweb), tnode: raw.tnode === undefined ? true : raw.tnode === true };
}

/** How far a bolted splice goes on each side of the joint. */
const spliceHalf = (p) => p.jointGap / 2 + Math.max(2 * p.flangeEdge + (p.flangeRows - 1) * p.flangePitch, 2 * p.webEdge + (p.webCols - 1) * p.webPitchX);
const outside = (p) => (p.kind === 'T' ? p.depth / 2 - middleOfArea(p)[1] : p.depth / 2);
export function trussTop(rec, K) {
  const p = K.sec(rec.ttop); if (!p) return null;
  if (!['I', 'RHS', 'T'].includes(p.kind)) { K.say('truss-top', { name: p.name }, true); return null; }   // purlins need a flat top, and a line of it to stand on
  return { name: p.name, kind: p.kind, d: p.depth, depth: p.depth, width: p.width, bf: p.width, tf: p.tf ?? p.t, tw: p.kind === 'RHS' ? p.width : p.tw };
}

export function trusses(B) {
  const { rec, K, P, cols, pieces, Y, Z } = B, m = rec.slope / 100, hyp = Math.hypot(1, m), chords = [], bottoms = [], splices = [], low = [], work = [], nodes = pieces.map(() => []), xOf = (p) => dot(sub(p, K.W([0, 0, 0])), K.D([1, 0, 0])), bot = K.sec(rec.tbot); let half = 0, webHalf = 0;
  if (!bot) return null;
  for (let s = 0; s < cols.length - 1; s++) {
    const A = cols[s], C = cols[s + 1], span = r3(C.x - A.x), mine = pieces.filter((q) => q.s === s), pitched = mine.length > 1, down = outside(B.top) * hyp, za = Z(A.x + 1e-6) - down, zc = Z(C.x - 1e-6) - down, zb = r3(Math.min(za, zc) - rec.td), h0 = r3(za - zb), h1 = pitched ? r3(h0 + m * span / 2) : r3(zc - zb);
    if (pitched && Math.abs(mine[0].x1 - (A.x + C.x) / 2) > 1) { K.say('truss-ridge', {}, true); return null; }
    const face = (Q, e) => { const x = Q.x + (e ? -1 : 1) * Q.p.d / 2; return { name: Q.p.name, face: Q.p.d / 2, tip: Q.p.d / 2, dy: 0, wide: Q.p.bf, lo: -zb, hi: Z(x) - zb }; };
    const own = cleanTruss({ ...Object.fromEntries(Object.entries(SAME).map(([k, v]) => [v, rec[k]])), origin: K.W([A.x, 0, zb]), angle: rec.angle, shape: pitched ? 'pitched' : 'mono', span, h0, h1, rows: rec.bays, weld: rec.weld, ends: 'auto' });
    const T = buildTruss(own, { profileOf: K.profileOf, cols: Y.map((_, i) => [A, C].map((Q, e) => ({ id: `f${i + 1}.${Q.key}`, ...face(Q, e) }))) });
    for (const p of T.problems) K.say(p.code, p.fills, p.hard); for (const p of T.notes || []) K.say(p.code === 'end-short' ? 'truss-short' : 'truss-loose', { span: s + 1 }, true); if (K.problems.some((p) => p.hard)) return null;
    // into the building: its keys with the span's before them, and the columns by their own
    const pre = 's' + (s + 1) + '.', key = (k) => (k[0] === '@' ? k.slice(1) : pre + k);
    for (const q of T.members) K.put({ ...q, key: key(q.key), ...(q.attach ? { attach: key(q.attach) } : {}) });
    for (const q of T.conns) K.conns.push({ key: key(q.key), body: JSON.parse(JSON.stringify(q.body).replace(/"#/g, '"#' + pre)) });
    for (const q of T.welds) K.welds.push({ ...q, key: key(q.key), a: key(q.a), b: key(q.b) });
    for (const q of T.bolts) K.bolts.push({ ...q, key: key(q.key) });
    chords[s] = Y.map((_, i) => T.members.filter((q) => q.key.startsWith(`t${i + 1}.T`) && /\.T\d+$/.test(q.key)).map((q) => { const x = [xOf(q.start), xOf(q.end)].sort((a, b) => a - b); return { key: key(q.key), main: key(q.attach || q.key), x0: x[0], x1: x[1] }; }));
    for (const q of T.conns) if (q.body.type === 'splice' && /^t1\.T/.test(q.key)) { const m = T.members.find((v) => '#' + v.key === q.body.b), pr = { ...SPLICE_DEFAULTS, ...q.body.params }; if (m) splices.push({ s, x: Math.min(...[m.start, m.end].map(xOf)), half: spliceHalf(pr) }); }
    bottoms[s] = { z: zb, xs: [], by: Y.map((_, i) => T.members.filter((q) => q.key.startsWith(`t${i + 1}.B`) && /\.B\d+$/.test(q.key)).map((q) => { const x = [xOf(q.start), xOf(q.end)].sort((a, b) => a - b); return { web: key(q.key), main: key(q.attach || q.key), x0: x[0], x1: x[1] }; })) };
    for (const q of T.members) if (q.key.startsWith('t1.') && q.type !== 'plate') { const p = K.profileOf(q.profile), f = frame(q.start, q.end, q.rotation), N = K.D([0, 1, 0]); const own = Math.abs(dot(sub(q.start, K.W([0, 0, 0])), N)) + Math.abs(dot(f.u, N)) * p.width / 2 + Math.abs(dot(f.v, N)) * p.depth / 2; half = Math.max(half, own); if (!/\.[TB]\d+$/.test(q.key)) webHalf = Math.max(webHalf, own); }
    low[s] = zb - bot.depth / 2; const at = (p) => [r3(p[0] + A.x), r3(p[2] + zb)], W = T.stats.work, outX = (p, q) => p[0] + A.x + q.up[0] * outside(B.top);
    work.push(...W.nodes.B.slice(1).map((p, i) => [at(W.nodes.B[i]), at(p)]), ...W.webs.map((w) => w.map(at)));
    bottoms[s].xs = W.nodes.B.slice(1, -1).map((p) => r3(p[0] + A.x));
    for (const q of mine) nodes[pieces.indexOf(q)] = W.nodes.T.slice(1, -1).map((p) => outX(p, q)).filter((x) => x > q.x0 + 1 && x < q.x1 - 1);
    for (const [Q, e] of [[A, 0], [C, 1]]) { const all = chords[s][0], gap = e ? Q.x - Q.p.d / 2 - Math.max(...all.map((c) => c.x1)) : Math.min(...all.map((c) => c.x0)) - Q.x - Q.p.d / 2; Q.past = Math.max(Q.past || 0, Math.ceil(gap)); }
  }
  const hostAt = (f, i, x) => { const l = chords[pieces[i].s][f], c = l.find((q) => x >= q.x0 && x <= q.x1) || l.reduce((a, b) => (Math.min(Math.abs(b.x0 - x), Math.abs(b.x1 - x)) < Math.min(Math.abs(a.x0 - x), Math.abs(a.x1 - x)) ? b : a)); return { key: c.key, main: c.main, web: c.key, bottom: c.key, t: P.raf.tf, tf: P.raf.tf, tw: P.raf.tw, bf: P.raf.bf, d: P.raf.d }; };
  const spliceNear = (i, x, reach) => splices.find((q) => q.s === pieces[i].s && Math.abs(q.x - x) < q.half + reach) || null;
  const bottomAt = (s, x) => { const l = bottoms[s], at = l.xs.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); return { x: at, z: l.z, p: bot, host: (f) => l.by[f].find((q) => at >= q.x0 - 1 && at <= q.x1 + 1) }; };
  if (!rec.rsb) K.say('truss-bottom', {});
  if (rec.bays && P.purlin && !rec.tnode) K.say('truss-between', {});
  return { hostAt, bottomAt, spliceNear, webHalf, webTops: nodes.flat(), nodes, half, low, clear: Math.min(...low), work };
}
