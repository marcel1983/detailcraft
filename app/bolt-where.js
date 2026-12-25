/* SPDX-License-Identifier: Apache-2.0 */
/**
 * bolt-where.js — where on a piece its shop bolts go, for the list on its sheet, when they are not all of one kind: two pieces can differ only in which end has which bolt (bolt-alike.js),
 * and the count alone says the same for both. No DOM.
 *
 *   whereOf(X, first, view) → { spots(id), same(a, b), lines(bolts, list) }
 *       X { built, marks }; first: the main part the sheet is drawn from; view() → { face, x0 }: does the front view look at its face, and where along it the sheet measures from;
 *       null: the sheet has no such view (a rail, a rolled or shaped piece), and the pieces each bolt goes through are named instead
 *     spots(id)   → [Map(bolt → [x, u, v])] the shop bolts of an equal piece as the sheet draws them, one for each way it can lie on the first
 *     same(a, b)  → have they the same bolts at the same places? a, b: as spots gives them, one way
 *     lines(bolts, at) → [{ bolts, text }] the bolts with where they go. As little as tells the kinds apart: how far along, then how high, then how deep
 *   mixed(bolts) → has the piece shop bolts of more than one kind
 */
import { t } from './i18n.js';
import { toLocal } from './geom.js';
import { arcBetween } from './curve.js';
import { boltedHoles } from './bolt-limits.js';
import { boltSpec } from './bolt-alike.js';
import { waysOnto, turned } from './turned-over.js';
import { lenText } from './dim-style.js';

const NEAR = 12, SAID = 6, THRU = new WeakMap();   // NEAR: as bolt-alike.js
export const mixed = (bolts) => new Set(bolts.filter((b) => b.shop).map(boltSpec)).size > 1;

/** Shop bolt → { parts it goes through, the middle of its holes }. */
function through(built) {
  let had = THRU.get(built); if (had) return had;
  had = new Map(); for (const { part, bolt, at } of boltedHoles(built, (b) => !!b.shop)) { const q = had.get(bolt); if (q) { q.parts.push(part); q.at.push(at); } else had.set(bolt, { parts: [part], at: [at] }); }
  THRU.set(built, had); return had;
}
const groups = (list, by) => { const out = []; for (const q of [...list].sort((a, b) => by(a) - by(b))) { const l = out.at(-1); if (l && by(q) - by(l.at(-1)) < 1) l.push(q); else out.push([q]); } return out; };
const signed = (v) => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '') + lenText(Math.abs(Math.round(v)));
const some = (list) => (list.length <= SAID ? list.join(', ') : list[0] + ' … ' + list.at(-1) + ' (' + list.length + ')');

export function whereOf(X, first, view) {
  const thru = through(X.built), one = X.built.byId.get(first), plain = one && !one.shell && !one.bends && !one.curve?.kind;
  const spots = (id) => {
    const p = X.built.byId.get(id), own = [...thru].filter(([, q]) => q.parts.every((r) => (X.marks.asmOf.get(r.id) || r.id) === id));
    const l = own.map(([b, q]) => { const c = toLocal(p.frame, [0, 1, 2].map((i) => q.at.reduce((s, a) => s + a[i], 0) / q.at.length), p.voff || 0); return [b, c.x, c.u, c.v]; });
    return (id === first ? ['id'] : waysOnto(X, id, first)).map((way) => new Map(l.map(([b, ...c]) => [b, turned(c, way, p.length)])));
  };
  const same = (a, b) => { const left = [...b]; return a.size === b.size && [...a].every(([p, at]) => { const i = left.findIndex(([q, to]) => boltSpec(p) === boltSpec(q) && Math.hypot(...at.map((v, k) => v - to[k])) < NEAR); if (i < 0) return false; left.splice(i, 1); return true; }); };
  function lines(bolts, at) {
    const V = plain && view?.(), marksOf = (b) => [...new Set((thru.get(b)?.parts || []).map((p) => X.marks.partMark.get(p.id)).filter(Boolean))].sort().join(', ');
    if (!V || bolts.some((b) => !at.has(b))) { const by = new Map(); for (const b of bolts) { const k = boltSpec(b) + '|' + marksOf(b); (by.get(k) || by.set(k, []).get(k)).push(b); } return [...by.values()].map((l) => ({ bolts: l, text: t('sheet.loose.through', { marks: marksOf(l[0]) }) })); }
    const c = one.curve, along = (x) => (c ? (x <= 0 ? x : x >= one.length ? x - one.length + c.dev : arcBetween(c, 0, x)) : x), pos = new Map(bolts.map((b) => { const [x, u, v] = at.get(b); return [b, V.face ? [along(x) - V.x0, u, -v] : [along(x) - V.x0, v, u]]; }));   // along the front view, up it, and away from who looks
    const meet = (n) => bolts.some((a) => bolts.some((b) => boltSpec(a) !== boltSpec(b) && pos.get(a).every((v, i) => i >= n || Math.abs(v - pos.get(b)[i]) < NEAR)));
    const deep = !meet(1) ? 1 : !meet(2) ? 2 : 3, by = new Map(); for (const b of bolts) { const k = boltSpec(b); (by.get(k) || by.set(k, []).get(k)).push(b); }
    const xs = (l) => groups(l, (b) => pos.get(b)[0]).map((g) => lenText(Math.round(pos.get(g[0])[0]))), vs = (l) => groups(l, (b) => pos.get(b)[1]).map((g) => signed(pos.get(g[0])[1]));
    return [...by.values()].flatMap((l) => (deep < 2 ? [{ bolts: l, text: t('sheet.loose.along', { x: some(xs(l)) }) }]
      : groups(l, (b) => pos.get(b)[0]).flatMap((g) => (deep < 3 ? [g] : groups(g, (b) => pos.get(b)[2])).map((q) => ({ bolts: q, text: t('sheet.loose.along', { x: xs(q)[0] }) + ', ' + t('sheet.loose.up', { v: some(vs(q)) }) + (deep < 3 ? '' : ', ' + t('sheet.loose.deep', { u: signed(pos.get(q[0])[2]) })) })))));
  }
  return { spots, same, lines };
}
