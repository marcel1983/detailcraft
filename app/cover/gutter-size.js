/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — formulas and codes only; cover-words.js words them */
/**
 * cover/gutter-size.js — an aid for who sizes a gutter and its downspouts for rain, step by step. Pure: no DOM. In millimetres, m², mm/h, cm² and L/s; beside each the same in the units of the papers it comes from (ft², in/h, in², gpm, in).
 *
 * IT IS AN AID. AN ENGINEER HAS TO REVIEW IT: who shows a result shows that sentence with it. It adds no margin of safety (NBS says that it is a matter of judgment). How hard it rains is typed by a person, with where that comes from; nothing here proposes it.
 *
 *   sizeGutter({ edge, form, w, front, back, foot, bottom, pipe, slope, bare, low, miss, downs: [{ len, area, valley, sides: [[len, area, valley]] }], rain }) → { ok, closed?, steps, need? }
 *       slope    of the roof in per cent        downs    what each downspout carries: metres of gutter, m² of roof seen from above, and the same of its two sides; area null: not known; valley: m², with its factor already, that come to it down a valley        bare    a part of it has no downspout        low    a part of it lies lower than its last downspout        miss    the sheets do not end over it        rain    of the record (drains.js)
 *       steps    [{ key, f, vars, value, unit, us: [value, unit] | null, ok?, src: [codes of papers] }]      f: its formula, in signs and no words
 *          'rain' mm/h · 'area' m² the roof of the downspout that carries most · 'factor' of the slope · 'valley' m² that come down a valley · 'more' m² that a person added · 'water' L/s · 'pipe' cm² it needs, vars { is, least, rules: 'rain' | 'least' } · 'fits' does the pipe fit the flat bottom, mm · 'gutter' mm of width it needs, vars { is, len, area, m? }
 *       closed   why there is no result: 'valley' 'high' 'norain' 'nosrc' 'per' nobody said how long the storm is · 'hour' it is one of an hour · 'steep' 'nodown' 'part' one part has no downspout 'low' its water would have to run up to its last one 'miss' the water does not fall into it 'share'
 *       need     { pipe: cm², w: mm }
 *   factorOf(per cent) → number | null: steeper than 12 in 12        flowOf(i, A) → L/s        pipeNeed(i, A) → cm²        halfNeed(i, A), boxNeed(i, A, L in m, m) → mm        pipeArea(pipe, less) → cm²        boxLike(s) → { w, deep } the box that counts for it
 *
 * WHERE IT COMES FROM. All of it can be read by anybody:
 *   NBS   nvlpubs.nist.gov/nistpubs/jres/12/jresv12n2p193_A2b.pdf, equations 15 (half round) and 16 (box); public domain        BER   bergerbp.com/wp-content/uploads/2022/07/propergutterdownspoutsizing.pdf        SMC   smartlycalculators.com/calculator/gutter-size-calculator
 *   GS    guttersupply.com, gutter sizing        EXC   exteriorcalc.com/guides/gutter-and-downspout-sizing        TOH   thisoldhouse.com/gutters/how-to-size-gutters-and-downspouts        FHB   finehomebuilding.com/?p=18495
 * In NBS 15 and 16 the width is in feet; BER and GS print inches for the half round, which does not agree with their own table.
 */
const FT2 = 0.09290304, IN = 25.4, FT = 304.8, IN2 = 6.4516, GPM = 15.850323, EPS = 1e-9;
export const LEAST = 7 * IN2, INLET = IN / 4;   // cm²: at least 7 in² (BER, GS), but for a small canopy. mm: its inlet is a quarter of an inch smaller on each side (BER; the table of EXC follows it)

export const FACTORS = Object.freeze([[3, 1], [5, 1.05], [8, 1.1], [11, 1.2], [12, 1.3]].map(Object.freeze));   // BER, EXC: rise in 12, and by how much the roof counts more. Between two rows: the next one
export function factorOf(slope) { const r = slope / 100 * 12; return FACTORS.find(([to]) => r <= to + EPS)?.[1] ?? null; }
export const flowOf = (i, A) => i * A / 3600;   // mm/h on m²: all of it runs off
const IA = (i, A) => (A / FT2) * (i / IN);
export const pipeNeed = (i, A) => IA(i, A) / 1200 * IN2;   // FHB, TOH: 100 ft² for each in² at 12 in/h
export const halfNeed = (i, A) => 0.0182 * IA(i, A) ** (2 / 5) * FT;   // NBS 15, SMC
export const boxNeed = (i, A, L, m) => 0.0106 * m ** (-4 / 7) * (L * 1000 / FT) ** (3 / 28) * IA(i, A) ** (5 / 14) * FT;   // NBS 16, BER, SMC
export const pipeArea = (p, less = 0) => (p.form === 'round' ? Math.PI * (Math.max(0, p.a - less) / 2) ** 2 : Math.max(0, p.a - less) * Math.max(0, p.b - less)) / 100;
/** NBS: another form counts as the box of the same area and depth. A K form is a third straight, a third sloped and a third straight. */
export function boxLike({ form, w, front, back, foot }) { const deep = Math.min(front, back); if (form !== 'k') return { w, deep }; const k = front / 3, area = foot * Math.min(k, deep) + (foot + w) / 2 * Math.max(0, Math.min(k, deep - k)) + w * Math.max(0, deep - 2 * k); return { w: area / deep, deep }; }

export function sizeGutter(q) {
  const { edge, form, pipe, slope, rain } = q, shut = (closed, steps = []) => ({ ok: false, closed, steps }); if (edge === 'valley') return shut('valley');
  if (!rain || !(rain.i > 0)) return shut('norain'); if (!rain.src) return shut('nosrc'); if (rain.per === '1h') return shut('hour'); if (rain.per !== '5min') return shut('per'); const more = rain.more || 0, high = edge === 'high'; if (high && !more) return shut('high');
  const factor = high ? 1 : factorOf(slope ?? 0); if (factor === null) return shut('steep'); if (q.miss) return shut('miss'); if (!q.downs?.length) return shut('nodown'); if (q.bare) return shut('part'); if (q.low) return shut('low'); if (!q.downs.every((d) => d.area !== null && d.area >= 0 && d.len > 0 && d.sides.every((s) => s[1] !== null) && !Number.isNaN(d.valley ?? 0))) return shut('share');
  // what a person added is of the whole gutter, and falls on each metre of it alike. A high side has no rain of its own roof
  const all = q.downs.reduce((s, d) => s + d.len, 0), i = rain.i, on = (len, area, valley = 0) => (high ? 0 : area * factor + valley) + more * len / all, D = q.downs.reduce((a, d) => (on(d.len, d.area, d.valley) > on(a.len, a.area, a.valley) + EPS ? d : a)), A = on(D.len, D.area, D.valley), half = form === 'half', box = half ? null : boxLike(q), m = box && box.deep / box.w;
  const S = q.downs.flatMap((d) => d.sides).filter((s) => s[0] > 0).map(([len, area, valley]) => { const a = on(len, area, valley); return { len, area: a, b: half ? halfNeed(i, a) : boxNeed(i, a, len, m) }; }).reduce((a, s) => (!a || s.b > a.b + EPS ? s : a), null);
  const steps = [], put = (key, f, value, unit, us, vars = {}, src = [], ok) => steps.push({ key, f, vars, value, unit, us, ...(ok === undefined ? {} : { ok }), src });
  put('rain', 'I', i, 'mm/h', [i / IN, 'in/h'], { src: rain.src }); const own = high ? 0 : D.area;
  if (!high) { put('area', 'A', own, 'm2', [own / FT2, 'ft2'], { len: D.len }); put('factor', 'k', factor, '', null, { slope, rise: slope / 100 * 12 }, ['BER', 'EXC']); if (D.valley > EPS) put('valley', 'A₁ = Σ A k', D.valley, 'm2', [D.valley / FT2, 'ft2']); }
  if (more) put('more', 'A₂ = M × l / L', more * D.len / all, 'm2', [more * D.len / all / FT2, 'ft2'], { all: more }); put('water', 'Q = I × A / 3600', flowOf(i, A), 'L/s', [flowOf(i, A) * GPM, 'gpm'], { area: A });
  const rainNeed = pipeNeed(i, A), least = rain.small ? 0 : LEAST, need = Math.max(rainNeed, least), is = pipeArea(pipe, INLET); put('pipe', 'a = A × I / 438.9', need, 'cm2', [need / IN2, 'in2'], { rain: rainNeed, least, rules: rainNeed >= least ? 'rain' : 'least', is, whole: pipeArea(pipe) }, ['FHB', 'TOH', 'BER', 'GS'], is >= need - 1e-6);
  const deep = pipe.form === 'round' ? pipe.a : pipe.b; put('fits', 'b ≤ B', q.bottom, 'mm', [q.bottom / IN, 'in'], { is: deep }, ['BER'], deep <= q.bottom + EPS);
  const width = half ? q.w : box.w; put('gutter', half ? 'B = 0.0182 (I A)^(2/5)' : 'B = 0.0106 m^(-4/7) L^(3/28) (I A)^(5/14)', S?.b ?? 0, 'mm', [(S?.b ?? 0) / IN, 'in'], { is: width, len: S?.len ?? 0, area: S?.area ?? 0, ...(form === 'k' ? { like: true } : {}), ...(half ? {} : { m, deep: box.deep }) }, half ? ['NBS', 'SMC'] : ['NBS', 'BER', 'SMC'], width >= (S?.b ?? 0) - 1e-6);
  return { ok: steps.every((s) => s.ok !== false), steps, need: { pipe: need, w: S?.b ?? 0 } };
}
