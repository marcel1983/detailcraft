/* SPDX-License-Identifier: Apache-2.0 */
/**
 * gen-tank.js — the steel of a welded tank with its axis upright, from its record (tank-rec.js). No DOM. It settles the thickness of every course and calls the builder of each part; today there is one part,
 * the shell (gen-tank-shell.js). The thicknesses are calculated in tank/calc.js and nowhere else: a course left empty takes the plate proposed there, and that is said.
 *
 *   buildTank(rec, { profileOf }) → gen-kit.js done()
 *     stats: { D, high, n (plates round a course), pitch, stag (how far apart the seams of two courses are, along the shell), courses [{ t, by 'typed' | 'calc', kg, L, w }], plates, cap { top, level } in m³,
 *              level (mm, null: not given), calc (the answer of calcTank for the thicknesses made, or null), why [text] (why nothing was calculated) }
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

export const DIA_MOST = 30000;
const later = (K, rec, S, part) => { if (rec[part]) K.say('tank-later', { part }, true); };
export const PARTS = Object.freeze([['shell', buildTankShell], ...LATER.map((k) => [k, later])]);

/** What ends in 'in.' or 'Gr.' stands before a full stop of its own. */
const unstop = (s) => s.replace(/\.$/, '');
/** The thickness of every course: { ts [mm], by, calc, why }; what cannot be settled stops the form. */
function thicknesses(K, rec) {
  const typed = rec.courses.map((c) => c.t), empty = typed.flatMap((t, i) => (t === null ? [i + 1] : [])), by = typed.map((t) => (t === null ? 'calc' : 'typed')), sys = rec.units;
  if (rec.code === 'none') { if (empty.length) K.say('tank-thick', { list: empty.join(', ') }, true); else K.say('tank-uncalc'); return { ts: typed, by, calc: null, why: [] }; }
  const first = calcTank(rec); if (!first.ok) { const why = first.problems.map((p) => problemText(p, tr, sys)); for (const w of why) K.say(empty.length ? 'tank-need' : 'tank-no-calc', { why: w }, empty.length > 0); return { ts: typed, by, calc: null, why }; }
  if (!empty.length) { told(K, first); return { ts: typed, by, calc: first, why: [] }; }
  const ts = typed.map((t, i) => t ?? first.courses[i].plate), lacks = first.courses.filter((c, i) => ts[i] === null);
  for (const c of lacks) K.say('tank-no-plate', { n: c.n, why: unstop(c.status === 'unsaid' ? tr('gen.tank.calc.st.unsaid') : buyText(c, first, tr)) }, true);
  if (lacks.length) return { ts, by, calc: first, why: [] };
  K.say('tank-taken', { list: unstop(empty.map((n) => `${n}: ${plateName(ts[n - 1], sys)}`).join('; ')) });
  const calc = calcTank({ ...rec, courses: rec.courses.map((c, i) => ({ ...c, t: ts[i] })) }); told(K, calc); return { ts, by, calc: calc.ok ? calc : null, why: [] };   // the answer for the plates that are made
}
/** What the calculation says against the plates that are made. */
const told = (K, r) => {
  const why = (k) => tr('gen.tank.calc.sum.' + k, { n: r.summary[k].length, list: r.summary[k].join(', ') }); if (!r.ok) return;
  if (r.summary.short.length) K.say('tank-short', { why: why('short') }); if (r.summary.unsaid.length) K.say('tank-unsaid', { why: why('unsaid') });
  K.say('tank-open', { std: stdName(r.v.code, tr) });   // never 'nothing to say' of a tank whose wind and earthquake nobody looked at
};

/** A steel the program has nowhere, neither in its list of materials nor in the calculation's, nor among those typed with their strength: any name is taken, and it is said. */
function strangers(K, rec) {
  const own = new Set(rec.steels.map((s) => steelId(s.name))), by = new Map(); rec.courses.forEach((c, i) => { if (!MATERIALS.includes(c.mat) && !findSteel(c.mat) && !gradeOf(c.mat) && !own.has(steelId(c.mat))) by.set(c.mat, [...(by.get(c.mat) || []), i + 1]); });
  if (by.size) K.say('tank-steel', { list: unstop([...by].map(([name, at]) => `${name} (${at.join(', ')})`).join('; ')) });
}

export function buildTank(rec, { profileOf }) {
  const K = new Kit({ origin: rec.origin, angle: rec.angle, profileOf }), stop = () => K.problems.some((p) => p.hard), high = rec.courses.reduce((a, c) => a + c.h, 0), level = levelOf({ liquid: rec.liquid }, high), T = thicknesses(K, rec), stats = { high, courses: [], plates: 0, calc: T.calc, why: T.why };
  // a level over the shell is refused with a standard and without one: nothing was calculated of it, and what is free above it would be less than nothing
  if (level.over) { const why = problemText({ code: 'level-over', vars: { H: level.H0, most: level.top } }, tr, rec.units); K.problems = K.problems.filter((p) => p.fills.why !== why); K.say('tank-no-calc', { why }, true); }
  strangers(K, rec); if (stop()) return K.done(stats);
  const D = T.calc ? T.calc.D : midDia(rec, T.ts[0]); stats.D = D;
  if (D > DIA_MOST) K.say('tank-dia', { d: mm(D), most: DIA_MOST }, true);
  if (stop()) return K.done(stats);
  const list = rec.courses.map((c, i) => ({ h: c.h, t: T.ts[i] }));
  stats.level = level.from === 'top' ? null : level.H0; stats.cap = { top: volumeTo(D, list), level: stats.level === null ? null : volumeTo(D, list, stats.level) };
  for (const [part, build] of PARTS) { build(K, rec, { D, ts: T.ts, by: T.by, stats }, part); if (stop()) break; }
  return K.done(stats);
}
