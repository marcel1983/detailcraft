/* SPDX-License-Identifier: Apache-2.0 */
/**
 * stair-check/family.js — the rows of many alike pieces of a stair as one short list. No DOM.
 *
 *   families(method) → { of(key) → { look(who, fn) , rows() }, all() → [{ key, rows, summary, parts }] }
 *     look: fn gets a rowMaker of aisc/strength.js; each row it makes belongs to the piece `who` ({ what, n, side }). Of the rows of one limit state, on one thing, the family keeps the one
 *     with the greatest ratio (or, of those not checked, one per reason), with `who`, how many pieces were looked at (`count`) and `fix`, the field of the stair that would make it stronger
 */
import { rowMaker, summary } from '../aisc/strength.js';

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
          if (!was || (r.ratio || 0) > (was.ratio || 0)) f.kept.set(k, row); else was.count = row.count;
        }
      },
      get size() { return f.kept.size; },
    };
  };
  return { of, all: () => [...F.values()].filter((f) => f.kept.size).map((f) => { const rows = [...f.kept.values()]; return { key: f.key, rows, summary: summary(rows), parts: f.parts }; }) };
}
