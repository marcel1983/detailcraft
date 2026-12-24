/* SPDX-License-Identifier: Apache-2.0 */
/**
 * cad-dim.js — the dimensions of a sheet for a CAD file with the model at true size (cad-sheet.js), with those that the sheet's own tools do not know: the spacings of a grid that is
 * not square to the sheet (grid-draw.js) and the places off the grid (off-grid.js). In the paper DWG and DXF (dwgout.js) they stay the lines and words they were. No DOM. Paper mm.
 *
 *   cadDim(value, [a, b], [from a, from b]) → the `cdRec` of a dimension line from a to b: what it measures (mm) and where its extension lines start, kept from the line's ends, so that it
 *       goes with a view that is moved. A line with several spaces has a list, one for each of its names (`cd`), with its own ends
 *   allDims(items) → dwgout.js dimsOf's { loose, dims }, with those too. `oblique`: the angle of extension lines that are not square to the dimension line
 */
import { dimsOf } from './dwgout.js';

const minus = (p, q) => [p[0] - q[0], p[1] - q[1]], plus = (p, q) => [p[0] + q[0], p[1] + q[1]], CAP = 0.718;
export const cadDim = (value, [a, b], [f, g]) => ({ value, len: Math.hypot(b[0] - a[0], b[1] - a[1]), ends: [a, b], from: [f, g] });
/** The angle of the extension lines when they are not square to the line, from 0 to pi; 0 for square. */
function leans(way, ext) { const l = Math.hypot(...ext); if (l < 0.01 || Math.abs((way[0] * ext[0] + way[1] * ext[1]) / l) < 1e-4) return 0; const a = Math.atan2(ext[1], ext[0]); return a <= 0 ? a + Math.PI : a; }

export function allDims(items) {
  const { loose: all, dims } = dimsOf({ items }), loose = [], pieces = new Map(), lines = new Map();
  for (const it of all) {
    if (!it.cd) { loose.push(it); continue; }
    for (const id of it.cd) { if (!pieces.has(id)) pieces.set(id, []); pieces.get(id).push(it); }
    if (it.cdRec) it.cd.forEach((id, i) => { const list = [].concat(it.cdRec); lines.set(id, { it, rec: list[i], first: list[0].ends[0] }); });
  }
  for (const [id, parts] of pieces) {
    const q = lines.get(id); if (!q) { for (const it of parts) if (!it.cd.some((x) => lines.has(x)) && !loose.includes(it)) loose.push(it); continue; }   // its line is gone: what is left stays as drawn
    const { it, rec } = q, go = minus(it.pts[0], q.first), [a, b] = rec.ends.map((p) => plus(p, go)), from = rec.from.map((p) => plus(p, go)), way = [(b[0] - a[0]) / rec.len, (b[1] - a[1]) / rec.len], word = parts.find((p) => p.k === 'text'), up = word ? word.h * CAP / 2 : 0, w = word?.rot || 0;
    const own = Array.isArray(it.cdRec) ? parts.map((p) => (p === it ? { ...p, pts: [a, b] } : p)) : parts;   // of a line with several spaces, each has its own
    dims.push({ id, dir: 'a', angle: Math.atan2(b[1] - a[1], b[0] - a[0]), oblique: leans(way, minus(a, from[0])), x1: from[0], x2: from[1], def: b, mid: word ? [word.x - Math.sin(w) * up, word.y + Math.cos(w) * up] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], measure: rec.value, lfac: rec.value / rec.len, h: word?.h ?? 2.5, parts: own });
  }
  return { loose, dims };
}
