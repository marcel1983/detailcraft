/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — geometry and codes only; cover-words.js words them */
/**
 * cover/trims.js — the bent pieces that close the edges of roofs and walls: ridge caps, eave drips, rakes, valleys, corners, base drips, and those of doors and windows. What they look like, their records, and how many a length needs. Pure: no DOM. Millimetres, degrees.
 *
 *   Of a surface (cover-rec.js), absent when it is empty:
 *     trims      [{ edge, trim, size?, hem?, t?, label?, finish?, colour?, stock?, lap?, every?, rows?, screw?, close? }]      one for an edge; only what a person decided
 *       edge     one of EDGE_KEYS (edges.js says which edges a surface has now)        trim    a key of TRIMS · the id of one of state.trimShapes · 'none': nothing goes there, and nothing is proposed
 *       size     [mm, …] the lengths of its legs, as many as it has; only for one of TRIMS        hem    [start, end], what is folded back at its two sides
 *       t, label, finish, colour     its own sheet; absent: as the surface        stock, lap    how long a piece is, and how much two lie over each other
 *       every, rows, screw           its screws: how far apart, in how many rows, their name        close    'in' | 'out' | 'none': the foam closures
 *   Of the project, absent when it is empty; file version 69 when one of the two is there:
 *     trimShapes [{ id 'l<n>', name, legs, follow?, seat?, back?, source? }]        legs: legs.js        follow: the turn before this leg (2 or more) is the one of the edge, and the legs after it swing along        seat 'under': it goes under the sheets        back true: its painted side is the lower one
 *
 *   TRIMS          key → { uses, legs(a, d), follow?, seat, rib?, back?, asked? }        a: the turn of the edge        d: how high the ribs are        rib: pressed with the ribs of the sheet, so it has no legs here        back: its painted side is the lower one, and not, as of the others, the upper        asked: never the first choice for its use. A level valley would hold the water that runs to it, so trim-build.js looks at its fall
 *   trimsFor(use, own) → [key]      those for such an edge (edges.js `use`), the one that is proposed first, and the own ones last        proposalFor(use) → key | null
 *   legsOf(rec, turn, d, own) → { legs, flat, hem: [a, b], why? } | null        null: without legs, or its own trim is not there        why: what checkLegs says of them at this angle
 *   seatOf(key, own) → 'over' | 'under'        backOf(key, own) → is its painted side the lower one: of one of the table and of an own one alike
 *   piecesOf(len, { stock, lap }) → n
 *   checkTrim(raw) → { r: record | null, bad: [{ why, field?, min?, max? }] }        untrusted. What is not right is left out and named in `bad`        checkTrims(raw) → [record], in the order given
 *   lostTrims(raw) → how many of them checkTrims leaves out or keeps only in part, for who opens a file
 *   checkTrimShape(raw) → { ok, s } | { why, vars }        cleanTrimShape(raw) → s | null        usesTrims(state)        trimShapesUsed(covers, own)
 *
 * THE SECTION. The first leg lies on the surface and goes towards its edge; up is out of the sheet. Lengths are along the middle of the thickness, from corner to corner, and nothing is taken off for the bends (legs.js says what that is worth).
 * A hem is not a leg, for it lies flat on the one beside it: it only makes the strip wider.
 *
 * WHAT IS SURE. Two papers that anybody can read agree on a lap of 50 and on screws 305 apart along a rake. They agree on no length of a leg, so all of them are a proposal, and so is the length of a piece.
 */
import { checkLegs, flatWidth } from './legs.js';
import { lineText, STEEL } from './shapes.js';

export const TRIM = Object.freeze({ stock: 3050, lap: 50, rake: 305, hemMax: 50, most: 200, legs: 24, name: 40, source: 200 });
export const TRIM_RANGE = Object.freeze({ size: [0.5, 5000], hem: [0, TRIM.hemMax], t: [0.1, 10], stock: [300, 12000], lap: [0, 500], every: [10, 5000], rows: [0, 10] });
export const EDGE_KEYS = Object.freeze(['ridge', 'eave', 'valley', 'high', 'left', 'right', 'wall.eave', 'wall.high', 'wall.left', 'wall.right', 'base', 'top', 'corner.left', 'corner.right', 'inside.left', 'inside.right', 'head', 'jamb', 'sill']);
export const edgeOk = (k) => EDGE_KEYS.includes(k);
export const mirrorEdge = (k) => String(k).replace(/(^|\.)(left|right)$/, (_, p, s) => p + (s === 'left' ? 'right' : 'left'));

const kick = (a) => [12, 45 - a], of = (uses, legs, more) => Object.freeze({ uses: Object.freeze(uses), legs, seat: 'over', ...more });
export const TRIMS = Object.freeze({
  cap: of(['ridge'], (a) => [[225, 0], [225, -a]], { follow: 2 }),
  capRib: of(['ridge'], null, { rib: true }),
  high: of(['high'], (a) => [[125, 0], [125, -a], kick(a)], { follow: 2 }),
  drip: of(['eave'], (a) => [[75, 0], [60, -a], kick(a)], { follow: 2, seat: 'under' }),
  rake: of(['rake'], (a) => [[100, 0], [100, -a], kick(a)], { follow: 2 }),
  joint: of(['wall'], (a) => [[150, 0], [100, a]], { follow: 2 }),
  corner: of(['corner'], (a) => [[100, 0], [100, -a]], { follow: 2 }),
  inner: of(['inside'], (a) => [[100, 0], [100, a]], { follow: 2 }),
  valley: of(['valley'], (a) => [[250, 0], [250, a]], { follow: 2, seat: 'under', asked: true }),   // under the sheets of both slopes
  base: of(['base'], () => [[50, 0], [40, 75], [15, 0]], { seat: 'under' }),
  top: of(['top'], () => [[60, 0], [100, -90], [60, 180]]),
  end: of(['end'], () => [[60, 0], [60, -90]]),
  head: of(['head'], () => [[50, 0], [100, -90]]),
  jamb: of(['jamb'], () => [[50, 0], [100, -90]]),
  sill: of(['sill'], () => [[50, 0], [100, -80], [12, -35]]),
  jstart: of(['base', 'head', 'jamb', 'end'], (a, d) => [[50, 0], [d + 3, 90], [20, 180]], { seat: 'under', back: true }),   // the sheets begin in it, so what is seen of it is its other side
});
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), r3 = (v) => Math.round(v * 1000) / 1000 + 0, isOwn = (v) => typeof v === 'string' && /^l\d{1,16}$/.test(v), no = (why, vars = {}) => ({ why, vars }), legsIn = (k) => TRIMS[k].legs?.(90, 0).length || 0;

export const proposalFor = (use) => Object.keys(TRIMS).find((k) => TRIMS[k].uses.includes(use) && !TRIMS[k].asked) || null;   // the first of the table
export const trimsFor = (use, own = []) => { const l = Object.keys(TRIMS).filter((k) => TRIMS[k].uses.includes(use)); return l.length ? [...l, ...(own || []).map((q) => q.id)] : []; };
export const ownTrim = (key, own = []) => (isOwn(key) && (own || []).find((q) => q.id === key)) || null;
export const seatOf = (key, own = []) => (Object.hasOwn(TRIMS, key) ? TRIMS[key].seat : ownTrim(key, own)?.seat || 'over');
export const backOf = (key, own = []) => !!(Object.hasOwn(TRIMS, key) ? TRIMS[key].back : ownTrim(key, own)?.back);

export function legsOf(rec, turn, d = 0, own = []) {
  let legs; const mine = ownTrim(rec.trim, own), hem = rec.hem ? [...rec.hem] : [0, 0];
  if (mine) { const f = mine.follow - 1, was = f > 0 ? swing(mine.legs[f][1] - mine.legs[f - 1][1]) : 0, by = f > 0 ? (was > 0 ? turn : -turn) - was : 0; legs = mine.legs.map(([l, a], i) => [l, f > 0 && i >= f ? a + by : a]); }   // it turns to the side it was drawn to
  else { const T = Object.hasOwn(TRIMS, rec.trim) ? TRIMS[rec.trim] : null; if (!T?.legs) return null; legs = T.legs(turn, d).map(([l, a], i) => [rec.size?.length === legsIn(rec.trim) ? rec.size[i] : l, a]); }
  const r = checkLegs(legs); legs = r.ok ? r.legs : legs.map(([l, a]) => [r3(l), r3(swing(a))]); return { legs, flat: r3(flatWidth(legs) + hem[0] + hem[1]), hem, ...(r.ok ? {} : { why: r.why }) };
}
const swing = (a) => { const v = ((a % 360) + 360) % 360; return v > 180 ? v - 360 : v; };

export const piecesOf = (len, { stock = TRIM.stock, lap = TRIM.lap } = {}) => Math.max(1, Math.ceil((len - lap) / (stock - lap) - 1e-6));   // the first is a whole one, each of the others brings what it has beside its lap
/** kg of one metre, or null: nobody said how thick it is. */
export const trimMetre = (flat, t) => (isNum(flat) && isNum(t) ? flat / 1000 * t * STEEL : null);

// ---------------------------------------------------------------- checks

export function checkTrim(x) {
  const bad = [], out = (why) => ({ r: null, bad: [{ why }] }); if (!isObj(x) || !edgeOk(x.edge)) return out('edge'); if (x.trim === 'none') return { r: { edge: x.edge, trim: 'none' }, bad };
  const known = typeof x.trim === 'string' && Object.hasOwn(TRIMS, x.trim); if (!known && !isOwn(x.trim)) return out('trim');
  const given = (k) => x[k] !== undefined && x[k] !== null && x[k] !== '', fits = (v, [min, max]) => isNum(v) && v >= min && v <= max, wrong = (field) => { const [min, max] = TRIM_RANGE[field]; bad.push({ why: 'range', field, min, max }); return {}; };
  const num = (k) => (!given(k) ? {} : fits(x[k], TRIM_RANGE[k]) && (k !== 'rows' || Number.isInteger(x[k])) ? { [k]: r3(x[k]) } : wrong(k)), list = (k, n) => (!given(k) ? {} : Array.isArray(x[k]) && n && x[k].length === n && [...x[k]].every((v) => fits(v, TRIM_RANGE[k])) ? { [k]: x[k].map(r3) } : wrong(k)), text = (k, most) => { const v = lineText(x[k], most); return v ? { [k]: v } : {}; };
  const r = { edge: x.edge, trim: x.trim, ...list('size', known ? legsIn(x.trim) : 0), ...list('hem', 2), ...num('t'), ...text('label', 12), ...text('finish', 40), ...text('colour', 40), ...num('stock'), ...num('lap'), ...num('every'), ...num('rows'), ...text('screw', 60), ...(['in', 'out', 'none'].includes(x.close) ? { close: x.close } : {}) };
  if (r.hem && !r.hem[0] && !r.hem[1]) delete r.hem;
  if ((r.lap ?? TRIM.lap) >= (r.stock ?? TRIM.stock) / 2) { bad.push({ why: 'lap' }); delete r.lap; }   // the shortest piece is 300, so the lap of everybody fits
  return { r, bad };
}
export function checkTrims(x) {
  const seen = new Set(), out = []; for (const q of Array.isArray(x) ? x.slice(0, 500) : []) { const { r } = checkTrim(q); if (r && !seen.has(r.edge)) { seen.add(r.edge); out.push(r); } } return out;
}
export function lostTrims(x) {
  if (x === undefined || x === null) return 0; if (!Array.isArray(x)) return 1; const seen = new Set(); let n = Math.max(0, x.length - 500);
  for (const q of x.slice(0, 500)) { const { r, bad } = checkTrim(q); if (!r || bad.length || seen.has(r.edge)) n++; if (r) seen.add(r.edge); } return n;
}
export function checkTrimShape(x) {
  if (!isObj(x)) return no('what'); const name = lineText(x.name, TRIM.name), source = lineText(x.source, TRIM.source); if (!name) return no('name'); if (Array.isArray(x.legs) && x.legs.length > TRIM.legs) return no('legs', { most: TRIM.legs });
  const r = checkLegs(x.legs); if (!r.ok) return no(r.why, r.why === 'legs' ? { most: TRIM.legs } : r.vars);
  return { ok: true, s: { name, legs: r.legs, ...(Number.isInteger(x.follow) && x.follow >= 2 && x.follow <= r.legs.length ? { follow: x.follow } : {}), ...(x.seat === 'under' ? { seat: 'under' } : {}), ...(x.back === true ? { back: true } : {}), ...(source ? { source } : {}) } };
}
export const cleanTrimShape = (x) => { const r = checkTrimShape(x); return r.ok ? r.s : null; };
export const usesTrims = (s) => !!(s?.trimShapes?.length || s?.covers?.some((w) => w.trims?.length));
export const trimShapesUsed = (covers, own = []) => { const ids = new Set(covers.flatMap((w) => (w.trims || []).map((q) => q.trim))); return (own || []).filter((q) => ids.has(q.id)); };