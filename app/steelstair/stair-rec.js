// SPDX-License-Identifier: Apache-2.0
/**
 * stair-rec.js: the stored form of a stair with turns, landings and storeys (gen: 2): its usual choices, its check, its mirror image. Host-free: no DOM. Millimetres, degrees.
 * The plan of the fields is in design-g6sc (the specification) and in the help; nothing worked out is stored.
 *
 *   defaults2(ruleId)      a record with the usual choices for that rule set
 *   clean2(rec)            → { ok: true, stair } | { ok: false, error: <field> }     untrusted: a file, a pasted stair, a change that came over the wire
 *   mirror2(rec)           → the fields that change in the other hand (a patch)
 *   sectionsOf2(rec)       → the section names it uses, for the lists of sections in use
 *   landOf(rec, id)        → how landing `id` is held: rec.hold with rec.lands[id] over it
 */
import { RULES, DEFAULT_RULE, rule } from './steelstair.js';
import { moreRule } from './stair-rules.js';
import { MORE } from './stair-more.js';
import { railSections } from './rail-rec.js';
import { defaultJoints, jointSections } from './stair-joint-rec.js';

export const SHAPES = Object.freeze(['straight', 'quarter', 'half']);
export const NEXT = Object.freeze(['stack', 'on', 'quarter', 'half']);
export const TREADS2 = Object.freeze(['plate', 'folded', 'pan', 'grating']);
export const CARRY = Object.freeze(['weld', 'angle', 'bolt']);
export const DECKS = Object.freeze(['plate', 'pan', 'grating']);
export const HOLDS = Object.freeze(['posts', 'hangers', 'brackets', 'structure', 'none']);
export const MAX_STOREYS = 40;
export const LAND_ID = /^(S\d{1,2})?l\d{1,2}$|^T\d{1,2}$/;   // a landing within a storey, or the one at the top of storey n
const PICKED = /^[a-z][A-Za-z0-9_-]{0,39}$/;

export function defaults2(ruleId = DEFAULT_RULE) {
  const ru = rule(ruleId), mo = moreRule(ru.id);
  return {
    gen: 2, rule: ru.id, x: 0, y: 0, z: 0, dir: 0, material: 'A36', tubeMaterial: 'A500 Gr C',
    shape: 'half', hand: 1, width: mo.width ? Math.max(700, Math.ceil(mo.width / 10) * 10) : 1000, gap: 100, storeys: [{ rise: 3000 }], next: 'stack', floors: false, top: false,
    going: 0, depth: 0, lo: -1, hi: 0, headroom: 0, fin: { floor: 0, tread: 0, landing: 0 },
    sides: 2, stringer: 'C10x15.3', toes: 'out', bend: 'beam', joint: 'miter', up: 50, fit: 10,
    tread: { kind: 'plate', t: 6, nosing: mo.closed ? 25 : 20, fold: 40, riser: mo.closed ? 'closed' : 'open', carry: 'weld', angle: 'L2x2x3/16', bolt: 12, endH: 65, fill: 50, density: 2400, barDepth: 30, barT: 5, barPitch: 30, stub: 'HSS3x3x1/4' },
    land: { deck: 'plate', t: 6, beam: 'C10x15.3', stiff: 'L3x3x1/4', stiffAt: 600, fill: 60, panel: 2400 },
    hold: { kind: 'posts', post: 'HSS4x4x1/4', base: true, baseT: 12, anchor: 16, brace: 'none', braceSec: 'L2x2x1/4', hanger: 'ROD 20', drop: 300, bracket: 'HSS3x3x1/4', side: 'far', on: [] },
  };
}

const text = (v, dv, n = 40) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n) : '') || dv;
const pick = (list, v, d) => (list.includes(v) ? v : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
class Bad extends Error {}

function hold(h, d, whole) {
  const out = {}, num = numIn('hold');
  const has = (k) => whole || h[k] !== undefined;
  if (has('kind')) out.kind = pick(HOLDS, h.kind, d.kind);
  for (const k of ['post', 'braceSec', 'hanger', 'bracket']) if (has(k)) out[k] = text(h[k], d[k]);
  if (has('base')) out.base = h.base === undefined ? d.base : !!h.base;
  if (has('baseT')) out.baseT = num(h.baseT, 6, 60, d.baseT, 'baseT');
  if (has('anchor')) out.anchor = num(h.anchor, 8, 40, d.anchor, 'anchor');
  if (has('brace')) out.brace = pick(['none', 'back', 'sides', 'all'], h.brace, d.brace);
  if (has('drop')) out.drop = num(h.drop, -3000, 6000, d.drop, 'drop');
  if (has('side')) out.side = pick(['far', 'left', 'right'], h.side, d.side);
  if (has('on')) out.on = [...new Set((Array.isArray(h.on) ? h.on : []).slice(0, 12).map(String).filter((id) => PICKED.test(id)))];
  return out;
}
/** A number in its range, or the whole record is refused and the field named; left out = the usual one. */
const numIn = (group) => (v, lo, hi, d, name) => {
  if (v === undefined || v === null || v === '') return d;
  const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < lo || n > hi) throw new Bad(group ? group + '.' + name : name);
  return n + 0;
};

export function clean2(rec) {
  if (!rec || typeof rec !== 'object') return { ok: false, error: 'stair' };
  try { return { ok: true, stair: read(rec) }; } catch (e) { if (e instanceof Bad) return { ok: false, error: e.message }; if (typeof e?.field === 'string') return { ok: false, error: e.field }; throw e; }
}

function read(rec) {
  const d = defaults2(typeof rec.rule === 'string' && Object.hasOwn(RULES, rec.rule) ? rec.rule : DEFAULT_RULE), num = numIn(''), tr = obj(rec.tread), la = obj(rec.land), fi = obj(rec.fin), op = rec.opening;
  const list = Array.isArray(rec.storeys) ? rec.storeys : d.storeys;
  if (!list.length || list.length > MAX_STOREYS) throw new Bad('storeys');
  const storeys = list.map((s0) => {
    const s = obj(s0), out = { rise: num(s.rise, 300, 20000, 3000, 'rise') };
    if (SHAPES.includes(s.shape)) out.shape = s.shape;
    if (s.hand === 1 || s.hand === -1) out.hand = s.hand;
    if (Array.isArray(s.risers) && s.risers.length) {
      if (s.risers.length > 12) throw new Bad('risers');
      out.risers = s.risers.map((n) => { const v = num(n, 2, 60, 2, 'risers'); if (!Number.isInteger(v)) throw new Bad('risers'); return v; });
    } else if (s.flights !== undefined) { const f = num(s.flights, 0, 12, 0, 'flights'); if (!Number.isInteger(f)) throw new Bad('flights'); if (f) out.flights = f; }
    if (s.fin !== undefined) out.fin = num(s.fin, 0, 300, 0, 'fin');
    return out;
  });
  const T = 'tread', L = 'land', nt = numIn(T), nl = numIn(L);
  const kind = pick(TREADS2, tr.kind, d.tread.kind), carry = pick(CARRY, tr.carry, kind === 'grating' ? 'bolt' : d.tread.carry);
  const out = {
    gen: 2, rule: d.rule, x: num(rec.x, -1e7, 1e7, 0, 'x'), y: num(rec.y, -1e7, 1e7, 0, 'y'), z: num(rec.z, -1e7, 1e7, 0, 'z'), dir: ((num(rec.dir, -3600, 3600, 0, 'dir') % 360) + 360) % 360,
    material: text(rec.material, d.material, 30), tubeMaterial: text(rec.tubeMaterial, d.tubeMaterial, 30),
    shape: pick(SHAPES, rec.shape, d.shape), hand: rec.hand === -1 || rec.hand === '-1' ? -1 : 1, width: num(rec.width, 400, 5000, d.width, 'width'), gap: num(rec.gap, 0, 5000, d.gap, 'gap'),
    storeys, next: pick(NEXT, rec.next, d.next), floors: !!rec.floors, top: !!rec.top,
    going: num(rec.going, 0, 700, d.going, 'going'), depth: num(rec.depth, 0, 8000, d.depth, 'depth'), lo: num(rec.lo, -1, 2000, d.lo, 'lo'), hi: num(rec.hi, 0, 2000, d.hi, 'hi'), headroom: num(rec.headroom, 0, 6000, d.headroom, 'headroom'),
    fin: { floor: numIn('fin')(fi.floor, 0, 300, 0, 'floor'), tread: numIn('fin')(fi.tread, 0, 200, 0, 'tread'), landing: numIn('fin')(fi.landing, 0, 300, 0, 'landing') },
    sides: rec.sides === 1 || rec.sides === '1' ? 1 : 2, stringer: text(rec.stringer, d.stringer), toes: pick(['out', 'in'], rec.toes, d.toes), bend: pick(['beam', 'run'], rec.bend, d.bend), joint: pick(['miter', 'butt'], rec.joint, d.joint),
    up: num(rec.up, 0, 300, d.up, 'up'), fit: num(rec.fit, 0, 60, d.fit, 'fit'),
    tread: {
      kind, t: nt(tr.t, 2, 40, d.tread.t, 't'), nosing: nt(tr.nosing, 0, 100, d.tread.nosing, 'nosing'), fold: nt(tr.fold, 20, 120, d.tread.fold, 'fold'),
      riser: kind === 'grating' ? 'open' : pick(['open', 'closed'], tr.riser, d.tread.riser), carry: kind === 'grating' && carry === 'weld' ? 'angle' : carry, angle: text(tr.angle, d.tread.angle),
      bolt: nt(tr.bolt, 6, 24, d.tread.bolt, 'bolt'), endH: nt(tr.endH, 30, 200, d.tread.endH, 'endH'), fill: nt(tr.fill, 20, 150, d.tread.fill, 'fill'), density: nt(tr.density, 300, 3000, d.tread.density, 'density'),
      barDepth: nt(tr.barDepth, 15, 80, d.tread.barDepth, 'barDepth'), barT: nt(tr.barT, 2, 12, d.tread.barT, 'barT'), barPitch: nt(tr.barPitch, 15, 80, d.tread.barPitch, 'barPitch'), stub: text(tr.stub, d.tread.stub),
    },
    land: {
      deck: pick(DECKS, la.deck, kind === 'grating' ? 'grating' : kind === 'pan' ? 'pan' : 'plate'), t: nl(la.t, 3, 40, d.land.t, 't'), beam: text(la.beam, d.land.beam), stiff: text(la.stiff, d.land.stiff),
      stiffAt: nl(la.stiffAt, 150, 2500, d.land.stiffAt, 'stiffAt'), fill: nl(la.fill, 20, 200, d.land.fill, 'fill'), panel: nl(la.panel, 300, 6000, d.land.panel, 'panel'),
    },
    hold: hold(obj(rec.hold), d.hold, true),
  };
  if (rec.lv === true) out.lv = true;   // its heights came from the model's levels: said when they no longer fit (stair-room.js)
  const lands = {};
  for (const [id, v] of Object.entries(obj(rec.lands)).slice(0, 200)) if (LAND_ID.test(id)) { const h = hold(obj(v), d.hold, false); if (Object.keys(h).length) lands[id] = h; }
  if (Object.keys(lands).length) out.lands = lands;
  if (op && typeof op === 'object') {   // a rectangle in the stair's own axes: from `a` along the climb and `c` to the left of the first flight's center line
    const no = numIn('opening');
    out.opening = { a: no(op.a, -1e5, 1e5, 0, 'a'), c: no(op.c, -1e5, 1e5, 0, 'c'), l: no(op.l, 300, 1e5, 4000, 'l'), w: no(op.w, 300, 1e5, 2500, 'w'), slab: no(op.slab, 0, 2000, 150, 'slab'), edge: no(op.edge, 0, 500, 13, 'edge'), shaft: !!op.shaft };
  }
  for (const m of MORE) if (m.clean && rec[m.key] !== undefined) { const v = m.clean(rec[m.key], out); if (v !== undefined) out[m.key] = v; }
  if (Number.isInteger(rec.no) && rec.no > 0 && rec.no < 10000) out.no = rec.no;   // its number among the stairs: 'ST-<no>'
  return out;
}

export const landOf = (rec, id) => ({ ...rec.hold, ...(rec.lands?.[id] || {}) });

/** What changes in a stair seen in a mirror whose line runs along its climb: the turns, what is said of left and right. */
export function mirror2(rec) {
  const side = (h) => (h.side === 'left' ? { ...h, side: 'right' } : h.side === 'right' ? { ...h, side: 'left' } : h), out = { hand: -rec.hand };
  if (rec.storeys.some((s) => s.hand)) out.storeys = rec.storeys.map((s) => (s.hand ? { ...s, hand: -s.hand } : s));
  out.hold = side(rec.hold);
  if (rec.lands) out.lands = Object.fromEntries(Object.entries(rec.lands).map(([k, h]) => [k, side(h)]));
  if (rec.opening) out.opening = { ...rec.opening, c: -rec.opening.c - rec.opening.w };
  for (const m of MORE) if (m.mirror && rec[m.key] !== undefined) out[m.key] = m.mirror(rec[m.key]);
  return out;
}

export const sectionsOf2 = (rec) => [...new Set([rec.stringer, rec.tread?.angle, rec.tread?.stub, rec.land?.beam, rec.land?.stiff, ...jointSections(rec), ...[rec.hold, ...Object.values(rec.lands || {})].flatMap((h) => [h?.post, h?.braceSec, h?.hanger, h?.bracket]), ...railSections(rec.rail)].filter(Boolean).map(String))];
