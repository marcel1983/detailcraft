/* SPDX-License-Identifier: Apache-2.0 */
/* i18n-ignore-file — sizes and codes only; cover-words.js words them */
/**
 * cover/drains.js — the gutters of the edges of roofs, each with its downspouts: what a person decided, and the section of a gutter. Where they are, and how many pieces, is worked out at every build (gutter-build.js). Pure: no DOM. Millimetres, degrees.
 *
 *   Of a roof surface (cover-rec.js), absent when it is empty:
 *     drains     [{ edge, form, w?, back?, front?, lip?, foot?, t?, label?, finish?, colour?, stock?, lap?, every?, part?, fall?, high?, apart?, pipe?, downs?, rain?, note? }]      one for an edge; only what a person decided
 *       edge     'eave' | 'valley' | 'high'        form    'box' | 'half' | 'k' | 'none': nobody wants one there, and it is not offered again. In a valley only a box
 *       w, back, front, lip, foot      inside width (of a half round its diameter), its two sides, what is folded at the top, and the flat bottom of a K form
 *       t, label, finish, colour       its own sheet; absent: as the surface        stock, lap    how long a piece is, and how much two lie over each other
 *       every    how far apart its hangers are        part    its greatest length without an expansion joint        apart    the greatest length that one downspout is to serve
 *       fall     mm for each metre; absent or 0: level        high    'left' | 'right': at which end it is high, when it falls one way. Else it is high between two downspouts
 *       pipe     { form: 'rect' | 'round', a, b, stock, lap, every, up, angle, t, label, finish, colour }      a along the wall, b out from it; every: its clips; up: how far above the foot it ends; angle: its sloped part from plumb
 *       downs    [{ u, up? }] in the axis of the surface, from the least u on. Absent: they are placed at each build. []: none is wanted
 *       rain     { i: mm/h, src, per?: '5min' | '1h', more?: m², small?, shown? }      for the aid (gutter-size.js). per: how long the storm is; small: a small canopy, for which the least size of a downspout does not hold; shown: its result stands on the drawing (gutter-sheet.js)
 *
 *   FORMS  EDGES  DRAIN: what holds where nobody said anything  DRAIN_RANGE
 *   checkDrain(raw) → { ok, r } | { why, vars: { edge?, field?, min?, max? } }      untrusted. Nothing is made to fit: a wrong number is refused, by its field (of a pipe 'pipe.a', of a downspout 'downs.2')
 *       why    'edge' | 'form' | 'range' | 'lap' | 'foot' | 'near' two downspouts closer than a pipe is wide | 'many' | 'src' rain without where it comes from | 'what'
 *   checkDrains(raw) → [record], those that are right, one for an edge        lostDrains(raw) → how many are not, for who opens a file        badDrain(raw) → the first refusal of a list, or null
 *   plainDrain(r) → is it as the form of a building makes it: an edge and a form, nothing else        mirrorDrain(r) → in a mirror image
 *   sizesOf(r) → { edge, form, w, back, front, lip, foot, depth, bottom }      with what is proposed filled in. depth: to the bottom, from its back        bottom: how wide it is flat
 *   legsOfGutter(s) → legs as in legs.js, from the top of its back (in a valley from its lip) | null: round        flatOfGutter(s) → mm
 *   pipeOf(r) → its pipe with what is proposed filled in        roundOf(pipe) → how wide the strip is that it is made of
 *   usesDrains(state) → is there a gutter, a 'none', or a trim in a valley (trims.js): file version 72. A report that lists them needs it too: orep-rec.js usesDrainFormats
 *
 * WHAT IS SURE, by two papers that anybody can read: hangers at most 914 apart (36 in: BER, MS-I) and a lap of 50 (trims.js). All other sizes are a proposal, and the two sides of a fall do not agree, so none is proposed. That 15 240 (50 ft) goes without an
 * expansion joint is in BER and GS, but both follow one trade manual: a proposal too. BER: bergerbp.com propergutterdownspoutsizing.pdf · MS-I: buildsite.com PBR-Panel-Installation-Instructions · GS: guttersupply.com gutter sizing.
 * No makers of K forms agree on its curves: here it has straight legs, and its strip is indicative.
 */
import { lineText } from './shapes.js';
import { flatWidth } from './legs.js';

export const FORMS = Object.freeze(['box', 'half', 'k']), EDGES = Object.freeze(['eave', 'valley', 'high']), HANGERS = 914;
export const DRAIN = Object.freeze({ w: 150, back: 150, step: 25, lip: 20, foot: 100, valley: Object.freeze({ w: 300, back: 150, lip: 40 }), stock: 3050, lap: 50, every: 900, part: 15240, apart: 10000, pipe: Object.freeze({ form: 'rect', a: 100, b: 75, stock: 3050, lap: 50, every: 1500, up: 150, angle: 45 }), most: 200, text: 120 });   // step: how much lower the front is, so that it overflows outwards
export const DRAIN_RANGE = Object.freeze({ w: [50, 1500], back: [30, 1000], front: [30, 1000], lip: [0, 100], foot: [20, 1500], t: [0.1, 10], stock: [500, 13000], lap: [0, 500], every: [100, 3000], part: [1000, 100000], fall: [0, 50], apart: [1000, 100000], a: [30, 600], b: [30, 600], up: [0, 50000], angle: [15, 75], u: [-1e7, 1e7], i: [1, 1000], more: [0, 1e6] });
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v), r3 = (v) => Math.round(v * 1000) / 1000 + 0, given = (v) => v !== undefined && v !== null && v !== '';

// ---------------------------------------------------------------- checks

export function checkDrain(x) {
  const no = (why, vars = {}) => ({ why, vars: { ...(EDGES.includes(x?.edge) ? { edge: x.edge } : {}), ...vars } }); if (!isObj(x) || !EDGES.includes(x.edge)) return no('edge');
  if (x.form === 'none') return { ok: true, r: { edge: x.edge, form: 'none' } }; const valley = x.edge === 'valley', half = x.form === 'half'; if (!FORMS.includes(x.form) || (valley && x.form !== 'box')) return no('form');
  let bad = null; const num = (o, k, path = '') => { if (!given(o[k])) return {}; const [min, max] = DRAIN_RANGE[k]; if (!isNum(o[k]) || o[k] < min || o[k] > max || (k === 'more' && o[k] === 0)) { bad ||= no('range', { field: path + k, min, max }); return {}; } return { [k]: r3(o[k]) }; };
  const all = (o, path, ...l) => Object.assign({}, ...l.map((k) => num(o, k, path))), text = (o, k, most) => { const v = lineText(o[k], most); return v ? { [k]: v } : {}; }, own = (o, path) => ({ ...num(o, 't', path), ...text(o, 'label', 12), ...text(o, 'finish', 40), ...text(o, 'colour', 40) }), laps = (o, p, path) => { if ((o.lap ?? p.lap) >= (o.stock ?? p.stock) / 2) bad ||= no('lap', { field: path + 'lap' }); };
  // what its form does not have is left out: who goes over from a box to a half round says nothing of a front
  const r = { edge: x.edge, form: x.form, ...all(x, '', 'w', 'back', ...(half || valley ? [] : ['front']), 'lip', ...(x.form === 'k' ? ['foot'] : [])), ...own(x, ''), ...all(x, '', 'stock', 'lap', 'every', 'part', 'fall'), ...(['left', 'right'].includes(x.high) ? { high: x.high } : {}), ...num(x, 'apart') }; laps(r, DRAIN, '');
  if (r.foot !== undefined && r.foot > (r.w ?? DRAIN.w)) bad ||= no('foot', { field: 'foot', min: DRAIN_RANGE.foot[0], max: r.w ?? DRAIN.w });
  if (given(x.pipe)) {
    const p = x.pipe; if (!isObj(p) || (given(p.form) && !['rect', 'round'].includes(p.form))) return no('form', { field: 'pipe.form' }); const round = p.form === 'round';
    const pipe = { ...(p.form ? { form: p.form } : {}), ...all(p, 'pipe.', 'a', ...(round ? [] : ['b']), 'stock', 'lap', 'every', 'up', 'angle'), ...own(p, 'pipe.') }; laps(pipe, DRAIN.pipe, 'pipe.'); if (Object.keys(pipe).length) r.pipe = pipe;
  }
  if (given(x.downs)) {
    if (!Array.isArray(x.downs)) return no('what', { field: 'downs' }); if (x.downs.length > DRAIN.most) return no('many', { field: 'downs', max: DRAIN.most }); const wide = r.pipe?.a ?? DRAIN.pipe.a;
    r.downs = x.downs.map((d, i) => { if (!isObj(d) || !isNum(d.u) || Math.abs(d.u) > 1e7) { bad ||= no('range', { field: 'downs.' + (i + 1), min: -1e7, max: 1e7 }); return { u: 0 }; } return { u: r3(d.u), ...num(d, 'up', 'downs.' + (i + 1) + '.') }; }).sort((a, b) => a.u - b.u);
    const i = r.downs.findIndex((d, j) => j && d.u - r.downs[j - 1].u < wide); if (i > 0) bad ||= no('near', { field: 'downs', min: wide });
  }
  if (given(x.rain)) {
    if (!isObj(x.rain) || !given(x.rain.i)) return no('what', { field: 'rain' }); const src = lineText(x.rain.src, DRAIN.text); if (!src) bad ||= no('src', { field: 'rain.src' });
    r.rain = { ...num(x.rain, 'i', 'rain.'), src, ...(['5min', '1h'].includes(x.rain.per) ? { per: x.rain.per } : {}), ...num(x.rain, 'more', 'rain.'), ...(x.rain.small === true ? { small: true } : {}), ...(x.rain.shown === true ? { shown: true } : {}) };
  }
  return bad || { ok: true, r: { ...r, ...text(x, 'note', 200) } };
}
const each = (x, fn) => { const seen = new Set(); for (const q of Array.isArray(x) ? x.slice(0, 50) : []) { const c = checkDrain(q), twice = c.ok && seen.has(c.r.edge); if (c.ok) seen.add(c.r.edge); fn(c, twice); } };
export function checkDrains(x) { const out = []; each(x, (c, twice) => { if (c.ok && !twice) out.push(c.r); }); return out; }
export function lostDrains(x) { if (x === undefined || x === null) return 0; if (!Array.isArray(x)) return 1; let n = Math.max(0, x.length - 50); each(x, (c, twice) => { if (!c.ok || twice) n++; }); return n; }
export function badDrain(x) { if (x === undefined || x === null) return null; if (!Array.isArray(x)) return { why: 'what', vars: {} }; let bad = null; each(x, (c, twice) => { bad ||= !c.ok ? c : twice ? { why: 'edge', vars: { edge: c.r.edge } } : null; }); return bad; }
export const plainDrain = (r) => !!r && FORMS.includes(r.form) && Object.keys(r).length === 2;
export const mirrorDrain = (r) => ({ ...r, ...(r.high ? { high: r.high === 'left' ? 'right' : 'left' } : {}), ...(r.downs ? { downs: r.downs.map((d) => ({ ...d, u: -d.u + 0 })).reverse() } : {}) });
export const usesDrains = (s) => !!s?.covers?.some((w) => w.drains?.length || w.trims?.some((q) => q.edge === 'valley'));

// ---------------------------------------------------------------- what it looks like

export function sizesOf(r) {
  const P = r.edge === 'valley' ? DRAIN.valley : DRAIN, half = r.form === 'half', w = r.w ?? P.w, back = r.back ?? (half ? 0 : P.back), front = half ? 0 : r.edge === 'valley' ? back : r.front ?? Math.max(DRAIN_RANGE.front[0], back - DRAIN.step), lip = r.lip ?? P.lip;
  const foot = r.form === 'k' ? r.foot ?? Math.min(DRAIN.foot, r3(w * 2 / 3)) : null; return { edge: r.edge, form: r.form, w, back, front, lip, foot, depth: back + (half ? w / 2 : 0), bottom: foot ?? w };
}
export function legsOfGutter({ edge, form, w, back, front, lip, foot }) {
  if (form === 'half') return null; const some = (l, a) => (l > 0 ? [[l, a]] : []); if (edge === 'valley') return [...some(lip, 0), [back, -90], [w, 0], [back, 90], ...some(lip, 0)];
  if (form === 'box') return [[back, -90], [w, 0], [front, 90], ...some(lip, 180)]; const k = front / 3; return [[back, -90], [foot, 0], [k, 90], [Math.hypot(w - foot, k), Math.atan2(k, w - foot) * 180 / Math.PI], [k, 90], ...some(lip, 180)];
}
export const flatOfGutter = (s) => (s.form === 'half' ? r3(s.back + Math.PI * s.w / 2 + s.lip) : flatWidth(legsOfGutter(s)));
export function pipeOf(r) { const p = r.pipe || {}, form = p.form || DRAIN.pipe.form, a = p.a ?? DRAIN.pipe.a; return { ...DRAIN.pipe, ...p, form, a, b: form === 'round' ? a : p.b ?? DRAIN.pipe.b }; }
export const roundOf = (p) => r3(p.form === 'round' ? Math.PI * p.a : 2 * (p.a + p.b));
