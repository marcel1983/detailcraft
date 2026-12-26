/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/family.js — the rows of many alike pieces of a stair as one short list. No DOM.
 *
 *   families(method) → { of(key) → { look(who, fn) , rows() }, all() → [{ key, rows, summary, parts }] }
 *     look: fn gets a rowMaker of aisc/strength.js; each row it makes belongs to the piece `who` ({ what, n, side }). Of the rows of one limit state, on one thing, the family keeps the one
 *     with the greatest ratio (or, of those not checked, one per reason), with `who`, how many pieces were looked at (`count`) and `fix`, the field of the stair that would make it stronger
 *   bare(families) → [key]      the families with a piece that carries and has no check of what it carries: its steel or its section is not known, its bending is not worked out, or a row
 *     says so itself (vars.main: a push or a twist of account). What is beside the point (the fill over a pan, a joint) is no such row
 */
import { rowMaker, summary } from '../aisc/strength.js';

const CARRY = new Set(['stringers', 'treads', 'beams', 'stiffeners', 'decks', 'posts', 'braces', 'hangers', 'brackets', 'guards']), BENT = new Set(['strong', 'tread', 'bearer', 'stub', 'rail', 'post', 'mid']);
const carries = (r) => r.status === 'not-checked' && (!!r.vars?.main || r.id === 'grade' || r.id === 'section' || (['tread', 'deck'].includes(r.id) && r.why !== 'fill') || (r.id === 'bend' && BENT.has(r.place)));
export const bare = (list) => list.filter((f) => CARRY.has(f.key) && f.rows.some(carries)).map((f) => f.key);

export function families(method) {
  const F = new Map();
  const of = (key) => {
    if (!F.has(key)) F.set(key, { key, kept: new Map(), parts: new Map() });
    const f = F.get(key);
    return {
      look(who, fn, { fix = null, part = null } = {}) {
        const R = rowMaker(method); fn(R); if (part) f.parts.set(part, Math.max(f.parts.get(part) || 0, ...R.rows.map((r) => (r.status === 'not-checked' ? 0 : r.ratio))));
        for (const r of R.rows) {
          const k = [r.id, r.place, r.status === 'not-checked' ? r.why : ''].join('|'), was = f.kept.get(k), row = { ...r, who, fix: r.vars?.fix !== undefined ? r.vars.fix || null : fix, count: (was?.count || 0) + 1, family: key };
          if (!was || (r.ratio || 0) > (was.ratio || 0)) f.kept.set(k, row); else { was.count = row.count; if (r.vars?.main) was.vars = { ...was.vars, main: true }; }
        }
      },
      get size() { return f.kept.size; },
    };
  };
  return { of, all: () => [...F.values()].filter((f) => f.kept.size).map((f) => { const rows = [...f.kept.values()]; return { key: f.key, rows, summary: summary(rows), parts: f.parts }; }) };
}
