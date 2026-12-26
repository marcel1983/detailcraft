/* SPDX-License-Identifier: Apache-2.0 */
/**
 * tank-anchor.js — the anchor rods and chairs somebody asks for in a tank: what is kept of them in its record (tank-rec.js, file version 43), what the calculation gets (tank/anchor.js), where they stand round the shell, and
 * their boxes in the form. No DOM.
 *
 *   rec.chairs { n, at, d, grade, ca, proj, embed, grout, end, thread, threadIn, by, doc, pull, as, dT, mat, e, a, b, c, g, h, j, k, w, wt }      only when a tank has them
 *       n         how many      at: the angle of the first one, from 0° of the tank      d: diameter of the rod, one of RODS      null in any of these and of the sizes: worked out
 *       grade     of the rods      ca: what corrosion may take off their diameter      proj: how far they stand over the top plate      embed, grout: in the concrete, and between it and the bottom; null: nobody said it
 *       end       'plate' | 'nut' | 'hook' | null: how the rod is held in the concrete      by, doc: who gave the rods and in which document
 *       thread, threadIn  how long the thread is at the top of the rod and at its end in the concrete; null: nobody said it
 *       pull, as  kN on each rod when somebody gives it, and what of ('quake' | 'wind'); null: what the calculation finds      dT: °C between the coldest and the hottest, for how the bottom grows
 *       mat       steel of the chair      e: from the shell to the rod      a, b, c: top plate, along the shell, out from it, thick      g: between the side plates      h: height of the chair      j, k: side plate, thick, and wide at its foot      w, wt: fillet to the shell and the bottom, and of the top plate on the sides
 *   cleanChairs(raw, { num, word, text, steel, no }) → the same, strictly      usesTankAnchor(state) → does a tank have them, or a rod with its nuts in the model
 *   chairsFor(rec, { D, ts, set, calc, profileOf }) → tank/anchor.js planChairs      loadsWith(rec, wind, quake, n) → what the wind and the earthquake get to know of them
 *   turnFor(n, seams, r, half) → { at, clear } degrees, and mm from the edge of the nearest chair to the nearest seam      seamsAt(stats, dir, r) → { shell, base } the angles of the seams under and behind the chairs
 *   offerChairs(calc) → the values that the button puts in, or null      openChairs(rec) · closeChairs(draft, num)
 */
import { GRADES, RODS, rodOf, planChairs } from './tank/anchor.js';
import { yieldLow } from './tank/wind.js';
import { PSI, yieldOf } from './tank/values.js';
import { materialOf } from './aisc/materials.js';
import { ringLegs } from './tank-settle.js';

export const CHAIR_GRADES = Object.keys(GRADES), CHAIR_ENDS = ['plate', 'nut', 'hook'], CHAIR_AS = ['quake', 'wind'];
export const CHAIR_DEFAULTS = Object.freeze({ n: null, at: null, d: null, grade: 'F1554 Gr 36', ca: null, proj: null, embed: null, grout: null, end: null, thread: null, threadIn: null, by: '', doc: '', pull: null, as: 'quake', dT: null, mat: 'A36', e: null, a: null, b: null, c: null, g: null, h: null, j: null, k: null, w: null, wt: null });
export const CHAIR_RANGE = Object.freeze({ n: [3, 200], at: [-360, 360], d: [20, 80], ca: [0, 12], proj: [30, 500], embed: [50, 4000], grout: [0, 200], thread: [20, 4000], threadIn: [20, 4000], pull: [0.1, 5000], dT: [0, 300], e: [30, 500], a: [60, 800], b: [60, 800], c: [6, 80], g: [30, 300], h: [100, 1500], j: [6, 60], k: [15, 400], w: [3, 25], wt: [3, 25] });
/** The rods as the form lists them: 'i1-1/4' or 'm30'. */
const nameOf = (q) => (q.sys === 'us' ? 'i' + q.name : q.name.toLowerCase());
export const ROD_NAMES = RODS.map(nameOf);
export const usesTankAnchor = (state) => (state.gens || []).some((g) => g.kind === 'tank' && g.rec?.chairs !== undefined) || (state.bolts || []).some((b) => b.proj !== undefined);

/** For a file that an earlier version reads: the rods without their nuts, which it does not know (older-copy.js) → { state, n } or null when there is none. */
export function withoutRodTops(state) {
  let n = 0; const bolts = (state.bolts || []).map((b) => { if (b.proj === undefined) return b; n++; const { proj, onPlate, lock, ...q } = b; return q; }); return n ? { state: { ...state, bolts }, n } : null;
}

export function cleanChairs(q, { num, word, text, steel, no }) {
  const out = {}; for (const k of Object.keys(CHAIR_DEFAULTS)) if (CHAIR_RANGE[k]) out[k] = num(q[k], CHAIR_RANGE[k], null);
  if ((out.n !== null && !Number.isInteger(out.n)) || (out.d !== null && !rodOf(out.d))) return no(null); if (out.d !== null) out.d = Math.round(rodOf(out.d).d * 1e4) / 1e4;
  Object.assign(out, { grade: word(q.grade, CHAIR_GRADES, CHAIR_DEFAULTS.grade), end: word(q.end, CHAIR_ENDS, null), as: word(q.as, CHAIR_AS, 'quake'), by: text(q.by), doc: text(q.doc), mat: steel(q.mat, CHAIR_DEFAULTS.mat) });
  return Object.fromEntries(Object.keys(CHAIR_DEFAULTS).map((k) => [k, out[k]]));
}

/** The wind and the earthquake of a tank with chairs: it is anchored, by as many rods as it has. */
export const loadsWith = (rec, w, n = rec.chairs?.n ?? null) => (w && rec.chairs ? { ...w, ...(w.anch !== undefined ? { anch: 'yes' } : {}), n: n ?? w.n, made: true } : w);

/** The yield of a plate of the chairs, MPa: they hold no liquid, so a steel that the standard of the tank does not list may still be known, of AISC (at its thickest here) or of EN; null: not known. */
const THICK = 80;
export function chairYield(mat, v) { const f = yieldLow(mat, v) ?? null; if (f !== null) return v.units === 'us' ? f * PSI : f; const q = materialOf(mat, { product: 'plate', thickness: THICK }); if (q.ok) return q.fy; const s = yieldOf(mat, THICK, v); return s === null ? null : v.units === 'us' ? s * PSI : s; }

const SEAM = 75, UNDER = 40;
export function chairsFor(rec, { D, ts, set, calc, profileOf }) {
  const v = calc?.v, mpa = (F) => (F === null ? null : v.units === 'us' ? F * PSI : F), F = v ? yieldLow(rec.courses[0].mat, v) : null, R = set.ring, Ro = D / 2 + ts[0] / 2, ca = rec.liquid.ca ?? 0, // of a wind that holds the tank down there is no pull; of one, or of an earthquake, that could not be worked out to its end nothing is known
    U = (w) => (!w || w.why.length ? null : w.free ? 0 : w.anchors?.U ?? null), blow = calc?.wind, ring = rec.rings && ringLegs(profileOf(rec.rings.sec));
  const top = rec.courses[0].h - SEAM, most = ring ? Math.min(top, rec.rings.at[0] - ring.a - UNDER - (rec.chairs.proj ?? 100)) : top;   // clear of the level seam over it, and of a ring with the rod under it
  return planChairs({ sys: rec.units, code: rec.code, shop: rec.method === 'shop', D, t1: ts[0], CA: rec.courses[0].ca ?? ca, m: R ? R.t : set.bottom.t, mCA: rec.bottom.ca ?? ca, Fty: mpa(F), beyond: (R ? R.Ro : set.bottom.R) - Ro, fillet: set.foot.out, most, U: { quake: U(calc?.quake), wind: blow && !blow.why.length && !blow.anchors?.asked ? (blow.over?.ok ? 0 : null) : U(blow) }, asked: { quake: !!rec.quake, wind: !!rec.wind }, Fch: v ? chairYield(rec.chairs.mat, v) : null, C: rec.chairs });
}

const D2R = Math.PI / 180, mod = (a, m) => ((a % m) + m) % m;
export function seamsAt(stats, dir, r) {
  const shell = Array.from({ length: stats.n }, (_, j) => mod(stats.turn(0) + j * stats.step, 360)), base = [];
  if (stats.ring) for (let j = 0; j < stats.ring.n; j++) base.push(mod(stats.ring.turn + j * 360 / stats.ring.n, 360));
  else for (const [i, q] of (stats.bottom?.at || []).entries()) {   // the rows of the bottom where they run out under the chairs
    const next = stats.bottom.at[i + 1], put = (x, y) => base.push(mod(Math.atan2(y, x) / D2R + dir, 360)); if (next) { const y = (q.y1 + next.y0) / 2, x = Math.sqrt(Math.max(0, r * r - y * y)); put(x, y); put(-x, y); }
    for (const x of q.xs) { const y = Math.sqrt(Math.max(0, r * r - x * x)); if (y > q.y0 && y < q.y1) put(x, y); if (-y > q.y0 && -y < q.y1) put(x, -y); }
  }
  return { shell, base };
}
export function turnFor(n, seams, r, half, typed = null) {
  const step = 360 / n, near = (at) => Math.min(...seams.map((s) => { const d = mod(s - at, step); return Math.min(d, step - d); })) * D2R * r - half, all = seams.length ? near : () => Infinity;
  if (typed !== null) return { at: typed, clear: all(typed) }; let best = { at: 0, clear: all(0) }; if (best.clear >= SEAM) return best;
  // the fewest odd angles: whole steps of 5 degrees first, then of one, then of a quarter
  for (const by of [5, 1, 0.25]) { let top = null; for (let a = 0; a < step - 1e-9; a += by) { const c = all(a); if (!top || c > top.clear + 0.5) top = { at: a, clear: c }; } if (top.clear > best.clear) best = top; if (best.clear >= SEAM) return best; }
  return best;
}
export const SEAM_CLEAR = SEAM;

// ---- the form ----
/** What the button of the form puts in when the calculation says that the tank needs anchors and it has none. */
export const offerChairs = (res, rec) => { const need = (w) => !!w && !w.why.length && ((w.over?.why && w.over.why !== 'asked') || w.anchors?.asked); return res && rec && !rec.chairs && rec.bottom && (need(res.quake) || need(res.wind)) ? { 'chairs.on': 'yes' } : null; };
export function openChairs(rec) { const c = rec.chairs || CHAIR_DEFAULTS, out = { 'chairs.on': rec.chairs ? 'yes' : 'no' }; for (const k of Object.keys(CHAIR_DEFAULTS)) out['chairs.' + k] = c[k]; out['chairs.d'] = c.d === null ? 'auto' : nameOf(rodOf(c.d)); out['chairs.end'] = c.end ?? 'unsaid'; return out; }
export function closeChairs(d, num) {
  if (d['chairs.on'] !== 'yes') return null; const out = {}; for (const k of Object.keys(CHAIR_DEFAULTS)) out[k] = num(d['chairs.' + k]); const q = RODS.find((r) => nameOf(r) === d['chairs.d']); out.d = q ? q.d : null; if (out.end === 'unsaid') out.end = null; if (out.pull === null) out.as = 'quake'; return out;
}
