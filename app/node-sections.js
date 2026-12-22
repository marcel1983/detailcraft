/* SPDX-License-Identifier: Apache-2.0 */
/**
 * node-sections.js — the lettered cross-sections of an assembly drawing (drawingSet's `sections`): one for each group of welded
 * parts that stand together along the member. No DOM. Coordinates are the assembly's own, [x, u, v]: x along the main part.
 *
 *   nodesOf(boxes, gap)            [{ x0, x1, boxes }] from the start on: parts whose reach along x is within `gap` mm of each other
 *   sectionsOf(boxes, markOf, gap, more, taken)   [{ letter, nodes, boxes }] A nearest the far end, the base last; nodes with the same parts in the
 *                                  same places, lying the same way, share a letter and are drawn once. more(box): what else has to be alike
 *                                  (its holes and welds), as text. taken: letters left out, those of the sections a person cut on the sheet (user-views.js)
 *   planSections(list, room, scales, free)   places for them all at one scale, or null: [{ n, x, y }] (x, y: the upper left corner)
 *
 * A section is cut just past its parts and looks back to the start, so what it shows is what the cut mark's arrows point at.
 */
export function nodesOf(boxes, gap = 150) {
  const spans = boxes.map((b) => { const v = b.pts.map((q) => q[0]); return { b, a: Math.min(...v), z: Math.max(...v) }; }).sort((p, q) => p.a - q.a || p.z - q.z), out = [];
  for (const s of spans) {
    const last = out[out.length - 1];
    if (last && s.a <= last.x1 + gap) { last.x1 = Math.max(last.x1, s.z); last.boxes.push(s.b); } else out.push({ x0: s.a, x1: s.z, boxes: [s.b] });
  }
  return out;
}

export const letterOf = (i) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));

export function sectionsOf(boxes, markOf, gap = 150, more = () => '', taken = null) {
  const by = new Map(), r = (v) => Math.round(v / 2), near = (v) => Math.round(Math.round(v * 100) / 200) + 0;
  const shape = (b) => [...new Set(b.pts.map((q) => near(q[1]) + '/' + near(q[2])))].sort().join(' ');   // its corners as the section shows them: a plate that leans the other way has the same reach
  for (const n of nodesOf(boxes, gap).reverse()) {
    const print = n.boxes.map((b) => markOf(b) + ':' + [0, 1, 2].flatMap((k) => { const v = b.pts.map((q) => q[k] - (k ? 0 : n.x0)); return [r(Math.min(...v)), r(Math.max(...v))]; }).join() + ':' + shape(b) + ':' + more(b)).sort().join('|');
    if (by.has(print)) by.get(print).nodes.push(n); else by.set(print, { nodes: [n], boxes: n.boxes });
  }
  let k = 0;
  const next = () => { while (taken?.has(letterOf(k))) k++; return letterOf(k++); };
  return [...by.values()].map((s) => ({ letter: next(), ...s }));
}

/** need(section, n) → { w, h } in paper mm at 1:n; free(taken, w, h) → the upper left corner of a free place, or null. */
export function planSections(list, scales, need, free) {
  for (const n of scales) {
    const taken = [], out = [];
    for (const s of list) {
      const { w, h } = need(s, n), at = free(taken, w, h);
      if (!at) break;
      taken.push({ x0: at.x, x1: at.x + w, y0: at.y - h, y1: at.y });
      out.push({ n, ...at });
    }
    if (out.length === list.length) return out;
  }
  return null;
}
