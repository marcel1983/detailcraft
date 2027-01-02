/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — refusal codes only; the app words them (mas-words.js) */
/**
 * mas/confined-rec.js — what a wall of pieces says of its castillos and dalas (`conf`, with way: 'confined'), read strictly. Pure, no import. Millimetres, MPa. mas-rec.js WAYS calls it.
 *
 *   conf: { class?: 'general' | 'small',
 *     k: { along, across?, bar, n, tie, s?, sEnd?, cover, lap?, lapAt?: 'all' | 'half' }        castillos
 *     d: { h, top?, bar, n, tie, s?, lap? }                                                      dalas; top: height of the one at the top when it is another
 *     at?: [x], off?: [x], levels?: [z], edge?: 'toothed' | 'wire' | 'steel', foot?: { into, hook? }, fc, fy }
 *     class    not there: nobody said, and the limits of the general one are used
 *     across   not there: the thickness of the piece        s, sEnd: spacing of ties, and that in the zones at the ends; not there: worked out (confined.js)
 *     cover    to the outside of the tie; the dalas have the same        lapAt: not there, the bars of a castillo are in one piece        lap: not there, the proposal of codes/ntcm-2023.js
 *     at, off  centres of castillos put in and taken out by hand, from a        levels: undersides of more dalas, over z0        foot: how far its bars go down, and 90 or 180 when they have a hook there
 *     fy       of the long bars and of ties that are not of 1/4 in.; those are plain, PLAIN_FY
 *   What is not said and has a first value (FIRST) is written down, so that another first value one day moves no wall that is there. What is not known is left out.
 *
 *   checkConfined(x) → { ok, more: { conf } } | { why: 'way' | 'conf', vars: { field } }        x: the whole record of the wall        field: 'k.along', 'at' …
 *   usesConfined(s) → must the file say that it needs a build that knows them (model.js): a confined wall, a masonry code of the project, or a list of bars sent to the shop with ties of 1/4 in.
 */
export const usesConfined = (s) => !!(s?.codes || s?.masonry?.some((w) => w.way === 'confined') || s?.barLists?.some((l) => l.rows?.some((r) => r.b === '1/4')));
export const FIRST = Object.freeze({ k: Object.freeze({ along: 150, bar: '#3', n: 4, tie: '1/4', cover: 15 }), d: Object.freeze({ h: 150, bar: '#3', n: 4, tie: '1/4' }), fc: 20, fy: 420 });
export const PLAIN_FY = 210;   // plain wire of 1/4 in.: 210 at least by 2.7.7 of the norm of 2023, and INIFED 1.4
export const LONG_BARS = Object.freeze(['#3', '#4', '#5', '#6', '#7', '#8', 'H10', 'H12', 'H16', 'H20', 'H25']), TIE_BARS = Object.freeze(['1/4', '#3', '#4', 'H8', 'H10', 'H12']);
export const RANGE = Object.freeze({ side: [100, 600], across: [50, 600], s: [30, 600], cover: [10, 75], lap: [100, 3000], into: [0, 3000], fc: [15, 60], fy: [200, 600], places: 200, levels: 20 });

const r3 = (v) => Math.round(v * 1000) / 1000 + 0, given = (v) => v !== undefined && v !== null, isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function checkConfined(x) {
  if (given(x.cells)) return { why: 'way', vars: {} };
  let bad = null; const fail = (f) => { bad ||= f; }, box = (v, f) => { if (!given(v)) return {}; if (typeof v !== 'object' || Array.isArray(v)) { fail(f); return {}; } return v; };
  const c = box(x.conf, 'conf'), k = box(c.k, 'k'), d = box(c.d, 'd'), foot = box(c.foot, 'foot');
  const num = (v, f, [lo, hi], first) => { if (!given(v)) return first; if (!isNum(v) || v < lo - 1e-9 || v > hi + 1e-9) { fail(f); return undefined; } return r3(v); };
  const one = (v, f, of, first) => { if (!given(v)) return first; if (!of.includes(v)) { fail(f); return undefined; } return v; };
  const list = (v, f, most, ok) => { if (!given(v)) return undefined; if (!Array.isArray(v) || v.length > most || !v.every((q) => isNum(q) && ok(q))) { fail(f); return undefined; } const l = v.map(r3).sort((p, q) => p - q).filter((q, i, a) => !i || q - a[i - 1] > 1); return l.length ? l : undefined; };
  const said = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)), R = RANGE, F = FIRST;
  const conf = said({
    class: one(c.class, 'class', ['general', 'small']),
    k: said({ along: num(k.along, 'k.along', R.side, F.k.along), across: num(k.across, 'k.across', R.across), bar: one(k.bar, 'k.bar', LONG_BARS, F.k.bar), n: one(k.n, 'k.n', [4, 6, 8], F.k.n), tie: one(k.tie, 'k.tie', TIE_BARS, F.k.tie), s: num(k.s, 'k.s', R.s), sEnd: num(k.sEnd, 'k.sEnd', R.s), cover: num(k.cover, 'k.cover', R.cover, F.k.cover), lap: num(k.lap, 'k.lap', R.lap), lapAt: one(k.lapAt, 'k.lapAt', ['all', 'half']) }),
    d: said({ h: num(d.h, 'd.h', R.side, F.d.h), top: num(d.top, 'd.top', R.side), bar: one(d.bar, 'd.bar', LONG_BARS, F.d.bar), n: one(d.n, 'd.n', [4, 6, 8], F.d.n), tie: one(d.tie, 'd.tie', TIE_BARS, F.d.tie), s: num(d.s, 'd.s', R.s), lap: num(d.lap, 'd.lap', R.lap) }),
    at: list(c.at, 'at', R.places, (q) => Math.abs(q) <= 1e5), off: list(c.off, 'off', R.places, (q) => Math.abs(q) <= 1e5), levels: list(c.levels, 'levels', R.levels, (q) => q > 0 && q <= 1e5),
    edge: one(c.edge, 'edge', ['toothed', 'wire', 'steel']),
    foot: given(c.foot) ? said({ into: given(foot.into) ? num(foot.into, 'foot.into', R.into) : (fail('foot.into'), undefined), hook: one(foot.hook, 'foot.hook', [90, 180]) }) : undefined,
    fc: num(c.fc, 'fc', R.fc, F.fc), fy: num(c.fy, 'fy', R.fy, F.fy),
  });
  return bad ? { why: 'conf', vars: { field: bad } } : { ok: true, more: { conf } };
}
