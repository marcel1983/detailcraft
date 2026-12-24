/* SPDX-License-Identifier: Apache-2.0 */
/**
 * conn-miterweld.js — a miter whose two pieces are welded to each other, and stiffeners that carry on each piece's inside flange through the other (extendKind('mitre', …)). No DOM. mm.
 *
 *   mWeld     0 nothing (or end plates: `plates`)      1 complete penetration, flanges and web, back gouged: one piece is beveled on the outside of its flanges and on one side of its
 *             web, the other is cut plain. mBevel: the angle; the root opening is the joint's gap (mGap)
 *   stiffWay  0 the stiffeners stand square to their member, stiffDist past its cut      1 each pair is in line with the other piece's inside flange, from the inside corner to the outside flange:
 *             with the two outside flanges they frame the web panel of the corner
 *
 * The piece that is beveled is the one that is less upright: it is the one laid down in the shop. What the corner holds is worked out in aisc/kinds-miter.js.
 */
import { add, sub, mul, dot, norm, cross, frame } from './geom.js';
import { buildMitre, defineParams, ceil5, num, plName, maxStiffClip } from './connections.js';
import { extendKind, allParams } from './conn-kinds.js';
import { t } from './i18n.js';
import { whereAt } from './sheet-lang.js';

export const MITRE_MORE = { mWeld: 0, mBevel: 45, stiffWay: 0 };
const welded = (p) => p.mWeld === 1 && !p.plates, inLine = (p) => p.stiffs > 0 && p.stiffWay === 1;
export const GAP_FIT = 5;    // the most a fillet weld may bridge, mm

function build(conn, ctx) {
  const p = allParams(conn), line = inLine(p), out = buildMitre({ ...conn, params: { ...conn.params, ...(line ? { stiffs: 0 } : {}) } }, ctx); if (!out.planes) return out;
  const A = ctx.parts.get(conn.a), B = ctx.parts.get(conn.b), { J, n, out: away, w } = out.info, problems = [...out.problems], say = (k, v) => problems.push(t(k, v));
  if ([A, B].some((P) => Math.abs(dot(w, P.frame.u)) < 0.9999)) return { problems: [...problems, t('mitre.err.web')] };
  const sides = [[A, conn.aEnd, 'a'], [B, conn.bEnd, 'b']].map(([P, end, tag]) => { const e = end === 'end' ? mul(P.frame.x, -1) : P.frame.x, inn = norm(sub(mul(away, -1), mul(e, -dot(away, e)))); return { P, end, tag, e, inn, k: P.profile, cos: Math.abs(dot(n, e)) }; });   // e: from the joint into the piece; inn: square to it, toward the inside of the corner
  const plates = [...out.plates], welds = [...out.welds], more = {};
  if (welded(p)) {
    const bev = Math.abs(sides[0].e[2]) < Math.abs(sides[1].e[2]) - 1e-6 ? sides[0] : sides[1], other = sides.find((q) => q !== bev), k = bev.k, angle = Math.min(Math.max(p.mBevel, 20), 60); if (angle !== p.mBevel) say('conn.warn.mo-bevel', { a: 20, b: 60 });
    if (p.mGap > 3 + 1e-6) say('mitre.warn.root', { g: num(p.mGap) });
    if (Math.abs(k.d - other.k.d) > 1.6 || Math.abs(k.tf - other.k.tf) > 1.6) say('mitre.warn.flanges');
    const groove = { angle, root: p.mGap }, one = { conn: conn.id, kind: 'cjp', size: 0, between: [conn.a, conn.b], groove };
    for (const s of [1, -1]) welds.push({ ...one, length: Math.min(A.profile.bf, B.profile.bf), ...whereAt(s > 0 ? 'mitre.weld.outside' : 'mitre.weld.inside'), open: mul(bev.inn, -s), zone: s, tip: add(J, mul(away, s * k.d / 2 / bev.cos)) });
    welds.push({ ...one, length: (Math.min(k.d, other.k.d) - 2 * k.tf) / bev.cos, ...whereAt('mitre.weld.web'), open: bev.P.frame.u, zone: 0, tip: add(J, mul(bev.P.frame.u, k.tw / 2)) });
    more.bevels = [{ member: bev.P.m.id, end: bev.end, groove: { kind: 'cjp', angle, depth: 0, butt: true, web: 1, miter: true } }];
  }
  if (line) for (const [me, it] of [sides, [...sides].reverse()]) {
    const { P, tag, e, inn, k } = me, t0 = p.stiffT, dir = mul(it.e, -1), sin = Math.abs(dot(dir, inn)), slope = Math.abs(dot(dir, e)) / sin, clear = k.d - 2 * k.tf, lean = t0 * slope, wS = (k.bf - k.tw) / 2;   // dir: the other piece's flange carried on
    if (sin < 0.7) { say('mitre.warn.stiff-flat', { a: num(out.info.angle) }); break; }
    if (lean > GAP_FIT + 1e-6) say('mitre.warn.stiff-end', { a: num(Math.atan(slope) * 180 / Math.PI) });
    if (t0 > it.k.tf + 1e-6) say('mitre.warn.stiff-thick', { t: num(t0), f: num(it.k.tf) });
    const mid = add(J, mul(it.inn, it.k.d / 2 - it.k.tf / 2)), at = (y) => add(mid, mul(dir, (y - dot(sub(mid, J), inn)) / dot(dir, inn))), a = at(clear / 2), b = at(-clear / 2), way = norm(sub(b, a)), hS = clear / sin - lean, clip = k.r > 0 ? Math.min(ceil5((k.r + 3) / sin + lean / 2), maxStiffClip(wS, hS)) : 0;   // from the inside flange to the outside one
    const c0 = mul(add(a, b), 0.5), flat = norm(cross(way, P.frame.u));
    for (const sg of [1, -1]) {
      const c = add(c0, mul(P.frame.u, sg * (k.tw / 2 + wS / 2))), st = sub(c, mul(way, hS / 2)), en = add(c, mul(way, hS / 2)), f0 = frame(st, en, 0), rot = Math.atan2(-dot(flat, f0.u), dot(flat, f0.v)) * 180 / Math.PI, w2 = wS / 2, web = dot(frame(st, en, rot).u, P.frame.u) * sg > 0 ? -1 : 1, key = conn.id + '.s' + tag + (sg > 0 ? '1' : '2');
      const pts = web < 0 ? [[0, -w2 + clip], [clip, -w2], [hS - clip, -w2], [hS, -w2 + clip], [hS, w2], [0, w2]] : [[0, -w2], [hS, -w2], [hS, w2 - clip], [hS - clip, w2], [clip, w2], [0, w2 - clip]];
      plates.push({ ...(clip > 0 ? { outline: { pts } } : {}), key, role: t('conn.role.mitre-stiffener'), profileName: plName(t0, wS), material: p.plateGrade || 'A36', start: st, end: en, rotation: rot, position: 'middle', attachTo: P.m.id });
      const one = { conn: conn.id, kind: 'fillet', size: Math.min(p.weld, t0), between: [P.m.id, key], both: true };
      welds.push({ ...one, length: 2 * (hS - 2 * clip), ...whereAt('mitre.weld.to-web') }, { ...one, length: 4 * (wS - clip), ...whereAt('mitre.weld.to-flange') });
    }
  }
  return { ...out, plates, welds, ...more, problems: [...new Set(problems)] };
}

defineParams({ mWeld: { label: 'mitre.param.weld', choices: [0, 1] }, mBevel: { label: 'mitre.param.bevel', help: 'mitre.help.bevel' }, stiffWay: { label: 'mitre.param.stiff-way', choices: [0, 1] } });
extendKind('mitre', {
  params: MITRE_MORE, methods: [{ when: (c) => { const p = allParams(c); return welded(p) || inLine(p); }, build, weldLines: () => 5 }],
  hides: (p, k) => (k === 'mWeld' && !!p.plates) || (k === 'mBevel' && !welded(p)) || (k === 'stiffWay' && !p.stiffs) || (k === 'stiffDist' && inLine(p)),
});
/** Does the connection have what file version 16 brought to a miter? */
export const usesMiterWeld = (c) => c.type === 'mitre' && Object.keys(MITRE_MORE).some((k) => c.params?.[k] !== undefined);
