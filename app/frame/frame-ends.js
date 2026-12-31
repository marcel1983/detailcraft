/* SPDX-License-Identifier: Apache-2.0 */
/**
 * frame-ends.js — the ends of drawn members that touch nothing, and how far each is from the nearest member: what a frame that "can move" most often lacks. DOM-free.
 *
 *   looseEnds(frame) → [{ part, end: 'start' | 'end', node, at, near, gap }]    nearest gap first
 *       frame   { model, loose: [{ part, end, node, column? }] } as the app's builder lists them; near: the drawn member nearest to that end, gap: mm to its line (null when there is no other)
 *   looseText(list, t, lenText, nameOf) → how many there are, the nearest member and the gap, or ''      nameOf: a member's id → its name
 */
import { partOf } from './frame-design.js';
import { nearest } from './frame-cross.js';

const NEAR = 1000;       // mm: the free end of a column is told only when a member is this near: a post may end in the air
const kept = new WeakMap();
export function looseEnds(frame) {
  if (!frame?.loose?.length) return [];
  if (kept.has(frame.loose)) return kept.get(frame.loose);
  const at = new Map(frame.model.nodes.map((n) => [n.id, [n.x, n.y, n.z]])), lines = frame.model.members.map((m) => ({ part: partOf(m), a: at.get(m.i), b: at.get(m.j) }));
  const out = frame.loose.filter((q) => at.has(q.node)).map((q) => {
    const p = at.get(q.node); let near = null, gap = Infinity;
    for (const l of lines) {
      if (l.part === q.part) continue;
      let far = 0; for (let i = 0; i < 3; i++) far = Math.max(far, Math.min(l.a[i], l.b[i]) - p[i], p[i] - Math.max(l.a[i], l.b[i])); if (far >= gap) continue;      // its box is farther already
      const d = nearest(p, p, l.a, l.b).gap; if (d < gap) { gap = d; near = l.part; }
    }
    return { ...q, at: p, near, gap: near ? gap : null };
  }).filter((q) => !q.column || (q.gap !== null && q.gap <= NEAR)).sort((a, b) => (a.gap ?? Infinity) - (b.gap ?? Infinity));
  kept.set(frame.loose, out); return out;
}

export function looseText(list, t, lenText, nameOf = (id) => id) {
  if (!list.length) return '';
  return t('frame.loose.n', { n: list.length }) + (list[0].gap === null ? '' : ' ' + t('frame.loose.near', { member: nameOf(list[0].near), d: lenText(list[0].gap) }));
}
