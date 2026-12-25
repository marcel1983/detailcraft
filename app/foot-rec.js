/* SPDX-License-Identifier: Apache-2.0 */
/**
 * foot-rec.js — what a footing can have beside its bottom mat and its starter bars (rebar.js): pedestals, a top mat, starters of further columns and
 * mats lapped by the stock length. The record, read strictly, and what stands where on it. No DOM. mm, MPa.
 *
 *   footing.lap    { stock, len }                 the mats' bars cut to the stock length and lapped; len: the lap, 0 = worked out (foot-more.js)
 *   footing.upper  { barX, sX, barY, sY }         the top mat; cover and end hooks as the bottom mat
 *   footing.more   [{ x, y, bar, nx, ny, sx, sy, projection, hook }]        starters of further columns
 *   footing.peds   [{ x, y, w (along L), d (along B), h, cover (to the ties), long { bar, nw, nd (corners counted on both sides), join, lap },
 *                     ties { bar, hook, s, top, low, cross, above?, inner? }, innerDropped? }]
 *                    join 'one': its bars stand on the mat in one piece · 'lap': starters of the same number and size, lapped above the footing
 *                    top: how many ties within 125 mm of the top (for anchor rods) · low: how many go on down into the footing · cross: crossties
 *                    above: true: the lowest tie inside the footing stands over the bends of the bars (foot-more.js); a pedestal made now has it, one from before
 *                    keeps its ties where they were drawn
 *                    inner: which of the bars between the corners are tied and how (rc/inner-ties.js); with it cross is true, and inner rules
 *   footing.band   true: the short bars of a rectangular footing closer together in a band under the column (foot-rows.js)
 *   footing.fy     yield stress of the bars, for the lap lengths; written with any of these
 *   Places are from the footing's middle in its own axes: x along L, y along B. Each key is there only when it is used, so other footings are stored as before.
 *
 *   cleanMore(f, bars) → { ok, out: { … } } | { ok: false, error }          the keys above, checked
 *   usesMore(f), usesFootings(state) → boolean                              has a footing any of it (model.js writes the file version by it)
 *   usesAbove(state) → boolean                                              has a pedestal ties.above (a file version of its own)
 *   seatAt(f, x, y) → { x, y, L, B, rotation, top, depth, cover, ped, i }   what stands under a point of the plan: a pedestal, else the footing itself (ped null)
 *   spotOf(f, x, y) → [x, y]        a place in the footing's axes, on the plan        inFoot(f, x, y) → [x, y]    the other way
 *   topOf(f)                        the highest concrete of a footing
 *   concreteOf(text)                { fc, said } of a concrete written as '4000 psi', '4,000 psi', '28 MPa', '28,5 MPa', '210 kg/cm2' or 'C30/37', or null
 *   mpaOf(text)                     f'c as the laps of a footing's bars read it: figures without separators only, or null
 *   mirrored(f) → { peds?, more? }  the places as they are in a footing seen in a mirror
 *   placesForm(f) → [ … ]           what a footing's mark is told by (kept-marks.js), the same for one turned half round
 */
import { t } from './i18n.js';
import { cleanInner, flipInner } from './rc/inner-ties.js';

export const MAX_PEDS = 12, MAX_MORE = 12, STOCK = 12000, FY = 420;
export const PED_DEFAULTS = Object.freeze({
  x: 0, y: 0, w: 500, d: 500, h: 600, cover: 50,
  long: Object.freeze({ bar: '#6', nw: 3, nd: 3, join: 'one', lap: 0 }),
  ties: Object.freeze({ bar: '#4', hook: 135, s: 250, top: 2, low: 2, cross: true }),
});
export const LAP_DEFAULTS = Object.freeze({ stock: STOCK, len: 0 });

/** A footing's concrete as { fc: f'c in MPa, said: the words that say it } or null: '4000 psi', '4,000 psi', '28 MPa', '28,5 MPa', '210 kg/cm²' (kgf: 0.0980665 MPa), 'C30/37' (the cylinder's). psi: thousands may be apart; MPa and kg/cm²: a comma is a decimal. */
export function concreteOf(text) {
  const s = String(text || ''); let m = /(?<!\d|\d[.,])(?:(\d{1,3}(?:[.,'’ \u00a0\u202f]\d{3})+)(?:[.,](\d+))?|(\d+)(?:[.,](\d+))?)\s*psi/i.exec(s);
  if (m) return { fc: Number((m[1] ? m[1].replace(/\D/g, '') : m[3]) + '.' + (m[2] || m[4] || '0')) * 0.00689476, said: m[0] };
  m = /C\s*(\d+)\s*\/\s*\d+/i.exec(s); if (m) return { fc: Number(m[1]), said: m[0] };
  m = /(?<!\d|\d[.,])(\d+)(?:[.,](\d+))?\s*MPa/i.exec(s); if (m) return { fc: Number(m[1] + '.' + (m[2] || '0')), said: m[0] };
  m = /(?<!\d|\d[.,])(\d+)(?:[.,](\d+))?\s*kgf?\s*\/\s*cm\s*(?:\^?\s*2|²)/i.exec(s); return m ? { fc: Number(m[1] + '.' + (m[2] || '0')) * 0.0980665, said: m[0] } : null;
}
/** The same for the laps of a footing's bars, without separators: '4,500 psi' is read as 500 and '210 kg/cm2' as nothing. It stays so, as sheets that are out were drawn with it; the footing says so (foot-check.js). */
export function mpaOf(text) { const s = String(text || ''); let m = /(\d+(?:\.\d+)?)\s*psi/i.exec(s); if (m) return Number(m[1]) * 0.00689476; m = /C\s*(\d+)\s*\/\s*\d+/i.exec(s) || /(\d+(?:\.\d+)?)\s*MPa/i.exec(s); return m ? Number(m[1]) : null; }

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v + 0 : null);
const whole = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v + 0 : null);
const some = (o) => Object.values(o).some((v) => v === null);
const bad = (key, v) => ({ ok: false, error: t(key, v) });

function cleanPed(p, bars) {
  if (!p || typeof p !== 'object') return null;
  const l = p.long || {}, q = p.ties || {};
  const long = { bar: bars.has(l.bar) ? l.bar : null, nw: whole(l.nw, 2, 20), nd: whole(l.nd, 2, 20), join: l.join === 'one' || l.join === 'lap' ? l.join : null, lap: l.lap === 0 ? 0 : num(l.lap, 100, 5000) };
  const ties = { bar: bars.has(q.bar) ? q.bar : null, hook: q.hook === 90 || q.hook === 135 ? q.hook : null, s: num(q.s, 40, 1000), top: whole(q.top, 0, 6), low: whole(q.low, 0, 10), cross: typeof q.cross === 'boolean' ? q.cross : null };
  const out = { x: num(p.x, -25000, 25000), y: num(p.y, -25000, 25000), w: num(p.w, 150, 10000), d: num(p.d, 150, 10000), h: num(p.h, 100, 20000), cover: num(p.cover, 20, 150), long, ties };
  if (q.above !== undefined && typeof q.above !== 'boolean') return null;
  if (some(out) || some(long) || some(ties)) return null;
  if (q.above) ties.above = true;
  const held = cleanInner(q.inner, long.nw, long.nd, p.innerDropped);
  if (held.inner) { ties.inner = held.inner; ties.cross = true; } if (held.dropped) out.innerDropped = held.dropped;
  return out;
}
/** A pedestal whose bars are counted from the other end: of the width (w), of the depth (d). */
const counted = (p, w, d) => (p.ties?.inner ? { ...p, ties: { ...p.ties, inner: flipInner(p.ties.inner, p.long.nw, p.long.nd, w, d) } } : p);
function cleanStarter(s, bars) {
  if (!s || typeof s !== 'object') return null;
  const out = { x: num(s.x, -25000, 25000), y: num(s.y, -25000, 25000), bar: bars.has(s.bar) ? s.bar : null, nx: whole(s.nx, 1, 20), ny: whole(s.ny, 1, 20), sx: num(s.sx, 50, 5000), sy: num(s.sy, 50, 5000), projection: num(s.projection, 0, 5000), hook: typeof s.hook === 'boolean' ? s.hook : null };
  return some(out) ? null : out;
}

export function cleanMore(f, bars) {
  const out = {};
  if (f.lap !== undefined && f.lap !== null) {
    const lap = { stock: num(f.lap?.stock, 3000, 24000), len: f.lap?.len === 0 ? 0 : num(f.lap?.len, 100, 5000) };
    if (some(lap)) return bad('foot.err.lap');
    out.lap = lap;
  }
  if (f.upper !== undefined && f.upper !== null) {
    const u = f.upper, up = { barX: bars.has(u?.barX) ? u.barX : null, sX: num(u?.sX, 50, 1000), barY: bars.has(u?.barY) ? u.barY : null, sY: num(u?.sY, 50, 1000) };
    if (some(up)) return bad('foot.err.upper');
    out.upper = up;
  }
  for (const [k, max, clean, err] of [['more', MAX_MORE, cleanStarter, 'foot.err.more'], ['peds', MAX_PEDS, cleanPed, 'foot.err.ped']]) {
    if (f[k] === undefined || f[k] === null) continue;
    if (!Array.isArray(f[k]) || f[k].length > max) return bad(err, { n: 1, max });
    const list = f[k].map((x) => clean(x, bars)), i = list.indexOf(null);
    if (i >= 0) return bad(err, { n: i + 1, max });
    if (list.length) out[k] = list;
  }
  if (f.band !== undefined && f.band !== null && f.band !== false) { if (f.band !== true) return bad('foot.err.band'); out.band = true; }
  if (Object.keys(out).length) { out.fy = f.fy === undefined ? FY : num(f.fy, 200, 700); if (out.fy === null) return bad('foot.err.fy'); }
  return { ok: true, out };
}

export const usesMore = (f) => !!(f.lap || f.upper || f.more || f.peds || f.band);
export const usesFootings = (s) => (s.footings || []).some(usesMore), usesAbove = (s) => (s.footings || []).some((f) => f.peds?.some((p) => p.ties.above));

const axes = (f) => { const r = (f.rotation || 0) * Math.PI / 180; return [Math.cos(r), Math.sin(r)]; };
export const spotOf = (f, x, y) => { const [c, s] = axes(f); return [f.x + c * x - s * y, f.y + s * x + c * y]; };
export const inFoot = (f, X, Y) => { const [c, s] = axes(f), dx = X - f.x, dy = Y - f.y; return [dx * c + dy * s, -dx * s + dy * c]; };
export const topOf = (f) => f.top + Math.max(0, ...(f.peds || []).map((p) => p.h));
/** A pedestal as something a plate stands on: its middle on the plan, its size along the footing's axes, its top. */
export function pedSeat(f, i) { const p = f.peds[i], [x, y] = spotOf(f, p.x, p.y); return { x, y, L: p.w, B: p.d, rotation: f.rotation || 0, top: f.top + p.h, depth: p.h + f.H, cover: p.cover, ped: p, i }; }
export function seatAt(f, X, Y) {
  const [a, b] = inFoot(f, X, Y), i = (f.peds || []).findIndex((p) => Math.abs(a - p.x) <= p.w / 2 + 1e-6 && Math.abs(b - p.y) <= p.d / 2 + 1e-6);
  return i < 0 ? { x: f.x, y: f.y, L: f.L, B: f.B, rotation: f.rotation || 0, top: f.top, depth: f.H, cover: f.mat.cover, ped: null, i } : pedSeat(f, i);
}

export const mirrored = (f) => Object.fromEntries(['peds', 'more'].filter((k) => f[k]).map((k) => [k, f[k].map((p) => ({ ...counted(p, false, true), y: -p.y + 0 }))]));

/** Bars are the same whichever way they were typed: the places are put in order, and of the two ways a footing can lie, turned half round, the first is taken. */
export function placesForm(f) {
  if (!usesMore(f)) return [];
  const r = (v) => Math.round(v * 10) / 10 + 0, one = (sg) => JSON.stringify(['peds', 'more'].map((k) => (f[k] || []).map(({ innerDropped, ...p }) => JSON.stringify({ ...counted(p, sg < 0, sg < 0), x: r(sg * p.x), y: r(sg * p.y) })).sort()));
  return [f.lap || 0, f.upper || 0, f.fy, [one(1), one(-1)].sort()[0], ...(f.band ? ['band'] : [])];
}
