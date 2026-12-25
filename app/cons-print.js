/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — no words here */
/**
 * cons-print.js — what the answer of a constructability check of one joint hangs on, as a text: two joints with the same text have the same answer. No DOM.
 *
 * The text is told from the joint itself (`org`, a point of it), so the same joint in the next bay or on the next floor has the same text. The directions stay the
 * world's: the points a check tries follow the world's axes, and a joint turned round is worked out on its own, so an answer that is used again is never another
 * than the one worked out in place. Of a piece of steel only what can be met is told: a beam that goes on past the reach of the joint "goes on", however long it is.
 *
 *   const P = new Prints()                       kept as long as its answers are: it numbers the shapes it has seen
 *   P.solid(q, org, mid, reach) → text           q: a solid of clash.js; what is asked lies within `reach` of the point `mid` (mm)
 *   rodMeets(q, from, dir, L, r)                 can a round rod of radius r, L long, from `from` along the unit vector `dir`, touch the solid's box?
 */
const c2 = (v) => Math.round(v * 100);   // 0.01 mm: below what a drawing shows
const c6 = (v) => Math.round(v * 1e6);
const bare = (k, v, r) => (k === 'id' || k === 'conn' ? undefined : typeof v === 'number' ? r(v) : v);   // whose a cut is, is no matter
const FREE = 5;   // an end this much past the reach changes nothing (mm)

export function rodMeets(S, from, dir, L, r, m = 2) {
  const { c, ax, h } = S.box, x = from[0] - c[0], y = from[1] - c[1], z = from[2] - c[2];
  for (let i = 0; i < 3; i++) {
    const a = ax[i], s = x * a[0] + y * a[1] + z * a[2], k = dir[0] * a[0] + dir[1] * a[1] + dir[2] * a[2], e = r * Math.sqrt(Math.max(0, 1 - k * k)) + h[i] + m + 0.01, t = s + k * L;
    if (Math.min(s, t) > e || Math.max(s, t) < -e) return false;
  }
  return true;
}
/** The box round that rod's line, for solidIndex's within(). */
export const boxOfRod = (from, dir, L) => { const b = [0, 1, 2].map((i) => from[i] + dir[i] * L); return [[0, 1, 2].map((i) => Math.min(from[i], b[i])), [0, 1, 2].map((i) => Math.max(from[i], b[i]))]; };

export class Prints {
  constructor() { this.byText = new Map(); this.byLoops = new WeakMap(); }
  no(text) { let n = this.byText.get(text); if (n === undefined) this.byText.set(text, n = this.byText.size + 1); return n; }
  /** A section by its number: the same outline has the same one. */
  loops(l) { let n = this.byLoops.get(l); if (n === undefined) this.byLoops.set(l, n = this.no(JSON.stringify(l, (k, v) => (typeof v === 'number' ? c2(v) : v)))); return n; }
  solid(q, org, mid, reach) {
    const f = q.frame, o = f.o, { x, u, v } = f, at = (a, p) => a[0] * p[0] + a[1] * p[1] + a[2] * p[2], d = [o[0] - org[0], o[1] - org[1], o[2] - org[2]];
    const plain = !q.slot && !q.open && !(q.ends && (q.ends.endCuts.start || q.ends.endCuts.end));
    const m = at(x, mid) - at(x, o), near = !plain || m - reach < FREE, far = !plain || m + reach > q.L - FREE;   // does what is asked come to its start, to its end?
    const s = -at(x, d);
    let out = q.kind + ',' + x.map(c6) + ',' + u.map(c6) + ',' + v.map(c6) + ',' + c2(at(u, d)) + ',' + c2(at(v, d) + (q.voff || 0)) + ',' + (near ? c2(s) : 'n') + ',' + (far ? c2(q.L - s) : 'f') + ',' + this.loops(q.loops) + ',' + c2(q.depth) + ',' + q.box.h.slice(1).map(c2);
    const cuts = q.cuts.filter((k) => !plain || (k.end === 'start' ? m - reach < k.length + FREE : m + reach > q.L - k.length - FREE));
    if (cuts.length) out += ',c' + this.no(JSON.stringify(cuts, (k, w) => bare(k, w, c2)));
    if (!plain) out += ',e' + this.no(JSON.stringify([q.slot ? q.slot.cuts : 0, q.open || 0, q.ends || 0, q.box.h], (k, w) => bare(k, w, c6)));
    if (q.box.ax[1] !== u || q.box.ax[2] !== v) out += ',b' + [...q.box.ax.flat().map(c6), ...q.box.c.map((w, i) => c2(w - org[i])), ...q.box.h.map(c2)].join();
    return out;
  }
}
