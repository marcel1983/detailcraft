/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tube-form.js — when are two round tubes the same piece? No DOM. Millimeters, degrees.
 *
 * A round tube has no top: turned about its own axis, or end for end, it is the same steel. What tells one from another is where
 * its cut ends, its holes and its bend are from each other round the tube. tubeForm() writes them down turned every way that
 * brings one of them to the top, and keeps the smallest text: two tubes with the same text are the same piece.
 *
 *   tubeForm(part, tol) → { sig, maps }
 *     sig   the text
 *     maps  each way of turning the part that gives it: ({ x, u, v }) → the same point on the piece as `sig` describes it
 *           (what is welded on is compared in those coordinates, marks.js)
 * Round the tube, an angle is counted from the section's +u toward its +v.
 */
import { arcBetween, runsOf } from './curve.js';
import { slotsOf, shapeOfCut } from './part-cuts.js';

const R2D = 180 / Math.PI, D2R = Math.PI / 180;
const near = (v, step) => { const n = Math.round(v / step) * step; return Number((n === 0 ? 0 : n).toFixed(3)); };
const round360 = (a) => { const n = Math.round(((a % 360) + 360) % 360 * 10) / 10; return n >= 360 ? 0 : n; };
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** What is cut into the tube, each { deg, half, text(turned angle, end for end) }: deg where it points round the tube; half: the same half a turn on. */
function features(p, tol) {
  const L = p.length, dev = p.curve ? p.curve.dev : L, out = [], len = (v) => near(v, tol), other = (end) => (end === 'start' ? 'end' : 'start');
  for (const end of ['start', 'end']) {
    const c = p.endCuts?.[end], from = (x) => len(end === 'start' ? x : L - x);
    if (!c) continue;
    if (c.saddle) {   // the other tube's axis: a line through P along A (saddle.js)
      const { A, P, R, s } = c.saddle, deg = Math.atan2(A[2], A[1]) * R2D, steep = Math.acos(Math.max(-1, Math.min(1, A[0] * s))) * R2D, l = Math.hypot(A[1], A[2]) || 1;
      const off = s * (P[1] * A[2] - P[2] * A[1]) / l;   // along the normal A × (into the tube): the same seen end for end
      out.push({ deg, half: true, text: (a, rev, over) => ['saddle', rev ? other(end) : end, near(2 * R, 0.1), near(over ? 180 - steep : steep, 0.1), a, len(over ? -off : off), from(P[0])] });
    } else out.push({ deg: Math.atan2(c.kv, c.ku) * R2D, half: false, text: (a, rev) => ['cut', rev ? other(end) : end, near(Math.hypot(c.ku, c.kv), 0.001), Math.hypot(c.ku, c.kv) < 5e-4 ? 0 : a, from(c.x0)], slope: true, end });
  }
  for (const h of p.holes) {
    const x = p.curve ? arcBetween(p.curve, 0, h.x) : h.x;   // along the tube as it is drilled, before rolling
    const oneWall = h.face !== 'web' || !!h.wall, deg = h.face === 'top' ? 90 : h.face === 'bottom' ? 270 : h.wall < 0 ? 180 : 0, turned = h.face === 'top' || (h.face === 'web' && h.wall < 0);
    const y = turned ? -h.y : h.y, a0 = h.slot ? (turned ? 180 - h.slot.a : h.slot.a) % 180 : 0, outward = h.cone ? (h.cone.side === 'far') === (h.face !== 'bottom' && !(h.wall < 0)) : false;
    out.push({ deg, half: !oneWall, text: (a, rev, over) => ['hole', oneWall ? 1 : 2, a, len(rev ? dev - x : x), len(rev !== !!over ? -y : y), near(h.d, 0.1),
      ...(h.slot ? [len(h.slot.run), Math.round(over ? 180 - a0 : a0) % 180] : []), ...(h.cone ? [near(h.cone.D, 0.1), near(h.cone.angle, 0.1), outward !== !!over ? 'out' : 'in'] : [])] });
  }
  for (const c of slotsOf(p)) {   // a slot (part-cuts.js), told as a hole is: where it points round the tube, how far off its middle and how far along
    const s = shapeOfCut(c, p), one = s.sides.length === 1, k = one ? s.sides[0] : 1, deg = Math.atan2(k * s.r[1], k * s.r[0]) * R2D, y = s.y * k * Math.sign(s.r[0] * s.q[1] - s.r[1] * s.q[0]), x = s.open ? 0 : (s.x0 + s.x1) / 2;
    out.push({ deg, half: !one, text: (a, rev, over) => ['slot', one ? 1 : 2, a, s.open ? (rev ? other(s.open) : s.open) : len(rev ? L - x : x), len(rev !== !!over ? -y : y), len(s.x1 - s.x0), near(s.width, 0.1), s.round ? 1 : 0] });
  }
  if (p.curve?.kind) {   // each bend: which way its outside is, where it starts and ends along the tube, and the twist's way (a helix of a tube has a hand too)
    for (const q of runsOf(p)) if (q.R) out.push({ deg: (q.axis === 'weak' ? 0 : 90) + (q.side < 0 ? 180 : 0), half: false, text: (a, rev) => ['roll', a, len(q.R), len(rev ? dev - q.b : q.a), len(q.b - q.a), ...(q.twist ? [near(q.twist * dev * R2D, 0.1)] : [])] });
  } else if (p.curve) out.push({ deg: (p.curve.axis === 'weak' ? 0 : 90) + (p.curve.rise < 0 ? 180 : 0), half: false, text: (a) => ['roll', a, len(p.curve.R), len(p.curve.dev)] });
  return out;
}

export function tubeForm(p, tol = 1) {
  const list = features(p, tol), L = p.curve ? p.curve.dev : p.length;
  let sig = null, maps = [];
  for (const rev of [false, true]) {
    // end for end about the section's v: x runs back, +u is on the other side, so an angle is seen from the other side too; a slanted end's
    // slope is along the tube, which runs back as well
    const seen = (f) => (rev ? (f.slope ? -f.deg : 180 - f.deg) : f.deg);
    const turns = new Set(list.length ? list.flatMap((f) => [round360(-seen(f)), round360(180 - seen(f))]) : [0]);
    for (const turn of turns) {
      const rows = list.map((f) => { let a = round360(seen(f) + turn), over = false; if (f.half && a >= 180) { a = round360(a - 180); over = true; } return JSON.stringify(f.text(a, rev, over)); }).sort(cmp);
      const text = rows.join(';'), c = Math.cos(turn * D2R), s = Math.sin(turn * D2R);
      const map = ({ x, u, v }) => { const u1 = rev ? -u : u; return { x: rev ? L - x : x, u: c * u1 - s * v, v: s * u1 + c * v }; };
      if (sig === null || text < sig) { sig = text; maps = [map]; } else if (text === sig) maps.push(map);
    }
  }
  return { sig, maps };
}
