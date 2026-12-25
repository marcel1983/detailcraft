/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/ring13.js — the annular plates under the shell by API 650, 13th edition (March 2020, Errata 1), 5.5. No DOM.
 *
 * Three things are other than in the 10th edition (base.js ringOf):
 *   - plates cut to a ring where the standard asks for none are bottom plates (5.5.1): they need the thickness of the bottom and its 50 mm outside the shell, and their width inside is told but not judged: `own`;
 *   - the thickness is read twice in table 5.1, with the corroded first course and the stress of the liquid (plus the allowance), and with the course as bought and the stress of the water test: the greater one (5.5.3).
 *     Note b of that table speaks of one stress, the greater; the clause is followed, and the note `ring-read` says so. The table holds to H x G of 23 m (75 ft);
 *   - the width inside comes from the yield strength of their own steel (5.5.2).
 *
 *   ringNow(v, S, D) → a piece as those of base.js, with own?, reads [{ id 'liquid' | 'test', t (mm, the course), S (stress, in the unit of the system), v (mm, by the table) | null }]
 */
import { IN, REF, RING_T, RING_W, RING_FREE, LEAST_BOTTOM, yieldOf, findSteel, gradeOf } from './values.js';
import { stressStep, ringWidthStep } from './formulas.js';
import { EPS } from './shell.js';
import { of, thick, under, allowance, beyond, LAPS } from './base.js';

/** The table: first course `t` in mm, stress in the unit of the system; mm, or null outside it. */
export function ringTable(v, t, S) {
  const us = v.units === 'us', T = RING_T[v.code][v.units], x = us ? t / IN : t, row = T.rows.find((r) => x <= r[0] + (us ? 2e-4 : EPS)), col = T.cols.findIndex((c) => S <= c + 1e-6);
  return row && col >= 0 ? row[1 + col] * (us ? IN : 1) : null;
}

export function ringNow(v, S, D) {
  const sys = v.units, ref = REF[v.code], notes = [], c = S.courses[0], R = v.ring, B = v.bottom, W = RING_W[v.code], t1 = c.typed ?? c.plate, say = (code, vars, r, hard = false) => notes.push({ code, vars, ref: r, ...(hard ? { hard } : {}) });
  const P = { id: 'ring', asked: !!R, steps: [], rows: [], notes, status: 'none', need: null, typed: R?.t ?? null, plate: null, ref: ref.ringT, refCA: ref.ringT }, known = t1 !== null && c.need !== null, basic = v.method === 'basic';
  const sd = known ? stressStep('sd', { sys, D, H: c.H, G: S.G, t: t1, CA: c.CA, ref: ref.ringT }) : null, st = known ? stressStep('st', { sys, D, H: c.H, G: 1, t: t1, ref: ref.ringT }) : null;
  // does the standard ask for them? Only a first course that uses the stresses of groups IV to VI: with the one stress of Annex A none does
  let asked = false, whole = false; if (basic && c.high === null) { say('ring-group', {}, ref.ringNeed); asked = null; }
  else if (basic && c.high) {
    const low = known ? [sd, st].filter((s, k) => s.res[1] <= RING_FREE[v.code][sys][k]).length : 0; asked = !low;
    if (low) say(low === 2 ? 'ring-free' : 'ring-free-one', { mat: c.mat }, ref.ringNeed);
    else if (!R && (B.kind === 'butt' || B.kind === 'disc')) { whole = true; P.id = 'zone'; P.typed = B.t; say('ring-whole', { mat: c.mat }, ref.ringWhole); }
    else if (!R) { say('ring-must', { mat: c.mat }, ref.ringNeed, true); P.must = true; }
  }
  if (known && (c.high || R)) P.steps.push(sd, st);
  if (!R && !P.must && !whole) return P;
  P.own = asked === false; if (P.own) { say('ring-own', {}, ref.ringNeed); P.ref = P.refCA = ref.bottom; }
  const CA = allowance(v, R?.ca ?? B.ca, notes), least = of(LEAST_BOTTOM[v.code], sys), HG = c.H / (sys === 'us' ? 304.8 : 1000) * v.liquid.G, most = W.HG[sys === 'us' ? 1 : 0]; P.CA = CA;
  if (P.own) Object.assign(P, thick(v, P.typed, least, CA));
  else if (!known) { P.status = 'unsaid'; say('ring-first', {}, ref.ringT); }
  else {
    P.reads = [{ id: 'liquid', t: t1 - c.CA, S: sd.res[1] }, { id: 'test', t: t1, S: st.res[1] }].map((q) => ({ ...q, v: q.t > 0 ? ringTable(v, q.t, q.S) : null }));
    if (HG > most + 1e-6) { P.status = 'unsaid'; say('ring-high', { H: c.H * v.liquid.G, most: most * (sys === 'us' ? 304.8 : 1000) }, ref.ringT); }
    else if (P.reads.some((q) => q.v === null)) { P.status = 'unsaid'; say('ring-table', {}, ref.ringT); }
    else { const [a, b] = P.reads.map((q) => q.v), byTest = b > a + CA + EPS; Object.assign(P, thick(v, P.typed, byTest ? b : a, byTest ? 0 : CA)); if (byTest && CA > 0) say('ring-by-test', {}, ref.ringT); }
    say('ring-read', {}, ref.ringT); say('ring-soil', {}, ref.ringT);
  }
  under(v, P.typed ?? P.plate, notes);
  // how wide: inside from the shell to the lapped joint of the bottom, or to their own edge
  const tb = P.typed ?? P.plate, mat = (whole ? B.mat : R?.mat) || '', Fy = !P.own && mat && tb ? yieldOf(mat, tb, v) : null, by = Fy ? ringWidthStep({ sys, tb, H: S.level.H0, G: v.liquid.G, Fy, Y: W.Y[sys], ref: ref.ringWide }) : null; if (by) P.steps.push(by);
  if (R && mat && !findSteel(mat, v.code) && !gradeOf(mat, v.code)) say('steel-unlisted', { name: mat }, ref.steel);
  const need = Math.max(of(W.inside, sys), by?.mm || 0), off = (r) => (r === null || t1 === null ? null : D / 2 - t1 / 2 - r), row = (id, n, has, r) => ({ id, need: n, has, ok: has === null ? null : has + 0.05 >= n, ref: r }), blind = !P.own && !by;
  if (blind && tb && (R || whole)) say('ring-steel', { name: mat }, ref.ringWide);
  if (whole) P.rows.push(row('zone', need, null, ref.ringWhole));
  else {
    let has = R && B.kind ? off(LAPS.includes(B.kind) ? B.out : R.in) : null; const wide = R ? off(R.in) : null;
    if (R && LAPS.includes(B.kind) && B.out !== null && R.in !== null && B.out <= R.in) say('ring-gap', {}, ref.ringWide, true);
    if (has === null && wide !== null && wide + 0.05 < need) has = wide;
    if (R && has === null && B.kind !== 'butt' && B.kind !== 'disc') say('ring-edge', {}, ref.ringWide);
    const q = row('inside', need, has, ref.ringWide); if (P.own) Object.assign(q, { ok: null, free: true }); else if (blind && q.ok) q.ok = null;   // without the yield strength only 'too narrow' can be said
    P.rows.push(q);
  }
  P.rows.push(beyond(v, S, D, whole ? B.out : R?.out ?? null, 0, ref.beyond));
  P.whole = whole; P.open = P.rows.some((r) => !r.free && r.ok === null && r.id !== 'zone');
  return P;
}
