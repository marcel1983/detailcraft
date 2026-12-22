/* SPDX-License-Identifier: Apache-2.0 */
/**
 * plate-locate.js — how an assembly drawing says where a welded plate goes when each plate has its own drawing
 * (asmDims 'locate'). No DOM. Coordinates are the assembly's own, [x, u, v]: x along the main part.
 *
 *   oneHole(holes, main, boxes, ax)    the main part's holes, and of each plate one row of holes across `ax`: the first, or the
 *                                      first and the last when the holes are not centred on the plate (it could go on turned)
 *   leanStations(box, section)         a plate that leans along x: { k, contact: [x, x], far: x }: the axis it leans to (1 = u, 2 = v), its two faces where it meets the
 *                                      member, and its farthest point; null for a plate that stands square or lies along x
 */
const TOL = 1.5;        // mm: holes this near the mirrored place are centred
const LEAN = 0.017;     // about 1°: less than this stands square

export function oneHole(holes, main, boxes, ax) {
  const by = new Map();
  for (const h of holes) if (h.part !== main) (by.get(h.part) || by.set(h.part, []).get(h.part)).push(h);
  const keep = new Set();
  for (const [part, hs] of by) {
    const v = hs.map((h) => h.c[ax]), first = Math.min(...v), last = Math.max(...v);
    const pts = boxes.find((b) => b.part === part)?.pts.map((q) => q[ax]) || v, both = Math.min(...pts) + Math.max(...pts);
    const centred = v.every((a) => v.some((b) => Math.abs(a + b - both) <= TOL));
    for (const at of centred ? [first] : [first, last]) keep.add(hs.find((h) => Math.abs(h.c[ax] - at) < 0.01));
  }
  return holes.filter((h) => h.part === main || keep.has(h));
}

export function leanStations(box, section) {
  const n = box.n, t = box.part.profile?.t;
  if (box.part.type !== 'plate' || !n || !(t > 0) || Math.abs(n[0]) < 0.5) return null;
  const k = Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
  if (Math.abs(n[k]) < LEAN) return null;
  const s = box.pts.map((q) => q[k]), lo = Math.min(...s), hi = Math.max(...s), half = (k === 1 ? section.width : section.depth) / 2;
  const far = Math.abs(hi) >= Math.abs(lo) ? hi : lo, near = far === hi ? lo : hi;
  // on one side of the member it meets it at its near edge; across the member, where it leaves the section
  const at = lo < 0 && hi > 0 && Math.abs(far) > half + 1 ? Math.sign(far) * half : near;
  const x = (q, side) => box.center[0] + (side * t / 2 - n[k] * (q - box.center[k])) / n[0];
  const xs = box.pts.map((q) => q[0]), contact = [x(at, -1), x(at, 1)].sort((a, b) => a - b);
  return { k, contact, far: x(far, 0) > x(at, 0) ? Math.max(...xs) : Math.min(...xs) };
}
