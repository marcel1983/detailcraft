/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-form.js — the fields of the tank's form (gen-form.js, gen-ui.js) and the way from its record (tank-rec.js) to them and back. No DOM. A field is called as in the record, with points: 'liquid.G', 'vj.gap';
 * the courses are three lists, from the bottom: heights ('4x1800'), thicknesses ('8 6 6 -'; '-' or nothing: left to the calculation) and steels ('A36' for all, or 'A36; A36; A572-50', '3xA36, A572-50').
 *
 *   TANK_FIELDS      as FORMS of gen-form.js
 *   openTank(rec) → draft { [key]: value }          closeTank(draft) → a record as cleanTank takes it
 *   tankWrongs(draft) → [[key of the field, text]]      the lists that cannot be read, in words: nothing is made while there is one
 */
import { t } from './i18n.js';
import { readNum } from './numtext.js';
import { spacings } from './gen-kit.js';
import { RANGE } from './tank/input.js';
import { isApi } from './tank/values.js';
import { WIND_KINDS, WIND_UNITS, WIND_EXP, WIND_BARE, WIND_RANGE as WR, kindsFor, openWind, closeWind, changedKind } from './tank-wind.js';
import { QUAKE_KINDS, QUAKE_RANGE as QR, QUAKE_VERT, QUAKE_ANCH, QUAKE_GROUPS, SITES, quakeKinds, groupsFor, openQuake, closeQuake, changedQuake } from './tank-quake.js';
import { CHAIR_RANGE as CR, CHAIR_GRADES, CHAIR_ENDS, CHAIR_AS, ROD_NAMES, openChairs, closeChairs } from './tank-anchor.js';
import { OPEN_DEFAULTS } from './tank-open.js';
import { ROOF_RANGE as RR, FRAME_RANGE as FR, LOAD_KEYS, openRoof, closeRoof } from './tank-roof.js';
import { oneSteel, codesFor, TANK_CODES, TANK_METHODS, TANK_UNITS, TANK_WATER, TANK_AT, TANK_FROM, TANK_SHIP, TANK_BEVEL, TANK_COVER, TANK_TURN, TANK_LEG, TANK_GROOVE, TANK_BACK, PART_DEFAULTS, PART_KEYS, SPAN, MOST_COURSES, MOST_TS, MOST_RINGS } from './tank-rec.js';

const n = (key, [min, max], o = {}) => [key, 'n', { min, max, ...o }], c = (key, list, when) => [key, 'c', { list, when }], x = (key, when) => [key, 'x', { when }];
const calc = (r) => r.code !== 'none', api = (r) => isApi(r.code), vee = (j) => (r) => r[j + '.form'] === 'v', seam = (j) => [[j + '.form', 'c', { list: ['v', 'square'], then: (d) => { if (d[j + '.form'] === 'v' && !(d[j + '.bev'] > 0)) d[j + '.bev'] = 30; } }], n(j + '.gap', SPAN.gap), n(j + '.bev', [1, SPAN.bev[1]], { when: vee(j) }), n(j + '.face', SPAN.face, { when: vee(j) }), c(j + '.side', TANK_BEVEL, vee(j))];   // how the plates meet is not stored: without a bevel they are square
const base = (r) => r['bottom.kind'] !== 'none', rows = (r) => ['lap', 'strip', 'butt'].includes(r['bottom.kind']), ringed = (r) => rows(r) && r.ringOn === 'yes', lapped = (r) => r['bottom.kind'] === 'lap', grooved = (r) => ringed(r) || (rows(r) && !lapped(r)), strips = (r) => r['bottom.kind'] === 'strip' || (ringed(r) && r['ring.back'] === 'strip'), topped = (r) => r['top.turn'] !== 'none', stiff = (r) => !!String(r['rings.at'] ?? '').trim(), blank = (when) => ({ empty: true, when });
const roofOn = (r) => r.cover === 'supported' && r['roof.on'] === 'yes', framed = (r) => roofOn(r) && r['raf.on'] === 'yes';
const windy = (r) => r['wind.kind'] !== 'none', kind = (k) => (r) => r['wind.kind'] === k, roofed = (r) => windy(r) && ['supported', 'self'].includes(r.cover);
const shaken = (r) => r['quake.kind'] !== 'none', way = (...l) => (r) => l.includes(r['quake.kind']), mapped = way('api-map', 'awwa-map'), quakeApi = way('api-map', 'api-peak'), overhead = (r) => shaken(r) && ['supported', 'self'].includes(r.cover);
const chaired = (r) => base(r) && r['chairs.on'] === 'yes', held = (int) => ({ empty: true, when: chaired, ...(int ? { int: true } : {}) });
export const TANK_FIELDS = [
  { group: 'place', open: true, fields: [x('name'), n('ox', [-1e7, 1e7]), n('oy', [-1e7, 1e7]), n('oz', [-1e7, 1e7]), n('angle', [-360, 360])] },
  { group: 'tank-calc', open: true, fields: [['code', 'c', { list: TANK_CODES, offer: (d) => codesFor(d.base) }], c('method', TANK_METHODS, api), c('units', TANK_UNITS, calc), n('liquid.G', RANGE.G, { empty: true, when: calc }), n('liquid.ca', RANGE.ca, { empty: true, when: calc }), c('liquid.from', TANK_FROM), n('liquid.level', RANGE.level, { empty: true, when: (r) => r['liquid.from'] !== 'top' }), c('water', TANK_WATER, calc), ['given.by', 'x', { when: calc, max: 40 }], ['given.doc', 'x', { when: calc, max: 40 }],
    n('E', RANGE.E, { empty: true, when: (r) => calc(r) && !(api(r) && r.method === 'basic') }), x('steels', (r) => calc(r) || !!r.steels)] },
  { group: 'tank-shell', open: true, fields: [n('dia', RANGE.dia), c('diaAt', TANK_AT), ['heights', 'l', {}], x('thicks'), x('mats')] },
  { group: 'tank-stock', open: true, fields: [n('stock.l', SPAN.l), n('stock.w', SPAN.w), n('stock.trimL', SPAN.trim), n('stock.trimW', SPAN.trim), x('stock.ts', (r) => calc(r) || !!r['stock.ts']), n('plates', SPAN.plates), c('stagAt', ['half', 'mm']), n('stag', SPAN.stag, { when: (r) => r.stagAt === 'mm' }), n('seam', SPAN.seam), c('ship', TANK_SHIP)] },
  { group: 'tank-vj', fields: seam('vj') }, { group: 'tank-hj', fields: seam('hj') },
  { group: 'tank-bottom', fields: [c('bottom.kind', ['none', 'lap', 'strip', 'butt', 'disc']), n('bottom.t', RANGE.t, blank(base)), ['bottom.mat', 'm', { when: base }], n('bottom.ca', RANGE.ca, blank((r) => base(r) && calc(r))), n('bottom.dir', SPAN.seam, { when: rows }), n('bottom.over', SPAN.lap, { when: lapped }), c('ringOn', ['no', 'yes'], rows), n('ring.t', RANGE.t, blank(ringed)), ['ring.mat', 'm', { when: ringed }], c('ring.back', TANK_BACK, ringed),
    n('ring.inside', SPAN.inside, blank(ringed)), n('ring.outside', SPAN.beyond, blank(ringed)), n('bottom.lap', SPAN.lap, { when: ringed }), c('bottom.groove', TANK_GROOVE, grooved), n('bottom.gap', SPAN.root, blank(grooved)), n('bottom.bev', SPAN.angle, { when: (r) => grooved(r) && r['bottom.groove'] !== 'square' }), n('bottom.st', SPAN.st, { when: strips }), n('bottom.sw', SPAN.sw, { when: strips }), n('bottom.beyond', SPAN.beyond, blank((r) => base(r) && !ringed(r))), n('foot.out', SPAN.weld, blank(base)), n('foot.in', SPAN.weld, blank(base))] },
  { group: 'tank-top', fields: [c('cover', ['unsaid', ...TANK_COVER]), c('top.turn', ['none', ...TANK_TURN]), ['top.sec', 's', { when: topped, kinds: ['L'] }], ['top.mat', 'm', { when: topped }], c('top.leg', TANK_LEG, topped), n('top.weld', SPAN.weld, { when: topped }), x('rings.at'), ['rings.sec', 's', { when: stiff }], ['rings.mat', 'm', { when: stiff }], n('rings.weld', SPAN.weld, { when: stiff }), n('bar', SPAN.bar, { when: (r) => topped(r) || stiff(r) })] },
  { group: 'tank-roof', fields: [c('roof.on', ['no', 'yes'], (r) => r.cover === 'supported'), n('roof.run', RR.run, { when: roofOn }), n('roof.t', RR.t, blank(roofOn)), ['roof.mat', 'm', { when: roofOn }], n('roof.ca', RR.ca, blank((r) => roofOn(r) && calc(r))), n('roof.over', RR.over, { when: roofOn }), n('roof.cap', RR.cap, blank(roofOn)), n('roof.n', RR.n, { when: roofOn, int: true }), c('raf.on', ['no', 'yes'], roofOn), n('raf.n', FR.n, { when: framed, int: true }), n('raf.at', FR.at, blank(framed)), ['raf.sec', 's', { blank: true, when: framed }], ['raf.mat', 'm', { when: framed }], n('raf.d', FR.d, blank(framed)), n('raf.clip', FR.clip, blank(framed)), ['raf.col', 's', { blank: true, when: framed }], ['raf.colMat', 'x', { when: framed, max: 30 }],
    ...['crown', 'load', 'wear'].map((k) => n('raf.' + k, FR[k], blank(framed))), ...LOAD_KEYS.map((k) => n('rload.' + k, FR.kPa, blank(roofOn)))] },
  { group: 'tank-open', fields: [] },   // a list: tank-open-ui.js
  { group: 'tank-wind', fields: [['wind.kind', 'c', { list: ['none', ...WIND_KINDS], when: (r) => calc(r) || windy(r), offer: kindsFor, then: changedKind }], n('wind.v', WR.v, blank(windy)), c('wind.unit', ['unsaid', ...WIND_UNITS], windy), ['wind.by', 'x', { when: windy, max: 40 }], ['wind.doc', 'x', { when: windy, max: 40 }], n('wind.imp', WR.imp, blank(kind('asce05'))), c('wind.exp', WIND_EXP, kind('basic')), n('wind.kzt', WR.kzt, blank(kind('basic'))),
    n('wind.rise', WR.rise, blank((r) => roofed(r) && ['fastest', 'basic'].includes(r['wind.kind']))), n('wind.plate', WR.kg, blank(roofed)), n('wind.frame', WR.kg, blank(roofed)), c('wind.bare', WIND_BARE, (r) => windy(r) && !kind('basic')(r)), n('wind.n', WR.n, blank(windy))] },
  { group: 'tank-quake', fields: [['quake.kind', 'c', { list: ['none', ...QUAKE_KINDS], when: (r) => calc(r) || shaken(r), offer: quakeKinds, then: changedQuake }], n('quake.ss', QR.ss, blank(mapped)), n('quake.s1', QR.s1, blank(mapped)), n('quake.tl', QR.tl, blank(mapped)), n('quake.sp', QR.sp, blank(way('api-peak'))), n('quake.q', QR.q, blank(way('api-peak'))), c('quake.site', ['unsaid', ...SITES], shaken), ['quake.group', 'c', { list: ['unsaid', ...QUAKE_GROUPS], when: shaken, offer: groupsFor }], ['quake.by', 'x', { when: shaken, max: 40 }], ['quake.doc', 'x', { when: shaken, max: 40 }],
    c('quake.vert', QUAKE_VERT, quakeApi), n('quake.roof', QR.kg, blank(overhead)), n('quake.rest', QR.kg, blank((r) => shaken(r) && r.cover === 'supported')), n('quake.snow', QR.kg, blank((r) => overhead(r) && quakeApi(r))), n('quake.rise', QR.rise, blank((r) => overhead(r) && quakeApi(r))), c('quake.anch', QUAKE_ANCH, shaken), n('quake.n', QR.n, blank(shaken))] },
  { group: 'tank-chairs', fields: [c('chairs.on', ['no', 'yes'], base), n('chairs.n', CR.n, held(1)), n('chairs.at', CR.at, held()), c('chairs.d', ['auto', ...ROD_NAMES], chaired), c('chairs.grade', CHAIR_GRADES, chaired), n('chairs.ca', CR.ca, held()), n('chairs.proj', CR.proj, held()), n('chairs.embed', CR.embed, held()), n('chairs.grout', CR.grout, held()), c('chairs.end', ['unsaid', ...CHAIR_ENDS], chaired), n('chairs.thread', CR.thread, held()), n('chairs.threadIn', CR.threadIn, held()), ['chairs.by', 'x', { when: chaired, max: 40 }], ['chairs.doc', 'x', { when: chaired, max: 40 }],
    n('chairs.pull', CR.pull, held()), c('chairs.as', CHAIR_AS, (r) => chaired(r) && typeof r['chairs.pull'] === 'number'), n('chairs.dT', CR.dT, held()), ['chairs.mat', 'm', { when: chaired }], ...['e', 'a', 'b', 'c', 'g', 'h', 'j', 'k', 'w', 'wt'].map((k) => n('chairs.' + k, CR[k], held()))] },
];
const DEEP = ['given.by', 'given.doc', 'liquid.G', 'liquid.ca', 'liquid.from', 'liquid.level', 'stock.l', 'stock.w', 'stock.trimL', 'stock.trimW', ...['vj', 'hj'].flatMap((j) => ['gap', 'bev', 'face', 'side'].map((k) => j + '.' + k))], FLAT = ['name', 'code', 'method', 'units', 'dia', 'diaAt', 'E', 'plates', 'seam', 'ship'];

/** [8, 6, 6, 6] → '8 3x6' */
export const packed = (list) => { const out = []; for (const v of list.map((q) => (q === null ? '-' : String(q)))) { const e = out[out.length - 1]; if (e && e[1] === v) e[0]++; else out.push([1, v]); } return out.map(([k, v]) => (k > 1 ? k + 'x' : '') + v).join(' '); };
const figure = (w) => { const r = readNum(w); return r.ok && Number.isFinite(r.value) ? Math.round(r.value * 1e4) / 1e4 : null; };
/**
 * '8 3x6 -', '8, 6, 6 mm', '3/16" 1/4 in' → { list: [8, 6, 6, 6, null] }, or { word, why } of the first word that is no thickness: 'comma' (between two figures it may be a decimal or two plates), 'inch' (a
 * fraction without its unit) or ''.
 */
function thicknesses(text, dash = true) {
  const out = [], said = String(text ?? '').trim().replace(/(\d)\s*mm(?![a-z])/gi, '$1').replace(/(\d)\s*(?:inches|inch|in\.?|pulg\.?)(?![a-z])/gi, '$1"').replace(/(\d)\s*[x*×]\s*(?=[\d-])/gi, '$1x');
  for (const w of said.split(/[\s;]+|,(?=[\s;]|$)/).filter(Boolean)) {
    const m = /^(\d{1,3})x(.+)$/i.exec(w), k = m ? Number(m[1]) : 1, q = m ? m[2] : w, why = q.includes(',') ? 'comma' : /^(?:\d+-)?\d+\/\d+$/.test(q) ? 'inch' : '', v = q === '-' || why ? null : figure(q);
    if (why || (q === '-' ? !dash : v === null || v < RANGE.t[0] || v > RANGE.t[1]) || k < 1 || out.length + k > 100) return { word: why === 'inch' ? q : w, why }; for (let i = 0; i < k; i++) out.push(v);
  }
  return { list: out };
}
/** 'A36; A572-50', 'A36, A36', '3xA36' → the names, one for each; at most 100. */
const names = (text) => String(text ?? '').split(/[;,\n]/).map((s) => s.trim()).filter(Boolean).flatMap((s) => { const m = /^(\d{1,2})\s*[x*×]\s*(\S.*)$/i.exec(s); return m ? Array(Number(m[1])).fill(m[2]) : [s]; }).slice(0, 100);
/** 'A131 235 400; ...' → [{ name, fy, fu }]; null when one is not so. */
const strengths = (text) => { const out = String(text ?? '').split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map((s) => { const m = /^([^,]{1,30}?)\s+(\S+)\s+(\S+)$/.exec(s), fy = m && figure(m[2]), fu = m && figure(m[3]), [lo, hi] = RANGE.F; return m && fy >= lo && fy <= hi && fu >= lo && fu <= hi ? { name: m[1], fy, fu } : null; }); return out.length <= 20 && out.every(Boolean) ? out : null; };
/** '3000 6500' → the heights, or null when one of them cannot be. */
const ringsAt = (text) => { const out = String(text ?? '').trim().split(/[\s;]+/).filter(Boolean).map(figure), [lo, hi] = SPAN.z; return out.length <= MOST_RINGS && out.every((z) => z !== null && z >= lo && z <= hi) ? out : null; };
/** A list of one stands for every course. */
const spread = (list, k) => (list.length === 1 ? Array(k).fill(list[0]) : list);

export function openTank(rec) {
  const same = (k) => rec.courses.every((q) => q[k] === rec.courses[0][k]), d = { base: structuredClone(rec), origin: rec.origin, angle: rec.angle, water: rec.water || 'unsaid', stagAt: rec.stag === 'half' ? 'half' : 'mm', stag: rec.stag === 'half' ? 500 : rec.stag };
  for (const k of FLAT) d[k] = rec[k]; for (const k of DEEP) { const [a, b] = k.split('.'); d[k] = rec[a][b]; }
  for (const p of ['bottom', 'ring', 'foot', 'top', 'rings']) for (const k of Object.keys(PART_DEFAULTS[p])) d[p + '.' + k] = (rec[p] || PART_DEFAULTS[p])[k];
  Object.assign(d, { openings: structuredClone(rec.open?.list || []), 'open.mat': rec.open?.mat ?? OPEN_DEFAULTS.mat, 'open.pipe': rec.open?.pipe ?? OPEN_DEFAULTS.pipe });
  Object.assign(d, openWind(rec), openQuake(rec), openChairs(rec), openRoof(rec)); for (const j of ['vj', 'hj']) d[j + '.form'] = rec[j].bev > 0 ? 'v' : 'square';
  Object.assign(d, { 'bottom.kind': rec.bottom?.kind ?? 'none', ringOn: rec.ring || !rec.bottom ? 'yes' : 'no', 'top.turn': rec.top?.turn ?? 'none', 'rings.at': rec.rings ? rec.rings.at.join(' ') : '', bar: rec.bar ?? PART_DEFAULTS.bar, cover: rec.cover ?? 'unsaid' });
  return Object.assign(d, { heights: packed(rec.courses.map((q) => q.h)), thicks: same('t') ? (rec.courses[0].t === null ? '' : String(rec.courses[0].t)) : packed(rec.courses.map((q) => q.t)), mats: same('mat') ? rec.courses[0].mat : rec.courses.map((q) => q.mat).join('; '), 'stock.ts': rec.stock.ts.join(' '), steels: rec.steels.map((s) => `${s.name} ${s.fy} ${s.fu}`).join('; ') });
}
export function closeTank(d) {
  const num = (v) => (typeof v === 'number' && !Number.isFinite(v) ? null : v), raw = structuredClone(d.base); for (const k of FLAT) raw[k] = num(d[k]); for (const k of DEEP) { const [a, b] = k.split('.'); raw[a][b] = num(d[k]); }
  const hs = spacings(d.heights, MOST_COURSES) || [], ts = thicknesses(d.thicks).list || [], mats = names(d.mats), T = ts.length ? spread(ts, hs.length) : hs.map(() => null), M = spread(mats, hs.length);
  for (const j of ['vj', 'hj']) if (d[j + '.form'] === 'square') raw[j].bev = 0;
  if (raw.liquid.from === 'top') raw.liquid.level = null;   // the box is not shown then
  const got = (p) => Object.fromEntries(Object.keys(PART_DEFAULTS[p]).map((k) => [k, num(d[p + '.' + k])])); for (const k of PART_KEYS) delete raw[k];   // a part that is not there leaves nothing behind
  if (base(d)) { raw.bottom = got('bottom'); raw.foot = got('foot'); if (ringed(d)) raw.ring = got('ring'); } if (topped(d)) raw.top = got('top'); if (stiff(d)) raw.rings = { ...got('rings'), at: ringsAt(d['rings.at']) || [] }; if (raw.top || raw.rings) raw.bar = num(d.bar); if (d.cover !== 'unsaid') raw.cover = d.cover;
  delete raw.open; if (d.openings?.length) raw.open = { mat: d['open.mat'], pipe: d['open.pipe'], list: structuredClone(d.openings) };
  delete raw.roof; const roof = closeRoof(d, num); if (roof) raw.roof = roof;
  delete raw.wind; const wind = closeWind(d, num); if (wind) raw.wind = wind; delete raw.quake; const quake = closeQuake(d, num); if (quake) raw.quake = quake; delete raw.chairs; const chairs = base(d) ? closeChairs(d, num) : null; if (chairs) raw.chairs = chairs;
  return Object.assign(raw, { origin: d.origin, angle: d.angle, water: d.water === 'unsaid' ? null : d.water, stag: d.stagAt === 'half' ? 'half' : d.stag, steels: strengths(d.steels) || [], courses: hs.map((h, i) => ({ h, t: T[i] ?? null, mat: M[i] ?? '', ...(d.base.courses[i]?.ca !== undefined ? { ca: d.base.courses[i].ca } : {}) })), stock: { ...raw.stock, ts: thicknesses(d['stock.ts'], false).list || [] } });
}
export const TANK_LISTS = ['heights', 'thicks', 'mats', 'stock.ts', 'steels', 'rings.at'];   // the fields it may name: only these are marked and unmarked by it, a number box looks after its own mark
export function tankWrongs(d) {
  const out = [], say = (key, code, fills) => out.push([key, t('gen.tank.wrong.' + code, fills)]), hs = spacings(d.heights, MOST_COURSES), mats = names(d.mats), [lo, hi] = RANGE.h, [min, max] = RANGE.t;
  const read = (key, code, dash) => { const r = thicknesses(d[key], dash); if (r.list) return r.list; if (r.why) say(key, r.why, { field: t('gen.tank.wrong.of.' + code), word: r.word }); else say(key, code, { word: r.word, min, max }); return null; };
  if (!hs || hs.some((h) => h < lo || h > hi)) say('heights', 'heights', { min: lo, max: hi, most: MOST_COURSES });
  const ts = read('thicks', 'thicks', true); if (ts && hs && ts.length > 1 && ts.length !== hs.length) say('thicks', 'thick-count', { n: ts.length, courses: hs.length });
  if (!mats.length || mats.some((m) => m.length > 30 || !oneSteel(m))) say('mats', 'mats'); else if (hs && mats.length > 1 && mats.length !== hs.length) say('mats', 'mat-count', { n: mats.length, courses: hs.length });
  const stock = read('stock.ts', 'stock', false); if (stock && stock.length > MOST_TS) say('stock.ts', 'stock-many', { most: MOST_TS }); if (!strengths(d.steels)) say('steels', 'steels', { min: RANGE.F[0], max: RANGE.F[1] }); if (!ringsAt(d['rings.at'])) say('rings.at', 'rings', { most: MOST_RINGS, min: SPAN.z[0], max: SPAN.z[1] });
  return out;
}
