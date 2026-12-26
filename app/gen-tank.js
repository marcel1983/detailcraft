/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank.js — the steel of a welded tank with its axis upright, from its record (tank-rec.js). No DOM. It settles the thickness of every course and calls the builder of each part; the shell (gen-tank-shell.js),
 * the bottom with its annular plates (gen-tank-bottom.js), the top angle and the stiffening rings (gen-tank-top.js); what the record leaves open of those is settled in tank-settle.js. The thicknesses are calculated in tank/calc.js and nowhere else: a course left empty takes the plate proposed there, and that is said.
 *
 *   buildTank(rec, { profileOf }) → gen-kit.js done()
 *     stats: { D, high, n (plates round a course), pitch, stag (how far apart the seams of two courses are, along the shell), courses [{ t, by 'typed' | 'calc', kg, L, w }], plates, cap { top, level } in m³,
 *              level (mm, null: not given), calc (the answer of calcTank for the thicknesses made, or null), why [text] (why nothing was calculated) }
 *     and of the parts beside the shell, when there are: ring { n, kg, l, w, joint }, bottom { n, rows, kg, l, w, apart }, top and rings { n, kg, l, joint }, chairs (gen-tank-anchor.js), open (gen-tank-open.js), roof (gen-tank-roof.js)
 *   PARTS: the parts and who builds them; those that are not built yet stop the form when a record asks for them
 */
import { Kit, mm } from './gen-kit.js';
import { t as tr } from './i18n.js';
import { LATER } from './tank-rec.js';
import { calcTank } from './tank/calc.js';
import { midDia, levelOf, volumeTo } from './tank/shell.js';
import { problemText, buyText, plateName, stdName } from './tank/words.js';
import { findSteel, gradeOf, steelId } from './tank/values.js';
import { MATERIALS } from './materials.js';
import { buildTankShell } from './gen-tank-shell.js';
import { buildTankBottom } from './gen-tank-bottom.js';
import { buildTankTop, buildTankRings } from './gen-tank-top.js';
import { asCalc, nearLegs, settle } from './tank-settle.js';
import { windFor } from './tank-wind.js';
import { quakeFor } from './tank-quake.js';
import { chairsFor, loadsWith } from './tank-anchor.js';
import { withChairs } from './tank/anchor-words.js';
import { force } from './tank/wind-words.js';
import { buildTankChairs } from './gen-tank-anchor.js';
import { buildTankOpen } from './gen-tank-open.js';
import { buildTankRoof } from './gen-tank-roof.js';
import { whyText } from './tank/wind-words.js';
import { quakeWhyText } from './tank/quake-words.js';

export const DIA_MOST = 30000;
const later = (K, rec, S, part) => { if (rec[part]) K.say('tank-later', { part }, true); };
export const PARTS = Object.freeze([['shell', buildTankShell], ['bottom', buildTankBottom], ['top', buildTankTop], ['rings', buildTankRings], ['chairs', buildTankChairs], ['open', buildTankOpen], ['roof', buildTankRoof], ...LATER.map((k) => [k, later])]);

/** What ends in 'in.' or 'Gr.' stands before a full stop of its own. */
const unstop = (s) => s.replace(/\.$/, '');
/** The thickness of every course: { ts [mm], by, calc, why }; what cannot be settled stops the form. */
function thicknesses(K, rec, legs, wind, quake) {
  const typed = rec.courses.map((c) => c.t), empty = typed.flatMap((t, i) => (t === null ? [i + 1] : [])), by = typed.map((t) => (t === null ? 'calc' : 'typed')), sys = rec.units;
  if (rec.code === 'none') { if (empty.length) K.say('tank-thick', { list: empty.join(', ') }, true); else K.say('tank-uncalc'); return { ts: typed, by, calc: null, why: [] }; }
  const first = calcTank(asCalc(rec, { legs, wind, quake })); if (!first.ok) { const why = first.problems.map((p) => problemText(p, tr, sys)); for (const w of why) K.say(empty.length ? 'tank-need' : 'tank-no-calc', { why: w }, empty.length > 0); return { ts: typed, by, calc: null, why }; }
  if (!empty.length) { told(K, first); return { ts: typed, by, calc: first, why: [] }; }
  const ts = typed.map((t, i) => t ?? first.courses[i].plate), lacks = first.courses.filter((c, i) => ts[i] === null);
  for (const c of lacks) K.say('tank-no-plate', { n: c.n, why: unstop(c.status === 'unsaid' ? tr('gen.tank.calc.st.unsaid') : buyText(c, first, tr)) }, true);
  if (lacks.length) return { ts, by, calc: first, why: [] };
  K.say('tank-taken', { list: unstop(empty.map((n) => `${n}: ${plateName(ts[n - 1], sys)}`).join('; ')) });
  const calc = calcTank(asCalc(rec, { ts, legs, wind, quake })); told(K, calc); return { ts, by, calc: calc.ok ? calc : null, why: [] };   // the answer for the plates that are made
}
/** What the calculation says against the plates that are made. */
const told = (K, r) => {
  const why = (k) => tr('gen.tank.calc.sum.' + k, { n: r.summary[k].length, list: r.summary[k].join(', ') }); if (!r.ok) return;
  if (r.summary.short.length) K.say('tank-short', { why: why('short') }); if (r.summary.unsaid.length) K.say('tank-unsaid', { why: why('unsaid') });
  const w = r.wind; if (w?.why.length) K.say('tank-wind-lack', { why: w.why.map((q) => whyText(q, tr)).join(' ') });
  const e = r.quake; if (e?.why.length) K.say('tank-quake-lack', { why: e.why.map((q) => quakeWhyText(q, tr)).join(' ') });
  K.say('tank-open' + (w && !w.why.length ? '-wind' : '') + (e && !e.why.length ? '-quake' : ''), { std: stdName(r.v.code, tr) });   // never 'nothing to say' of a tank whose wind and earthquake nobody looked at
};

/** A steel the program has nowhere, neither in its list of materials nor in the calculation's, nor among those typed with their strength: any name is taken, and it is said. */
function strangers(K, rec) {
  const own = new Set(rec.steels.map((s) => steelId(s.name))), by = new Map(); rec.courses.forEach((c, i) => { if (!MATERIALS.includes(c.mat) && !findSteel(c.mat, rec.code) && !gradeOf(c.mat) && !own.has(steelId(c.mat))) by.set(c.mat, [...(by.get(c.mat) || []), i + 1]); });
  if (by.size) K.say('tank-steel', { list: unstop([...by].map(([name, at]) => `${name} (${at.join(', ')})`).join('; ')) });
}

export function buildTank(rec, { profileOf }) {
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), stop = () => K.problems.some((p) => p.hard), high = rec.courses.reduce((a, c) => a + c.h, 0), level = levelOf({ liquid: rec.liquid }, high), wind = loadsWith(rec, windFor(rec, profileOf)), quake = loadsWith(rec, quakeFor(rec, profileOf)), T = thicknesses(K, rec, nearLegs(rec, profileOf), wind, quake), stats = { high, courses: [], plates: 0, calc: T.calc, why: T.why };
  // a level over the shell is refused with a standard and without one: nothing was calculated of it, and what is free above it would be less than nothing
  if (level.over) { const why = problemText({ code: 'level-over', vars: { H: level.H0, most: level.top } }, tr, rec.units); K.problems = K.problems.filter((p) => p.fills.why !== why); K.say('tank-no-calc', { why }, true); }
  strangers(K, rec); if (stop()) return K.done(stats);
  const D = T.calc ? T.calc.D : midDia(rec, T.ts[0]); stats.D = D;
  if (D > DIA_MOST) K.say('tank-dia', { d: mm(D), most: DIA_MOST }, true);
  if (stop()) return K.done(stats);
  const list = rec.courses.map((c, i) => ({ h: c.h, t: T.ts[i] }));
  stats.level = level.from === 'top' ? null : level.H0; stats.cap = { top: volumeTo(D, list), level: stats.level === null ? null : volumeTo(D, list, stats.level) };
  let set = null; if (rec.bottom || rec.ring || rec.foot || rec.top || rec.rings || rec.cover) { set = settle(K, rec, { D, ts: T.ts, profileOf, wind, quake }); if (stop()) return K.done(stats); if (set.calc) stats.calc = set.calc; }
  // the anchors: how many there are is known only when the pull is, and then the wind and the earthquake are told of them
  let chairs = null; if (rec.chairs) {
    if (!set?.bottom) { K.say('tank-chair-bottom', {}, true); return K.done(stats); } chairs = chairsFor(rec, { D, ts: T.ts, set, calc: stats.calc, profileOf });
    if (stats.calc && rec.chairs.n === null) stats.calc = set.again(loadsWith(rec, wind, chairs.n), loadsWith(rec, quake, chairs.n)) || stats.calc; if (stats.calc) stats.calc = withChairs(stats.calc, chairs);
    if (chairs.why.length) K.say(`tank-chair-${chairs.why[0]}`); else { if (chairs.fails.length) K.say('tank-chair-bad', { n: chairs.fails.length }); const less = chairs.rows.find((q) => q.id.startsWith('less-')); if (less) K.say('tank-chair-less', { v: force(less.v, rec.units), calc: force(less.least, rec.units) }); if (!chairs.strong) K.say('tank-chair-steel', { mat: rec.chairs.mat }); }
  }
  const blows = stats.calc?.wind?.fails?.length; if (blows) K.say('tank-wind-bad', { n: blows }); const shakes = stats.calc?.quake?.fails?.length; if (shakes) K.say('tank-quake-bad', { n: shakes });
  for (const [part, build] of PARTS) { build(K, rec, { D, ts: T.ts, by: T.by, stats, set, chairs }, part); if (stop()) break; }
  return K.done(stats);
}
