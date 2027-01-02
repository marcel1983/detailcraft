/* SPDX-License-Identifier: Apache-2.0 */
/**
 * show-refs.js: brings pieces to the middle of the view, whatever they are: the found ones of the selection box and what is selected (Show selection). No DOM.
 *
 *   cornersOf(e)                            the corners of the body of a concrete element, or []
 *   zOf(e)                                  its lowest and its highest point, or null
 *   spanOf(state, refs, { built, extra })   { lo, hi } of all of them, or null when none has a place. extra(ref) → a point for a kind that is not known here (a weld put in by hand)
 *   focusRefs(view, state, refs, o)         → false when there is nothing to show
 */
import { bodyOf } from './rc/elements.js';
import { anchorOf } from './problems-detailcraft.js';
import { rcAnchor } from './rc-detail.js';
import { footprint } from './gwall.js';
import { bodyOf as masonryBody } from './mas/mas-rec.js';
import { cornersOf as coverCorners } from './cover/cover-rec.js';

export const cornersOf = (e) => { try { const B = bodyOf(e); return [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((k) => [0, 1, 2].map((q) => B.o[q] + i * B.ex[q] * B.size[0] + j * B.ey[q] * B.size[1] + k * B.ez[q] * B.size[2])))); } catch { return []; } };

/** The lowest and the highest point of a concrete element, or null. */
export const zOf = (e) => { const zs = cornersOf(e).map((p) => p[2]); return zs.length ? [Math.min(...zs), Math.max(...zs)] : null; };

export function spanOf(state, refs, { built = null, extra = null } = {}) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], by = new Map((state.members || []).map((m) => [m.id, m])), foot = new Map((state.footings || []).map((f) => [f.id, f])), rc = new Map((state.rc?.elements || []).map((e) => [e.id, e])), stairs = new Set(refs.filter((r) => r.kind === 'stair').map((r) => r.id));
  const grow = (p) => { if (p?.every?.(Number.isFinite)) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } };
  if (stairs.size) for (const p of built?.parts || []) if (stairs.has(p.stair)) { grow(p.start); grow(p.end); }
  for (const r of refs) {
    const m = r.kind === 'member' && by.get(r.id), f = r.kind === 'footing' && foot.get(r.id), e = r.kind === 'rc' && rc.get(r.id), c = e ? cornersOf(e) : [];
    if (m) { grow(m.start); grow(m.end); if (m.curve) grow(anchorOf(state, r)); }
    else if (f) { const h = Math.max(f.L || 0, f.B || 0) / 2; for (const s of [-1, 1]) grow([f.x + s * h, f.y + s * h, (Number(f.top) || 0) - (s < 0 ? f.H || 0 : 0)]); }
    else if (e) c.forEach(grow);   // one that cannot be built has no place
    else if (r.kind === 'gwall') { const w = (state.genericWalls || []).find((x) => x.id === r.id); if (w) for (const [x, y] of footprint(w)) { grow([x, y, w.z0]); grow([x, y, w.z1]); } }
    else if (r.kind === 'masonry') { const w = (state.masonry || []).find((x) => x.id === r.id); if (w) for (const [x, y] of footprint(masonryBody(w))) { grow([x, y, w.z0]); grow([x, y, w.z1]); } }
    else if (r.kind === 'cover') coverCorners((state.covers || []).find((x) => x.id === r.id)).forEach(grow);
    else grow(extra?.(r) || anchorOf(state, r) || rcAnchor(state, r));
  }
  return Number.isFinite(lo[0]) ? { lo, hi } : null;
}
export function focusRefs(view, state, refs, o = {}) {
  const s = view && spanOf(state, refs, o); if (!s) return false;
  view.focusPoint(s.lo.map((v, k) => (v + s.hi[k]) / 2), Math.max(2500, 1.4 * Math.hypot(...s.lo.map((v, k) => s.hi[k] - v)))); return true;
}
