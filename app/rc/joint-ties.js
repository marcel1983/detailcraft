/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — codes only; the words are the app's (rc.chk.jt-*) */
/**
 * joint-ties.js — the ties of a column inside its joints with beams, and how those of its clear heights begin and end there (settings.jointTies). No DOM, no words. mm, heights from the foot of the column.
 *
 *   settings.jointTies   'put' ties in every joint · 'open' the person says that the frame is no part of what resists earthquakes and that the building is in no seismic category D, E or F: a joint that
 *                        beams confine on its four sides goes without · absent: the ties run up the whole column in the zones of its clear height, as before
 *   jointsOfColumn(el, ctx, { placesOf, levelsOf }) → [{ low, high, shallow: { low, high }, bars: [[z0, z1]], beams: [id], confined, why }]       the lowest first; beams at one height together
 *     Beams that end in the column or pass it through their whole depth (joints.js beamPlaces): of others it is said on the beam that the column does not hold them.
 *     low, high: from the lowest soffit to the highest top · shallow: the beam that begins highest · bottom: the lowest bar in it, its stirrups · bars: where bars of those beams lie · why: what it lacks of being confined:
 *       'turned' a beam comes in askew · 'side' a side without a beam · 'wide' a beam under 3/4 of the side · 'deep' beams of too different depths · 'end' a beam that does not go on its own depth past the column · 'thru' a beam that stops in the column: its bars do not go on through it · 'stir' its stirrups or its bars are less than asked for
 *     levelsOf(beam) → { bars: [[z0, z1]], strong }        where its bars lie (in the world, at its start), and whether its bars and stirrups are those that 15.2.8 asks for
 *   tieRuns(el, joints, { H, s, first, deep, dt, open, next, clear }) → { parts: [{ from, to, zs }], joints: [{ ...joint, zs, s, tight, left }] }
 *     s: the most between two ties in a joint · clear(from, to, a, b) → the ties of a clear height, the first at a and the last at b · deep: how far crossties and further ties reach under their tie · next: where the
 *     first tie over the column's top stands, or null · left: none are asked for and none are put · tight: among the bars of the beams there is no place for them, they stand at even distances
 *
 * ACI 318-19 15.3.1.1 to 15.3.1.4 (318-25: 15.7.1.1 to 15.7.1.4): two layers or more within the depth of the shallowest beam, no more than 200 mm apart within that of the deepest, unless all three are true: confined by
 * beams in both directions, no part of the system that resists earthquakes, not in category D, E or F. The last two only a person knows. 15.2.8 (318-25: 15.5.2.5) says when beams confine: 3/4 of the column's side wide,
 * going on their own depth past it, two bars top and bottom that go through and stirrups of No. 10; 318-25 asks for 3/4 of the area of the deepest beam on that side too, and so does this. 10.7.6.2: the first tie over
 * a floor and the last one under it no further than half their spacing; with beams on all sides the last one no more than 75 mm under the lowest bars of the shallowest beam.
 */
export const JOINT_S = 200, LAYERS = 2, UNDER_BARS = 75;
const NEAR = 1, EPS = 1e-6, STEP = 5, dot = (a, b) => a[0] * b[0] + a[1] * b[1];

export function jointsOfColumn(el, ctx, { placesOf, levelsOf }) {
  const a = (el.rot || 0) * Math.PI / 180, ex = [Math.cos(a), Math.sin(a)], ey = [-Math.sin(a), Math.cos(a)], found = [];
  for (const b of ctx.elements || []) {
    if (b.kind !== 'beam' || b.bars === 'imported') continue;
    const p = placesOf(b); if (!p.ends.some((q) => q.col === el.id) && !p.joints.some((j) => j.cols.includes(el.id))) continue;
    const d = [b.b[0] - b.a[0], b.b[1] - b.a[1]], L = Math.hypot(...d), u = d.map((v) => v / L), m = dot([el.x - b.a[0], el.y - b.a[1]], u), rise = (b.b[2] - b.a[2]) / L, top = b.a[2] + Math.max(0, Math.min(L, m)) * rise, depth = b.h * Math.hypot(1, rise);   // at the middle of the column
    const cx = dot(u, ex), cy = dot(u, ey), along = Math.abs(cx) >= Math.abs(cy), square = Math.max(Math.abs(cx), Math.abs(cy)) >= Math.cos(0.5 * Math.PI / 180), half = (along ? el.w : el.d) / 2, face = along ? el.d : el.w;
    const way = (along ? cx : cy) > 0 ? 1 : -1, go = [[-way, m - half], [way, L - m - half]].filter(([, v]) => v > NEAR), { bars, strong } = levelsOf(b);
    found.push({ id: b.id, low: top - depth - el.z0, high: top - el.z0, h: depth, w: b.w, cover: b.cover, face, square, strong, thru: p.joints.some((j) => j.cols.includes(el.id)), sides: go.map(([s, past]) => ({ k: (along ? 'x' : 'y') + s, past })), bars: bars.map(([p0, p1]) => { const e = Math.max(0, Math.min(L, m)) * rise - el.z0; return [p0 + e, p1 + e]; }) });
  }
  const out = [];
  for (const q of found.sort((p, r) => p.low - r.low)) { const j = out.at(-1); if (j && q.low < j.high - NEAR) { j.high = Math.max(j.high, q.high); j.list.push(q); } else out.push({ low: q.low, high: q.high, list: [q] }); }
  return out.map(({ low, high, list }) => {
    const best = list.reduce((p, q) => (q.low > p.low ? q : p)), deepest = Math.max(...list.map((q) => q.h)), at = (k) => list.filter((q) => q.sides.some((s) => s.k === k));
    const why = list.some((q) => !q.square) ? 'turned' : ['x-1', 'x1', 'y-1', 'y1'].some((k) => !at(k).length) ? 'side' : list.some((q) => q.w < 0.75 * q.face - EPS) ? 'wide' : list.some((q) => q.w * q.h < 0.75 * q.face * deepest - EPS) ? 'deep' : list.some((q) => q.sides.some((s) => s.past < q.h - EPS)) ? 'end' : list.some((q) => !q.thru) ? 'thru' : list.some((q) => !q.strong) ? 'stir' : null;
    return { low: Math.max(0, low), high, shallow: { low: best.low, high: best.high }, bars: list.flatMap((q) => q.bars), beams: list.map((q) => q.id), confined: !why, why, bottom: best.low + best.cover };
  });
}

/** The ties of one joint: as few as reach from the tie under it (a) to the one over it (b) with no more than s between them, each beside the bars of the beams. */
function layers(j, a, b, { s, deep, dt }) {
  const lo = j.low + deep, hi = j.high - 1.5 * dt, thick = deep + 1.5 * dt, free = (z) => z >= lo - EPS && z <= hi + EPS && !j.bars.some(([p, q]) => z - deep < q && z + 1.5 * dt > p), few = (l) => l.filter((z) => z - deep >= j.shallow.low - EPS && z + 1.5 * dt <= j.shallow.high + EPS).length;
  const n0 = Math.max(1, Math.ceil((b - a) / s - EPS) - 1), good = (l) => l.every((z, i) => z - (i ? l[i - 1] : a) <= s + EPS && (!i || z - l[i - 1] >= thick + 25)) && b - l.at(-1) <= s + EPS && few(l) >= LAYERS;
  const near = (z) => { for (let k = 0; k <= s / 2; k += STEP) for (const v of [z - k, z + k]) if (free(v)) return v; return null; };
  for (let n = n0; n < n0 + 12; n++) {
    const even = Array.from({ length: n }, (_, i) => a + (b - a) * (i + 1) / (n + 1)), l = even.map(near); if (l.every((z) => z !== null) && good(l)) return { zs: l, tight: false };
    // where the even places do not do: the lowest one as low and the highest as high as the bars let them, the others between
    const ends = [near(lo), near(hi)]; if (n > 1 && ends.every((z) => z !== null)) { const m = Array.from({ length: n }, (_, i) => near(ends[0] + (ends[1] - ends[0]) * i / (n - 1))); if (m.every((z) => z !== null) && good(m)) return { zs: m, tight: false }; }
  }
  const d = j.shallow.high - j.shallow.low; let n = Math.max(LAYERS, n0); while (n < 40 && (few(Array.from({ length: n }, (_, i) => j.low + (j.high - j.low) * (i + 0.5) / n)) < LAYERS && d > 2 * thick)) n++;
  return { zs: Array.from({ length: n }, (_, i) => j.low + (j.high - j.low) * (i + 0.5) / n), tight: true };
}

export function tieRuns(el, joints, { H, s, first, deep, dt, open, next, clear }) {
  const parts = [], out = []; let from = 0, start = first;
  for (const j of [...joints, null]) {
    const to = j ? j.low : H, left = !!j && open && j.confined, end = !j ? H - first : left ? Math.max(j.low - first, j.bottom - UNDER_BARS) : j.low - first;
    if (to - from > NEAR || left) { const zs = end >= start ? clear(from, to, start, end) : to - from >= 3 * dt ? [(from + to) / 2] : []; if (zs.length || to - from > NEAR) parts.push({ from, to, zs }); }
    if (!j) break;
    const last = parts.at(-1)?.zs.at(-1) ?? j.low, over = j.high < H - NEAR ? j.high + first : next ?? j.high + first, l = left ? { zs: [], tight: false } : layers(j, last, over, { s, deep, dt }), all = left ? [] : [last, ...l.zs, over];
    out.push({ ...j, ...l, left, s: Math.max(0, ...all.slice(1).map((z, i) => z - all[i])) }); from = j.high; start = j.high + first; if (from >= H - NEAR) break;
  }
  return { parts, joints: out, open };
}
