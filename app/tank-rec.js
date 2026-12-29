/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-rec.js — what a tank is made from: the record of the fifth kind of form (gen-kinds.js), file version 22. It is also what the calculation reads (tank/input.js), so nothing is given twice and nothing
 * worked out is stored. No DOM. Millimeters, degrees; z = 0 is the underside of the shell.
 *
 *   { kind: 'tank', origin, angle, name, size
 *     code 'none' | 'api650-13' (file version 28) | 'api650-10' | 'awwa-d100-21'      the standard it is calculated to; 'none': nothing is calculated; a new tank starts with the newest API (tank-edition.js)
 *     method, units, water, dia, diaAt, liquid { G, ca, level, from }, E, given { by, doc, Sd, St, s }, steels [{ name, fy, fu }]      as tank/input.js; null: not given
 *     courses [{ h, t, mat, ca? }]      1 to 20, from the bottom; t null: left to the calculation (gen-tank.js); ca: a corrosion allowance of its own
 *     stock { l, w, trimL, trimW, ts }      the plate as it is bought, what is lost at each end and at each side, and the thicknesses one can buy ([]: the usual ones)
 *     plates 0 | n      round each course; 0: as few as the sheet allows          stag 'half' | mm      how far the seams of one course are from those of the next, along the shell
 *     seam      the angle of the first seam          vj, hj { gap, bev, face, side 'out' | 'in' }      the upright and the level seams          ship 'plates' | 'courses' | 'one' }
 *
 *   and, each only when the tank has it (file version 24; null: taken from the calculation, tank-settle.js):
 *     bottom { kind 'disc' (one plate) | 'lap' (plates lapped, a fillet on top) | 'strip' (butt-welded on a backing strip) | 'butt' (butt-welded without one), t, ca, mat, beyond (past the outside of the shell, when it has no annular plates),
 *       dir (of its rows), over (the lap between two of its plates), lap (that on the annular plates), groove 'v' | 'x' (double V) | 'square', gap (null: by the kind of joint, tank-joint.js), bev: its butt joints and those of the annular plates, st, sw: the backing strip }
 *     ring { t, mat, inside (from the shell to the edge of the bottom), outside, back 'strip' | 'none' (their butt joints) }      annular plates          foot { in, out }      the fillets between shell and bottom
 *     top { sec, mat, turn 'out' | 'in' (its level leg), leg 'up' | 'level' (where the first leg of its name goes), weld }      an angle beside the top of the shell
 *     rings { at [height of the upper face], sec, mat, weld }      stiffening rings outside, one section          bar      the longest bar they are rolled from
 *     cover 'open' | 'supported' | 'self'      the roof it will have: said for the check of the top angle; made only with `roof`
 *
 *     wind      only when a wind was given (file version 34): tank-wind.js          quake      only when an earthquake was given (file version 40): tank-quake.js
 *     roof      only when it has a roof made of steel (file version 50): tank-roof.js
 *     chairs    only when it has anchor rods and chairs (file version 43): tank-anchor.js          open      only when it has openings in the shell (file version 48): tank-open.js
 *
 *   TANK_DEFAULTS      cleanTank(raw) → the record, or null when a value is there that it cannot have: a tank of other sizes than those written is never made
 *   newTank() → the record a new tank opens with      codesFor(rec) → the standards its form offers      NEWEST, isOld(code)
 *   oneSteel(name) → is it one steel, not a list of them
 *   LATER      the parts of a tank this version does not make: a record that has one is not read (it would be saved without it)
 *   PART_DEFAULTS      the parts beside the shell as they are first asked for          usesTankParts(state) → does a tank have one of them
 *   usesTank13(state) → is one of them calculated with an edition that builds before version 28 of the file do not know
 *   usesTank(state) → is there a tank among its forms (model.js: the version of the file)
 */
import { place } from './gen-kit.js';
import { RANGE, text as plain } from './tank/input.js';
import { STANDARDS } from './tank/values.js';
import { cleanWind } from './tank-wind.js';
import { cleanQuake } from './tank-quake.js';
import { cleanChairs } from './tank-anchor.js';
import { cleanOpen } from './tank-open.js';
import { cleanRoof } from './tank-roof.js';

export const TANK_CODES = ['none', ...Object.keys(STANDARDS)], TANK_METHODS = ['basic', 'appA', 'shop'], TANK_UNITS = ['si', 'us'], TANK_WATER = ['unsaid', 'drinking', 'other'], TANK_AT = ['mid', 'out', 'in'], TANK_FROM = ['top', 'overflow', 'given'], TANK_SHIP = ['plates', 'courses', 'one'], TANK_BEVEL = ['out', 'in'];
export const LATER = ['rests', 'loads', 'order'];
/** The least and the most of what the calculation does not read. */
export const SPAN = Object.freeze({ l: [500, 30000], w: [300, 6000], trim: [0, 50], plates: [0, 24], stag: [0, 60000], seam: [-360, 360], gap: [0, 4], bev: [0, 60], face: [0, 200],
  beyond: [5, 500], lap: [10, 300], root: [0, 12], angle: [5, 60], st: [3, 20], sw: [25, 150], inside: [50, 5000], weld: [3, 25], z: [50, 60000], bar: [1000, 15000] });
export const MOST_COURSES = 20, MOST_TS = 40, MOST_STEELS = 20, MOST_RINGS = 6;
export const TANK_BOTTOM = ['disc', 'lap', 'strip', 'butt'], TANK_GROOVE = ['v', 'square', 'x'], TANK_BACK = ['strip', 'none'], TANK_COVER = ['open', 'supported', 'self'], TANK_TURN = ['out', 'in'], TANK_LEG = ['up', 'level'];
/** What a part has when it is first asked for; null: taken from the calculation (tank-settle.js). */
export const PART_DEFAULTS = Object.freeze({ bottom: { kind: 'butt', t: null, ca: null, mat: 'A36', beyond: null, dir: 0, over: 40, lap: 50, groove: 'v', gap: null, bev: 30, st: 6, sw: 50 }, ring: { t: null, mat: 'A36', inside: null, outside: null, back: 'strip' }, foot: { in: null, out: null }, top: { sec: 'L3x3x1/4', mat: 'A36', turn: 'out', leg: 'up', weld: 5 }, rings: { at: [], sec: 'L4x3x1/4', mat: 'A36', weld: 5 }, bar: 6000 });
export const PART_KEYS = ['bottom', 'ring', 'foot', 'top', 'rings', 'bar', 'cover'];   // the wind and the earthquake are no part of it (tank-wind.js, tank-quake.js)

const joint = () => ({ gap: 2, bev: 30, face: 2, side: 'out' });
export const TANK_DEFAULTS = Object.freeze({
  kind: 'tank', origin: [0, 0, 0], angle: 0, name: '', size: '', code: 'none', method: 'basic', units: 'si', water: null, dia: 12000, diaAt: 'mid', liquid: { G: null, ca: null, level: null, from: 'top' }, E: null, given: { by: '', doc: '', Sd: null, St: null, s: null }, steels: [],
  courses: [1, 2, 3, 4].map(() => ({ h: 1800, t: null, mat: 'A36' })), stock: { l: 6000, w: 1830, trimL: 10, trimW: 10, ts: [] }, plates: 0, stag: 'half', seam: 0, vj: joint(), hj: joint(), ship: 'plates',
});
/** The edition a new tank starts with. What an absent field of a record is read as stays above: a record without a code was never calculated. */
export const NEWEST = 'api650-13', isOld = (code) => !!STANDARDS[code]?.old, newTank = () => ({ ...structuredClone(TANK_DEFAULTS), code: NEWEST });
/** The standards the form offers for the tank saved as `rec`: an old edition only to a tank that was calculated with it. */
export const codesFor = (rec) => [...TANK_CODES.filter((c) => c !== 'none' && (!isOld(c) || rec?.code === c)), 'none'];
/** Can the form write this name of a steel for one course and read it back as the same? A comma, a semicolon or '3x' before it would make it several. */
export const oneSteel = (name) => !/[;,]|^\d{1,2}\s*[x*×]\s*\S/i.test(name);
const text = (v, n) => plain(v, n).trimEnd();   // cut at n letters it may end in a space, and the next cleaning would take it off
const D = TANK_DEFAULTS, obj = (v) => v && typeof v === 'object' && !Array.isArray(v), none = (v) => v === undefined || v === null || v === '';

export function cleanTank(raw) {
  if (!obj(raw) || LATER.some((k) => !none(raw[k]))) return null;
  let ok = true; const no = (d) => { ok = false; return d; };
  /** Absent: the usual value (null when there is none: `must`, then the record is not one). There, but not a number in its range: not read at all. */
  const num = (v, [lo, hi], d, must = false) => { if (none(v)) return must ? no(null) : d; const x = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v) : NaN; return Number.isFinite(x) && x >= lo && x <= hi ? Math.round(x * 1e4) / 1e4 + 0 : no(d); };
  const word = (v, list, d) => (none(v) ? d : list.includes(v) ? v : no(d)), whole = (v, r, d) => { const x = num(v, r, d); return Number.isInteger(x) ? x : no(d); };
  const part = (v) => (none(v) ? {} : obj(v) ? v : no({})), list = (v, most) => (none(v) ? [] : Array.isArray(v) && v.length <= most ? v : no([]));
  const L = part(raw.liquid), G = part(raw.given), S = part(raw.stock), seam = (v, d) => { const q = part(v); return { gap: num(q.gap, SPAN.gap, d.gap), bev: num(q.bev, SPAN.bev, d.bev), face: num(q.face, SPAN.face, d.face), side: word(q.side, TANK_BEVEL, d.side) }; };
  const courses = list(raw.courses, MOST_COURSES).map((c) => { const q = part(c), mat = text(q.mat, 30); return { h: num(q.h, RANGE.h, null, true), t: num(q.t, RANGE.t, null), mat: mat && oneSteel(mat) ? mat : no(''), ...(none(q.ca) ? {} : { ca: num(q.ca, RANGE.ca, null) }) }; }); if (!courses.length) return null;
  const from = word(L.from, TANK_FROM, 'top'), out = {
    kind: 'tank', ...place(raw), name: text(raw.name), size: text(raw.size), code: word(raw.code, TANK_CODES, D.code), method: word(raw.method, TANK_METHODS, D.method), units: word(raw.units, TANK_UNITS, D.units), water: word(raw.water, TANK_WATER.slice(1), null),
    dia: num(raw.dia, RANGE.dia, null, true), diaAt: word(raw.diaAt, TANK_AT, D.diaAt), liquid: { G: num(L.G, RANGE.G, null), ca: num(L.ca, RANGE.ca, null), level: num(L.level, RANGE.level, null), from }, E: num(raw.E, RANGE.E, null),
    given: { by: text(G.by), doc: text(G.doc), Sd: num(G.Sd, RANGE.S, null), St: num(G.St, RANGE.S, null), s: num(G.s, RANGE.S, null) },
    steels: list(raw.steels, MOST_STEELS).map((s) => { const q = part(s); return { name: text(q.name, 30) || no(''), fy: num(q.fy, RANGE.F, null, true), fu: num(q.fu, RANGE.F, null, true) }; }),
    courses, stock: { l: num(S.l, SPAN.l, D.stock.l), w: num(S.w, SPAN.w, D.stock.w), trimL: num(S.trimL, SPAN.trim, D.stock.trimL), trimW: num(S.trimW, SPAN.trim, D.stock.trimW), ts: [...new Set(list(S.ts, MOST_TS).map((t) => num(t, RANGE.t, null, true)))].sort((a, b) => a - b) },
    plates: whole(raw.plates, SPAN.plates, 0), stag: raw.stag === 'half' ? 'half' : num(raw.stag, SPAN.stag, 'half'), seam: num(raw.seam, SPAN.seam, 0), vj: seam(raw.vj, D.vj), hj: seam(raw.hj, D.hj), ship: word(raw.ship, TANK_SHIP, D.ship),
  };
  // the parts beside the shell: a key is there only when the part is, so a tank without them is saved as it was before they existed
  const P = PART_DEFAULTS, has = (k) => !none(raw[k]), steel = (v, d) => { if (none(v)) return d; const s = text(v, 30); return s && oneSteel(s) ? s : no(d); }, name = (v, d) => (none(v) ? d : text(v, 40) || no(d));
  if (has('bottom')) { const q = part(raw.bottom), d = P.bottom; out.bottom = { kind: word(q.kind, TANK_BOTTOM, d.kind), t: num(q.t, RANGE.t, null), ca: num(q.ca, RANGE.ca, null), mat: steel(q.mat, d.mat), beyond: num(q.beyond, SPAN.beyond, null), dir: num(q.dir, SPAN.seam, d.dir), over: num(q.over, SPAN.lap, d.over), lap: num(q.lap, SPAN.lap, d.lap), groove: word(q.groove, TANK_GROOVE, d.groove), gap: num(q.gap, SPAN.root, null), bev: num(q.bev, SPAN.angle, d.bev), st: num(q.st, SPAN.st, d.st), sw: num(q.sw, SPAN.sw, d.sw) }; }
  if (has('ring')) { const q = part(raw.ring); out.ring = { t: num(q.t, RANGE.t, null), mat: steel(q.mat, P.ring.mat), inside: num(q.inside, SPAN.inside, null), outside: num(q.outside, SPAN.beyond, null), back: word(q.back, TANK_BACK, P.ring.back) }; }
  if (has('foot')) { const q = part(raw.foot); out.foot = { in: num(q.in, SPAN.weld, null), out: num(q.out, SPAN.weld, null) }; }
  if (out.bottom && !out.foot) out.foot = { ...P.foot };
  if (has('top')) { const q = part(raw.top), d = P.top; out.top = { sec: name(q.sec, d.sec), mat: steel(q.mat, d.mat), turn: word(q.turn, TANK_TURN, d.turn), leg: word(q.leg, TANK_LEG, d.leg), weld: num(q.weld, SPAN.weld, d.weld) }; }
  if (has('rings')) { const q = part(raw.rings), d = P.rings, at = [...new Set(list(q.at, MOST_RINGS).map((z) => num(z, SPAN.z, null, true)))].sort((a, b) => a - b); if (!at.length) no(null); out.rings = { at, sec: name(q.sec, d.sec), mat: steel(q.mat, d.mat), weld: num(q.weld, SPAN.weld, d.weld) }; }
  if (has('bar')) out.bar = num(raw.bar, SPAN.bar, P.bar); else if (out.top || out.rings) out.bar = P.bar;
  if (has('wind')) out.wind = cleanWind(part(raw.wind), { num, word, text, no });
  if (has('quake')) out.quake = cleanQuake(part(raw.quake), { num, word, text, no });
  if (has('chairs')) out.chairs = cleanChairs(part(raw.chairs), { num, word, text, steel, no });
  if (has('open')) out.open = cleanOpen(part(raw.open), { num, no, steel });
  if (has('roof')) out.roof = cleanRoof(part(raw.roof), { num, word, text, steel, no });
  if (has('cover')) out.cover = word(raw.cover, TANK_COVER, null);
  if ((out.foot && !out.bottom) || (out.bar !== undefined && !out.top && !out.rings)) no(null);   // they say something of a part that is not there
  return ok ? out : null;
}
/** Has one of them something that builds before version 24 of the file do not know? */
export const usesTankParts = (state) => (state.gens || []).some((g) => g.kind === 'tank' && PART_KEYS.some((k) => g.rec?.[k] !== undefined)) || (state.welds || []).some((w) => w.reach || w.groove?.square);   // a weld with a reach of its own or a square groove (hand-welds.js), also when its form was let go
export const usesTank = (state) => (state.gens || []).some((g) => g.kind === 'tank');
export const usesTank13 = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.code === 'api650-13');
