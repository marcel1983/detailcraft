/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-unroll.js — the shell of a tank laid flat, as one sees it standing OUTSIDE: angles are counterclockwise from above, so they grow to the right. For the sheet TK-n.2 (gen-tank-sheet-shell.js) and the view of the
 * form (gen-ui.js). No DOM. Millimeters, degrees from the tank's own 0°.
 *
 *   unrollTank(r, rec) → { D, high, n, step, round (its developed length at the middle of the plate), courses, rings, top, base }      r: what buildGen gave, without a hard problem
 *     courses, from the bottom: { n, z0, z1 (middle of its level seams), h, t, by, mat, L, w, kg, out (2 pi R at its outside face), first, pitch (the same two along that face: its first seam, and from one to the next),
 *       seams [{ a, arc }] (0 to under 360, the middle of each gap; arc: from 0° along ITS outside face), plates [{ key, from, to }] (to can pass 360) }
 *     rings [{ z, low, name, joints [angle] }], top { z, low, name, out, joints } or null: what an angle covers of the shell, and where its pieces meet          base: the joints of the annular plates [angle]
 *   splitAt(from, to) → [[a, b], …] the parts of it between 0 and 360
 *   arcOf(a, course) → from 0° to the angle a along the outside face of that course
 *   unrollPicture(U, { mark, rows }) → as gen-view.js picture(): { shapes, texts: [{ x, y, text, size }], box }      mark(key) → what is written on a plate; y down
 */
import { ringLegs, legsOf } from './tank-settle.js';

const mod = (a) => { const v = ((a % 360) + 360) % 360; return v > 360 - 1e-7 ? 0 : v; };
export const arcOf = (a, c) => a / 360 * c.out;
export const splitAt = (from, to) => { const a = mod(from), b = a + to - from; return b > 360 + 1e-7 ? [[a, 360], [0, b - 360]] : [[a, b]]; };
/** The angle of a point of the model round the tank. */
const angleAt = (rec, p) => mod(Math.atan2(p[1] - rec.origin[1], p[0] - rec.origin[0]) * 180 / Math.PI - rec.angle);
const sorted = (l) => [...l].sort((a, b) => a - b);

export function unrollTank(r, rec, profileOf) {
  const st = r.stats, { n, step } = st; let z = 0;
  const courses = rec.courses.map((c, i) => {
    const s = st.courses[i], out = Math.PI * (st.D + s.t), z0 = z, seams = sorted(Array.from({ length: n }, (_, j) => mod(st.turn(i) + step * j))).map((a) => ({ a, arc: a / 360 * out })); z += c.h;
    return { n: i + 1, z0, z1: z, h: c.h, t: s.t, by: s.by, mat: c.mat, L: s.L, w: s.w, kg: s.kg, out, first: seams[0].arc, pitch: out / n, seams, plates: Array.from({ length: n }, (_, j) => { const a = mod(st.turn(i) + step * j); return { key: `C${i + 1}.${j + 1}`, from: a, to: a + step }; }) };
  });
  // where the pieces of an angle meet: from their welds, in the model's own places
  const joints = (re) => sorted(r.welds.filter((w) => re.test(w.key) && w.path).map((w) => angleAt(rec, w.path[0])));
  const P = rec.top && profileOf(rec.top.sec), Q = rec.rings && profileOf(rec.rings.sec), a = P && legsOf(P, rec.top.leg === 'up'), b = Q && ringLegs(Q);
  return { D: st.D, high: st.high, n, step, round: Math.PI * st.D, courses,
    rings: b ? rec.rings.at.map((h, i) => ({ z: h, low: h - b.a, name: rec.rings.sec, joints: joints(new RegExp(`^GS${i + 1}\\.`)) })) : [],
    top: a ? { z: st.high + rec.top.weld, low: st.high + rec.top.weld - a.a, name: rec.top.sec, out: rec.top.turn === 'out', joints: joints(/^TS\d/) } : null, base: joints(/^R\d/), ...(st.open ? { open: st.open.map((q) => ({ tag: q.tag, at: mod(q.at), z: q.z, d: q.size0.hole, pad: q.size0.pad?.d || 0, out: courses[q.course].out })) } : {}) };
}

export function unrollPicture(U, { mark = () => '' } = {}) {
  const x = (a) => a / 360 * U.round, shapes = [], texts = [], size = U.round / 44, rect = (a, b, lo, hi, kind) => shapes.push({ pts: [[x(a), -lo], [x(b), -lo], [x(b), -hi], [x(a), -hi]], kind });
  // where a mark goes: the middle of the tallest part of its course that no angle covers
  const angles = [...U.rings, ...(U.top ? [U.top] : [])], place = (c) => { let at = c.z0, best = [c.z0, c.z0]; for (const [lo, hi] of [...angles.map((g) => [g.low, g.z]).sort((a, b) => a[0] - b[0]), [c.z1, c.z1]]) { if (hi < c.z0) continue; const end = Math.min(lo, c.z1); if (end - at > best[1] - best[0]) best = [at, end]; at = Math.max(at, hi); } return best; };
  for (const c of U.courses) for (const p of c.plates) { const parts = splitAt(p.from, p.to), m = mark(p.key), big = parts.reduce((q, s) => (s[1] - s[0] > q[1] - q[0] ? s : q)); for (const [a, b] of parts) rect(a, b, c.z0, c.z1, 'plate'); const [lo, hi] = place(c), s = Math.min(size, (hi - lo) * 0.6, x(big[1] - big[0]) / Math.max(1, m.length) * 1.4); if (m) texts.push({ x: x((big[0] + big[1]) / 2), y: -(lo + hi) / 2 + s * 0.35, text: m, size: s }); }
  for (const g of angles) { rect(0, 360, g.low, g.z, 'brace'); for (const a of g.joints) shapes.push({ pts: [[x(a), -g.low], [x(a), -g.z], [x(a), -g.z], [x(a), -g.low]], kind: 'brace' }); }
  // the openings: the pad and the hole; one that lies over 0° shows at both ends
  for (const q of U.open || []) {
    const k = U.round / q.out, far = Math.max(q.d, q.pad) / 2 * k; for (const move of [0, U.round, -U.round]) { const c = x(q.at) + move; if (c + far <= 0 || c - far >= U.round) continue; for (const d of [q.pad, q.d]) if (d) shapes.push({ pts: Array.from({ length: 32 }, (_, i) => { const a = i * Math.PI / 16; return [Math.min(U.round, Math.max(0, c + d / 2 * k * Math.cos(a))), -(q.z + d / 2 * Math.sin(a))]; }), kind: 'column' }); }
    const s = size * 0.8, up = Math.max(q.d, q.pad) / 2, top = q.z + up + s * 0.3; texts.push({ x: Math.min(U.round - s, Math.max(s, x(q.at))), y: top + s > U.high ? -(q.z - up - s) : -top, text: q.tag, size: s });
  }
  const f = size * 0.9; for (let a = 0; a <= 360; a += 30) { shapes.push({ pts: [[x(a), f * 0.2], [x(a), f * 0.7], [x(a), f * 0.7], [x(a), f * 0.2]], kind: 'plate' }); texts.push({ x: x(a), y: f * 1.7, text: a + '°', size: f }); }
  return { shapes, texts, box: [0, -Math.max(U.high, U.top?.z || 0), U.round, 0], foot: f * 2 };
}
