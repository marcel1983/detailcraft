/* SPDX-License-Identifier: Apache-2.0 */
/**
 * column-sheet.js — the dimensions at the left of a column whose ties are set out by its clear heights and its joints with beams (joint-ties.js), of the bends of its bars (crank.js), and of a lap that does not lie at its foot (seismic.js). No DOM.
 *
 *   leftPlan({ el, info, V, sE }, o) → { segs: [{ z0, z1, s, row }], heights: [z], bends: [z] | null, lap: [z] | null, rows, width } | null (none of the three)
 *     segs: from tie to tie: the ends and the middle of each clear height, and each joint: from the last tie under it to the first over it; s: what stands there · row: 0 on the line, 1 and more: beside it,
 *     where a text is longer than what it measures and another one stands there · heights: the soffits and the tops of the beams, from the foot · width: mm of paper it takes at the left of the column
 *   drawLeft(K, plan, { X0, Y0, U, V, sE }) → nothing; rows of dimensions: ties, clear heights and joints, bends, the lap; and the beams as broken lines across the column
 *   ownSize(group, el, info) → is this mark of a tie, a crosstie or a further closed tie among the bars on their way in to a narrower column: it has one height, or a few · withHeight(text, group, el, o) → text with those heights, from the foot
 *   heightsToSay({ el, info }) → [text]           the heights no dimension gives: of the ties of a joint that are not evenly apart, and of those with a size of their own
 */
const LINE = 5, STEP = 2.7, NEXT = 7, fmt = (v) => String(Math.round(v));

export function leftPlan({ el, info, V, sE }, o) {
  const R = info?.runs, bent = info?.crank?.shift ? info.crank : null, up = info?.start ? info.footLap?.provided : 0, lap = info?.start ? [...new Set([0, info.start, ...(up > info.start + 1 && up < V - 1 ? [up] : []), V])] : null; if (!R && !bent && !lap) return null;
  const segs = [], out = { segs, heights: R ? [0, ...R.joints.flatMap((j) => [j.low, Math.min(V, j.high)]), V].filter((v, i, l) => !i || v > l[i - 1] + 0.5) : [0, V], bends: bent ? [0, bent.low, bent.high, V] : null, lap, rows: 0 };
  if (R) {
    const put = (z0, z1, s) => { if (z1 - z0 > 0.5) segs.push({ z0, z1, s }); }, gap = (l) => { const g = l.slice(1).map((v, i) => v - l[i]); return (Math.max(...g) - Math.min(...g) > 1 ? '≤ ' : '') + fmt(Math.max(...g)); }, zone = (l) => (l.length > 1 ? put(l[0], l.at(-1), o.w('rc.sheet.zone', { s: gap(l), len: fmt(l.at(-1) - l[0]) })) : null);
    let last = 0; for (const p of R.parts) {
      const j = R.joints.find((q) => q.high <= p.from + 0.5 && q.high >= p.from - 0.5), a = p.zs[0] ?? p.from; if (j) put(last, a, said(j, o)); else put(last, a, fmt(a - last));
      const b = p.zs.at(-1) ?? a, zl = Math.min(el.ties.ends.len, (b - a) / 2), lo = p.zs.filter((z) => z <= a + zl + 0.5 * (p.zs[1] - a)), hi = p.zs.filter((z) => z >= b - zl - 0.5 * (b - p.zs.at(-2)));
      if (p.zs.length > 1) { if (lo.at(-1) >= hi[0] - 0.5 || !gap(p.zs).startsWith('≤')) zone(p.zs); else { zone(lo); zone(p.zs.filter((z) => z >= lo.at(-1) && z <= hi[0])); zone(hi); } } last = b;
    }
    const top = R.joints.at(-1); if (top && top.high >= V - 1) put(last, V, said(top, o)); else put(last, V, fmt(V - last));
    const used = []; for (const s of segs) { const w = o.textWidth(s.s, 2.2) / 2 + 0.6, m = (s.z0 + s.z1) / 2 * sE; if (2 * w + 0.8 <= (s.z1 - s.z0) * sE) { s.row = 0; continue; } let r = 0; for (;; r++) { const l = (used[r] ||= []); if (l.every(([p, q]) => m - w >= q || m + w <= p)) { l.push([m - w, m + w]); break; } } s.row = r + 1; }
    out.rows = used.length;
  }
  out.width = LINE + 1 + (R ? out.rows * STEP + NEXT + (out.heights.length > 2 ? NEXT : 0) : NEXT + 1) + (bent ? NEXT : 0) + (lap ? NEXT : 0) + 3;
  return out;
}
const said = (j, o) => (j.left || !j.zs.length ? o.w('rc.sheet.zone.none') : o.w('rc.sheet.zone.joint', { n: j.zs.length, s: (j.tight || !j.even ? '≤ ' : '') + fmt(j.s) }));

const heights = (g, el) => g.polys.map((p) => p[1][2] - el.z0).sort((a, b) => a - b);
export const ownSize = (g, el, info) => !!info?.crank?.shift && el.kind === 'column' && ['tie', 'cross', 'hoop'].includes(g.role) && heights(g, el).every((z) => z > info.crank.low);
export const withHeight = (s, g, el, o) => o.w('rc.sheet.tie.at', { tie: s, z: heights(g, el).map(fmt).join(', ') });
export function heightsToSay({ el, info }) {
  const low = info?.crank?.shift ? info.crank.low : Infinity, zs = [...(info?.runs?.joints || []).filter((j) => !j.left && (j.tight || !j.even)).flatMap((j) => j.zs), ...(info?.stations || []).filter((z) => z > low)];
  return [...new Set(zs.map(fmt))].sort((a, b) => a - b);
}

export function drawLeft(K, plan, { X0, Y0, U, V, sE }) {
  const { P, T, thin } = K, y = (z) => Y0 + z * sE, line = (x, from, zs) => { for (const z of zs) { P([[from, y(z)], [x - 1.5, y(z)]], thin); P([[x - 0.9, y(z) - 0.9], [x + 0.9, y(z) + 0.9]], { w: 0.35 }); } P([[x, y(zs[0])], [x, y(zs.at(-1))]], thin); }, text = (s, x, z0, z1) => { T(s, x, (y(z0) + y(z1)) / 2, 2.2, { align: 'center', rot: Math.PI / 2 }); };
  let x = X0 - LINE;
  const chain = (zs) => { line(x, x + 2.6, zs); zs.slice(1).forEach((z, i) => { const s = fmt(z - zs[i]), w = K.wide(s), short = (z - zs[i]) * sE < w + 2.4; if (!short) text(s, x - 0.8, zs[i], z); else if (i === zs.length - 2) T(s, x - 0.8, y(z) + 1.6 + w / 2, 2.2, { align: 'center', rot: Math.PI / 2 }); else text(s, x - 3.2, zs[i], z); K.dims.push({ dir: 'v', value: Math.round(z - zs[i]), label: s }); }); };
  if (plan.segs.length) {
    line(x, X0 - 1, [plan.segs[0].z0, ...plan.segs.map((s) => s.z1)]);
    for (const s of plan.segs) { text(s.s, x - 0.8 - s.row * STEP, s.z0, s.z1); K.dims.push({ dir: 'v', value: Math.round(s.z1 - s.z0), label: s.s }); }
    for (const z of plan.heights.slice(1)) if (z < V - 0.5) P([[X0 - 2.5, y(z)], [X0 + U * sE + 2.5, y(z)]], { w: 0.25, dash: [2, 1] });
    x -= plan.rows * STEP + NEXT; chain(plan.heights); if (plan.heights.length > 2) { x -= NEXT; line(x, x + 2.6, [0, V]); text(fmt(V), x - 0.8, 0, V); K.dims.push({ dir: 'v', value: Math.round(V), label: fmt(V) }); }
  } else x -= NEXT;   // the ties and the height are drawn as on every other column (sheets.js)
  if (plan.bends) { x -= NEXT; chain(plan.bends); }
  if (plan.lap) { x -= NEXT; chain(plan.lap); }
}
