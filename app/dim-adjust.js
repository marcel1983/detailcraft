/* SPDX-License-Identifier: Apache-2.0 */
/**
 * dim-adjust.js — dimensions moved or hidden on a sheet, kept in the model file (state.dimEdits) so they come back each time
 * the set is made. No DOM.
 *
 *   tracker(items, dims) → { begin(view, dir, from, sig), end(), groups }
 *       a sheet builder calls begin before it draws a dimension, a chain or a row of them and end after; nested calls join the
 *       outer group. dir 'h' (the line runs across, it moves up or down) or 'v' (it moves left or right); from = where its
 *       extension lines start (paper y for 'h', x for 'v'); sig = what it measures (its value, or its stations), in model mm
 *   applyEdits(sheet, groups, edits) → { items, dims, adjust }   the sheet with its edits ({ key, hide?, shift? }) applied;
 *       adjust = { groups: [{ key, dir, label, box, shift, hidden }], lost: [keys of edits with nothing left to apply to] }
 *   dimKey(group, n) → the key: view, direction, what it measures and, for two the same, which one (n)
 *   cleanDimEdit(x) → a valid { id, sheet, key, hide?, shift? } or null
 *
 * The figures are never changed here: a moved dimension keeps its value, its extension lines stretch from the steel to its
 * new place. A dimension is known by what it measures, so when the model changes what it measured, its edit no longer
 * applies: the dimension is drawn as made and the edit is listed as lost, never put on another dimension.
 */
export const MAX_SHIFT = 200;   // paper mm a dimension may move

export function tracker(items, dims) {
  const groups = [];
  let open = null, depth = 0;
  return {
    groups,
    begin(view, dir, from, sig) {
      if (open) { depth++; return; }
      open = { view: String(view || ''), dir, from, sig: String(sig), i0: items.length, d0: dims.length };
    },
    end() {
      if (depth) { depth--; return; }
      if (!open) return;
      open.i1 = items.length; open.d1 = dims.length;
      if (open.i1 > open.i0) groups.push(open);
      open = null;
    },
  };
}

export const dimKey = (g, n) => g.view + '|' + g.dir + '|' + g.sig + (n ? '#' + n : '');
export const sigOf = (vals) => vals.map((v) => Math.round(v * 2) / 2).join(',');   // to half a millimetre

/** The box of a list of items (paper mm). */
function boxOf(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const it of list) {
    if (it.k === 'path') for (const p of it.pts) add(p[0], p[1]);
    else if (it.k === 'circle') { add(it.c[0] - it.r, it.c[1] - it.r); add(it.c[0] + it.r, it.c[1] + it.r); }
    else if (it.k === 'text') {   // rough: enough to click on it
      const w = it.s.length * it.h * 0.55, rot = Math.abs(Math.sin(it.rot || 0)) > 0.5;
      const dx = it.align === 'center' ? -w / 2 : it.align === 'right' ? -w : 0;
      if (rot) { add(it.x - it.h, it.y + dx); add(it.x, it.y + dx + w); } else { add(it.x + dx, it.y); add(it.x + dx + w, it.y + it.h); }
    }
  }
  return { x0, y0, x1, y1 };
}

/** A copy of an item moved by `d` across a dimension of direction `dir`; extension lines keep their start at `from`. */
function moved(it, dir, from, d) {
  const k = dir === 'h' ? 1 : 0;
  if (it.k === 'text') return dir === 'h' ? { ...it, y: it.y + d } : { ...it, x: it.x + d };
  if (it.k === 'circle') { const c = [...it.c]; c[k] += d; return { ...it, c }; }
  return { ...it, pts: it.pts.map((p) => { if (Math.abs(p[k] - from) < 0.01) return p; const q = [...p]; q[k] += d; return q; }) };
}

export function applyEdits(sheet, groups, edits = []) {
  const seen = new Map(), keyed = groups.map((g) => { const base = dimKey(g, 0), n = seen.get(base) || 0; seen.set(base, n + 1); return { ...g, key: dimKey(g, n) }; });
  const by = new Map(edits.map((e) => [e.key, e]));
  const drop = new Set(), dropDims = new Set(), items = [...sheet.items];
  for (const g of keyed) {
    const e = by.get(g.key);
    g.shift = e?.shift || 0; g.hidden = !!e?.hide;
    if (g.hidden) { for (let i = g.i0; i < g.i1; i++) drop.add(i); for (let i = g.d0; i < g.d1; i++) dropDims.add(i); }
    else if (g.shift) for (let i = g.i0; i < g.i1; i++) items[i] = moved(items[i], g.dir, g.from, g.shift);
  }
  const keys = new Set(keyed.map((g) => g.key));
  const adjust = {
    groups: keyed.map((g) => ({ key: g.key, dir: g.dir, shift: g.shift, hidden: g.hidden, box: boxOf(items.slice(g.i0, g.i1)), label: items.slice(g.i0, g.i1).filter((i) => i.k === 'text').map((i) => i.s).slice(0, 6).join(' ') })),
    lost: edits.filter((e) => !keys.has(e.key)).map((e) => e.key),
  };
  if (!drop.size && !edits.some((e) => e.shift)) return { items: sheet.items, dims: sheet.dims, adjust };
  return { items: items.filter((_, i) => !drop.has(i)), dims: (sheet.dims || []).filter((_, i) => !dropDims.has(i)), adjust };
}

export function cleanDimEdit(x) {
  if (!x || typeof x !== 'object') return null;
  const sheet = typeof x.sheet === 'string' ? x.sheet.slice(0, 120) : '', key = typeof x.key === 'string' ? x.key.slice(0, 400) : '';
  if (!sheet || !key) return null;
  const out = { id: sheet + '|' + key, sheet, key };
  if (x.hide === true) out.hide = true;
  const s = Number(x.shift);
  if (Number.isFinite(s) && Math.abs(s) >= 0.25) out.shift = Math.round(Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, s)) * 2) / 2;
  return out.hide || out.shift ? out : null;
}
