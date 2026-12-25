/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — symbols and term ids; the words are the app's (rc-hooks.js) */
/**
 * hook-factors.js — the factors ψr and ψo of a standard hook in tension at the end of a beam's bars, by ACI 318-19 Table 25.4.3.2, from what the drawing has. No DOM, no words.
 *
 *   hookFactors(S, q) → null (the project does not use them, or not ACI: the larger values, as always) | { confinedHook, inCore, table: true, why }
 *     S the settings (hookR, hookO: 'auto' | 'one', bar-settings.js); q = { db, n, spacing (centers, mm), core (coreAt) }
 *     why = { r, rs, r6, o, os, o6, of, ot }: r and o say what decided (below), rs the spacing found, r6 and o6 6 db, os the side cover found, of the hook's distance from the column's face along the beam, ot where the ties end; numbers only where there are any
 *       r: 'one' set by the project | 'big' larger than No. 36 | 'single' one bar | 'apart' 6 db or more | 'close' less | 'old' not asked for
 *       o: 'one' | 'big' | 'none' no column of the model there | 'turned' the column is not square to the beam | 'core' inside its ties and 60 mm or more | 'six' 6 db or more | 'near' less than both
 *          | 'out' cover enough at the side, but the hook stands outside the ties toward the far (or the near) face | 'file' the column's bars were read from a file: where its ties are is not known | 'old'
 *   coreAt(columns, q)   → null | { side, far, tied, turned }       the column in which the bars end: q = { ends: [point of each bar's end, on the outside of its hook], z: [low, high] of the hook, ey: the beam's sideways direction,
 *                          into: from the hook into the beam, db, tie: (name) → the diameter of a tie }; side, far: from the hook to the column's faces, across the beam and along it. Of several columns there, the one that says least
 * Not counted, and said so: the area of the ties round the hooks (Ath, the other way to ψr 1.0), because the ties inside a joint are not drawn. A bar larger than No. 36 never gets 1.0.
 */

export const LARGEST = 36, SIDE = 60, TIMES = 6;
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const E = 1e-6, r1 = (v) => Math.round(v * 10) / 10;

const inside = (c) => c.tied !== null && c.side >= Math.max(SIDE, c.tied) - E && c.far >= c.tied - E;   // within the ties on every side, as they are drawn

export function coreAt(columns, q) {
  let best = null; const rank = (c) => (c.turned ? 0 : inside(c) ? 2 : 1);
  for (const c of columns) {
    if (c.kind !== 'column' || q.z[0] < c.z0 - 1 || q.z[1] > c.z1 + 1) continue;
    const a = c.rot * Math.PI / 180, ex = [Math.cos(a), Math.sin(a), 0], ey = [-Math.sin(a), Math.cos(a), 0], on = (p) => { const d = sub(p, [c.x, c.y, 0]); return [dot(d, ex), dot(d, ey)]; }, at = q.ends.map(on), back = q.ends.map((p) => on(p.map((v, i) => v + q.into[i] * q.db)));   // the two sides of the leg
    if (at.some(([x, y]) => Math.abs(x) > c.w / 2 + 1 || Math.abs(y) > c.d / 2 + 1)) continue;
    const alongX = Math.abs(dot(q.ey, ex)), alongY = Math.abs(dot(q.ey, ey)), turned = Math.max(alongX, alongY) < Math.cos(0.5 * Math.PI / 180);
    const side = Math.min(...at.map((p) => (alongX > alongY ? c.w / 2 - Math.abs(p[0]) : c.d / 2 - Math.abs(p[1])))) - q.db / 2, tied = c.bars === 'imported' ? null : c.cover + q.tie(c.ties.bar);   // bars read from a file: where its ties are is not known
    const far = Math.min(...[...at, ...back].map((p) => (alongX > alongY ? c.d / 2 - Math.abs(p[1]) : c.w / 2 - Math.abs(p[0])))), one = { side, far, tied, turned };
    if (!best || rank(one) < rank(best) || (rank(one) === rank(best) && side < best.side)) best = one;
  }
  return best;
}

export function hookFactors(S, q) {
  if (S.code === 'ec2' || (!S.hookR && !S.hookO)) return null;
  const big = q.db > LARGEST + E, six = TIMES * q.db, why = { r6: r1(six), o6: r1(six) };
  if (!S.hookR) why.r = 'old'; else if (big) why.r = 'big'; else if (S.hookR === 'one') why.r = 'one'; else if (q.n < 2) why.r = 'single';
  else { why.rs = r1(q.spacing); why.r = q.spacing >= six - E ? 'apart' : 'close'; }
  const c = q.core;
  if (!S.hookO) why.o = 'old'; else if (big) why.o = 'big'; else if (S.hookO === 'one') why.o = 'one'; else if (!c) why.o = 'none'; else if (c.turned) why.o = 'turned';
  else { why.os = r1(c.side); why.o = inside(c) ? 'core' : c.side >= six - E ? 'six' : c.side < SIDE - E ? 'near' : c.tied === null ? 'file' : c.side < c.tied - E ? 'near' : 'out'; if (why.o === 'out') { why.of = r1(c.far); why.ot = r1(c.tied); } }
  return { confinedHook: ['one', 'single', 'apart'].includes(why.r), inCore: ['one', 'core', 'six'].includes(why.o), table: true, why };
}
