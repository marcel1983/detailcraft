/* SPDX-License-Identifier: Apache-2.0
 * weld-measure.mjs — for the tests of the weld list and its report: how much edge of one built part lies on another, measured on the finished steel by walking along
 * the edges of the one in short steps and asking whether the other has steel within `gap`. It knows nothing of how a connection works its welds out.
 *
 *   const M = weldMeasure({ geom, plate, cuts })        app/geom.js, app/plate.js, app/part-cuts.js
 *   M.seen(a, b, gap, step) → { total, long, short }     mm of a's edges on b; `short`: what of it runs through a plate's thickness or is a piece under twice the thinnest wall
 */
import { solids } from './conn-solids.mjs';

export function weldMeasure({ geom: G, plate: P, cuts: K }) {
  const S = solids({ geom: G, plate: P, cuts: K });
  const sharp = (l, i) => { const a = l[(i + l.length - 1) % l.length], b = l[i], c = l[(i + 1) % l.length], t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > 0.6; };
  const clip = (part, x, loop) => { let l = loop; for (const c of part.cuts.filter((q) => q.kind === 'cope')) if (c.end === 'start' ? x < c.length : x > part.length - c.length) l = G.clipLoopV(l, (part.profile.depth / 2 - c.depth) * (c.side === 'top' ? 1 : -1), c.side === 'top'); return l; };
  /** The edges of a part in its own axes: [{ p, q, thin }], thin: across a thickness. */
  function edges(part) {
    const out = [], d = part.profile.depth / 2, add = (p, q, thin = false) => out.push({ p, q, thin });
    if (part.outline) {
      for (const raw of [part.outline.pts, ...(part.outline.inner || [])]) { const l = P.tessellate(raw, 4); l.forEach((a, i) => { const b = l[(i + 1) % l.length]; for (const v of [d, -d]) add([...a, v], [...b, v]); if (sharp(l, i)) add([...a, d], [...a, -d], true); }); }
      return out;
    }
    const stops = [...new Set([0, part.length, ...part.cuts.filter((c) => c.kind === 'cope').map((c) => (c.end === 'start' ? c.length : part.length - c.length)), ...K.slotsOf(part).flatMap((s) => (s.end === 'start' ? [s.length] : s.end === 'end' ? [part.length - s.length] : []))])].filter((x) => x >= 0 && x <= part.length).sort((a, b) => a - b);
    for (let i = 1; i < stops.length; i++) {
      const [x0, x1] = [stops[i - 1], stops[i]], mid = (x0 + x1) / 2; if (x1 - x0 < 0.5) continue;
      for (const g of K.sectionAt(part, mid)) for (const raw of g) {
        const l = clip(part, mid, raw), at = (k, x) => (x === 0 ? G.endX(part, 'start', ...l[k]) : x === part.length ? G.endX(part, 'end', ...l[k]) : x);
        l.forEach((a, k) => { const n = (k + 1) % l.length; if (sharp(l, k)) add([at(k, x0), ...a], [at(k, x1), ...a]); if (x0 === 0) add([at(k, 0), ...a], [at(n, 0), ...l[n]]); if (x1 === part.length) add([at(k, x1), ...a], [at(n, x1), ...l[n]]); });
      }
    }
    return out;
  }
  function seen(a, b, gap = 1.5, step = 1) {
    const wall = Math.min(...[a.profile.t, a.profile.tf, a.profile.tw].filter((t) => t > 0)), box = S.box(b).map((c, i) => c.map((v) => v + (i ? 1 : -1) * (gap + 1)));
    const on = (w) => { if (w.some((v, k) => v < box[0][k] || v > box[1][k])) return false; const f = b.frame; return S.inside(b, w) || [f.x, f.u, f.v].some((n) => [gap, -gap].some((d) => S.inside(b, G.add(w, G.mul(n, d))))); };
    let total = 0, short = 0;
    for (const { p, q, thin } of edges(a)) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), n = Math.max(1, Math.ceil(L / step)); let hit = 0;
      const A = G.toWorld(a.frame, p[0], p[1], p[2], a.voff), B = G.toWorld(a.frame, q[0], q[1], q[2], a.voff);
      if ([0, 1, 2].some((k) => Math.max(A[k], B[k]) < box[0][k] || Math.min(A[k], B[k]) > box[1][k])) continue;
      for (let i = 0; i < n; i++) if (on(G.lerp(A, B, (i + 0.5) / n))) hit++;
      const l = hit * L / n; total += l; if (thin || L <= wall * 1.05) short += l;
    }
    return { total, short, long: total - short };
  }
  return { seen };
}
