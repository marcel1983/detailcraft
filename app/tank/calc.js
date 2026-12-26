/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank/calc.js — the calculation of a vertical welded tank, first step: the thickness of each shell course from the liquid, the water test, corrosion and the least thickness; bottom, annular plates and top
 * angle; two capacities. To API 650, 13th edition (March 2020, Errata 1) with its Annexes A and J, or its 10th edition (1998 with addenda to 2003), or AWWA D100-21: one of them at a time. A calculation aid: nothing here approves a tank. What it does
 * not look at (wind, earthquake, pressure, roof, openings, foundation and more) is listed in `open`, always. No DOM, no language: words in tank/words.js, the report in tank/report.js.
 *
 *   calcTank(raw) → { ok: false, problems }                 raw: tank/input.js
 *                 | { ok: true, v, D, level, least, G, courses, bottom, ring, top, foot (welds.js; only when its welds were given), capacity: { top, level }, summary, notes, open: [{ id, clause, typed }], confirm: [key] }
 *   A course: { n, z, h, H, mat, Sd, St, CA, steps, design, test, least, need, governs 'design' | 'test' | 'least', typed, status 'enough' | 'short' | 'over' | 'empty' | 'unsaid', short, fails: [{ by, short | over, ref }],
 *               plate (the next one that can be bought) | null, plateBy, noPlate 'list' | 'steel-limit' | 'appA-limit', most, stress, notes }
 *   summary: { status 'short' | 'pieces' | 'unsaid' | 'empty' | 'enough', short: [n], unsaid: [n], empty: [n], pieces (bottom, annular plates or top lacks something), baseOpen (bottom or annular plates have no answer yet), governs: { design, test, least } }
 *   wind: only when a wind was given (wind.js); then what it answered leaves `open`, and summary.wind says that something of it does not comply
 *   quake: the same for an earthquake (quake.js), and summary.quake. What stays to be looked at by others is then `quake-rest`
 *   'enough' is about the courses, the liquid and the least thickness, and nothing else.
 */
import { REF, STANDARDS, isApi, D_MOST, steelId } from './values.js';
import { readInput } from './input.js';
import { shellOf, newer, midDia, levelOf, volumeTo } from './shell.js';
import { bottomOf, ringOf, topOf } from './base.js';
import { footOf } from './welds.js';
import { windOf } from './wind.js';
import { WREF } from './wind-values.js';
import { quakeOf } from './quake.js';
import { QREF } from './quake-values.js';

/** What this step of the program does not calculate, by standard, with where the standard treats it (null: not looked for). */
const OPEN = {
  'api650-13': [['wind-shell', '5.6.1.4, 5.9.6'], ['wind-top', '5.9.5'], ['wind-over', '5.11'], ['quake', 'A:E'], ['press', '5.2.1, A:F, A:V'], ['roof', '5.10'], ['open', '5.7'], ['anchor', '5.12'], ['tough', '4.2.10'], ['hot', 'A:M'], ['weld', '5.1.5'], ['wide', '5.4.1, 5.6.1.2'], ['wave', 'E.7.2'], ['found', 'A:B'], ['pipe', 'A:P']],
  'api650-10': [['wind-shell', '3.6.1.6, 3.9.7'], ['wind-top', '3.9.6'], ['wind-over', '3.11'], ['quake', 'A:E'], ['press', '3.2.4, A:F'], ['roof', '3.10'], ['open', '3.7'], ['anchor', '3.12'], ['tough', '2.2.9'], ['hot', 'A:M'], ['weld', '3.1.5'], ['wide', '3.4.1, 3.6.1.2'], ['wave', null], ['found', 'A:B'], ['pipe', 'A:P']],
  'awwa-d100-21': [['wind-shell', '3.5.3'], ['wind-top', '3.5.2'], ['wind-over', '3.8'], ['quake', '13'], ['press', '1.1'], ['roof', '3.6'], ['axial', '3.4.3'], ['open', '3.13'], ['anchor', '3.8'], ['tough', null], ['weld', '8'], ['wide', null], ['wave', '13.6'], ['found', '12'], ['pipe', null]],
};
const WINDS = new Set(['wind-shell', 'wind-top', 'wind-over']);
const TYPED = { 'wind-shell': 'wind', 'wind-top': 'wind', 'wind-over': 'wind', quake: 'quake', wave: 'quake', press: 'press', roof: 'roof' };

/** What is left to look at once an earthquake was worked out: what could not be, and what this program does not do at all. */
const shook = (q, id, clause, code) => (id === 'wave' ? (q.open.includes('wave') ? [{ id, clause, typed: false }] : []) : q.free ? [] : [...['over', 'shell', 'slide'].filter((k) => q.open.includes('quake-' + k)).map((k) => ({ id: 'quake-' + k, clause: QREF[code][{ over: 'J', shell: 'comp', slide: 'slide' }[k]].clause, typed: false })), { id: 'quake-rest', clause: code === 'api650-13' ? 'E.6.1.6, E.6.2.3, E.7' : '13.5.4.5, 13.7, 13.8', typed: false }]);

export function calcTank(raw) {
  const { v, problems } = readInput(raw); if (!v) return { ok: false, problems };
  const api = isApi(v.code), ref = REF[v.code], sys = v.units, stop = (code, vars = {}, r = null) => ({ ok: false, problems: [{ code, vars, ref: r, ...(v.code === 'api650-13' ? { std: v.code } : {}) }] }), i = sys === 'us' ? 304.8 : 1000;
  const level = levelOf(v, v.courses.reduce((a, c) => a + c.h, 0)); if (level.over) return stop('level-over', { H: v.liquid.level, most: level.top });
  // the diameter is at the middle of the first plate: measured outside or inside, it hangs on a thickness that may still have to be found
  let D, S; const t1 = v.courses[0].t;
  if (t1 !== null || v.diaAt === 'mid') { D = midDia(v, t1 ?? 0); S = shellOf(v, D); }
  else for (const t of v.stock.ts) { D = midDia(v, t); S = shellOf(v, D); const c = S.courses[0]; if (c.plate !== null && c.plate <= t + 1e-9) { if (c.plate < t) { c.plate = t; c.plateBy = 'dia'; } break; } }
  if (api && D / i > D_MOST[v.code].basic[sys] + 1e-6) return stop('dia-api', { D, most: D_MOST[v.code].basic[sys] * i }, ref.dmax);
  if (v.method === 'shop' && D / i > D_MOST[v.code].shop[sys] + 1e-6) return stop('dia-shop', { D, most: D_MOST[v.code].shop[sys] * i }, ref.shopD);

  const notes = [], say = (code, vars = {}, r = null, hard = false) => notes.push({ code, vars, ref: r, ...(hard ? { hard } : {}) }), G = v.liquid.G;
  if (STANDARDS[v.code].old) say('old');
  if (v.water === 'drinking' && api) say('water-api');
  if (v.water === 'other' && !api) say('liquid-awwa');
  if (!api && G < 1) say('g-awwa', { G }, ref.water); if (!api && Math.abs(G - 1) > 1e-9) say('g-water', { G });
  if (api && v.method !== 'basic' && G < 1) say('g-appA', { G }, ref.appAG);
  if (level.from === 'top') say('level-top', { H: level.H0 }, api ? ref.shell : ref.level); else say('level-' + level.from, { H: level.H0, free: level.top - level.H0 }, api ? ref.shell : ref.level);
  if (level.unused !== null) say('level-unused', { H: level.unused }, null, true);
  if (api && v.method === 'basic' && v.E !== null) say('e-unused', { E: v.E });
  if (api && v.method === 'basic' && (v.given.s !== null)) say('s-unused');
  if ((!api || v.method !== 'basic') && (v.given.Sd !== null || v.given.St !== null || (api && v.given.s !== null))) say('sd-unused');
  if (S.least.other) say('least-other', { D, t: S.least.other, most: S.least.mm }, S.least.ref);
  for (const s of v.steels) if (![...v.courses, ...(newer(v) ? [v.ring, v.bottom].filter((p) => p?.mat) : [])].some((c) => steelId(c.mat) === steelId(s.name))) say('steel-idle', { name: s.name });
  if (!v.stock.typed) say('stock');
  if (v.size) say('size', { size: v.size });

  const bottom = bottomOf(v, S, D), ring = ringOf(v, S, D), top = topOf(v, S, D), foot = v.foot ? footOf(v, S, bottom, ring) : null, T = S.courses.map((c) => c.typed ?? c.plate), vol = (to) => (T.some((t) => t === null) ? null : volumeTo(D, S.courses.map((c, k) => ({ h: c.h, t: T[k] })), to));
  const pick = (s) => S.courses.filter((c) => c.status === s).map((c) => c.n), count = (k) => S.courses.filter((c) => c.governs === k).length;
  const wind = windOf(v, S, D, { level, bottom, ring }), blown = !!wind && !wind.why.length, quake = quakeOf(v, S, D, { level, bottom, ring, wind: blown ? wind : null }), shaken = !!quake && !quake.why.length;
  if (blown && wind.top && wind.top.ok !== null) { top.notes.splice(0, top.notes.length, ...top.notes.filter((n) => n.code !== 'open-wind')); if (top.status === 'wind') top.status = wind.top.ok ? 'enough' : 'blown'; }
  // an earthquake that asks for annular plates: what was said for the liquid alone, that the standard asks for none, no longer holds
  if (shaken && quake.plates) { ring.notes.splice(0, ring.notes.length, ...ring.notes.filter((n) => !/^ring-free/.test(n.code)).map((n) => (n.code === 'ring-own' ? { ...n, code: 'ring-quake', ref: QREF[v.code].butt } : n))); for (const q of ring.rows) if (q.free) q.free = 'quake'; }
  const pieces = [bottom, ring, top, ...(foot ? [foot] : [])], late = pieces.some((p) => p.status === 'short' || (p.id === 'foot' && (p.status === 'over' || p.status === 'groove')) || p.must || p.notes.some((x) => x.hard) || p.rows.some((r) => r.ok === false)), short = [...pick('short'), ...pick('over')].sort((a, b) => a - b), unsaid = pick('unsaid'), none = pick('empty');
  return {
    ok: true, v, D, level, least: S.least, G: S.G, courses: S.courses, bottom, ring, top, ...(foot ? { foot } : {}), capacity: { top: vol(level.high), level: vol(level.H0) }, notes,
    summary: { status: short.length ? 'short' : late ? 'pieces' : unsaid.length ? 'unsaid' : none.length ? 'empty' : 'enough', short, unsaid, empty: none, pieces: late, baseOpen: bottom.status === 'empty' || ((ring.asked || !!ring.must || !!ring.whole) && (ring.status === 'empty' || ring.status === 'unsaid' || !!ring.open)), ...(blown && wind.fails.length ? { wind: true } : {}), ...(shaken && quake.fails.length ? { quake: true } : {}), governs: { design: count('design'), test: count('test'), least: count('least') } },
    open: OPEN[v.code].flatMap(([id, clause]) => (shaken && (id === 'quake' || id === 'wave') ? shook(quake, id, clause, v.code) : [...(blown && WINDS.has(id) && !wind.open.includes(id) ? [] : [{ id, clause, typed: !!v.loads[TYPED[id]] }]), ...(blown && id === 'wind-over' && wind.open.includes('wind-slide') ? [{ id: 'wind-slide', clause: WREF[v.code].slide.clause, typed: false }] : [])])), ...(wind ? { wind } : {}), ...(quake ? { quake } : {}),
    confirm: ['standard', 'level', 'liquid', 'steel', ...(api && v.method === 'basic' ? [] : ['joint']), ...(v.method === 'shop' ? ['shop'] : []), ...(S.courses.some((c) => c.notes.some((q) => q.code.startsWith('approve'))) ? ['approve'] : []), ...(v.method === 'appA' ? ['appA'] : []), 'units', 'plates'],
  };
}
